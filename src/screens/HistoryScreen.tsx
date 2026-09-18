import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { saveDocuments } from '@react-native-documents/picker';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from '../components/Button';
import { RootStackParamList } from '../navigation/types';
import {
  deleteConversation,
  exportConversationToFile,
  listConversations,
  loadConversation,
  renameConversation,
} from '../modules/conversations/conversationStore';
import { ConversationIndexEntry } from '../modules/conversations/types';

type Props = NativeStackScreenProps<RootStackParamList, 'History'>;

export const HistoryScreen: React.FC<Props> = ({ navigation }) => {
  const { colors, spacing } = useTheme();
  const [entries, setEntries] = useState<ConversationIndexEntry[]>([]);
  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);

  const refresh = useCallback(async (q?: string) => {
    setEntries(await listConversations(q));
  }, []);

  useEffect(() => {
    refresh();
    const unsubscribe = navigation.addListener('focus', () => refresh(query));
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation]);

  useEffect(() => {
    const handle = setTimeout(() => refresh(query), 200);
    return () => clearTimeout(handle);
  }, [query, refresh]);

  const handleDelete = useCallback(
    (id: string) => {
      Alert.alert('Delete conversation?', 'This cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteConversation(id);
            await refresh(query);
          },
        },
      ]);
    },
    [query, refresh],
  );

  const startRename = useCallback((entry: ConversationIndexEntry) => {
    setRenamingId(entry.id);
    setRenameText(entry.title);
  }, []);

  const commitRename = useCallback(async () => {
    if (!renamingId) return;
    await renameConversation(renamingId, renameText.trim() || 'Untitled chat');
    setRenamingId(null);
    await refresh(query);
  }, [renamingId, renameText, query, refresh]);

  const handleExport = useCallback(async (id: string) => {
    setExportError(null);
    const conversation = await loadConversation(id);
    if (!conversation) return;
    try {
      const filePath = await exportConversationToFile(conversation);
      await saveDocuments({
        sourceUris: [`file://${filePath}`],
        fileName: `${conversation.title}.md`,
        mimeType: 'text/markdown',
      });
    } catch (err) {
      if (err instanceof Error && /cancel/i.test(err.message)) return;
      setExportError(err instanceof Error ? err.message : 'Export failed.');
    }
  }, []);

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <View style={{ padding: spacing.md }}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search conversations"
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel="Search conversations"
          style={[
            styles.search,
            { color: colors.textPrimary, backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        />
        {exportError && <Text style={{ color: colors.danger, marginTop: spacing.sm }}>{exportError}</Text>}
      </View>
      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: spacing.md }}
        ListEmptyComponent={
          <Text style={{ color: colors.textSecondary }}>
            {query ? 'No conversations match your search.' : 'No conversations yet.'}
          </Text>
        }
        renderItem={({ item }) => (
          <View style={[styles.row, { borderColor: colors.border }]}>
            {renamingId === item.id ? (
              <View style={{ flex: 1, flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                <TextInput
                  value={renameText}
                  onChangeText={setRenameText}
                  autoFocus
                  style={[
                    styles.search,
                    { flex: 1, color: colors.textPrimary, borderColor: colors.border },
                  ]}
                  accessibilityLabel="Conversation title"
                />
                <Button label="Save" onPress={commitRename} />
              </View>
            ) : (
              <>
                <View
                  style={{ flex: 1 }}
                  accessible
                  accessibilityLabel={`${item.title}, ${item.messageCount} messages, updated ${item.updatedAtIso}`}
                >
                  <Text
                    style={{ color: colors.textPrimary, fontWeight: '600' }}
                    numberOfLines={1}
                    onPress={() => navigation.navigate('Chat', { conversationId: item.id })}
                  >
                    {item.title}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={1}>
                    {item.modelDisplayName} · {item.messageCount} messages
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={1}>
                    {item.preview}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Button label="Rename" variant="secondary" onPress={() => startRename(item)} />
                  <Button label="Export" variant="secondary" onPress={() => handleExport(item.id)} />
                  <Button label="Delete" variant="danger" onPress={() => handleDelete(item.id)} />
                </View>
              </>
            )}
          </View>
        )}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  search: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    gap: 8,
  },
});
