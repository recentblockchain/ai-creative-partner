export class ModelLoadError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'ModelLoadError';
  }
}

export class InsufficientMemoryError extends ModelLoadError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'InsufficientMemoryError';
  }
}

export class NoModelLoadedError extends Error {
  constructor() {
    super('No model is loaded. Load a model before starting a chat.');
    this.name = 'NoModelLoadedError';
  }
}

/**
 * llama.rn/llama.cpp report native failures as plain Error objects whose
 * `message` is whatever string the C++ layer produced. We pattern-match on
 * known substrings to turn those into a specific, actionable error; anything
 * we don't recognize still surfaces, but wrapped with guidance instead of a
 * bare native string.
 */
export function classifyLoadError(err: unknown): ModelLoadError {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes('out of memory') ||
    lower.includes('failed to allocate') ||
    lower.includes('cannot allocate') ||
    (lower.includes('alloc') && lower.includes('fail'))
  ) {
    return new InsufficientMemoryError(
      'The device ran out of memory while loading this model. Try closing other apps, ' +
        'choosing a smaller quantization, or reducing the context length in advanced settings.',
      err,
    );
  }

  if (lower.includes('unknown model architecture') || lower.includes('unsupported')) {
    return new ModelLoadError(
      'This GGUF file uses a model architecture Iarthm does not support yet.',
      err,
    );
  }

  if (
    lower.includes('failed to load model') ||
    lower.includes('invalid') ||
    lower.includes('wrong magic') ||
    lower.includes('gguf')
  ) {
    return new ModelLoadError(
      'This file could not be loaded as a GGUF model. It may be corrupted or an ' +
        'unsupported format.',
      err,
    );
  }

  return new ModelLoadError(`Could not load the model: ${raw}`, err);
}
