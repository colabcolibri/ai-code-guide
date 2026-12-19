/** Ajuste limites e chaves ao colar no projeto. */
export const ASSISTANT_SHELL_CONFIG = {
  storageKey: 'assistant-chat-shell-v1',
  request: {
    maxMessageChars: 1500,
    maxAssistantChars: 4000,
    maxHistoryMessages: 8,
  },
  demo: {
    streamCharDelayMs: 10,
  },
} as const
