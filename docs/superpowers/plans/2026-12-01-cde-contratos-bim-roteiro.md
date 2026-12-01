# SenaHub como CDE de contrato BIM — roteiro

> **Tipo de documento:** roteiro, não plano de implementação. Cada fase abaixo ganha a sua spec
> (`docs/superpowers/specs/`) e o seu plano (`docs/superpowers/plans/`) antes de qualquer código, no padrão de sempre.

**Objetivo:** deixar o SenaHub pronto para ser o Ambiente Comum de Dados (CDE) de um contrato de projeto (licitação
ou particular) cujo Termo de Referência exija que o projeto BIM seja entregue e acompanhado numa plataforma com
fluxo ISO 19650 e acesso do contratante.

**Contexto:** a Sena executa o projeto; o órgão contratante (fiscal) acompanha pelo portal do cliente. O núcleo já
existe: ciclo ISO 19650 (`modules/uploads/ciclo/`), portal com Entregas, visualizador 3D, pedido de revisão no PDF e
no modelo, aprovação formal de entrega (`modules/portal/aprovacao-entrega/`), atas, mensagens, agenda,
coordenação BIM com BCF 2.1 e IFC federado. Este roteiro cobre só o que um TR costuma pedir e ainda falta.

---

## Princípio que vale para todas as fases: "Requisitos CDE do contrato" por projeto

Nenhum projeto atual muda de comportamento. As exigências chegam por uma configuração do projeto, ligada só nos
contratos que pedem CDE:

- `ConfigCdeProjeto` (1:1 com `Projeto`, nula = projeto comum), editada em `/projetos/[id]` → Configurações → "Requisitos
  do contrato (CDE)", gate `projetos:gerir`.
- Cada fase acrescenta UM campo nela (convenção de códigos, nomenclatura estrita, GRD obrigatória, 2FA dos externos).
- Regras puras leem a config já resolvida; nenhuma tela decide sozinha.

A Fase 1 cria o model; as outras só acrescentam colunas.

---

## Fase 0 — Matriz de requisitos do TR (sem código)

**Por quê:** cada órgão escreve o caderno BIM de um jeito. Antes de construir, saber o que o primeiro TR real pede.

- Criar `docs/bim/cde-matriz-tr.md`: modelo de tabela *requisito do TR × onde o SenaHub atende × situação (atende /
  atende com ajuste / não atende) × fase deste roteiro*.
- Preencher com o primeiro TR/caderno BIM que chegar e reordenar as fases abaixo por ele.
- Itens a procurar no TR: plataforma indicada pelo órgão, códigos de status/revisão, padrão de nomenclatura, GRD,
  entrega do acervo, disponibilidade/hospedagem, 2FA, BEP/MIDP/TIDP, formatos (IFC versão, BCF versão, PDF/A).

**Tamanho:** P. **Pronto quando:** matriz preenchida e revisada pelo dono.

---

## Fase 1 — Códigos de status e revisão ISO 19650

**O que existe:** `DocumentoRevisao.estado` (`em_andamento | compartilhado | publicado | arquivado`),
`numero` (exibido R00, R01…) e `ultimaVersao` (envio interno). Não existe código de adequação (S0–S4, A1…) nem
revisão no formato P01.1/C01.

**Escopo:**
- `ConfigCdeProjeto.convencaoCodigos`: `nenhuma | iso19650` (padrão `nenhuma` = tela de hoje).
- `DocumentoRevisao.adequacao` (enum nulo): finalidade escolhida por quem envia para análise —
  S1 coordenação, S2 informação, S3 revisão e comentário, S4 aprovação; A (publicado); CR (como construído).
  Gravada só pelo `ciclo/service.ts`, no mesmo `updateMany` condicionado e com `DocumentoEvento`.
- Regra pura `ciclo/codigos-iso.ts`: `codigoDeStatus(estado, adequacao)` e
  `codigoDeRevisao(numero, versao, estado)` → `P01.2` enquanto em andamento/compartilhado, `C01` quando publicado.
  Calculado, nunca gravado (o estado continua sendo a fonte).
- Exibir na lista de arquivos, no histórico, nas Entregas do portal e no carimbo da GRD (Fase 3) quando a convenção
  está ligada.

**Decisões do dono antes da spec:**
1. Tabela de adequação: a da ISO 19650-2 Anexo Nacional do Reino Unido (mais citada em cadernos brasileiros) ou outra
   que o primeiro TR fixar.
2. A adequação é obrigatória no "Enviar para análise" quando a convenção está ligada? (sugestão: sim)
3. Publicado vira `C01` contando a partir de 1 a cada publicação, ou `C` + número da revisão?

