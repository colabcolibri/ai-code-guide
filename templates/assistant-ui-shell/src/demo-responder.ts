import demo from '../fixtures/demo.json'
import { ASSISTANT_SHELL_CONFIG } from './config'

function pickReply(userText: string): string {
  const lower = userText.toLowerCase()
  for (const rule of demo.demoReplies.keywords) {
    if (rule.match.some((token) => lower.includes(token.toLowerCase()))) return rule.text
  }
  return demo.demoReplies.default
}

/** Simula SSE no cliente para o modo demo (sem rota API). */
export async function demoStreamResponse(userText: string): Promise<ReadableStream<Uint8Array>> {
  const text = pickReply(userText)
  const encoder = new TextEncoder()
  const delay = ASSISTANT_SHELL_CONFIG.demo.streamCharDelayMs

  return new ReadableStream({
    async start(controller) {
      for (const char of text) {
        controller.enqueue(encoder.encode(char))
        if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay))
      }
      controller.close()
    },
  })
}

export function demoSuggestions(): string[] {
  return demo.suggestions
}

export function demoMeta() {
  return demo.meta
}
