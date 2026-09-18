import {
  classifyLoadError,
  InsufficientMemoryError,
  ModelLoadError,
} from '../../src/modules/inference/errors';

describe('classifyLoadError', () => {
  it('classifies native out-of-memory failures', () => {
    const err = classifyLoadError(new Error('failed to allocate buffer of size 2147483648'));
    expect(err).toBeInstanceOf(InsufficientMemoryError);
  });

  it('classifies a bad GGUF header as a format error', () => {
    const err = classifyLoadError(new Error('llama_model_load: error loading model: wrong magic'));
    expect(err).toBeInstanceOf(ModelLoadError);
    expect(err).not.toBeInstanceOf(InsufficientMemoryError);
    expect(err.message).toMatch(/GGUF/);
  });

  it('falls back to a generic wrapped message for unrecognized errors', () => {
    const err = classifyLoadError(new Error('some unexpected native failure xyz'));
    expect(err.message).toContain('some unexpected native failure xyz');
  });

  it('handles non-Error throwables', () => {
    const err = classifyLoadError('plain string failure');
    expect(err.message).toContain('plain string failure');
  });
});
