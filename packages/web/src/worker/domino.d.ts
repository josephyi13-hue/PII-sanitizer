declare module "@mixmark-io/domino" {
  export function createWindow(html?: string, address?: string): Window;
  export function createDocument(html?: string, force?: boolean): Document;
}
