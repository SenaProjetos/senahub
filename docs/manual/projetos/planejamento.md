---
titulo: Planejamento (EAP e cronograma)
descricao: Monte o cronograma do projeto como no MS Project — duração, dependências e calendário geram as datas; aprove a linha de base, acompanhe e replaneje.
resumo: Cada projeto tem uma EAP (lista de tarefas em árvore) com duração, dependências e responsáveis. O sistema calcula as datas em dias úteis, mostra o caminho crítico, congela a linha de base ao aprovar, e permite acompanhar (datas reais, Data de Status, saúde) e replanejar com motivo.
tags: [planejamento, eap, cronograma, gantt, linha de base, baseline, nova linha de base, versões da linha de base, edt, código da eap, caminho crítico, dependência, marco, data de status, saúde do cronograma, replanejar, reagendar, ms project, gantt de controle, tabela do cronograma, escala, editar na célula, menu da linha, recuar, avançar, mover, arrastar, predecessoras]
palavras-chave: [planejamento, eap, wbs, edt, código da tarefa, cronograma, gantt, linha de base, baseline, nova linha de base, comparar com, BL-00, BL-01, aprovar cronograma, replanejar, reagendar, caminho crítico, folga, dependência, predecessora, latência, marco, restrição de data, alfinete, bloqueio, data de status, apurar, saúde do cronograma, atualizar tarefa, cronograma geral, TI, II, TT, IT, id da tarefa, número da linha, inserir tarefa, excluir tarefa, recolher, expandir, nível, subtarefa, agrupamento, gantt de controle, atalho, zoom, escala de tempo, duração zero, editar na tabela, anotação, anotações da tarefa, registrar no diário]
sinonimos: [cronograma de projeto, gantt, wbs, ms project, project, plano do projeto, linha de base do cronograma]
---

# Planejamento (EAP e cronograma)

## Objetivo

Montar o **cronograma de cada projeto** e deixar o sistema **calcular as datas**, do jeito do
MS Project: você diz **quanto dura** cada tarefa e **do que ela depende**; o sistema conta só
**dias úteis**, pula feriados, mostra a **folga** de cada tarefa e destaca o **caminho crítico**.

Depois de montado, o cronograma passa por um caminho definido: **aprovar** (congela a *linha de
base*), **acompanhar** (datas reais, Data de Status, saúde) e **replanejar** — sempre com o
combinado original guardado para comparar.

## Quando utilizar

- Para montar, aprovar e acompanhar o cronograma de um projeto.
- Para ver o desvio entre o combinado (linha de base) e o que está acontecendo.
- Para dar a cada atividade um responsável e horas previstas (ver
  [Cronograma: equipe, horas e custo](cronograma-equipe-e-custo.md)).

## Quando não utilizar

- Para o trabalho do dia a dia de cada pessoa, use o quadro de [Tarefas](tarefas.md). As
  atividades do cronograma aprovado **geram os cards** lá automaticamente.

## Como acessar

- Menu → **Gestão** → **Planejamento** (`/planejamento`). Exige `planejamento:ver`.
- A tela lista os **projetos aos quais você tem acesso**, em cartões com o número de tarefas, o
  período (início–fim) e o **progresso**. Projeto sem EAP mostra **Iniciar planejamento**.
- Clique num projeto para abrir o cronograma dele (`/planejamento/{projeto}`).
- Quem vê Recursos tem duas abas: **Planejamento geral** (todos os cronogramas juntos, veja abaixo) e **Projetos
  individuais** (os cartões).
- Dentro do projeto, a aba **EAP** (`/projetos/{projeto}/eap`) mostra a mesma EAP **só para consulta**:
  tabela, Gantt, filtros, Saúde e exportação, sem edição, sem menu de linha e sem aprovação. O botão
  **Editar no Planejamento** (ou **Abrir no Planejamento**, para quem não monta a EAP) leva à tela completa.
  A aba segue a mesma regra de acesso (`planejamento:ver`) e de datas descrita abaixo.

> **Ver × editar.** Quem tem só `planejamento:ver` **vê a estrutura** do planejamento — as tarefas, as
> pessoas, a duração e o avanço —, **sem nenhuma data**: não aparecem o Gantt, os prazos, a linha de base,
> o Planejamento geral, a Saúde, o Valor Agregado nem a exportação. Ver as datas exige montar (`planejamento:gerir`),
> ver o cronograma (`cronograma:ver`) ou acompanhá-lo (`cronograma:executado` ou `cronograma:aprovar`).
> Montar e editar exige `planejamento:gerir`. A tabela de permissões está no fim da página.

## O caminho de um cronograma

| Etapa | O que acontece | Onde |
| --- | --- | --- |
| **1. Rascunho** | Você monta a EAP: tarefas, durações, dependências, responsáveis. Nada vale ainda, e nenhum card é criado. | Editor da linha |
| **2. Início do projeto** | Define a data que ancora o cronograma. | **Definir início do projeto** |
| **3. Aprovar** | Congela a **linha de base BL-00**, cria os cards de quem está escalado e **trava o plano**. | **Aprovar cronograma** |
| **4. Acompanhar** | Informa %, datas reais, a Data de Status, e confere a saúde. | **Atualizar tarefa**, **Apurar** |
| **5. Revisar** | Destrava o plano para mudar estrutura, durações ou dependências. | **Revisar** (Revisar planejamento) |
| **6. Nova linha de base** | Fecha a revisão: nova versão da linha de base (BL-01, BL-02…), com motivo; a anterior fica guardada. | **Fechar com nova linha de base…** |

## Como o cronograma calcula as datas

Se você usa o MS Project, isto será familiar:

| No MS Project | No SenaHub |
| --- | --- |
| Tarefa · Tarefa de resumo · Marco | **Atividade** · **Agrupamento** · **Marco** |
| Duração | **Duração**, em **dias úteis** |
| Predecessoras (TI, II, TT, IT) e latência | **Depende de**: FS, SS, FF, SF, com **atraso** em dias úteis |
| Restrições de tarefa | **Restrição de data** (6 tipos) — marcada com o **alfinete** |
| Salvar linha de base | **Aprovar cronograma** (BL-00) e **Nova linha de base** (BL-01…) |
| Data de status | **Data de Status** (botão **Apurar**) |
| Atualizar projeto → Reprogramar trabalho não concluído para iniciar após | **Apurar** faz isso sozinho (veja abaixo) |
| Caminho crítico e folga total | **Caminho crítico** (folga 0) e **folga** |
| Atualizar tarefas | **Atualizar tarefa** (início e término reais e % concluído) |
| Tabela Controle / Variação | Visões **Controle** (colunas de execução real) e **Variação** (comparação com a linha de base) |
| Recursos, trabalho | **Recursos** da linha: pessoa ou perfil, papel e **horas previstas** |
| Custo | **Custo previsto** (só para quem vê o financeiro) |
| Valor agregado (COTA, COTR, CRTR) | [Valor Agregado](valor-agregado.md) (VP, VA, CR) |

- **Um calendário só, o da empresa:** segunda a sexta, menos os **feriados cadastrados**
  (nacionais, estaduais e municipais — ver [Configurações](../sistema/configuracoes.md)). Férias e
  jornada individual **não movem datas**: aparecem como aviso na carga da equipe.
- **A duração manda.** Início e fim de uma tarefa com predecessora saem da **duração + dependência +
  calendário**, e não de datas digitadas.
- **Salvar recalcula.** Toda mudança — duração, dependência, restrição, linha nova ou excluída,
  data real — reagenda o projeto inteiro na hora, como no MS Project. O botão **Reagendar** continua
  lá para conferir, ou depois que alguém cadastra um **feriado novo** (o calendário muda sem ninguém
  mexer no cronograma).
- **Agrupamento:** as datas de uma linha com filhas são o **menor início** e o **maior término**
  delas, e o **progresso** é a média ponderada pelas **horas previstas** (sem horas, pela
  duração). Nada disso se digita.

## A tela

De cima para baixo, cinco coisas — o resto fica guardado até você pedir:

1. **Cabeçalho** (na barra do topo): o código e o nome do projeto, **Nova tarefa** e o **⋯** com o resto das ações
   (Novas tarefas, Exportar Excel/PDF, Gerar EAP das disciplinas, Reagendar, Herdar responsáveis, Salvar como
   modelo e, separado, Apagar EAP). Quem só consulta vê no **⋯** só os exportar. O que o estado
   impede aparece desabilitado com o motivo.
2. **Faixa de status** (uma linha): a **saúde** (nota e achados — clique para abrir o painel **Saúde do
   cronograma**), a **situação** com a ação dela (**rascunho → Aprovar cronograma**; **aprovado · BL-xx → Revisar**),
   os **conflitos de recurso** (quando houver — veja "Conflito de recurso" abaixo), a **Data de Status** e o
   **Início** do projeto (o lápis abre um balão para mudar) e o **custo previsto**. Com a
   revisão aberta, uma segunda linha amarela traz **Cancelar revisão** e **Fechar com nova linha de base…**.
3. **Barra de ferramentas** (uma só): a **visão** (**Gantt**, **Controle**, **Variação** e **Indicadores**), **Comparar
   com** (no Controle e no Variação), os **filtros**, o **período**, a **escala**, **Hoje**, recolher/expandir tudo, **Desfazer** e
   **Compacta**.
4. **Barra de estrutura** (só para quem monta a EAP), numa linha própria logo abaixo: setas, copiar/colar, excluir,
   quantas linhas estão selecionadas com **Limpar** e, à direita, **Larguras padrão**. Sem seleção, os botões ficam
   desativados.
