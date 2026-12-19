import type {
  SessionOptions,
  WorkerRequest,
  WorkerResponse,
} from "../worker/protocol.js";

type Pending = {
  resolve: (response: WorkerResponse) => void;
  reject: (error: Error) => void;
};

export class SanitizerWorkerClient {
  private worker: Worker;
  private nextId = 1;
  private readonly pending = new Map<string, Pending>();

  constructor() {
    this.worker = this.spawnWorker();
  }

  processFile(
    fileName: string,
    buffer: ArrayBuffer,
    options: SessionOptions,
  ): Promise<WorkerResponse> {
    const transferable = buffer.slice(0);
    return this.send(
      {
        id: this.createId(),
        type: "processFile",
        fileName,
        buffer: transferable,
        options,
      },
      [transferable],
    );
  }

  processText(
    text: string,
    options: SessionOptions,
    fileName?: string,
  ): Promise<WorkerResponse> {
    return this.send({
      id: this.createId(),
      type: "processText",
      text,
      fileName,
      options,
    });
  }

  resanitize(options: SessionOptions): Promise<WorkerResponse> {
    return this.send({
      id: this.createId(),
      type: "resanitize",
      options,
    });
  }

  rehydrate(llmOutput: string, fuzzyMatch: boolean): Promise<WorkerResponse> {
    return this.send({
      id: this.createId(),
      type: "rehydrate",
      llmOutput,
      fuzzyMatch,
    });
  }

  clear(): Promise<WorkerResponse> {
    return this.send({
      id: this.createId(),
      type: "clear",
    });
  }

  dispose(): void {
    this.worker.terminate();
    for (const pending of this.pending.values()) {
      pending.reject(new Error("Worker disposed."));
    }
    this.pending.clear();
  }

  private spawnWorker(): Worker {
    const worker = new Worker(new URL("../worker/sanitizer.worker.ts", import.meta.url), {
      type: "module",
    });

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const pending = this.pending.get(event.data.id);
      if (!pending) {
        return;
      }
      this.pending.delete(event.data.id);
      pending.resolve(event.data);
    };

    const failPending = (message: string) => {
      const error = new Error(message);
      for (const pending of this.pending.values()) {
        pending.reject(error);
      }
      this.pending.clear();
    };

    worker.onerror = (event) => {
      failPending(event.message || "Sanitizer worker failed.");
    };
    worker.onmessageerror = () => {
      failPending("Sanitizer worker returned an unreadable message.");
    };

    return worker;
  }

  private createId(): string {
    const id = `req-${this.nextId}`;
    this.nextId += 1;
    return id;
  }

  private send(request: WorkerRequest, transfer: Transferable[] = []): Promise<WorkerResponse> {
    return new Promise((resolve, reject) => {
      this.pending.set(request.id, { resolve, reject });
      this.worker.postMessage(request, transfer);
    });
  }
}
