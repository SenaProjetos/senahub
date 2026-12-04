# Relatórios de horas por tarefa e dicionário de tarefas — decisões da equipe

> Resultado da sessão de definição da equipe (coordenadores e engenheiros) no claude.ai, a partir do roteiro
> `2026-12-03-relatorios-por-tarefa-prompt-claude-ai.md`. Recebido em 2026-12-03 e guardado aqui como fonte das
> decisões R1–R35 e das perguntas P1–P13. Os ajustes combinados depois com o dono (siglas do catálogo v2) estão no
> spec `2026-12-03-dicionario-tarefas-design.md`, §3 — eles VENCEM a lista de códigos da seção 4 abaixo.

## 1. Contexto

O SenaHub é o sistema interno da Sena Projetos (engenharia BIM: estrutura, elétrica, hidrossanitário, incêndio, climatização, gás e cabeamento). Este texto resulta de uma sessão de definição com a equipe (coordenadores e engenheiros) e traz o que ela decidiu sobre a aba **Relatórios** e o **dicionário de tarefas**. A sessão partiu do levantamento do estado atual do SenaHub (seção 2 do roteiro da sessão): EAP em árvore livre, `ATV-xxxxx` como identidade da linha, classificadores existentes e vazios, modelos de EAP, horas planejadas, ponto, custo.

## 2. Objetivo e porquê (nas palavras da equipe)

A equipe já controla duração e andamento das tarefas pelo Gantt de controle e quer **extrair relatórios** no SenaHub. Para isso, cada tarefa precisa ter um **código** que a identifique como a mesma tarefa em qualquer projeto ("Elaboração de pranchas" é a mesma tarefa no básico e no executivo, na hidro de todos os projetos). O código vira um atributo da linha da EAP, ao lado da disciplina, da fase e do projeto, e **alimenta os filtros**.

Perguntas de gestão que isso responde, nas palavras do coordenador: quais tarefas consomem mais tempo em cada projeto; quais tarefas mais atrasam ou sempre atrasam (comparando planejado e realizado); quanto de horas (e de custo) vai por fase, por disciplina, por projeto, em todos os projetos; como isso se comportou ao longo do tempo (semana, trimestre, semestre, ano). O dicionário também **padroniza a montagem da EAP**: cada disciplina tem um cardápio de tarefas, e cada projeto usa o subconjunto de que precisa, em vez de cada EAP ter nomes diferentes para a mesma coisa.

## 3. Decisões numeradas

Legenda: **[E]** decidido pela equipe · **[S]** sugestão do assistente da sessão, aceita pela equipe.

