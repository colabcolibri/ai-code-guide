# Templates reutilizáveis

Pacotes copiáveis para projetos Next.js/React. Cada pasta é um **componente ou feature shell** com código, fixture opcional e **README obrigatório**.

Padrão de como criar e manter templates: `PADRAO-TEMPLATES-COMPONENTES.md` (nesta pasta).

| Template | Descrição |
| -------- | --------- |
| [`assistant-ui-shell/`](./assistant-ui-shell/README.md) | Barra + chat (mobile modal / desktop flutuante), modo demo com JSON |
| [`_skeleton/`](./_skeleton/README.md) | Esqueleto vazio para novos pacotes (só estrutura + checklist) |

## Como usar

1. Leia o README do template (stack, dependências do host, passos de integração).
2. Copie a pasta `src/` (e `fixtures/` se existir) para o projeto de destino.
3. Ajuste imports (`@/` → alias do projeto) e tokens CSS do seu design system.
4. Ao criar um template novo, duplique `_skeleton/` e preencha o README antes do código.
