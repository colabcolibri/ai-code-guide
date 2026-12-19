'use client'

import { useEffect, type RefObject } from 'react'

function scrollsVertically(el: HTMLElement): boolean {
  const { overflowY } = getComputedStyle(el)
  return (overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight
}

export function useContainTouchScroll(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const root = ref.current
    if (!root || !enabled) return

    const onTouchMove = (event: TouchEvent) => {
      for (let el = event.target as HTMLElement | null; el && el !== root; el = el.parentElement) {
        if (scrollsVertically(el)) return
      }
      if (event.cancelable) event.preventDefault()
    }

    root.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => root.removeEventListener('touchmove', onTouchMove)
  }, [ref, enabled])
}
