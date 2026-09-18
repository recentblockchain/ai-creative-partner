// Manual jest mock for @react-native-documents/picker.
// Tests control the picker's result via __setPickResult / __setKeepLocalCopyResult.

let pickResult = null;
let keepLocalCopyResult = null;

function __setPickResult(result) {
  pickResult = result;
}

function __setKeepLocalCopyResult(result) {
  keepLocalCopyResult = result;
}

async function pick() {
  if (!pickResult) {
    throw new Error('No mock pick result configured');
  }
  return pickResult;
}

async function keepLocalCopy() {
  if (!keepLocalCopyResult) {
    throw new Error('No mock keepLocalCopy result configured');
  }
  return keepLocalCopyResult;
}

const types = {
  allFiles: '*/*',
};

module.exports = {
  pick,
  keepLocalCopy,
  types,
  __setPickResult,
  __setKeepLocalCopyResult,
};