5. **Tabela e gráfico**, ocupando o resto da tela (rola por dentro).

A visão **Indicadores** junta o [Valor Agregado](valor-agregado.md) e o **Plano × real** (alocação planejada × horas
registradas no ponto, no mês corrente), que antes ficavam embaixo do cronograma.

## 1. Montar a EAP (rascunho)

### Criar as linhas

As ações abaixo, menos **Nova tarefa**, ficam no **⋯** do cabeçalho.

- **Nova tarefa** — abre o painel da linha, vazio. Para uma subtarefa, escolha a linha em **Subtarefa de**; a
  numeração em árvore (1, 1.2, 1.2.3) é recalculada sozinha.
- **Gerar EAP das disciplinas** — abre uma janela com dois **formatos**, escolhidos no topo:
  - **Pelas fases dos cards** (já vem marcado quando alguma disciplina tem fase no card): a EAP nasce
    **Fase › Disciplina**. Cada fase vira um agrupamento na raiz ("Projeto Básico", "Projeto Executivo", na ordem
    do catálogo) e, dentro dele, cada disciplina que tem a fase vira uma linha, já com a **disciplina** e a
    **fase** marcadas, os **responsáveis** do card e as **datas do card**: a duração é contada em dias úteis do
    início ao prazo da fase, e o início entra como restrição **não iniciar antes de**. Nenhum vínculo é criado:
    ligue as predecessoras depois. A janela mostra as datas de cada fase e avisa quando falta data no card
    ("BS sem datas no card") ou quando o cronograma não consegue começar no dia do card (início antes do início
    do cronograma ou num dia sem expediente). Só aparecem as fases que **ainda não têm linha** na EAP: uma fase
    acrescentada ao card depois entra no agrupamento da fase que já existe. Disciplina sem fase no card entra como
    uma linha só, até o prazo dela.
  - **Por disciplina (modelos)** — o formato de sempre. Quem tem **modelo de disciplina** (veja
    [Modelos de EAP](modelos-de-eap.md)) vem com ele escolhido e ganha o conteúdo do modelo: a linha da
    disciplina, as fases e as tarefas, com os vínculos. Sem modelo (ou escolhendo **Linha única**), a
    disciplina entra como uma tarefa só, que termina no prazo dela.

  Criar uma linha na EAP **não** cria disciplina nem fase no card: as fases vêm dos cards.
