import DeviceInfo from 'react-native-device-info';

export interface MemoryCheckResult {
  totalMemoryBytes: number;
  availableMemoryBytes: number;
  modelSizeBytes: number;
  /** Rough estimate of RAM the runtime needs beyond the raw file size (KV cache, activations, app overhead). */
  estimatedRuntimeOverheadBytes: number;
  likelyInsufficient: boolean;
}

/**
 * Heuristic only: we cannot know in advance whether a load will succeed.
 * mmap-backed GGUF loading means the OS can page weights in lazily, so a
 * model file larger than free RAM does not always fail — but it usually
 * performs very poorly or gets OOM-killed on phones. We warn rather than
 * hard-block, and always let the user proceed.
 */
export async function checkMemoryForModel(
  modelSizeBytes: number,
  contextLengthTokens: number,
): Promise<MemoryCheckResult> {
  const [totalMemoryBytes, usedMemoryBytes] = await Promise.all([
    DeviceInfo.getTotalMemory(),
    DeviceInfo.getUsedMemory(),
  ]);
  const availableMemoryBytes = Math.max(totalMemoryBytes - usedMemoryBytes, 0);

  // Very rough KV-cache estimate: assumes ~128KB per 1K context tokens for a
  // small (1-3B) model at f16 cache; this is a coarse heuristic for the
  // warning banner, not an exact prediction, and is documented as such in
  // the UI copy.
  const estimatedRuntimeOverheadBytes =
    (contextLengthTokens / 1000) * 128 * 1024 + 300 * 1024 * 1024;

  const required = modelSizeBytes + estimatedRuntimeOverheadBytes;

  return {
    totalMemoryBytes,
    availableMemoryBytes,
    modelSizeBytes,
    estimatedRuntimeOverheadBytes,
    likelyInsufficient: required > availableMemoryBytes,
  };
}
