# Registro de documentos — plano

> Execução: nativa (dono pediu "pode seguir"). Spec: `docs/superpowers/specs/2026-12-01-registro-documentos-design.md`.

**Goal:** planilha `.xlsx` com a situação de todos os documentos do projeto, baixada pela equipe na aba Arquivos.

## Global Constraints

- Código em inglês só nos identificadores já existentes; textos de tela e planilha em pt-BR.
- Datas como dia de São Paulo (`diaDeSaoPaulo`), nunca `toLocaleDateString` do servidor.
- Nenhuma escrita no banco.
- `montar.ts` e `planilha.ts` puros (sem Prisma, sem `server-only`).

## Review Focus

1. Documento fora do ciclo (pasta do projeto, pacote OUTROS): sem estado, sem datas — linha sai com "Fora do ciclo", sem quebrar.
2. Revisão vigente sem evento `estado` (migrada): datas pelo `estadoEm` só se o estado atual é o da coluna.
3. Várias idas para análise (apontamentos devolvem): vale a ÚLTIMA.
4. Pacote de aprovação com resposta anulada (status volta a `aguardando`): "Aguardando resposta", não a resposta anulada.
5. Pessoa sem visão ampla: só as disciplinas dela (muralha de `listarDocumentosAgrupados`).

---

### Task 1: regra pura `montar.ts`

**Files:** Create `src/modules/projetos/registro-documentos/montar.ts`, `montar.test.ts`.

**Produces:**
- `type DocumentoDoRegistro` = recorte de `LinhaDoc` (`Pick`).
- `type EventoEstado = { revisaoId: string; para: string; em: Date }`
- `type ControleAtivo = { documentoId: string; revisaoId: string; numero: number; tipo: TipoControle; motivo: string; aplicadoEm: Date }`
- `type RevisaoLida = { id: string; estado: EstadoRevisao; estadoEm: Date }`
- `type AprovacaoDoDocumento = { documentoId: string; revisaoRotulo: string; status: "aguardando" | "respondido"; enviadoEm: Date; resposta: Resposta | null; respondidoEm: Date | null }`
- `type LinhaRegistro` (uma chave por coluna da spec; datas `string | null` `AAAA-MM-DD`).
- `montarRegistro(docs, extras: { eventos, controles, revisoes, aprovacoes }): LinhaRegistro[]` — tira Recebidos, ordena.
- `ultimaTransicao(eventos, revisaoId, para, revisao?)`.

Tests: fora do ciclo; última ida para análise; fallback `estadoEm`; controle da revisão marcada ≠ vigente;
em revisão; bloqueio com motivo; aprovação mais recente, aguardando após anulação; Recebidos fora; ordem.

### Task 2: planilha + service + rota

**Files:** Create `planilha.ts`, `service.ts`, `src/app/api/projetos/[id]/registro-documentos/route.ts`.

- `preencherPlanilhaRegistro(wb, cab, linhas)`: cabeçalho de 4 linhas, colunas com largura, datas como `Date` UTC do dia,
  `numFmt dd/mm/yyyy`, autofiltro, painel congelado.
- `carregarRegistroDocumentos(user, projeto)`: listagem (`take` 5000) + eventos, controles, revisões, aprovações.
- Rota: 401 sem sessão; 403 externo, inativo, troca de senha ou sem `projetos:ver`; 404 projeto invisível.

### Task 3: item no menu

**Files:** Modify `components/projetos/arquivos/menu-arquivos.tsx`, `documentos-shell.tsx`.

- Prop `registroHref: string` → item com `render={<a href download />}`, ícone `Sheet`.

### Verificação

`npx vitest run src/modules/projetos/registro-documentos`, `npm run lint`, `tsc`, download real no dev server.
