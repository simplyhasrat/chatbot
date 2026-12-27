import type { Chat } from './types';

export const CHAT_KEY = 'documind-chats-v1';
export const ACTIVE_KEY = 'documind-active-v1';

export const newChat = (): Chat => ({ id: crypto.randomUUID(), title: 'New conversation', updatedAt: Date.now(), turns: [] });

export function initialChats(userId: string): Chat[] {
  try {
    const saved = localStorage.getItem(`${CHAT_KEY}:${userId}`);
    const stored = JSON.parse(saved || 'null');
    return Array.isArray(stored) && stored.length ? stored : [newChat()];
  } catch {
    return [newChat()];
  }
}

export function initialActiveId(userId: string): string {
  return localStorage.getItem(`${ACTIVE_KEY}:${userId}`) || '';
}
