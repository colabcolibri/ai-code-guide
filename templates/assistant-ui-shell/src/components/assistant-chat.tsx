'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { ASSISTANT_SHELL_CONFIG } from '../config'
import { OverlaySheet } from '../host/overlay-sheet'
import { useKeyboardViewport } from '../host/hooks/use-keyboard-viewport'
import { MOBILE_QUERY, useMediaQuery } from '../host/hooks/use-media-query'
import { useScrollLock } from '../host/hooks/use-scroll-lock'
import { cn } from '../host/utils/cn'
import type { ChatMessage } from '../types'
import { useAssistant, useAssistantShellConfig } from './assistant-provider'
import { AssistantBar } from './assistant-bar'
import { AssistantAvatar } from './assistant-avatar'
import { useAssistantChat, type AssistantChatState } from './use-assistant-chat'

const SHEET_CLASS =
  'fixed inset-0 z-[80] h-full w-full items-end justify-center sm:inset-x-0 sm:top-auto sm:bottom-0 sm:z-[45] sm:h-auto sm:w-auto sm:pointer-events-none sm:px-4 sm:pb-4'

const PANEL_CLASS =
  'flex h-full w-full flex-col overflow-hidden bg-white sm:h-[min(78dvh,44rem)] sm:max-w-lg sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-[0_24px_60px_rgb(15_23_42/0.18)]'

export function AssistantChat() {
  const { copy, transport, locale } = useAssistantShellConfig()
  const { isOpen, open, close } = useAssistant()
  const isMobile = useMediaQuery(MOBILE_QUERY)
  const keyboard = useKeyboardViewport(isOpen && isMobile)
  useScrollLock(isOpen && isMobile)
  const chat = useAssistantChat(transport, locale)
  const scrollMemory = useRef<number | null>(null)

  useEffect(() => {
    if (!isOpen || isMobile) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, isMobile, close])

  return (
    <>
      <div className="h-[calc(6rem+env(safe-area-inset-bottom,0px))]" aria-hidden />
      <AssistantBar visible={!isOpen} ongoing={chat.messages.length > 0} onOpen={open} />
      <OverlaySheet
        open={isOpen}
        modal={isMobile}
        onClose={close}
        label={copy.name}
        className={SHEET_CLASS}
        panelClassName={PANEL_CLASS}
        style={keyboard ? { top: keyboard.top, bottom: 'auto', height: keyboard.height } : undefined}
      >
        <ChatPanel chat={chat} scrollMemory={scrollMemory} keyboardOpen={!!keyboard} autoFocusInput={!isMobile} />
      </OverlaySheet>
    </>
  )
}