**Fora:** renomear arquivo pelo código; mudar o estado do ciclo.
**Verificação:** testes da regra pura + `smoke:ciclo-documental` estendido (adequação gravada com evento, corrida).
**Tamanho:** M.

---

## Fase 2 — Nomenclatura do contratante obrigatória

**O que existe:** padrão do projeto (`NomenclaturaConfig.padrao`, `modules/uploads/nomenclatura/padrao.ts`) com os
campos `proj, disc, fase, num, tipo, rev`; `exigir`/`exigirFase`. O envio só AVISA (`foraDoPadrao` em
`enviar-documentos-dialog.tsx`) e deixa "envie assim". O servidor não recusa.

**Escopo:**
- Novos campos de padrão ISO: `orig` (originador), `vol` (volume/sistema), `niv` (nível/local), `func` (função) —
  em `NOMES_DE_CAMPO` e `PADRAO_DO_CAMPO`.
- Listas de valores permitidos por campo e por projeto (os códigos do caderno do órgão), importáveis de planilha.
- `ConfigCdeProjeto.nomenclaturaEstrita`: ligada, a pasta de Pranchas (área A) recusa no SERVIDOR (`/api/uploads`)
  arquivo fora do padrão ou com código fora da lista, com a mesma frase da tela; o botão "envie assim" some.
- Assistente de renomear no diálogo de envio já existe (sugestões) — passa a sugerir só valores da lista.

**Decisões do dono:** nomenclatura estrita vale também para Modelos (IFC/RVT) e Documentos, ou só Pranchas?

**Fora:** renomear arquivos antigos do projeto.
**Verificação:** testes de `padrao.ts` com os novos campos; smoke novo `smoke:nomenclatura-estrita` (recusa no
servidor, lista vazia não bloqueia, arquivo antigo não é afetado).
**Tamanho:** M.

---

## Fase 3 — GRD (Guia de Remessa de Documentos)

**O que existe:** aprovação formal de entrega (pacote de arquivos das Entregas, resposta do cliente com comprovante).
Não existe guia numerada.

**Escopo:**
- `GuiaRemessa` (número sequencial por projeto, `GRD-<código do projeto>-0001`, contador atômico como `EapSequencia`),
  com itens: documento, revisão, código ISO (Fase 1), formato, tamanho, SHA-256 do arquivo.
- Nasce de um conjunto de revisões enviadas ao cliente (ação na lista de arquivos e no envio do pedido de aprovação).
  Imutável depois de emitida; correção = GRD nova que cita a anterior.
- PDF da GRD (Estúdio ou puppeteer, mesmo caminho dos demais PDFs) guardado no projeto e visível no portal.
- "Recebido" pelo fiscal no portal (data, conta), uma vez, `updateMany` condicionado.
- Aprovação de entrega pode citar a GRD (resposta do fiscal ↔ remessa da Sena).
- `ConfigCdeProjeto.grdObrigatoria`: ligada, o pedido de aprovação de entrega exige uma GRD.

**Decisões do dono:** modelo visual da GRD (logo, campos do órgão); quem emite (`arquivos:alterar_status`?).

**Verificação:** testes puros (numeração, itens, imutabilidade); smoke `smoke:grd` (dois cliques = uma GRD, número
sem buraco sob corrida, recebido uma vez, outro cliente não vê).
**Tamanho:** M.

---

## Fase 4 — Registro de documentos e entrega do acervo

**Duas entregas, a primeira rápida.**

**4a — Registro de documentos (Excel) — FEITA em 2026-12-01** (spec `docs/superpowers/specs/2026-12-01-registro-documentos-design.md`):
todos os documentos do projeto com revisão vigente, estado, datas das transições, cliente, obra e aprovação. Rota
`GET /api/projetos/[id]/registro-documentos`, item no ⋯ da aba Arquivos, só a equipe (portal fica para quando o fiscal
pedir). NÃO é a Lista Mestre, que já existia como entregável por disciplina. Códigos ISO (Fase 1) e GRD (Fase 3) entram
como colunas novas quando existirem.

**4b — Pacote do acervo (fim do contrato):** job pg-boss `gerar-acervo-projeto` que monta no disco um .zip com:
- arquivos de cada revisão (vigente e anteriores, por opção), na estrutura de pastas do projeto;
- registro de documentos (4a), histórico de eventos (`DocumentoEvento`) em CSV, GRDs em PDF;
- apontamentos em BCF (exportador existente) e o IFC federado mais recente;
- `manifesto.json` com SHA-256 de cada arquivo.
Download por rota de streaming, com status da geração na tela (mesmo padrão do IFC federado). Pacote apagado
depois de N dias.

