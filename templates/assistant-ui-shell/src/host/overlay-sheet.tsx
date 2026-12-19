'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useContainTouchScroll } from './hooks/use-contain-touch-scroll'
import { cn } from './utils/cn'

const EASE_OUT = [0.22, 1, 0.36, 1] as const

const SHEET_MOTION = {
  initial: { opacity: 0, y: 40 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE_OUT } },
  exit: { opacity: 0, y: 24, transition: { duration: 0.16, ease: 'easeIn' } },
} as const

const NO_MOTION = { initial: false, animate: { opacity: 1 }, exit: { opacity: 0, transition: { duration: 0 } } } as const

export function OverlaySheet({
  open,
  modal,
  onClose,
  label,
  className,
  panelClassName,
  style,
  children,
}: {
  open: boolean
  modal: boolean
  onClose: () => void
  label: string
  className?: string
  panelClassName?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useContainTouchScroll(ref, modal)
  const reduceMotion = useReducedMotion()
  const [present, setPresent] = useState(open)

  useEffect(() => {
    if (open) setPresent(true)
  }, [open])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (!present) {
      if (dialog.open) dialog.close()
      return
    }
    if (dialog.open && dialog.matches(':modal') !== modal) dialog.close()
    if (!dialog.open) {
      if (modal) dialog.showModal()
      else dialog.show()
      if (modal) dialog.focus({ preventScroll: true })
    }
  }, [present, modal])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      tabIndex={-1}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className={cn(
        'm-0 max-h-none max-w-none overscroll-none border-0 bg-transparent p-0 text-inherit outline-none backdrop:bg-transparent open:flex',
        className
      )}
      style={style}
    >
      <AnimatePresence onExitComplete={() => setPresent(false)}>
        {open ? (
          <motion.div
            key="sheet"
            {...(reduceMotion ? NO_MOTION : SHEET_MOTION)}
            className={cn('pointer-events-auto', panelClassName)}
          >
            {children}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </dialog>
  )
}
