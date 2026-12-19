import { createDocument, createWindow } from "@mixmark-io/domino";

class WorkerDOMParser {
  parseFromString(markup: string, _type: string): Document {
    return createDocument(markup, true);
  }
}

const scope = globalThis as unknown as {
  document?: Document;
  window?: { DOMParser?: unknown };
  DOMParser?: unknown;
  Node?: unknown;
};

if (typeof scope.document === "undefined") {
  const window = createWindow("<!DOCTYPE html><html><head></head><body></body></html>") as unknown as {
    document: Document;
    DOMParser?: unknown;
    Node?: unknown;
  };
  window.DOMParser = WorkerDOMParser;
  scope.window = window;
  scope.document = window.document;
  scope.DOMParser = WorkerDOMParser;
  scope.Node = window.Node;
}
