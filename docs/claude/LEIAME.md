# SenaHub no claude.ai (Projeto só de leitura)

O código inteiro não cabe no conhecimento de um Projeto do claude.ai. Esta pasta guarda o que vai para lá no
lugar dele.

- `catalogo.md`: GERADO por `npm run catalogo:claude`. Lista o menu, as telas, as ações, as rotas de API, as
  rotinas automáticas, as permissões e os modelos de dados, lidos do próprio código. Não edite à mão.

## O que sincronizar no Projeto (GitHub → `SenaProjetos/senahub`)

1. `docs/claude/catalogo.md`: o que existe e quem alcança.
2. `CLAUDE.md` e `CONTEXT.md`: as regras de negócio e o vocabulário.
3. `docs/manual/`: como se usa cada tela. Se passar do limite, fique com as pastas das áreas mais consultadas e
   com `docs/manual/novidades.md`.

## Como manter atualizado

1. Depois de cada release, rode `npm run catalogo:claude`.
2. Faça commit do `docs/claude/catalogo.md`.
3. No Projeto do claude.ai, sincronize o repositório de novo.

O catálogo só lê arquivos do repositório. Não acessa o banco e não grava nada além dele mesmo.

## Instruções sugeridas para o Projeto

> Você responde perguntas sobre o SenaHub, o ERP do escritório. O conhecimento deste Projeto é um resumo do
> código (`catalogo.md`), as regras do sistema (`CLAUDE.md`, `CONTEXT.md`) e o manual do usuário
> (`docs/manual/`). Responda em português, em linguagem de quem usa o sistema: diga em que menu e tela fica
> cada coisa e qual permissão é preciso ter. Quando a resposta vier do catálogo e não do manual, diga isso.
> O catálogo mostra o que existe no código, não os dados do banco: você não sabe valores, clientes ou
> projetos cadastrados. Se algo não aparece no catálogo, diga que não encontrou, sem supor que existe.
> O catálogo traz a data e o commit em que foi gerado; o que mudou depois disso não está nele.
