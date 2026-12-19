'use client'

import { useEffect } from 'react'

let locks = 0

/** Marca `data-scroll-locked` no `<html>` — estilize no CSS global do host. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    const root = document.documentElement
    locks += 1
    root.setAttribute('data-scroll-locked', '')
    return () => {
      locks -= 1
      if (locks === 0) root.removeAttribute('data-scroll-locked')
    }
  }, [active])
}
