# Padrão de templates de componentes UI (shell copiável)

Documento canônico desta pasta. Todo pacote em `templates/<slug>/` segue estas regras.

## Objetivo

Pacotes **copiáveis** com UX e estrutura de componentes complexos, sem lógica de negócio nem conteúdo de produto. Cada pacote tem **README na raiz**; o código é o artefato, o README é o contrato.

## Quando usar

- UI/UX já validada e você quer replicar em outros projetos.
- O valor é **comportamento** (modal mobile, janela desktop, sessão), não copy ou backend específico.
- Quer **modo demo** com JSON fino antes de ligar API.

## Quando não usar

- Componente trivial de uma tela — use o design system do projeto.
- Domínio pesado (RAG, triagem, embeddings) — fica no produto; o template só expõe um **adapter**.

## Estrutura obrigatória

```text
templates/<slug>/
  README.md
  fixtures/              # opcional — demo, sem segredos
  src/
    types.ts
    config.ts
    components/
    host/                  # opcional — deps mínimas vendored
  api/
    route.example.ts       # opcional
```

Regras:

1. Um template = um slug kebab-case (`assistant-ui-shell`).
2. README sempre na raiz do template.
3. Fixture JSON só para demo (pequeno).
4. `host/` só o mínimo; se o destino já tem equivalente, remova `host/` e ajuste imports.

## Seções obrigatórias do README

| Seção | Conteúdo |
| ----- | -------- |
| Propósito | O que entra e o que fica de fora |
| Stack | React, Tailwind, motion, i18n, etc. |
| Dependências do host | Tokens, alias, pacotes npm |
| Estrutura de arquivos | Árvore |
| Integração | Passos numerados |
| Demo vs produção | Fixture ou API |
| UX checklist | safe-area, motion, z-index, scroll |
| Adapter | Tipos entre UI e backend |
| Anti-padrões | Erros comuns ao colar |

Ponto de partida para template novo: duplicar `_skeleton/` e preencher o README.

## Adapter (exemplo — assistente)

```ts
export type ChatMessage = { role: 'user' | 'assistant'; content: string }

export type AssistantTransport = {
  send: (input: {
    conversationId: string
    locale: string
    messages: ChatMessage[]
  }) => Promise<Response>
}
```

- **Demo:** lê `fixtures/demo.json` e simula streaming.
- **Produção:** `fetch` na rota do projeto com corpo em streaming.

## Workflow para novo template

1. Extrair só UI/UX + hooks de shell do projeto onde nasceu a ideia.
2. Remover marca, analytics e formulários acoplados.
3. Copy em JSON ou objeto `Copy` / i18n.
4. `host/` só se necessário.
5. Registrar o slug na tabela de `templates/README.md`.

## Anti-padrões

- Índices enormes ou bases de conhecimento inteiras no template.
- Template sem README de integração.
- Dois slugs para a mesma UX com código divergente.

## Pacotes atuais

| Slug | README |
| ---- | ------ |
| `assistant-ui-shell` | `assistant-ui-shell/README.md` |
| `_skeleton` | `_skeleton/README.md` |
