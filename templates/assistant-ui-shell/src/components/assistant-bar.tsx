'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useAssistantShellConfig } from './assistant-provider'
import { AssistantAvatar } from './assistant-avatar'

const EASE_OUT = [0.22, 1, 0.36, 1] as const

const BAR_MOTION = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.24, delay: 0.12, ease: EASE_OUT } },
  exit: { opacity: 0, y: 12, transition: { duration: 0.12, ease: 'easeIn' } },
} as const

const NO_MOTION = { initial: false, animate: { opacity: 1 }, exit: { opacity: 0, transition: { duration: 0 } } } as const

function ArrowUpIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8-8-8z" transform="rotate(-90 12 12)" />
    </svg>
  )
}

export function AssistantBar({
  visible,
  ongoing,
  onOpen,
}: {
  visible: boolean
  ongoing: boolean
  onOpen: () => void
}) {
  const { copy } = useAssistantShellConfig()
  const reduceMotion = useReducedMotion()

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[45] flex justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] sm:px-4 sm:pb-4">
      <AnimatePresence initial={false}>
        {visible ? (
          <motion.button
            key="bar"
            type="button"
            onClick={onOpen}
            {...(reduceMotion ? NO_MOTION : BAR_MOTION)}
            className="group pointer-events-auto flex h-16 w-full max-w-sm min-w-0 items-center gap-3 rounded-full border border-white/70 bg-white/80 pr-3 pl-2.5 text-left shadow-[0_12px_32px_rgb(15_23_42/0.14)] backdrop-blur-[18px] backdrop-saturate-[1.2] transition-shadow hover:shadow-[0_16px_40px_rgb(15_23_42/0.2)]"
          >
            <AssistantAvatar size={44} />
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold leading-tight text-slate-900">{copy.barLabel}</span>
              <span className="mt-0.5 block text-sm leading-tight text-slate-600">
                {ongoing ? copy.barContinue : copy.barHint}
              </span>
            </span>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:bg-blue-600">
              <ArrowUpIcon />
            </span>
          </motion.button>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
