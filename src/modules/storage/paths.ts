import * as RNFS from '@dr.pogodin/react-native-fs';

/**
 * All Iarthm on-device storage lives under the app's document directory, so
 * it is included in the OS's normal app-data backup/restore behavior and is
 * removed automatically when the app is uninstalled. See docs/DATA_PROTECTION.md.
 */
const ROOT = `${RNFS.DocumentDirectoryPath}/iarthm`;

export const paths = {
  root: ROOT,
  models: `${ROOT}/models`,
  conversations: `${ROOT}/conversations`,
  documents: `${ROOT}/documents`,
  documentIndex: `${ROOT}/document-index`,
  exports: `${ROOT}/exports`,
};

let initialized = false;

export async function ensureStorageDirs(): Promise<void> {
  if (initialized) return;
  await Promise.all(
    Object.values(paths).map(async (dir) => {
      const exists = await RNFS.exists(dir);
      if (!exists) {
        await RNFS.mkdir(dir);
      }
    }),
  );
  initialized = true;
}
