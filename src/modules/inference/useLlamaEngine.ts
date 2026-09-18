import { useSyncExternalStore } from 'react';
import { LlamaEngine } from './LlamaEngine';

export interface LlamaEngineSnapshot {
  status: typeof LlamaEngine.status;
  loadedModelPath: string | null;
  loadInfo: typeof LlamaEngine.loadInfo;
  loadProgress: number;
  lastError: string | null;
}

function getSnapshot(): LlamaEngineSnapshot {
  return {
    status: LlamaEngine.status,
    loadedModelPath: LlamaEngine.loadedModelPath,
    loadInfo: LlamaEngine.loadInfo,
    loadProgress: LlamaEngine.loadProgress,
    lastError: LlamaEngine.lastError,
  };
}

/** Subscribes a component to LlamaEngine's mutable state via useSyncExternalStore. */
export function useLlamaEngineState(): LlamaEngineSnapshot {
  return useSyncExternalStore(
    (onChange) => LlamaEngine.subscribe(onChange),
    getSnapshot,
    getSnapshot,
  );
}