- **Salvar como modelo** — guarda a EAP **deste projeto** como um modelo para os próximos (veja
  [Modelos de EAP](modelos-de-eap.md#salvar-a-eap-de-um-projeto-como-modelo)).
- **Apagar EAP** — apaga **todas** as linhas da EAP (tarefas, marcos, vínculos e pessoas atribuídas) para
  recomeçar, por exemplo quando o modelo aplicado foi o errado. Depois, a tela vazia volta a oferecer
  **Usar modelo de EAP** e **Gerar EAP das disciplinas**. Ficam as **fases cadastradas nas disciplinas** (mexem
  em pagamento) e o início do cronograma. Pede confirmação e **não dá para desfazer**. Só vale enquanto o
  cronograma é rascunho: o botão fica desabilitado, com o motivo ao passar o mouse, quando o cronograma já
  foi aprovado, quando alguma linha tem andamento (% ou data real), quando já há card gerado da EAP ou
  quando uma parcela do contrato está ligada a um marco.
- **Herdar responsáveis** — preenche, em cada linha ainda **sem ninguém**, os responsáveis da
  disciplina dela. O que já tem gente não é tocado.

**Horas automáticas.** Quem entra numa tarefa para executá-la (projetista, modelador, estagiário, engenheiro), pela
herança ou escolhido na célula **Recursos**, já recebe as **horas previstas**, marcadas como **h (auto)**. A tarefa tem um
total de **dias úteis × 8 h**, e esse total se divide entre as pessoas pela **jornada** e pela **dedicação** de cada uma:

| Tarefa de 5 dias (40 h) | Fica assim |
|---|---|
| Duas pessoas de 8 h, as duas a 100% | 20 h cada |
| Uma delas a 50% na disciplina | 13,33 h e 26,67 h |
| Uma de 8 h e um estagiário de 6 h, os dois a 100% | 22,85 h e 17,15 h |
| Uma pessoa sozinha | 40 h (se passar da jornada dela, aparece o conflito) |

- Mudou a duração, entrou ou saiu alguém, mudou a dedicação: as horas automáticas se refazem sozinhas.
- **Digitar** as horas de uma pessoa fixa aquele valor; ele sai do total e o resto se divide entre os automáticos.
  Digitar **0** volta ao automático (também numa atribuição antiga que está em 0 h).
- No painel da linha, o campo de horas já aparece ao lado do **Adicionar**: vazio entra no automático, um número entra
  fixo.
- **Perfil sem pessoa** que executa ("(perfil) Projetista") também recebe as horas automáticas, como se fosse uma pessoa de
  8 h a 100%. Quando você escala alguém **no mesmo papel**, a pessoa **ocupa a vaga do perfil** (não fica um perfil e uma
  pessoa dividindo as horas) e a conta se refaz com a jornada e a dedicação dela. O mesmo vale ao arrastar alguém para
  uma tarefa na tela por pessoa de Recursos.
- Quem acompanha, revisa ou aprova (coordenador, revisor, aprovador) entra com zero, como antes.
- Atribuições anteriores a esta mudança ficam como estavam: sem hora, até alguém digitar (ou digitar 0 para ligar a
  conta automática).
- Tarefa concluída não muda mais.
- Na faixa do cronograma, **"N atividades sem hora"** separa as que estão **sem ninguém escalado** (falta escalar; dá
  para preencher com o responsável da disciplina dali mesmo) das que **têm gente mas zero hora** (falta digitar), cada
  uma com **Ver na tabela**. O aviso de aprovar usa a mesma separação.

**Dedicação na disciplina.** No painel do **agrupamento da disciplina** (duplo clique na linha da disciplina), a seção
**Dedicação na disciplina** lista os responsáveis com o percentual de cada um **nesta disciplina deste projeto** ("a
Mireli está a 50% na Elétrica do X"). Vazio = o padrão do cadastro de [Recursos](recursos.md), que não muda por aqui. A
dedicação só pesa a divisão das horas automáticas.

### O painel da linha

**Duplo clique** numa linha (ou **Enter** com ela selecionada, ou **Abrir** no menu) abre o **painel da linha** à
direita — a tabela continua à vista. Quem tem só `planejamento:ver` não abre o painel.

- **Andar entre as linhas sem fechar:** as setas **↑ ↓** do topo do painel (ou **Alt+↑ / Alt+↓**) vão para a linha de
  cima ou de baixo, na ordem da tabela (com filtro, só pelas que aparecem).
- **Um jeito só de gravar:** o rodapé conta as **alterações não salvas**; **Salvar** (ou **Ctrl+Enter**) grava tudo
  de uma vez — nome, tipo, disciplina, fase, duração, datas, restrição, % e predecessoras — com **um** reagendamento
  e **um** passo do **Desfazer**. É tudo ou nada: se o sistema recusar uma parte (um término antes do início, por
  exemplo), nada é gravado. **Descartar** volta ao que está gravado. Trocar de linha com alteração pendente
  pergunta antes. **Pessoas e horas** e o **bloqueio** gravam na hora, como antes.
- **Nome** (no topo) e **Tipo**: **Atividade** ou **Marco** (data pontual, sem duração — como o marco do MS
  Project). O tipo só aparece em atividade: linha de disciplina, pacote ou agrupamento mantém o que tem.
- **Prazo:** **Duração (dias úteis)**, **Início** e **Término**, com as mesmas regras da tabela — mudar o término
  muda a duração; digitar o início prende a tarefa nele (o alfinete, "não iniciar antes de"). Aceita meio dia
  (`0,5`); meio dia ainda ocupa um dia no calendário. Logo abaixo, a **data fixada** em uma linha ("Sem data
  fixada" ou "Não iniciar antes de 30/10/2026"), com **Tirar** e **Outra restrição…** para escolher um dos seis
  tipos.
- **Agrupamento** (linha com subtarefas): não tem duração própria — início, término e duração vêm das
  atividades dentro dele, e ele não vira marco.
- **Disciplina** (opcional). Uma linha **nova** nasce com a disciplina do **agrupamento** em que entra
  (**Inserir acima** e **Subtarefa de**), nunca com a da linha ao lado; dentro de um agrupamento sem
  disciplina (como "Gestão"), ela nasce sem disciplina. Você pode trocar à mão. Mover ou recuar uma linha
  **não** muda a disciplina dela (mexeria em responsável, card e pagamento) — se ela ficar numa disciplina
  diferente da do agrupamento, o verificador avisa (veja abaixo).
  - **Trocar a disciplina de um agrupamento leva o que está dentro.** Ao escolher outra disciplina para uma linha
    que tem subtarefas, todas as linhas de dentro (filhas, netas, subagrupamentos e até as que estavam sem
    disciplina) passam para a mesma disciplina, de uma vez. Antes de gravar, o sistema pergunta, com o número de
    linhas (por exemplo, "12 linhas de dentro vão para Hidro. Continuar?"); **Cancelar** não muda nada. Se nenhuma
    linha de dentro muda, não pergunta.
  - **O que fica:** responsáveis, ponto, horas apontadas e cards já lançados continuam como estavam. A linha que
    ficar sem ninguém recebe o responsável da disciplina nova. A fase de cada linha fica quando a disciplina nova a
    tem cadastrada; senão entra a do agrupamento (se tiver) ou a linha fica sem fase.
  - **Desfazer:** **Ctrl+Z** desfaz o agrupamento e as linhas de dentro num passo só.
  - **Tirar a disciplina** do agrupamento **não** leva as de dentro: elas ficam como estão.
  - **Limites:** com o cronograma aprovado a troca continua bloqueada (use **Revisar planejamento**). A troca leva
    no máximo **500 linhas de dentro** por vez. Se a EAP mudar enquanto você confirma, o sistema não grava e pede
    para conferir e tentar de novo.
- **Fase** (opcional): aparece quando a disciplina escolhida tem
  [etapas](etapas-e-pagamento-por-fase.md). É o que liga um **marco** à fase que ele entrega.
- **Andamento:** o **%** que o coordenador **informa** — botões **0, 25, 50, 75 e 100%** ou **outro** valor. O sistema só **sugere**: o
  checklist do card e a situação da disciplina aparecem como "Sugestão: X% — **usar**", e
  nada é gravado até você clicar em **Salvar**. Horas apontadas **não** viram sugestão (gastar
  hora não é avançar). Em linha de agrupamento o campo fica travado (é calculado).
- **Subtarefa de** (só ao criar).
- **Depende de:** só os **vínculos desta linha** — código, nome, tipo (Término → Início, Início → Início…) e a
  defasagem em dias úteis, com **×** para tirar. Para acrescentar, **Escolher predecessoras na árvore** abre a
  árvore da EAP. Embaixo, as **sucessoras** da linha.
- **Pessoas e horas** — pessoas, papéis e horas (ver
  [Cronograma: equipe, horas e custo](cronograma-equipe-e-custo.md)).
- **Bloqueio** — "Registrar bloqueio…" abre o motivo e a previsão; veja abaixo.
- **Pausas** — para a atividade que para no meio e só continua depois (a "divisão de tarefa" do MS Project): **Depois de
  [N] dias · continua em [data]**. Adicione ou remova no painel e clique em **Salvar** (um passo do Ctrl+Z). Veja
  [Dividir uma atividade com pausa](#dividir-uma-atividade-com-pausa). Agrupamento e marco não têm essa seção.
- **Anotações** — texto livre da linha (a aba "Anotações" do MS Project), com botão próprio **Salvar anotação**. Veja
  [Anotações da atividade](#anotações-da-atividade).

### Desfazer (Ctrl+Z)

Errou ao excluir, mover ou recuar? Use **Desfazer** (a seta curva na barra de ferramentas) ou **Ctrl+Z** (⌘Z no Mac).
Passe o mouse no botão para ver o que será desfeito ("Desfazer: Excluir \"Modelagem\"").

- **O que volta:** a última mudança **do plano feita por você** neste projeto — excluir, criar, inserir, mover,
  recuar/avançar, renomear, duração e marco, disciplina e fase, predecessoras, restrição de data, início do projeto,
  pessoas e horas. Excluir um agrupamento e desfazer devolve **tudo que ele levou junto**: as subtarefas, as
  predecessoras, as pessoas atribuídas e a ligação de parcela de contrato com o marco, com os **mesmos códigos
  corporativos** (`ATV-…`).
- **Quantos passos:** os **20 últimos** por pessoa e por projeto; cada Ctrl+Z desfaz um passo.
- **O que não volta:** % concluído, datas reais, bloqueio, Data de Status, aprovar/replanejar, aplicar modelo, gerar
  EAP das disciplinas e **Apagar EAP** (estes continuam sem desfazer, e usá-los **zera a sua lista de passos**). Se
  você mudou o % depois de uma ação, desfazer a ação não mexe no %. Ao desfazer uma exclusão, a linha volta com o
  % que tinha e com o **histórico de %** (o que alimenta o Valor Agregado de datas passadas); só o histórico de
  **mudança de código** da EAP não é recuperado.
- **Se outra pessoa editou o plano depois da sua ação**, o sistema **não desfaz** (não sobrescreve o trabalho dela)
  e descarta a sua lista de passos.
- **Cronograma aprovado:** o desfazer só vale com o plano editável (rascunho ou **Revisar planejamento**). Ao
  **aprovar** o cronograma, ou ao fechar a revisão com a nova linha de base, a lista de passos é apagada.
- **Dentro de um campo de texto** (nome da linha em edição, janela aberta), o Ctrl+Z continua sendo o do campo.
  Aperte **Esc** ou clique fora para usar o do plano — ou use o botão **Desfazer**.

### Várias linhas de uma vez

- **Selecionar:** clique numa linha; **Ctrl (⌘) + clique** soma ou tira uma linha; **Shift + clique** pega o intervalo
  desde a última clicada. Só pelo teclado: **↑/↓** movem o foco entre as linhas, **Shift+↑/↓** estendem a seleção e
  **Ctrl+Espaço** soma ou tira a linha. **Esc** (com o foco numa linha) ou **Limpar** desfaz a seleção. Só entram na
  seleção as linhas que você está vendo: recolher um agrupamento ou filtrar tira da seleção o que ficou escondido.
- **Barra de estrutura** (acima da tabela): as setas **Avançar** (←), **Recuar** (→), **Mover para cima** (↑) e
  **Mover para baixo** (↓) agem sobre **todas** as linhas selecionadas, mais **Copiar**, **Colar abaixo** e **Excluir**. O
  menu do botão direito sobre uma linha da seleção faz o mesmo, e os atalhos Alt+Shift+setas e Delete também valem para
  a seleção.
- **Recuar várias** põe as linhas selecionadas como irmãs, **sob a linha que estava acima delas** (não uma dentro da
  outra). Selecionar um agrupamento e as subtarefas dele move só o agrupamento — as subtarefas vão junto.
- **Tudo ou nada:** se uma das linhas não pode (a primeira do nível não recua; a do topo não sobe), **nada** muda, e o
  aviso diz qual linha barrou. Cada ação em lote é **um** passo de desfazer: um Ctrl+Z devolve tudo.
- **Excluir várias** pede uma confirmação só, com a contagem (e quantas subtarefas saem junto).
- **Novas tarefas:** o botão ao lado de **Nova tarefa** abre uma janela para **colar uma lista** (uma tarefa por linha;
  depois de um TAB, a duração em dias úteis — **0** ou **marco** cria um marco). As tarefas entram **logo abaixo da
  primeira linha selecionada, no mesmo nível** (sem seleção, no fim da lista) e nascem na disciplina do agrupamento onde
  entram. Até 200 por vez.
- **Copiar e colar um bloco:** **Copiar** guarda as linhas selecionadas **e tudo o que está dentro delas**; **Colar abaixo**
  (Ctrl+V com o foco numa linha) cria as cópias abaixo da linha escolhida. Vão junto a estrutura, as durações, os marcos
  e as **predecessoras entre as linhas do bloco**; **não** vão pessoas, horas, % concluído, datas reais, restrições de
  data nem vínculos com linhas de fora do bloco. Colando **sob um agrupamento com disciplina**, as cópias tomam a disciplina dele; colando no topo ou sob um agrupamento sem
  disciplina, cada linha **mantém a sua**. A cópia entra **abaixo** da linha escolhida, no mesmo nível (para pôr dentro de um
  agrupamento, cole abaixo e recue). O desfazer apaga a cópia inteira.
- **Escolher predecessoras numa árvore:** o ícone de árvore ao lado da célula **Predecessoras** abre a lista de todas
  as tarefas, com busca por código ou nome. As que não podem ser escolhidas (a própria, a tarefa-mãe, uma subtarefa e
  as que fechariam um ciclo) aparecem apagadas, com o motivo ao passar o mouse. Quem já era predecessora mantém o
  tipo e o atraso; quem entra é término→início sem atraso (ajuste no texto da célula, como `1.2TI+2d`).
- Nada disso vale com o cronograma aprovado (o plano está travado): os botões ficam desabilitados com o motivo.
  **Copiar** funciona mesmo assim, porque não grava nada.

### Dependências

Em **Depende de**, marque as tarefas que precisam acontecer antes. Para cada uma escolha o tipo e
o **atraso**:

| Tipo | Significa |
| --- | --- |
| **FS** — término → início | A tarefa só começa quando a outra termina (o padrão) |
| **SS** — início → início | As duas começam juntas |
| **FF** — término → término | As duas terminam juntas |
| **SF** — início → término | A tarefa só termina quando a outra começa |

O **atraso (latência)** é em dias úteis; **negativo = antecipação** (a tarefa começa antes de a
outra terminar). O sistema recusa **dependência circular** — se uma escapar, ela é ignorada no
cálculo e acusada como erro.

### Datas direto na tabela

Na tabela, as colunas **Início** e **Término** aceitam a data de três jeitos, na mesma célula:

- **Digitar:** as barras entram sozinhas e só vale número — `05112026` vira `05/11/2026`.
- **Colar:** vale `5/11`, `5/11/26`, `05/11/2026` ou `2026-11-05`.
- **Escolher no calendário:** o ícone de calendário ao lado do campo abre o seletor de data do navegador, já na data
  atual da linha; clicar no dia grava, como o **Enter**. O calendário **não marca feriados** nem dias não úteis.

Os três jeitos fazem o mesmo. As colunas **Início** e **Término** **não** fazem a mesma coisa entre si:

- **Término digitado = duração.** O sistema conta os **dias úteis** do início da tarefa até a data (feriados não contam,
  fim de semana também não) e grava essa duração. **Não** fixa nenhuma data: se a tarefa atrasar, o término anda junto.
  Término antes do início é recusado, com a data do início na mensagem. Para uma data única, use um **marco** (digite **0**
  na Duração).
- **Início digitado = alfinete.** A data vira a restrição **"não iniciar antes de"** (ela substitui outra restrição que a
  tarefa tivesse) e a duração se mantém. Se o cronograma não consegue começar na data — por causa das predecessoras ou
  porque cai num dia não útil —, o aviso diz a data real, e o pedido fica gravado como alfinete.
- Agrupamento não edita início nem término (vêm das tarefas de dentro); marco edita só o início; com o cronograma
  aprovado fora de revisão, nada disso se edita. Cada edição é um passo do **Desfazer**.

**Mudar o início do projeto:** se alguma tarefa tem data fixada (alfinete), o sistema pergunta antes: **Mover junto**
desloca todas as datas fixadas pelos mesmos dias úteis que o início andou; **Manter as datas** deixa onde estão (elas
ficam travadas e podem não acompanhar o novo início); **Cancelar** não grava nada. Sem tarefa fixada, grava direto.
O desfazer volta o início e as datas.

### Restrição de data e o alfinete

Fixa a data de uma linha, com a marca do **alfinete** em toda tela. São seis: **iniciar em**,
**iniciar não antes de**, **iniciar não depois de**, **terminar em**, **terminar não antes de**,
**terminar não depois de**. Sem restrição, o motor calcula livremente pelas dependências.

Se a restrição **contradiz** uma dependência, a linha ganha o aviso de **conflito de restrição**.
Restrição demais tira do cronograma a capacidade de recalcular sozinho: o verificador avisa quando
mais de 20% das linhas estão fixadas.

### Dividir uma atividade com pausa

Use quando a atividade avançou até certo ponto, parou (esperando o cliente, outra disciplina…) e só volta numa data
combinada. Em vez de esticar a duração, você registra uma **pausa**: "depois de **N dias** de trabalho a atividade para e
continua em **tal data**".

- **Onde:** na EAP, seção **Pausas** do painel da linha; ou em [Recursos → Por pessoa](recursos.md), clicando na barra. No
  Gantt da EAP a barra aparece **em pedaços**, com um vão tracejado entre eles.
- **O trabalho não muda.** Duração, horas e custo continuam os mesmos: só o calendário da barra ganha um buraco, e o
  **término se move** para depois. Nos dias de pausa a pessoa conta **zero hora** na carga e nos conflitos, e a atividade
  **não é sugerida no ponto**.
- **É acompanhamento, não plano:** vale **também no cronograma aprovado**, sem abrir revisão e sem mexer na linha de base
  (o desvio mostra o atraso). Quem não coordena o projeto e pausa faz a **coordenação** receber um aviso, e a pausa que cria
  conflito novo na agenda de outra pessoa avisa a coordenação do outro projeto.
- **Pausa já passou:** se o % feito já passou do ponto da pausa, ela fica guardada como **"Pausa já passou"** e só se remove.
- **Pausa absorvida:** se o trabalho antes da pausa já chega ou passa da data de retomada, a pausa não abre buraco e o
  Gantt avisa **"Pausa absorvida"**.
- **Término digitado dentro de uma pausa** é recusado: escolha um dia de trabalho ou mude a pausa.
- **Seguintes com data fixada** só andam junto (pergunta **"Mover também as seguintes?"**) no rascunho ou com a revisão
  aberta; no aprovado fechado elas ficam e a tela avisa quais.
- **Duplicar o projeto** e **salvar como modelo** **não copiam** as pausas (são datas de um projeto só).
- Máximo de **10 pausas** por atividade.

### Tarefa do dicionário

Cada atividade e cada marco tem uma **tarefa do dicionário**: um código permanente (ex.: `EST·MOD·SUP` — Modelagem
superestrutura) que diz que esta linha é *a mesma tarefa* em qualquer projeto. É ele que vai permitir os relatórios de
horas por tarefa, fase e disciplina.

- **Linha nova nasce `GEN`** ("Fora do dicionário"). No painel da linha, o campo **Tarefa do dicionário** abre a lista
  da disciplina da linha (mais as tarefas gerais), com busca; **Todas as disciplinas** tira o filtro. Grava na hora.
- **Escolher uma tarefa troca o nome da linha** pelo nome padrão dela, e o nome fica travado. Para mudar o nome, troque a
  tarefa ou volte para `GEN` (que mantém o nome livre). O nome padrão é sempre em **MAIÚSCULAS** (a tela converte ao
  salvar), então a linha classificada fica em maiúsculas; a linha `GEN` fica como foi digitada.
- No **rascunho**, se a linha não tem disciplina, ela recebe a disciplina da tarefa (quando o projeto tem essa disciplina) e o
  responsável dela. Disciplina já preenchida nunca muda; se for diferente da tarefa, o **verificador** avisa.
- Vale também com o **cronograma aprovado**, sem abrir revisão: é classificação, não plano (ali a disciplina não é
  preenchida — defina pelo painel). **Não entra no Ctrl+Z**: depois de escolher a tarefa, o Ctrl+Z de passos anteriores da
  mesma linha pode ser recusado ("o plano mudou"), porque o nome da linha mudou.
- Para várias linhas: selecione e use **Definir tarefa do dicionário** (menu da linha ou barra da seleção).
- **Não achei**: no fim da lista, **Não achei: solicitar item novo** manda o pedido às contas principais. Quando
  atendido, a tarefa nova entra na linha se ela ainda estiver em `GEN`.
- Os **modelos de EAP** guardam o código: a EAP criada de um modelo já nasce classificada. Código desconhecido ou
  desativado entra como `GEN`, e a prévia do modelo avisa quais.

O cadastro fica em **Configurações → Dicionário de tarefas** (só superusuário e sócios alteram; a equipe consulta).

### Anotações da atividade

Cada linha da EAP (atividade, agrupamento ou marco) tem uma **anotação**: um texto livre, como a aba "Anotações" das
Informações da tarefa no MS Project. Serve para a lista de pendências daquela atividade naquela fase e para explicar uma
data. Exemplo: "a previsão real que está aqui é estimativa, informada pelo cliente".

- **Onde:** seção **Anotações** do painel da linha (dois cliques na linha). Escreva e clique em **Salvar anotação**
  (ou Ctrl+Enter dentro do texto). Até 5.000 caracteres; apagar o texto todo tira a anotação.
- **Não mexe no plano:** vale também com o cronograma **aprovado**, sem abrir revisão. Não reagenda, não entra na linha
  de base nem no Ctrl+Z.
- **Na tabela:** a linha com anotação mostra um ícone de nota ao lado do nome. Passe o mouse para ler o começo do texto;
  clique para abrir o painel direto na seção. Quem só consulta a EAP vê o ícone e o texto, sem editar.
- **Duas pessoas ao mesmo tempo:** se outra pessoa salvou a anotação depois que você abriu a linha, o sistema recusa
  ("Outra pessoa mudou esta anotação. Recarregue para ver a versão atual.") e nada se perde.
- **Registrar no diário:** leva o texto para o **diário da coordenação** do projeto, com a data (hoje, ou um dia
  anterior) e o nome da atividade. O texto vem preenchido com a anotação e pode ser ajustado antes. A anotação continua
  na linha, e a entrada do diário fica independente dela. Só escreve quem escreve no diário da coordenação (o
  coordenador do projeto ou quem coordena as disciplinas); para os demais o botão aparece desabilitado com o motivo.
  Embaixo, **No diário** lista o que já foi registrado a partir daquela linha.
- **Excel:** a exportação da EAP traz a coluna **Anotações**.
- **Duplicar o projeto** e **salvar como modelo** **não copiam** as anotações.

### Bloqueio

**Bloquear** exige o **motivo** (e aceita uma **previsão de solução**). O bloqueio **não para o
relógio**: o atraso continua contando; ele só registra o **motivo** ("aguardando definição da
arquitetura"), para separar "atrasado por nós" de "atrasado esperando o cliente". **Desbloquear** devolve a linha
à situação que as datas reais indicam. Linha **concluída** não se bloqueia.

## 2. Aprovar o cronograma (linha de base)

1. **Definir início do projeto** — a data âncora (como a *Data de Início do Projeto* do MS Project):
   linha sem predecessora e sem restrição começa aqui. Quem aprova (`cronograma:aprovar`) vê o campo
   enquanto o início não foi definido.
2. **Corrija os erros do verificador.** **Aprovar** fica desabilitado enquanto houver **erro**
   (veja "Saúde e verificador" abaixo) — aprovar transforma estas datas no combinado com o cliente.
3. **Aprovar cronograma.** Se o projeto tem **alocações digitadas**, atividades **sem nenhuma hora
   estimada** ou **conflitos de recurso**, o sistema **avisa antes** e pede confirmação (veja o que muda em
   [Recursos](recursos.md)). Quando a aprovação muda datas nos **cards das disciplinas**, a janela mostra antes o
   que muda em cada card e os avisos (veja "Cards das disciplinas" em
   [Ligações com o resto do sistema](#4-ligações-com-o-resto-do-sistema)).

**Conflito de recurso.** A faixa mostra **"N conflitos de recurso"** quando uma pessoa com horas neste projeto passa
da **jornada do dia** somando os outros projetos — de hoje até o fim do projeto. A conta é **por dia**: o choque de um
dia só aparece mesmo com o resto da semana folgado. Dias seguidos da mesma pessoa com os mesmos projetos viram um
trecho ("Mireli · 26/11 a 27/11 (2 dias): até 14h em 8h de jornada").

- **Em rascunho**, este projeto já entra na conta como se estivesse aprovado, e enxerga os aprovados **e os outros
  rascunhos** (marcados "(rascunho)").
- **Aprovado** não ganha conflito por causa de rascunho de outro projeto.
- Cada trecho diz de onde vem a carga (aqui e em cada outro projeto; o nome dos outros projetos e o motivo de um dia
  menor, como férias ou feriado, só aparecem para quem vê [Recursos](recursos.md)). **Ver na tabela** filtra as tarefas
  deste projeto naquele trecho.
- Na coluna **Recursos** da tabela (aparece com **Compacta** desligado), o **nome** de quem está em conflito fica em
  vermelho; passe o mouse para ver os dias. A linha não muda de cor: o vermelho da linha continua sendo atraso.
- É só aviso: não bloqueia a aprovação e não muda data. Usa as **horas previstas**: pessoa sem horas na tarefa não
  entra.

**Aviso ao registrar uma data real ou a Data de Status.** Quando o andamento que você acabou de registrar empurra
alguém para cima de outro cronograma, abre o aviso **"Data real registrada: conflito de recurso"** (ou "Data de Status
registrada"), com um bloco por pessoa e projeto: os dias, a tarefa daqui e a do outro projeto.

- Só sai para conflito **novo**, que não existia antes de você salvar. O que já existia continua no alerta da faixa, sem
  aviso de novo.
- Lista também os cronogramas em **rascunho** afetados, marcados "(rascunho)". Ninguém mais é avisado por eles.
- Quando o outro cronograma está **aprovado**, a **coordenação dele** recebe uma notificação (sem coordenador cadastrado,
  os gestores) e o bloco diz "A coordenação do … também foi avisada". Quem registrou e a pessoa em conflito não recebem
  nada a mais. A coordenação decide se abre **Revisar planejamento**: nenhuma data do outro projeto muda.
- **Ver na tela por pessoa** abre a faixa da pessoa em [Recursos](recursos.md), na semana do conflito.
- O **% concluído** e a revisão do planejamento não disparam o aviso. Tarefa concluída sai da carga: o conflito aparece
  pelo que ainda falta fazer (a tarefa seguinte que andou, o trabalho que foi para depois da Data de Status).

Ao aprovar, o sistema:

- **congela a linha de base BL-00** — uma foto de cada linha: datas, duração, horas, custo previsto
  e avanço planejado. As datas, a duração e o avanço planejado **nunca são sobrescritos** (horas e custo, veja
  "Completar a equipe" abaixo);
- **cria os cards** no quadro de [Tarefas](tarefas.md) de quem está escalado nas atividades da
  equipe;
- passa a **calcular a alocação** do projeto pelas horas das linhas, em vez da alocação digitada;
- passa a prever os recebimentos de
  [contratos cobrados por entrega](../financeiro/contrato-por-entrega.md).

Cronograma **aprovado** mostra o selo **aprovado em … · BL-xx** (a versão mais recente da linha de
base). Em **rascunho** ainda não existe card nem previsão de recebimento: o cronograma não vale.

### Completar a equipe depois de aprovar

Dá para aprovar sem ter a equipe toda: atividade sem responsável é só um alerta. Quem já está escalado passa a contar
na carga da equipe e ganha o card, e as pessoas podem ser incluídas depois, com o plano travado. Quem entra depois
também ganha o card e entra na carga na hora. **As datas não mudam**: as horas saem da duração, nunca o contrário.

O que fica para trás é o **orçamento**: a linha de base congelou as horas e o custo de quem estava escalado no dia da
aprovação, e é deles que saem o **orçado** de "Horas por disciplina" e o custo planejado do
[Valor Agregado](valor-agregado.md). Sem ajuste, quem entrou depois apareceria como estouro.

**Completar equipe** (na faixa, ao lado de **Revisar**; quem aprova o cronograma) atualiza **só as horas e o custo**
da linha de base em vigor com a equipe de hoje:

- **Só nas atividades que ainda não começaram** (sem início real, 0% e não iniciada, aguardando ou bloqueada). A que
  já está em andamento fica com o orçamento da aprovação — a janela conta quantas ficaram assim.
- O que conta é a **mudança de horas** (alguém entrou, saiu ou mudou de horas). Aí o custo vem junto, na taxa de hoje.
  Só reajustar o custo/hora de alguém não reabre o orçamento. Atividade que hoje ficou sem nenhuma hora não apaga o
  número da linha de base.
- **Início, término, duração e avanço planejado não mudam**, e não nasce versão nova (BL-01): o combinado de datas
  continua o mesmo. Os totais dos agrupamentos são refeitos pela soma das atividades.
- A janela mostra antes → depois de cada atividade (o R$ só para quem vê o financeiro) e pede o **motivo**. Fica
  registrado no histórico (Auditoria): quem, quando, o motivo e o antes/depois de cada linha.
- Com **Revisar planejamento** aberto não se usa: a nova linha de base já congela a equipe de hoje.
- "Horas por disciplina" lê o orçado da **primeira** linha de base (BL-00). Depois de um replanejamento, completar a
  equipe atualiza a versão em vigor (o Valor Agregado), não a BL-00.

## 3. Acompanhar

### Ler a tela

- **Resumo da linha de base:** quantas tarefas estão **no prazo**, **adiantadas** ou **atrasadas**
  em relação à linha de base, e o atraso médio.
A tela segue o layout do MS Project: a **tabela** à esquerda e o **gráfico** à direita, nas mesmas
linhas, numa área de rolagem só (a tabela fica presa à esquerda e o cabeçalho em cima).

- **Visões**, como no Project: **Gantt** (o Gráfico de Gantt — planejamento: EDT, Nome da tarefa, Duração,
  Início, Término, Predecessoras e Nomes dos recursos) e **Controle** (o Gantt de Controle — acompanhamento: % concluído,
  datas, linha de base e **Desvio**, com a barra da linha de base — **cinza**, da mesma espessura da barra de
  execução, uma sobre a outra; linha sem linha de base mostra só a execução. O modo **Gantt** não muda). Com mais de uma versão da linha de base, **Comparar com** escolhe qual delas o
  controle desenha e usa no Desvio (veja **Nova linha de base**, abaixo). As linhas de **agrupamento** têm um
  fundo um pouco mais escuro que as tarefas, para a estrutura saltar aos olhos. O **Controle** também mostra o
  que **já aconteceu** e o **Variação** só a comparação com a linha de base — veja **Execução real e Variação**,
  abaixo.
- **Filtros:** **Todas**, **A validar**, **Atrasadas**, **Críticas**, **Bloqueadas**, com a quantidade em cada um.
  **Período:** **tudo** ou os **próximos 7, 15 ou 30 dias** (só o que começa ou termina no período).
  **Ver na tabela**, no painel de saúde, filtra as linhas de um achado (o filtro aparece como "Achado: …" e sai no ×). Com filtro ativo a tela mostra só
  as linhas que casaram, sem esconder nível; o editor continua vendo a EAP inteira.
- **Escala:** **Dias**, **Semanas** ou **Meses**, com o cabeçalho em dois níveis (semana sobre dia, mês
  sobre semana, ano sobre mês). Os **fins de semana e feriados** vêm sombreados — o mesmo calendário que
  agenda as tarefas. **Hoje** rola o gráfico até a data de hoje. A escala é o seletor ao lado de **Hoje**.
- **Níveis:** o triângulo antes do nome **recolhe** ou **expande** um agrupamento; os dois botões de setas da
  barra **recolhem** e **expandem** todos. O **EDT** é o **código da linha na EAP** — 1, 1.1, 1.1.1… (a EDT do Project). Ele se
  **refaz sozinho** quando você move, insere ou exclui linhas (mover a fase 33 para o lugar da 43 renumera tudo
  o que está dentro dela), não muda ao recolher ou filtrar, e é o que a coluna **Predecessoras** cita.
- **Predecessoras:** escritas como no Project, com o **código da tarefa**: `1.2` (término→início), `1.2TI+2d`
  (com espera de 2 dias úteis), `1.5II`, `2.1TT-1d`. **TI/II/TT/IT** = término→início, início→início, término→término,
  início→término. As setas do gráfico seguem o tipo de cada vínculo.
- **Barras:** a barra colorida é a **previsão**, preenchida até o **progresso**; a barra preta com pontas
  é o **agrupamento**; o **marco** é um losango; o **caminho crítico** fica em vermelho; **cadeado** =
  bloqueada; **alfinete** = data fixada; a linha vertical vermelha marca **hoje**. Ao lado da barra
  aparecem os recursos (ou o % no Gantt de Controle).
- **Editar direto na tabela** (só quem monta o cronograma): clique no **Nome**, na **Duração**, no **%
  concluído** (Gantt de Controle) ou nas **Predecessoras** e digite na própria célula, como no Project.
  **Enter** grava e desce; **Tab** grava e vai para a próxima célula; **Esc** desiste; clicar fora grava.
  **Duplo clique** na linha (ou **Enter** com a linha selecionada) abre o painel da linha; **F2** edita o
  nome. Agrupamento só edita o nome — o resto deriva das tarefas dentro dele.
  - **Duração:** `5` ou `5d` (dias úteis; aceita `1,5`). **`0`** ou **`marco`** transforma a tarefa em marco.
  - **Predecessoras:** `1.2`, `1.2TI+2d`, `1.5II`, `2.1TT-1d`, vários separados por `;`. O número é o **EDT** da
    linha. **A dependência segue a tarefa, não o código:** ao mover uma linha, o texto das que dependem dela passa
    a citar o código novo, mas continuam dependendo da mesma tarefa. Aceita as siglas do Project em português (**TI, II, TT, IT**) e em inglês (**FS, SS, FF, SF**).
    O atraso é em dias úteis. O sistema recusa vínculo que criaria ciclo, mesmo que o texto esteja certo.
  - Cada gravação recalcula o cronograma; várias em sequência entram na fila e são gravadas uma de cada vez.
- **Menu da linha** (botão direito, ou o botão **⋯** da coluna Ações): **Informações da tarefa** (a janela
  completa), **Inserir tarefa acima**, **Recuar**, **Avançar**, **Mover para cima**, **Mover para baixo**,
  **Atualizar tarefa (datas reais e %)**, **Gerar tarefa no kanban** e **Excluir tarefa**. Os mesmos comandos têm
  atalho, com a linha selecionada: **Insert** (inserir acima), **Delete** (excluir), **Alt+Shift+→** (recuar),
  **Alt+Shift+←** (avançar), **Alt+Shift+↑** e **Alt+Shift+↓** (mover).
  - **Inserir acima** cria uma tarefa de 1 dia, no mesmo nível, na disciplina da linha; o nome já abre para
    você digitar.
  - **Recuar** faz a tarefa virar a **última subtarefa** da que está logo acima dela, no mesmo nível (a de
    cima vira um agrupamento; se ela tinha pessoas atribuídas, o sistema avisa que as horas delas deixam
    de contar). Não recua a primeira tarefa do nível nem sob um marco.
  - **Avançar** sobe a tarefa um nível, logo depois do agrupamento onde estava. Como no Project, as tarefas
    que vinham **depois dela** naquele nível passam a ser **subtarefas dela** — é o que a mantém no mesmo
    lugar da tela.
  - **Mover para cima/baixo** troca a tarefa de lugar com a vizinha do mesmo nível. **Tudo o que está dentro
    dela vai junto**: mover uma fase leva as disciplinas e as tarefas dela.
  - **Arrastar:** passe o mouse na linha e segure a alça **⋮⋮** da coluna **EDT**. Um traço mostra onde ela
    vai cair: acima ou abaixo da linha sob o mouse, **no nível dela** — é assim que se tira uma tarefa de um
    agrupamento e se põe em outro. Soltar logo abaixo de um agrupamento aberto põe a tarefa como a primeira
    dele. Não se solta uma tarefa dentro dela mesma. Com filtro ligado não há alça (use o menu). A
    **disciplina** da tarefa não muda com o lugar: troque no painel da linha, se for o caso.
  - **Excluir** pede confirmação e diz quantas subtarefas vão junto; os cards já gerados ficam no quadro.
- **Compacta:** ligado (o padrão), esconde as colunas secundárias — Disciplina, Recursos e Custo no Gantt;
  **Trab. real**, **Custo real**, **Início base** e **Término base** no Controle — para dar espaço ao gráfico;
  desligado, mostra todas as colunas, inclusive o **Custo** e o **Custo real** (só quem vê o financeiro). No
  **Variação** as colunas de base aparecem sempre. **✓** marca a linha concluída.
- **Largura das colunas:** arraste a **borda direita do cabeçalho** de qualquer coluna para alargar ou
  estreitar (mínimo 44 px, máximo 640 px). Com o teclado, foque a borda e use **←** e **→**. **Duplo clique**
  na borda devolve aquela coluna ao tamanho padrão, e **Larguras padrão** (na barra de estrutura; ao lado de Compacta
  para quem só vê) devolve todas. A escolha é **sua**: fica guardada na sua conta e vale em qualquer cronograma e no editor de modelo.

### Datas reais e %: Atualizar tarefa

Na coluna **Ações**, o botão de calendário (ou **Atualizar tarefa (datas reais e %)** no menu da linha) abre
**Atualizar tarefa** (como no MS Project). É a tela de **quem acompanha** o cronograma: não precisa da permissão
de montar a EAP, e funciona com o plano aprovado e travado.

- **Atividade:** informe o **início real** e, ao terminar, o **término real**. O término conclui a
  atividade (100%); apagá-lo a reabre, sem inventar o percentual de volta.
- **Início real pelo ponto:** quando alguém bate o ponto (ou abre o apontamento) escolhendo o card da atividade, o
  dia da **primeira hora apontada** vira o início real dela, sozinho — e a atividade passa a "em andamento". O ponto
  só **preenche o vazio**: um início real que você já digitou nunca é trocado, e você pode corrigir a data a qualquer
  momento. Marco, agrupamento e tarefa suspensa, cancelada, arquivada ou concluída ficam de fora. Hora apontada
  **sem escolher o card** não conta. Como toda data real, o início muda a previsão das tarefas que dependem dela.
- **Falta o término real (célula amarela):** no **Gantt de Controle**, quando a **sucessora** de uma atividade
  (vínculo **término → início**) já começou — pelo ponto ou pelo início real digitado — e a atividade ainda não tem
  término real, a célula **Térm. real** fica **amarela**. Ela mostra uma **data sugerida com "?"**: o último dia
  com hora apontada na atividade. Clique na célula e tecle **Enter** para confirmar a sugestão, ou digite outra
  data. **Tab** ou clicar fora passam **sem gravar** — nada é concluído sem você confirmar. Sem hora apontada na
  atividade, a célula mostra "informar" (sem sugestão). Só vê o amarelo quem registra o executado; a linha que já
  está **verde** (card concluído) segue pelo verde. Vínculos início → início, término → término e início →
  término não acendem o amarelo — neles as tarefas andam juntas de propósito.
- **% concluído:** registra o avanço — serve para a tarefa geral ou de terceiro, que não tem horas no ponto, e
  para o projeto antigo que você está pondo em dia. Com o término real preenchido o campo fica travado em 100.
  Informar um % abaixo de 100 não muda a situação da tarefa (sem início real ela continua "não iniciada"); fica no
  histórico do % que o Valor Agregado lê. Marco não tem percentual.
- **100% sem datas = terminou como planejado:** marcar **100%** numa atividade sem término real (aqui, na célula
  **%** do Gantt ou no painel da linha) conclui a tarefa e preenche o **início real** e o **término real** com as
  datas da **linha de base**. Linha criada depois da aprovação, sem linha de base, usa as datas **previstas**. Se a
  linha de base termina **depois de hoje**, o término real fica **hoje** (data real não pode ser no futuro). Um
  início real que já estava preenchido (pelo ponto, por exemplo) é mantido. Um aviso diz quais datas ficaram. Vale
  para quem registra o executado; para os outros, e na tarefa **bloqueada**, o 100% grava só o número. Para
  **baixar** o % de uma tarefa concluída, use **Atualizar tarefa → Reabrir** — a célula e o painel recusam.
- **Quanto custou (terceiro):** só na tarefa com o recurso **Externo** e só para quem vê o financeiro. É o
  **Custo real** dessa tarefa (veja abaixo). Quem não vê o financeiro não vê o campo, e salvar não mexe no
  valor que já estava lá.
- **Marco:** uma data só — o dia em que aconteceu. **Reabrir** desfaz.
- Data real **no futuro** não é aceita. Linha de agrupamento, suspensa, cancelada ou arquivada não
  recebe datas reais.
- **As datas reais mandam na previsão.** Tarefa concluída fica nas datas em que aconteceu; tarefa
  iniciada começa no início real, mesmo que a dependência dissesse outra coisa (a realidade já passou
  por cima dela). Se ela **atrasou**, as tarefas que dependem dela **andam junto**; se adiantou, elas
  podem começar antes. A **linha de base não muda** — é contra ela que o atraso aparece.
- **Percentual sem data real** segue a regra do MS Project: informar mais de 0% conta como tarefa
  **iniciada** no início calculado, e 100% como **concluída** nas datas calculadas. Para o registro
  ficar certo, informe as datas reais.
- Concluir o **marco** de uma fase **marca a fase como Entregue** e oferece **aprovar** — o que libera o
  pagamento dela —, veja [Etapas e pagamento por fase](etapas-e-pagamento-por-fase.md). Se o marco tem
  parcela de contrato ligada, o financeiro é avisado de que dá para **faturar**.

Exige `cronograma:executado`.

### Execução real e Variação

No **Controle**, depois do **% concl.**, ficam as colunas do que **já aconteceu** (como no MS Project):

| Coluna | O que mostra |
| --- | --- |
| **Iníc. real** / **Térm. real** | As datas informadas em **Atualizar tarefa** ou digitadas na célula. O início real também vem da **primeira hora apontada no ponto**; o término real **amarelo** pede a data porque a sucessora já começou (veja acima). |
| **Dur. real** | Dias úteis do início real até o término real — ou até hoje, se não terminou. |
| **Dur. rest.** | Dias úteis de hoje até o término previsto. **0 em vermelho** = o término previsto já passou e a tarefa não foi concluída. |
| **Trab. real** | Horas apontadas no **ponto** nos cards da tarefa. Tarefa de terceiro mostra "—" (não se mede pelo ponto). |
| **Custo real** | Horas apontadas × custo/hora de **quem apontou** (em Recursos) ou, na tarefa de terceiro, o valor digitado. **parcial** = alguém apontou horas sem custo/hora cadastrado: o número soma o que se sabe. Só para quem vê o financeiro. |

No agrupamento, **Trab. real** e **Custo real** somam as tarefas de dentro. Se a linha já tinha horas apontadas
quando ainda era uma tarefa (antes de ganhar tarefas dentro dela), essas horas continuam somando no agrupamento.
"—" quer dizer que não há o que medir (sem início real, marco, terceiro).

O **Variação** é a mesma tela só com a comparação com a linha de base: **Início**, **Término**, **Início base**,
**Término base**, **Var. início** e **Var. término** (dias corridos; vermelho = depois da base, verde = antes,
"no prazo" = igual). As barras são as do Controle, nada se edita nesta visão, e **Comparar com** escolhe a versão
da base. Só aparece quando o cronograma já tem linha de base.

### Data de Status e Apurar

A **Data de Status** é o dia em que você declara o estado do cronograma: até ela, o andamento está
informado. É ela que separa **atrasado** de **não apurado** — linha que ninguém atualizou há três
semanas não deve aparecer como atrasada, e as duas situações pedem ações opostas. Escolha a data e
clique em **Apurar**. Cada apuração fica guardada (é o histórico do [Valor Agregado](valor-agregado.md)).
A Data de Status **não pode ser no futuro**.

**Apurar reprograma o que não foi feito** — é o "Atualizar projeto → Reprogramar trabalho não
concluído para iniciar após" do MS Project, automático:

- tarefa **não iniciada** que já devia ter começado vai para o **dia útil seguinte** à Data de Status
  (ninguém trabalha no passado);
- tarefa **em andamento** mantém a parte feita (duração × %) onde está, e o **restante** vai para
  depois da Data de Status;
- as tarefas que dependem delas andam junto, e o **fim do projeto** mostra o efeito real.

**Qual data usar:** o último dia cujo andamento já está informado — normalmente o **último dia útil
encerrado**. Apurar com a data de **hoje**, de manhã, leva para amanhã as tarefas de hoje que ainda
não tiveram início registrado.

Tarefa com data presa por restrição (por exemplo, **Iniciar em**) que precise andar ganha o aviso de
**conflito de restrição**. No painel da linha aparece "reprogramada para depois da Data de Status".

Toda **segunda-feira** o sistema avisa quem tem `cronograma:executado` dos cronogramas **aprovados**
sem apuração há mais de 10 dias.

### Saúde e verificador

A faixa de status mostra a **saúde do cronograma** (0 a 100%: **saudável** a partir de 85,
**atenção** a partir de 60, **crítico** abaixo disso) e quantos achados há; clique nela para abrir o painel **Saúde
do cronograma**. A nota é
**provisória**: os pesos ainda serão calibrados com projetos reais. O sistema guarda uma **foto
semanal** da nota. No painel, **Achados do verificador** lista as regras que dispararam (com **Ver na tabela** para filtrar as linhas):

| Tipo | O que acusa |
| --- | --- |
| **Erro** (bloqueia a aprovação) | dependência circular · marco com duração · atividade sem duração · concluída sem término real · **crítica atrasada** (no caminho crítico, já passou do término combinado) · futura com avanço (ainda não começou e já tem %) |
| **Alerta** | sem Data de Status · excesso de restrições · iniciada sem início real · bloqueada · sem responsável · duração excessiva (mais de 20 dias) · atrasada · **disciplina diferente do agrupamento** |
| **Informativo** | sem predecessora · sem sucessora · sem horas previstas · agrupamento com gente atribuída |

**Disciplina diferente do agrupamento** acusa a linha de uma disciplina que está dentro do agrupamento de
outra (por exemplo, uma "Visita técnica" de Elétrica dentro de Hidrossanitário). Linha **sem** disciplina nunca
é acusada, e **agrupamento** também não (se um bloco inteiro foi parar no lugar errado, mova o bloco). Esse alerta **não pesa na nota**. O botão **Usar a disciplina do agrupamento**, ao lado do achado,
passa as linhas apontadas para a disciplina do agrupamento, depois de confirmar. A fase da linha fica quando a
disciplina nova a tem cadastrada; senão entra a do agrupamento (se a disciplina a tem) ou a linha fica sem fase. Quem já estava
atribuído à linha **continua** (confira a coluna Recursos); a linha que ficar sem ninguém recebe o responsável da
disciplina nova. O botão fica desabilitado, com o motivo, quando o cronograma está aprovado — para corrigir, use
**Revisar planejamento**.

As regras de **atraso** (atrasada, crítica atrasada, futura com avanço) só rodam depois que a
**Data de Status** é definida. **Atrasada** compara com o **término da linha de base** (o combinado);
sem linha de base (rascunho), com o plano antes da reprogramação — a previsão reprogramada nunca
termina antes da Data de Status, então ela não serve de régua. O filtro **Atrasadas** da tela usa a
mesma régua. "Sem horas previstas" e "agrupamento com gente atribuída" não pesam
na nota.

### Plano travado e Revisar planejamento

Depois de **aprovado**, o **plano fica travado** (etiqueta **plano travado** na faixa de status). O que o combinado
com o cliente depende não muda sem deixar rastro:

| Travado (é plano) | Livre (é acompanhamento) |
| --- | --- |
| Inserir, excluir, mover, recuar e avançar linhas · **Nova tarefa** · **Gerar EAP das disciplinas** | **Nome** da linha |
| **Duração** e **marco** | **% concluído** e **datas reais** (**Atualizar tarefa**) |
| **Disciplina** e **fase** da linha | **Data de Status** (**Apurar**) |
| **Predecessoras** e **restrição de data** | **Pessoas** e **horas** da linha, **bloqueio** |

O que está travado aparece **desabilitado com o motivo** — no menu da linha, no **...** e no painel da linha.

Para mudar o plano, clique em **Revisar** na faixa de status (é o **Revisar planejamento**; exige
`cronograma:aprovar`). A etiqueta vira **em revisão**, uma linha amarela avisa e tudo volta a ser editável. A revisão
**fecha com a nova linha de base** (**Fechar com nova linha de base…**, na linha amarela), com o motivo. Se você abriu a revisão e **não mudou nada**, dá para **Cancelar revisão**; depois da primeira
mudança, só a nova linha de base fecha — é assim que toda mudança do combinado fica registrada.

### Nova linha de base

A linha de base aprovada **nunca é sobrescrita**. Quando o combinado muda — atraso do cliente, aditivo de
contrato, uma disciplina que entrou no meio do caminho — abra a revisão (**Revisar planejamento**), faça as
mudanças e use **Fechar com nova linha de base…** (o antigo *Replanejar*): informe o **motivo** (obrigatório) e confirme. O
cronograma de hoje vira a nova referência (**BL-01**, depois BL-02…), as anteriores **ficam guardadas** e o
plano volta a travar. É o que responde, no fim do projeto, "por que o prazo andou?". Exige `cronograma:aprovar`.

- **Versões da linha de base** (no painel **Saúde do cronograma**, com o comparativo no prazo / adiantadas / atrasadas): cada versão com o **motivo**, a **data**, o **autor** e
  quantas linhas guardou; a mais nova aparece como **atual**.
- **Comparar com** (no **Gantt de Controle**, quando há mais de uma versão): escolhe com qual delas o plano de
  hoje é comparado. A barra, as colunas de início/término base e o **Desvio**, a legenda ("Linha de base
  BL-00") e o resumo acima do gráfico acompanham a escolha. Uma tarefa que **não existia** naquela versão
  fica sem linha de base — comparar com nada é mais honesto que comparar com a de hoje. Sem escolher, vale
  sempre a mais recente.

## 4. Ligações com o resto do sistema

- **Cards das disciplinas** — o card e a EAP conversam em dois momentos (novembro/2026):
  - **Ao gerar a EAP**, o card alimenta a EAP (formato **Pelas fases dos cards**, acima).
  - **Ao aprovar o cronograma e a cada nova linha de base**, a EAP devolve ao card: cada fase recebe o **início e o
    término combinados** (a linha de base) das linhas daquela disciplina e fase — o menor início e o maior término
    quando há várias. Uma tarefa criada dentro da linha "Elétrico" do agrupamento "Projeto Básico" conta para o BS
    do Elétrico sem marcar nada. Disciplina sem fase recebe o **prazo** (o maior término). Antes de confirmar, a
    janela de aprovar (e a de fechar com nova linha de base) mostra o que muda em cada card ("Elétrico · BS:
    27/11–04/12 → 27/11–05/12") e os **avisos**: alguém na EAP que não é responsável no card, fase na EAP que o card
    não tem, linha sem fase, fase do card sem linha na EAP (fica com a data à mão) e término depois do prazo planejado
    do projeto. Os avisos não corrigem nada: o responsável e as fases do card continuam sendo do card.
  - Só a fase **em execução** (Aguardando ou Em andamento) recebe data. Fase **entregue**, **aprovada** ou
    **reaberta** (em revisão) fica com a data que tem — o prazo do retrabalho gravado no **Reabrir** sobrevive à nova
    linha de base. Situação, percentual, pagamento e responsável do card nunca mudam por aqui.
  - Rascunho, revisão aberta, data real, Data de Status e % **não** mexem no card: ele mostra o combinado, e o atraso
    aparece na EAP.
  - **Depois de aprovado, a data do card fica travada**: no diálogo de etapas o início e o prazo da fase aparecem
    desabilitados com "As datas desta fase vêm do cronograma aprovado. Altere na EAP do projeto." e o link **Abrir
    planejamento**. Para mudar, abra a revisão, mude a EAP e feche com nova linha de base. A fase travada também não
    se exclui enquanto a linha dela estiver no cronograma aprovado. Fase acrescentada ao card depois de aprovado, para
    uma disciplina e fase que já estão no cronograma, nasce com as datas dele e travada; fase sem linha na linha de
    base continua editável. A regra "prazo não passa do prazo planejado do projeto" só vale quando o prazo muda: o
    combinado gravado pelo cronograma pode passar dele (só avisa) e o % e a situação da fase continuam salvando.
  - **Limite conhecido:** fase **entregue** que volta a **Em andamento** fica com as datas que tinha (travadas) até a
    próxima linha de base; para corrigir antes, abra a revisão do cronograma.
- **Tarefas (kanban)** — cada atividade da equipe com gente escalada vira um **card**, com a **sigla da
  fase antes do nome** (por exemplo, "BS · Modelagem" e "EX · Modelagem"), para a mesma disciplina em fases
  distintas não virar dois cards iguais. Cards de cronogramas já aprovados ganham a sigla na próxima
  reprogramação. O botão de
  lista (**Gerar tarefa no kanban**) força a sincronização de uma linha. Em rascunho fica
  desabilitado.
- **Ponto** — dá para dizer em qual tarefa você trabalhou; as horas aparecem no editor
  (**apontado × previsto**). Ver [Ponto](../rh-ponto/ponto.md).
- **Financeiro** — custo previsto por linha, previsão de recebimento por marco e pagamento do
  projetista por fase. Ver [Custo](cronograma-equipe-e-custo.md) e
  [Contrato por entrega](../financeiro/contrato-por-entrega.md).

## 5. Exportar e Planejamento geral

- **Exportar Excel** — a EAP com código, datas, progresso, **Pausas** (ex.: "Depois de 3 dias · continua em 20/10") e
  (com linha de base) desvio; quem vê o financeiro recebe também a coluna de **custo previsto**.
- **Exportar PDF** — versão para imprimir.
- **Planejamento geral** (aba do Planejamento, `/planejamento/cronograma`) — todos os cronogramas numa só tabela e num só
  Gantt, aprovados e rascunhos, para **enxergar e sequenciar** projetos entre si. É só **leitura**: a data muda dentro do
  projeto ou arrastando em [Recursos → Por pessoa](recursos.md).
  - Entram os projetos com EAP em andamento e os aprovados. Projetos cancelados e arquivados ficam fora.
  - A tela abre com os projetos **recolhidos**. Cada linha de projeto mostra o selo **Aprovado** ou **Rascunho**, o
    período, os dias de conflito e uma barra-resumo. Clique na linha para ver as tarefas. **Expandir todos** abre todos
    os projetos de uma vez.
  - Escolha **Tabela**, **Gantt** ou **Tabela e Gantt**, e a escala em dias, semanas ou meses. As colunas são EDT, Nome
    da tarefa, Responsável, Início e Término.
  - O rascunho aparece em cinza tracejado e o aprovado na cor do projeto. Atividade com pausa aparece **em pedaços**.
  - Quem passa da jornada num dia aparece em **vermelho com ●** na coluna Responsável, e o dia fica hachurado na barra.
    Na linha de um aprovado, só conta a carga dos aprovados. Na linha de um rascunho, contam também os outros rascunhos.
  - Clicar numa pessoa abre a faixa dela em Recursos → Por pessoa, no primeiro dia de conflito. O ícone ao lado do
    projeto abre o cronograma dele.
  - Filtros: **projetos** (escolha vários), **disciplina**, **pessoa**, **cronograma** (aprovados ou rascunhos) e
    **período** (De / até; começa nesta semana e vai 12 semanas à frente, até 1 ano). O contador diz quantos projetos
    você está vendo ("3 de 7 projetos").
  - Quem vê: quem vê **Recursos** (`recursos:ver`) e vê as datas do planejamento.
- Na visão **Indicadores** de cada projeto, **Plano × real** compara, no mês corrente, a alocação
  planejada de cada pessoa com as horas realmente registradas no ponto.

## Permissões

| Ação | Permissão |
| --- | --- |
| Ver a lista de projetos e a **estrutura** da EAP (sem datas) | `planejamento:ver` |
| Ver as **datas**: Gantt, prazos, linha de base, Saúde, Valor Agregado, exportar Excel e PDF | `planejamento:gerir`, `cronograma:ver`, `cronograma:executado` ou `cronograma:aprovar` |
| Ver o **Planejamento geral** | `recursos:ver` e uma das permissões de datas acima |
| Montar e editar a EAP (tarefas, dependências, restrição, bloqueio, recursos, reagendar, gerar a EAP das disciplinas) | `planejamento:gerir` |
| Definir a Data de Status (**Apurar**) e **Atualizar tarefa** (datas reais e % concluído) | `cronograma:executado` |
| **Aprovar** o cronograma, **Revisar planejamento** e criar **Nova linha de base** | `cronograma:aprovar` |
| Ver a coluna **Custo** e o valor em R$ do Valor Agregado | acesso ao financeiro (`financeiro:ver` ou sócio) |
| Ver o **Custo real** e informar o valor da tarefa de terceiro (em **Atualizar tarefa**) | acesso ao financeiro + `cronograma:executado` para informar |
| Aprovar a **fase** a partir do marco concluído | `aprovacoes:disciplina` |

Quem pode **montar** a EAP (`planejamento:gerir`) precisa também poder **informar o andamento**
(`cronograma:executado`). Na atualização que trouxe o cronograma novo, quem já montava passou a poder
informar o andamento; ao dar `planejamento:gerir` a um perfil pela tela **Configurações → Perfis**,
marque também `cronograma:executado`. **Aprovar** é separado, de propósito — é ele que congela o
combinado com o cliente.

Nos perfis padrão, o **Coordenador** e o **Administrativo** montam, aprovam e apuram o cronograma
(o Administrativo também vê o financeiro; o Coordenador, não). **CLT**, **Estagiário** e **Projetista
PJ** têm só `planejamento:ver`: veem a estrutura, sem datas. Os perfis são editáveis em **Configurações → Perfis**, então
confira lá o que vale no seu escritório.

## Regras de negócio

- **A duração e as dependências mandam nas datas**; salvar recalcula o projeto inteiro.
- **Aprovar exige zero erro** do verificador e **a nova linha de base exige motivo**.
- **A linha de base nunca é sobrescrita.** Cada versão guarda autor, data e motivo.
- **Aprovado, o plano trava.** Estrutura, durações, dependências e restrições só mudam em **Revisar
  planejamento**, que fecha com uma nova linha de base.
- **O % de cada atividade é informado** pela coordenação; o sistema só sugere.
- **Bloqueio não pausa o prazo.** Férias **não movem** datas.
- **O realizado move a previsão, nunca o combinado.** Datas reais e a Data de Status empurram as
  tarefas; a linha de base fica como foi aprovada.
- **Só coordenação e administração montam e editam.** Quem executa consome os cards.
- **A EAP pode nascer de um modelo** importado do MS Project (só com a EAP vazia) —
  [Modelos de EAP](modelos-de-eap.md).

## Funcionalidades relacionadas

- [Modelos de EAP (importar do MS Project)](modelos-de-eap.md) ·
  [Cronograma: equipe, horas e custo](cronograma-equipe-e-custo.md) · [Valor Agregado](valor-agregado.md) ·
  [Etapas e pagamento por fase](etapas-e-pagamento-por-fase.md) · [Recursos](recursos.md) ·
  [Tarefas](tarefas.md) · [Projetos](projetos.md) ·
  [Contrato por entrega](../financeiro/contrato-por-entrega.md)

## FAQ

**Qual a diferença entre Tarefas e Planejamento?** "Tarefas" é o quadro kanban do dia a dia;
"Planejamento" é o cronograma estruturado (EAP/gantt) do projeto. O cronograma aprovado gera os
cards.

**Onde digito o início e o fim da tarefa?** Não se digita: você informa a **duração** e as
**dependências**, e o sistema calcula as datas, como o MS Project. Para prender uma tarefa numa data,
use **Restrição de data** (o alfinete).

**Cadastrei um feriado e as datas não mudaram.** Clique em **Reagendar**: o calendário mudou sem
ninguém mexer no cronograma.

**Por que não consigo aprovar?** Há **erros** do verificador (abra **Achados do verificador**), ou
falta **definir o início do projeto**. Corrija e tente de novo.

**Aprovei e preciso mudar uma data. E agora?** Se é o **realizado** (a tarefa começou ou terminou em outro
dia), use **Atualizar tarefa** — não precisa destravar nada. Se é o **plano** (duração, dependência, tarefa
nova), clique em **Revisar planejamento**, faça a mudança e feche com **Fechar com nova linha de base…** e o motivo. A linha
de base anterior fica guardada, e o Gantt de Controle deixa comparar com qualquer versão.

**Por que a duração não abre para editar?** O cronograma está aprovado e o plano está travado. Veja **Plano
travado e Revisar planejamento**, acima.

**O que é a Data de Status?** O dia em que você declara o estado do cronograma. Sem ela, o sistema
não separa "atrasado" de "ainda não apurado".

**Apurei e as tarefas foram para depois da Data de Status. É erro?** Não: é o trabalho que ainda não
foi feito indo para o futuro, como o "Reprogramar trabalho não concluído" do MS Project. Informe as
datas reais e o percentual das tarefas em andamento — o que já foi feito fica onde está.

**Onde edito os feriados que o cronograma usa?** Em [Configurações](../sistema/configuracoes.md) →
**Feriados**. O calendário é um só, o da empresa.

**Não vejo os botões de editar.** Você tem só `planejamento:ver`. Montar e editar exige
`planejamento:gerir`; aprovar, `cronograma:aprovar`.

**Não vejo as datas nem o Gantt.** O seu perfil vê só a estrutura do planejamento. Quem precisa dos prazos
usa o **card da tarefa** (que o cronograma gera com o prazo) ou pede ao coordenador.