| # | Decisão | Origem |
|---|---|---|
| R1 | O código da tarefa é um **atributo da linha da EAP**, usado para filtrar e somar. Fase, disciplina e projeto **não** entram no código: vêm da posição da linha na EAP (classificadores já existentes). A identidade `ATV-xxxxx` continua sendo só a identidade da linha. | E |
| R2 | O objetivo são relatórios de gestão por tarefa. Os dois primeiros: tarefas que mais consomem horas por projeto, e tarefas que mais atrasam (planejado × realizado). | E |
| R3 | O dicionário é um **cardápio por disciplina**. Cada projeto usa o subconjunto de tarefas de que precisa. | E |
| R4 | Escolher uma tarefa do dicionário **preenche sozinho** os atributos dela (disciplina, tipo de atividade, sistema quando houver). Ninguém classifica linha por linha. Formato do dicionário: opção (b), tarefa padrão com código. | S |
| R5 | Linhas livres (fora do dicionário) são permitidas e ficam fora dos relatórios por tarefa. Servem, por exemplo, para marcos e etapas que dependem do cliente (receber arquitetura, sondagem, pontos luminotécnicos). | E |
| R6 | Existe o item genérico **`GEN`** ("Fora do dicionário"). Toda linha nova nasce com `GEN`; a pessoa pode trocar por outro código, e a lista aparece na hora. Se nenhum serve, é o sinal para solicitar item novo. As horas em `GEN` **aparecem** nos relatórios, numa linha própria ("Fora do dicionário (GEN)"), fora dos rankings. | E |
| R7 | O item do dicionário guarda o **nome padrão** da tarefa. A linha escolhida do dicionário nasce com esse nome (fim da digitação repetida e das variações de maiúscula/minúscula). Linhas `GEN` têm nome livre. | S |
| R8 | O dicionário é flexível: criar, renomear e **desativar** item. O código **nunca muda e nunca é reaproveitado**. Item não se apaga: desativado, some da lista de projetos novos e as horas antigas continuam nos relatórios. | E |
| R9 | **Não há campo de complemento.** Cada nome diferente é um item do dicionário (ex.: "Modelagem – Bloco B" é um item próprio). | E |
| R10 | O item específico de um projeto é uma **variante** de um item geral. Nos relatórios soma na tarefa de origem e pode ser visto separado. | E |
| R11 | **Localização** fica fora do escopo desta versão. Bloco ou pavimento vão no nome da variante do dicionário. | E |
| R12 | O dicionário aceita granularidade fina em qualquer disciplina desde o início (ex.: "Modelagem de vigas", "Lançamento de pontos de luz"). | E |
| R13 | O ponto **não exige** escolher o card. O relatório mostra, por projeto, a linha "Horas sem tarefa" com o percentual sobre o total. | S |
| R14 | O dicionário tem **tarefa-mãe e variantes, dois níveis apenas**, em qualquer disciplina. As horas das variantes somam na mãe, e dá para abrir por variante. | E |
| R15 | O **sistema** ganha tela de edição (criar, renomear, desativar, regras do R8). Cada item do dicionário aponta para o sistema a que pertence, quando houver. | E |
| R16 | Sistemas de Estrutura: Fundação, Infraestrutura, Superestrutura, Contenção. Outros sistemas novos estão no item 4. | S |
| R17 | Só as contas **principais** criam, editam e desativam itens do dicionário e dos sistemas: as contas com **acesso total à plataforma** (superusuário e sócios, que veem e editam tudo). "Administrativa" aqui **não** é o perfil "administrativo" do RH nem a administração de RH. Gerentes e coordenadores **solicitam** (de forma simples, na própria EAP) quando nenhum código serve. | E |
| R18 | EAPs de projetos **em andamento**: classificação **assistida**. O sistema sugere o código pelo nome, e uma conta principal (acesso total, R17) confirma em lote, priorizando projetos com cronograma aprovado. Projetos concluídos ou arquivados ficam de fora. | E |
| R19 | O relatório responde às perguntas P1 a P12 (item 5). Ficam fora as perguntas de portfólio e prazos, capacidade da equipe, sequência e dependência entre disciplinas, causa do atraso e retrabalho por origem, e previsão. | E |
| R20 | O relatório inclui a **comparação de produtividade entre profissionais** da mesma disciplina (P13). | E |
| R21 | A comparação entre profissionais (P10 e P13) só aparece para **coordenação e sócios**. O projetista continua vendo só as próprias horas. | E |
| R22 | Atraso e estouro são duas colunas separadas: **atraso em dias** e **estouro em horas**, cada uma com desvio percentual e nº de projetos. Ordenação padrão por dias, com opção de ordenar por horas. | S |
| R23 | Seletor **"Comparar com"**: linha de base atual ou original (BL-00). Padrão: atual em P2, original em P7. | S |
| R24 | Nos relatórios de atraso, estouro e média por tarefa (P2, P7, P8, P11, P13), entram **só tarefas concluídas** por padrão, com a opção "Incluir em andamento" (parciais marcadas). Os relatórios de **soma de horas** contam todas as horas batidas. | S |
| R25 | A aba Relatórios tem três visões: **Painel** (abertura), **Tabela por dimensão** e **Ranking de estouros**. | S |
| R26 | Cada gráfico exporta como **imagem**; a tabela exporta para **Excel**; existe um **modo apresentação** (Painel em tela cheia, sem menus). Arquivo de PowerPoint pronto fica fora desta versão. | S |
| R27 | Os gráficos são **bem editáveis**: trocar o agrupamento, aplicar e tirar filtros, trocar o tipo de gráfico (barras, rosca, linha) quando o dado permitir, escolher quantos itens mostrar (5, 10, 20), ordenar, e abrir o detalhe ao clicar numa barra ou fatia. | E |
| R28 | Os relatórios mostram **custo em reais**, com o custo da hora que o SenaHub já tem. Só quem já pode ver custo (superusuário, sócio ou permissão de custo) vê as colunas de reais; os demais veem só horas. | E |
| R29 | Horas de mês **ainda não fechado** usam o custo da hora do **último mês fechado** da pessoa e aparecem marcadas como "estimado". Cada hora usa o custo do **mês em que foi trabalhada**; reajuste de salário não reescreve meses já fechados (esta segunda regra foi proposta junto e não foi contestada). | S |
| R30 | Todos os relatórios têm **dimensão de tempo**: semana, mês, trimestre, semestre e ano, mais filtro de intervalo. | E |
| R31 | Data que define o período: nos relatórios de soma de horas e custo, a **data da hora trabalhada** (sessão de trabalho); nos de atraso, estouro e média por tarefa, a **data de conclusão da tarefa**. A tela avisa qual critério está em uso. | S |
| R32 | Nas métricas de "horas médias da tarefa": mostrar **média, mediana e número de projetos** juntos. h/m² = horas realizadas da tarefa no projeto ÷ área cadastrada do projeto; projetos sem área ficam fora da conta e são contados à parte. | S |
| R33 | A lista inicial de **Estrutura** (item 4) foi conferida pela equipe. As demais disciplinas seguem a **proposta do assistente**, **aceita** pela equipe como ponto de partida: depois da implantação, a equipe ajusta na tela do dicionário (R8, R17). | E (Estrutura) / S (demais) |
| R34 | Regra do código: três letras da disciplina, três do tipo de atividade, três do sistema (`GER` quando não há sistema), separadas por `·`. Dois itens que dariam o mesmo código ganham sufixo `-02`, `-03`. O vínculo com a tarefa-mãe é um **campo próprio**, não vem do código. | S |
| R35 | **Fundação tem duas formas, e o dicionário traz as duas.** (a) Projetos em que Fundação é **contratada separada** (só fundação, ou licitação que pede fundação separada de estrutura): disciplina própria **Fundações** (`FUN`), com itens próprios. (b) Projetos pequenos, em que a fundação vai **junto da sequência da disciplina Estrutura**: itens `EST·*·FUN`, na disciplina Estrutura, com o sistema Fundação. Os dois conjuntos usam o **sistema Fundação**, então o relatório por **sistema = Fundação** soma as horas de fundação nas duas formas. Os relatórios por tarefa tratam os códigos `FUN·…` e `EST·…·FUN` como tarefas distintas. | E |

