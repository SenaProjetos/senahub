# Relatórios de horas por tarefa — desenho (projeto 2 de 2)

Data: 2026-12-04 · Estado: aguardando aprovação do dono

Fonte das decisões: [2026-12-03-relatorios-por-tarefa-decisoes-equipe.md](2026-12-03-relatorios-por-tarefa-decisoes-equipe.md)
(R1–R35, perguntas P1–P13, regras de borda §7, visibilidade §9, fora de escopo §10, pontos em aberto §11). O projeto 1
(dicionário) está em [2026-12-03-dicionario-tarefas-design.md](2026-12-03-dicionario-tarefas-design.md) e já está no `dev`;
os códigos dele (siglas da v2: `PCI·…`, `TEL·…`, `SEG·…`, `PDA·…`) vencem a lista da fonte. Este spec não reabre
nenhuma decisão; onde completa uma lacuna, a marca é **[decisão do Claude]** e entra na lista do §13.

## 1. Intenção e porquê

A equipe controla duração e andamento pelo Gantt e quer **extrair relatórios de gestão por tarefa padrão**: quais
tarefas consomem mais horas, quais estouram ou atrasam, quanto vai por fase, disciplina e projeto, quanto custa, e como
isso muda ao longo do tempo. O dicionário deu a cada linha da EAP um código estável; este projeto lê esse código junto
com as horas do ponto, as linhas de base e o custo da hora, e responde P1 a P13.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- Uma tela de relatórios com três visões — **Painel**, **Tabela por dimensão**, **Ranking de estouros** (R25) — que
  responde P1 a P13.
- Gráficos editáveis (R27), exportação de cada gráfico em imagem, tabela em Excel, modo apresentação (R26).
- Custo em reais para quem pode ver custo (R28), com estimativa do mês não fechado (R29).
- Dimensão de tempo: semana, mês, trimestre, semestre, ano e intervalo livre (R30).
- **Visões salvas com nome, pessoais ou compartilhadas** (ponto em aberto 7, decidido pelo dono em 2026-12-04).

**Não-objetivos** (§10 da fonte): portfólio e prazos, capacidade da equipe, sequência entre disciplinas, causa do
atraso e retrabalho por origem, localização, previsão, PowerPoint, classificação de projetos concluídos, novos tipos
de atividade. Também fora: mudar o ponto (R13) e qualquer escrita na EAP — esta tela só lê.

**Anti-objetivos (falhou mesmo funcionando, se…)**
- O total de horas da tela não fecha com o ponto no mesmo filtro (as horas "sem tarefa" e `GEN` somem em vez de
  aparecer em linha própria).
- Um número muda de valor conforme a visão (Painel × Tabela × Ranking) para o mesmo filtro e o mesmo critério.
- Quem não pode ver custo ou horas de outras pessoas recebe esse dado no navegador, mesmo escondido na tela.
- Uma reclassificação ou renomeação no dicionário só aparece no relatório "amanhã" (dado desatualizado).
- Média sem mediana e sem nº de projetos (R32): um projeto fora da curva vira "a média da empresa".

## 3. Respostas aos pontos em aberto (§11 da fonte)

| # | Ponto | Resposta |
|---|---|---|
| 1, 2, 3, 10, 12 | Conta principal, Fundações, disciplinas, `ATV-`, sufixo | Resolvidos no projeto 1 |
| 4 | "Tempo" em P12 | **Horas + dias úteis** (dono, 2026-12-04): horas realizadas por disciplina por projeto (média, mediana, nº) e, ao lado, a duração real em **dias úteis** do primeiro início real ao último término real das linhas da disciplina no projeto — a mesma contagem da coluna "Dur. real" da EAP (`execucao-real.ts`). Entram só disciplinas com todas as linhas concluídas (ou parciais com "Incluir em andamento") |
| 5 | Faixas de área (P8) | Configuráveis em `ConfigSistema` `planejamento.relatorios.faixasArea` (lista crescente de limites em m²). Padrão: até 150 · 150–500 · 500–2.000 · 2.000–10.000 · acima de 10.000. Editadas pelas contas principais num diálogo da própria tela. **[decisão do Claude]** |
| 6 | Visibilidade entre projetos | **Escopo de hoje** (dono): cada pessoa vê os projetos que já enxerga (`escopoProjeto`); escopo global e sócios veem a empresa toda. P10/P13 seguem R21 |
| 7 | Salvar visão | **Pessoal e compartilhada** (dono) — §5.8 |
| 8 | Custo de PJ e freelancer | **Fica sem custo** (dono): mesma fonte do relatório de horas por disciplina (rateio mensal). As horas de quem não tem custo no rateio aparecem como "+ X h sem custo" |
| 9 | Regras de borda [assistente] | Adotadas como padrão (§6) e listadas no §13 para conferência |
| 11 | Números esperados dos testes | **Pendentes da equipe.** Até chegarem, o smoke usa um ensaio com contas feitas à mão neste spec (§9); quando a equipe mandar a planilha, os casos dela entram no smoke |

