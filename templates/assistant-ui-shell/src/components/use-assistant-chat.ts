'use client'

import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react'
import { ASSISTANT_SHELL_CONFIG } from '../config'
import { loadConversation, newConversation, storeConversation } from '../conversation-store'
import type { AssistantTransport, ChatMessage, ChatStatus, Conversation } from '../types'

const { maxHistoryMessages, maxAssistantChars } = ASSISTANT_SHELL_CONFIG.request

function historyFor(messages: ChatMessage[]): ChatMessage[] {
  const recent = messages
    .slice(-maxHistoryMessages)
    .map((m) => (m.role === 'assistant' ? { ...m, content: m.content.slice(0, maxAssistantChars) } : m))
  const firstUser = recent.findIndex((m) => m.role === 'user')
  return firstUser < 0 ? [] : recent.slice(firstUser)
}

export function useAssistantChat(transport: AssistantTransport, locale = 'pt-BR') {
  const [conversation, setConversation] = useState<Conversation | null>(null)
  const [status, setStatus] = useState<ChatStatus>('idle')
  const abortRef = useRef<AbortController | null>(null)
  const messages = conversation?.messages ?? []

  const setMessages = (update: SetStateAction<ChatMessage[]>) =>
    setConversation((current) => {
      const base = current ?? newConversation()
      return { ...base, messages: typeof update === 'function' ? update(base.messages) : update }
    })

  useEffect(() => {
    setConversation(loadConversation())
    return () => abortRef.current?.abort()
  }, [])

  useEffect(() => {
    if (conversation && status === 'idle') storeConversation(conversation)
  }, [conversation, status])

  const send = useCallback(
    async (text: string, errorMessage: string): Promise<boolean> => {
      const content = text.trim()
      const conversationId = conversation?.id
      if (!content || !conversationId || status !== 'idle') return false

      const next: ChatMessage[] = [...messages, { role: 'user', content }]
      setMessages(next)
      setStatus('waiting')
      const controller = new AbortController()
      abortRef.current = controller

      try {
        const response = await transport.send({
          conversationId,
          locale,
          messages: historyFor(next),
        })

        if (!response.ok || !response.body) {
          setMessages((current) => [...current, { role: 'assistant', content: errorMessage }])
          return true
        }

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let raw = ''
        setStatus('streaming')
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          raw += decoder.decode(value, { stream: true })
          setMessages((current) => {
            const last = current[current.length - 1]
            if (last?.role !== 'assistant') return [...current, { role: 'assistant', content: raw }]
            return [...current.slice(0, -1), { ...last, content: raw }]
          })
        }
        return true
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          setMessages((current) => [...current, { role: 'assistant', content: errorMessage }])
        }
        return true
      } finally {
        abortRef.current = null
        setStatus('idle')
      }
    },
    [conversation?.id, locale, messages, status, transport]
  )

  const reset = useCallback(() => {
    abortRef.current?.abort()
    setConversation(newConversation())
    setStatus('idle')
  }, [])

  return { messages, status, send, reset }
}

export type AssistantChatState = ReturnType<typeof useAssistantChat>
