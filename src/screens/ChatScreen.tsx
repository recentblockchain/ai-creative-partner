import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from '../components/Button';
import { Banner } from '../components/Banner';
import { RootStackParamList } from '../navigation/types';
import { LlamaEngine } from '../modules/inference/LlamaEngine';
import { useLlamaEngineState } from '../modules/inference/useLlamaEngine';
import { ChatMessage } from '../modules/inference/types';
import { NoModelLoadedError } from '../modules/inference/errors';
import { getModelSettings, ModelSettings } from '../modules/inference/settingsStore';
import { getActiveModelId, listInstalledModels } from '../modules/models/modelStorage';
import {
  appendMessages,
  createConversation,
  loadConversation,
} from '../modules/conversations/conversationStore';
import { Conversation, StoredMessage } from '../modules/conversations/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Chat'>;

interface DisplayMessage extends ChatMessage {
  id: string;
}

let idCounter = 0;
function nextId(): string {
  idCounter += 1;
  return `m${idCounter}`;
}

function toDisplay(messages: StoredMessage[]): DisplayMessage[] {
  return messages.map((m) => ({ id: m.id, role: m.role, content: m.content }));
}

export const ChatScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, spacing } = useTheme();
  const engineState = useLlamaEngineState();

  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contextUsage, setContextUsage] = useState<{ used: number; limit: number; full: boolean } | null>(
    null,
  );
  const listRef = useRef<FlatList<DisplayMessage>>(null);
  const conversationRef = useRef<Conversation | null>(null);
  const settingsRef = useRef<ModelSettings | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const activeModelId = await getActiveModelId();
      if (!activeModelId) return;
      const installed = await listInstalledModels();
      const model = installed.find((m) => m.id === activeModelId);
      const settings = await getModelSettings(activeModelId);
      if (cancelled) return;
      settingsRef.current = settings;

      if (route.params?.conversationId) {
        const existing = await loadConversation(route.params.conversationId);
        if (existing && !cancelled) {
          conversationRef.current = existing;
          setMessages(toDisplay(existing.messages));
        }
      } else {
        conversationRef.current = null;
        setMessages([]);
      }
      void model; // reserved for future use (per-model chat title fallback)
    })();
    return () => {
      cancelled = true;
    };
  }, [route.params?.conversationId]);

  useEffect(() => {
    if (engineState.status !== 'ready' && engineState.status !== 'generating' && !isGenerating) {
      // The model was unloaded elsewhere (e.g. Models screen, or the OS
      // reclaimed memory); send the user back rather than showing a dead chat.
      if (!engineState.loadedModelPath) {
        navigation.goBack();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineState.loadedModelPath]);

  const persistTurn = useCallback(
    async (userText: string, assistantText: string, modelDisplayName: string) => {
      if (!conversationRef.current) {
        const activeModelId = await getActiveModelId();
        conversationRef.current = await createConversation(activeModelId, modelDisplayName);
      }
      conversationRef.current = await appendMessages(conversationRef.current, [
        { role: 'user', content: userText },
        { role: 'assistant', content: assistantText },
      ]);
    },
    [],
  );

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || isGenerating) return;

    setError(null);
    const userMessage: DisplayMessage = { id: nextId(), role: 'user', content: text };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setStreamingText('');
    setIsGenerating(true);

    try {
      const generation = settingsRef.current?.generation;
      const contextLimit = settingsRef.current?.context.contextLength ?? engineState.loadInfo?.contextLength ?? 0;
      if (!generation) throw new NoModelLoadedError();

      const result = await LlamaEngine.generate(
        nextMessages.map(({ role, content }) => ({ role, content })),
        generation,
        (_delta, data) => {
          setStreamingText((prev) => (data.accumulated_text ? data.accumulated_text : prev + _delta));
        },
      );
      setMessages((prev) => [...prev, { id: nextId(), role: 'assistant', content: result.content }]);
      setContextUsage({
        used: result.tokens_evaluated + result.tokens_predicted,
        limit: contextLimit,
        full: result.context_full || result.truncated,
      });

      const installed = await listInstalledModels();
      const activeModelId = await getActiveModelId();
      const modelDisplayName =
        installed.find((m) => m.id === activeModelId)?.displayName ?? 'Unknown model';
      await persistTurn(text, result.content, modelDisplayName);
    } catch (err) {
      if (err instanceof NoModelLoadedError) {
        setError(err.message);
        navigation.goBack();
      } else {
        setError(err instanceof Error ? err.message : 'Generation failed.');
      }
    } finally {
      setStreamingText('');
      setIsGenerating(false);
    }
  }, [input, isGenerating, messages, navigation, persistTurn, engineState.loadInfo?.contextLength]);

  const handleStop = useCallback(async () => {
    await LlamaEngine.stop();
  }, []);

  useEffect(() => {
    if (messages.length > 0 || streamingText) {
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    }
  }, [messages.length, streamingText]);

  const renderMessage = ({ item }: { item: DisplayMessage }) => {
    const isUser = item.role === 'user';
    return (
      <View
        style={[
          styles.bubble,
          {
            alignSelf: isUser ? 'flex-end' : 'flex-start',
            backgroundColor: isUser ? colors.bubbleUser : colors.bubbleAssistant,
          },
        ]}
        accessibilityLabel={`${isUser ? 'You' : 'Assistant'} said: ${item.content}`}
      >
        <Text
          style={{ color: isUser ? colors.bubbleUserText : colors.bubbleAssistantText, fontSize: 16 }}
          selectable
        >
          {item.content}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {error && (
          <View style={{ paddingHorizontal: spacing.md }}>
            <Banner tone="danger" message={error} />
          </View>
        )}
        {contextUsage?.full && (
          <View style={{ paddingHorizontal: spacing.md }}>
            <Banner
              tone="warning"
              message="This conversation has filled the model's context window. Older messages may be dropped or the reply truncated. Consider starting a new chat."
            />
          </View>
        )}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
          ListFooterComponent={
            streamingText ? (
              <View
                style={[styles.bubble, { alignSelf: 'flex-start', backgroundColor: colors.bubbleAssistant }]}
                accessibilityLiveRegion="polite"
              >
                <Text style={{ color: colors.bubbleAssistantText, fontSize: 16 }}>{streamingText}</Text>
              </View>
            ) : null
          }
        />

        {contextUsage && (
          <Text
            style={{ color: colors.textSecondary, fontSize: 12, paddingHorizontal: spacing.md }}
            accessibilityLabel={`Context used: ${contextUsage.used} of ${contextUsage.limit} tokens`}
          >
            Context: {contextUsage.used}/{contextUsage.limit} tokens
          </Text>
        )}

        <View style={[styles.inputRow, { borderColor: colors.border, padding: spacing.sm }]}>
          <TextInput
            style={[
              styles.input,
              { color: colors.textPrimary, backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            value={input}
            onChangeText={setInput}
            placeholder="Message Iarthm"
            placeholderTextColor={colors.textSecondary}
            multiline
            editable={!isGenerating}
            accessibilityLabel="Message input"
            maxFontSizeMultiplier={2}
          />
          {isGenerating ? (
            <Button label="Stop" variant="danger" onPress={handleStop} accessibilityHint="Stops generation" />
          ) : (
            <Button
              label="Send"
              onPress={handleSend}
              disabled={!input.trim()}
              accessibilityHint="Sends your message"
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bubble: {
    maxWidth: '85%',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    maxHeight: 120,
    fontSize: 16,
  },
});
