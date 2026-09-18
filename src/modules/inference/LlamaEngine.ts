import { initLlama, LlamaContext, NativeCompletionResult, TokenData } from 'llama.rn';
import { classifyLoadError, NoModelLoadedError } from './errors';
import { checkMemoryForModel, MemoryCheckResult } from './memoryHeuristic';
import {
  ChatMessage,
  ContextSettings,
  EngineStatus,
  GenerationSettings,
  ModelLoadInfo,
} from './types';

type Listener = () => void;

export interface LoadModelResult {
  loadInfo: ModelLoadInfo;
  memoryCheck: MemoryCheckResult;
}

/**
 * Single-model inference engine wrapping llama.rn. Only one model is ever
 * loaded at a time by design (mobile RAM budgets don't allow more), which
 * keeps "load" / "unload" unambiguous for the UI and for Milestone 3's
 * lifecycle handling.
 */
class LlamaEngineImpl {
  private context: LlamaContext | null = null;

  status: EngineStatus = 'idle';

  loadedModelPath: string | null = null;

  loadInfo: ModelLoadInfo | null = null;

  loadProgress = 0;

  lastError: string | null = null;

  lastCompletion: NativeCompletionResult | null = null;

  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }

  async loadModel(
    filePath: string,
    modelSizeBytes: number,
    settings: ContextSettings,
  ): Promise<LoadModelResult> {
    if (this.status === 'loading') {
      throw new Error('A model is already loading.');
    }
    if (this.context) {
      await this.unloadModel();
    }

    this.status = 'loading';
    this.loadProgress = 0;
    this.lastError = null;
    this.emit();

    const memoryCheck = await checkMemoryForModel(modelSizeBytes, settings.contextLength);

    try {
      const ctx = await initLlama(
        {
          model: filePath,
          n_ctx: settings.contextLength,
          n_threads: settings.threads,
          use_mmap: true,
          use_mlock: false,
          ctx_shift: true,
        },
        (progress) => {
          this.loadProgress = progress;
          this.emit();
        },
      );

      this.context = ctx;
      this.loadedModelPath = filePath;
      const jinjaAvailable = !!ctx.model.chatTemplates?.jinja?.default;
      const llamaChatAvailable = !!ctx.model.chatTemplates?.llamaChat;
      this.loadInfo = {
        contextLength: settings.contextLength,
        chatTemplateAvailable: jinjaAvailable || llamaChatAvailable,
        chatTemplateSource: jinjaAvailable ? 'jinja' : llamaChatAvailable ? 'llama-chat' : 'none',
        gpuAccelerated: ctx.gpu,
        reasonNoGpu: ctx.reasonNoGPU,
        systemInfo: ctx.systemInfo,
      };
      this.status = 'ready';
      this.loadProgress = 1;
      this.emit();
      return { loadInfo: this.loadInfo, memoryCheck };
    } catch (err) {
      this.status = 'error';
      const classified = classifyLoadError(err);
      this.lastError = classified.message;
      this.context = null;
      this.loadedModelPath = null;
      this.loadInfo = null;
      this.emit();
      throw classified;
    }
  }

  async unloadModel(): Promise<void> {
    if (!this.context) return;
    this.status = 'unloading';
    this.emit();
    try {
      await this.context.release();
    } finally {
      this.context = null;
      this.loadedModelPath = null;
      this.loadInfo = null;
      this.loadProgress = 0;
      this.status = 'idle';
      this.emit();
    }
  }

  isReady(): boolean {
    return this.status === 'ready' && !!this.context;
  }

  async generate(
    messages: ChatMessage[],
    settings: GenerationSettings,
    onToken: (delta: string, data: TokenData) => void,
  ): Promise<NativeCompletionResult> {
    if (!this.context) throw new NoModelLoadedError();
    this.status = 'generating';
    this.emit();
    try {
      const result = await this.context.completion(
        {
          messages,
          jinja: true,
          n_predict: settings.maxTokens,
          temperature: settings.temperature,
          top_k: settings.topK,
          top_p: settings.topP,
          min_p: settings.minP,
          penalty_repeat: settings.repeatPenalty,
        },
        (data) => {
          if (data.token) onToken(data.token, data);
        },
      );
      this.lastCompletion = result;
      return result;
    } finally {
      this.status = this.context ? 'ready' : 'idle';
      this.emit();
    }
  }

  async stop(): Promise<void> {
    if (!this.context) return;
    await this.context.stopCompletion();
  }
}

export const LlamaEngine = new LlamaEngineImpl();
