// Manual jest mock for @dr.pogodin/react-native-fs: a minimal in-memory
// filesystem covering only the operations Iarthm's storage modules use.

let files = new Map(); // path -> { content: string (ascii bytes as chars), size: number }
let dirs = new Set(['/mock-documents']);
let freeSpace = 100 * 1024 * 1024 * 1024; // 100 GB by default; tests can override.

function __reset() {
  files = new Map();
  dirs = new Set(['/mock-documents']);
  freeSpace = 100 * 1024 * 1024 * 1024;
}

function __setFile(path, content) {
  files.set(path, { content, size: content.length });
}

function __setFreeSpace(bytes) {
  freeSpace = bytes;
}

const DocumentDirectoryPath = '/mock-documents';

async function exists(path) {
  return files.has(path) || dirs.has(path);
}

async function mkdir(path) {
  dirs.add(path);
}

async function read(path, length = 0, position = 0, _encoding = 'utf8') {
  const file = files.get(path);
  if (!file) {
    throw new Error(`ENOENT: no such file, open '${path}'`);
  }
  return file.content.slice(position, length ? position + length : undefined);
}

async function getFSInfo() {
  return {
    totalSpace: 200 * 1024 * 1024 * 1024,
    totalSpaceEx: 200 * 1024 * 1024 * 1024,
    freeSpace,
    freeSpaceEx: freeSpace,
  };
}

async function moveFile(from, into) {
  const file = files.get(from);
  if (!file) {
    throw new Error(`ENOENT: no such file, open '${from}'`);
  }
  files.set(into, file);
  files.delete(from);
}

async function writeFile(path, content) {
  files.set(path, { content, size: content.length });
}

async function readFile(path) {
  const file = files.get(path);
  if (!file) {
    throw new Error(`ENOENT: no such file, open '${path}'`);
  }
  return file.content;
}

async function unlink(path) {
  if (!files.has(path)) {
    throw new Error(`ENOENT: no such file, open '${path}'`);
  }
  files.delete(path);
}

async function stat(path) {
  const file = files.get(path);
  if (!file) {
    throw new Error(`ENOENT: no such file, open '${path}'`);
  }
  return {
    path,
    size: file.size,
    mode: 0o644,
    ctime: new Date(),
    mtime: new Date(),
    originalFilepath: path,
    isFile: () => true,
    isDirectory: () => false,
  };
}

module.exports = {
  DocumentDirectoryPath,
  exists,
  mkdir,
  read,
  getFSInfo,
  moveFile,
  writeFile,
  readFile,
  unlink,
  stat,
  __reset,
  __setFile,
  __setFreeSpace,
};
