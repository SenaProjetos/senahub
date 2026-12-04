# Dicionário de tarefas — desenho (projeto 1 de 2)

Data: 2026-12-03 · Estado: aguardando aprovação do dono

Fonte das decisões: [2026-12-03-relatorios-por-tarefa-decisoes-equipe.md](2026-12-03-relatorios-por-tarefa-decisoes-equipe.md)
(R1–R35, regras de borda §7, classificação §8). Este spec não reabre nenhuma delas; onde completa uma lacuna, a
marca é **[decisão do Claude]** e está na lista do §12 para o dono conferir.

O trabalho foi dividido em dois projetos, nesta ordem:
1. **Dicionário** (este spec): cadastro, sistemas, solicitações, campo na EAP, modelos, importação do MS Project,
   classificação assistida.
2. **Relatórios** (spec próprio, depois): cálculo, três visões, exportações, modo apresentação. Sem o projeto 1 os
   relatórios teriam tudo em "Horas sem tarefa".

## 1. Intenção e porquê

A equipe quer saber quanto tempo cada tipo de tarefa consome, em todos os projetos, filtrando por fase, disciplina,
projeto e pessoa. Isso exige que a mesma tarefa tenha a mesma identidade em todo projeto. Hoje a linha da EAP tem nome
livre ("Modelagem superestrutura", "Modelagem da superestrutura"…) e os classificadores tipo de atividade e sistema
existem no banco, mas nenhuma tela os preenche, os modelos não os carregam e nada os lê.

O dicionário dá a cada tarefa padrão um **código permanente** e um **nome padrão**. Escolher o item na linha
classifica a linha. Fase, disciplina e projeto continuam vindo da posição da linha (R1). O dicionário também padroniza
a montagem da EAP: cada disciplina tem um cardápio (R3).

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- Cadastro do dicionário e dos sistemas, editado só pelas contas principais (R8, R15, R17).
- Toda linha nova de atividade ou marco nasce com `GEN`; a pessoa troca pelo item certo no painel da linha (R6).
- Modelos de EAP guardam e aplicam o código; a importação do MS Project sugere o item pelo nome (§4 da fonte).
- Pedido de item novo a partir da EAP, com fila para as contas principais (R17).
- Classificação assistida das EAPs em andamento (R18).
- Lista inicial carregada (R33 + ajustes do §3).

**Não-objetivos (deste projeto)**
- Qualquer relatório ou tela de análise (projeto 2).
- Localização (R11), origem da demanda, novos tipos de atividade (§10 da fonte).
- Classificar projetos concluídos, arquivados ou cancelados (R18).
- Mudar o ponto (R13).

**Anti-objetivos (falhou mesmo funcionando, se…)**
- Um atributo de tarefa (tipo, sistema, mãe) passa a existir em dois lugares e um relatório lê o desatualizado.
- Uma linha é classificada sem que uma pessoa tenha escolhido ou confirmado (a classificação assistida nunca grava
  sozinha — §8 da fonte).
- Um código muda, é apagado ou é reaproveitado (R8).
- A EAP fica mais lenta de montar do que hoje (a escolha tem de ser uma lista com busca, nunca três campos).
- Um caminho que cria linha da EAP esquece o código, e linhas novas aparecem "sem classificação" sem ninguém notar.

## 3. Ajustes combinados com o dono (vencem a lista da fonte)

Siglas conferidas no catálogo de produção, versão de nomenclatura v2 (2026-12-03). Regra: o **prefixo de disciplina**
do código é a sigla oficial da disciplina na v2; o **sufixo de sistema** usa a sigla da subdisciplina da v2 quando o
sistema é a mesma coisa que ela.

