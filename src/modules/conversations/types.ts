export interface StoredMessage {
  id: string;
  role: 'system' | 'user' | 'assistant';
  content: string;
  createdAtIso: string;
}

export interface Conversation {
  id: string;
  title: string;
  modelDisplayName: string;
  modelId: string | null;
  createdAtIso: string;
  updatedAtIso: string;
  messages: StoredMessage[];
}

/** Lightweight entry kept in AsyncStorage so the History screen can list/search without reading every conversation file. */
export interface ConversationIndexEntry {
  id: string;
  title: string;
  modelDisplayName: string;
  updatedAtIso: string;
  messageCount: number;
  preview: string;
  /** Lowercased title + a slice of message content, used for local substring search. */
  searchText: string;
}