### 3.1 Conflitos conscientes com D29, D36 e os fatos do levantamento

A equipe decidiu estas mudanças. Registre-as como decisões conscientes e **não as reabra**; se alguma conflitar com o código ou o `CLAUDE.md`, aponte e pergunte.

- **D29 (o que compara projetos é o tipo de atividade):** o relatório passa a comparar pelo **código da tarefa padrão** (R1), que é mais fino que o tipo. O tipo de atividade continua existindo, preenchido pelo item do dicionário (R4), e vira filtro e agrupamento. A parte de D29 "linha sem tipo é permitida e fica fora da comparação" continua valendo: linha sem código entra em "Horas sem tarefa"; linha `GEN` entra na linha própria do R6.
- **D36 (árvore livre; o dado é o par):** mantida. O cardápio (R3) é um caminho padrão, não uma trava: linhas livres são permitidas (R5, R6).
- **"Cada linha tem um nome livre":** para linhas do dicionário, o nome passa a vir do item (R7). Linhas `GEN` mantêm nome livre.
- **Aba Resultados do projeto ("hora sem custo/hora conhecido não vira zero, aparece à parte"):** o R29 estima pelo último mês fechado e marca "estimado". Só quando a pessoa **não tem nenhum mês fechado** mantenha o comportamento atual ("+ X h sem custo").
- **Ponto:** o R13 mantém o ponto sem exigência nova. A regra atual (tarefa obrigatória para quem tem 2 ou mais disciplinas no projeto) continua como está.

## 4. Dicionário

**Formato:** tarefa padrão com código (opção b). Cada item tem: **código**, **nome padrão**, **disciplina**, **tipo de atividade** (catálogo de 17 existente), **sistema** (quando houver), **tarefa-mãe** (opcional, dois níveis), **ativo/desativado**.

**Tela de gestão:** nova tela para as contas principais (R17), com lista dos itens, criação, renomeação e desativação (R8), e **fila de solicitações** de itens novos vindas da EAP. Tela análoga para **sistemas** (R15).

**Na EAP:** o painel da linha ganha o campo "Tarefa do dicionário" (lista filtrada pela disciplina da linha, com busca; padrão `GEN`). Escolher o item preenche nome, tipo de atividade e sistema. A lista traz o botão "Não achei: solicitar item novo".

**Nos modelos de EAP:** os modelos (de projeto inteiro e de disciplina) passam a guardar o **código** de cada linha. O botão "Salvar como modelo", "Gerar EAP das disciplinas" e "Usar modelo de EAP" levam o código junto, e a linha nasce classificada. Na importação de modelo do MS Project, o sistema **sugere o item do dicionário pelo nome** da tarefa e a pessoa confirma (escolha lembrada para a próxima importação, como já ocorre com disciplinas).

**Abreviações usadas no código:** tipos de atividade: PLA Planejamento · LEV Levantamento · MOD Modelagem · LAN Lançamento · DIM Dimensionamento · CAL Cálculo · DET Detalhamento · DOC Documentação · COM Compatibilização · ANA Análise · COR Correção · REV Revisão · VAL Validação · APR Aprovação · EMI Emissão · RCL Reunião com cliente · RIN Reunião interna.

**Sistemas novos** (R16 e proposta): Estrutura: Fundação (FUN), Infraestrutura (INF), Superestrutura (SUP), Contenção (CNT). Climatização: Condicionamento (CON), Dutos e difusão (DUT), Exaustão e renovação (EXA). Gás: Central de gás (CEN), Distribuição de gás (DIS). Cabeamento: Cabeamento estruturado (CES), CFTV e segurança (CFT). Os de Elétrica, Hidrossanitário e Incêndio já existem no catálogo (abreviações abaixo nos códigos). Infraestrutura e Contenção ficam cadastrados sem item na lista inicial.

**Item genérico:** `GEN` — "Fora do dicionário" (sem disciplina própria; vale em qualquer linha).

### Lista inicial (versão da equipe — ver os ajustes no spec do dicionário, §3)

Estrutura (conferida pela equipe, R33):

