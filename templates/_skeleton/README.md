# Nome do componente (substituir)

> Esqueleto de pasta para um novo template em `templates/`. Copie esta pasta, renomeie e preencha.

## Propósito

Uma frase: o que este shell entrega e o que **não** entrega.

## Stack

| Camada | Tecnologias |
| ------ | ----------- |
| UI | React 19, TypeScript, Tailwind CSS 4 |
| Motion | framer-motion (opcional) |
| i18n | next-intl (opcional) |

## Dependências do host

Liste o que o projeto de destino **já deve ter** (design tokens, `cn`, Radix, etc.) ou o que vem em `host/` dentro do template.

## Estrutura de arquivos

```text
templates/<nome>/
  README.md                 # este arquivo — obrigatório
  fixtures/                 # opcional — dados de demo
  src/
    components/...
    host/                   # opcional — cópias mínimas para o template ser autocontido
  api/                      # opcional — route.example.ts
```

## Integração rápida

1. Copiar `src/` para `src/components/<nome>/` (ou caminho documentado).
2. Montar provider no layout raiz.
3. Configurar API ou modo demo.

## Comportamento de UX (checklist)

- [ ] Responsivo (mobile / tablet / desktop)
- [ ] Safe-area e sem overflow horizontal
- [ ] `prefers-reduced-motion`
- [ ] Estados vazio / carregando / erro

## Fixture de demo

Se houver JSON em `fixtures/`, descreva o schema e como ligar ao stub.
