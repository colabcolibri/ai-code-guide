import { demoStreamResponse } from './demo-responder'
import type { AssistantTransport } from './types'

/** Modo demo: streaming simulado no cliente, sem rede. */
export const demoTransport: AssistantTransport = {
  async send({ messages }) {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')
    const body = await demoStreamResponse(lastUser?.content ?? '')
    return new Response(body, { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  },
}

/** Modo produção: POST na rota do projeto (corpo em streaming). */
export function apiTransport(path = '/api/assistente'): AssistantTransport {
  return {
    send: (input) =>
      fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
  }
}
