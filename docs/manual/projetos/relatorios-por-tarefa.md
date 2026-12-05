---
titulo: Relatórios por tarefa (horas, custo, estouro e atraso)
descricao: Quantas horas cada tarefa do dicionário consome, quanto custa, quanto estourou o orçado e quanto atrasou — por tarefa, fase, disciplina, projeto, pessoa e outros agrupamentos.
resumo: A tela Planejamento → Relatórios lê o ponto de todos os projetos e cruza com a EAP, o dicionário de tarefas e a linha de base. Tem três visões (Painel, Tabela e Ranking de estouros), dois critérios de data (horas trabalhadas no período ou tarefas concluídas no período), exporta para Excel e imagem, e guarda visões pessoais ou compartilhadas. Quem vê o quê é decidido pelo sistema; custo só para quem já vê custo.
tags: [relatórios, relatório de horas, horas por tarefa, dicionário de tarefas, custo por tarefa, estouro, desvio, atraso, ranking, painel, tabela, linha de base, orçado, planejado, realizado, visão salva, faixa de área, apresentação, excel]
palavras-chave: [relatórios, horas por tarefa, horas por fase, horas por disciplina, horas por projeto, horas por pessoa, custo da hora, custo estimado, orçado, planejado, realizado, desvio, atraso, mediana, média, h/m², GEN, horas sem tarefa, ranking de estouros, tarefas concluídas, linha de base original, BL-00, linha de base atual, visão salva, compartilhar visão, faixas de área, modo apresentação, exportar imagem, exportar Excel]
sinonimos: [relatório de produtividade, horas por atividade, custo por atividade, indicadores do planejamento, dashboard de horas]
---

# Relatórios por tarefa (horas, custo, estouro e atraso)

## Objetivo

Responder, com os números do ponto, perguntas como: *quantas horas a modelagem da superestrutura consome em média?*,
*qual fase toma mais tempo?*, *que tarefas estouram o orçado?*, *quanto custou a disciplina de Estrutura neste
trimestre?*. Os relatórios cruzam as horas apontadas com a tarefa do [dicionário](planejamento.md) de cada linha da EAP,
com a fase, a disciplina e a linha de base do cronograma.

## Como acessar

**Planejamento → Relatórios** (`/planejamento/relatorios`). Pela aba **Resultados** de um projeto, o atalho
**Relatórios por tarefa** abre a tela já filtrada no projeto.

Quem acessa: quem tem a permissão **Ver relatórios de horas por tarefa** (Planejamento). De saída, só superusuário e
sócios ativos na data da atualização; o administrador libera para outras pessoas (e para sócio que entrar depois) em
Configurações → Usuários ou no perfil de acesso.

## O que cada pessoa vê

O sistema decide, nunca a tela:

- **Projetos**: a empresa inteira para superusuário, sócio e perfil com escopo global; para os demais, os projetos que a
  pessoa enxerga (equipe ou responsável de disciplina).
- **Pessoas**: quem coordena, sócio e superusuário veem as horas de cada pessoa; os demais veem só as próprias — as horas
  dos colegas entram nos totais como **Outras pessoas**, sem nome.
- **Custo (R$)**: só para quem já vê custo no sistema (superusuário, sócio ou permissão de custo do ponto).
- **Atraso e duração**: só para quem vê as datas do planejamento.

## As três visões

- **Painel** — cartões (realizado, % de horas sem tarefa, orçado, desvio, custo) e quatro gráficos: horas por grupo
  (rosca ou barras), quem mais consome horas, orçado × realizado e as horas médias de uma tarefa ao longo do tempo. Cada
  gráfico tem o próprio "Agrupar por" e o botão **Imagem** (PNG). Clique numa barra ou fatia para ver o que compõe o número.
- **Tabela** — uma linha por grupo, com projetos, horas, %, custo e, no critério de concluídas, orçado, planejado,
  realizado, desvio, atraso (média e mediana), horas por projeto e h/m². O interruptor **Colunas/Linhas por período**
  abre o número mês a mês (ou semana, trimestre, semestre, ano).
- **Ranking de estouros** — as tarefas concluídas que mais estouram as horas orçadas, com atraso e número de projetos.
  Estouro de horas ou de prazo aparece em vermelho e escrito; abaixo do orçado, em cinza.

**Apresentar** (no Painel) põe os gráficos em tela cheia para reunião; **Esc** sai.

## Os dois critérios de data

