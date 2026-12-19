export type NetworkStatus = "online" | "offline";

export type ServiceWorkerReadiness =
  | "unsupported"
  | "unregistered"
  | "installing"
  | "ready";

export interface OfflineSnapshot {
  network: NetworkStatus;
  networkLabel: string;
  serviceWorker: ServiceWorkerReadiness;
  serviceWorkerLabel: string;
  airplaneMode: boolean;
}

export function readNetworkStatus(online: boolean): NetworkStatus {
  return online ? "online" : "offline";
}

export function formatNetworkStatus(status: NetworkStatus): string {
  return status === "online" ? "Online" : "Offline — Airplane Mode Active";
}

export function readServiceWorkerReadiness(input: {
  supported: boolean;
  registered: boolean;
  controlling: boolean;
  cachedAppShell: boolean;
}): ServiceWorkerReadiness {
  if (!input.supported) {
    return "unsupported";
  }
  if (!input.registered) {
    return "unregistered";
  }
  if (!input.controlling || !input.cachedAppShell) {
    return "installing";
  }
  return "ready";
}

export function formatServiceWorkerReadiness(state: ServiceWorkerReadiness): string {
  switch (state) {
    case "unsupported":
      return "Service Worker unavailable in this browser";
    case "unregistered":
      return "Offline cache is not registered yet";
    case "installing":
      return "Offline cache is installing";
    case "ready":
      return "Offline cache ready for Airplane Mode";
  }
}

export function buildOfflineSnapshot(input: {
  online: boolean;
  supported: boolean;
  registered: boolean;
  controlling: boolean;
  cachedAppShell: boolean;
}): OfflineSnapshot {
  const network = readNetworkStatus(input.online);
  const serviceWorker = readServiceWorkerReadiness(input);
  return {
    network,
    networkLabel: formatNetworkStatus(network),
    serviceWorker,
    serviceWorkerLabel: formatServiceWorkerReadiness(serviceWorker),
    airplaneMode: network === "offline",
  };
}
