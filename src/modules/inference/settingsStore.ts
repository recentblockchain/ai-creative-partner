import { getJson, setJson, StorageKeys } from '../storage/keyValueStore';
import {
  ContextSettings,
  DEFAULT_CONTEXT_SETTINGS,
  DEFAULT_GENERATION_SETTINGS,
  GenerationSettings,
} from './types';

export interface ModelSettings {
  context: ContextSettings;
  generation: GenerationSettings;
}

type SettingsMap = Record<string, ModelSettings>;

export function defaultModelSettings(): ModelSettings {
  return {
    context: { ...DEFAULT_CONTEXT_SETTINGS },
    generation: { ...DEFAULT_GENERATION_SETTINGS },
  };
}

async function readAll(): Promise<SettingsMap> {
  return getJson<SettingsMap>(StorageKeys.generationSettings, {});
}

export async function getModelSettings(modelId: string): Promise<ModelSettings> {
  const all = await readAll();
  return all[modelId] ?? defaultModelSettings();
}

export async function setModelSettings(modelId: string, settings: ModelSettings): Promise<void> {
  const all = await readAll();
  all[modelId] = settings;
  await setJson(StorageKeys.generationSettings, all);
}

export async function resetModelSettings(modelId: string): Promise<ModelSettings> {
  const defaults = defaultModelSettings();
  await setModelSettings(modelId, defaults);
  return defaults;
}
