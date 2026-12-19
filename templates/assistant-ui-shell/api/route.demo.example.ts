/**
 * Exemplo de rota App Router para modo produção.
 * Copie para `app/api/assistente/route.ts` e implemente streaming real.
 *
 * O shell espera corpo em texto plano em streaming (chunk a chunk).
 */
import { NextRequest } from 'next/server'
import demo from '../fixtures/demo.json'

export const runtime = 'edge'

function pickReply(userText: string) {
  const lower = userText.toLowerCase()
  for (const rule of demo.demoReplies.keywords) {
    if (rule.match.some((token) => lower.includes(token.toLowerCase()))) return rule.text
  }
  return demo.demoReplies.default
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    messages?: { role: string; content: string }[]
  }
  const lastUser = [...(body.messages ?? [])].reverse().find((m) => m.role === 'user')
  const text = pickReply(lastUser?.content ?? '')

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(text))
      controller.close()
    },
  })

  return new Response(stream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