**Decisões do dono:** incluir revisões anteriores por padrão? O fiscal baixa pelo portal ou a Sena entrega por fora?

**Verificação:** smoke `smoke:acervo-projeto` (manifesto confere com os arquivos, arquivo sumido do disco vira aviso e
não derruba, geração viva única por projeto).
**Tamanho:** 4a P, 4b M.

---

## Fase 5 — Autenticação em dois fatores

**O que existe:** better-auth só com `nextCookies()` (`src/lib/auth.ts`). Sem 2FA.

**Escopo:**
- Plugin `twoFactor` do better-auth (TOTP + códigos de recuperação). Tela em Minha conta.
- Opcional para todos; `ConfigCdeProjeto.exigir2faExternos` obriga as contas externas com acesso ao projeto (portal e
  obra) a ativar antes de entrar no projeto.
- Admin pode desligar o 2FA de alguém (perdeu o celular), auditado.
- Conferir convivência com "Esqueci minha senha", termo de uso e `AUTH_COOKIE_PREFIX`.

**Decisões do dono:** obrigar também a equipe interna? (sugestão: começar pelos superusuários e por quem tem
`financeiro:*`)

**Verificação:** smoke `smoke:dois-fatores` (login sem código recusado, recuperação usada uma vez, exigência por
projeto, reset pelo admin com AuditLog).
**Tamanho:** M.

---

## Fase 6 — Disponibilidade e declaração de capacidade (quase sem código)

**O que existe:** servidor Windows único, Cloudflare Tunnel, backup do banco e espelho do storage
(`lib/backup.ts`, `backup-storage.ts`), rota `/api/health`, restauração documentada em `docs/DEPLOY.md` §8.

**Escopo:**
- Monitor externo de disponibilidade batendo em `/api/health`, com alerta (serviço gratuito/barato).
- Cópia do backup fora do escritório (nuvem), com teste de restauração registrado.
- Medir e registrar RPO/RTO reais.
- `docs/bim/cde-declaracao.md`: texto pronto para anexar à proposta técnica — o que a plataforma faz (ISO 19650,
  IFC, BCF, trilha de auditoria, controle de acesso, backup, LGPD) e os números medidos.

**Decisões do dono:** se um TR exigir hospedagem em nuvem ou disponibilidade mínima contratual, avaliar réplica do
servidor numa VPS no Brasil — decisão de infraestrutura e custo, fora deste roteiro.

**Tamanho:** P (código), M (infraestrutura).

---

## Fase 7 (se o TR pedir) — Plano de entregas (MIDP/TIDP)

**O que existe:** EAP com disciplinas, fases, marcos e linha de base; cards por disciplina.

**Escopo:** relatório Excel/PDF que cruza os documentos previstos (pranchas por disciplina e fase) com as datas da
linha de base da EAP e com o que já saiu em GRD. Leitura só, sem modelo novo.

**Tamanho:** M. Só entra quando um TR exigir.

---

## Ordem sugerida

| Ordem | Fase | Motivo |
|---|---|---|
| 1 | 0 — Matriz do TR | Define o que realmente cobrar das outras fases |
| 2 | 4a — Registro de documentos (feita) | Rápida, útil já hoje, é base da GRD e do acervo |
| 3 | 1 — Códigos ISO | Aparece em quase todo caderno BIM; a GRD e o registro mostram os códigos |
| 4 | 3 — GRD | Documento que o fiscal mais cobra no dia a dia |
| 5 | 2 — Nomenclatura estrita | Depende do caderno do órgão (valores da lista) |
| 6 | 4b — Acervo | Só é cobrado no fim do contrato |
| 7 | 5 — 2FA | Quando o TR pedir ou como melhoria geral de segurança |
| paralelo | 6 — Disponibilidade | Infraestrutura, corre junto com as outras |
| se pedido | 7 — MIDP/TIDP | Só com TR que exija |

Se um contrato for assinado antes do fim, a matriz da Fase 0 decide o que é mínimo para a mobilização
(normalmente 4a + 1 + 3).

## Riscos

- **Órgão impõe plataforma própria:** nenhuma fase resolve; o SenaHub segue interno e a entrega é por lá.
- **Arquivos muito grandes no download do acervo:** o tunnel limita upload (100 MB, já contornado por partes), não
  download; ainda assim medir um acervo real antes de prometer prazo.
- **Códigos ISO divergentes entre cadernos:** por isso a convenção é configuração do projeto, não constante.
