import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from '../components/Button';
import { Banner } from '../components/Banner';
import { RootStackParamList } from '../navigation/types';
import {
  deleteInstalledModel,
  formatBytes,
  getActiveModelId,
  importModelFromDevice,
  InsufficientStorageError,
  listInstalledModels,
  setActiveModelId,
  UnsupportedModelFileError,
} from '../modules/models/modelStorage';
import { InstalledModel } from '../modules/models/types';
import { MODEL_CATALOG } from '../modules/models/modelCatalog';
import { LlamaEngine } from '../modules/inference/LlamaEngine';
import { useLlamaEngineState } from '../modules/inference/useLlamaEngine';
import { MemoryCheckResult } from '../modules/inference/memoryHeuristic';
import { getModelSettings } from '../modules/inference/settingsStore';
import { isOfflineModeEnabled, setOfflineMode } from '../modules/network/NetworkControl';

type Props = NativeStackScreenProps<RootStackParamList, 'Models'>;

export const ModelsScreen: React.FC<Props> = ({ navigation }) => {
  const { colors, spacing } = useTheme();
  const engineState = useLlamaEngineState();

  const [models, setModels] = useState<InstalledModel[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [memoryWarning, setMemoryWarning] = useState<MemoryCheckResult | null>(null);
  const [loadingModelId, setLoadingModelId] = useState<string | null>(null);
  const [offlineMode, setOfflineModeState] = useState(false);

  const refresh = useCallback(async () => {
    const [installed, active, offline] = await Promise.all([
      listInstalledModels(),
      getActiveModelId(),
      isOfflineModeEnabled(),
    ]);
    setModels(installed);
    setActiveId(active);
    setOfflineModeState(offline);
  }, []);

  useEffect(() => {
    refresh();
    const unsubscribe = navigation.addListener('focus', refresh);
    return unsubscribe;
  }, [navigation, refresh]);

  const handleImport = useCallback(async () => {
    setImportError(null);
    setImporting(true);
    try {
      await importModelFromDevice();
      await refresh();
    } catch (err) {
      if (err instanceof UnsupportedModelFileError || err instanceof InsufficientStorageError) {
        setImportError(err.message);
      } else if (err instanceof Error && err.message === 'User canceled document picker') {
        // Not an error — user backed out of the picker.
      } else if (err instanceof Error) {
        setImportError(`Import failed: ${err.message}`);
      } else {
        setImportError('Import failed for an unknown reason.');
      }
    } finally {
      setImporting(false);
    }
  }, [refresh]);

  const handleLoad = useCallback(
    async (model: InstalledModel) => {
      setLoadError(null);
      setMemoryWarning(null);
      setLoadingModelId(model.id);
      try {
        const settings = await getModelSettings(model.id);
        const { memoryCheck } = await LlamaEngine.loadModel(
          model.filePath,
          model.fileSizeBytes,
          settings.context,
        );
        if (memoryCheck.likelyInsufficient) {
          setMemoryWarning(memoryCheck);
        }
        await setActiveModelId(model.id);
        setActiveId(model.id);
        navigation.navigate('Chat', {});
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Could not load this model.');
      } finally {
        setLoadingModelId(null);
      }
    },
    [navigation],
  );

  const handleUnload = useCallback(async () => {
    await LlamaEngine.unloadModel();
    await setActiveModelId(null);
    setActiveId(null);
  }, []);

  const handleDelete = useCallback(
    async (model: InstalledModel) => {
      if (engineState.loadedModelPath === model.filePath) {
        await LlamaEngine.unloadModel();
      }
      await deleteInstalledModel(model.id);
      await refresh();
    },
    [engineState.loadedModelPath, refresh],
  );

  const handleToggleOffline = useCallback(async (value: boolean) => {
    setOfflineModeState(value);
    await setOfflineMode(value);
  }, []);

  const catalogEntry = MODEL_CATALOG[0];

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <FlatList
        contentContainerStyle={{ padding: spacing.md }}
        data={models}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View>
            <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
              Models
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Import a GGUF model file to run entirely on this device. Nothing you type is ever
              sent anywhere.
            </Text>

            {importError && <Banner tone="danger" message={importError} />}
            {loadError && <Banner tone="danger" message={loadError} />}
            {memoryWarning && (
              <Banner
                tone="warning"
                message={
                  `This model (${formatBytes(memoryWarning.modelSizeBytes)}) may not fit in the ` +
                  `~${formatBytes(memoryWarning.availableMemoryBytes)} of memory currently free ` +
                  '(estimate only). Generation may be slow, or the app may need to be closed and reopened.'
                }
              />
            )}

            <View style={{ marginVertical: spacing.md, flexDirection: 'row', gap: spacing.sm }}>
              <Button label="Import model file (.gguf)" onPress={handleImport} loading={importing} />
              <Button label="History" variant="secondary" onPress={() => navigation.navigate('History')} />
            </View>

            <View
              style={[
                styles.offlineRow,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>Offline mode</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  When on, Iarthm refuses to make any network request (downloads, update checks).
                  Chat always runs on-device either way.
                </Text>
              </View>
              <Switch
                value={offlineMode}
                onValueChange={handleToggleOffline}
                accessibilityLabel="Offline mode"
                accessibilityHint="When on, blocks all app-initiated network requests"
              />
            </View>

            {engineState.loadedModelPath && (
              <View
                style={[
                  styles.activeCard,
                  { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                ]}
              >
                <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>
                  Loaded: {models.find((m) => m.id === activeId)?.displayName ?? 'model'}
                </Text>
                {engineState.loadInfo && (
                  <Text style={{ color: colors.textSecondary, marginTop: 4 }}>
                    Context {engineState.loadInfo.contextLength} tokens ·{' '}
                    {engineState.loadInfo.gpuAccelerated ? 'GPU accelerated' : 'CPU only'} ·{' '}
                    Chat template:{' '}
                    {engineState.loadInfo.chatTemplateAvailable
                      ? engineState.loadInfo.chatTemplateSource
                      : 'none found'}
                  </Text>
                )}
                {!engineState.loadInfo?.chatTemplateAvailable && (
                  <Text style={{ color: colors.warning, marginTop: 4 }}>
                    This model has no chat template in its GGUF metadata. Responses will use a
                    plain fallback format and may be lower quality.
                  </Text>
                )}
                <View style={{ flexDirection: 'row', marginTop: spacing.sm, gap: spacing.sm }}>
                  <Button label="Open chat" onPress={() => navigation.navigate('Chat', {})} />
                  <Button label="Unload" variant="secondary" onPress={handleUnload} />
                </View>
              </View>
            )}

            <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
              Installed on this device
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <ModelRow
            model={item}
            isActive={engineState.loadedModelPath === item.filePath}
            isLoading={loadingModelId === item.id}
            onLoad={() => handleLoad(item)}
            onDelete={() => handleDelete(item)}
            onSettings={() =>
              navigation.navigate('ModelSettings', {
                modelId: item.id,
                modelDisplayName: item.displayName,
              })
            }
          />
        )}
        ListEmptyComponent={
          <Text style={{ color: colors.textSecondary, marginTop: spacing.sm }}>
            No models installed yet. Import a .gguf file to get started.
          </Text>
        }
        ListFooterComponent={
          <View style={{ marginTop: spacing.lg }}>
            <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>
              Recommended for testing
            </Text>
            <View
              style={[
                styles.catalogCard,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>
                {catalogEntry.displayName}
              </Text>
              <Text style={{ color: colors.textSecondary, marginTop: 4 }}>
                {catalogEntry.description}
              </Text>
              <Text style={{ color: colors.textSecondary, marginTop: spacing.sm, fontSize: 12 }}>
                Developer: {catalogEntry.provenance.originalDeveloper} (
                {catalogEntry.provenance.originalDeveloperRegion}) · License:{' '}
                {catalogEntry.provenance.license}
              </Text>
              <Text style={{ color: colors.warning, marginTop: spacing.sm, fontSize: 12 }}>
                {catalogEntry.verification.note}
              </Text>
              <Text style={{ color: colors.textSecondary, marginTop: spacing.sm, fontSize: 12 }}>
                In-app download for this model is not yet enabled (see note above). Download a
                Llama 3.2 1B Instruct GGUF file yourself from a source you trust and use "Import
                model file" above to add it.
              </Text>
            </View>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const ModelRow: React.FC<{
  model: InstalledModel;
  isActive: boolean;
  isLoading: boolean;
  onLoad: () => void;
  onDelete: () => void;
  onSettings: () => void;
}> = ({ model, isActive, isLoading, onLoad, onDelete, onSettings }) => {
  const { colors, spacing } = useTheme();
  return (
    <View style={[styles.modelRow, { borderColor: colors.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.textPrimary, fontWeight: '600' }} numberOfLines={1}>
          {model.displayName}
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
          {formatBytes(model.fileSizeBytes)} · {model.sourceKind === 'imported' ? 'Imported' : 'Downloaded'}
        </Text>
        {model.provenance && (
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            {model.provenance.originalDeveloper} · {model.provenance.license}
          </Text>
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
        {isLoading ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <Button label={isActive ? 'Loaded' : 'Load'} onPress={onLoad} disabled={isActive} />
        )}
        <Button label="Settings" variant="secondary" onPress={onSettings} />
        <Button label="Delete" variant="danger" onPress={onDelete} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  title: { fontSize: 26, fontWeight: '700' },
  subtitle: { fontSize: 14, marginTop: 4, lineHeight: 20 },
  sectionHeading: { fontSize: 16, fontWeight: '700', marginTop: 8, marginBottom: 8 },
  activeCard: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 8 },
  offlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    gap: 8,
  },
  catalogCard: { borderWidth: 1, borderRadius: 12, padding: 12 },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    gap: 8,
  },
});
