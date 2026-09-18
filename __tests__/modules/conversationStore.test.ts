import AsyncStorage from '@react-native-async-storage/async-storage';

const rnfsMock = require('@dr.pogodin/react-native-fs') as {
  __reset: () => void;
};

import {
  appendMessages,
  conversationToMarkdown,
  createConversation,
  deleteConversation,
  listConversations,
  loadConversation,
  renameConversation,
} from '../../src/modules/conversations/conversationStore';

describe('conversationStore', () => {
  beforeEach(async () => {
    rnfsMock.__reset();
    await AsyncStorage.clear();
  });

  it('creates a conversation, auto-titles it from the first user message, and persists it', async () => {
    const conversation = await createConversation('model-1', 'Test Model');
    expect(conversation.title).toBe('New chat');

    const updated = await appendMessages(conversation, [
      { role: 'user', content: 'What is the capital of France?' },
      { role: 'assistant', content: 'Paris.' },
    ]);
    expect(updated.title).toBe('What is the capital of France?');
    expect(updated.messages).toHaveLength(2);

    const reloaded = await loadConversation(conversation.id);
    expect(reloaded?.messages).toHaveLength(2);
    expect(reloaded?.messages[1].content).toBe('Paris.');
  });

  it('does not re-title a conversation after the first exchange', async () => {
    const conversation = await createConversation(null, 'Test Model');
    const first = await appendMessages(conversation, [
      { role: 'user', content: 'First question' },
      { role: 'assistant', content: 'First answer' },
    ]);
    const second = await appendMessages(first, [
      { role: 'user', content: 'Second question' },
      { role: 'assistant', content: 'Second answer' },
    ]);
    expect(second.title).toBe('First question');
  });

  it('lists conversations newest-first and supports search over title and recent content', async () => {
    const a = await createConversation(null, 'Model A');
    await appendMessages(a, [
      { role: 'user', content: 'Tell me about giraffes' },
      { role: 'assistant', content: 'Giraffes are tall mammals.' },
    ]);
    const b = await createConversation(null, 'Model A');
    await appendMessages(b, [
      { role: 'user', content: 'Explain quicksort' },
      { role: 'assistant', content: 'Quicksort is a divide and conquer algorithm.' },
    ]);

    const all = await listConversations();
    expect(all.map((e) => e.id)).toEqual([b.id, a.id]);

    const filtered = await listConversations('giraffe');
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(a.id);
  });

  it('renames a conversation', async () => {
    const conversation = await createConversation(null, 'Model A');
    await renameConversation(conversation.id, 'My custom title');
    const reloaded = await loadConversation(conversation.id);
    expect(reloaded?.title).toBe('My custom title');
    const index = await listConversations();
    expect(index.find((e) => e.id === conversation.id)?.title).toBe('My custom title');
  });

  it('deletes a conversation and removes it from the index', async () => {
    const conversation = await createConversation(null, 'Model A');
    await deleteConversation(conversation.id);
    expect(await loadConversation(conversation.id)).toBeNull();
    const index = await listConversations();
    expect(index.find((e) => e.id === conversation.id)).toBeUndefined();
  });

  it('renders a readable markdown transcript for export', async () => {
    const conversation = await createConversation(null, 'Model A');
    const updated = await appendMessages(conversation, [
      { role: 'user', content: 'Hello' },
      { role: 'assistant', content: 'Hi there' },
    ]);
    const markdown = conversationToMarkdown(updated);
    expect(markdown).toContain('**You**');
    expect(markdown).toContain('**Assistant**');
    expect(markdown).toContain('Hello');
    expect(markdown).toContain('Hi there');
  });
});
