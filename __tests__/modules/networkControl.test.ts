import {
  assertNetworkAllowed,
  isOfflineModeEnabled,
  NetworkBlockedError,
  setOfflineMode,
  subscribeOfflineMode,
} from '../../src/modules/network/NetworkControl';

describe('NetworkControl', () => {
  it('defaults to online (offline mode off)', async () => {
    await expect(isOfflineModeEnabled()).resolves.toBe(false);
    await expect(assertNetworkAllowed()).resolves.toBeUndefined();
  });

  it('blocks network calls once offline mode is turned on', async () => {
    await setOfflineMode(true);
    await expect(isOfflineModeEnabled()).resolves.toBe(true);
    await expect(assertNetworkAllowed()).rejects.toBeInstanceOf(NetworkBlockedError);
    await setOfflineMode(false);
  });

  it('notifies subscribers when offline mode changes', async () => {
    const seen: boolean[] = [];
    const unsubscribe = subscribeOfflineMode((offline) => seen.push(offline));
    await setOfflineMode(true);
    await setOfflineMode(false);
    unsubscribe();
    expect(seen).toEqual([true, false]);
  });
});
