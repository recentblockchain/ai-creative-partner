export type EngineStatus = 'idle' | 'loading' | 'ready' | 'unloading' | 'generating' | 'error';

/** Context (load-time) parameters that are safe to expose to users. */
export interface ContextSettings {
  /** Tokens of context to allocate. Bounded by the model's trained context length. */
  contextLength: number;
  /** CPU threads to use for inference. */
  threads: number;
}

/** Per-model sampling/generation settings, editable in the advanced settings panel. */
export interface GenerationSettings {
  temperature: number;
  topK: number;
  topP: number;
  minP: number;
  maxTokens: number;
  repeatPenalty: number;
}

export const DEFAULT_CONTEXT_SETTINGS: ContextSettings = {
  // Conservative default: keeps KV-cache memory use low enough for
  // low-to-mid-range phones even though Llama-family models often support a
  // much larger trained context. Advanced settings can raise this.
  contextLength: 4096,
  threads: 4,
};

export const DEFAULT_GENERATION_SETTINGS: GenerationSettings = {
  temperature: 0.7,
  topK: 40,
  topP: 0.9,
  minP: 0.05,
  maxTokens: 1024,
  repeatPenalty: 1.1,
};

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ModelLoadInfo {
  contextLength: number;
  chatTemplateAvailable: boolean;
  chatTemplateSource: 'jinja' | 'llama-chat' | 'none';
  gpuAccelerated: boolean;
  reasonNoGpu: string;
  systemInfo: string;
}
