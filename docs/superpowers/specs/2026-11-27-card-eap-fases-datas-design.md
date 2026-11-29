# Card da disciplina × EAP: fases, datas e responsáveis

Data: 2026-11-27 · Pedido do Ryan (áudios e prints do estudo de caso no servidor de teste) · Decisões dele em 27/11.

**Revoga** a decisão de 10/10/2026 "o card da disciplina NÃO é ligado à EAP" (CLAUDE.md, "Etapas no card, ponto e avisos da
EAP"). A partir daqui o card e a EAP se comunicam nos dois sentidos, cada um num momento.

## 1. Intenção

O fluxo do Ryan num projeto novo:

1. Cria o projeto e os **cards das disciplinas**: em cada card, as fases (BS, EX…), início e fim de cada fase e o responsável.
2. Abre o **Planejamento** e monta a EAP.

Hoje o passo 2 refaz à mão o que o passo 1 já disse. "Gerar EAP das disciplinas" cria **uma linha por disciplina**, do início do
cronograma até o prazo da disciplina inteira, sem fase. Para chegar ao formato que ele usa, ele cria um agrupamento "Básico",
recua as disciplinas para dentro, copia e cola tudo num "Executivo" e abre linha por linha para marcar fase e disciplina.

Ele quer:

- **Antes da aprovação, o card alimenta a EAP.** A EAP sugerida já nasce **Fase › Disciplina**, com fase, disciplina, datas e
  responsável de cada linha vindos do card.
- **Na aprovação, a EAP devolve ao card.** O combinado (linha de base) de cada disciplina + fase vira o início e o fim da fase no
  card.
- **Depois de aprovada, a data do card só muda pela EAP.** No card ela aparece, mas não se edita.

Sucesso: num projeto com cards preenchidos, ele gera a EAP, liga as predecessoras, aprova, e os cards passam a mostrar as datas
do cronograma sem nenhuma digitação repetida.

## 2. Decisões do dono (27/11)

| # | Pergunta | Decisão |
|---|----------|---------|
| D1 | Card × EAP | Comunicação completa: datas, fases e responsáveis. Sugerir uma EAP padrão pelo card. |
| D2 | Quando a EAP volta ao card | Na aprovação do cronograma (e em cada nova linha de base, que é o mesmo ato). |
| D3 | Depois de aprovada | Datas só se editam na EAP. O card mostra e não edita. |
| D4 | Várias linhas na mesma disciplina + fase | O card leva o **menor início** e o **maior término** delas. |
| D5 | Card mostra o combinado ou a previsão | **Combinado** (linha de base vigente). Atraso real aparece na EAP, não move o card. |
| D6 | Responsável diferente na EAP depois de aprovada | **Avisar**, não trocar o card. |
| D7 | Fase na EAP que o card não tem | **Avisar, não criar.** "As fases estipuladas vêm da criação dos cards." |
| D8 | Como a data do card entra no motor | **Só restrição** (sem vínculo automático). Recomendação aceita. |
| D9 | Caminho | Estender o que existe (gerador + `congelarBaseline` + regra de `aplicacao.ts`). |
| D10 | Fase já entregue, aprovada ou reaberta para revisão | **Só fase em execução recebe data** (`aguardando` ou `em_andamento`). As outras ficam com a data que têm; o "Reabrir" segue gravando o prazo do retrabalho. |

## 3. Objetivos, não objetivos, anti-objetivos

**Objetivos**
- Gerar a EAP no formato Fase › Disciplina a partir dos cards, com fase e disciplina marcadas e datas iguais às do card.
- Gravar nos cards o combinado de cada disciplina + fase ao aprovar e a cada nova linha de base.
- Travar a edição de data do card que veio do cronograma aprovado, com o motivo na tela.
- Listar as divergências (responsável, fase sem card, linha sem fase, fase sem linha) sem corrigir nada sozinho.

**Não objetivos**
- Ligar predecessoras automaticamente (D8).
- Aplicar modelo de EAP de disciplina dentro do formato por fase (modelagem, prancha…). Fica para depois. O formato por
  disciplina (com modelo) continua existindo ao lado.
- Trocar responsável do card pela EAP (D6), ou criar fase no card pela EAP (D7).
- Levar ao card a previsão do motor, a data real ou a Data de Status (D5).

**Anti-objetivos (seria falha mesmo "funcionando")**
- A EAP gerada nascer com datas diferentes das do card.
- O card mudar de data enquanto o cronograma é rascunho ou está em revisão sem nova linha de base.
- Aprovação gravada e card não atualizado, ou o contrário (tem de ser uma transação só).
- Mexer em status, percentual, pagamento ou responsável do card ao sincronizar datas.

## 4. Como funciona hoje (o que esta mudança toca)

- **Gerador:** `gerarEapDasDisciplinasNoProjeto` (`modules/planejamento/modelos/disciplina-service.ts`) +
  `GerarEapDisciplinasDialog` (`components/planejamento/modelos/gerar-eap-disciplinas-dialog.tsx`). Só disciplinas sem linha na
  EAP. Com modelo de disciplina, aplica a estrutura disciplina › fase › tarefas (`aplicarModelo`). Sem modelo, cria uma linha
  da âncora do cronograma até `Disciplina.prazo`. Responsável desce por `herdarResponsaveisNoProjeto` (D22).
- **Volta EAP → card hoje:** item "Aplicar ao projeto" no ⋯ do Planejamento (`aplicarAoProjeto`, `modules/planejamento/actions.ts`)
  com a regra pura `planejarAplicacao` (`aplicacao.ts`). Grava só o **maior término previsto** por disciplina + fase, à mão. Linha
  sem fase é pulada.
- **Aprovar e nova linha de base:** ambos chamam `congelarBaseline` (`modules/planejamento/service.ts`), que numa transação trava
  o cronograma, grava `EapBaseline` + `EapBaselineLinha` e o cache `EapTarefa.inicioBaseline/fimBaseline`.
- **Datas do card:** `DisciplinaEtapa.inicio/prazo` (por fase) e `Disciplina.prazo` (consolidado = maior prazo das etapas via
  `sincronizarPrazoDisciplina`; editado direto quando a disciplina não tem etapa). Escritores de data hoje:
  `salvarEtapaDisciplina` e `excluirEtapaDisciplina` (reconsolida o prazo) em `projetos/etapas-actions.ts`, edição da disciplina
  e edição em massa (`projetos/actions.ts`), `reabrirDisciplina` (prazo novo + `em_revisao`), `aplicarAoProjeto`.
- **Responsável do card:** `DisciplinaResponsavel`, por disciplina (não por fase). Único escritor: `substituirResponsaveis`.
- **Linha da EAP:** `EapTarefa.disciplinaId`, `etapaId` (fase do catálogo `PranchaCatalogo` categoria `fase`), `tipoEap`
  (`fas` = fase/macroetapa), `restricaoTipo/restricaoData` (`iniciar_nao_antes_de` existe), `duracaoDias` em dias úteis.
- Cerca de 70 arquivos leem `prazo` de disciplina/etapa (alertas, saúde, Meu trabalho, ponto, portal). Por isso a EAP **grava**
  no card, nunca é lida ao vivo por ele.

## 5. Abordagens consideradas

- **A. Estender o que existe — escolhida.** Novo formato no gerador; a volta ao card passa a rodar dentro de `congelarBaseline`,
  reaproveitando e completando `aplicacao.ts`; trava nos escritores de data do card. Menor mudança, cobre D1–D8, e a
  transação da linha de base garante que aprovação e cards andam juntos.
- **B. Formato por fase como modelo de EAP.** Reaproveitaria `aplicarModelo`, mas o modelo tem a disciplina na raiz
  (`ID_RAIZ_DISCIPLINA`). Inverter mexe em modelo salvo, duplicar projeto e preenchimento de %. Mesmo resultado, muito mais risco.
- **C. Card lê a data da EAP ao vivo.** Obrigaria a mudar os ~70 leitores de prazo; esquecer um mostraria duas datas.

Dentro de A, para a data entrar no motor:
- **Só restrição — escolhida (D8).** Duração do card + `iniciar_nao_antes_de` no início do card. EAP nasce igual ao card. O Ryan
  liga as predecessoras depois; o motor respeita restrição e vínculo e fica com a data mais tarde.
- Restrição + vínculo BS → EX automático. Descartada: card com fases sobrepostas teria o EX empurrado e a EAP nasceria diferente.

## 6. Desenho

### 6.1 Parte 1 — Gerar a EAP pelas fases dos cards

**Tela** (`GerarEapDisciplinasDialog`): entra a escolha de formato no topo.

```
Formato:  (•) Pelas fases dos cards     ( ) Por disciplina (modelos)

 [x] Elétrico         BS 27/11 → 04/12 · EX 09/12 → 16/12   FULANO 01
 [x] Incêndio (PPCI)  BS 27/11 → 01/12 · EX 02/12 → 04/12   FULANO 02
 [x] Hidráulico       sem fase no card: linha única até o prazo

Vai criar 2 agrupamentos de fase e 5 linhas.
```

- "Pelas fases dos cards" vem marcado quando ao menos uma disciplina listada tem fase. "Por disciplina" é o comportamento atual,
  sem mudança.
- No formato por fase, o seletor de modelo some. Cada disciplina mostra as fases com as datas do card e um aviso curto quando
  falta data ("BS sem datas no card").
- **O formato por fase lista pares disciplina + fase sem linha na EAP** *(chamada minha)*, não só disciplinas sem linha nenhuma:
  fase acrescentada ao card depois (EX de uma disciplina cujo BS já foi gerado) aparece e entra no agrupamento da fase. A trava
  contra dois cliques checa o par, e o agrupamento de fase também não pode nascer duplicado (dois cliques simultâneos) — como
  travar fica com quem constrói.
- **Início do card que o motor não segura** *(chamada minha)*: início antes do início do cronograma, em dia não útil ou antes da
  Data de Status. A restrição não segura, e o motor move a linha. O gerador aceita e a prévia avisa por fase ("BS do Elétrico
  começa 25/11 no card; o cronograma começa 27/11, a linha começa 27/11"). Na aprovação o card recebe a data do cronograma, que é
  a regra D3.

**Estrutura criada** (função pura nova, ex.: `modelos/pelas-fases.ts` → `eapPelasFasesDosCards`):

- Um **agrupamento por fase** na raiz: `tipoEap = fas`, `etapaId` = a fase, `disciplinaId = null`, nome = nome da fase no
  catálogo ("Projeto Básico"). Ordem dos agrupamentos = `PranchaCatalogo.ordem` da fase.
- **Reaproveita** agrupamento de fase que já existe na raiz (mesmo `etapaId`, `tipoEap = fas`, sem disciplina): disciplina
  adicionada depois entra no "Projeto Básico" que já está lá, sem criar outro.
- Dentro dele, **uma linha por disciplina que tem a fase**: `tipoEap = atv`, `disciplinaId` + `etapaId` marcados, nome = nome da
  disciplina no projeto (`disciplinaTextoLegado`). Ordem = `Disciplina.ordem`.
- **Datas (D8):** `duracaoDias` = dias úteis de `inicio` a `prazo` da fase no card, inclusive, mínimo 1 (calendário com
  feriados, `diasUteisEntre`); `restricaoTipo = iniciar_nao_antes_de`, `restricaoData = inicio`. Sem vínculo.
- **Fase sem data no card** *(chamada minha)*: sem `inicio` → sem restrição (motor põe no início do cronograma); sem `prazo` →
  `duracaoDias = 1`. A tela já avisa antes de gerar. Na aprovação a fase recebe as datas do cronograma: é o combinado.
- **Disciplina sem fase no card:** entra como hoje, uma linha única na raiz (âncora → prazo da disciplina), depois dos
  agrupamentos de fase.
- **Responsável:** `herdarResponsaveisNoProjeto` nas linhas novas, como hoje (horas automáticas).
- `idCorporativo` por `reservarIdsParaLinhas` (agrupamento `fas` e linhas `atv`). Mesma trava contra dois cliques que o gerador
  tem hoje. Depois, `aposMudarEap` reagenda (quem chama, como hoje).
- O achado `disciplina_diferente_do_agrupamento` não dispara: o agrupamento de fase não tem disciplina.

### 6.2 Parte 2 — A EAP grava o combinado nos cards

**Quando:** dentro de `congelarBaseline`, na **mesma transação**, depois de gravar `EapBaselineLinha`. Cobre a aprovação (BL-00) e
toda nova linha de base (fim de revisão). Rascunho, revisão aberta, data real, Data de Status e % **não** mexem no card (D5).

**Regra pura** (completar `aplicacao.ts`; nome livre, ex.: `planejarDatasDosCards`):

- Para cada linha da EAP, a **disciplina efetiva** = a dela, senão a do ancestral mais próximo que tenha; a **fase efetiva** = a
  dela, senão a do ancestral mais próximo que tenha. Assim a linha "Elétrico" dentro de "Projeto Básico" e uma tarefa que ele
  criar dentro dela contam sem marcar nada à mão.
- Agrupa as linhas por disciplina + fase efetivas e calcula **menor início e maior término da linha de base que está sendo
  congelada** (D4, D5).
- Alvo:
  - disciplina **com** etapas: a `DisciplinaEtapa` da fase → grava `inicio` e `prazo`, depois `sincronizarPrazoDisciplina`.
  - disciplina **sem** etapa: `Disciplina.prazo` = maior término das linhas dela (como faz hoje).
- **Só alvo em execução (D10):** etapa com status `aguardando` ou `em_andamento`; disciplina sem etapa com o mesmo status. Etapa
  `em_revisao`, `entregue` ou `aprovado` é pulada e continua com a data que tem. Isso protege o prazo gravado por
  `reabrirDisciplina` e as datas de fase já entregue ou paga, mesmo quando a nova linha de base traz as datas reais.
- Grava só o que mudou. Nada de status, %, pagamento ou responsável (comentário `// recalculo-ok:` no escritor de
  `DisciplinaEtapa`, exigido pela guarda).
- O teto "prazo da etapa ≤ prazo planejado do projeto" (P-08) **não bloqueia** a sincronização: o cronograma aprovado é a
  verdade. Vira aviso *(chamada minha)*.

**Avisos (D6, D7)** — calculados pela mesma regra, sem gravar nada:

| Aviso | Quando |
|-------|--------|
| Responsável diferente | pessoa atribuída (usuário, não perfil/externo) a linhas da disciplina que não é responsável da disciplina no card |
| Fase fora do card | linhas de disciplina + fase em que a disciplina **tem** etapas, mas não essa fase |
| Linha sem fase | linha com disciplina efetiva que tem etapas, sem fase efetiva |
| Fase sem linha | etapa do card sem nenhuma linha na EAP — fica com a data à mão e editável |
| Passa do prazo do projeto | término gravado depois de `Projeto.prazoPlanejado` |

**Onde aparece** *(chamada minha)*: o diálogo de aprovar (e o de nova linha de base) mostra **antes** de confirmar o que muda em
cada card ("Elétrico · BS: 27/11–04/12 → 27/11–05/12") e os avisos. Depois de gravar, o resultado da action devolve a mesma lista
e a tela mostra. Os avisos não são gravados. Recalcular é barato e a regra é pura.

**Registro:** cada card alterado ganha um `AuditLog` dentro da transação (antes/depois, motivo "datas do cronograma aprovado,
BL-0N"). Leitura dentro da transação sem `include` aninhado e sem `Promise.all` (gotchas do CLAUDE.md). A transação de
`congelarBaseline` já tem `timeout: 60_000`.

**"Aplicar ao projeto" sai** do ⋯ do Planejamento (`ACAO_APLICAR`, `aplicarAoProjeto`, prévia em `eap-workspace.tsx`). Ele
mandava a data da EAP ao card no rascunho, o sentido oposto ao combinado.

### 6.3 Parte 3 — Card travado depois de aprovado

**Regra pura** (ex.: `motivoParaEditarDatasDoCard`): a data de um alvo do card (etapa ou disciplina sem etapa) está travada
quando o cronograma do projeto está **aprovado** e o alvo tem **ao menos uma linha na linha de base vigente** (disciplina + fase
efetivas da Parte 2) **e está em execução** (D10, o mesmo predicado da sincronização) *(chamada minha)*. Fase entregue, aprovada
ou reaberta fica fora da trava: a sincronização não escreve nela, então a data é de quem a gravou (o "Reabrir", por exemplo). A régua é a linha de base, não a EAP de agora: durante uma revisão, criar a linha de uma
fase não trava o card antes de a data dela passar por uma linha de base. Frase única, ex.: *"As datas desta fase vêm do cronograma aprovado. Altere na EAP do projeto."* — é o `ActionError` do
servidor e o texto do campo desabilitado.

- Aplicada em `salvarEtapaDisciplina` (recusa só se `inicio` ou `prazo` mudarem; % e status seguem livres), na edição da
  disciplina e na edição em massa de prazo.
- `excluirEtapaDisciplina` recusa fase travada com frase própria *(chamada minha)*: "Esta fase está no cronograma aprovado.
  Tire a linha dela da EAP numa revisão antes de excluir a fase."
- Etapa sem linha na linha de base (fase acrescentada depois, ou que ele não planejou) continua editável.
- Tela: o diálogo de etapas mostra as datas desabilitadas com a frase e um link para o Planejamento.

## 7. Restrições

- Toda escrita via `defineAction` (gerar = permissão atual do gerador; sincronizar = dentro de aprovar/replanejar,
  `cronograma:aprovar`).
- Toda nova linha com `idCorporativo`. Toda mutação da EAP passa por `aposMudarEap`.
- Escrita em `DisciplinaEtapa` dentro de transação com `// recalculo-ok:` (guarda `status-pelas-fases-guarda.test.ts`).
- Regras puras com teste unitário. Smoke novo `smoke:card-eap-fases` (nome livre) cobrindo: geração (estrutura, datas,
  restrição, reaproveitar agrupamento, sem fase, sem data), aprovação grava o combinado e não grava em rascunho/revisão, nova
  linha de base regrava, data real não move o card, fase entregue/aprovada/reaberta não é regravada nem travada (prazo do
  "Reabrir" sobrevive à nova linha de base), trava e destrava, avisos, dois cliques em aprovar = uma gravação.
- UI e mensagens em pt-BR. Atualizar `docs/manual/` (Planejamento e card da disciplina) e o CLAUDE.md (o tópico "O card da
  disciplina NÃO é ligado à EAP" passa a descrever esta regra).

## 8. Deixado para quem constrói

- Nomes de arquivos/funções, divisão entre `aplicacao.ts` e arquivos novos.
- Layout exato do diálogo de aprovar com a prévia.
- Se `ehResumo`/agrupamentos entram no min/max (o rollup dá o mesmo resultado; escolher o mais simples).
- **Projetos já aprovados no deploy:** script `card-eap:sincronizar [-- --gravar]` (só lê sem `--gravar`) que aplica a Parte 2
  com a linha de base vigente. Sem ele, a trava passaria a congelar datas de card que nunca vieram da EAP. **Produção:**
  executado com `--gravar` em 29/11/2026, no deploy da 1.36.0.

## 9. Em aberto

Nada. O caso de `reabrirDisciplina` foi resolvido pela D10.
