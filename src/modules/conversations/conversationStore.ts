import * as RNFS from '@dr.pogodin/react-native-fs';
import { paths, ensureStorageDirs } from '../storage/paths';
import { getJson, setJson, StorageKeys } from '../storage/keyValueStore';
import { Conversation, ConversationIndexEntry, StoredMessage } from './types';

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function conversationPath(id: string): string {
  return `${paths.conversations}/${id}.json`;
}

function buildIndexEntry(conversation: Conversation): ConversationIndexEntry {
  const preview = conversation.messages.at(-1)?.content.slice(0, 140) ?? '';
  const searchText = [
    conversation.title,
    ...conversation.messages.slice(-20).map((m) => m.content),
  ]
    .join(' \n ')
    .toLowerCase()
    .slice(0, 4000);
  return {
    id: conversation.id,
    title: conversation.title,
    modelDisplayName: conversation.modelDisplayName,
    updatedAtIso: conversation.updatedAtIso,
    messageCount: conversation.messages.length,
    preview,
    searchText,
  };
}

async function readIndex(): Promise<ConversationIndexEntry[]> {
  return getJson<ConversationIndexEntry[]>(StorageKeys.conversationIndex, []);
}

async function writeIndex(entries: ConversationIndexEntry[]): Promise<void> {
  await setJson(StorageKeys.conversationIndex, entries);
}

function defaultTitle(firstUserMessage: string | undefined): string {
  if (!firstUserMessage) return 'New chat';
  const trimmed = firstUserMessage.trim().replace(/\s+/g, ' ');
  return trimmed.length > 48 ? `${trimmed.slice(0, 48)}…` : trimmed || 'New chat';
}

export async function createConversation(
  modelId: string | null,
  modelDisplayName: string,
): Promise<Conversation> {
  await ensureStorageDirs();
  const now = new Date().toISOString();
  const conversation: Conversation = {
    id: makeId(),
    title: 'New chat',
    modelDisplayName,
    modelId,
    createdAtIso: now,
    updatedAtIso: now,
    messages: [],
  };
  await RNFS.writeFile(conversationPath(conversation.id), JSON.stringify(conversation), 'utf8');
  const index = await readIndex();
  await writeIndex([buildIndexEntry(conversation), ...index]);
  return conversation;
}

export async function loadConversation(id: string): Promise<Conversation | null> {
  try {
    const raw = await RNFS.readFile(conversationPath(id), 'utf8');
    return JSON.parse(raw) as Conversation;
  } catch {
    return null;
  }
}

/** Appends messages and persists. Auto-titles the conversation from the first user message. */
export async function appendMessages(
  conversation: Conversation,
  newMessages: Omit<StoredMessage, 'id' | 'createdAtIso'>[],
): Promise<Conversation> {
  const now = new Date().toISOString();
  const withIds: StoredMessage[] = newMessages.map((m) => ({
    ...m,
    id: makeId(),
    createdAtIso: now,
  }));
  const messages = [...conversation.messages, ...withIds];
  const isFirstUserMessage = conversation.title === 'New chat';
  const firstUser = messages.find((m) => m.role === 'user')?.content;
  const updated: Conversation = {
    ...conversation,
    messages,
    updatedAtIso: now,
    title: isFirstUserMessage ? defaultTitle(firstUser) : conversation.title,
  };
  await RNFS.writeFile(conversationPath(updated.id), JSON.stringify(updated), 'utf8');
  const index = await readIndex();
  const nextIndex = [
    buildIndexEntry(updated),
    ...index.filter((entry) => entry.id !== updated.id),
  ];
  await writeIndex(nextIndex);
  return updated;
}

export async function renameConversation(id: string, title: string): Promise<void> {
  const conversation = await loadConversation(id);
  if (!conversation) return;
  const updated: Conversation = { ...conversation, title, updatedAtIso: new Date().toISOString() };
  await RNFS.writeFile(conversationPath(updated.id), JSON.stringify(updated), 'utf8');
  const index = await readIndex();
  await writeIndex(index.map((entry) => (entry.id === id ? buildIndexEntry(updated) : entry)));
}

export async function deleteConversation(id: string): Promise<void> {
  await RNFS.unlink(conversationPath(id)).catch(() => undefined);
  const index = await readIndex();
  await writeIndex(index.filter((entry) => entry.id !== id));
}

export async function listConversations(query?: string): Promise<ConversationIndexEntry[]> {
  const index = await readIndex();
  // Newest first. Ties (possible when two conversations update within the
  // same millisecond) fall back to id, which embeds Date.now() and is at
  // least as fine-grained, so ordering stays deterministic either way.
  const sorted = [...index].sort((a, b) => {
    if (a.updatedAtIso !== b.updatedAtIso) {
      return a.updatedAtIso < b.updatedAtIso ? 1 : -1;
    }
    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  });
  if (!query?.trim()) return sorted;
  const needle = query.trim().toLowerCase();
  return sorted.filter(
    (entry) => entry.title.toLowerCase().includes(needle) || entry.searchText.includes(needle),
  );
}

/** Serializes a conversation to a readable Markdown transcript for export. */
export function conversationToMarkdown(conversation: Conversation): string {
  const lines = [
    `# ${conversation.title}`,
    '',
    `Model: ${conversation.modelDisplayName}`,
    `Created: ${conversation.createdAtIso}`,
    '',
  ];
  for (const message of conversation.messages) {
    const speaker = message.role === 'user' ? 'You' : message.role === 'assistant' ? 'Assistant' : 'System';
    lines.push(`**${speaker}** (${message.createdAtIso}):`, '', message.content, '');
  }
  return lines.join('\n');
}

export async function exportConversationToFile(conversation: Conversation): Promise<string> {
  await ensureStorageDirs();
  const fileName = `${conversation.title.replace(/[^A-Za-z0-9._-]/g, '_')}-${conversation.id}.md`;
  const filePath = `${paths.exports}/${fileName}`;
  await RNFS.writeFile(filePath, conversationToMarkdown(conversation), 'utf8');
  return filePath;
}
