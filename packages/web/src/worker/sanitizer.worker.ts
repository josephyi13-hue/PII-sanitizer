import "./installDom.js";
import { createSanitizerController, handleWorkerMessage } from "./controller.js";
import type { WorkerRequest } from "./protocol.js";

const controller = createSanitizerController();

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: unknown) => void;
};

workerScope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  void handleWorkerMessage(controller, event.data, (response) => {
    workerScope.postMessage(response);
  });
};
