export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface Conversation {
  id: string
  startedAt: string
  messages: ChatMessage[]
}

export type ChatStatus = 'idle' | 'waiting' | 'streaming'

export type AssistantTransport = {
  send: (input: {
    conversationId: string
    locale: string
    messages: ChatMessage[]
  }) => Promise<Response>
}

export type AssistantCopy = {
  name: string
  role: string
  barLabel: string
  barHint: string
  barContinue: string
  greeting: string
  thinking: string
  placeholder: string
  send: string
  minimize: string
  restart: string
  error: string
  note: string
  confirmReset: { title: string; body: string; cancel: string; confirm: string }
  suggestions: string[]
}
