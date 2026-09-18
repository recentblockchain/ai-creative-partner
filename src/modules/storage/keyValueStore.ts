import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Thin typed wrapper around AsyncStorage. AsyncStorage on both platforms
 * stores data in app-private storage (SharedPreferences-backed on Android,
 * a SQLite/plist-backed store on iOS) — never sent off-device by this app.
 */
export async function getJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    // Corrupted entry (e.g. app was killed mid-write). Treat as absent
    // rather than crashing the caller.
    return fallback;
  }
}

export async function setJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function removeKey(key: string): Promise<void> {
  await AsyncStorage.removeItem(key);
}

export const StorageKeys = {
  installedModels: 'iarthm.models.installed.v1',
  activeModelId: 'iarthm.models.active.v1',
  generationSettings: 'iarthm.settings.generation.v1',
  themePreference: 'iarthm.settings.theme.v1',
  offlineMode: 'iarthm.settings.offlineMode.v1',
  conversationIndex: 'iarthm.conversations.index.v1',
  documentIndex: 'iarthm.documents.index.v1',
  onboardingComplete: 'iarthm.onboarding.complete.v1',
} as const;