| Código | Nome | Tipo | Sistema | Mãe |
|---|---|---|---|---|
| EST·ANA·GER | Análise de arquitetura e premissas | Análise | — | |
| EST·LAN·SUP | Lançamento estrutural da superestrutura | Lançamento | Superestrutura | |
| EST·DIM·SUP | Dimensionamento da superestrutura | Dimensionamento | Superestrutura | |
| EST·MOD·SUP | Modelagem superestrutura | Modelagem | Superestrutura | |
| EST·DET·SUP | Detalhamento da superestrutura | Detalhamento | Superestrutura | |
| EST·DOC·SUP | Elaboração de pranchas da superestrutura | Documentação | Superestrutura | |
| EST·DIM·FUN | Dimensionamento de fundação | Dimensionamento | Fundação | |
| EST·MOD·FUN | Modelagem de fundação | Modelagem | Fundação | |
| EST·DOC·FUN | Elaboração de pranchas de fundação | Documentação | Fundação | |
| EST·COM·GER | Compatibilização estrutural | Compatibilização | — | |
| EST·REV·GER | Revisão do projeto estrutural | Revisão | — | |
| EST·EMI·GER | Emissão dos documentos estruturais | Emissão | — | |

Fundações (proposta, R35; disciplina própria, para projetos em que fundação é contratada separada; sistema: Fundação FUN):

| Código | Nome | Tipo | Sistema | Mãe |
|---|---|---|---|---|
| FUN·ANA·GER | Análise de sondagem e premissas | Análise | — | |
| FUN·DIM·FUN | Dimensionamento de fundação | Dimensionamento | Fundação | |
| FUN·MOD·FUN | Modelagem de fundação | Modelagem | Fundação | |
| FUN·DET·FUN | Detalhamento de fundação | Detalhamento | Fundação | |
| FUN·DOC·FUN | Elaboração de pranchas de fundação | Documentação | Fundação | |
| FUN·COM·GER | Compatibilização de fundação | Compatibilização | — | |
| FUN·REV·GER | Revisão do projeto de fundação | Revisão | — | |
| FUN·EMI·GER | Emissão dos documentos de fundação | Emissão | — | |

Elétrica (proposta; sistemas: Iluminação ILU, Tomadas TOM, Força FOR, Quadros QUA, Medição MED, Aterramento ATE, SPDA SPD):

| Código | Nome | Tipo | Sistema | Mãe |
|---|---|---|---|---|
| ELE·ANA·GER | Análise de arquitetura e premissas | Análise | — | |
| ELE·LEV·GER | Levantamento de cargas e demanda | Levantamento | — | |
| ELE·LAN·GER | Lançamento de pontos | Lançamento | — | |
| ELE·LAN·ILU | Lançamento de pontos de iluminação | Lançamento | Iluminação | ELE·LAN·GER |
| ELE·LAN·TOM | Lançamento de pontos de tomadas | Lançamento | Tomadas | ELE·LAN·GER |
| ELE·LAN·FOR | Lançamento de pontos de força | Lançamento | Força | ELE·LAN·GER |
| ELE·LAN·GER-02 | Lançamento de condutos e eletrodutos | Lançamento | — | |
| ELE·DIM·GER | Dimensionamento elétrico | Dimensionamento | — | |
| ELE·DIM·QUA | Dimensionamento de quadros e circuitos | Dimensionamento | Quadros | ELE·DIM·GER |
| ELE·DIM·MED | Dimensionamento da entrada de energia e medição | Dimensionamento | Medição | ELE·DIM·GER |
| ELE·DIM·ATE | Dimensionamento de aterramento | Dimensionamento | Aterramento | ELE·DIM·GER |
| ELE·DIM·SPD | Dimensionamento de SPDA | Dimensionamento | SPDA | ELE·DIM·GER |
| ELE·MOD·GER | Modelagem elétrica | Modelagem | — | |
| ELE·DET·QUA | Detalhamento de quadros e diagramas | Detalhamento | Quadros | |
| ELE·DOC·GER | Elaboração de pranchas | Documentação | — | |
| ELE·COM·GER | Compatibilização elétrica | Compatibilização | — | |
| ELE·REV·GER | Revisão do projeto elétrico | Revisão | — | |
| ELE·EMI·GER | Emissão dos documentos elétricos | Emissão | — | |

Hidrossanitário (proposta; sistemas: Água fria AFR, Água quente AQU, Recalque REC, Reservação RES, Esgoto ESG, Pluviais PLU):