| Lista da equipe | Fica | Motivo |
|---|---|---|
| `INC·…` (12 itens) | `PCI·…` (mesmos nomes e sufixos) | Incêndio é `PCI` na v2 (`INC` é só sinônimo) |
| `HID·DIM·AFR`, `HID·DIM·AQU` | `HID·DIM·AGF`, `HID·DIM·AGQ` | subdisciplinas Água fria/Água quente |
| `CLI·DIM·CON` "Dimensionamento do condicionamento", sistema Condicionamento | `CLI·DIM·ARC` "Dimensionamento do ar condicionado", sistema **Ar condicionado** (sigla `ARC`) | subdisciplina ARC; elimina o choque com o sistema existente Condensado (`CON`) |
| `CAB·…` (8 itens), disciplina Cabeamento | `TEL·…`, disciplina **Telecomunicações** | Cabeamento saiu na v2 |
| `CAB·LAN·CES`, sistema Cabeamento estruturado | `TEL·LAN·DAD`, sistema **Dados** (sigla `DAD`), nome mantido | subdisciplina Dados |
| `CAB·LAN·CFT`, sistema CFTV e segurança | `SEG·LAN·CAM`, disciplina **Segurança e Alarme**, sistema **CFTV** (sigla `CAM`), nome mantido | CFTV é subdisciplina de Segurança e Alarme |
| `ELE·DIM·SPD` | `ELE·DIM·PDA` (sistema SPDA) | SPDA virou `PDA` na v2 |
| — | **novos:** `PDA·DIM·PDA` Dimensionamento de SPDA · `PDA·MOD·GER` Modelagem de SPDA · `PDA·DOC·GER` Elaboração de pranchas · `PDA·REV·GER` Revisão do projeto de SPDA · `PDA·EMI·GER` Emissão dos documentos de SPDA (disciplina SPDA, padrão do R35) | SPDA contratado separado; o sistema SPDA soma as duas formas |

