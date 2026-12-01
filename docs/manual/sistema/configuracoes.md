---
titulo: Configurações (administração)
descricao: Central de administração — usuários, permissões, parâmetros de folha, projetos, licitações, funil, avisos e dados da empresa, além do status das integrações.
resumo: Hub administrativo com cadastros e parâmetros do sistema (usuários, permissões, encargos, documentos/inputs padrão, feriados, licitações, funil) e o status das integrações on-premise (SMTP/push).
tags: [configurações, administração, usuários, permissões, encargos, feriados, licitações, funil, avisos, agendamento, integrações, empresa, timbrado]
palavras-chave: [disciplinas e nomenclatura, pasta dos arquivos, configurações, administração, usuários, permissões, matriz, encargos, inss, irrf, feriados, modalidades, habilitação, funil, aviso geral, agendar aviso, reler aviso, aviso agendado, comunicado programado, smtp, push, dados da empresa, razão social, cnpj, logo, logo da empresa, timbrado, cabeçalho do pdf, sinônimo de sigla, transferir sigla]
sinonimos: [admin, ajustes do sistema, parâmetros, settings]
---

# Configurações (administração)

## Objetivo

Reunir a **administração do sistema** — cadastros, parâmetros e comunicados — em um só
lugar.

## Como acessar

- Menu → **Configurações** (`/configuracoes`). Restrito a **admin, supervisor e
  administrativo**.

## O que há aqui

### Usuários & Acesso
- **Usuários** — cadastrar, editar e desativar. Para senha, no menu da pessoa (botão `⋯` ou
  clique direito):
  - **Enviar link de nova senha** — a pessoa recebe por e-mail um link (vale 1 hora, uma vez) e
    escolhe a senha nova; a atual continua valendo até ela usar o link. Dá para mandar a vários
    de uma vez pela seleção. Fica desabilitado para conta desativada ou com acesso encerrado, e
    quando o e-mail do sistema não está configurado.
  - **Gerar senha temporária** — para quem perdeu o acesso ao e-mail: troca a senha na hora e
    mostra a temporária para você repassar; no próximo login a pessoa cria a dela.
  - A senha de um **superusuário** só pode ser mexida por outro superusuário.
- **Permissões** — **matriz de acesso por perfil** (recurso × ação). Após editar,
  o sistema recarrega as permissões do perfil.

### Financeiro
- **Encargos da folha** — faixas de **INSS** e **IRRF** usadas no holerite.

