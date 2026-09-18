import * as RNFS from '@dr.pogodin/react-native-fs';
import * as picker from '@react-native-documents/picker';

const rnfsMock = require('@dr.pogodin/react-native-fs') as typeof RNFS & {
  __reset: () => void;
  __setFile: (path: string, content: string) => void;
  __setFreeSpace: (bytes: number) => void;
};
const pickerMock = require('@react-native-documents/picker') as typeof picker & {
  __setPickResult: (result: unknown) => void;
  __setKeepLocalCopyResult: (result: unknown) => void;
};

import {
  formatBytes,
  importModelFromDevice,
  InsufficientStorageError,
  looksLikeGguf,
  UnsupportedModelFileError,
} from '../../src/modules/models/modelStorage';

describe('formatBytes', () => {
  it('formats bytes, KB, MB, GB with reasonable precision', () => {
    expect(formatBytes(500)).toBe('500 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatBytes(3.2 * 1024 * 1024 * 1024)).toBe('3.2 GB');
  });
});

describe('looksLikeGguf', () => {
  beforeEach(() => rnfsMock.__reset());

  it('returns true for a file starting with the GGUF magic bytes', async () => {
    rnfsMock.__setFile('/mock-documents/model.gguf', 'GGUF\x03\x00\x00\x00rest-of-file');
    await expect(looksLikeGguf('/mock-documents/model.gguf')).resolves.toBe(true);
  });

  it('returns false for a file without the GGUF header', async () => {
    rnfsMock.__setFile('/mock-documents/not-a-model.txt', 'hello world');
    await expect(looksLikeGguf('/mock-documents/not-a-model.txt')).resolves.toBe(false);
  });

  it('returns false when the file does not exist', async () => {
    await expect(looksLikeGguf('/mock-documents/missing.gguf')).resolves.toBe(false);
  });
});

describe('importModelFromDevice', () => {
  beforeEach(() => {
    rnfsMock.__reset();
  });

  it('rejects files without a .gguf extension before copying anything', async () => {
    pickerMock.__setPickResult([
      { uri: 'content://x', name: 'weights.bin', size: 1000, error: null, type: null, nativeType: null, isVirtual: false, convertibleToMimeTypes: null, hasRequestedType: true },
    ]);

    await expect(importModelFromDevice()).rejects.toBeInstanceOf(UnsupportedModelFileError);
  });

  it('rejects when the picked file is larger than free storage', async () => {
    rnfsMock.__setFreeSpace(1024);
    pickerMock.__setPickResult([
      { uri: 'content://x', name: 'big-model.gguf', size: 1024 * 1024 * 1024, error: null, type: null, nativeType: null, isVirtual: false, convertibleToMimeTypes: null, hasRequestedType: true },
    ]);

    await expect(importModelFromDevice()).rejects.toBeInstanceOf(InsufficientStorageError);
  });

  it('rejects a .gguf-named file that does not actually contain the GGUF header', async () => {
    pickerMock.__setPickResult([
      { uri: 'content://x', name: 'fake.gguf', size: 10, error: null, type: null, nativeType: null, isVirtual: false, convertibleToMimeTypes: null, hasRequestedType: true },
    ]);
    pickerMock.__setKeepLocalCopyResult([
      { status: 'success', sourceUri: 'content://x', localUri: 'file:///mock-documents/copied-fake.gguf' },
    ]);
    rnfsMock.__setFile('/mock-documents/copied-fake.gguf', 'not-a-real-gguf-file');

    await expect(importModelFromDevice()).rejects.toBeInstanceOf(UnsupportedModelFileError);
  });

  it('imports and registers a valid GGUF file', async () => {
    pickerMock.__setPickResult([
      { uri: 'content://x', name: 'tiny.gguf', size: 9, error: null, type: null, nativeType: null, isVirtual: false, convertibleToMimeTypes: null, hasRequestedType: true },
    ]);
    pickerMock.__setKeepLocalCopyResult([
      { status: 'success', sourceUri: 'content://x', localUri: 'file:///mock-documents/copied-tiny.gguf' },
    ]);
    rnfsMock.__setFile('/mock-documents/copied-tiny.gguf', 'GGUF-data');

    const model = await importModelFromDevice();
    expect(model.displayName).toBe('tiny');
    expect(model.sourceKind).toBe('imported');
    expect(model.fileSizeBytes).toBe('GGUF-data'.length);
  });
});