Nomes dos itens `TEL·…`: trocar "cabeamento" por "telecomunicações" nos genéricos ("Modelagem de telecomunicações",
"Compatibilização de telecomunicações", "Revisão do projeto de telecomunicações", "Emissão dos documentos de
telecomunicações"); "Análise de arquitetura e premissas" e "Elaboração de pranchas" ficam. **[decisão do Claude]**

Ficam como a equipe listou: Estrutura (`SUP`/`FUN`), Fundações, Gás (`CEN`/`DIS`), `PCI·LAN·DTE` e `PCI·LAN·ALM`
separados, Elétrica (exceto SPDA), Geral (`GER·…`, sem disciplina).

Disciplinas da v2 sem itens na carga inicial (as linhas delas usam `GEN` até a equipe criar itens): ARQ, ACU, TER,
TOP, PAV, DRE, SUB, ORC, FOT, AUT, BVC, CPB. A Compatibilização (`CPB`) fica sem itens até a equipe decidir o que
entra nela — a compatibilização de cada disciplina é item da própria disciplina (`EST·COM·GER` etc.).

**Sistemas novos** no catálogo de sistemas (sigla = a do código): Fundação `FUN`, Infraestrutura `INF`,
Superestrutura `SUP`, Contenção `CNT`, Ar condicionado `ARC`, Dutos e difusão `DUT`, Exaustão e renovação `EXA`,
Central de gás `CEN`, Distribuição de gás `DIS`, Dados `DAD`, CFTV `CAM`. Os existentes não mudam de sigla (o
catálogo tem `AF`, `AQ`, `HID`, `SPR`, `DET`, `ALA`, `SPDA`…; o código usa suas próprias abreviações — ver §5.2).

**Lista final:** a da seção 4 da fonte com as trocas acima = 94 − 0 + 5 (SPDA) = **99 itens + `GEN`**.

## 4. Formas consideradas

- **A — Tabela própria; a linha só aponta para o item. ESCOLHIDA pelo dono.** Tipo, sistema e mãe moram só no item e
  todo leitor lê de lá; mudança no item vale para o histórico sem reescrever nada. O nome é a única cópia na linha,
  porque Gantt, card, linha de base e Excel leem o nome da linha.
- **B — Tabela própria, mas a escolha copia tipo e sistema para os campos que a linha já tem.** Reaproveita os campos
  e o desenho D29, mas cria duas verdades: mudar um item reescreve linhas de todos os projetos, e cada caminho de cópia
  (duplicar, colar, modelos, desfazer) precisa levar os campos. Rejeitada.
- **C — Tarefas padrão como mais uma categoria do catálogo de classificadores (`EapCatalogo`).** Esse catálogo só tem
  sigla e nome; faltam disciplina, tipo, sistema e mãe. Descartada.

## 5. Desenho

### 5.1 Dados

**`TarefaDicionario`** (nova):
- `codigo` — único, **imutável** depois de criado, nunca reaproveitado (nenhum item se apaga, então a unicidade basta).
- `nome` — nome padrão.
- `disciplinaCatalogoId` → `DisciplinaCatalogo`, nulo só em `GEN` e nos itens `GER·…`. `Restrict`.
- `tipoAtividadeId` → `EapCatalogo` categoria `tipo_atividade`; nulo só em `GEN`.
- `sistemaId` → `EapCatalogo` categoria `sistema`; nulo = sem sistema.
- `maeId` → `TarefaDicionario`; nulo = item de primeiro nível.
- `ativo`, `ordem`, `versao` (trava otimista), autor e datas.
- `GEN` é uma linha desta tabela (código `GEN`, nome "Fora do dicionário"), não um valor mágico no código.

**`EapTarefa.tarefaDicionarioId`** (nova coluna) → `TarefaDicionario`, nulo, `Restrict`.
- Nulo = **sem classificação** (EAP antiga, ainda não confirmada). `GEN` = livre de propósito. Os dois são diferentes
  nos relatórios (regra de borda da fonte §7).
- Só linhas `atv` e `mrc` carregam código. Agrupamentos (`prj`, `fas`, `pct`, `disc`, `loc`, `sis`, `res`) não
  carregam: não têm horas próprias nem card. Uma linha que vira agrupamento (ganhou filhas) mantém o valor gravado,
  mas todo leitor o ignora enquanto ela for agrupamento; se voltar a ser atividade, o valor volta. **[decisão do Claude]**
- Os campos antigos `EapTarefa.tipoAtividadeId` e `sistemaId` deixam de ser lidos por código novo. Remoção das colunas
  fica para depois (decisão de limpeza, fora deste projeto).

**`SolicitacaoTarefaDicionario`** (nova): solicitante, projeto e linha de origem (opcionais, `SetNull`), disciplina do
catálogo sugerida, nome sugerido, observação, `status` (`aberta | atendida | recusada`), item criado (quando
atendida), resposta (obrigatória na recusa), quem decidiu e quando.

**Catálogo de sistemas** (`EapCatalogo` categoria `sistema`, já existe): ganha tela de edição. Sigla imutável depois
de criada; nunca se apaga (`ativo = false`); a regra de unicidade por categoria continua. Sistema não ganha ligação com
disciplina neste projeto. **[decisão do Claude]**

### 5.2 Regras puras (testadas, sem I/O)

- **Código (R34):** `DIS·TIP·SIS` com `·` (U+00B7). `DIS` = sigla oficial da disciplina na versão vigente; `TIP` = a
  abreviação de tipo da fonte §4 (PLA, LEV, MOD, LAN, DIM, CAL, DET, DOC, COM, ANA, COR, REV, VAL, APR, EMI, RCL, RIN —
  uma tabela fixa de 17 no código, independente da sigla do catálogo de tipos); `SIS` = sigla do sistema no catálogo,
  ou `GER` sem sistema; itens sem disciplina usam `GER` no prefixo. Colisão: `-02`, `-03`… O código é **sugerido** na
  criação, mostrado antes de salvar e gravado como está; nunca é recalculado depois (mudar disciplina, tipo ou sistema
  de um item não muda o código).
- **Dois níveis (R14):** a mãe não pode ter mãe; um item que é mãe de alguém não pode ganhar mãe; mãe e variante são
  da mesma disciplina. **[decisão do Claude, a última]**
- **`GEN` é intocável:** não se renomeia, não se desativa, não tem mãe nem variante.
- **Desativar (R8):** sempre permitido (exceto `GEN`); some das listas de escolha; linhas e modelos que o usam
  continuam valendo. Variante de mãe desativada continua somando na mãe.

### 5.3 Quem pode

- **Conta principal (R17)** = `superUsuario` **ou** sócio ativo (`ehSocio` da sessão — o mesmo par de `podeVerCusto`,
  sem a permissão `ponto:custo`). Um helper único; as actions de gestão o exigem (gate no `defineAction` ou
  `ActionError` no handler — escolha do construtor), sempre com auditoria.
- **Escolher item na linha:** quem edita a EAP hoje (`planejamento:gerir`).
- **Solicitar item novo:** idem (`planejamento:gerir`). **[decisão do Claude]**
- **Ver o dicionário** (lista de escolha e tela em modo leitura): qualquer interno com `planejamento:ver`.

### 5.4 Na EAP

- **Painel da linha** ganha o campo "Tarefa do dicionário": lista com busca, agrupada mãe › variantes, filtrada pela
  disciplina **efetiva** da linha (a herdada do agrupamento) + itens `GER·…` + `GEN`; um interruptor "todas as
  disciplinas" tira o filtro. Só itens ativos. No fim, "Não achei: solicitar item novo".
- **Escolher um item** (não `GEN`):
  - grava `tarefaDicionarioId` e troca o nome da linha pelo nome do item (R7);
  - se a linha não tem disciplina própria nem herdada e o projeto tem uma `Disciplina` desse catálogo, preenche a
    disciplina; disciplina já preenchida nunca muda (mesma regra da disciplina da EAP hoje);
  - disciplina efetiva diferente da do item → **achado novo no verificador** ("disciplina diferente da tarefa do
    dicionário"), aviso, nunca bloqueio.
- **Escolher `GEN`:** grava `GEN` e mantém o nome atual.
- **Nome travado nas linhas do dicionário:** com item diferente de `GEN`, o nome da linha não é editável; a célula
  explica "nome padrão do dicionário — troque a tarefa ou use GEN". **[decisão do Claude — decorre do R7/R9]**
- **Plano aprovado:** escolher/trocar o item é classificação, não plano — permitido no cronograma aprovado sem abrir
  revisão e sem nova linha de base (como as pausas). O nome muda junto, o que o plano aprovado já aceita. **[decisão do
  Claude — sem isso a classificação assistida não alcança os projetos aprovados]**
- **Lote:** ação "Definir tarefa do dicionário" na seleção de linhas (padrão ADR-0002: mesma ação no menu da linha, no
  `…` e na barra de seleção).
- **Desfazer (Ctrl+Z):** a escolha NÃO é passo do desfazer — é classificação, como o % (ajuste do plano de
  implementação: pôr o campo em `CAMPOS_DO_PLANO` mudaria a impressão de todos os passos já guardados). A foto do
  desfazer lê a linha inteira, então uma linha excluída e recriada pelo Ctrl+Z volta com o item.
- **Card:** a troca de nome passa pelo sincronismo de cards que já existe (`aposMudarEap` → título do card).

### 5.5 Caminhos que criam linha da EAP

Todo caminho que cria `EapTarefa` define o campo. Uma guarda de teste (padrão das guardas existentes) varre `src/` e
falha se um `eapTarefa.create/createMany` não o define nem traz um comentário `dicionario-ok: <motivo>`.

| Caminho | Valor |
|---|---|
| Nova linha à mão (`criarEapTarefa`, inserir acima/abaixo em `arvore-service`) | `GEN` se `atv`/`mrc` |
| Colar tarefas (texto) | `GEN` |
| Colar bloco, duplicar projeto, desfazer | o da linha de origem, como está (nulo continua nulo) |
| Usar modelo de EAP, Gerar EAP das disciplinas (modelo de disciplina) | o código do modelo (§5.6); sem código → `GEN` |
| Gerar EAP pelas fases dos cards | `GEN` nas atividades |

### 5.6 Modelos de EAP e importação do MS Project

- `linhaModeloSchema` ganha `codigoTarefa: string | null` (opcional, padrão nulo; modelos antigos continuam legíveis
  sem mudar `versao`). A estrutura ganha `mapaTarefa`: chave de nome normalizada + disciplina → código ou `null`
  ("é GEN"), para a reimportação não perguntar de novo.
- O modelo guarda o **código**, não o id: o código nunca muda, então o modelo vale entre bancos.
- **Editor de modelo** (`modelo-eap-editor.tsx`, onde a equipe revisa os modelos): cada linha `atv`/`mrc` ganha a mesma
  escolha de tarefa do dicionário (ajuste do plano: sem isso a revisão dos modelos não teria onde pôr o código).
- **Salvar como modelo** grava o código de cada `atv`/`mrc` (nulo → nada). **Aplicar** (projeto inteiro ou disciplina):
  código → item; código desconhecido ou item desativado → `GEN` e um aviso na tela de aplicação listando quais.
- **Importação do MS Project:** a etapa de conferência ganha a coluna "Tarefa do dicionário", com sugestão pelo nome
  dentro da disciplina efetiva da linha (+ `GER·…`), reaproveitando o reconhecimento por nome de
  `modelos/mapeamento.ts` (exato, parecido, lembrado; nunca "chuta"). Sem sugestão = `GEN`. A pessoa confirma ou troca.

### 5.7 Tela de gestão

`/configuracoes/dicionario-tarefas` (Configurações), abas **Tarefas · Sistemas · Solicitações**. Segue as regras de
tela do `CLAUDE.md` (`CabecalhoPagina`, ADR-0002, 390 px).

- **Tarefas:** lista agrupada por disciplina, mãe › variantes; colunas código, nome, tipo, sistema, ativo, nº de linhas
  que usam. Filtros por disciplina, tipo, sistema, ativos/inativos; busca. Criar: disciplina, tipo, sistema, mãe, nome
  → código sugerido visível antes de salvar. Editar: nome, tipo, sistema, mãe, ativo (código nunca). Renomear mostra
  quantas linhas mudam de nome.
- **Renomear um item** atualiza o nome de todas as `EapTarefa` com esse item (exceto `GEN`) em todos os projetos, em
  uma transação, e depois roda o sincronismo de cards dos projetos afetados. Linhas de base guardam o nome antigo
  (são foto). Auditoria com antes/depois.
- **Sistemas:** criar (sigla + nome), renomear, desativar. Sigla imutável.
- **Solicitações:** fila das abertas. "Atender" abre o formulário de criação preenchido; ao salvar, a solicitação vira
  `atendida`, liga o item e, se a linha de origem ainda está em `GEN`, aplica o item nela. "Recusar" pede resposta. Os
  dois avisam o solicitante.
- Quem não é conta principal vê as abas Tarefas e Sistemas em modo leitura e não vê Solicitações.

### 5.8 Solicitação de item novo

- Diálogo curto a partir da lista da EAP: nome sugerido, disciplina (padrão = a da linha), observação. A linha fica em
  `GEN` enquanto isso.
- Notifica as contas principais com uma **categoria nova** `dicionario_tarefa` (entra na lista de categorias do
  `CLAUDE.md` e no opt-out de Preferências). A resposta notifica o solicitante na mesma categoria.

### 5.9 Classificação assistida (R18)

`/configuracoes/dicionario-tarefas/classificar`, só contas principais.
- **Entram:** projetos `em_andamento` com linhas `atv`/`mrc` sem classificação (nulo). Ordem: cronograma aprovado
  primeiro. Concluídos, arquivados e cancelados ficam fora.
- **Por projeto:** tabela das linhas sem classificação com nome atual, disciplina e fase efetivas, sugestão (item +
  como achou: exato/parecido/lembrado/nenhum), "nome atual → nome padrão". Marcos e linhas de terceiro sugerem `GEN`.
- **Confirmar em lote:** marcar linhas (atalho "marcar todas as sugestões exatas"), trocar sugestão, confirmar. Grava
  o item e o nome padrão (R7) pelas mesmas regras do §5.4, uma transação por projeto, e o sincronismo de cards depois.
  Nada é gravado sem confirmação.
- **Lembrar:** cada confirmação ou troca alimenta a mesma memória `nome + disciplina → código` da importação, para as
  próximas sugestões. Onde guardar essa memória é escolha do construtor.

### 5.10 Carga inicial

- Idempotente, criada só onde falta (por `codigo` para itens, por sigla para sistemas), roda no deploy de produção e
  no banco de dev; nunca altera item existente.
- Disciplina de cada item resolvida pela **sigla oficial na versão de nomenclatura vigente** (o `codigo` da tabela de
  disciplinas pode estar desatualizado — SPDA aparece como "sigla nova · era SPD", e Segurança e Alarme e o antigo
  CFTV compartilham a sigla `SEG` em versões diferentes). Disciplina não achada → o item não é criado e a carga lista
  o que pulou, sem falhar.
- Mães ligadas depois dos itens (ELE·LAN·…, ELE·DIM·…, HID·DIM·…).

## 6. Restrições do projeto (do `CLAUDE.md`)

- Toda escrita por `defineAction` (auditoria). Transação sem `Promise.all` e sem `select` aninhado de relação.
- Renomear em massa e classificar em lote: `updateMany` condicionado ao que foi lido (trava otimista do item por
  `versao`; a linha só recebe o item se ainda estava como lida).
- Toda mutação de EAP passa por `aposMudarEap` (cards e recebíveis).
- Migração lida antes do deploy (memória do projeto: conferir o SQL gerado; `migrate dev` pede reset neste banco —
  usar `migrate diff` + `migrate deploy`).

## 7. Verificação

- Testes das regras puras (código, dois níveis, `GEN`, desativar, filtro da lista, sugestão por nome com disciplina).
- Guarda dos caminhos de criação (§5.5).
- Smoke `smoke:dicionario-tarefas`: carga idempotente (rodar duas vezes), escolha na linha (nome, disciplina vazia
  preenchida, preenchida intacta, achado de divergência), plano aprovado sem revisão, renomear item → linhas e card,
  desativar → some da lista e linha continua, salvar/aplicar modelo com código desconhecido → `GEN` + aviso,
  solicitação atendida aplica na linha de origem só se ainda `GEN`, classificação assistida confirma só o marcado e
  respeita linha alterada no meio (corrida), conta não principal recusada em toda escrita de gestão.
- Auditoria final pelo `docs/PROTOCOLO_AUDITORIA_FINAL.md`, com prints em tela.

## 8. Deixado ao construtor

Nomes de arquivos e funções, onde guardar a memória de sugestões, gate no `defineAction` × checagem no handler,
paginação das telas, layout fino das telas (dentro das regras do `CLAUDE.md`), forma do achado no verificador.

## 9. Fora deste projeto, já anotado para o projeto 2

Os pontos em aberto 4–8 e 11 da fonte (definição de "tempo" em P12, faixas de área, visibilidade entre projetos, salvar
visão, custo de PJ — hoje sem custo no rateio —, números dos testes) e a escolha da biblioteca de gráficos (o sistema
não tem uma; R26/R27 pedem). Aviso a registrar lá: "Completar equipe" reescreve as horas da linha de base vigente, então
"Comparar com: BL-00" só é intocada quando a BL-00 não é a vigente.

## 10. Tamanho

Projeto médio: 3 tabelas/colunas novas, 1 carga, 2 telas novas (gestão e classificação), mudanças no painel da EAP, nos
modelos e na importação, 1 guarda, 1 smoke. Sugestão de fases para o plano: (1) dados + regras + carga; (2) EAP
(painel, lote, caminhos de criação, guarda, verificador); (3) tela de gestão + solicitações; (4) modelos + importação;
(5) classificação assistida.

## 11. Respostas do builder check

Releitura como construtor (sem subagente). Pontos que ficaram respondidos aqui:
- **Disciplina do projeto sem catálogo** (`Disciplina` legada, só `disciplinaTextoLegado`): a lista da linha não tem
  como filtrar e abre com "todas as disciplinas"; o achado de divergência não dispara (não há o que comparar).
- **Sugestão por nome** precisa do contexto de disciplina: "Elaboração de pranchas" existe em várias. A busca
  considera só itens da disciplina efetiva da linha + `GER·…`; sem disciplina, sugere só em casamento exato e único.
- **O reconhecimento de `modelos/mapeamento.ts`** é interno ao arquivo hoje; o construtor o expõe ou extrai, sem
  mudar o comportamento da importação de disciplinas e fases (os testes de `mapeamento.test.ts` continuam passando).
- **Severidade do achado novo:** aviso, nunca erro — não pode impedir aprovar cronograma.
- **Destinatários da solicitação:** usuários `superUsuario` ativos + usuários ligados a sócio ativo, sem duplicar.

## 12. Decisões do Claude para o dono conferir

Marcadas no texto como **[decisão do Claude]**. As que mais mudam o uso:
1. Nome travado nas linhas do dicionário (§5.4).
2. Trocar o item é livre no cronograma aprovado, sem revisão (§5.4).
3. A classificação assistida aplica também o nome padrão (§5.9, decorre do R7).
4. Agrupamentos não carregam código (§5.1).
5. Mãe e variante da mesma disciplina (§5.2).
6. Nomes `TEL·…` (§3).