| Código | Nome | Tipo | Sistema | Mãe |
|---|---|---|---|---|
| HID·ANA·GER | Análise de arquitetura e premissas | Análise | — | |
| HID·DIM·GER | Dimensionamento hidrossanitário | Dimensionamento | — | |
| HID·DIM·AFR | Dimensionamento de água fria | Dimensionamento | Água fria | HID·DIM·GER |
| HID·DIM·AQU | Dimensionamento de água quente | Dimensionamento | Água quente | HID·DIM·GER |
| HID·DIM·REC | Dimensionamento de recalque | Dimensionamento | Recalque | HID·DIM·GER |
| HID·DIM·RES | Dimensionamento de reservação | Dimensionamento | Reservação | HID·DIM·GER |
| HID·DIM·ESG | Dimensionamento de esgoto | Dimensionamento | Esgoto | HID·DIM·GER |
| HID·DIM·PLU | Dimensionamento de águas pluviais | Dimensionamento | Pluviais | HID·DIM·GER |
| HID·MOD·GER | Modelagem hidrossanitária | Modelagem | — | |
| HID·LAN·GER | Lançamento de tubulações e peças | Lançamento | — | |
| HID·DET·GER | Detalhamento de shafts, isométricos e áreas técnicas | Detalhamento | — | |
| HID·DOC·GER | Elaboração de pranchas | Documentação | — | |
| HID·COM·GER | Compatibilização hidrossanitária | Compatibilização | — | |
| HID·REV·GER | Revisão do projeto hidrossanitário | Revisão | — | |
| HID·EMI·GER | Emissão dos documentos hidrossanitários | Emissão | — | |

Incêndio (proposta; sistemas: Hidrantes HDT, Sprinklers SPK, Extintores EXT, Detecção DTE, Alarme ALM, Rotas de fuga ROT):

| Código | Nome | Tipo | Sistema | Mãe |
|---|---|---|---|---|
| INC·ANA·GER | Análise de arquitetura e exigências do PPCI | Análise | — | |
| INC·DIM·HDT | Dimensionamento de hidrantes | Dimensionamento | Hidrantes | |
| INC·DIM·SPK | Dimensionamento de sprinklers | Dimensionamento | Sprinklers | |
| INC·LAN·EXT | Distribuição de extintores | Lançamento | Extintores | |
| INC·LAN·DTE | Lançamento de detecção | Lançamento | Detecção | |
| INC·LAN·ALM | Lançamento de alarme | Lançamento | Alarme | |
| INC·LAN·ROT | Rotas de fuga e sinalização | Lançamento | Rotas de fuga | |
| INC·MOD·GER | Modelagem de incêndio | Modelagem | — | |
| INC·DOC·GER | Elaboração de pranchas | Documentação | — | |
| INC·COM·GER | Compatibilização de incêndio | Compatibilização | — | |
| INC·REV·GER | Revisão do projeto de incêndio | Revisão | — | |
| INC·EMI·GER | Emissão dos documentos de incêndio | Emissão | — | |

Climatização (proposta):

| Código | Nome | Tipo | Sistema | Mãe |
|---|---|---|---|---|
| CLI·ANA·GER | Análise de arquitetura e premissas | Análise | — | |
| CLI·CAL·GER | Cálculo de carga térmica | Cálculo | — | |
| CLI·DIM·CON | Dimensionamento do condicionamento | Dimensionamento | Condicionamento | |
| CLI·DIM·DUT | Dimensionamento de dutos e difusão | Dimensionamento | Dutos e difusão | |
| CLI·DIM·EXA | Dimensionamento de exaustão e renovação | Dimensionamento | Exaustão e renovação | |
| CLI·MOD·GER | Modelagem de climatização | Modelagem | — | |
| CLI·DOC·GER | Elaboração de pranchas | Documentação | — | |
| CLI·COM·GER | Compatibilização de climatização | Compatibilização | — | |
| CLI·REV·GER | Revisão do projeto de climatização | Revisão | — | |
| CLI·EMI·GER | Emissão dos documentos de climatização | Emissão | — | |

Gás (proposta):

| Código | Nome | Tipo | Sistema | Mãe |
|---|---|---|---|---|
| GAS·ANA·GER | Análise de arquitetura e premissas | Análise | — | |
| GAS·DIM·CEN | Dimensionamento da central de gás | Dimensionamento | Central de gás | |
| GAS·DIM·DIS | Dimensionamento da rede de distribuição | Dimensionamento | Distribuição de gás | |
| GAS·MOD·GER | Modelagem de gás | Modelagem | — | |
| GAS·DOC·GER | Elaboração de pranchas | Documentação | — | |
| GAS·COM·GER | Compatibilização de gás | Compatibilização | — | |
| GAS·REV·GER | Revisão do projeto de gás | Revisão | — | |
| GAS·EMI·GER | Emissão dos documentos de gás | Emissão | — | |

Cabeamento (proposta):

| Código | Nome | Tipo | Sistema | Mãe |
|---|---|---|---|---|
| CAB·ANA·GER | Análise de arquitetura e premissas | Análise | — | |
| CAB·LAN·CES | Lançamento do cabeamento estruturado | Lançamento | Cabeamento estruturado | |
| CAB·LAN·CFT | Lançamento de CFTV e segurança | Lançamento | CFTV e segurança | |
| CAB·MOD·GER | Modelagem de cabeamento | Modelagem | — | |
| CAB·DOC·GER | Elaboração de pranchas | Documentação | — | |
| CAB·COM·GER | Compatibilização de cabeamento | Compatibilização | — | |
| CAB·REV·GER | Revisão do projeto de cabeamento | Revisão | — | |
| CAB·EMI·GER | Emissão dos documentos de cabeamento | Emissão | — | |

