import messages from '../messages/assistant.pt.json'
import { demoSuggestions } from './demo-responder'
import type { AssistantCopy } from './types'

export const defaultCopyPt: AssistantCopy = {
  name: messages.name,
  role: messages.role,
  barLabel: messages.bar.label,
  barHint: messages.bar.hint,
  barContinue: messages.bar.continue,
  greeting: messages.greeting.replace('{name}', messages.name),
  thinking: messages.thinking,
  placeholder: messages.placeholder,
  send: messages.send,
  minimize: messages.minimize,
  restart: messages.restart,
  error: messages.error,
  note: messages.note,
  confirmReset: messages.confirmReset,
  suggestions: demoSuggestions(),
}
