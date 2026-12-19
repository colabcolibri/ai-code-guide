'use client'

import { useEffect, useState } from 'react'

export interface KeyboardViewportBox {
  top: number
  height: number
}

const isTyping = () => {
  const el = document.activeElement
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
}

export function useKeyboardViewport(active: boolean): KeyboardViewportBox | null {
  const [box, setBox] = useState<KeyboardViewportBox | null>(null)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!active || !viewport) {
      setBox(null)
      return
    }

    let frame = 0
    const timers: number[] = []
    let baseHeight = Math.max(window.innerHeight, viewport.height)

    const measure = () => {
      if (!isTyping()) baseHeight = Math.max(window.innerHeight, viewport.height)
      const keyboardOpen = isTyping() && baseHeight - viewport.height > 120
      setBox((prev) => {
        if (!keyboardOpen) return prev === null ? prev : null
        const next = { top: Math.round(viewport.offsetTop), height: Math.round(viewport.height) }
        return prev && prev.top === next.top && prev.height === next.height ? prev : next
      })
    }

    const loop = () => {
      measure()
      frame = isTyping() ? requestAnimationFrame(loop) : 0
    }

    const resync = () => {
      if (isTyping()) return
      window.scrollTo(0, 0)
      window.scrollBy(0, -1)
      window.scrollBy(0, 1)
      window.scrollTo(0, 0)
      measure()
    }

    const onResize = () => {
      if (!isTyping()) baseHeight = Math.max(window.innerHeight, viewport.height)
    }

    const onFocusIn = () => {
      timers.splice(0).forEach(clearTimeout)
      if (!frame) frame = requestAnimationFrame(loop)
    }

    const onFocusOut = () => {
      measure()
      timers.splice(0).forEach(clearTimeout)
      for (const delay of [100, 350, 800]) timers.push(window.setTimeout(resync, delay))
    }

    window.addEventListener('orientationchange', onResize)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    return () => {
      window.removeEventListener('orientationchange', onResize)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      timers.forEach(clearTimeout)
      if (frame) cancelAnimationFrame(frame)
      resync()
      setBox(null)
    }
  }, [active])

  return box
}