Geral (proposta; itens de processo, sem disciplina técnica):

| Código | Nome | Tipo | Sistema | Mãe |
|---|---|---|---|---|
| GER·PLA·GER | Planejamento do projeto | Planejamento | — | |
| GER·RCL·GER | Reunião com o cliente | Reunião com cliente | — | |
| GER·RIN·GER | Reunião interna | Reunião interna | — | |

Total: 12 (Estrutura) + 8 (Fundações) + 18 + 15 + 12 + 10 + 8 + 8 + 3 = 94 itens, mais o `GEN`. Exemplos de variantes que a equipe pode criar depois (não fazem parte da lista inicial): "Modelagem de vigas" e "Modelagem de lajes" como variantes de `EST·MOD·SUP`.

**Nota:** a equipe conferiu a lista de Estrutura e aceitou as demais como ponto de partida (R33); ela vai ajustar na tela do dicionário depois da implantação. As linhas de marco e as etapas de terceiro (aprovação na prefeitura, validação do cliente, recebimento de documentos) ficam em `GEN`, sem horas.

## 5. Perguntas que o relatório responde (critérios de aceite)

Cada pergunta vira um teste. **Os resultados esperados (números) devem ser fornecidos pela equipe, calculados à mão ou na planilha dela**; o Claude Code monta os projetos de teste com horas conhecidas e confere que o relatório bate. Não calcule o valor esperado com o mesmo código que implementa o relatório.

| # | Pergunta | Resultado esperado (forma) |
|---|---|---|
| P1 | Em cada projeto, quais tarefas consomem mais horas? | Ranking por projeto, tarefas por horas realizadas, variantes somadas na mãe, mais `GEN` e "Horas sem tarefa" em linhas à parte |
| P2 | Quais tarefas mais estouram o planejado, em horas e em dias? Em quantos projetos aconteceu? | Ranking com estouro de horas (%), atraso em dias, nº de projetos; só tarefas concluídas por padrão; padrão "Comparar com" = linha de base atual |
| P3 | Total de horas por fase, em todos os projetos | Uma linha por fase; a soma fecha com as horas batidas no período |
| P4 | Horas de uma disciplina, por fase, em todos os projetos | Disciplina filtrada, uma linha por fase |
| P5 | Horas de uma disciplina numa fase de um projeto específico | Um número, com a lista de tarefas que o compõem |
| P6 | Horas de uma tarefa em qualquer fase (ex.: "Elaboração de pranchas") | Soma por tarefa, com abertura por fase e por projeto |
| P7 | Orçado × planejado × realizado, por tarefa e por disciplina; onde a estimativa erra mais | Três colunas e desvio %; padrão "Comparar com" = BL-00 |
| P8 | Horas médias de uma tarefa por tipo de empreendimento e por faixa de área (h/m²) | Média, mediana, nº de projetos e h/m² por grupo; projetos sem área contados à parte |
| P9 | Que percentual das horas vai para Revisão e Correção, por disciplina | Horas das linhas com tipo Revisão ou Correção ÷ horas totais da disciplina, no mesmo filtro |
| P10 | Horas de cada pessoa por tarefa e por disciplina | Visível só para coordenação e sócios |
| P11 | A média de horas de uma tarefa está subindo ou caindo ao longo dos meses? | Série temporal por semana, mês, trimestre, semestre ou ano, com média, mediana e nº de projetos por ponto |
| P12 | Quanto tempo, em média, cada disciplina leva por projeto? | Horas realizadas por disciplina por projeto (média, mediana, nº de projetos) e, ao lado, a duração real em dias. **Definição de "tempo" não fechada pela equipe: ver pontos em aberto** |
| P13 | Quanto cada profissional leva, em média, para a mesma tarefa? | Média, mediana e nº de projetos por pessoa e tarefa; visível só para coordenação e sócios (R21) |

## 6. Tela

Local: nova aba **Relatórios**. Reaproveitar o estilo do relatório por dimensão do Financeiro (agrupar por, período, filtros) e o visual dos gráficos do Painel (rosca para distribuição entre disciplinas, barras horizontais para ranking, barras agrupadas para orçado × realizado, linha para evolução, números grandes no topo).

**Visão 1 — Painel (abre primeiro).** Números grandes: Realizado (h), Orçado (h), Desvio (%), Horas sem tarefa (%). Gráficos: rosca "Horas por disciplina", barras "Tarefas que mais consomem horas" (top N), barras agrupadas "Orçado × realizado por disciplina", linha "Horas médias de uma tarefa" por unidade de tempo. Botão de **modo apresentação** e exportação de cada gráfico como imagem.

**Visão 2 — Tabela por dimensão.**