### Projetos & Operação
- **Disciplinas e nomenclatura** — a tela única do catálogo: disciplinas (com sub-disciplinas,
  ícone e categoria), fases, tipos, formatos de folha e o padrão de nome de arquivo, versão por
  versão: ver
  [Montar uma versão do padrão](#montar-uma-versão-do-padrão-de-nomenclatura). Pelo botão
  **Versões** do topo se criam e se publicam as versões. Uma versão publicada é **imutável**;
  corrigi-la é publicar uma versão nova. Ao publicar, ela passa a ser a "vigente": todo projeto
  novo nasce nela; publicar não muda projeto já existente. Publicar avisa (sem bloquear) quando uma
  sigla já significou outra coisa numa versão anterior.
- **Documentos padrão** — modelo do Estúdio usado por padrão em cada fonte.
- **Inputs padrão** — perguntas padrão por disciplina no link do cliente.
- **Modelos de formulário** — monte o formulário de briefing do cliente como num editor de
  formulários: tipos de pergunta (texto curto, parágrafo, sim/não, escolha única, lista suspensa,
  caixas de marcação, caixa de ciência), **arrastar para reordenar** seções, perguntas e opções,
  perguntas obrigatórias e **pré-visualização**. Em cada seção, escolha no catálogo as **disciplinas**
  a que ela pertence (sem nenhuma, aparece em todos os projetos). Cada projeto usa um modelo: o escolhido na aba
  Inputs, senão o **padrão do cliente** (na ficha do cliente, cartão **Formulário de briefing**),
  senão o **padrão do sistema**; crie um por perfil de cliente (**Duplicar** copia as perguntas).
  **Pergunta condicional:** abra a pergunta e ligue "Mostrar só quando outra pergunta tiver certa
  resposta" — vale para perguntas de escolha que vêm antes; escondida, a pergunta não é exigida e a
  resposta já dada fica guardada. **Renomear uma opção** leva junto as respostas já dadas (o aviso ao
  salvar diz quantas). Regras: a pergunta já existente só troca de tipo por um parecido; o modelo
  **arquiva** em vez de excluir; o padrão não arquiva.
- **Portal do cliente** — liga e desliga o **resumo diário por e-mail**: às 7h, cada conta do portal recebe um
  e-mail por projeto que andou no dia anterior (pranchas compartilhadas, liberadas para obra, fases concluídas); dia
  sem novidade não manda nada. Vem ligado. Ao religar, o primeiro resumo é o do próprio dia (sai no dia seguinte) —
  nada do período desligado é enviado. O texto do e-mail fica em **Modelos de e-mail** ("Resumo diário do portal").
- **Feriados** — calendário (ponto, escala, banco de horas, cronograma). Em **Quando**, escolha **Um dia**,
  **Período (recesso)** ou **Todo ano (data fixa)**. O recesso cria um dia não útil para cada data de **De** a
  **Até** (fins de semana inclusive, até 62 dias). Feriado que já está no meio, como o Natal, fica como está. Na
  lista, o recesso aparece numa linha só ("23/12 a 02/01") e sai inteiro pela lixeira. Recesso não é feriado legal:
  não muda o **Nº dia útil** dos vencimentos (salário) nem a regra de início de férias CLT.
- **Modalidades de licitação** — lista usada no cadastro de licitações.
- **Parâmetros de licitação** — prazos de recurso, limite de aditivo, modo PNCP/reajuste,
  alertas.
- **Checklist de habilitação** — modelos de exigências para licitações.
- **Etapas do funil** — estágios do pipeline comercial (criar/editar/ativar/desativar).

### Sistema
- **Empresa** — **razão social**, **CNPJ**, **endereço** e **logo** da empresa. Esses dados
  formam o **timbrado** (cabeçalho) dos PDFs que saem do sistema: o **holerite** da Folha CLT
  e o **recibo** de pagamento de projetista.
  - **Logo:** PNG ou JPG de até **4 MB**; o sistema reduz para no máximo **600px** de lado.
    Prefira fundo transparente ou branco. **Remover** e depois **Salvar** tira o logo do timbrado.
  - Enquanto a razão social não for preenchida, os PDFs saem **sem timbrado**.
  - A mudança vale para os PDFs baixados **a partir de agora** — inclusive de holerites e
    recibos antigos, porque o timbrado é montado na hora do download. O texto assinado do
    recibo **não muda**: o timbrado fica fora dele.
- **Aviso geral** — **saiu de Configurações**: fica em **Avisos** no menu lateral (`/avisos`),
  e quem tinha permissão de enviar continua tendo (endereços antigos redirecionam). Ali se envia
  um comunicado (**modal em tela cheia + sino/push** e, se quiser, **e-mail**) para todos, por
  categoria de perfil ou por nome. Pode **exigir confirmação de leitura** e levar uma **imagem**.
  - **Formatação da mensagem** — a barra acima do campo escreve **negrito**, *itálico*,
    **títulos** (dois tamanhos) e **listas**; dá para digitar a marcação direto
    (`**negrito**`, `_itálico_`, `# título`, `- lista`). A formatação aparece no modal, no
    detalhe do aviso e no e-mail. No **sino** e no **push do sistema** o texto chega sem
    formatação, porque essas telas não a exibem.
  - **Imagem** — reduzida sozinha para no máximo **1600px** de lado maior, **sem cortar**.
    O ideal é **paisagem, ~1600×900px**. Quando o aviso tem imagem, o modal abre **largo**,
    e clicar na imagem a abre em **tamanho original** numa aba nova.
  - **Agendar envio** — em vez de disparar na hora, escolha data e hora (até **90 dias**).
    O aviso fica na aba **Agendados** e pode ser **cancelado** enquanto não disparar.
    Os destinatários são apurados **no momento do envio** — quem entrar na equipe até lá
    também recebe.
  - A aba **Enviados** mostra o registro com **quantos confirmaram** a leitura.
  - A aba **Recebidos** é a mesma de todo mundo: os avisos que **você** recebeu, para reler
    (ver [Notificações](../comunicacao/notificacoes.md#avisos-gerais-recebidos)).

### Integrações (somente leitura)
- **E-mail (SMTP)** e **Web Push (VAPID)** mostram se estão **configurados**. O sistema é
  **on-premise**: serviços rodam no próprio servidor e são definidos por **variáveis de
  ambiente** — não há integrações SaaS externas.

## Montar uma versão do padrão de nomenclatura

A tela é **Configurações → Disciplinas e nomenclatura**. Ela abre na versão mais nova; para
trocar, use a **lista de versões** no topo (mais nova primeiro, com "rascunho" e "vigente"). As
abas **Disciplinas**, **Fases**, **Tipos de documento** e **Formatos de folha** separam o catálogo, e a busca encontra
por nome, sigla ou sinônimo. Ela mostra a versão como na planilha da gestão: cada **CARD**
(disciplina que abre card no projeto, com projetista, prazo e pagamento) com as suas **SUBs**
(etiqueta do documento, lida do nome do arquivo), a sigla de cada um, e as fases e tipos. Ao
lado de cada linha aparece o que mudou em relação à versão anterior ("novo na v2", "sigla nova
(era SPD)"), e embaixo o que **saiu**.

**Importar a planilha** (botão no topo do catálogo), em .xlsx ou .csv, uma linha por item:
- `Nome · Sigla · CARD` — disciplina; a sigla pode faltar quando o card tem subs;
- `Nome · Sigla · SUB` — sub-disciplina do CARD mais próximo acima dela;
- linha só com o nome é título de grupo (só organiza).

Antes de gravar, o sistema mostra a **prévia** e nada é salvo até você clicar em **Aplicar**:
- cada linha é ligada ao cadastro pela **sigla** e, sem sigla, pelo **nome** (sem acento, sem
  "GERAL", sem o que está entre parênteses). Nome diferente **não renomeia** o cadastro;
- nome só **parecido** (ex.: "Prevenção de Incêndio" × "Incêndio (PPCI)") vira uma ligação para
  você confirmar;
- o que está na versão e **não está na planilha sai** dela (continua nas versões anteriores);
- se uma sigla da planilha já é de outro item na versão, **a planilha manda**: a sigla deixa de
  valer no outro item a partir da versão (aparece em "Consequências");
- dá para **desmarcar** qualquer mudança; desmarcar um card novo tira junto as subs dele;
- sigla com acento é gravada sem (ORÇ → ORC), e linhas que valem conferir aparecem no topo.

Aplicar grava tudo de uma vez (ou nada, se algo falhar). Importar a mesma planilha de novo não
muda nada. Se a versão já está **publicada**, a mudança vale também para os projetos que a
seguem — para não afetá-los, crie uma versão nova.

**Ajustes avulsos**, no mesmo catálogo: **+ Disciplina**, **+** numa linha de card (nova
sub-disciplina), **Siglas nesta versão** (ícone de etiqueta: a sigla oficial e os sinônimos do
item nesta versão; o que mudar vale desta versão em diante e as anteriores ficam como estão) e
**Tirar da versão**. Na lista, a sigla oficial tem borda cheia e os **sinônimos**, borda tracejada.

Se a sigla que você digitou já tem dono na versão, o diálogo mostra **de quem** e se ela é a
**oficial** ou um **sinônimo** dele, antes de salvar. **Tirar de … e adicionar** (ou **salvar**)
passa a sigla para cá a partir desta versão; nas anteriores ela continua com o dono antigo. Quando
ela é a sigla oficial do outro item, marque **Entendi**: ele fica sem sigla nesta versão até você
dar outra.

**Voltar para a versão** (na lista "Saem") mostra as siglas que o item tinha; só as marcadas
voltam com ele.

Cada linha tem o botão **⋯** (ou o botão direito do mouse, com as mesmas ações): **Siglas nesta
versão**, **Adicionar sub-disciplina** (nos cards), **Editar cadastro** e **Tirar da versão**.
Quem só pode editar o cadastro (sem gerir a configuração) vê o lápis direto na linha, sem o ⋯.
**Editar cadastro** (o lápis) mexe só no que vale para todas as versões — nada de sigla ou de
versão:
- **disciplina:** nome (os projetos que já usam o nome seguem junto), categoria, ícone,
  numeração por faixa (quando a versão numera por faixa) e a **Pasta dos arquivos**, que é o
  nome da pasta e o prefixo dos arquivos no servidor. A pasta só pode mudar enquanto **nenhum
  projeto usa** a disciplina; depois disso o campo fica travado e diz quantos projetos usam,
  porque mudar separaria os arquivos em duas pastas;
- **sub-disciplina, fase e tipo:** só o nome.

O botão **Salvar** do lápis só fica ativo depois que algum campo muda.

**Mudanças de validade e de sigla** só acontecem dentro de uma versão: o item entra, sai ou
volta ("Voltar para a versão"), ou ganha sigla nova **a partir** daquela versão — nunca por um
campo solto de "Vale a partir da / Até a". Sair e voltar **não mexem nas siglas** dele, e salvar o
lápis para trocar ícone, nome ou categoria também não. A numeração por faixa (4000–4999) só
aparece para disciplinas que valem em alguma versão numerada por faixa (a v1).

## Lente "Todas as versões" e Formatos de folha

No topo da tela, a **lista de versões** tem como primeiro item **Todas as versões**: o **cadastro
inteiro**, com as disciplinas arquivadas (interruptor **Arquivadas**) e o que cada item tem de
fixo, sem olhar uma versão só. Cada linha mostra:
- **Existe em** — as versões em que o item vale ("v1 em diante", "só v1", "a partir da v2"); numa
  sub, já descontado o que o card dela permite;
- **Siglas (todas as versões)** — a oficial e os sinônimos, com a versão ao lado quando ela é
  diferente da do item ("ESG só v1"). Clicar nas siglas abre o **histórico**, só para leitura;
  mudar sigla é dentro de uma versão (o histórico tem o link **abrir a vN**);
- **Em uso** — quantos projetos usam a disciplina (clique para ver a lista de projetos); nas fases,
  quantas etapas de disciplina.

O menu **⋯** (ou botão direito) da lente Todas tem **Editar cadastro**, **Abrir na vN**,
**Subir/Descer** (a ordem dentro da categoria, só com a busca vazia), **Arquivar/Desarquivar** e
**Excluir**. Excluir só vale para o que nada usa — em uso, o item fica esmaecido dizendo o que o
prende (projetos, documentos, etapas ou registros de outras áreas, como propostas, normas e
modelos ou tarefas da EAP); arquive. Disciplinas e sub-disciplinas têm caixa de
seleção para **arquivar, desarquivar ou excluir várias de uma vez**. O lápis ao lado do nome de
uma categoria **renomeia a categoria** em todas as disciplinas dela.

**+ Disciplina** (ou **+ Fase**, **+ Tipo**) na lente Todas pergunta **a partir de qual versão**
o item passa a existir (a mais nova já vem marcada) e mostra o conflito de sigla dessa versão
antes de salvar. Escolher uma versão **publicada** avisa que o item passa a valer também nos
projetos que a seguem.

A aba **Formatos de folha** (A1, A3…) está nas duas lentes e **não depende de versão**: não tem
seletor de versão, só a lista e o formulário de um formato novo. As opções **exigir nomenclatura**
e **exigir fase**, para todos os projetos, ficam na página **Versões**.

## Menu de ações e seleção em lote

Em **Usuários** e em **Disciplinas e nomenclatura**, o botão direito numa linha (ou o botão **⋯**)
abre as ações dela, e a caixa de seleção permite agir em várias de uma vez:

- **Usuários:** desativar, reativar e excluir (só contas desativadas e sem histórico). **Editar** e
  **Reiniciar senha** ficam esmaecidos com mais de um selecionado, porque mostram uma senha
  temporária e só valem para uma pessoa por vez.
- **Disciplinas e nomenclatura** (lente **Todas as versões**): arquivar, desarquivar e excluir
  disciplinas e sub-disciplinas. Na exclusão em lote, o que ainda está em uso fica de fora — a
  confirmação diz quantos —; arquive. **Subir/Descer** só funciona com a busca vazia.

## Permissões

- A tela é gated em **admin, supervisor, administrativo**. Algumas sub-telas têm gates
  próprios (ex.: parâmetros de licitação podem ser restritos ao admin).
- O **Financeiro da empresa é só de pessoa interna**: numa conta externa (cliente do portal), qualquer ação do
  Financeiro além de **Ver apenas o próprio extrato** fica sem efeito, mesmo marcada no perfil, como permissão
  individual ou em superusuário.

## Funcionalidades relacionadas

- [Permissões e perfis](../quick-start.md#9-perfis-de-acesso-quem-vê-o-quê) · [Folha CLT](../rh-ponto/folha-clt.md) · [Licitações](../gestao/licitacoes.md) · [Comercial](../clientes-comercial/comercial.md)

## FAQ

**Mudei o endereço da empresa. Os recibos já assinados ficam inválidos?** Não. O timbrado
fica fora do texto que o projetista assinou; o código de verificação continua batendo.

**Como reinicio a senha de um usuário?** Em **Configurações → Usuários**.

**Por que não consigo enviar um Aviso geral mesmo sendo supervisor?** O envio de avisos
pode estar restrito ao admin (ver pendência na deliberação da seção).

**Agendei um aviso e a hora passou sem enviar.** O disparo depende do serviço de tarefas do
servidor. Se ele estiver parado, o aviso continua na fila e sai assim que o serviço voltar —
nada é perdido. Verifique também se o envio não foi **cancelado** na aba Agendados.

**Dá para editar um aviso agendado?** Não. **Cancele** e crie outro com o texto corrigido.
