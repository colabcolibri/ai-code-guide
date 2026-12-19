# Host adapters (opcional)

Cópias mínimas para o template funcionar sem puxar o design system inteiro do projeto de origem.

Se o destino já tiver equivalentes, delete esta pasta e aponte os imports em `components/assistant-chat.tsx` para os módulos do host.

| Arquivo | Função |
| ------- | ------ |
| `overlay-sheet.tsx` | `<dialog>` modal ou flutuante + motion |
| `hooks/use-scroll-lock.ts` | `data-scroll-locked` no `<html>` |
| `hooks/use-keyboard-viewport.ts` | Ajuste da janela com teclado iOS |
| `hooks/use-media-query.ts` | Breakpoint mobile (`639px`) |
| `hooks/use-contain-touch-scroll.ts` | Evita scroll da página atrás do sheet modal |
| `utils/cn.ts` | `clsx` + `tailwind-merge` |
