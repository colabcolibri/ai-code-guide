import { ASSISTANT_SHELL_CONFIG } from './config'
import type { ChatMessage, Conversation } from './types'

const { storageKey } = ASSISTANT_SHELL_CONFIG

export function newConversation(): Conversation {
  return { id: crypto.randomUUID(), startedAt: new Date().toISOString(), messages: [] }
}

const isMessage = (m: unknown): m is ChatMessage =>
  typeof m === 'object' &&
  m !== null &&
  ((m as ChatMessage).role === 'user' || (m as ChatMessage).role === 'assistant') &&
  typeof (m as ChatMessage).content === 'string'

export function loadConversation(): Conversation {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') as Partial<Conversation> | null
    if (stored?.id && stored.startedAt && Array.isArray(stored.messages)) {
      return { ...stored, messages: stored.messages.filter(isMessage) } as Conversation
    }
  } catch {
    // storage indisponível ou corrompido
  }
  return newConversation()
}

export function storeConversation(conversation: Conversation) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(conversation))
  } catch {
    // modo privado / quota
  }
}