## 4. Formas consideradas

- **A — Cálculo no servidor a cada pedido, motor puro. ESCOLHIDA pelo dono.** Uma leitura junta as sessões e as linhas
  dentro do escopo de quem pede; um motor puro e testado agrupa e calcula. Os parâmetros moram no endereço da página
  (são o mesmo objeto que a visão salva guarda). Nada fica desatualizado; a visibilidade é decidida no servidor.
- **B — Tabela-resumo montada por rotina.** Rápida, mas com dado de ontem, e cada reclassificação ou renomeação teria
  de refazê-la. Rejeitada.
- **C — Motor no navegador.** Edição instantânea, mas manda muito dado e complica esconder horas de outras pessoas sem
  distorcer totais. Rejeitada agora; o motor da forma A é puro, então dá para levá-lo ao navegador depois.

**Gráficos: SVG próprio** (dono), no estilo dos atuais (`components/financeiro/categoria-donut-chart.tsx`): barras
horizontais, barras agrupadas, rosca e linha. Sem biblioteca nova.

## 5. Desenho

### 5.1 Onde fica e quem abre

- Rota `/planejamento/relatorios`, item **"Relatórios"** no grupo Gestão do menu, logo depois de "Modelos de EAP".
- Abrir: interno + **`planejamento:relatorios`**, ação nova do recurso `planejamento` no catálogo ("Ver relatórios de
  horas por tarefa", abre "Relatórios", leitura). Vale para a página, o Excel, o detalhe, as visões salvas e o item de
  menu. **De saída só superusuário (bypass) e sócios** (dono, 2026-12-04): nenhum perfil recebe; a migração grava um
  override nominal (`PermissaoUsuario`, com motivo) para cada usuário de sócio ativo — a mesma forma auditável do
  escopo do sócio (`roles.ts`), sem `if (ehSocio)` no código. Sócio novo e demais pessoas/perfis recebem em
  Configurações. Não entra em `PERMISSOES_BASE` (senão um perfil semeado depois a ganharia).
- A aba **Resultados** do projeto ganha o atalho "Relatórios por tarefa", que abre a tela filtrada pelo projeto.
- Uma página, três visões em abas (`?visao=painel|tabela|ranking`), `CabecalhoPagina` e as regras de tela do
  `CLAUDE.md` (390 px sem rolagem lateral, 1366 com menu aberto).

### 5.2 Escopo e visibilidade (decididos no servidor)

Função pura `alcanceDoRelatorio(viewer)` → `{ projetos: "todos" | "escopo", pessoas: "todas" | "so_eu", custo: boolean }`:
- **Projetos:** `todos` se `acessoGlobal(viewer)` ou sócio ativo; senão `escopoProjeto(viewer)`.
- **Pessoas (R21):** `todas` para superusuário, sócio e perfil Coordenador (`ehPerfilCoordenador`); os demais `so_eu`.
  `so_eu`: os totais por tarefa, fase, disciplina e projeto continuam somando todo mundo (como na aba de horas por
  disciplina hoje), mas o agrupamento e o filtro **Pessoa** só oferecem a própria pessoa, e P13 não aparece. A leitura
  não devolve `userId` nem nome de outra pessoa: os fatos de outras pessoas chegam ao motor com pessoa anônima.
- **Custo (R28):** `podeVerCusto(viewer)`. Sem ele, todo campo de reais sai nulo do servidor e as colunas e cartões
  de reais não existem na tela.
- **Datas:** quem não vê as datas do planejamento (`podeVerDatasDoPlanejamento`, decisão #3 do motor) recebe atraso
  e duração nulos, como na exportação da EAP. **[decisão do Claude, achada no plano]**
- Uma visão compartilhada aberta por alguém com alcance menor é recalculada com o alcance dele (a visão guarda
  parâmetros, nunca números).

### 5.3 Os fatos (o que o servidor lê)

Uma leitura (`queries.ts`), sem `Promise.all` em transação e sem relação aninhada em transação (é leitura simples, fora
de transação, mas o construtor mantém as consultas planas por volume):

**Fato de hora** — um por sessão de trabalho com `projetoId` dentro do escopo:
- `projetoId`, `userId` (ou anônimo), `dia` (dia de São Paulo do **início** da sessão — **[decisão do Claude]**: sessão
  que atravessa a meia-noite conta inteira no dia em que começou), `minutos` (`minutosSessao`).
- `disciplinaId` (da **sessão**, regra de borda §7: os relatórios por disciplina fecham com o ponto; sem disciplina na
  sessão, a efetiva da linha).
- `linhaId` via `SessaoTrabalho.tarefaId → Tarefa.eapTarefaId`, ou nulo.
- `semTarefa`: nulo quando a linha tem item do dicionário; senão o motivo — `sem_card` (sessão sem tarefa),
  `card_manual` (tarefa sem linha), `linha_sem_codigo` (linha com `tarefaDicionarioId` nulo ou linha que hoje é
  agrupamento), `reuniao` (sessão de reunião ligada ao projeto, `__reuniao_*`). Todos somam em **"Horas sem tarefa"**;
  o detalhe abre por motivo. **[decisão do Claude — o motivo `reuniao`]**
- `custoCent` e `estimado` (§5.5), nulos sem permissão de custo.

**Atributos da linha** — um por `EapTarefa` `atv`/`mrc` dos projetos do escopo, lidos na hora:
- item do dicionário e, dele, **mãe** (`maeId`), tipo de atividade, sistema, disciplina do catálogo, `ativo` — sempre
  do item, nunca dos campos antigos da linha (anti-objetivo do projeto 1);
- **fase e disciplina efetivas** pela árvore (`card-eap/arvore.ts` `efetivasDaArvore`);
- `status`, `inicioReal`, `fimReal`, horas planejadas (Σ `EapAtribuicao.horasPrevistas`);
- da linha de base escolhida (§5.4): `trabalhoHoras` e `fim` da `EapBaselineLinha` (`resumo = false`).

**Atributos do projeto:** código, nome, cliente, tipo de empreendimento, `areaM2`, `situacao`, se tem linha de base.

**A "tarefa" do relatório (R10, R14):** a chave de agrupamento é o item de **primeiro nível**: `mae ?? item`. A
variante soma na mãe; o detalhe da tarefa abre por variante. Mãe desativada aparece com a marca "inativa".
`GEN` vira a linha própria **"Fora do dicionário (GEN)"** e fica fora de rankings, médias e atrasos (R6).

### 5.4 Linha de base ("Comparar com", R23)

- **Atual** = a linha de base de maior `numero` do projeto. **Original** = `BL-00` (menor `numero`).
- Padrão: atual em P2 (Ranking), original (BL-00) em P7 (Tabela no critério de comparação). O seletor sempre visível.
- Projeto sem linha de base: orçado, desvio e atraso em branco, marca "sem linha de base"; o realizado conta (§7 fonte).
- Linha que não existia naquela linha de base: sem orçado (nunca zero).
- Aviso fixo junto ao seletor: "Completar equipe" reescreve as horas da linha de base **vigente**; a BL-00 só é
  intocada quando já não é a vigente.

### 5.5 Custo da hora (R28, R29, ponto 8)

Regra pura `custoDaHora(pessoa, mês, rateio, fechamentos)`:
1. Mês **fechado** (`FechamentoRateio` existe): custo/hora da pessoa no mês = Σ `RateioHora.custo` ÷ Σ
   `RateioHora.minutos` das linhas dela naquele mês (média ponderada — cobre a pessoa que mudou de contratação no
   mês, cujo rateio já divide o custo pelos dias). **[decisão do Claude — a média ponderada]**
2. Mês **não fechado**: o custo/hora do **último mês fechado** da pessoa (anterior ao mês da sessão), com
   `estimado = true` (R29).
3. Pessoa sem mês fechado, ou custo/hora zero (PJ, autônomo, sem salário): **sem custo** — as horas entram em
   "+ X h sem custo" (ponto 8).

Custo da sessão = minutos × custo/hora ÷ 60, em centavos. Reajuste não reescreve mês fechado: o mês fechado lê o próprio
rateio. Cartões e células que somam algum valor estimado ganham a marca "estimado" com a dica do mês usado.

### 5.6 Dois critérios de data (R24, R31)

Cada número pertence a um dos dois critérios, e a tela mostra qual está em uso junto ao período:

- **Horas trabalhadas no período** (soma; P1, P3, P4, P5, P6, P9, P10, custo): entra o fato de hora cujo `dia` cai no
  período. Conta todas as horas, de tarefa concluída ou não.
- **Tarefas concluídas no período** (comparação; P2, P7, P8, P11, P12, P13): a unidade é o **par projeto × tarefa**
  (ou projeto × disciplina em P12). Ele entra se **todas** as linhas da tarefa naquele projeto estão `con` e o maior
  `fimReal` delas cai no período. Com "Incluir em andamento", entram também os pares com alguma linha não concluída,
  marcados "parcial" e datados pela data de hoje. O realizado do par é a soma de **todas** as horas das linhas dele,
  em qualquer data (o estouro é da tarefa inteira, não do pedaço do período). **[decisão do Claude — "concluída" =
  todas as linhas da tarefa no projeto]**

### 5.7 Métricas (fórmulas)

Antes de média ou mediana, **soma por projeto** (valor do projeto = soma das linhas daquela tarefa naquele projeto).

- **Realizado (h)**: Σ minutos ÷ 60 dos fatos de hora do grupo.
- **Orçado (h)**: Σ `trabalhoHoras` das linhas do grupo na linha de base escolhida.
- **Planejado (h)**: Σ horas atribuídas na EAP de hoje (como `horas-disciplina`).
- **Desvio de horas (%)** de um grupo = (Σ realizado − Σ orçado) ÷ Σ orçado × 100, só sobre os pares com orçado; os
  pares sem orçado são contados à parte ("n sem linha de base"). **[decisão do Claude — desvio do grupo pela soma]**
- **Atraso (dias)** do par = maior (`fimReal` − `fim` na linha de base) entre as linhas dele, em **dias corridos**
  (`diasDeVariacao`, a mesma da tela "Realizado por linha"). No grupo: média, mediana e nº de projetos.
- **Nº de projetos**: projetos distintos com pelo menos um par no grupo, dentro do filtro e do critério.
- **Média / mediana**: entre projetos, do valor do projeto. Sempre com o nº de projetos (R32).
- **h/m²** do par = realizado ÷ `areaM2`. No grupo: média e mediana das razões; projeto sem área sai da conta e é
  contado à parte.
- **% Revisão e Correção (P9)** = horas dos fatos cuja linha tem item de tipo `REV` ou `COR` ÷ horas totais da
  disciplina no mesmo filtro (inclui as sem tarefa no denominador). **[decisão do Claude — denominador]**
- **Horas sem tarefa (%)** = horas sem tarefa ÷ horas totais do projeto (ou do grupo) no filtro.
- **Duração real (P12)**: dias úteis (`calendario-trabalho`, feriados do RH) do menor `inicioReal` ao maior `fimReal`
  das linhas da disciplina no projeto.
- **Custo (R$)**: Σ custo das sessões (§5.5); "+ X h sem custo" ao lado.

### 5.8 Visões salvas (ponto 7)

- Tabela `VisaoRelatorioHoras`: `nome`, `donoId`, `compartilhada`, `parametros` (JSON validado pelo mesmo Zod dos
  parâmetros da página), `versao` (trava otimista), datas. Nome único por dono.
- **Salvar** (a visão atual com nome, pessoal por padrão), **renomear**, **atualizar com a tela de agora**,
  **compartilhar / tornar pessoal**, **excluir**: só o dono; a conta principal pode também tirar do ar uma
  compartilhada. **[decisão do Claude — quem mexe]**
- Lista "Visões" no cabeçalho: "Minhas" e "Compartilhadas" (com o nome do autor). Abrir = navegar para os parâmetros.
- Parâmetros que o leitor não pode usar (pessoa, custo) são ignorados ao abrir, com aviso discreto.
- Ações por `defineAction` (auditoria), menu da linha pelo padrão ADR-0002.

### 5.9 Parâmetros da página (a "visão")

Um schema Zod (`parametros.ts`) e só ele lê o endereço: `visao`, `de`, `ate`, `unidade` (semana | mês | trimestre |
semestre | ano), `agrupar` (tarefa | disciplina | fase | projeto | cliente | tipoEmpreendimento | sistema | tipoAtividade
| pessoa | faixaArea), filtros (fase, disciplina, projeto, tarefa, pessoa, cliente, tipo de empreendimento, faixa de
área, sistema, tipo de atividade, situação do projeto), `criterio` (horas | concluidas), `comparar` (atual | original),
`incluirAndamento`, `top` (5 | 10 | 20), `ordem` (horas | desvio | atraso | custo), tipo de gráfico por cartão.
Semana começa na segunda; períodos são dias de São Paulo (`lib/data.ts`). Período padrão: últimos 12 meses, unidade mês.

### 5.10 As três visões

**Painel** (abre primeiro). Cartões: Realizado (h) e Horas sem tarefa (%) — critério horas; Orçado (h) e Desvio (%) —
critério concluídas, com a marca do critério em cada cartão **[decisão do Claude]**; Custo (R$) para quem pode.
Gráficos: rosca "Horas por disciplina"; barras "Tarefas que mais consomem horas" (top N); barras agrupadas "Orçado ×
realizado por disciplina"; linha "Horas médias de uma tarefa" (escolher a tarefa; média, mediana e nº por ponto — P11).
Cada gráfico: trocar agrupamento, tipo (quando o dado permite: distribuição → rosca ou barras; ranking → barras;
série → linha ou barras), top 5/10/20, ordem, clicar numa barra ou fatia abre o detalhe (diálogo com os projetos e
linhas que compõem o número, cada linha com link para a EAP do projeto). Exportar imagem (PNG). **Modo apresentação:**
Painel em tela cheia sem menus (Fullscreen API + `PortalContainerProvider`, gotcha do `CLAUDE.md`).

**Tabela por dimensão.** Agrupar por, período, unidade, filtros, "Comparar com", "Incluir em andamento" e o critério.
Colunas no critério horas: Projetos, Realizado, % do total, Custo*, sem custo*. No critério concluídas: Projetos,
Orçado, Planejado, Realizado, Desvio h, Desvio %, Atraso médio/mediana (dias), Média/mediana h, h/m²*, Custo*.
Linhas fixas no fim: **Fora do dicionário (GEN)** e **Horas sem tarefa (n %)**, fora da ordenação. Elas existem como
linhas do agrupamento só quando ele é um atributo do item (tarefa, sistema, tipo de atividade). Nos demais agrupamentos
(fase, disciplina, projeto, cliente, tipo de empreendimento, faixa de área, pessoa) toda hora entra no seu grupo, e a hora
sem valor para a dimensão vai para "Sem <dimensão>" (ex.: "Sem fase"), para o total fechar com o ponto; "Horas sem
tarefa" fica como linha informativa, fora do total. **[decisão do Claude, achada no plano]** Com unidade de
tempo, a tabela ganha uma coluna por período (realizado) — ou, no critério concluídas, uma linha por período em P11.
Exportar Excel (os mesmos números da tela, com a linha de filtros no topo). *só com permissão / quando a dimensão permite.

**Ranking de estouros** (P2). "Tarefas que mais estouram": barra do desvio de horas, atraso em dias, nº de projetos,
"parcial" quando entra em andamento. Ordem padrão por atraso em dias (R22), opção por horas. Barras de quem estoura em
tom de alerta; quem fica abaixo do planejado em tom neutro. Clique abre o detalhe por projeto.

Mapa P → visão: P1 Painel/Tabela (agrupar tarefa, filtro projeto) · P2 Ranking · P3 Tabela agrupar fase · P4 idem com
filtro disciplina · P5 Tabela com filtros disciplina+fase+projeto (detalhe lista as tarefas) · P6 Tabela filtro tarefa,
detalhe por fase e projeto · P7 Tabela critério concluídas, BL-00 · P8 Tabela concluídas, agrupar tipo de
empreendimento ou faixa de área · P9 Tabela agrupar disciplina, coluna "% Rev+Cor" · P10 Tabela agrupar pessoa ·
P11 Painel linha / Tabela com unidade · P12 Tabela agrupar disciplina, critério concluídas, colunas de duração ·
P13 Tabela agrupar pessoa com filtro tarefa, critério concluídas.

### 5.11 Gráficos e exportação

Componentes SVG próprios em `components/planejamento/relatorios/graficos/` (barras horizontais, barras agrupadas,
rosca, linha), cores pelos tokens do tema (claro e escuro), rótulo textual em toda barra ou fatia (cor nunca é a única
informação). Exportar imagem: serializa o SVG com estilos resolvidos para um `canvas` e baixa PNG (2× para nitidez).
Excel: rota de download `GET /api/planejamento/relatorios/excel?…` (rota de streaming, permitida pelo `CLAUDE.md`), que
se autentica, revalida os parâmetros e roda o mesmo motor — nunca recebe números do navegador.

## 6. Regras de borda adotadas (§7 da fonte)

- Sessão sem card, card manual, linha sem classificação, reunião ligada ao projeto → "Horas sem tarefa"; a disciplina
  da sessão continua valendo nos relatórios por disciplina. [assistente]
- Linha sem classificação ≠ `GEN` (R6, R18).
- O código não é herdado do agrupamento; disciplina e fase são. [assistente]
- Linha reclassificada: as horas seguem a classificação de hoje, para todo o histórico. [assistente]
- Mudança de tipo, sistema, disciplina ou mãe de um item vale para o histórico (lido na hora). [assistente]
- Item desativado continua nos relatórios (R8); variante de mãe desativada soma na mãe, mostrada "inativa".
- Disciplina da linha diferente da do item: já avisada pelo verificador (projeto 1); o relatório agrupa disciplina pela
  sessão (§5.3). [assistente]
- Projeto sem linha de base: §5.4. Marco e linha de terceiro: sem horas, `GEN`.
- Projetos de qualquer situação entram (as horas foram trabalhadas); filtro "Situação do projeto" disponível, padrão
  todas. Os concluídos e arquivados nunca classificados caem em "Horas sem tarefa" (R18). **[decisão do Claude]**

## 7. Restrições (do `CLAUDE.md`)

- Escrita só nas visões salvas, por `defineAction`. O resto é leitura.
- Arquivos puros (motor, estatística, período, parâmetros, alcance, custo da hora) sem Prisma/`server-only`/Next.
- Datas como dia de São Paulo (`diaDeSaoPaulo`, `utcInicioDoDia`); dinheiro em centavos.
- Migração (só a tabela de visões) conferida pelo SQL antes do deploy; `migrate diff` + `migrate deploy` neste banco.
- Telas: `CabecalhoPagina`, `flex-wrap`, `minmax(0,1fr)`, 390 px; menus pelo ADR-0002; nada de `contextmenu` à mão.

## 8. Desempenho

Volume esperado: dezenas de milhares de sessões em todos os projetos. A leitura busca só o período pedido (fatos de
hora) e, no critério concluídas, as sessões das linhas dos pares que entram. Meta: até 1 s no servidor para 12 meses da
empresa inteira no banco de produção copiado; se passar, índice em `sessao_trabalho(projetoId, inicio)` antes de pensar
em cache. O construtor mede no smoke e registra.

## 9. Verificação

- Testes puros: estatística (média, mediana par/ímpar, vazio), períodos (semana na segunda, trimestre, semestre, virada
  de ano em SP), custo da hora (fechado, ponderado, estimado, sem custo), alcance, agrupamento mãe/variante, critério
  concluídas (todas as linhas `con`, maior `fimReal`, parcial), desvio só com orçado, atraso pelo maior, h/m² sem área,
  % Rev+Cor, linhas fixas `GEN` e sem tarefa, total fecha com o ponto.
- **Smoke `smoke:relatorios-horas`** com um ensaio de números conhecidos, calculados à mão **neste spec** (anexo A, a
  escrever no plano) e **nunca** pelo motor: 2 projetos, 3 pessoas, 2 meses (um fechado, um aberto), variante e mãe,
  `GEN`, linha sem código, sessão sem card, reunião, PJ sem custo, BL-00 ≠ atual. Confere P1–P13, visibilidade
  (projetista não recebe outras pessoas nem custo; escopo restrito), visão compartilhada aberta por alcance menor, e
  Excel = tela.
- Quando a equipe mandar os números dela (ponto 11), os casos entram no smoke como estão.
- Auditoria final pelo `docs/PROTOCOLO_AUDITORIA_FINAL.md` com prints em tela (Painel, Tabela, Ranking, modo
  apresentação, 390 px).

## 10. Deixado ao construtor

Nomes de arquivos e funções, divisão entre RSC e actions, layout fino dentro das regras, paleta das séries a partir dos
tokens, formato do detalhe, onde exatamente fica o diálogo das faixas de área, índices se a medição pedir.

## 11. Tamanho e fases sugeridas

Projeto grande. Fases: (1) motor puro + parâmetros + alcance + custo da hora, com testes; (2) leitura dos fatos +
Tabela por dimensão + Excel; (3) gráficos SVG + Painel + exportar imagem + modo apresentação; (4) Ranking de
estouros + detalhe; (5) visões salvas + faixas de área; (6) smoke, manual (`docs/manual/`), `CLAUDE.md`, auditoria.

## 12. Releitura como construtor

Pontos que um construtor perguntaria e já estão respondidos acima: sessão que atravessa a meia-noite (§5.3); duas
contratações no mês (§5.5); o que é "tarefa concluída" quando ela tem várias linhas (§5.6); se o realizado do
estouro é só do período (não, §5.6); disciplina pela sessão ou pela linha (sessão, §5.3); como o projetista vê totais
sem ver pessoas (§5.2); de onde vem o orçado quando há várias linhas de base (§5.4); reunião de projeto (§5.3).

## 13. Decisões do Claude para o dono conferir

As que mais mudam o uso:
1. Critério "concluída" = todas as linhas da tarefa no projeto concluídas; realizado do par = todas as horas (§5.6).
2. Cartões do Painel misturam os dois critérios, cada um com a marca do seu (§5.10).
3. Reuniões ligadas ao projeto entram em "Horas sem tarefa" com motivo próprio (§5.3).
4. Desvio do grupo pela soma, só sobre os pares com orçado (§5.7).
5. Denominador do % Rev+Cor inclui as horas sem tarefa (§5.7).
6. Custo/hora do mês fechado = média ponderada da pessoa no mês (§5.5).
7. Sessão conta no dia em que começou (§5.3).
8. Quem recebe `planejamento:relatorios` e não vê outras pessoas (§5.2) vê os totais, mas só a própria pessoa.
9. Visão salva: só o dono mexe; conta principal pode tirar do ar uma compartilhada (§5.8).
10. Faixas de área padrão e quem as edita (§3, ponto 5).
11. Projetos de qualquer situação entram (§6).
12. Atraso e duração seguem a permissão de ver datas do planejamento (§5.2).
13. GEN e "sem tarefa" como linhas do agrupamento só nas dimensões do item; nas outras, "Sem <dimensão>" (§5.10).