function ChatPanel({
  chat,
  scrollMemory,
  keyboardOpen,
  autoFocusInput,
}: {
  chat: AssistantChatState
  scrollMemory: RefObject<number | null>
  keyboardOpen: boolean
  autoFocusInput: boolean
}) {
  const { copy } = useAssistantShellConfig()
  const { close } = useAssistant()
  const { messages, status, send, reset } = chat
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const titleId = useId()
  const busy = status !== 'idle'
  const [confirmingReset, setConfirmingReset] = useState(false)

  useEffect(() => {
    if (autoFocusInput) inputRef.current?.focus()
  }, [autoFocusInput])

  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = scrollMemory.current ?? el.scrollHeight
    const remember = () => {
      scrollMemory.current = el.scrollTop
    }
    el.addEventListener('scroll', remember, { passive: true })
    return () => el.removeEventListener('scroll', remember)
  }, [scrollMemory])

  const conteudo = `${messages.length}:${messages.at(-1)?.content.length ?? 0}:${status}`
  const conteudoAnterior = useRef(conteudo)
  useEffect(() => {
    if (conteudoAnterior.current === conteudo) return
    conteudoAnterior.current = conteudo
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [conteudo])

  const restart = () => {
    scrollMemory.current = null
    setConfirmingReset(false)
    reset()
  }

  const submit = (text: string) => {
    if (busy || !text.trim()) return
    setDraft('')
    void send(text, copy.error).then((accepted) => {
      if (!accepted) setDraft(text)
    })
    if (autoFocusInput) inputRef.current?.focus()
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit(draft)
  }

  return (
    <div role="dialog" aria-modal="false" aria-labelledby={titleId} className="flex min-h-0 flex-1 flex-col">
      <header
        onClick={close}
        className="flex shrink-0 cursor-pointer items-center gap-3 border-b border-slate-200 px-4 pb-2 pt-[max(0.25rem,calc(env(safe-area-inset-top,0px)_-_0.75rem))] select-none sm:pb-3 sm:pt-3"
      >
        <AssistantAvatar size={40} />
        <span className="min-w-0 flex-1">
          <span id={titleId} className="block truncate text-base font-semibold text-slate-900">{copy.name}</span>
          <span className="block truncate text-xs text-slate-500">{copy.role}</span>
        </span>
        {messages.length > 0 ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              setConfirmingReset(true)
            }}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 px-3 text-sm text-slate-600 transition-colors hover:border-slate-400 hover:text-slate-900"
          >
            {copy.restart}
          </button>
        ) : null}
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            close()
          }}
          aria-label={copy.minimize}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          ▾
        </button>
      </header>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5"
      >
        <ol className="flex flex-col gap-3" aria-live="polite">
          <Bubble role="assistant">{copy.greeting}</Bubble>
          {messages.length === 0 ? (
            <li className="flex flex-wrap gap-2 pt-1">
              {copy.suggestions.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => submit(label)}
                  className="rounded-full border border-slate-200 bg-white/70 px-3.5 py-2 text-left text-sm text-slate-900 transition-colors hover:border-slate-400 hover:bg-white"
                >
                  {label}
                </button>
              ))}
            </li>
          ) : null}
          {messages.map((message, index) => (
            <Bubble key={index} role={message.role}>
              {message.content}
            </Bubble>
          ))}
          {status === 'waiting' ? <TypingBubble label={copy.thinking} /> : null}
        </ol>
      </div>

      <footer
        className={cn(
          'shrink-0 px-3 pt-1.5',
          keyboardOpen ? 'pb-1.5' : 'pb-[max(0.375rem,calc(env(safe-area-inset-bottom,0px)*0.25))]'
        )}
      >
        {confirmingReset ? (
          <div
            role="alertdialog"
            aria-labelledby="reset-title"
            aria-describedby="reset-body"
            className="rounded-[1.25rem] border border-slate-200 bg-slate-50 px-4 py-3.5"
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              event.stopPropagation()
              setConfirmingReset(false)
            }}
          >
            <p id="reset-title" className="text-base font-semibold text-slate-900">{copy.confirmReset.title}</p>
            <p id="reset-body" className="mt-1 text-sm leading-snug text-slate-600">{copy.confirmReset.body}</p>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmingReset(false)}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-900 transition-colors hover:border-slate-400"
              >
                {copy.confirmReset.cancel}
              </button>
              <button
                type="button"
                onClick={restart}
                className="rounded-full bg-slate-900 px-4 py-2 text-sm text-white transition-colors hover:bg-blue-600"
              >
                {copy.confirmReset.confirm}
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="flex items-end gap-2 rounded-[1.25rem] border border-slate-200 bg-white px-2 py-1.5 transition-colors focus-within:border-slate-400"
          >
            <label htmlFor="assistant-input" className="sr-only">{copy.placeholder}</label>
            <textarea
              id="assistant-input"
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  submit(draft)
                }
              }}
              rows={1}
              maxLength={ASSISTANT_SHELL_CONFIG.request.maxMessageChars}
              placeholder={copy.placeholder}
              className="field-sizing-content max-h-36 min-h-9 flex-1 resize-none overscroll-contain bg-transparent px-2 py-1.5 text-base text-slate-900 outline-none placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              aria-label={copy.send}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white transition-colors hover:bg-blue-600 disabled:opacity-30"
            >
              ↑
            </button>
          </form>
        )}
        <p className="mt-1.5 px-2 text-center text-[0.6875rem] leading-tight text-slate-500 sm:text-xs sm:leading-snug">
          {copy.note}
        </p>
      </footer>
    </div>
  )
}

const BUBBLE = 'max-w-[88%] rounded-[1.25rem] px-4 py-2.5 text-sm leading-normal sm:text-base sm:leading-relaxed'

function Bubble({ role, children }: { role: ChatMessage['role']; children: string }) {
  if (role === 'user') {
    return (
      <li className="flex justify-end">
        <p className={cn(BUBBLE, 'whitespace-pre-wrap rounded-br-md bg-slate-900 text-white')}>{children}</p>
      </li>
    )
  }
  return (
    <li className="flex justify-start">
      <p className={cn(BUBBLE, 'whitespace-pre-wrap rounded-bl-md border border-slate-200 bg-white text-slate-900')}>
        {children}
      </p>
    </li>
  )
}

function TypingBubble({ label }: { label: string }) {
  return (
    <li className="flex justify-start" role="status" aria-label={label}>
      <span className={cn(BUBBLE, 'flex items-center gap-1.5 rounded-bl-md border border-slate-200 bg-white py-4')}>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400"
            style={{ animationDelay: `${i * 140}ms` }}
            aria-hidden
          />
        ))}
      </span>
    </li>
  )
}
