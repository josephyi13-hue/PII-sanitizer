export function wipeBytes(view: Uint8Array | ArrayBuffer | undefined): void {
  if (!view) {
    return;
  }

  const bytes = view instanceof Uint8Array ? view : new Uint8Array(view);
  bytes.fill(0);
}

export function wipeVault(vault: Record<string, string>): void {
  for (const key of Object.keys(vault)) {
    vault[key] = "";
    delete vault[key];
  }
}

export function isWiped(view: Uint8Array | ArrayBuffer): boolean {
  const bytes = view instanceof Uint8Array ? view : new Uint8Array(view);
  return bytes.every((value) => value === 0);
}
