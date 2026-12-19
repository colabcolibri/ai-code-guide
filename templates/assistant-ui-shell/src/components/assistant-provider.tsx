'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { defaultCopyPt } from '../copy.pt'
import { demoTransport } from '../default-transport'
import type { AssistantCopy, AssistantTransport } from '../types'
import { AssistantChat } from './assistant-chat'

type AssistantShellConfig = {
  copy: AssistantCopy
  transport: AssistantTransport
  locale: string
}

type AssistantApi = { isOpen: boolean; open: () => void; close: () => void }

const ShellConfigContext = createContext<AssistantShellConfig>({
  copy: defaultCopyPt,
  transport: demoTransport,
  locale: 'pt-BR',
})

const AssistantContext = createContext<AssistantApi>({ isOpen: false, open: () => {}, close: () => {} })

export function useAssistant() {
  return useContext(AssistantContext)
}

export function useAssistantShellConfig() {
  return useContext(ShellConfigContext)
}

export function AssistantProvider({
  children,
  copy = defaultCopyPt,
  transport = demoTransport,
  locale = 'pt-BR',
}: {
  children: ReactNode
  copy?: AssistantCopy
  transport?: AssistantTransport
  locale?: string
}) {
  const [isOpen, setOpen] = useState(false)
  const api = useMemo<AssistantApi>(
    () => ({ isOpen, open: () => setOpen(true), close: () => setOpen(false) }),
    [isOpen]
  )
  const shell = useMemo(() => ({ copy, transport, locale }), [copy, transport, locale])

  return (
    <ShellConfigContext.Provider value={shell}>
      <AssistantContext.Provider value={api}>
        {children}
        <AssistantChat />
      </AssistantContext.Provider>
    </ShellConfigContext.Provider>
  )
}