| Critério | O que entra no período |
| --- | --- |
| **Horas trabalhadas no período** | Cada sessão do ponto pelo dia em que foi trabalhada. Responde "quanto trabalhamos em X nesse mês". |
| **Tarefas concluídas no período** | A tarefa de um projeto entra quando **todas** as linhas dela estão concluídas e a última terminou no período; entram **todas** as horas dela, de qualquer data. Responde "quanto custa fazer X do começo ao fim". |

No Ranking o critério é sempre o de concluídas. **Incluir em andamento** traz também as tarefas ainda abertas, marcadas
como **parcial**.

## Orçado, planejado, realizado e desvio

- **Orçado** = horas da **linha de base** (o combinado na aprovação). Escolha **Comparar com**: a **original (BL-00)** ou
  a **atual** (a última linha de base aprovada). A atual pode ter horas completadas depois da aprovação pelo "Completar
  equipe".
- **Planejado** = horas atribuídas na EAP de hoje.
- **Realizado** = horas do ponto.
- **Desvio** = realizado − orçado. Tarefa sem linha de base não tem desvio e aparece contada à parte.
- **Atraso** = término real − término da linha de base, em dias corridos; num projeto com várias linhas da mesma
  tarefa, vale o maior atraso.

## GEN e horas sem tarefa

- **Fora do dicionário (GEN)** — horas em linhas da EAP marcadas como GEN (tarefa livre de propósito).
- **Horas sem tarefa** — horas que não chegam a uma tarefa do dicionário: sessão sem card, card criado à mão (sem linha
  da EAP), linha da EAP sem classificação e reuniões. O detalhe mostra cada motivo.

As duas linhas ficam sempre no fim da tabela, para o total fechar com o ponto.

## Custo da hora

O custo vem do **rateio de horas**: custo do mês da pessoa ÷ minutos do mês, no mês **fechado** em RH → Rateio. Num mês
ainda **aberto**, o sistema usa o custo do último mês fechado da própria pessoa e marca o valor como **estimado**. Quem
não tem rateio (PJ, autônomo) fica **sem custo**, e as horas aparecem em "sem custo" ao lado.

## Filtros

Período e unidade (semana a ano), fase, disciplina, projeto, tarefa, pessoa (ou **Só as minhas horas**), cliente, tipo
de empreendimento, faixa de área, sistema, tipo de atividade e situação do projeto. Uma variante do dicionário soma na
tarefa-mãe.

## Visões salvas

**Visões → Salvar a tela atual** guarda a visão, os filtros, o período e os gráficos. A visão pode ser **pessoal** ou
**compartilhada** — quem vê os relatórios passa a vê-la, cada um com o próprio alcance (se um filtro da visão não vale
para você, a tela avisa). Só quem criou renomeia, atualiza com a tela atual, compartilha ou exclui; superusuário e
sócios podem excluir uma visão compartilhada de outra pessoa.

## Faixas de área

O filtro **Faixa de área** agrupa os projetos pela área (m²). Os limites (de saída 150, 500, 2.000 e 10.000 m²) são
editados por superusuário e sócios no menu **⋯ → Faixas de área** do cabeçalho.

## Exportar

**Excel** baixa a tabela com os filtros na primeira linha (no critério de horas, sempre com uma coluna por período).
**Imagem** em cada gráfico do Painel baixa o PNG.

## Regras de negócio

- Uma sessão conta no dia de São Paulo em que começou.
- Tarefa concluída = todas as linhas daquela tarefa no projeto em **Concluído**.
- Média e mediana são por projeto; h/m² só com a área do projeto preenchida.
- Nada desta tela grava nos projetos: é só leitura (as visões salvas e as faixas são as únicas gravações).

## Funcionalidades relacionadas

- [Planejamento (EAP e cronograma)](planejamento.md) — o dicionário de tarefas e a linha de base.
- [Cronograma: equipe, horas e custo](cronograma-equipe-e-custo.md) — as horas planejadas.

## FAQ

**Por que a mesma tarefa tem números diferentes nos dois critérios?** No de horas, só entram as horas do período; no de
concluídas, entram todas as horas da tarefa, de qualquer data, mas só das tarefas terminadas no período.

**Por que aparece "Outras pessoas"?** Você vê as horas de cada colega só se coordena ou é sócio; as demais entram no
total sem nome.

**Por que o custo está "estimado"?** O mês ainda não foi fechado no rateio; quando fechar, o número vira o real.
