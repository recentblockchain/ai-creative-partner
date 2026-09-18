import React, { useEffect, useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from '../components/Button';
import { Banner } from '../components/Banner';
import { RootStackParamList } from '../navigation/types';
import {
  getModelSettings,
  ModelSettings,
  resetModelSettings,
  setModelSettings,
} from '../modules/inference/settingsStore';

type Props = NativeStackScreenProps<RootStackParamList, 'ModelSettings'>;

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  hint?: string;
}

const NumberField: React.FC<FieldProps> = ({ label, value, onChangeText, hint }) => {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={{ color: colors.textPrimary, fontWeight: '600', marginBottom: 4 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType="numeric"
        style={[
          styles.input,
          { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface },
        ]}
        accessibilityLabel={label}
      />
      {hint && <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }}>{hint}</Text>}
    </View>
  );
};

export const ModelSettingsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { modelId, modelDisplayName } = route.params;
  const { colors, spacing } = useTheme();
  const [settings, setSettings] = useState<ModelSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getModelSettings(modelId).then(setSettings);
  }, [modelId]);

  if (!settings) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <Text style={{ padding: spacing.md, color: colors.textSecondary }}>Loading…</Text>
      </SafeAreaView>
    );
  }

  function parsePositiveInt(text: string): number | null {
    const n = Number(text);
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.round(n);
  }

  function parseFloatInRange(text: string, min: number, max: number): number | null {
    const n = Number(text);
    if (!Number.isFinite(n) || n < min || n > max) return null;
    return n;
  }

  const handleSave = async () => {
    setError(null);
    setSaved(false);
    if (!settings) return;
    if (settings.context.contextLength <= 0) {
      setError('Context length must be a positive number.');
      return;
    }
    if (settings.generation.temperature < 0 || settings.generation.temperature > 2) {
      setError('Temperature should be between 0 and 2.');
      return;
    }
    await setModelSettings(modelId, settings);
    setSaved(true);
  };

  const handleReset = async () => {
    const defaults = await resetModelSettings(modelId);
    setSettings(defaults);
    setSaved(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: spacing.md }}>
        <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: '700' }} accessibilityRole="header">
          Settings for {modelDisplayName}
        </Text>
        <Text style={{ color: colors.textSecondary, marginTop: 4, marginBottom: spacing.md }}>
          Changes apply the next time this model is loaded. Defaults are safe for most phones;
          only change these if you know what you're adjusting.
        </Text>

        {error && <Banner tone="danger" message={error} />}
        {saved && !error && <Banner tone="info" message="Saved." />}

        <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Context</Text>
        <NumberField
          label="Context length (tokens)"
          value={String(settings.context.contextLength)}
          onChangeText={(t) =>
            setSettings({
              ...settings,
              context: { ...settings.context, contextLength: parsePositiveInt(t) ?? settings.context.contextLength },
            })
          }
          hint="Higher values use more memory and slow down loading."
        />
        <NumberField
          label="CPU threads"
          value={String(settings.context.threads)}
          onChangeText={(t) =>
            setSettings({
              ...settings,
              context: { ...settings.context, threads: parsePositiveInt(t) ?? settings.context.threads },
            })
          }
        />

        <Text style={[styles.sectionHeading, { color: colors.textPrimary }]}>Generation (advanced)</Text>
        <NumberField
          label="Temperature (0–2)"
          value={String(settings.generation.temperature)}
          onChangeText={(t) =>
            setSettings({
              ...settings,
              generation: {
                ...settings.generation,
                temperature: parseFloatInRange(t, 0, 2) ?? settings.generation.temperature,
              },
            })
          }
          hint="Higher = more random/creative. Lower = more focused/deterministic."
        />
        <NumberField
          label="Top-K"
          value={String(settings.generation.topK)}
          onChangeText={(t) =>
            setSettings({
              ...settings,
              generation: { ...settings.generation, topK: parsePositiveInt(t) ?? settings.generation.topK },
            })
          }
        />
        <NumberField
          label="Top-P (0–1)"
          value={String(settings.generation.topP)}
          onChangeText={(t) =>
            setSettings({
              ...settings,
              generation: {
                ...settings.generation,
                topP: parseFloatInRange(t, 0, 1) ?? settings.generation.topP,
              },
            })
          }
        />
        <NumberField
          label="Max tokens per reply"
          value={String(settings.generation.maxTokens)}
          onChangeText={(t) =>
            setSettings({
              ...settings,
              generation: {
                ...settings.generation,
                maxTokens: parsePositiveInt(t) ?? settings.generation.maxTokens,
              },
            })
          }
        />
        <NumberField
          label="Repeat penalty"
          value={String(settings.generation.repeatPenalty)}
          onChangeText={(t) =>
            setSettings({
              ...settings,
              generation: {
                ...settings.generation,
                repeatPenalty: parseFloatInRange(t, 0.5, 3) ?? settings.generation.repeatPenalty,
              },
            })
          }
        />

        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
          <Button label="Save" onPress={handleSave} />
          <Button label="Reset to defaults" variant="secondary" onPress={handleReset} />
          <Button label="Back" variant="secondary" onPress={() => navigation.goBack()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 8,
  },
});
