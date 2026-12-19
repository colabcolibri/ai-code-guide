# Assistant UI shell

Shell de assistente para sites Next.js: **barra fixa** no pé da tela + **chat** com comportamento diferente em mobile (modal, scroll lock, teclado) e desktop (janela flutuante, página ainda utilizável).

Não inclui RAG, triagem, embeddings nem base de conhecimento — só UI/UX e um **modo demo** via `fixtures/demo.json`.

## Propósito

| Incluído | Fora do escopo |
| -------- | -------------- |
| Provider, barra, sheet, composer, sugestões | Conteúdo de cartões / `knowledge.json` |
| Persistência na sessão (`sessionStorage`) | Recibos HMAC, registro em Blob |
| Transport plugável (`demo` / `api`) | Formulário de contato embutido, analytics |
| Fixture JSON para respostas de exemplo | OpenAI / Decisions API |

## Stack

| Camada | Tecnologias |
| ------ | ----------- |
| UI | React 19, TypeScript, Tailwind CSS 4 |
| Motion | framer-motion (`prefers-reduced-motion`) |
| Shell nativo | `<dialog>` via `host/overlay-sheet.tsx` |
| i18n | Opcional — padrão: objeto `AssistantCopy` + `messages/assistant.pt.json` |

## Dependências npm

```bash
pnpm add framer-motion clsx tailwind-merge
```

## Dependências do host

1. **Tailwind** com utilitários usados nas classes (`field-sizing-content`, `animate-bounce`, safe-area).
2. **CSS global** (recomendado quando usar scroll lock):

```css
html[data-scroll-locked] {
  overflow: hidden;
}
```

3. **Alias de import** — após copiar, ajuste caminhos ou configure `@/assistant-shell` apontando para a pasta colada.
4. Se o projeto já tiver `OverlaySheet` e hooks equivalentes, **remova `src/host/`** e altere imports em `assistant-chat.tsx`.

## Estrutura

```text
assistant-ui-shell/
  README.md
  fixtures/demo.json          # sugestões + respostas stub
  messages/assistant.pt.json  # copy base (pt-BR)
  api/route.demo.example.ts   # rota opcional para demo server-side
  src/
    index.ts                  # exports públicos
    config.ts
    types.ts
    copy.pt.ts
    default-transport.ts
    demo-responder.ts
    conversation-store.ts
    components/                 # UI
    host/                       # overlay + hooks mínimos
```

## Integração rápida

1. Copie `templates/assistant-ui-shell/` para o repo (ex.: `src/assistant-shell/`).
2. No layout raiz (client boundary ou wrapper):

```tsx
import { AssistantProvider, apiTransport } from '@/assistant-shell'

export function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <AssistantProvider transport={apiTransport('/api/assistente')}>
      {children}
    </AssistantProvider>
  )
}
```

3. **Modo demo** (sem API): omita `transport` — usa `demoTransport` por padrão.
4. **Modo API**: copie `api/route.demo.example.ts` para `app/api/assistente/route.ts` e evolua para streaming real.

## Adapter (`AssistantTransport`)

```ts
type AssistantTransport = {
  send: (input: {
    conversationId: string
    locale: string
    messages: ChatMessage[]
  }) => Promise<Response>
}
```

A resposta deve expor `body` legível em streaming (`ReadableStream`), texto plano chunk a chunk.

## Fixture `demo.json`

- `suggestions`: chips na tela vazia (também espelhados em `copy.suggestions` via `demo-responder`).
- `demoReplies.default` e `demoReplies.keywords`: respostas do stub.
- `contextPreview`: documentação de formato de cartão; não usado pela UI por padrão.

Edite o JSON e reinicie o dev server se importar estático.

## UX checklist

- [ ] Spacer `h-[calc(6rem+...)]` no layout para a barra não cobrir conteúdo
- [ ] z-index da barra (`45`) e do sheet mobile (`80`) coerentes com nav do site
- [ ] Testar iOS: teclado, `visualViewport`, fechar com Esc no desktop
- [ ] `prefers-reduced-motion` nas animações da barra e do sheet
- [ ] Sem overflow horizontal em viewports pequenos (`min-w-0`, `max-w-sm` na barra)

## Personalização

| Item | Onde |
| ---- | ---- |
| Nome, copy, sugestões | `messages/*.json` + `copy.pt.ts` ou prop `copy` |
| Avatar | `components/assistant-avatar.tsx` |
| Cores | Troque `slate-*` por tokens do projeto (`ink`, `paper`, …) |
| Chave sessionStorage | `config.ts` → `storageKey` |
| CTAs (contato, agenda) | Adicione no `assistant-chat.tsx` após o último bubble do assistente |

## Anti-padrões

- Colar o motor de conhecimento inteiro neste template.
- Logar mensagens do usuário no servidor sem política de privacidade.
- Usar o template sem README de integração no projeto de destino.
