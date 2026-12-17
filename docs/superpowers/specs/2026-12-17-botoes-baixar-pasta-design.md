# Botões "Baixar" nas pastas das entregas do cliente — design

Data: 2026-12-17 · Tamanho: mudança pequena (só tela)

## Por quê

Os clientes não entendem o fluxo de download do link de arquivos: o .zip de cada pasta é um ícone cinza
(`FileArchive`, botão fantasma 28 px) que não parece um botão. O dono pediu trocar por botões no estilo do
"Baixar tudo (.zip)" do cabeçalho, com o nome da disciplina ("Baixar Elétrico").

## Onde

`BaixarPasta` em `src/components/arquivos/arquivos-publico-view.tsx` — um componente, usado em 4 níveis da
`ArvoreEntregas`: situação (Compartilhado / Liberado para obra), disciplina, fase e formato (PDF, DWG…).
A árvore serve três telas, que mudam juntas: link público (`/p/arquivos/[token]`), Entregas do portal
(`entregas-do-portal.tsx`) e Entregas da conta de obra (`entregas-da-obra.tsx`).

## Abordagens

- A. Todos os níveis em azul cheio com o nome — explícito, mas a tela vira uma coluna de botões azuis e o
  "Baixar tudo" perde destaque.
- **B. Escolhida pelo dono: disciplina em azul cheio, os outros níveis em botão contornado.** O azul fica no
  nível que o cliente mais usa; os outros continuam visíveis como botão, sem competir.
- C. Só a disciplina com botão; fase e formato perdem o .zip — tira uma função que existe.

## Design

| Nível | Estilo | Texto (≥ 640 px) | Texto (< 640 px) |
|---|---|---|---|
| Disciplina | `variant="default"` (azul cheio), `size="sm"` | ⬇ Baixar {nome da disciplina} | ⬇ Baixar |
| Situação | `variant="outline"`, `size="sm"` | ⬇ Baixar {Compartilhado \| Liberado para obra} | ⬇ Baixar |
| Fase | `variant="outline"`, `size="sm"` | ⬇ Baixar | ⬇ Baixar |
| Formato | `variant="outline"`, `size="sm"` | ⬇ Baixar | ⬇ Baixar |

- Ícone `Download` (o mesmo do "Baixar tudo"), no lugar do `FileArchive`.
- `aria-label` e `title` continuam com o caminho completo e o ".zip" (`Baixar Elétrico / EX / PDF (.zip)`),
  para leitor de tela e para quem passa o mouse; o texto visível fica curto.
- O nome da disciplina no botão é o nome cadastrado (no print, "Elétrico").
- Regra de quando o botão some não muda (`temArquivoBaixavel`; situação só com total > 0).
- Altura de toque automática do `Button` (`pointer-coarse:`) — não sobrescrever.

## Decisões minhas (dono pode corrigir)

- Fase e formato só "Baixar" (sem o nome): o nome está na própria linha, ao lado; repetir alonga a linha.
- No celular (< 640 px) todo botão fica só "Baixar": nomes como "Climatização (AVAC)" espremeriam a linha em
  390 px.

## Fora

- Rotas de .zip, recortes da URL, ARTs (ícones de visualizar/baixar arquivo a arquivo continuam como estão).
- Linha de arquivo individual (olho / seta) não muda.

## Pronto quando

- Em 390×844, `document.documentElement.scrollWidth` = 390 no link público e no portal, com nome de
  disciplina longo.
- Em 1366×768, botões alinhados à direita, o nome da disciplina trunca antes do botão.
- `npm run lint`, `npm test` e o teste de guarda de campos passam.