```
Agrupar por: [Tarefa ▾]   Período: [01/01/2026 – 31/12/2026]   Unidade: [Mês ▾]
Filtros: Fase · Disciplina · Projeto · Tarefa · Pessoa* · Cliente · Tipo de empreendimento
         · Faixa de área (m²) · Sistema · Tipo de atividade
         Comparar com: [Linha de base atual ▾]   [ ] Incluir em andamento
Tarefa              Projetos  Orçado  Planejado  Realizado  Desvio h  Atraso dias  Custo*
...
Fora do dicionário (GEN)
Horas sem tarefa (n %)
                                                  [Exportar Excel]  [Gráfico ▾]
* Pessoa e Custo só para quem pode (R21 e R28).
```

**Visão 3 — Ranking de estouros.** Lista "Tarefas que mais estouram", com barra de desvio de horas, atraso em dias e nº de projetos; barras para quem estoura, tom neutro para quem fica abaixo do planejado.

**Agrupar por:** tarefa, disciplina, fase, projeto, cliente, tipo de empreendimento, e (só coordenação e sócios) pessoa. Sistema e tipo de atividade também como agrupamento e filtro (atributos já preenchidos pelo dicionário). A ordem acima dos filtros é sugestão do assistente, **não discutida**.

**Editabilidade (R27):** em cada gráfico, o usuário troca o agrupamento, aplica e tira filtros, troca o tipo de gráfico quando o dado permite, escolhe 5, 10 ou 20 itens, ordena por horas, desvio ou atraso, e clica numa barra ou fatia para ver o detalhe (os projetos e linhas que compõem o número). Mostrar sempre qual **critério de data** está em uso (R31) e qual **linha de base** (R23).

### Métricas, com fórmula exata

Convenções: período e unidade de tempo conforme R30 e R31. "Tarefa" = item do dicionário; variantes somam na mãe (R10, R14). Antes de calcular média ou mediana, **some por projeto**: valor do projeto = soma das horas das linhas daquela tarefa naquele projeto (ex.: duas linhas "Modelagem" em dois blocos contam como um valor do projeto).

- **Horas realizadas** = soma das horas das sessões de trabalho ligadas, via card, às linhas daquela tarefa, cuja data de sessão cai no período. Linhas `GEN` e linhas sem código não entram nos rankings por tarefa.
- **Horas orçadas** = soma das horas por linha da **linha de base** escolhida em "Comparar com" (atual = a mais recente aprovada; original = BL-00). Tarefa que não existia naquela linha de base fica sem orçado (não vira zero).
- **Horas planejadas** = horas atribuídas na EAP atual, como na tela existente de horas por disciplina.
- **Desvio de horas (%)** = (realizado − orçado) ÷ orçado × 100. Em branco quando não há orçado ou não há linha de base.
- **Atraso em dias** = término real da linha − término previsto na linha de base escolhida, com a mesma contagem de dias já usada na tela "Realizado por linha da EAP". Para tarefa com várias linhas, usar o maior atraso por projeto; no relatório, média e mediana desses valores por projeto, com nº de projetos.
- **Nº de projetos** = projetos distintos com pelo menos uma linha da tarefa dentro do filtro e das regras de inclusão (R24).
- **Média / mediana** = média e mediana, entre projetos, do valor do projeto (acima). Sempre exibidas juntas com o nº de projetos (R32).
- **h/m²** = horas realizadas da tarefa no projeto ÷ área do projeto cadastrada. Em grupo (tipo de empreendimento ou faixa de área), média e mediana das razões por projeto. Projeto sem área sai da conta e é contado à parte.
- **% Revisão e Correção (P9)** = horas das linhas cujo tipo de atividade é Revisão ou Correção ÷ horas totais da disciplina, no mesmo filtro.
- **Horas sem tarefa** = horas de sessões sem card ou ligadas a linha sem classificação (card criado à mão, EAP antiga). **%** = horas sem tarefa ÷ total de horas do projeto no filtro.
- **Custo (R$)** = Σ horas × custo da hora da pessoa **no mês da sessão** (R29). Mês não fechado: custo da hora do último mês fechado da pessoa, valor marcado "estimado". Pessoa sem nenhum mês fechado: horas fora do custo, mostradas à parte ("+ X h sem custo"). Só para quem pode ver custo (R28).
- **Dimensão de tempo:** semana, mês, trimestre, semestre ou ano; intervalo livre.

## 7. Regras de borda

Cada regra indica a origem. As marcadas **[assistente]** são **sugestões não discutidas com a equipe**: implemente como padrão e as inclua na lista de confirmação do item 11.

