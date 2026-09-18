import * as RNFS from '@dr.pogodin/react-native-fs';
import { pick, keepLocalCopy, types as pickerTypes } from '@react-native-documents/picker';
// `types.allFiles` is `'*/*'` on Android and `'public.item'` on iOS —
// both mean "no filter", which is what we want since GGUF has no
// registered system file type on either platform.
import { paths, ensureStorageDirs } from '../storage/paths';
import { getJson, setJson, StorageKeys } from '../storage/keyValueStore';
import { InstalledModel, ModelCatalogEntry } from './types';

const GGUF_MAGIC = 'GGUF';

export class UnsupportedModelFileError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'UnsupportedModelFileError';
  }
}

export class InsufficientStorageError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'InsufficientStorageError';
  }
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]/g, '_');
}

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Reads the first bytes of a file and checks for the GGUF magic number
 * (ASCII "GGUF" at offset 0). This is a cheap, format-level check we can run
 * before attempting a full model load, so a non-GGUF file produces a clear
 * "unsupported file" error instead of an opaque native failure.
 */
export async function looksLikeGguf(filePath: string): Promise<boolean> {
  try {
    const header = await RNFS.read(filePath, 4, 0, 'ascii');
    return header === GGUF_MAGIC;
  } catch {
    return false;
  }
}

export async function getFreeStorageBytes(): Promise<number> {
  const info = await RNFS.getFSInfo();
  return info.freeSpace;
}

export async function listInstalledModels(): Promise<InstalledModel[]> {
  return getJson<InstalledModel[]>(StorageKeys.installedModels, []);
}

async function saveInstalledModels(models: InstalledModel[]): Promise<void> {
  await setJson(StorageKeys.installedModels, models);
}

export async function getActiveModelId(): Promise<string | null> {
  return getJson<string | null>(StorageKeys.activeModelId, null);
}

export async function setActiveModelId(id: string | null): Promise<void> {
  await setJson(StorageKeys.activeModelId, id);
}

interface ImportProgress {
  stage: 'picking' | 'copying' | 'validating';
}

/**
 * Lets the user pick a .gguf file with the platform file picker, copies it
 * into the app's managed models directory, validates it looks like a real
 * GGUF file, and registers it. This path needs no network access at all.
 */
export async function importModelFromDevice(
  onProgress?: (p: ImportProgress) => void,
): Promise<InstalledModel> {
  await ensureStorageDirs();

  onProgress?.({ stage: 'picking' });
  const [picked] = await pick({
    mode: 'import',
    // GGUF has no registered system MIME type on Android or iOS, so we
    // accept any file and validate the format ourselves after copying it.
    type: [pickerTypes.allFiles],
  });

  if (!picked.name) {
    throw new UnsupportedModelFileError('The picked file has no name.');
  }
  if (!picked.name.toLowerCase().endsWith('.gguf')) {
    throw new UnsupportedModelFileError(
      `"${picked.name}" does not have a .gguf extension. Iarthm only supports GGUF model files.`,
    );
  }

  if (picked.size != null) {
    const free = await getFreeStorageBytes();
    if (picked.size > free) {
      throw new InsufficientStorageError(
        `"${picked.name}" is ${formatBytes(picked.size)}, but only ${formatBytes(free)} of ` +
          'storage is free. Free up space and try again.',
      );
    }
  }

  onProgress?.({ stage: 'copying' });
  const fileName = sanitizeFileName(`${makeId()}-${picked.name}`);
  const destPath = `${paths.models}/${fileName}`;

  const [copy] = await keepLocalCopy({
    files: [{ uri: picked.uri, fileName }],
    destination: 'documentDirectory',
  });
  if (copy.status !== 'success') {
    throw new UnsupportedModelFileError(
      `Could not copy "${picked.name}" into app storage: ${copy.copyError ?? 'unknown error'}.`,
    );
  }
  // keepLocalCopy places the file under the app's document directory with
  // its own path resolution; move it into our managed models directory so
  // all installed models live in one predictable place.
  const copiedPath = copy.localUri.replace(/^file:\/\//, '');
  if (copiedPath !== destPath) {
    await RNFS.moveFile(copiedPath, destPath);
  }

  onProgress?.({ stage: 'validating' });
  const isGguf = await looksLikeGguf(destPath);
  if (!isGguf) {
    await RNFS.unlink(destPath).catch(() => undefined);
    throw new UnsupportedModelFileError(
      `"${picked.name}" does not look like a valid GGUF file (missing the GGUF file header). ` +
        'It may be corrupted, or not actually a GGUF model.',
    );
  }

  const stat = await RNFS.stat(destPath);
  const model: InstalledModel = {
    id: makeId(),
    fileName,
    filePath: destPath,
    fileSizeBytes: stat.size,
    sourceKind: 'imported',
    displayName: picked.name.replace(/\.gguf$/i, ''),
    importedAtIso: new Date().toISOString(),
  };

  const existing = await listInstalledModels();
  await saveInstalledModels([...existing, model]);
  return model;
}

/** Registers a model file that was placed on disk by the download manager (Milestone 2). */
export async function registerDownloadedModel(
  filePath: string,
  fileName: string,
  catalogEntry: ModelCatalogEntry,
): Promise<InstalledModel> {
  const stat = await RNFS.stat(filePath);
  const model: InstalledModel = {
    id: makeId(),
    fileName,
    filePath,
    fileSizeBytes: stat.size,
    sourceKind: 'downloaded',
    catalogId: catalogEntry.id,
    displayName: catalogEntry.displayName,
    provenance: catalogEntry.provenance,
    importedAtIso: new Date().toISOString(),
  };
  const existing = await listInstalledModels();
  await saveInstalledModels([...existing, model]);
  return model;
}

export async function deleteInstalledModel(id: string): Promise<void> {
  const existing = await listInstalledModels();
  const model = existing.find((m) => m.id === id);
  if (!model) return;

  const activeId = await getActiveModelId();
  if (activeId === id) {
    await setActiveModelId(null);
  }

  await RNFS.unlink(model.filePath).catch(() => undefined);
  await saveInstalledModels(existing.filter((m) => m.id !== id));
}

export async function updateInstalledModel(
  id: string,
  patch: Partial<InstalledModel>,
): Promise<void> {
  const existing = await listInstalledModels();
  const next = existing.map((m) => (m.id === id ? { ...m, ...patch } : m));
  await saveInstalledModels(next);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}
