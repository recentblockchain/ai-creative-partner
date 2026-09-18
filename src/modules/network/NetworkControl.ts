import { getJson, setJson, StorageKeys } from '../storage/keyValueStore';

/**
 * Central gate for every network request the app makes on its own
 * initiative (model downloads, update checks, remote assets). Inference
 * itself never goes through here because it never touches the network at
 * all — llama.rn runs entirely on-device.
 *
 * Offline mode is a user-controlled switch. When it is on, this module
 * refuses any network call routed through it, regardless of what triggered
 * it. Screens must route ALL app-initiated network calls (downloads, future
 * update checks) through `NetworkControl.guardedFetch` /
 * `NetworkControl.assertNetworkAllowed` rather than calling `fetch` or RNFS
 * download functions directly, so this gate cannot be bypassed by adding a
 * new call site elsewhere.
 */
export class NetworkBlockedError extends Error {
  constructor() {
    super('Offline mode is on, so Iarthm will not make network requests. Turn off offline mode in Settings to allow this action.');
    this.name = 'NetworkBlockedError';
  }
}

let offlineModeCache: boolean | null = null;
const listeners = new Set<(offline: boolean) => void>();

export async function isOfflineModeEnabled(): Promise<boolean> {
  if (offlineModeCache !== null) return offlineModeCache;
  const stored = await getJson<boolean>(StorageKeys.offlineMode, false);
  offlineModeCache = stored;
  return stored;
}

export async function setOfflineMode(enabled: boolean): Promise<void> {
  offlineModeCache = enabled;
  await setJson(StorageKeys.offlineMode, enabled);
  listeners.forEach((l) => l(enabled));
}

export function subscribeOfflineMode(listener: (offline: boolean) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Throws NetworkBlockedError if offline mode is on. Call before any app-initiated network action. */
export async function assertNetworkAllowed(): Promise<void> {
  if (await isOfflineModeEnabled()) {
    throw new NetworkBlockedError();
  }
}

/**
 * A `fetch` that refuses to run in offline mode. This intentionally does not
 * try to intercept every possible network entry point in React Native
 * (that isn't reliably possible); it is the single call site every app
 * feature is required to use for its own outbound requests. See
 * docs/OFFLINE_MODE.md for the enforcement boundary this implies.
 */
export async function guardedFetch(input: string, init?: RequestInit): Promise<Response> {
  await assertNetworkAllowed();
  return fetch(input, init);
}