- **Sessão sem card escolhido:** as horas entram em "Horas sem tarefa" (R13). A **disciplina** da sessão (já gravada nela) continua valendo, então os relatórios por disciplina fecham com o ponto; só os relatórios por tarefa e por fase perdem essas horas. [assistente, decorre de R13 e do fato de a disciplina ficar na sessão]
- **Card criado à mão, fora da EAP:** não tem linha, então vai para "Horas sem tarefa". [assistente]
- **Linha sem classificação (EAP antiga não confirmada):** entra em "Horas sem tarefa", não em `GEN`. `GEN` quer dizer "livre de propósito". [R6 e R18]
- **Herança do agrupamento:** disciplina e fase continuam sendo herdadas do agrupamento acima, como hoje. O **código do dicionário não é herdado**: cada linha tem o seu. [assistente]
- **Linha reclassificada depois de ter horas:** as horas **acompanham a classificação atual** da linha, e os relatórios mostram o novo código para todo o histórico dela. [assistente]
- **Mudança nos atributos de um item do dicionário** (tipo, sistema, disciplina): vale para todas as linhas que usam o item, inclusive histórico; o **código não muda nunca** (R8). Mudança de nome do item atualiza o nome padrão das linhas do dicionário. [assistente]
- **Item do dicionário desativado:** some das listas de projetos novos; linhas existentes e horas continuam nos relatórios (R8).
- **Linha cuja disciplina difere da disciplina do item escolhido:** avisar na EAP (como o verificador já faz com disciplina divergente do agrupamento). [assistente]
- **Projeto sem linha de base:** orçado e desvio em branco, com a marca "sem linha de base"; horas realizadas contam normalmente. [assistente]
- **Projeto em andamento / tarefa não concluída:** R24. Fora dos rankings de média e atraso por padrão; opção "Incluir em andamento" marca como parcial.
- **Marco:** não tem horas, não gera card, não entra em relatório de horas; usa `GEN`.
- **Linha de terceiro (etapa externa):** não gera card e não cobra hora (regra atual); usa `GEN`.
- **Variante cuja mãe é desativada:** continua somando na mãe; o relatório mostra a mãe como "inativa".
- **Mês não fechado e custo:** R29. **Pessoa que mudou de contratação no mês:** seguir o rateio existente (custo dividido pelos dias).

## 8. Classificação das EAPs existentes

R18: projetos em andamento têm classificação **assistida**. O sistema sugere o item do dicionário para cada linha, pelo nome, e uma conta principal confirma em lote, com prioridade para projetos de **cronograma aprovado**. Nada é classificado sem confirmação. O que não for confirmado fica como linha sem código ("Horas sem tarefa"). **Projetos concluídos ou arquivados** não são classificados e não entram nos relatórios por tarefa.

## 9. Visibilidade

- **Horas de outras pessoas e comparação entre profissionais (P10, P13):** só coordenação e sócios (R21). O projetista vê só as próprias horas.
- **Valores em reais:** só superusuário, sócio ou quem tem a permissão de ver custo (regra atual, R28). Os demais veem apenas horas; as colunas de reais não aparecem.
- **Relatórios sem nome de pessoa (por tarefa, fase, disciplina, projeto):** **assumido** que seguem a visibilidade do projeto; relatórios que cruzam todos os projetos precisam de uma regra, **não discutida** (ver item 11).
- **Gestão do dicionário e dos sistemas:** só as contas principais, com acesso total (R17); gerentes e coordenadores solicitam.

## 10. Fora de escopo

- Relatórios de portfólio e prazos (projetos iniciados, concluídos, atrasados, previsão de entrega): é do cronograma.
- Capacidade e carga da equipe (quantos projetos aguentamos, gargalos, sobrecarga): é do pool de recursos, já definido à parte.
- Sequência e dependência entre disciplinas.
- Causa do atraso (cliente, arquitetura, produção) e retrabalho por **origem da demanda**: o campo origem hoje está vazio e não será preenchido nesta versão.
- **Localização** (R11).
- Previsão e projeção (30, 60, 90 dias).
- Arquivo de PowerPoint pronto (R26).
- Classificação de projetos concluídos ou arquivados (R18).
- Novos tipos de atividade; o catálogo de 17 continua como está.

## 11. Pontos em aberto

1. **Mapeamento técnico de "conta principal"** (R17). → Resolvido no spec do dicionário: superusuário ou sócio ativo.
2. **Fundações como disciplina** (R35). → Conferido na produção: `FUN` existe.
3. **Disciplinas além de Estrutura.** → Conferido na produção (catálogo v2); ajustes no spec do dicionário, §3.
4. **Definição de "tempo" em P12:** horas realizadas por projeto, duração real em dias, ou as duas.
5. **Faixas de área** (P8): limites em m², configuráveis; a equipe não fixou valores.
6. **Visibilidade dos relatórios que cruzam todos os projetos** (sugestão: coordenação, sócios e contas principais; projetista só vê os projetos de que participa).
7. **Salvar visão com nome** (R27): entra? pessoal ou compartilhada?
8. **Custo de PJ e freelancer pagos por entrega:** como entram no custo dos relatórios; fonte do custo da hora.
9. **Regras de borda marcadas [assistente]** do item 7: confirmar.
10. **Como a identidade `ATV-xxxxx` é gerada** (informativo).
11. **Resultados esperados dos testes** (item 5): a equipe fornece os números calculados à mão.
12. **Regra de variantes e código** (R34): formato final do sufixo.
