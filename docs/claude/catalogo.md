# Catálogo do SenaHub

> Gerado por `npm run catalogo:claude` em 03/12/2026, 15:07, commit `410775a0` (branch `dev`). Não edite à mão: rode o script de novo.

Resumo do que existe no código do SenaHub, para conversas com o Claude sem o código-fonte. Diz O QUE existe e QUEM
alcança; o COMO (regras de negócio) está no `CLAUDE.md`, no `CONTEXT.md` e no manual (`docs/manual/`).

**Como ler o acesso:** `recurso:acao` é uma permissão do perfil de acesso (lista na seção 6). `interno` = gente da
empresa; `externo` = cliente do portal. `logado` = qualquer pessoa com login. `gestor de RH` e `superusuário` são
concedidos pessoa a pessoa. Superusuário passa por tudo. Além disso, muitas telas e ações filtram os DADOS pelo que
a pessoa enxerga (projetos da equipe, disciplinas sob responsabilidade); isso não aparece aqui.

## Índice

1. Menu (56 itens)
2. Telas (217)
3. Ações do sistema (944)
4. Rotas de API (156)
5. Rotinas automáticas (28)
6. Permissões (33 recursos)
7. Modelos de dados (354 models, 126 enums)

## 1. Menu

Itens do menu lateral, por grupo. "(fora do menu)" = no ? da barra do topo ou no menu da conta.

### Topo

- Início — `/` — interno
- Meus projetos — `/portal` — externo

### Trabalho

- Projetos — `/projetos` — projetos:ver · interno
- Meu trabalho — `/projetos/meu-trabalho` — interno
- Arquivos — `/arquivos` — arquivos:ver
- Aprovações — `/aprovacoes` — uploads:validar
- Pendências — `/arquivos/pendencias` — notificacoes:gestao · interno
- Pedidos do cliente — `/arquivos/pedidos-cliente` — arquivos:alterar_status · interno
- Tarefas — `/tarefas` — interno
- Agenda — `/agenda` — interno

### Comercial

- Clientes — `/clientes` — clientes:ver
- Comercial — `/comercial` — comercial:ver

### Topo

- Chat — `/chat` — chat:usar

### RH

- Ponto — `/ponto` — interno
- Minha conta — `/minha-ficha` — interno (fora do menu)
- Minha equipe — `/rh/minha-equipe` — interno (fora do menu)
- RH — `/rh` — interno
- Pessoas — `/rh/pessoas` — rh:cadastro
- Gestão de pessoas — `/rh/gestao` — rh:cadastro ou recursos:gerir
- Cargos e departamentos — `/rh/catalogos` — rh:catalogos
- RH — admin — `/rh/admin` — rh:cadastro
- Produtividade — `/rh/produtividade` — rh:produtividade
- Pessoas Jurídicas — `/rh/pessoas-juridicas` — rh:cadastro
- Escalas — `/rh/escalas` — ponto:gerir_escalas
- Rateio de horas — `/rh/rateio` — ponto:rateio

### Financeiro

- Financeiro — `/financeiro` — financeiro:ver ou financeiro:extrato
- Planejador de caixa — `/financeiro/planejador` — financeiro:ver
- Produção — `/financeiro/folha-projetistas` — financeiro:folha_pj
- Folha CLT — `/rh/folha` — rh:folha
- Encargos da empresa — `/rh/encargos-empresa` — rh:gerir
- Doc Studio — `/documentos` — documentos:ver

### Engenharia

- Ferramentas — `/ferramentas` — ferramentas:usar
- Padrões Técnicos — `/engenharia/padroes` — biblioteca_tecnica:ver
- Normas Técnicas — `/engenharia/normas` — biblioteca_tecnica:ver
- Referências Técnicas — `/engenharia/referencias` — biblioteca_tecnica:ver
- Engenharia de Custos — `/custos` — custos:ver

### Gestão

- Planejamento — `/planejamento` — planejamento:ver
- Modelos de EAP — `/planejamento/modelos` — planejamento:ver
- Recursos — `/recursos` — recursos:ver
- Apontamentos — `/pendencias` — projetos:ver · interno
- Jurídico — `/juridico` — juridico:ver
- Certidões — `/certidoes` — certidoes:ver
- Acessos — `/acessos` — acessos:ver · interno
- Licitações — `/licitacoes` — licitacoes:ver
- Qualidade — `/qualidade` — qualidade:ver
- Patrimônio — `/patrimonio` — patrimonio:ver
- TI — `/patrimonio/ti` — patrimonio:ti
- Suporte — `/suporte` — todos
- Avisos — `/avisos` — todos

### Sistema

- Preferências — `/preferencias` — interno (fora do menu)
- Configurações — `/configuracoes` — configuracoes:gerir
- Auditoria — `/auditoria` — auditoria:ver
- Uso por seção — `/auditoria/uso` — auditoria:ver

### Topo

- Guias de uso — `/guias` — interno (fora do menu)
- Treinamentos — `/guias/treinamentos` — interno (fora do menu)
- Ajuda — `/ajuda` — todos (fora do menu)

## 2. Telas

Toda página do sistema: rota, título e o que ela exige (somando o que os layouts acima dela exigem).

### /

- `/` — (título dinâmico) — logado

### /a

- `/a/proposta/[token]` — (título dinâmico) — sem gate próprio

### /acessos

- `/acessos` — Acessos e Credenciais — logado · acessos:ver
- `/acessos/auditoria` — Histórico do cofre de acessos — logado · acessos:auditoria
- `/acessos/categorias` — Categorias de acesso — logado · acessos:categorias

### /agenda

- `/agenda` — Agenda — logado · interno

### /ajuda

- `/ajuda` — Ajuda — logado
- `/ajuda/[...slug]` — (título dinâmico) — logado

### /aprovacoes

- `/aprovacoes` — Aprovações — logado

### /arquivos

- `/arquivos` — Arquivos — logado · arquivos:ver
- `/arquivos/pedidos-cliente` — Pedidos do cliente — logado
- `/arquivos/pedidos-cliente/[id]` — Pedido do cliente — logado
- `/arquivos/pendencias` — Pendências documentais — logado

### /assinar-holerite

- `/assinar-holerite` — Assinar holerite — sem gate próprio

### /auditoria

- `/auditoria` — Auditoria — logado · auditoria:ver
- `/auditoria/uso` — Uso por seção — logado · auditoria:ver
- `/auditoria/uso/[secao]` — Uso da seção — logado · auditoria:ver

### /avisos

- `/avisos` — Avisos — logado
- `/avisos/[id]` — Detalhe do aviso — logado · avisos:enviar

### /certidoes

- `/certidoes` — Certidões — logado · certidoes:ver

### /chat

- `/chat` — Chat — logado · chat:usar

### /clientes

- `/clientes` — Clientes — logado · clientes:ver
- `/clientes/[id]` — Cliente — logado · clientes:ver

### /comercial

- `/comercial` — Comercial — logado · comercial:ver
- `/comercial/[id]` — Lead — logado · comercial:ver
- `/comercial/campanhas` — Campanhas — logado · comercial:ver · comercial:gerir
- `/comercial/configuracoes` — Configurações do Comercial — logado · comercial:ver · comercial:gerir
- `/comercial/follow-ups` — Follow-ups — logado · comercial:ver
- `/comercial/funil` — Funil comercial — logado · comercial:ver
- `/comercial/guia` — (título dinâmico) — logado · comercial:ver
- `/comercial/importar` — Importar — Comercial — logado · comercial:ver · comercial:gerir
- `/comercial/inteligencia` — Inteligência Comercial — logado · comercial:ver
- `/comercial/modelos` — Modelos de proposta — logado · comercial:ver · comercial:modelos
- `/comercial/negociacoes` — (título dinâmico) — logado · comercial:ver
- `/comercial/parceiros` — Parceiros — logado · comercial:ver · comercial:gerir
- `/comercial/propostas` — Propostas — logado · comercial:ver
- `/comercial/propostas/[id]` — Proposta — logado · comercial:ver
- `/comercial/propostas/[id]/compor` — Compor proposta — logado · comercial:ver · comercial:gerir
- `/comercial/propostas/[id]/previa` — Prévia da proposta — logado · comercial:ver
- `/comercial/prospeccao` — (título dinâmico) — logado · comercial:ver
- `/comercial/tabelas` — Tabelas de preço — logado · comercial:ver · comercial:gerir

### /configuracoes

- `/configuracoes` — Configurações — logado · configuracoes:gerir
- `/configuracoes/avisos` — (título dinâmico) — logado
- `/configuracoes/avisos/[id]` — (título dinâmico) — logado
- `/configuracoes/disciplinas` — (título dinâmico) — logado
- `/configuracoes/documentos` — Documentos padrão — logado · documentos:gerir
- `/configuracoes/emails` — Modelos de e-mail — logado · configuracoes:gerir
- `/configuracoes/empresa` — Dados da empresa — logado · configuracoes:gerir
- `/configuracoes/encargos` — Encargos da folha — logado · gestor de RH
- `/configuracoes/extensoes` — Extensões de arquivo — logado · configuracoes:gerir
- `/configuracoes/feriados` — Feriados — logado · gestor de RH
- `/configuracoes/funil-etapas` — Etapas do funil — logado · comercial:gerir
- `/configuracoes/habilitacao` — Checklist de habilitação — logado · licitacoes:gerir
- `/configuracoes/inputs` — Inputs padrão — logado · configuracoes:gerir
- `/configuracoes/inputs/modelos` — Modelos de formulário — logado · configuracoes:gerir
- `/configuracoes/inputs/modelos/[id]` — Editar modelo de formulário — logado · configuracoes:gerir
- `/configuracoes/licitacoes` — Licitações — Configurações — logado · configuracoes:licitacoes
- `/configuracoes/lista-mestre` — (título dinâmico) — logado
- `/configuracoes/modalidades` — Modalidades de licitação — logado · licitacoes:gerir
- `/configuracoes/nomenclatura` — (título dinâmico) — logado
- `/configuracoes/nomenclatura/[lente]` — Disciplinas e nomenclatura — logado
- `/configuracoes/nomenclatura/versoes` — Versões da nomenclatura — logado · configuracoes:gerir
- `/configuracoes/perfis` — Perfis de acesso — logado · superusuário
- `/configuracoes/perfis/[id]` — Perfil de acesso — logado · superusuário
- `/configuracoes/permissoes` — Piso de sócio — logado · gestor de RH
- `/configuracoes/portal` — Portal do cliente — Configurações — logado · configuracoes:gerir
- `/configuracoes/tipos-empreendimento` — Tipos de empreendimento — logado · projetos:gerir
- `/configuracoes/usuarios` — Usuários — logado · usuarios:gerir

### /custos

- `/custos` — Engenharia de Custos — logado · custos:ver
- `/custos/[id]` — Orçamento — Engenharia de Custos — logado · custos:ver
- `/custos/[id]/caderno-print` — (título dinâmico) — logado · custos:ver
- `/custos/[id]/print` — (título dinâmico) — logado · custos:ver
- `/custos/bancos` — Bancos — Engenharia de Custos — logado · custos:ver
- `/custos/composicoes/[id]` — Composição — Engenharia de Custos — logado · custos:ver
- `/custos/cotacoes` — Cotações — Engenharia de Custos — logado · custos:cotacao
- `/custos/cotacoes/[id]` — RFQ — Engenharia de Custos — logado · custos:cotacao
- `/custos/fornecedores` — Fornecedores — Engenharia de Custos — logado · custos:cotacao

### /documentos

- `/documentos` — Documentos — logado · documentos:ver
- `/documentos/[id]` — Editor de documento — logado · documentos:gerir
- `/documentos/[id]/preview` — Preview do documento — logado · documentos:ver
- `/documentos/carimbos` — Carimbos de prancha — logado · documentos:gerir
- `/documentos/datasets` — Datasets de documentos — logado · documentos:gerir
- `/documentos/gerados` — Documentos gerados — logado · documentos:ver
- `/documentos/gerados/[id]` — Documento gerado — logado · documentos:ver

### /engenharia

- `/engenharia/normas` — Normas Técnicas — logado · biblioteca_tecnica:ver
- `/engenharia/padroes` — Padrões Técnicos — logado · biblioteca_tecnica:ver
- `/engenharia/referencias` — Referências Técnicas — logado · biblioteca_tecnica:ver

### /ferramentas

- `/ferramentas` — Ferramentas de Engenharia — logado · ferramentas:usar
- `/ferramentas/[key]` — (título dinâmico) — logado · ferramentas:usar

### /financeiro

- `/financeiro` — Financeiro — logado
- `/financeiro/aprovacoes` — Aprovações financeiras — logado · financeiro:aprovar
- `/financeiro/balanco` — Balanço — logado · financeiro:resultados
- `/financeiro/cadastros` — Cadastros financeiros — logado · financeiro:gerir
- `/financeiro/caixinhas` — Caixinhas — logado
- `/financeiro/cartoes` — Cartões de crédito — logado
- `/financeiro/cartoes/[id]` — Fatura do cartão — logado
- `/financeiro/cenarios` — Cenários salvos — logado
- `/financeiro/conciliacao` — Conciliação bancária — logado · financeiro:conciliar
- `/financeiro/configuracoes` — Configurações financeiras — logado · financeiro:gerir
- `/financeiro/contabil` — Integração contábil — logado · financeiro:fechar
- `/financeiro/contas` — Contas — logado · financeiro:ver
- `/financeiro/contas-a-pagar` — (título dinâmico) — logado
- `/financeiro/contas-a-receber` — (título dinâmico) — logado
- `/financeiro/dfc` — DFC — logado · financeiro:resultados
- `/financeiro/distribuicao` — Regras de distribuição — logado
- `/financeiro/documentos` — Documentos financeiros — logado · financeiro:ver
- `/financeiro/extrato` — Extrato por conta — logado · financeiro:ver
- `/financeiro/fechamento` — Fechamento mensal — logado · financeiro:fechar
- `/financeiro/fluxo-caixa` — Fluxo de caixa — logado · financeiro:ver
- `/financeiro/folha-projetistas` — Produção — logado · financeiro:folha_pj
- `/financeiro/importar` — Importar planilha — logado · financeiro:conciliar
- `/financeiro/indicadores` — Indicadores — logado · financeiro:resultados
- `/financeiro/investimentos` — Investimentos — logado
- `/financeiro/investimentos/[id]` — Investimento — logado
- `/financeiro/lancamentos` — Lançamentos de caixa — logado · financeiro:ver
- `/financeiro/orcamento` — Orçamento anual — logado · financeiro:ver
- `/financeiro/planejador` — Planejador de caixa — logado
- `/financeiro/planejamento` — Pagamentos em lote — logado · financeiro:gerir
- `/financeiro/planejamento/[id]` — Cenário de planejamento — logado · financeiro:gerir
- `/financeiro/regras` — Regras de preenchimento — logado
- `/financeiro/relatorio-dimensao` — Relatório por dimensão — logado · financeiro:resultados
- `/financeiro/relatorios` — Relatórios — logado · financeiro:resultados
- `/financeiro/rentabilidade` — Rentabilidade por projeto — logado · financeiro:resultados

### /guias

- `/guias` — Guias de uso — logado · interno
- `/guias/[setor]` — (título dinâmico) — logado · interno
- `/guias/treinamentos` — Treinamentos — logado · interno
- `/guias/treinamentos/[id]` — (título dinâmico) — logado · interno
- `/guias/treinamentos/engajamento` — Engajamento — Treinamentos — logado · interno
- `/guias/treinamentos/engajamento/pessoa/[userId]` — Treinamentos da pessoa — logado · interno
- `/guias/treinamentos/engajamento/video/[id]` — Engajamento do vídeo — logado · interno
- `/guias/treinamentos/gerenciar` — Gerenciar treinamentos — logado · interno

### /juridico

- `/juridico` — Jurídico — logado · juridico:ver

### /licitacoes

- `/licitacoes` — Licitações — logado · licitacoes:ver
- `/licitacoes/[id]` — Licitação — logado · licitacoes:ver
- `/licitacoes/[id]/processo` — Processo da Licitação — logado · licitacoes:ver
- `/licitacoes/sancoes` — Sanções — logado · licitacoes:ver

### /login

- `/login` — Entrar — sem gate próprio

### /minha-escala

- `/minha-escala` — (título dinâmico) — logado

### /minha-ficha

- `/minha-ficha` — Minha conta — logado

### /notificacoes

- `/notificacoes` — Notificações — logado

### /p

- `/p/aceite/[token]` — (título dinâmico) — sem gate próprio
- `/p/arquivos/[token]` — (título dinâmico) — sem gate próprio
- `/p/assinar/[token]` — (título dinâmico) — sem gate próprio
- `/p/certidoes/[token]` — (título dinâmico) — sem gate próprio
- `/p/inputs/[token]` — (título dinâmico) — sem gate próprio

### /patrimonio

- `/patrimonio` — Patrimônio — logado · patrimonio:ver
- `/patrimonio/ti` — Gerenciamento de TI — logado · patrimonio:ti
- `/patrimonio/ti/[id]` — Relatório da máquina — TI — logado · patrimonio:ti

### /pendencias

- `/pendencias` — Apontamentos — logado · arquivos:ver

### /planejamento

- `/planejamento` — Planejamento — logado · planejamento:ver
- `/planejamento/[projetoId]` — Planejamento do projeto — logado · planejamento:ver
- `/planejamento/[projetoId]/print` — (título dinâmico) — logado · planejamento:ver
- `/planejamento/cronograma` — Planejamento geral — logado · recursos:ver
- `/planejamento/modelos` — Modelos de EAP — logado · planejamento:ver
- `/planejamento/modelos/[id]` — Modelo de EAP — logado · planejamento:ver

### /ponto

- `/ponto` — Ponto — logado · interno
- `/ponto/espelho` — Espelho de ponto — logado · interno
- `/ponto/horas` — Minhas horas — logado · interno

### /portal

- `/portal` — Meus projetos — logado
- `/portal/[projetoId]` — Projeto — logado
- `/portal/[projetoId]/briefing` — Briefing do projeto — logado
- `/portal/[projetoId]/modelo` — Modelo 3D — logado
- `/portal/[projetoId]/prancha/[uploadId]` — Prancha — logado

### /preferencias

- `/preferencias` — Preferências — logado

### /projetos

- `/projetos` — Projetos — logado · projetos:ver
- `/projetos/[id]` — (título dinâmico) — logado · projetos:ver
- `/projetos/[id]/arquivos` — Arquivos — logado · projetos:ver
- `/projetos/[id]/arquivos/[uploadId]/comparar` — Comparar revisões — logado · projetos:ver
- `/projetos/[id]/arquivos/[uploadId]/visualizar` — Visualizar prancha — logado · projetos:ver
- `/projetos/[id]/arts` — ARTs — projeto — logado · projetos:ver · projetos:arts
- `/projetos/[id]/cliente` — Cliente — projeto — logado · projetos:ver · interno
- `/projetos/[id]/cliente/ata/[reuniaoId]` — Ata de reunião — projeto — logado · projetos:ver · interno
- `/projetos/[id]/coordenacao` — Coordenação — logado · projetos:ver · coordenacao:ver
- `/projetos/[id]/coordenacao/sobreposicao` — Sobreposição 2D — logado · projetos:ver · coordenacao:ver
- `/projetos/[id]/custos` — Custos — logado · projetos:ver · custos:ver
- `/projetos/[id]/diario` — Diário — projeto — logado · projetos:ver · projetos:diario
- `/projetos/[id]/disciplinas` — Disciplinas — projeto — logado · projetos:ver
- `/projetos/[id]/eap` — EAP — projeto — logado · projetos:ver · planejamento:ver
- `/projetos/[id]/estudos` — Estudos — projeto — logado · projetos:ver · interno · ferramentas:usar
- `/projetos/[id]/estudos/[estudoId]` — Estudo — projeto — logado · projetos:ver · interno · ferramentas:usar
- `/projetos/[id]/financeiro` — Financeiro — Projeto — logado · projetos:ver
- `/projetos/[id]/historico` — Histórico — logado · projetos:ver
- `/projetos/[id]/inputs` — Inputs — Projeto — logado · projetos:ver
- `/projetos/[id]/lista-mestre` — (título dinâmico) — logado · projetos:ver
- `/projetos/[id]/problemas` — Problemas — projeto — logado · projetos:ver · interno · arquivos:ver
- `/projetos/[id]/resultados` — Resultados — projeto — logado · projetos:ver
- `/projetos/[id]/servicos` — Serviços terceirizados — logado · projetos:ver · projetos:servicos
- `/projetos/mensagens-cliente` — Mensagens de clientes — logado · interno
- `/projetos/meu-trabalho` — Meu trabalho — logado · projetos:ver

### /qualidade

- `/qualidade` — Qualidade — logado · qualidade:ver

### /recursos

- `/recursos` — Recursos — logado · recursos:ver
- `/recursos/parceiros` — Parceiros externos — logado · recursos:ver
- `/recursos/por-pessoa` — Recursos por pessoa — logado · recursos:ver

### /redefinir-senha

- `/redefinir-senha` — Nova senha — sem gate próprio

### /rh

- `/rh` — RH — logado · interno
- `/rh/admin` — RH — administração — logado · gestor de RH
- `/rh/catalogos` — Cargos e departamentos — logado · rh:catalogos
- `/rh/encargos-empresa` — Encargos da empresa — logado · gestor de RH
- `/rh/escalas` — Escalas de trabalho — logado · ponto:gerir_escalas
- `/rh/folha` — Folha CLT — logado · gestor de RH
- `/rh/folha/[id]` — Folha CLT — logado · gestor de RH
- `/rh/funcionarios` — (título dinâmico) — logado
- `/rh/gestao` — Gestão de pessoas — logado
- `/rh/minha-equipe` — Minha equipe — logado · interno
- `/rh/minha-equipe/[userId]` — Liderado — logado · interno
- `/rh/pessoas` — Pessoas — logado · rh:cadastro
- `/rh/pessoas-juridicas` — Pessoas Jurídicas — logado · gestor de RH
- `/rh/pessoas/[id]` — Ficha da pessoa — logado · rh:cadastro
- `/rh/produtividade` — Produtividade — Projetistas — logado · rh:produtividade
- `/rh/rateio` — Rateio de horas — logado · ponto:rateio

### /sem-permissao

- `/sem-permissao` — Sem permissão — sem gate próprio

### /solicitar-cadastro

- `/solicitar-cadastro` — (título dinâmico) — sem gate próprio

### /suporte

- `/suporte` — Suporte — logado

### /tarefas

- `/tarefas` — Tarefas — logado · interno

### /termo

- `/termo` — Termo de Uso — sem gate próprio

### /trocar-senha

- `/trocar-senha` — Trocar senha — sem gate próprio

### /versoes

- `/versoes` — Histórico de versões — logado · interno

## 3. Ações do sistema

Tudo o que grava ou executa algo (Server Actions), por módulo e arquivo, com a permissão exigida e a primeira frase
do comentário do código. O nome da ação costuma dizer o que ela faz (`criarCliente`, `fecharMes`).

### acessos

#### `acessos/actions.ts`

- `criarCredencial` — acessos:gerir
- `atualizarCredencial` — acessos:gerir
- `gerenciarCompartilhamento` — acessos:permissoes — Substitui a política de compartilhamento inteira.
- `desativarCredencial` — acessos:gerir — Soft delete (§53) — o registro some das leituras, mas continua restaurável.
- `reativarCredencial` — acessos:gerir — Restaura um registro desativado.
- `marcarComoRevisada` — acessos:gerir — §44 — "marcar como revisada" NÃO troca a senha: declara que o portal ainda funciona, o usuário está correto e o responsável está atualizado.
- `obterDetalheCredencial` — acessos:ver — Detalhe do cadastro para o drawer.
- `obterHistoricoCredencial` — acessos:ver — §33 — histórico de uma credencial, para a aba do drawer.
- `revelarCredencial` — acessos:credencial — §25/§48 — revelar a credencial.
- `copiarCredencial` — acessos:credencial — §26 — copiar. Evento de auditoria PRÓPRIO, separado de revelar, porque a spec quer distinguir "olhou" de "levou para a área de transferência". Devolve o valor…
- `alternarFavorito` — acessos:ver — §41 — favorito é preferência individual: escreve só a linha do próprio usuário e não altera nada compartilhado.
- `criarCategoria` — acessos:categorias — Catálogo de categorias (§10/§76) Gate `acessos:categorias`, separado de `gerir`: mexer no catálogo afeta TODOS os acessos — renomear "Software" desfaz o match…
- `editarCategoria` — acessos:categorias
- `excluirCategoria` — acessos:categorias — Exclui só categoria SEM acesso usando.

### agenda

#### `agenda/actions.ts`

- `buscarAgendaHoje` — acesso conferido no corpo da função — Compromissos de hoje do usuário atual — usado pelo resumo da agenda no header.
- `criarCompromisso` — interno
- `confirmarPresenca` — interno
- `editarCompromisso` — interno
- `excluirCompromisso` — interno

### arquivos

#### `arquivos/actions.ts`

- `carregarDocumentosPorIds` — arquivos:ver — Linhas de documento por id — a visão "Selecionados" do diretório geral, que junta documentos marcados em filtros diferentes (a seleção atravessa filtro e págin…

### auth

#### `auth/actions.ts`

- `solicitarResetSenha` — acesso conferido no corpo da função — "Esqueci minha senha" (público).
- `redefinirSenhaPeloLink` — acesso conferido no corpo da função — Grava a senha nova pelo link do e-mail (público, sem sessão).
- `trocarSenha` — acesso conferido no corpo da função — Troca de senha do próprio usuário (1º acesso ou voluntária).

#### `auth/cadastro/actions.ts`

- `solicitarCadastro` — acesso conferido no corpo da função — Auto-cadastro PÚBLICO (sem sessão) — cria um pedido para o admin avaliar (E7).
- `avaliarSolicitacaoCadastro` — usuarios:gerir — Admin avalia o pedido (aprova/recusa) — NÃO cria o usuário automaticamente.

### busca

#### `busca/actions.ts`

- `buscaGlobal` — acesso conferido no corpo da função — Busca global (Ctrl+K): projetos (escopo), clientes, tarefas, lançamentos e modelos de documento (por permissão).

### certidoes

#### `certidoes/actions.ts`

- `criarCertidao` — certidoes:gerir
- `editarCertidao` — certidoes:gerir
- `excluirCertidao` — certidoes:gerir — "Excluir" arquiva (soft delete) — some da listagem/painel/alertas, mas preserva versões e auditoria.
- `restaurarCertidao` — certidoes:gerir — Reverte a exclusão (arquivamento) de uma certidão.
- `criarTipoCertidao` — certidoes:gerir — Tipos de certidão (catálogo)
- `editarTipoCertidao` — certidoes:gerir
- `excluirTipoCertidao` — certidoes:gerir
- `criarLinkCertidoes` — certidoes:gerir — Gera um link público (sem login) somente-leitura para o conjunto de certidões informado.
- `atualizarLinkCertidoes` — certidoes:gerir — Atualiza a whitelist/validade/estado de um link já existente.
- `revogarLinkCertidoes` — certidoes:gerir — Revoga (desativa) um link público na hora.
- `salvarPrazosCertidoes` — certidoes:gerir — Prazos de "Vence em breve" e dos avisos de vencimento (`prazos.ts`).

### chat

#### `chat/actions.ts`

- `enviarMensagem` — logado
- `anexarUploadDoProjeto` — logado — Anexa um arquivo JÁ existente do projeto do canal, sem reupload.
- `agendarMensagem` — logado — Agenda o envio de uma mensagem para um horário futuro (via pg-boss `startAfter`).
- `encaminharMensagem` — logado — Encaminha uma mensagem para outra conversa (DM/grupo/canal).
- `editarMensagem` — logado
- `excluirMensagem` — logado
- `reagir` — logado
- `marcarLido` — logado
- `registrarEntregas` — logado — Registra ENTREGA (recebimento) das mensagens indicadas para o usuário — chamado pelo cliente quando as mensagens chegam (socket) ou ao abrir o canal.
- `registrarAudicao` — logado — Registra que o usuário OUVIU (reproduziu) o áudio de uma mensagem.
- `infoMensagem` — logado — Detalhe de recibos de uma mensagem para o painel "Informações" (só o autor/global).
- `fixarMensagem` — logado
- `silenciarCanal` — logado
- `marcarTudoLido` — logado
- `definirStatusChat` — logado
- `criarGrupo` — chat:grupo — 2: Grupos ad-hoc
- `adicionarMembroGrupo` — logado
- `removerMembroGrupo` — logado
- `renomearGrupo` — logado
- `definirIconeGrupo` — logado — Define o ícone (emoji da galeria) do grupo.
- `criarAnotacoes` — chat:usar
- `renomearAnotacoes` — logado — Só o dono renomeia — moderação lê, mas não reorganiza o espaço de outra pessoa.
- `excluirAnotacoes` — logado — Manda um espaço de Anotações para a LIXEIRA (soft delete).
- `restaurarAnotacoes` — logado — Tira da lixeira. Vale enquanto o job de purga ainda não apagou o canal.
- `abrirDM` — chat:dm

### clientes

#### `clientes/actions.ts`

- `carregarClientesPorIds` — clientes:ver — Clientes por id — a visão "Selecionados (N)" da lista (a seleção atravessa filtro e página).
- `criarCliente` — clientes:gerir
- `editarCliente` — clientes:gerir
- `desativarCliente` — clientes:gerir
- `excluirCliente` — clientes:gerir — Exclui (soft delete, ADR-11) um cliente SEM nenhum dado — cadastro feito por engano ou duplicado vazio.
- `adicionarContato` — clientes:gerir
- `editarContato` — clientes:gerir — Edita um contato existente (F1.11, edição inline na aba Contatos).
- `mesclarClientesAction` — clientes:gerir — Funde dois clientes duplicados (F1.14).
- `buscarCandidatosDuplicata` — clientes:ver — Candidatos a duplicata (F1.13) para o alerta não bloqueante do formulário de cliente.
- `consultarCnpj` — clientes:gerir — Consulta uma fonte pública e devolve os dados para revisão no formulário, sem persistir nada.
- `buscarContatosCliente` — clientes:ver — Lê os contatos de um cliente sob demanda (F1.11) — hidrata a aba Contatos ao ser aberta.
- `reativarCliente` — clientes:gerir

### comercial

#### `comercial/actions.ts`

- `criarLead` — comercial:gerir — Leads
- `editarLead` — comercial:gerir
- `moverLead` — comercial:gerir — Drag-and-drop do Kanban (ou troca de etapa via select): muda a etapa.
- `arquivarLead` — comercial:gerir
- `adicionarNotaLead` — comercial:gerir
- `adicionarAnexoLead` — comercial:gerir — Anexa um arquivo ao lead.
- `removerAnexoLead` — comercial:gerir
- `converterLead` — comercial:gerir — Converte o lead em cliente (sem redigitação).
- `definirMeta` — comercial:gerir
- `criarEtapaFunil` — comercial:gerir
- `editarEtapaFunil` — comercial:gerir
- `alternarEtapaFunil` — comercial:gerir
- `criarTabelaPreco` — comercial:gerir
- `editarTabelaPreco` — comercial:gerir
- `criarParceiro` — comercial:gerir
- `editarParceiro` — comercial:gerir
- `arquivarParceiro` — comercial:gerir
- `reativarParceiro` — comercial:gerir
- `criarCampanha` — comercial:gerir
- `editarCampanha` — comercial:gerir
- `arquivarCampanha` — comercial:gerir
- `reativarCampanha` — comercial:gerir
- `criarProposta` — comercial:gerir — Propostas A lógica vive em `service.ts` (F1.3) — aqui ficam só sessão/permissão/Zod/auditoria e a revalidação de rota, que é a parte que depende do Next.
- `criarPropostaDeLead` — comercial:gerir — Cria uma proposta partindo de um lead.
- `prepararNegociacaoDoLead` — comercial:gerir — "Nova proposta" de um lead abre a COMPOSTA.
- `salvarProposta` — comercial:gerir — Salva itens/condições e grava versão (snapshot).
- `copiarProposta` — comercial:gerir
- `mudarStatusProposta` — comercial:gerir
- `enviarPropostaEmail` — comercial:gerir — Envia a proposta por e-mail ao cliente com o link público.
- `registrarVersaoExterna` — comercial:gerir — ACEITE: cria o projeto com as disciplinas dos itens (valores incluídos), cria os canais de chat e notifica gestores.
- `aceitarProposta` — comercial:gerir
- `moverEstagioNegociacao` — comercial:gerir — Negociação Única action que muda estágio de negociação (F2.7).
- `reabrirNegociacao` — comercial:gerir — Reabre negociação `PERDIDO`/`CANCELADO` (F5.11, ADR-10) — volta ao estágio anterior ao encerramento, achado sozinho pelo service lendo a própria timeline; esta…
- `definirDisciplinasNegociacao` — comercial:gerir — Disciplinas de interesse da negociação, pela ficha do card — substitui o conjunto (service).
- `editarNegociacao` — comercial:gerir — Dados da negociação pela ficha do card (ADR-0004) — regras em `editarNegociacao` (service).
- `alternarChecklistItem` — comercial:gerir — Alterna item do checklist SOFT (F7.6) — NUNCA valida estágio nem autoriza `moverEstagio`; a validação estrutural de que `moverEstagio`/`jornada.ts` não consult…
- `qualificarProspeccao` — comercial:gerir — Qualifica a prospecção (F2.8).
- `registrarInteracao` — comercial:gerir — Próxima Ação (F2.10) Agenda a próxima ação ANCORADA na entidade.
- `agendarProximaAcao` — comercial:gerir
- `concluirProximaAcao` — comercial:gerir
- `reagendarProximaAcao` — comercial:gerir — Meu Dia: reagendar sem sair da tela (só move `inicio`, não conclui nem registra nada).
- `definirTemperatura` — comercial:gerir — Temperatura manual (F2.12).
- `moverProspeccao` — comercial:gerir — Move a prospecção no Kanban (F2.13).
- `obterTemplatosNotas` — acesso conferido no corpo da função — Fetch templates para preencher na popover do registro manual de interação.
- `leadsDoParceiroAction` — acesso conferido no corpo da função — sinal de reativação: busca empresa por nome enquanto o usuário digita no "Novo lead".
- `buscarEmpresaParaVincularAction` — acesso conferido no corpo da função
- `buscarEmpresaParaProspeccaoRapidaAction` — acesso conferido no corpo da função — busca-enquanto-digita a empresa no fluxo rápido.
- `prospeccoesAtivasDoClienteAction` — acesso conferido no corpo da função — Demandas ativas do cliente escolhido na lista de cadastros existentes.
- `buscarContatoNaEmpresaAction` — acesso conferido no corpo da função — busca-enquanto-digita DENTRO de uma empresa já resolvida no fluxo rápido.
- `criarProspeccaoRapida` — comercial:gerir — Entrada comercial numa tela só.
- `salvarConfigComercial` — comercial:gerir — salva os 6 parâmetros de `ConfigComercial` (`config/padroes.ts`) em `ConfigSistema`, mesmo padrão de `financeiro/config`, `licitacoes/config` e `rh/encargos`:…

#### `comercial/importacao/actions.ts`

- `validarImportacaoCrm` — comercial:gerir — Dry-run
- `commitImportacaoCrm` — comercial:gerir — Commit

#### `comercial/inteligencia/actions.ts`

- `salvarFiltroInteligencia` — comercial:ver
- `excluirFiltroInteligencia` — comercial:ver

#### `comercial/proposta-composta/actions.ts`

- `criarClausula` — comercial:modelos
- `editarClausula` — comercial:modelos
- `alternarClausula` — comercial:modelos
- `criarModeloProposta` — comercial:modelos
- `editarModeloProposta` — comercial:modelos
- `alternarModeloProposta` — comercial:modelos
- `criarPropostaCompostaAction` — comercial:gerir
- `salvarPropostaCompostaAction` — comercial:gerir

#### `comercial/vinculo/actions.ts`

- `candidatosParaVinculo` — comercial:gerir · interno
- `previaDoVinculo` — comercial:gerir · interno
- `linkarProjeto` — comercial:gerir · interno
- `desfazerLinkProjeto` — comercial:gerir · interno

### configuracoes

#### `configuracoes/emails/actions.ts`

- `salvarVariante` — configuracoes:gerir — Cria ou atualiza um modelo (variante) de uma categoria de e-mail.
- `definirVarianteAtiva` — configuracoes:gerir — Liga/desliga um modelo (define quais entram no sorteio de envio).
- `excluirVariante` — configuracoes:gerir — Exclui um modelo.
- `enviarEmailTeste` — configuracoes:gerir — Envia um e-mail de teste para o próprio usuário.

#### `configuracoes/empresa/actions.ts`

- `salvarDadosEmpresa` — configuracoes:gerir — Substitui o registro inteiro (não há histórico de versões — é o timbrado atual).

### coordenacao

#### `coordenacao/actions.ts`

- `converterModelo` — coordenacao:gerir — (Re)converte um modelo IFC para Fragments.
- `definirModeloNaCompatibilizacao` — coordenacao:gerir — Tira um modelo da Compatibilização ou devolve.
- `realinharModeloIfc` — coordenacao:gerir — Realinha (desloca e, opcionalmente, gira em planta) um IFC por um vetor (dx,dy,dz) em metros e um ângulo em torno do centro do modelo, gerando uma NOVA versão…
- `lerGeorreferenciamento` — coordenacao:ver — Lê o georreferenciamento ATUAL (IfcMapConversion) de um upload — v1 = só disciplina, não recebidos.
- `gravarGeorreferenciamento` — coordenacao:gerir — Cria ou edita o IfcMapConversion — grava como NOVA VERSÃO do upload (v1 = só disciplina).
- `importarTopicoBcf` — coordenacao:gerir — Importa 1 tópico BCF como apontamento — dedup por `bcfGuid` (reimportar o mesmo .bcfzip não duplica).
- `criarApontamentoCoordenacao` — coordenacao:gerir — Cria um apontamento 3D: elementos (GUIDs) + câmera capturados no viewer.
- `editarApontamentoCoordenacao` — coordenacao:gerir — Edita título/texto (autor, enquanto aberto e sem tarefa).
- `excluirApontamentoCoordenacao` — coordenacao:gerir — Exclui um apontamento (autor, enquanto aberto e sem tarefa).
- `resolverApontamentoCoordenacao` — coordenacao:ver — Projetista/responsável marca o apontamento como resolvido; sincroniza o item de checklist.
- `reabrirApontamentoCoordenacao` — coordenacao:ver — Reabre um apontamento resolvido (volta a aberta); sincroniza o item de checklist.
- `fecharApontamentoCoordenacao` — coordenacao:gerir — Encerra o apontamento (aceita a resolução).
- `descartarApontamentoCoordenacao` — coordenacao:gerir — Descarta o apontamento (não procede).
- `enviarApontamentosCoordenacao` — coordenacao:gerir — Fecha a rodada: agrupa os apontamentos abertos (sem tarefa) do projeto em UMA tarefa, cada apontamento vira item de checklist, e notifica responsáveis das disc…
- `criarVistaCoordenacao` — coordenacao:ver — Salva a câmera + modelos visíveis + corte atuais como uma vista nomeada, compartilhada no projeto.
- `renomearVistaCoordenacao` — coordenacao:ver — Renomeia uma vista compartilhada (autor ou perfil global), preservando seu conteúdo.
- `excluirVistaCoordenacao` — coordenacao:ver — Exclui uma vista salva (autor ou perfil global/gerir).
- `buscarVersoesConvertidas` — acesso conferido no corpo da função — Versões convertidas do mesmo grupo (disciplina+pacote+nomeArquivo) — escolha "antiga"×"nova" no diff.

#### `coordenacao/federado/actions.ts`

- `listarCandidatosFederado` — coordenacao:gerir — Leitura do diálogo (sem auditoria): modelos com schema, unidade e o que impede cada um.
- `gerarModeloFederado` — coordenacao:gerir
- `excluirVersaoModeloFederado` — coordenacao:gerir
- `excluirModeloFederado` — coordenacao:gerir

#### `coordenacao/sobreposicao/actions.ts`

- `criarSobreposicao` — coordenacao:gerir · interno
- `renomearSobreposicao` — coordenacao:gerir · interno
- `excluirSobreposicao` — coordenacao:gerir · interno
- `adicionarCamada` — coordenacao:gerir · interno
- `atualizarCamada` — coordenacao:gerir · interno
- `removerCamada` — coordenacao:gerir · interno
- `definirBase` — coordenacao:gerir · interno
- `salvarAlinhamento` — coordenacao:gerir · interno
- `confirmarAlinhamento` — coordenacao:gerir · interno

### custos

#### `custos/actions.ts`

- `listarProjetosParaOrcamento` — custos:gerir — Projetos dentro do escopo do usuário, para o seletor do "novo orçamento".
- `listarClientesParaOrcamento` — custos:gerir — Clientes ativos, para o seletor de contratante do "novo orçamento".
- `criarOrcamento` — custos:gerir
- `atualizarCabecalho` — custos:gerir
- `atualizarBdi` — custos:gerir
- `atualizarEncargos` — custos:gerir
- `cancelarOrcamento` — custos:gerir

#### `custos/composicoes/actions.ts`

- `obterImportacaoStatus` — custos:ver — Status da importação (polling do dialog) — leitura, não é ação de "bancos".
- `obterComposicaoDetalhe` — custos:ver — Recalcula o custo unitário da composição para uma base de preço escolhida na tela.
- `buscarInsumosParaItem` — custos:ver — Busca de insumo para o seletor de "adicionar item" (composição própria).
- `buscarComposicoesParaItem` — custos:ver — Busca de composição para o seletor de "adicionar item auxiliar" (composição própria).
- `iniciarImportacaoBase` — custos:bancos
- `criarComposicao` — custos:bancos
- `criarInsumo` — custos:bancos
- `adicionarItem` — custos:bancos
- `removerItem` — custos:bancos
- `excluirComposicao` — custos:bancos

#### `custos/cotacoes/actions.ts`

- `criarRfq` — custos:cotacao
- `convidarFornecedores` — custos:cotacao
- `registrarProposta` — custos:cotacao
- `escolherVencedor` — custos:cotacao
- `adicionarAnexoProposta` — custos:cotacao
- `removerAnexoProposta` — custos:cotacao
- `buscarFornecedoresConvite` — custos:cotacao — Leituras
- `buscarHistoricoPrecoInsumo` — custos:cotacao
- `buscarHistoricoPrecoFornecedor` — custos:cotacao

#### `custos/fornecedores/actions.ts`

- `criarFornecedor` — custos:cotacao
- `editarFornecedor` — custos:cotacao
- `alternarFornecedor` — custos:cotacao
- `criarRepresentante` — custos:cotacao
- `removerRepresentante` — custos:cotacao

#### `custos/orcamento/actions.ts`

- `criarItem` — custos:gerir — Itens da árvore
- `editarItem` — custos:gerir
- `moverItem` — custos:gerir
- `excluirItem` — custos:gerir
- `alternarTrava` — custos:gerir
- `vincularComposicao` — custos:gerir
- `vincularInsumo` — custos:gerir
- `definirBasePreco` — custos:gerir — Base de preço / troca de data-base
- `previewTrocaDataBase` — custos:ver — Pré-visualização do impacto — leitura, não grava nada.
- `aplicarTrocaDataBase` — custos:gerir
- `duplicarOrcamento` — custos:gerir — Duplicação
- `buscarComposicoesParaVinculo` — custos:ver — Busca de composição/insumo pro diálogo de criação/vínculo
- `buscarInsumosParaVinculo` — custos:ver

#### `custos/quantitativos/actions.ts`

- `registrarQuantitativo` — custos:gerir
- `recontarQuantitativo` — custos:gerir
- `aplicarQuantitativoAoItem` — custos:gerir
- `excluirVinculoBim` — custos:gerir
- `buscarQuantitativos` — custos:ver — Leituras
- `buscarHistoricoQuantitativo` — custos:ver
- `buscarGuidsPorItem` — custos:ver

### dashboard

#### `dashboard/hero/actions.ts`

- `buscarExpedienteDoHero` — acesso conferido no corpo da função — Releitura da linha do expediente do herocard (só leitura, sem auditoria — como `buscarResumoJornada`).

### documentos-cliente

#### `documentos-cliente/actions.ts`

- `criarDocumento` — logado
- `adicionarVersaoDocumento` — logado
- `editarDocumento` — logado
- `alternarExibicaoRecebidos` — logado
- `excluirVersaoDocumento` — logado
- `excluirDocumento` — logado

### documentos

#### `documentos/actions.ts`

- `criarModelo` — documentos:gerir
- `definirVisibilidadeModelo` — documentos:gerir — Define a visibilidade de um modelo (pessoal | perfis | global).
- `salvarModelo` — documentos:gerir — Salva o modelo e grava uma nova versão no histórico.
- `duplicarModelo` — documentos:gerir
- `arquivarModelo` — documentos:gerir
- `restaurarVersao` — documentos:gerir — Restaura o schema de uma versão do histórico (gera nova versão).
- `salvarPadraoDocumento` — documentos:gerir — Define (ou remove, se modeloId vazio) o modelo padrão de uma fonte.
- `salvarFontesHabilitadas` — documentos:gerir — Define quais famílias do catálogo ficam habilitadas no editor.
- `registrarDocumentoGerado` — documentos:ver — Persiste um documento gerado (snapshot imutável do schema + dados resolvidos).
- `enviarDocumentoPorEmail` — documentos:ver — Gera o PDF do documento (mesma lógica da rota /api/documentos/[id]/pdf) e o envia por e-mail como anexo.

#### `documentos/bloco-actions.ts`

- `salvarBloco` — documentos:gerir
- `excluirBloco` — documentos:gerir

#### `documentos/carimbo-actions.ts`

- `criarCarimbo` — documentos:gerir — Cria um DocumentoModelo já com o carimbo padrão do formato escolhido (prancha em paisagem, margens ABNT, selo no canto inferior direito).

#### `documentos/dataset-actions.ts`

- `criarDataset` — documentos:gerir — Cria um dataset a partir de um CSV (parseia colunas/linhas e grava como dono o usuário atual).
- `renomearDataset` — documentos:gerir
- `excluirDataset` — documentos:gerir

### dwg

#### `dwg/actions.ts`

- `buscarStatusConversaoDwg` — acesso conferido no corpo da função — Leitura sob demanda do status de conversão (fila/processando/concluído/erro) — mesmo padrão de `buscarVersoesConvertidas`/`buscarAgendaHoje`: função simples, s…
- `converterDwg` — arquivos:baixar — (Re)converte um desenho DWG para DXF.

### engenharia

#### `engenharia/actions.ts`

- `criarPadrao` — biblioteca_tecnica:incluir — Padrões técnicos
- `excluirPadrao` — biblioteca_tecnica:incluir
- `criarNorma` — biblioteca_tecnica:incluir
- `editarNorma` — biblioteca_tecnica:incluir
- `excluirNorma` — biblioteca_tecnica:incluir

#### `engenharia/referencias/actions.ts`

- `criarReferencia` — biblioteca_tecnica:incluir
- `editarReferencia` — biblioteca_tecnica:incluir
- `excluirReferencia` — biblioteca_tecnica:incluir

### estudos

#### `estudos/actions.ts`

- `criarEstudoAction` — ferramentas:usar · interno
- `salvarEstudoAction` — ferramentas:usar · interno
- `duplicarEstudoAction` — ferramentas:usar · interno
- `excluirEstudoAction` — ferramentas:usar · interno

### ferramentas

#### `ferramentas/actions.ts`

- `salvarCalculo` — ferramentas:usar · interno
- `renomearCalculo` — ferramentas:usar · interno
- `buscarCalculo` — ferramentas:usar · interno
- `excluirCalculo` — ferramentas:usar · interno
- `listarProjetosParaFerramenta` — ferramentas:usar · interno — Projetos visíveis ao usuário (para o select de associação).
- `dadosCabecalhoMemorial` — ferramentas:usar · interno — Disciplinas de um projeto (para o select em cascata).
- `listarDisciplinasParaFerramenta` — ferramentas:usar · interno

### financeiro

#### `financeiro/aprovacao/actions.ts`

- `salvarNiveisAprovacao` — financeiro:gerir — Define os níveis de alçada (faixas de valor → papéis aprovadores).
- `aprovarLancamento` — financeiro:aprovar — Aprova a despesa: libera para previsto (entra no fluxo normal).
- `rejeitarLancamento` — financeiro:aprovar — Rejeita a despesa: cancela com motivo.

#### `financeiro/avisos/actions.ts`

- `salvarConfigAvisos` — financeiro:gerir — Liga e desliga os avisos do Financeiro (cobrança ao cliente antes/no dia/depois e contas a pagar vencendo).

#### `financeiro/cadastros/actions.ts`

- `criarCategoria` — financeiro:gerir
- `editarCategoria` — financeiro:gerir
- `definirTipoCustoCategoria` — financeiro:gerir — Marca a despesa como custo fixo ou variável (ponto de equilíbrio em Indicadores); `null` volta a herdar da mãe.
- `criarCentro` — financeiro:gerir — Centros de custo
- `editarCentro` — financeiro:gerir
- `criarConta` — financeiro:gerir
- `editarConta` — financeiro:gerir
- `criarForma` — financeiro:gerir — Formas de pagamento
- `editarForma` — financeiro:gerir
- `criarFornecedor` — financeiro:gerir — Fornecedores
- `editarFornecedor` — financeiro:gerir
- `alternarFornecedor` — financeiro:gerir
- `criarSocio` — financeiro:gerir
- `editarSocio` — financeiro:gerir
- `removerSocio` — financeiro:gerir
- `criarRetiradaSocio` — financeiro:gerir — Retiradas de sócio (A5) CONGELADA como histórico (F6D do planejador financeiro).
- `removerRetiradaSocio` — financeiro:gerir
- `criarFornecedorServico` — financeiro:gerir — Catálogo de serviços de fornecedor (A7)
- `removerFornecedorServico` — financeiro:gerir

#### `financeiro/caixinhas/actions.ts`

- `salvarCaixinha` — financeiro:gerir
- `movimentarCaixinha` — financeiro:gerir — Reservar, liberar, transferir ou ajustar.
- `arquivarCaixinha` — financeiro:gerir — Só se arquiva com reservado zero e sem saída em aberto ligada (senão o planejador perderia a cobertura em silêncio).
- `restaurarCaixinha` — financeiro:gerir

#### `financeiro/cartoes/actions.ts`

- `salvarCartao` — financeiro:gerir
- `excluirCartao` — financeiro:gerir — Só some um cartão sem nenhuma compra: o gasto que já aconteceu não se apaga junto.
- `lancarCompraNoCartao` — financeiro:gerir — Lança a compra (uma despesa por parcela, cada uma na fatura do seu ciclo).
- `pagarFatura` — financeiro:gerir — Paga a fatura: realiza todas as compras em aberto dela.
- `pagarCompraDoCartao` — financeiro:gerir — Paga uma compra sozinha ("Reembolsar só esta", do cartão pessoal).
- `editarCompraDoCartao` — financeiro:gerir — Edita uma compra em aberto (mudar a data pode trocá-la de fatura).

#### `financeiro/conciliacao/actions.ts`

- `conciliarComLancamento` — financeiro:conciliar — Concilia a transação com um lançamento em aberto (que fica pago na data e na conta do extrato) ou já pago sem transação (G1c).
- `criarLancamentoDaTransacao` — financeiro:conciliar — Cria um novo lançamento confirmado a partir da transação e concilia.
- `desconciliarTransacao` — financeiro:conciliar — Desfaz uma conciliação (G1c/D31, N4).
- `ignorarTransacao` — financeiro:conciliar — Marca a transação como conciliada sem gerar lançamento (ignorar).

#### `financeiro/config/actions.ts`

- `salvarConfigLiquidez` — financeiro:gerir — Salva a configuração do planejador de caixa (valores em centavos).
- `salvarConfigFinanceiro` — financeiro:gerir — Salva a configuração do módulo financeiro.
- `salvarAliquotas` — financeiro:gerir — Salva as alíquotas (%) de retenção/desconto do fechamento.
- `salvarSenhaExclusao` — financeiro:gerir — Define/atualiza a senha de exclusão e se ela é exigida.

#### `financeiro/contabil/actions.ts`

- `definirContaContabil` — financeiro:fechar
- `limparContaContabil` — financeiro:fechar
- `copiarContaContabil` — financeiro:fechar — "Copiar de outra categoria": a conta da origem (própria ou herdada não — só a própria) vai para o destino.
- `lancamentosDaCategoriaNoMes` — financeiro:fechar — "Ver lançamentos de <mês>": os da categoria (e filhas) com competência ou pagamento no mês.
- `exportarMesContabil` — financeiro:fechar — Gera e registra a exportação de um mês fechado.

#### `financeiro/distribuicao/actions.ts`

- `salvarRegra` — financeiro:gerir
- `duplicarRegra` — financeiro:gerir
- `alternarAtivaRegra` — financeiro:gerir
- `tornarPadraoRegra` — financeiro:gerir
- `excluirRegra` — financeiro:gerir — Só exclui regra nunca usada — a usada fica inativa, para o histórico das distribuições manter o nome.
- `distribuirRecebimentoAction` — financeiro:gerir
- `pularRecebimentoAction` — financeiro:gerir
- `definirDistribuirDesde` — financeiro:gerir — Muda só a data inicial da fila; o resto da configuração do planejador fica como está.

#### `financeiro/documentos/actions.ts`

- `criarDocumentoFinanceiro` — financeiro:gerir
- `excluirDocumentoFinanceiro` — financeiro:gerir
- `gerarParcelasDoDocumento` — financeiro:gerir — Gera N parcelas (lançamentos previstos) vinculadas ao documento, dividindo o valor total.

#### `financeiro/fechamento/actions.ts`

- `gerarFechamento` — financeiro:fechar — Gera (ou regera) o fechamento do mês: consolida receita/despesa/folha e aplica as alíquotas atuais.
- `fecharMes` — financeiro:fechar
- `reabrirFechamento` — financeiro:fechar
- `excluirFechamento` — financeiro:fechar

#### `financeiro/folha-lote/actions.ts`

- `pagamentosDoLote` — acesso conferido no corpo da função — Pagamentos de um lote, pra expandir a linha na aba Lotes (F10/D29) — fora de `defineAction` de propósito, mesmo padrão de `buscarEmpresaParaVincularAction` (co…
- `gerarFolhaDoMes` — financeiro:folha_pj — Agrupa em um lote mensal os pagamentos de projetistas liberados no mês e ainda sem lote.
- `pagarFolhaProjetista` — financeiro:folha_pj — Paga um lote inteiro: confirma os lançamentos previstos de todos os pagamentos pendentes do lote (conta/forma/data informados uma vez), marca-os como pagos e o…
- `excluirFolhaProjetista` — financeiro:folha_pj_corrigir — Exclui um lote (F12/D30, decisão N7): os pagamentos dele ficam SOLTOS (`folhaId: null`), pagos inclusive.
- `lotesParaMover` — acesso conferido no corpo da função — Lotes que podem receber um pagamento (G3/B5) — para o select do dialog de mover.
- `moverPagamentoDeLote` — financeiro:folha_pj — Move um pagamento PENDENTE de lote (G3/B5, decisão N8) — ou o tira do lote.

#### `financeiro/folha/actions.ts`

- `pagarProjetista` — financeiro:folha_pj — Efetiva o pagamento ao projetista: marca pago e CONFIRMA o lançamento de despesa previsto criado na validação da entrega → entra no caixa e na DRE.
- `anexarComprovantePagamento` — financeiro:folha_pj — Anexa o comprovante ao lançamento de um pagamento de produção (F8/D26).
- `comprovantesDoLancamento` — acesso conferido no corpo da função — Comprovantes de um lançamento de produção (G6/B3) — para o dialog de gerenciar, fora do fluxo de pagar.
- `removerComprovantePagamento` — financeiro:folha_pj — Remove um comprovante de pagamento de produção (G6/B3) — par simétrico de `anexarComprovantePagamento`, que ficou de fora do corte da F8 por falta de UI que o…
- `editarPagamentoProjetista` — financeiro:folha_pj — Corrige o valor de um pagamento PENDENTE direto na folha — a rota de conserto para as linhas de R$ 0,00 que já existem em produção (disciplinas concluídas sem…
- `corrigirPagamentoEfetivado` — financeiro:folha_pj_corrigir — Corrige um pagamento JÁ efetivado (F11/D27, decisão N6): valor, conta, forma, data e observação, com justificativa obrigatória — que vai para o `AuditLog` junt…
- `estornarPagamentoEfetivado` — financeiro:folha_pj_corrigir — Estorna um pagamento JÁ efetivado (G1b/D31): vira `cancelado`, o lançamento do caixa é cancelado e a linha sai do lote.
- `cancelarPagamentoProjetista` — financeiro:folha_pj — Cancela um pagamento PENDENTE direto na folha — a linha some do "a pagar" sem virar dívida fantasma.
- `pagarProjetistasSelecionados` — financeiro:folha_pj — Efetiva vários pagamentos pendentes de uma vez ("Pagar selecionados" na tela Produção).

#### `financeiro/importacao/actions.ts`

- `validarImportacao` — financeiro:conciliar — Dry-run
- `commitImportacao` — financeiro:conciliar — Commit
- `desfazerImportacao` — financeiro:conciliar — Desfazer

#### `financeiro/investimentos/actions.ts`

- `criarInvestimento` — financeiro:gerir
- `editarInvestimento` — financeiro:gerir
- `aportarInvestimento` — financeiro:gerir
- `registrarRendimento` — financeiro:gerir
- `resgatarInvestimento` — financeiro:gerir
- `excluirMovimentoInvestimento` — financeiro:gerir
- `arquivarInvestimento` — financeiro:gerir
- `excluirInvestimento` — financeiro:gerir

#### `financeiro/lancamentos/actions.ts`

- `criarLancamento` — financeiro:gerir
- `editarLancamento` — financeiro:gerir
- `definirCaixinhaLancamento` — financeiro:gerir
- `definirPrioridadeLancamento` — financeiro:gerir
- `definirConfiancaLancamento` — financeiro:gerir — "Marcar como confirmada pelo cliente" (D1) e a volta ao padrão.
- `confirmarLancamento` — financeiro:gerir — Confirma (realiza) um lançamento previsto → entra no caixa/DRE.
- `baixarEmLote` — financeiro:gerir — Baixa (confirma) vários lançamentos de uma vez.
- `salvarTagsLancamento` — financeiro:gerir — Tags e anexos do lançamento (A6)
- `adicionarAnexoLancamento` — financeiro:gerir
- `removerAnexoLancamento` — financeiro:gerir
- `salvarRateioLancamento` — financeiro:gerir — Rateio entre centros/projetos (M10)
- `cancelarLancamento` — financeiro:gerir
- `estornarLancamento` — financeiro:gerir — Estorna um pagamento ou recebimento (N1): volta a em aberto.
- `reabrirLancamento` — financeiro:gerir — Reabre um cancelado (N1): volta a em aberto, ou à fila de aprovação se tinha sido rejeitado.
- `excluirLancamento` — financeiro:gerir
- `corrigirPagamento` — financeiro:gerir — Corrigir conta, forma ou data de um lançamento JÁ pago, sem estornar (M8).

#### `financeiro/lancamentos/retencoes-actions.ts`

- `salvarDiasRetencoes` — financeiro:gerir — dia do mês seguinte ao pagamento da nota em que vence a conta de cada imposto retido (padrão do contador: ISS 10, os demais 15).

#### `financeiro/orcamento/actions.ts`

- `salvarOrcamentoItem` — financeiro:gerir — Define (upsert) o valor orçado de uma categoria para um ano.

#### `financeiro/planejador/cenarios/actions.ts`

- `salvarCenario` — financeiro:ver
- `renomearCenario` — financeiro:ver
- `duplicarCenario` — financeiro:ver — Qualquer um que veja o Financeiro pode duplicar — a cópia é dele.
- `arquivarCenario` — financeiro:ver
- `restaurarCenario` — financeiro:ver
- `excluirCenario` — financeiro:ver
- `previaAplicacao` — financeiro:gerir — Diálogo "Aplicar N alterações ao financeiro?": o que vai, o que fica só na simulação, o que não confere.
- `aplicarCenario` — financeiro:gerir

#### `financeiro/planejamento/actions.ts`

- `criarPlano` — financeiro:gerir — Cria o lote e carrega automaticamente as contas em aberto do período/filtros como linhas.
- `atualizarPlano` — financeiro:gerir — Atualiza o cabeçalho (nome, saldo, observações).
- `salvarLinhas` — financeiro:gerir — Salva ordem, valor planejado e seleção das linhas (drag-and-drop / edição inline).
- `adicionarLinhas` — financeiro:gerir — Adiciona lançamentos previstos ao plano.
- `removerLinha` — financeiro:gerir — Remove uma linha do plano (não afeta o lançamento).
- `mudarStatusPlano` — financeiro:gerir — Muda o status do lote (rascunho/análise/aprovado/cancelado).
- `executarPlano` — financeiro:gerir — Executa o plano aprovado: confirma (paga) cada linha selecionada pelo valor planejado.
- `excluirPlano` — financeiro:gerir — Exclui o lote (as linhas caem em cascata; lançamentos não são afetados).

#### `financeiro/recibo/actions.ts`

- `gerarReciboIndividual` — financeiro:folha_pj — Recibo de UMA entrega paga.
- `gerarReciboMensal` — financeiro:folha_pj — Recibo consolidado do mês: todas as entregas PAGAS daquele projetista com `pagoEm` no mês.
- `assinarRecibo` — financeiro:extrato — Assinatura eletrônica do projetista, dentro do sistema (decisão do dono).
- `lembrarAssinaturaRecibo` — financeiro:folha_pj — Reenvia o aviso de assinatura pendente — pra quem gerencia Produção acompanhar recibo gerado e "esquecido" (achado do dono, 2026-09-12: gerar era "atirar e esq…

#### `financeiro/recorrencia/actions.ts`

- `salvarCompromisso` — financeiro:gerir
- `alternarAtivoCompromisso` — financeiro:gerir
- `excluirCompromisso` — financeiro:gerir — Só exclui o que nunca gerou lançamento; o resto fica inativo, para o histórico manter a origem.
- `gerarAgora` — financeiro:gerir — "Gerar agora": a mesma rotina do job diário, idempotente pelo par único.
- `vincularLancamentoARecorrencia` — financeiro:gerir
- `desvincularLancamentoDaRecorrencia` — financeiro:gerir

#### `financeiro/regras/actions.ts`

- `salvarRegra` — financeiro:gerir — Cria ou edita uma regra.
- `excluirRegra` — financeiro:gerir
- `duplicarRegra` — financeiro:gerir
- `alternarAtivaRegra` — financeiro:gerir
- `moverRegra` — financeiro:gerir — Sobe ou desce uma posição na lista: troca a ordem com a vizinha (a ordem é compacta e sem buracos).
- `simularRegra` — financeiro:gerir — Prévia do editor: quantos lançamentos dos últimos 12 meses as condições casariam.
- `criarRegraDeLancamento` — financeiro:gerir — "Criar regra a partir deste lançamento": descrição contém o termo → categoria (e centro/projeto, se marcado).
- `sugerirPreenchimentoAoLancar` — financeiro:gerir — Sugestão ao lançar à mão: o formulário pergunta depois da descrição e aplica só nos campos vazios.

#### `financeiro/relatorios/actions.ts`

- `classificarDfc` — financeiro:gerir — Classifica a atividade da categoria no DFC.

#### `financeiro/socios/actions.ts`

- `distribuirLucros` — financeiro:gerir
- `adiantarLucros` — financeiro:gerir

#### `financeiro/transferencias/actions.ts`

- `criarTransferencia` — financeiro:gerir
- `editarTransferencia` — financeiro:gerir
- `excluirTransferencia` — financeiro:gerir
- `baixarTransferencia` — financeiro:gerir
- `estornarTransferencia` — financeiro:gerir
- `carregarTransferencia` — financeiro:gerir — Abre a tela de edição: lê o par.

### inputs

#### `inputs/actions.ts`

- `adicionarInput` — projetos:gerir
- `editarInput` — projetos:gerir — Edita o texto e a disciplina de uma pergunta ativa.
- `removerInput` — projetos:gerir — Tira a pergunta do formulário (tela e link).
- `restaurarInput` — projetos:gerir — Devolve ao formulário uma pergunta removida, com a resposta que ela tinha.
- `responderInputs` — projetos:gerir — Admin edita respostas após o preenchimento do cliente.
- `salvarBriefing` — projetos:gerir — Salva (upsert) as respostas do briefing de Start e recalcula o status.
- `definirVisibilidadeBriefing` — projetos:gerir — Oculta (ou mostra de novo) uma seção ou um campo do briefing NESTE projeto.
- `gerarLinkInput` — projetos:gerir — Gera (ou regenera) o link público de inputs do projeto.
- `atualizarLinkInput` — projetos:gerir — Revoga (ou reativa) e define a validade do link público de inputs.
- `pedirBriefingPortal` — projetos:gerir — Pede (ou reabre) o briefing no portal: sino + e-mail a cada conta ativa do cliente.
- `encerrarBriefingPortal` — projetos:gerir — Encerra o pedido do briefing no portal: nem o portal nem o link gravam mais; a equipe segue podendo.
- `aplicarInputsPadrao` — projetos:gerir — Inputs padrão por disciplina (#3)
- `criarInputTemplate` — projetos:gerir
- `editarInputTemplate` — projetos:gerir
- `excluirInputTemplate` — projetos:gerir

#### `inputs/modelo-actions.ts`

- `criarModeloBriefing` — configuracoes:gerir — Cria um modelo: em branco (uma seção vazia) ou cópia de outro, com as MESMAS chaves de pergunta.
- `salvarModeloBriefing` — configuracoes:gerir — Salva o modelo INTEIRO (nome, descrição e esquema).
- `definirModeloPadraoBriefing` — configuracoes:gerir — Torna um modelo o padrão (o dos projetos que não escolheram outro).
- `arquivarModeloBriefing` — configuracoes:gerir — Arquiva (some da escolha; projetos que o usam seguem nele) ou restaura.
- `definirModeloDoCliente` — clientes:gerir — Escolhe o modelo de formulário padrão de um CLIENTE (ou volta ao padrão do sistema com `modeloId: null`).
- `definirModeloDoProjeto` — projetos:gerir — Escolhe o modelo de formulário DESTE projeto.
- `salvarFormularioDoProjeto` — projetos:gerir — Salva as perguntas DESTE projeto (formulário próprio).
- `voltarAoModeloDoBriefing` — projetos:gerir — Descarta as perguntas ajustadas: o projeto volta a seguir o modelo.

### juridico

#### `juridico/actions.ts`

- `criarDocJuridico` — juridico:gerir
- `atualizarClausulasAdicionais` — juridico:gerir — Edita vencimento/valor/status de um contrato de equipe já criado.
- `atualizarContratoEquipe` — juridico:gerir
- `criarPastaJuridica` — juridico:gerir
- `renomearPastaJuridica` — juridico:gerir
- `excluirPastaJuridica` — juridico:gerir
- `moverDocPasta` — juridico:gerir
- `excluirDocJuridico` — juridico:gerir
- `criarAditivoEquipe` — juridico:gerir — Fase B2 — cria um ADITIVO de um contrato de equipe, com o delta que ele altera.
- `gerarVersaoDeModelo` — juridico:gerir — Gera uma versão do contrato a partir de um modelo do **Estúdio de Documentos** (fonte `contrato`), preenchido com os dados do próprio documento — vínculo, prop…
- `definirCondicaoPagamento` — juridico:gerir — Fase G — condição de pagamento do contrato de cliente.
- `salvarCobrancaPorEntrega` — juridico:gerir — F7.3 (D15) — contrato de cliente cobrado POR ENTREGA: cada parcela é um percentual ligado a um marco da EAP (ou "na assinatura", sem marco).
- `faturarParcelaEntrega` — financeiro:gerir — F7.2 (D9) — o financeiro FATURA uma parcela de contrato por entrega: a previsão vira conta a receber (`previsto`) na MESMA linha, com o vencimento que o financ…
- `criarLinkAssinatura` — juridico:gerir — Fase F — cria o link de assinatura para um NÃO-USUÁRIO (cliente, testemunha, PJ ainda sem acesso).
- `revogarLinkAssinatura` — juridico:gerir — Revoga um link de assinatura.
- `registrarAceite` — logado — Assinatura on-prem: registro de aceite de versão "Assinatura" interna (sem provedor externo): registra quem aceitou a versão, com timestamp e o hash SHA-256 do…

### legal

#### `legal/actions.ts`

- `aceitarTermo` — logado — Registra o aceite do Termo de Uso pelo usuário atual.

### licitacoes

#### `licitacoes/actions.ts`

- `criarLicitacao` — licitacoes:gerir
- `editarLicitacao` — licitacoes:gerir
- `registrarMedicao` — licitacoes:gerir — Medição → Lançamento de receita PREVISTO na categoria 1.02 (Licitações).
- `importarLicitacao` — licitacoes:gerir — Importa licitação GANHA → cria projeto tipo licitação + canais de chat, e leva a documentação ao Jurídico (pasta do projeto).
- `excluirLicitacao` — licitacoes:gerir
- `excluirMedicao` — licitacoes:gerir — Estorna medição: soft-delete do lançamento financeiro + remove a medição.
- `excluirVersaoDocLicitacao` — licitacoes:gerir — Remove uma versão de documento + arquivo físico.

#### `licitacoes/composicao/actions.ts`

- `salvarComposicaoLicitacao` — licitacoes:gerir

#### `licitacoes/config/actions.ts`

- `salvarConfigLicitacoes` — configuracoes:gerir · superusuário — Salva a configuração do módulo de licitações.

#### `licitacoes/contrato/actions.ts`

- `salvarContratoLicitacao` — licitacoes:gerir — salvarContratoLicitacao (upsert)
- `adicionarAditivoContrato` — licitacoes:gerir — adicionarAditivoContrato
- `removerAditivoContrato` — licitacoes:gerir — removerAditivoContrato

#### `licitacoes/contrato/matriz-actions.ts`

- `salvarMatrizRisco` — licitacoes:gerir

#### `licitacoes/contrato/reajuste-actions.ts`

- `registrarReajuste` — licitacoes:gerir — registrarReajuste (manual: cria já aplicado, bumpa homologado)
- `aplicarReajuste` — licitacoes:gerir — aplicarReajuste (aplica um pendente; recomputa do homologado atual)
- `removerReajuste` — licitacoes:gerir — removerReajuste (só pendente)

#### `licitacoes/eventos/actions.ts`

- `criarEventoLicitacao` — licitacoes:gerir
- `editarEventoLicitacao` — licitacoes:gerir
- `concluirEventoLicitacao` — licitacoes:gerir
- `excluirEventoLicitacao` — licitacoes:gerir

#### `licitacoes/extras/actions.ts`

- `registrarEventoLicitacao` — licitacoes:gerir — E4 Histórico da licitação
- `salvarValorDisciplinaLicitacao` — licitacoes:gerir — E5 Valor por disciplina
- `removerValorDisciplinaLicitacao` — licitacoes:gerir

#### `licitacoes/habilitacao/actions.ts`

- `salvarChecklistModelo` — licitacoes:gerir — salvarChecklistModelo (upsert com replace-all dos itens)
- `excluirChecklistModelo` — licitacoes:gerir — excluirChecklistModelo
- `semearHabilitacao` — licitacoes:gerir — semearHabilitacao
- `salvarHabilitacao` — licitacoes:gerir — salvarHabilitacao (replace-all dos itens da licitação)

#### `licitacoes/modalidades/actions.ts`

- `salvarModalidade` — licitacoes:gerir
- `alternarModalidade` — licitacoes:gerir
- `excluirModalidade` — licitacoes:gerir
- `restaurarModalidadesPadrao` — licitacoes:gerir — Restaura/garante as modalidades padrão (idempotente).

#### `licitacoes/pncp/actions.ts`

- `salvarDadosPNCP` — licitacoes:gerir — salvarDadosPNCP
- `marcarPublicadoPNCP` — licitacoes:gerir — marcarPublicadoPNCP

#### `licitacoes/sancoes/actions.ts`

- `salvarSancaoPropria` — licitacoes:gerir — salvarSancaoPropria (create/update)
- `excluirSancaoPropria` — licitacoes:gerir — excluirSancaoPropria
- `salvarSancaoConcorrente` — licitacoes:gerir — salvarSancaoConcorrente (create/update)
- `excluirSancaoConcorrente` — licitacoes:gerir — excluirSancaoConcorrente
- `salvarResultado` — licitacoes:gerir — salvarResultado (upsert)

#### `licitacoes/tecnico/actions.ts`

- `salvarResponsavelTecnico` — licitacoes:gerir — RT global
- `excluirResponsavelTecnico` — licitacoes:gerir
- `vincularResponsavelTecnico` — licitacoes:gerir — Vincular RT à licitação
- `desvincularResponsavelTecnico` — licitacoes:gerir
- `salvarSubcontratacaoMax` — licitacoes:gerir — Subcontratação
- `adicionarSubcontratacao` — licitacoes:gerir
- `removerSubcontratacao` — licitacoes:gerir

#### `licitacoes/viabilidade/actions.ts`

- `salvarViabilidade` — licitacoes:gerir — salvarViabilidade (upsert; NÃO mexe em decisao/decididoPor)
- `decidirViabilidade` — licitacoes:gerir — decidirViabilidade (GATE SÓCIO)

### notificacoes

#### `notificacoes/actions.ts`

- `buscarNotificacoes` — acesso conferido no corpo da função — Lista agrupada do usuário atual (usado pelo polling do sininho).
- `marcarLidas` — acesso conferido no corpo da função — Marca um grupo inteiro como lido.
- `marcarNaoLidas` — acesso conferido no corpo da função — Marca um grupo inteiro como NÃO lido (volta a contar no badge).
- `excluirNotificacoes` — acesso conferido no corpo da função — Exclui um grupo inteiro.
- `marcarLida` — acesso conferido no corpo da função
- `marcarTodasLidas` — acesso conferido no corpo da função
- `marcarNaoLida` — acesso conferido no corpo da função — Marca como NÃO lida (volta a contar no badge).
- `excluirNotificacao` — acesso conferido no corpo da função — Exclui uma notificação do usuário atual.

#### `notificacoes/avisos/actions.ts`

- `criarAviso` — avisos:enviar — Cria um aviso geral direcionado — imediato ou agendado (`agendadoPara`).
- `cancelarAvisoAgendado` — avisos:enviar — Cancela um aviso agendado antes do disparo (não desfaz aviso já enviado).
- `confirmarLeituraAviso` — acesso conferido no corpo da função — Confirma leitura do aviso para o usuário atual (idempotente).
- `buscarAvisosPendentes` — acesso conferido no corpo da função — Fila de avisos pendentes do usuário atual (usada pelo provider client).
- `ultimoAvisoRecebidoEm` — acesso conferido no corpo da função — Quando chegou o último aviso (não cancelado) do usuário atual, dentro da janela do atalho de Avisos no topo.

### patrimonio

#### `patrimonio/actions.ts`

- `criarAtivo` — patrimonio:gerir — Inventário (patrimonio:gerir)
- `editarAtivo` — patrimonio:gerir
- `excluirAtivo` — patrimonio:gerir
- `criarMaquina` — patrimonio:ti — Gerenciamento de TI (patrimonio:ti)
- `editarMaquina` — patrimonio:ti
- `excluirMaquina` — patrimonio:ti
- `adicionarComponente` — patrimonio:ti
- `removerComponente` — patrimonio:ti
- `adicionarManutencao` — patrimonio:ti
- `removerManutencao` — patrimonio:ti

### perfis

#### `perfis/actions.ts`

- `criarPerfil` — superusuário
- `editarPerfil` — superusuário
- `alternarPerfilAtivo` — superusuário
- `excluirPerfil` — superusuário
- `setPermissaoPerfil` — superusuário

#### `perfis/overrides-actions.ts`

- `criarOverride` — usuarios:gerir
- `revogarOverride` — usuarios:gerir

### planejamento

#### `planejamento/actions.ts`

- `gerarTarefaDeEap` — planejamento:gerir — Ponte EAP → card do projetista, sob demanda.
- `criarEapTarefa` — planejamento:gerir
- `editarEapTarefa` — planejamento:gerir
- `inserirEapTarefaAcima` — planejamento:gerir — Estrutura da árvore como no Project: inserir acima, recuar (vira subtarefa da de cima) e avançar (sobe um nível).
- `recuarEapTarefa` — planejamento:gerir
- `avancarEapTarefa` — planejamento:gerir
- `moverEapTarefa` — planejamento:gerir — Arrastar a linha: vai para antes/depois de outra, no nível dela, com as subtarefas junto.
- `moverEapTarefaNoNivel` — planejamento:gerir — Mover para cima/baixo no mesmo nível (menu da linha, Alt+Shift+↑/↓).
- `definirInicioEapTarefa` — planejamento:gerir — O início digitado na célula: vira a restrição "não iniciar antes de" (o alfinete); a duração se mantém.
- `definirTerminoEapTarefa` — planejamento:gerir — O término digitado na célula: vira a DURAÇÃO (dias úteis do início do motor até a data); não cria restrição.
- `recuarEapTarefas` — planejamento:gerir
- `avancarEapTarefas` — planejamento:gerir
- `moverEapTarefasNoNivel` — planejamento:gerir
- `excluirEapTarefas` — planejamento:gerir
- `criarEapTarefasEmLote` — planejamento:gerir — "Novas tarefas": várias tarefas de uma vez a partir de um texto colado (uma por linha, `Nome<TAB>duração`).
- `colarEapBloco` — planejamento:gerir — Colar o bloco copiado (a linha e tudo dentro dela) abaixo de `depoisDeId`, no nível dele (`null` = fim da lista).
- `alinharDisciplinaAoAgrupamento` — planejamento:gerir — O botão do achado "disciplina diferente do agrupamento" (Fase A, A2): passa as linhas para a disciplina e a fase do agrupamento em que estão.
- `desfazerEap` — planejamento:gerir — Ctrl+Z da EAP: desfaz a última mudança do plano feita por esta pessoa (`desfazer/service.ts`).
- `excluirEapTarefa` — planejamento:gerir
- `gerarEapDasDisciplinas` — planejamento:gerir — "Gerar EAP das disciplinas": cada disciplina sem linha na EAP ganha o conteúdo do modelo de DISCIPLINA escolhido (fases e tarefas) ou, sem modelo, uma linha só…
- `gerarEapPelasFases` — planejamento:gerir — "Gerar EAP das disciplinas" no formato pelas fases dos cards (spec 2026-11-27, §6.1): um agrupamento por fase e, dentro dele, uma linha por disciplina com a du…
- `apagarEap` — planejamento:gerir — Apaga a EAP inteira do projeto para recomeçar com outro modelo (pedido do dono, 2026-09-27).
- `reagendarPlano` — planejamento:gerir — Reagenda o projeto inteiro pelo motor: duração + calendário + dependências geram as datas (F1).
- `definirInicioProjeto` — planejamento:gerir — Define a âncora do cronograma — a "Data de Início do Projeto" do MS Project.
- `definirDataStatus` — cronograma:executado — Data de corte da análise (Doc 03 §21).
- `aprovarCronogramaAction` — cronograma:aprovar — Aprova o cronograma: congela BL-00 e libera.
- `previaDatasDosCardsAction` — cronograma:aprovar — Prévia do que aprovar (ou a nova linha de base) grava nos cards agora: as fases e prazos que mudam e os avisos.
- `replanejarCronograma` — cronograma:aprovar — Replanejamento autorizado: nova versão de baseline, com motivo OBRIGATÓRIO.
- `abrirRevisaoPlanejamento` — cronograma:aprovar — "Revisar planejamento" (`trava-plano.ts`): destrava o plano aprovado.
- `cancelarRevisaoPlanejamento` — cronograma:aprovar
- `conferirQualidade` — cronograma:ver — Roda o verificador sob demanda, para a tela mostrar os achados sem esperar o job.
- `vincularDependencia` — planejamento:gerir
- `definirPredecessorasDaLinha` — planejamento:gerir — A célula Predecessoras do MS Project: troca o CONJUNTO de predecessoras de uma linha de uma vez — cria o que é novo, muda tipo e atraso do que ficou e tira o q…
- `editarVinculo` — planejamento:gerir — Muda o TIPO (FS/SS/FF/SF) ou o LAG de um vínculo já existente, sem recriá-lo.
- `definirBloqueio` — planejamento:gerir — Bloqueia a linha (D40): marca, registra o motivo e notifica — NÃO para o relógio.
- `desbloquear` — planejamento:gerir — Desbloqueia e limpa o motivo — a linha some da lista de bloqueadas.
- `definirRestricao` — planejamento:gerir — Restrição de data (Doc 03 §18) — o "alfinete" da tela.
- `removerDependencia` — planejamento:gerir
- `salvarRecurso` — recursos:gerir — Cria/atualiza o recurso de uma pessoa (capacidade, custo/hora, cor).
- `registrarExecucao` — cronograma:executado — "Atualizar tarefa" do MS Project (F7.0): início real e término real da linha — no marco, a data em que ele aconteceu.
- `salvarLinhaEap` — planejamento:gerir — O "Salvar" do painel da linha: tudo o que mudou nela numa chamada — nome, tipo, disciplina, fase, duração, %, predecessoras, início (o alfinete), término (a du…

#### `planejamento/modelos/actions.ts`

- `salvarEapComoModelo` — planejamento:gerir — "Salvar como modelo": a EAP de um projeto vira um modelo para os próximos (mesmo formato da importação).
- `salvarModeloEap` — planejamento:gerir
- `editarEstruturaModeloEap` — planejamento:gerir — A estrutura editada na tela do modelo (plano 2026-09-27-editar-modelo-eap).
- `criarModelosDeDisciplinaEap` — planejamento:gerir — Um modelo de DISCIPLINA para cada disciplina do catálogo que o modelo de projeto tem (pedido do dono, 2026-09-27): é o que "Gerar EAP das disciplinas" aplica.
- `removerModeloEap` — planejamento:gerir
- `aplicarModeloEap` — planejamento:gerir

#### `planejamento/orcamento-base-actions.ts`

- `previaCompletarEquipeNaBase` — cronograma:aprovar — Só leitura: o que vai mudar.
- `completarEquipeNaBaseAction` — cronograma:aprovar

#### `planejamento/parceiros/actions.ts`

- `criarParceiroAction` — recursos:gerir · interno
- `editarParceiroAction` — recursos:gerir · interno
- `definirParceiroAtivoAction` — recursos:gerir · interno
- `excluirParceiroAction` — recursos:gerir · interno

#### `planejamento/pausas-actions.ts`

- `definirPausas` — planejamento:gerir

#### `planejamento/planejador-actions.ts`

- `moverBarraNoPlanejador` — planejamento:gerir — Barra arrastada no tempo: novo início planejado (o alfinete), as seguintes com data fixada andam se pedido.
- `trocarPessoaNoPlanejadorAction` — planejamento:gerir — Barra arrastada para a faixa de outra pessoa (troca) ou tarefa sem ninguém arrastada para uma pessoa (atribui).

#### `planejamento/recursos-actions.ts`

- `salvarAtribuicao` — planejamento:gerir
- `removerAtribuicao` — planejamento:gerir
- `definirPrincipal` — planejamento:gerir — Troca quem é o principal da linha (D41) — o que aparece no card e nos filtros.
- `herdarResponsaveisDaDisciplina` — planejamento:gerir — "Preencher linhas sem ninguém com o responsável da disciplina" — o mesmo da criação da linha (D22), sob demanda, para o projeto inteiro.
- `sugestoesDaSobrecarga` — recursos:ver — Sugestões para UMA sobrecarga, sob demanda (D18).
- `aplicarSugestaoRecurso` — planejamento:gerir — Aplica, com um clique, a sugestão de sobrecarga (D18).
- `definirDedicacaoDisciplina` — planejamento:gerir — Dedicação de um responsável NESTA disciplina (pool de recursos, decisão 5): "a Mireli está a 50% na Elétrica do X".

### ponto

#### `ponto/actions.ts`

- `buscarResumoJornada` — acesso conferido no corpo da função — Resumo da jornada corrente para a miniatura do header (lida em polling, não é mutação → fora do `defineAction`, como `buscarAgendaHoje`).
- `buscarProjetosPonto` — acesso conferido no corpo da função — Projetos do seletor da miniatura do header — mesmo gate/leitura do seletor da tela `/ponto`.
- `buscarAlocacoesRecentes` — acesso conferido no corpo da função — Atalhos de troca do card de ponto do Início: últimas alocações da própria pessoa.
- `buscarTarefasPonto` — acesso conferido no corpo da função — Lista curta de tarefas que o ponto oferece para um projeto (F6 — D20): só as ABERTAS da própria pessoa, no período.
- `registrarBatida` — interno — Registra uma batida da jornada (entrada → N descansos → saída).
- `trocarProjeto` — interno — Troca de projeto durante a jornada: fecha a sessão atual (contabiliza o tempo) e abre nova sessão no projeto escolhido, NO MESMO INSTANTE — não cria batida e n…
- `aceitarEspelhoMes` — interno — "Assinatura" do espelho de um mês encerrado pelo próprio colaborador (S2).
- `ajustarPontoProprio` — interno — Edição do PRÓPRIO ponto de um dia (com justificativa) — aplicada sem ciência.
- `ajustarPontoEquipe` — ponto:ajustar · interno — Edição do ponto de OUTRO usuário (gestor).
- `darCienciaAjuste` — interno — Colaborador confirma ciência de um ajuste feito no seu ponto.
- `contestarAjuste` — interno — Colaborador contesta um ajuste feito no seu ponto — notifica o editor.

#### `ponto/apontamento-actions.ts`

- `abrirApontamentoAction` — interno
- `trocarApontamentoAction` — interno
- `fecharApontamentoAction` — interno

### portal

#### `portal/agenda/actions.ts`

- `salvarNotaDoMarco` — interno
- `removerNotaDoMarco` — interno
- `agendarReuniaoDoProjeto` — interno
- `editarReuniaoAgendada` — interno
- `cancelarReuniaoAgendada` — interno

#### `portal/aprovacao-entrega/actions.ts`

- `enviarAprovacaoEntrega` — interno — Equipe
- `cancelarAprovacaoEntrega` — interno
- `registrarRespostaPorFora` — interno
- `anularRespostaAprovacao` — interno
- `carregarFormularioAprovacao` — interno
- `responderAprovacaoEntrega` — logado — Cliente

#### `portal/atas/actions.ts`

- `criarAtaDeTexto` — interno — Equipe
- `salvarRascunhoAta` — interno
- `descartarRascunhoAta` — interno
- `publicarAta` — interno
- `corrigirAta` — interno
- `retirarAta` — interno
- `conferirPendenciaCliente` — interno
- `reabrirPendenciaCliente` — interno
- `responderAta` — logado — Cliente
- `marcarPendenciaFeita` — logado

#### `portal/briefing-actions.ts`

- `salvarBriefingDoPortal` — logado
- `responderPerguntasDoPortal` — logado

#### `portal/contratos/actions.ts`

- `pedirAssinaturaPortal` — juridico:gerir · interno
- `cancelarAssinaturaPortal` — juridico:gerir · interno
- `assinarContratoNoPortal` — logado

#### `portal/mensagens/actions.ts`

- `enviarMensagemCliente` — logado — Cliente
- `carregarConversaCliente` — logado
- `marcarConversaLidaCliente` — logado
- `salvarAvisoPortalMensagem` — logado — O cliente liga ou desliga o e-mail de mensagem nova (Meus projetos).
- `enviarMensagemEquipe` — interno — Equipe
- `carregarConversaEquipe` — interno
- `marcarConversaLidaEquipe` — interno
- `marcarDecisaoDoCliente` — interno
- `desmarcarDecisaoDoCliente` — interno

#### `portal/obra/actions.ts`

- `criarContaObra` — usuarios:gerir · interno — Cria a conta de obra (Configurações → Usuários, "Obra").
- `salvarContaObra` — usuarios:gerir · interno — Edita a conta de obra: nome, empresa, "é do cliente", obras e "Acesso até".

#### `portal/pedido-revisao/actions.ts`

- `criarPedidoRevisao` — logado — Ações do pedido de revisão do cliente.
- `criarPedidoModelo` — logado — Pedido no modelo 3D: devolve os ids das marcações, na ordem, para a tela enviar a imagem de cada vista.
- `cancelarPedidoRevisao` — logado
- `aceitarPedidoRevisao` — arquivos:alterar_status · interno
- `recusarPedidoRevisao` — arquivos:alterar_status · interno

#### `portal/resumo-actions.ts`

- `salvarResumoPortal` — configuracoes:gerir — Liga ou desliga o resumo diário do portal (Configurações → Portal do cliente).
- `salvarResumoPorEmail` — logado — O cliente liga ou desliga o e-mail do resumo para SI (Meus projetos).

### projetos

#### `projetos/acompanhamento/actions.ts`

- `enviarAcompanhamentoProjeto` — projetos:gerir · interno — Envia o e-mail de acompanhamento do projeto ao cliente (Lote 3).

#### `projetos/actions.ts`

- `salvarLayoutPainelProjeto` — projetos:ver — Salva a organização pessoal da Visão Geral, restrita aos projetos que a pessoa pode acessar.
- `criarProjeto` — projetos:gerir
- `editarProjeto` — projetos:gerir
- `atualizarStatusDisciplina` — projetos:ver — Mudança de status: permitida a perfis globais OU responsável da disciplina.
- `reabrirDisciplina` — projetos:gerir — Reabrir uma disciplina aprovada — exceção sancionada à máquina de estados (mantém registro).
- `definirResponsaveis` — projetos:gerir
- `registrarRevisao` — projetos:ver — Registra uma revisão (RVxx).
- `definirMembros` — projetos:gerir
- `duplicarProjeto` — projetos:gerir — Duplica um projeto (regras em `duplicar-service.ts`): novo código, mesmo cliente/tipo, disciplinas e, conforme as flags, responsáveis, membros, EAP e composiçã…
- `editarDisciplinasEmMassa` — projetos:gerir — editar várias disciplinas de uma só vez (status, prazo, responsável único).
- `criarDisciplina` — projetos:gerir — CRUD de disciplina pós-criação
- `editarDisciplina` — projetos:gerir
- `excluirDisciplina` — projetos:gerir
- `cancelarOuArquivarProjeto` — projetos:gerir — cancelar / arquivar projeto
- `concluirProjeto` — projetos:gerir — Conclui o projeto — só com todas as disciplinas aprovadas (`motivoParaNaoConcluirProjeto`).
- `adicionarDisciplinasDoCatalogo` — projetos:gerir — adiciona disciplinas do catálogo a um projeto, ignorando nomes já existentes.
- `iconeSvgDaDisciplina` — projetos:gerir — SVG de ícone de UMA disciplina, lido só quando o lápis abre: a lista da tela não carrega o SVG de todos os cards (até 20 KB cada) a cada visita.
- `editarCadastroDisciplina` — projetos:gerir — Lápis do catálogo (spec 2026-09-30, E9): só o que não depende de versão — nome, categoria, ícone, pasta dos arquivos (`codigo`) e numeração.
- `arquivarDisciplinaCatalogo` — projetos:gerir — Arquiva/desarquiva: some do seletor sem apagar; projetos mantêm o nome.
- `excluirDisciplinaCatalogo` — projetos:gerir — Exclusão definitiva — bloqueada se a disciplina estiver em uso em algum projeto.
- `renomearCategoriaDisciplinas` — projetos:gerir — Reordena trocando a `ordem` de duas disciplinas (setas ↑↓ na UI).
- `moverDisciplinaCatalogo` — projetos:gerir

#### `projetos/aprovacao-disciplina/actions.ts`

- `solicitarAprovacaoDisciplina` — projetos:ver — Passo 1 do fluxo de aprovação em 2 etapas (projetos aprovação/laudo): o responsável marca "projeto aprovado".
- `confirmarAprovacaoDisciplina` — aprovacoes:disciplina — Passo 2 (confirmar): quem tem `aprovacoes:disciplina` confirma — disciplina vai a "aprovado" (terminal) e a demanda é liberada ao financeiro, com o pagamento c…
- `recusarAprovacaoDisciplina` — aprovacoes:disciplina — Passo 2 (recusar): quem tem `aprovacoes:disciplina` recusa — volta para "em_andamento", com motivo.

#### `projetos/arquivos/link-publico-actions.ts`

- `criarLinkArquivos` — projetos:gerir — Cria mais um link público de arquivos no projeto.
- `regerarTokenLinkArquivos` — projetos:gerir — Troca só o token: o endereço antigo para de funcionar na hora, o resto fica de pé.
- `excluirLinkArquivos` — projetos:gerir — Apaga o link de vez. Revogar (`ativo=false`) já basta na maioria dos casos.
- `enviarLinkProjetoEmail` — projetos:gerir — Envia por e-mail o aviso de que o projeto está disponível, com o link.
- `atualizarLinkArquivos` — projetos:gerir — Atualiza rótulo, escopo, recorte, estado (ativo/revogado) e validade de UM link.

#### `projetos/art/actions.ts`

- `carregarVersoesArt` — projetos:ver — Leitura sob demanda do histórico de versões (abre o diálogo sem recarregar a página).
- `salvarArt` — projetos:gerir — Cria ou edita uma ART.
- `novaVersaoArt` — projetos:gerir — Registra uma nova versão da ART: arquiva o estado ATUAL como `ArtVersao` (marcado `substituida`) e grava os dados novos no registro-cabeça.
- `anexarArquivoArt` — projetos:gerir — Vincula à ART o PDF já gravado no disco por `POST /api/projetos/art`.
- `excluirArt` — projetos:gerir

#### `projetos/diario/actions.ts`

- `criarEntradaDiario` — projetos:ver
- `criarEntradaCoordenacao` — projetos:diario · interno — Entrada do diário da coordenação: sem disciplina, vale para o projeto inteiro.
- `editarEntradaDiario` — projetos:diario · interno
- `excluirEntradaDiario` — projetos:diario · interno
- `buscarUltimasEntradasDiario` — projetos:ver · interno — Últimas 5 entradas de uma disciplina, para o modal do atalho (fora do painel).

#### `projetos/envio-etapa-actions.ts`

- `enviarEtapaAnalise` — interno
- `desfazerEnvioEtapaAnalise` — interno

#### `projetos/etapas-actions.ts`

- `salvarEtapaDisciplina` — projetos:gerir — Cria ou atualiza a etapa de uma disciplina (a fase é a chave: uma disciplina não tem dois "Projeto Básico").
- `excluirEtapaDisciplina` — projetos:gerir — Remove a etapa e reconsolida.
- `carregarEtapasDisciplina` — projetos:gerir — Dados do editor de etapas, carregados quando o diálogo abre — em vez de viajarem pela página → lista → card de toda disciplina do projeto a cada render.
- `aprovarEtapaDisciplina` — aprovacoes:disciplina — Aprova UMA fase e libera o pagamento dela (F7.4 — D31): "Básico de Fundação entregue → libera o pagamento da etapa Básica".

#### `projetos/lista-mestre/actions.ts`

- `validarListaMestreGerada` — uploads:validar — Marca como validados os arquivos (PDF + planilha) da Lista Mestre recém-gerada.

#### `projetos/nomenclatura/actions.ts`

- `salvarNomenclaturaGlobal` — configuracoes:gerir
- `salvarNomenclaturaProjeto` — configuracoes:gerir
- `limparNomenclaturaProjeto` — configuracoes:gerir — Remove a config específica do projeto → volta a herdar a global.

#### `projetos/nomenclatura/catalogo/actions.ts`

- `aplicarImportacaoCatalogo` — configuracoes:gerir — Aplica a planilha lida (`/api/configuracoes/nomenclatura/catalogo-planilha`) à versão.
- `definirFormatosExigidosTipo` — configuracoes:gerir — Ciclo documental: o tipo de documento diz quais arquivos a publicação exige — DWG, PDF, Excel, Word ou "Word ou Excel" (decisão do dono, 2026-10-28; antes só "…
- `alterarCatalogoNaVersao` — configuracoes:gerir — Edições avulsas na tabela da versão (adicionar, siglas e sinônimos, tirar, voltar), numa transação.

#### `projetos/nomenclatura/versoes-actions.ts`

- `criarRascunhoVersao` — configuracoes:gerir
- `editarRascunhoVersao` — configuracoes:gerir
- `excluirRascunhoVersao` — configuracoes:gerir
- `publicarVersaoNomenclatura` — configuracoes:gerir
- `contarForaDoPadraoParaVersao` — configuracoes:gerir — Contagem do D3 (quantos documentos ficariam "fora do padrão" com o modelo da versão escolhida) — a tela chama isto ANTES de confirmar a troca, só leitura.
- `definirVersaoNomenclaturaProjeto` — configuracoes:gerir — Escolhe a versão do padrão que o projeto segue (D3) — limpa o padrão PERSONALIZADO se houver (a versão escolhida explicitamente vence).

#### `projetos/pastas/actions.ts`

- `criarPastaPersonalizada` — projetos:pastas — Cria uma pasta/subpasta personalizada dentro da árvore de uma disciplina — em QUALQUER projeto (não só aprovação/laudo).
- `renomearPastaPersonalizada` — projetos:pastas — Renomeia o RÓTULO de uma pasta personalizada (não move nada em disco — `caminho` não muda).
- `excluirPastaPersonalizada` — projetos:pastas — Exclui uma pasta personalizada VAZIA (sem arquivos diretos nem subpastas).
- `moverArquivoDePasta` — projetos:pastas — Move um arquivo (Upload) para outra pasta da MESMA disciplina — vale para qualquer nó da árvore (template ou custom), não só pastas personalizadas, para permit…

#### `projetos/pendencias/actions.ts`

- `criarPendencia` — uploads:validar — Crava um apontamento posicional na prancha.
- `editarPendencia` — uploads:validar — Edita o texto de um apontamento (autor, enquanto aberto e sem tarefa).
- `classificarPendencia` — uploads:validar — Reclassifica um apontamento (item 11) — severidade/tipo, sem tocar no texto.
- `replicarPendencia` — uploads:validar — Replica um apontamento pra outras pranchas da mesma disciplina (item 30) — mesmo texto, mesma posição relativa (x,y), cada cópia com seu próprio número sequenc…
- `excluirPendencia` — uploads:validar — Exclui um apontamento (autor, enquanto aberto e sem tarefa) — **soft delete** (item 24).
- `enviarApontamentos` — uploads:validar — Fecha a rodada: agrupa as pendências abertas (sem tarefa) desta prancha em UMA tarefa, cada apontamento vira item de checklist, e notifica os responsáveis.
- `assumirCorrecaoPendencia` — projetos:ver — Projetista assume a correção (item 22) — o único estado 100% novo da máquina.
- `resolverPendencia` — projetos:ver — Projetista marca como resolvida (= aguardando verificação do validador).
- `marcarPendenciaResolvidaEmRevisao` — projetos:ver — Resolve uma pendência trazida de revisão anterior, registrando explicitamente a revisão atual.
- `reabrirPendencia` — projetos:ver — Volta pra fila: reabrir (de resolvida), largar a correção, ou reativar um adiado.
- `fecharPendencia` — uploads:validar — Validador encerra a pendência (aceita a resolução).
- `descartarPendencia` — uploads:validar — Validador marca "não procede" (item 22) — a justificativa passou a ser OBRIGATÓRIA.
- `adiarPendencia` — projetos:ver — Adia o apontamento — SÓ admin/supervisor (restrição do solicitante em R9).
- `responderPendencia` — projetos:ver — Responde num apontamento (item 39) — abre o ciclo pro projetista argumentar, pedir esclarecimento ou registrar o que fez, em vez de só mudar status.
- `criarApontamentoPadrao` — uploads:validar — Cadastra uma frase recorrente na biblioteca (item 10) — "cota ausente na planta baixa" e afins, pra não redigitar a cada revisão.
- `desativarApontamentoPadrao` — uploads:validar — Desativa um padrão (soft): sai do autocomplete sem sumir de quem já usou.
- `registrarUsoApontamentoPadrao` — uploads:validar — Marca que um padrão foi usado (item 10) — alimenta a ordenação do autocomplete pelo que a equipe mais usa.
- `calibrarPrancha` — uploads:validar — Define (ou substitui) a calibração de escala de uma PÁGINA da prancha (item 28), nos dois modos que o solicitante escolheu: declarar a escala (1:50) ou calibra…
- `anexarLinkPendencia` — projetos:ver — Anexa um LINK externo ao apontamento (item 12).
- `excluirAnexoPendencia` — projetos:ver — Remove um anexo (quem anexou, ou admin).
- `sugerirReincidencias` — uploads:validar — Sugere apontamentos já fechados parecidos com o texto sendo escrito (item 17).
- `marcarDocumentoLido` — projetos:ver — Avança a marca d'água de "já analisei até aqui" ao ABRIR a prancha (item 8).
- `referenciarPendencia` — projetos:ver — Liga dois apontamentos do mesmo projeto ("este problema é o mesmo do #12 da ARQ", item 13).
- `buscarAlvosReferencia` — projetos:ver — Alimenta o seletor de destino da referência (item 13).
- `removerReferenciaPendencia` — projetos:ver — Desfaz uma referência cruzada (quem ligou, ou admin).
- `excluirRespostaPendencia` — projetos:ver — Autor apaga a própria resposta (ou admin).

#### `projetos/pranchas/catalogo-actions.ts`

- `criarCatalogoPrancha` — configuracoes:gerir
- `editarCatalogoPrancha` — configuracoes:gerir
- `editarNomeItemListaMestre` — configuracoes:gerir — Lápis do catálogo (spec 2026-09-30, E9): só o nome da fase/tipo global — sigla e validade são da lente de uma versão.
- `definirAtivoItemListaMestre` — configuracoes:gerir — Arquivar/desarquivar fase ou tipo global pela lente Todas (E8): só `ativo`.
- `excluirCatalogoPrancha` — configuracoes:gerir

#### `projetos/receita/actions.ts`

- `definirValorContrato` — projetos:gerir — Define/atualiza o valor de contrato do projeto.
- `salvarComposicaoPreco` — projetos:gerir — Salva a composição de preço (memória de cálculo) do projeto, substituindo os itens.
- `gerarParcelas` — financeiro:gerir — Gera N parcelas de recebível (receita PREVISTA) para o que falta receber de `valorTotal` (o total do contrato menos o que já entrou pelas parcelas geradas), ve…
- `faturarEntrega` — financeiro:gerir — fatura a entrega de uma disciplina com o valor que quem fatura informa (a tela sugere o do item da proposta).
- `limparParcelas` — financeiro:gerir — Remove as parcelas GERADAS ainda em aberto do projeto (exclusão lógica).

#### `projetos/riscos/actions.ts`

- `criarRisco` — projetos:gerir
- `atualizarRisco` — projetos:gerir
- `excluirRisco` — projetos:gerir

#### `projetos/servicos/actions.ts`

- `criarServico` — projetos:gerir
- `editarServico` — projetos:gerir
- `excluirServico` — projetos:gerir

#### `projetos/subdisciplinas/actions.ts`

- `editarNomeSubdisciplina` — configuracoes:gerir — Lápis do catálogo (spec 2026-09-30, E9): só o nome da sub — validade e siglas são da lente de uma versão.
- `excluirSubdisciplina` — configuracoes:gerir — Exclusão definitiva — bloqueada se algum documento já apontar para esta sub (arquive em vez disso).
- `definirAtivoSubdisciplina` — configuracoes:gerir — Arquivar/desarquivar uma sub pela lente Todas (E8): mexe só em `ativo` — nome, validade e siglas ficam como estão (a faixa muda na lente da versão, A2).

#### `projetos/tipos-empreendimento/actions.ts`

- `salvarTipoEmpreendimento` — projetos:gerir
- `alternarTipoEmpreendimento` — projetos:gerir
- `moverTipoEmpreendimento` — projetos:gerir
- `excluirTipoEmpreendimento` — projetos:gerir

### rh

#### `rh/actions.ts`

- `solicitarFerias` — interno — Restrito a quem tem jornada controlada (`controlaJornada`, pela CONTRATAÇÃO — não pelo papel): férias são instituto celetista (e recesso, no estágio).
- `registrarHumor` — interno
- `registrarHumorFeedback` — interno — Feedback livre à empresa (do herocard).
- `validarAbono` — gestor de RH
- `validarFerias` — gestor de RH
- `lancarFeriasColaborador` — gestor de RH — RH/admin registra férias de um colaborador SEM solicitação prévia dele (CLT art.
- `editarFeriasPendente` — interno — Edição livre de férias AINDA PENDENTES pelo próprio funcionário (antes de qualquer aprovação).
- `proporAlteracaoFerias` — interno — Propõe nova data para férias JÁ APROVADAS.
- `responderAlteracaoFerias` — interno — A contraparte responde à proposta de alteração: aprovar aplica a nova data (o lado de quem propôs já estava aprovado, então uma aprovação completa a dupla); re…

#### `rh/banco/actions.ts`

- `fecharBancoMesEquipe` — gestor de RH — Fecha o banco de horas do mês para quem tem jornada controlada (vínculo CLT/ estágio vigente no mês): congela o saldo do mês e o acumulado (carry-forward).
- `recalcularBancoHistorico` — gestor de RH — Recalcula os meses já fechados a partir de `ano`/`mes`, do mais antigo para o mais recente (no máximo `MAX_MESES_RECALCULO` por chamada).

#### `rh/cadastro/actions.ts`

- `proporAlteracaoCadastro` — logado — Auto-serviço: o colaborador PROPÕE alterações no próprio cadastro (contato/endereço/ emergência/banco).
- `aprovarAlteracaoCadastro` — gestor de RH — RH aprova: aplica o diff (só whitelist) no User e limpa o pendente.
- `rejeitarAlteracaoCadastro` — gestor de RH — RH rejeita: descarta o pendente (nada muda no User) e avisa o autor com o motivo.

#### `rh/cadastro/pedido-actions.ts`

- `pedirAtualizacaoDados` — gestor de RH — RH pede a UMA pessoa que complete os próprios dados.
- `pedirAtualizacaoEmLote` — gestor de RH — RH pede a TODOS com cadastro incompleto que tenham algo a preencher e nenhum pedido aberto.
- `reenviarLembretePedido` — gestor de RH — Reenvia o aviso de um pedido aberto.
- `cancelarPedidoDados` — gestor de RH — Cancela um pedido aberto: a faixa some.
- `preencherMeusDados` — interno — A pessoa preenche os campos VAZIOS do próprio cadastro.
- `confirmarMeusDados` — interno — "Está tudo certo": a pessoa confirma que o cadastro continua certo (reconfirmação anual).
- `pedirReconfirmacaoEmLote` — gestor de RH — RH pede a TODOS (sem pedido aberto) que confiram os dados.

#### `rh/catalogos/actions.ts`

- `criarCargo` — rh:catalogos
- `editarCargo` — rh:catalogos
- `arquivarCargo` — rh:catalogos
- `excluirCargo` — rh:catalogos
- `criarDepartamento` — rh:catalogos
- `editarDepartamento` — rh:catalogos
- `arquivarDepartamento` — rh:catalogos
- `excluirDepartamento` — rh:catalogos
- `reordenarCargos` — rh:catalogos — Reordena a lista inteira, normalizando `ordem` para 0..n-1.
- `reordenarDepartamentos` — rh:catalogos

#### `rh/ciclo/actions.ts`

- `abrirCiclo` — gestor de RH — Abre a lista de entrada ou de saída de uma pessoa a partir de uma lista-modelo.
- `marcarItemCiclo` — interno — Marca ou desmarca um item.
- `cancelarCiclo` — gestor de RH — Cancela um ciclo em andamento (ex.: desligamento cancelado).
- `salvarModeloCiclo` — gestor de RH — Cria ou edita uma lista-modelo inteira (cabeçalho + itens, que são substituídos).
- `arquivarModeloCiclo` — gestor de RH — Arquiva ou reativa uma lista-modelo.

#### `rh/contas/actions.ts`

- `adicionarContaBancaria` — rh:folha · gestor de RH
- `editarContaBancaria` — rh:folha · gestor de RH
- `removerContaBancaria` — rh:folha · gestor de RH
- `definirPrincipal` — rh:folha · gestor de RH
- `proporContaBancaria` — logado — Sem `roles`: qualquer colaborador autenticado propõe — mesmo padrão de `proporAlteracaoCadastro`.
- `aprovarContaPendente` — gestor de RH — RH aprova: aplica a proposta em `ContaBancariaColaborador` e limpa o pendente.
- `rejeitarContaPendente` — gestor de RH — RH recusa: descarta a proposta (nada muda em ContaBancariaColaborador) e avisa o motivo.

#### `rh/contratacao/actions.ts`

- `trocarContratacao` — gestor de RH — Troca a contratação de quem já está cadastrado (efetivar estagiário como CLT, corrigir um cadastro errado, etc.) — abre um vínculo NOVO via `aplicarVinculo`; o…

#### `rh/contratual/actions.ts`

- `registrarAlteracaoContratualAction` — gestor de RH — Cargo, departamento e salário deixaram de ser editados no dialog de Cadastro (2.4): formam UM estado contratual com vigência e motivo, não campos soltos como C…

#### `rh/desenvolvimento/actions.ts`

- `definirLideranca` — gestor de RH — Define (ou troca) a liderança direta: encerra a ativa hoje e abre a nova.
- `encerrarLideranca` — gestor de RH
- `definirCadencia` — interno — Cadência do 1:1 — RH ou o líder (decisão: mensal por padrão, o líder pode mudar).
- `salvarObjetivo` — interno — Objetivos
- `mudarStatusObjetivo` — interno
- `salvarEncontro` — interno — Encontros 1:1
- `excluirEncontro` — interno

#### `rh/desligamento/actions.ts`

- `desligarColaborador` — gestor de RH — Desliga a pessoa: último dia do vínculo + último dia com login, escolhidos pelo RH.
- `cancelarDesligamentoAction` — gestor de RH — Desfaz um desligamento agendado — só enquanto o vínculo ainda não foi encerrado.

#### `rh/documentos/actions.ts`

- `definirValidadeDocumento` — gestor de RH — RH define (ou tira) a validade.
- `conferirDocumento` — gestor de RH — RH confere um documento enviado pela própria pessoa.
- `removerMeuDocumento` — interno — A pessoa tira um documento que ELA enviou, enquanto o RH ainda não conferiu.

#### `rh/encargos/actions.ts`

- `salvarFaixasEncargo` — gestor de RH — Substitui todas as faixas de um tipo (inss/irrf) — replace-all transacional.
- `salvarDeducaoDependente` — gestor de RH — Define o valor da dedução de IRRF por dependente.

#### `rh/escalas/actions.ts`

- `salvarEscalaContratacao` — ponto:gerir_escalas — Salva a grade padrão (7 dias) de uma contratação — vale para todo colaborador dessa contratação que não tem escala própria.
- `salvarEscalaUsuario` — ponto:gerir_escalas — Salva/ativa a grade personalizada (7 dias) de um usuário — passa a substituir a da contratação.
- `removerEscalaUsuario` — ponto:gerir_escalas — Remove a escala personalizada — o usuário volta a seguir a escala da contratação.

#### `rh/feedback/actions.ts`

- `registrarFeedback` — gestor de RH — D5 Feedback RH
- `removerFeedback` — gestor de RH

#### `rh/feriados/actions.ts`

- `salvarFeriado` — gestor de RH
- `excluirFeriado` — gestor de RH
- `salvarPeriodoRecesso` — gestor de RH — Recesso em período: um `Feriado` tipo "recesso" por dia de `inicio` a `fim` (fins de semana inclusive).
- `excluirPeriodoRecesso` — gestor de RH — Exclui um recesso inteiro (os dias da linha agrupada).
- `salvarFeriadoRecorrente` — gestor de RH — Cria/atualiza um feriado recorrente de data fixa (repete todo ano por dia/mês).
- `excluirFeriadoRecorrente` — gestor de RH
- `importarFeriadosNacionais` — gestor de RH — Importa os feriados nacionais do ano (fixos + móveis).

#### `rh/folha/actions.ts`

- `criarFolha` — gestor de RH
- `gerarHoleritesAutomatico` — gestor de RH — Gera holerites automaticamente p/ **CLT** com salário base (INSS/IRRF + dependentes).
- `salvarHolerite` — gestor de RH — Cria ou substitui o holerite de um colaborador na folha (itens inteiros).
- `removerHolerite` — gestor de RH
- `salvarTotaisDaFolha` — gestor de RH — INSS e IRRF descontados dos funcionários e FGTS do mês (R4): vêm do resumo do PDF do contador e o RH corrige aqui antes de fechar.
- `fecharFolha` — gestor de RH — Fecha a folha: o líquido real vai para a conta a pagar da competência (Folha CLT), que continua EM ABERTO até o pagamento — fechar não é pagar (decisão do dono…
- `reabrirFolha` — gestor de RH — Reabre a folha para corrigir holerites, com motivo.
- `enviarHolerites` — gestor de RH — Envia os holerites da folha por e-mail (exige SMTP configurado).
- `vincularRubricaExterna` — gestor de RH
- `vincularMatriculaExterna` — gestor de RH
- `ignorarMatriculaExterna` — gestor de RH — PDF do contador tem gente que nunca vai ter usuário aqui (achado no primeiro import real, 2026-09-13) — sem isto o import travaria pra sempre pedindo cadastro…
- `designorarMatriculaExterna` — gestor de RH — Desfaz um "ignorar" clicado por engano — achado no review desta mesma feature: sem isto, a única forma de reverter era editar o banco à mão, porque a matrícula…
- `assinarHolerite` — logado — Assinatura eletrônica do funcionário, dentro do sistema.
- `lembrarAssinaturaHolerite` — gestor de RH — Botão de RH pra cutucar quem ainda não assinou (espelha `lembrarAssinaturaRecibo`, achado do advisor aplicado de saída aqui: o toast precisa dizer se a pessoa…

#### `rh/funcionarios/actions.ts`

- `consultarCep` — acesso conferido no corpo da função — Consulta CEP (autofill do endereço no wizard).
- `cadastrarFuncionario` — gestor de RH — Item 4: cadastro completo de colaborador — cria a conta de acesso (better-auth), grava os dados pessoais/endereço/bancários/contratuais e, opcionalmente, inici…
- `editarCadastroFuncionario` — gestor de RH — Item 4: edita o cadastro de um colaborador existente — identidade, endereço, contato e registro profissional (não altera conta/e-mail).
- `adicionarDependente` — gestor de RH
- `editarDependente` — gestor de RH
- `removerDependente` — gestor de RH
- `salvarDataAdmissao` — gestor de RH — Define a data de admissão do colaborador (base do período aquisitivo de férias).
- `adicionarDocumentoFuncionario` — gestor de RH
- `removerDocumentoFuncionario` — gestor de RH

#### `rh/habilidades/actions.ts`

- `criarHabilidade` — interno — Cria uma competência.
- `publicarHabilidade` — gestor de RH — RH publica uma competência proposta (ou muda a categoria).
- `excluirHabilidade` — interno
- `alternarHabilidadeUsuario` — recursos:gerir — Vincula/desvincula habilidade de um usuário (atalho da matriz de Recursos, sem nível).
- `declararMeuNivel` — interno — A pessoa declara o próprio nível numa competência publicada.
- `removerMinhaHabilidade` — interno — A pessoa tira uma competência da própria lista.
- `definirNivelPessoa` — interno — Coordenação/RH define o nível de alguém e, se quiser, já valida.
- `salvarNecessidade` — projetos:gerir · interno
- `removerNecessidade` — projetos:gerir · interno

#### `rh/nf/actions.ts`

- `validarNF` — gestor de RH — Gestor aprova/rejeita a NF do PJ.

#### `rh/pessoas-juridicas/actions.ts`

- `criarPessoaJuridica` — gestor de RH
- `editarPessoaJuridica` — gestor de RH
- `alternarAtivoPessoaJuridica` — gestor de RH
- `atribuirMembroPJ` — gestor de RH — Vincula/desvincula um perfil de projetista a uma PJ (User.pjId).

#### `rh/pessoas/actions.ts`

- `carregarPontoPessoa` — logado — Carrega o resumo de ponto do mês de UMA pessoa — sob demanda (a aba Ponto só dispara isto quando aberta), pois `espelhoMes` é a leitura mais cara da ficha.

#### `rh/rateio/actions.ts`

- `fecharRateioMes` — gestor de RH — Fecha o rateio do mês (R3): só mês terminado e ainda não fechado — mudar um mês fechado é reabrir com motivo.
- `reabrirRateioMes` — gestor de RH — Reabre um mês fechado com motivo (decisão 17): apaga o fechamento e guarda o que havia no histórico.
- `recalcularRateioMes` — gestor de RH — Refaz um mês fechado no cálculo antigo com o cálculo novo, com motivo e registro (decisão 8).

#### `rh/rateio/fechamento/detalhe-actions.ts`

- `buscarDetalheDoMesRateio` — acesso conferido no corpo da função — Detalhe de um mês da tela do rateio.

#### `rh/tabela-encargos/actions.ts`

- `criarVersaoEncargos` — gestor de RH
- `excluirVersaoEncargos` — gestor de RH
- `definirAgenteIntegracao` — gestor de RH

### suporte

#### `suporte/actions.ts`

- `abrirTicket` — logado — Qualquer usuário autenticado abre ticket.
- `responderTicket` — logado
- `mudarStatusTicket` — gestor de RH — Mudar status: gestores.

### tarefas

#### `tarefas/actions.ts`

- `criarTarefa` — interno
- `editarTarefa` — interno
- `moverTarefa` — interno — Drag do Kanban. Responsáveis, criador e perfis globais podem mover; tarefa bloqueada não entra em coluna concluída.
- `toggleItemTarefa` — interno
- `arquivarTarefa` — interno
- `comentarTarefa` — interno
- `removerComentario` — interno

### treinamentos

#### `treinamentos/actions.ts`

- `previaVideoYoutubeAction` — treinamentos:gerir · interno
- `criarVideoAction` — treinamentos:gerir · interno
- `editarVideoAction` — treinamentos:gerir · interno
- `publicarVideoAction` — treinamentos:gerir · interno
- `despublicarVideoAction` — treinamentos:gerir · interno
- `moverVideoAction` — treinamentos:gerir · interno
- `arquivarVideoAction` — treinamentos:gerir · interno
- `desarquivarVideoAction` — treinamentos:gerir · interno
- `excluirVideoAction` — treinamentos:gerir · interno
- `registrarVisualizacaoAction` — interno — Assistir é de todo interno: sem permissão de catálogo.

### uploads

#### `uploads/actions.ts`

- `validarEntrega` — aprovacoes:disciplina — REGRA DE OURO: valida a entrega da disciplina (exige pacotes configurados em exigePacoteA/B).
- `validarArquivo` — uploads:validar — Valida um único arquivo (validação parcial).
- `reverterValidacaoArquivo` — uploads:validar — Desfaz a validação de um arquivo (antes de finalizar a entrega).
- `solicitarAjusteArquivo` — uploads:validar — Solicita ajuste em um arquivo (com motivo) e notifica autor + responsáveis.
- `validarArquivosLote` — uploads:validar — Valida VÁRIOS arquivos de uma vez (seleção múltipla no explorer / painel de Aprovações).

#### `uploads/ciclo/actions.ts`

- `previaDoEnvio` — arquivos:enviar — O que o diálogo do envio mostra antes de enviar: a descrição que o carimbo dá para esta revisão (ou por que ela bloqueia).
- `enviarParaAnalise` — arquivos:enviar
- `devolverRevisao` — arquivos:publicar
- `publicarRevisao` — arquivos:publicar
- `arquivarRevisao` — arquivos:publicar
- `aplicarControlePasta` — arquivos:alterar_status — Liberar para obra / enviar ao cliente à mão (só em revisão publicada).
- `marcarEmRevisao` — arquivos:alterar_status — Marca a revisão publicada como "Em revisão" (o cliente pediu ajuste); sai sozinha quando a próxima é publicada.
- `aplicarBloqueioOuRestricao` — arquivos:bloquear — Bloqueio e restrição manuais — decisão de responsabilidade técnica, permissão própria.
- `removerControlePasta` — arquivos:alterar_status
- `removerBloqueioOuRestricao` — arquivos:bloquear
- `salvarConfigDocumentos` — projetos:ver — configuração do ciclo por projeto — só administrador (D8).

#### `uploads/ciclo/pendencias-actions.ts`

- `dispensarPendencia` — notificacoes:gestao · interno — Ações da tela de pendências documentais.
- `desfazerDispensaPendencia` — notificacoes:gestao · interno

#### `uploads/listas.ts`

- `criarListaDocumentos` — projetos:ver
- `renomearListaDocumentos` — projetos:ver
- `excluirListaDocumentos` — projetos:ver
- `adicionarDocumentoLista` — projetos:ver
- `removerDocumentoLista` — projetos:ver

#### `uploads/nomenclatura/extensoes-actions.ts`

- `criarExtensaoArquivo` — configuracoes:gerir
- `editarExtensaoArquivo` — configuracoes:gerir
- `excluirExtensaoArquivo` — configuracoes:gerir
- `cadastrarExtensaoDesconhecida` — configuracoes:gerir — Cadastra a partir de uma extensão vista no acervo sem passar por todo o formulário.

### usuarios

#### `usuarios/actions.ts`

- `criarUsuario` — usuarios:gerir
- `editarUsuario` — usuarios:gerir
- `desativarUsuario` — usuarios:gerir
- `excluirUsuario` — usuarios:gerir · superusuário — Exclusão DEFINITIVA (admin) de um usuário já desativado e SEM histórico de atividade.
- `reativarUsuario` — usuarios:gerir
- `atualizarNomeExibicao` — logado — Auto-serviço: o próprio usuário define seu nome de EXIBIÇÃO (`name`), mostrado nas telas.
- `enviarLinkNovaSenhaUsuario` — usuarios:gerir — Manda para a pessoa o link de "Criar nova senha" (o mesmo do "Esqueci minha senha").
- `resetarSenhaUsuario` — usuarios:gerir

#### `usuarios/preferencias/actions.ts`

- `atualizarMeuPerfil` — logado — Atualiza o próprio perfil (nome + telefone).
- `salvarPreferencia` — logado — Salva uma preferência (chave-valor) do usuário atual no store dedicado (E8).

## 4. Rotas de API

Só upload (multipart), link público por token, download/streaming e saúde; o resto é Server Action.

- `GET /api/auditoria/export`
- `? /api/auth/[...all]`
- `POST /api/avatar` — Upload do avatar do próprio usuário: redimensiona p/ 256×256 (sharp) e grava no storage.
- `GET /api/avatar/[userId]` — Serve o avatar (PNG) de um usuário.
- `GET /api/avisos/[id]/imagem` — Serve a imagem de um aviso (JPEG).
- `POST /api/avisos/imagem` — Recebe a imagem de um Aviso Geral, normaliza (sharp: reorienta + limita a `LADO_MAX`, JPEG) e devolve o caminho relativo p/ a action persistir em `Aviso.imagem…
- `GET /api/cep/[cep]`
- `GET /api/certidoes/[id]/download` — Download do arquivo ATUAL de uma certidão (cache em `Certidao.arquivoPath`).
- `POST /api/certidoes/[id]/versao` — Upload de nova versão de certidão (multipart) — anexo inicial OU renovação.
- `GET /api/certidoes/exportar` — Exporta o panorama de certidões (tipo/descrição/validade/status/responsável/versões) em .xlsx.
- `GET /api/certidoes/versoes/[id]/download` — Download de uma versão histórica específica de certidão.
- `GET /api/certidoes/zip` — ZIP com o arquivo ATUAL de um conjunto de certidões — filtrado por `?ids=` (lista separada por vírgula), `?tipoIds=`, `?vencidas=1`, ou nenhum (= todas).
- `POST /api/chat/anexo` — Upload de anexo de chat.
- `GET /api/chat/anexo/[mensagemId]` — Serve o anexo de uma mensagem.
- `GET /api/chat/anexo/item/[anexoId]` — Serve um anexo (múltiplos por mensagem) da tabela MensagemAnexo.
- `GET /api/chat/bootstrap` — Dados do chat carregados sob demanda (ao abrir o chat flutuante) — não pesa cada navegação.
- `GET /api/chat/busca` — Busca de mensagens nos canais do usuário (C4-4).
- `GET /api/chat/canais/[canalId]/mensagens`
- `GET /api/chat/canais/[canalId]/uploads` — Lista os arquivos (uploads) do projeto vinculado ao canal, para anexar no chat sem reenviar.
- `GET /api/chat/estado` — Estado leve do chat para o provider global (badge + som + não perturbe).
- `GET POST /api/chat/grupo/[canalId]/capa` — Serve a imagem de capa somente a membros do grupo ou moderadores do chat.
- `GET /api/chat/referencias` — Busca leve de referências internas para o chat (Projeto/Documento), para inserir um deep-link na mensagem.
- `POST /api/comercial/anexos` — Recebe um anexo de lead (proposta, e-mail de solicitação, referências) e devolve os metadados para a action `adicionarAnexoLead` persistir.
- `GET /api/comercial/anexos/[id]/download` — Baixa um anexo de lead.
- `GET /api/comercial/export/contatos` — Export CSV de Contatos (F4.6) — "lista de abordagem": pessoas alcançáveis por uma prospecção que bate nos filtros ATIVOS do board (mesmas chaves de URL de `/co…
- `GET /api/comercial/export/empresas` — Export CSV de Empresas (F4.6) — mesmos filtros de `/clientes` (mesmas chaves de URL).
- `GET /api/comercial/export/inteligencia` — mesmo parser, DTO e fórmulas da página; a URL do download é o recorte exportado.
- `GET /api/comercial/export/negociacoes` — Export CSV de Negociações (F4.6) — mesmo `where` do board (`whereNegociacao`), mesmas chaves de URL de `/comercial/negociacoes`.
- `GET /api/comercial/export/prospeccoes` — Export CSV de Prospecções (F4.6) — mesmo `where` base do board (`funilProspeccao`) mais os filtros da URL atual, mesmas chaves de `/comercial/prospeccao`.
- `POST /api/comercial/importacao` — Upload + parse da planilha (preview) do Comercial (F4.5).
- `GET /api/comercial/propostas/[id]/versoes/[numero]/pdf` — PDF arquivado de UMA versão específica (F5.13) — o aceite literal da tarefa: "baixar o PDF da versão 1 depois de salvar a versão 2 devolve o documento da v1".
- `POST /api/comercial/propostas/pdf-externo` — Recebe o PDF de uma proposta montada fora do sistema (ADR-0005) e devolve os metadados para a action `registrarVersaoExterna` gravar na versão.
- `POST GET /api/configuracoes/empresa/logo` — Upload do logo pro timbrado (mesmo padrão de `/api/avisos/imagem`: normaliza e devolve o caminho, quem persiste em `ConfigSistema` é a action `salvarDadosEmpre…
- `POST /api/configuracoes/nomenclatura/catalogo-planilha` — Lê a planilha do padrão de disciplinas (CARD/SUB) e devolve a PRÉVIA do que a importação faria na versão — não grava nada.
- `GET /api/coordenacao/bcf` — Exporta apontamentos de coordenação como `.bcfzip` (BCF 2.1) para abrir no Revit/Navisworks/BIMcollab.
- `GET /api/coordenacao/frag/[uploadId]` — Serve o .frag (modelo convertido p/ o viewer 3D) em streaming.
- `POST /api/coordenacao/snapshot` — Anexa o snapshot (PNG do canvas 3D) a um apontamento já criado — criação em dois passos: a action cria a linha e retorna o id, o client renderiza a câmera capt…
- `GET /api/coordenacao/snapshot/[id]` — Serve o snapshot (PNG) de um apontamento — mesmo gate do viewer/frag (`veModelosDoProjeto`).
- `GET /api/custos/[id]/caderno.pdf` — PDF do caderno de quantitativos — renderiza a rota /caderno-print autenticada por cookie.
- `GET /api/custos/[id]/caderno.xlsx` — Caderno de quantitativos em XLSX.
- `GET /api/custos/[id]/planilha.pdf` — PDF da planilha orçamentária — renderiza a rota /print autenticada por cookie (padrão do projeto).
- `GET /api/custos/[id]/planilha.xlsx` — Planilha orçamentária (sintética ou analítica) em XLSX.
- `POST /api/custos/cotacoes/anexo` — Upload de anexo de proposta (PDF/e-mail da cotação recebida) → devolve metadata.
- `GET /api/custos/cotacoes/anexo/[id]`
- `POST DELETE /api/custos/importar-base` — Recebe o workbook "Referência" do SINAPI (.xlsx) e devolve o caminho salvo — a action `iniciarImportacaoBase` enfileira o job a partir dele.
- `POST /api/documentos` — Upload multipart de um documento do cliente.
- `GET /api/documentos/[id]/download`
- `GET /api/documentos/[id]/dxf` — Export DXF (carimbo/layout vetorial) do modelo — para inserir no CAD das pranchas.
- `GET /api/documentos/[id]/pdf` — PDF server-side do documento: o Chrome (CHROME_PATH) navega na própria página de preview (reaproveita o cookie de sessão) e imprime em A4 — idêntico ao preview…
- `GET /api/documentos/gerados/[id]/pdf` — PDF de um DocumentoGerado (snapshot): navega na página /documentos/gerados/[id].
- `POST /api/documentos/imagens` — Upload de imagem (logo/carimbo/foto) para usar no elemento `imagem` do Estúdio de Documentos.
- `GET /api/documentos/imagens/[arquivo]` — Serve (inline) uma imagem salva em "documentos/imagens" para uso em <img src> no editor, no preview e no PDF (Puppeteer navega com o cookie de sessão).
- `GET /api/dwg/[desenhoId]/dxf` — Serve o .dxf (DWG convertido) em streaming, texto puro — o client parseia com `dxf-parser` (import dinâmico, ver dwg-viewer.tsx).
- `POST /api/engenharia/normas` — Recebe o PDF de uma norma técnica e devolve a metadata p/ a action persistir.
- `GET /api/engenharia/normas/[id]/download`
- `POST /api/engenharia/padroes` — Recebe o arquivo de um padrão técnico e devolve a metadata p/ a action persistir.
- `GET /api/engenharia/padroes/[id]/download`
- `POST /api/engenharia/referencias` — Recebe o anexo de uma referência técnica e devolve a metadata p/ a action persistir.
- `GET /api/engenharia/referencias/[id]/download`
- `GET /api/estudos/[id]/memoria` — Memória do estudo em PDF, Word ou Excel (`?formato=`).
- `GET /api/ferramentas/calculos/[id]/docx` — Memória de cálculo em Word (.docx).
- `GET /api/ferramentas/calculos/[id]/dxf` — DXF do desenho da ferramenta (dispatcher por ferramenta).
- `GET /api/ferramentas/calculos/[id]/pdf` — PDF da memória de cálculo (puppeteer + setContent).
- `GET /api/ferramentas/calculos/[id]/xlsx` — Memória de cálculo em Excel (.xlsx).
- `GET /api/financeiro/contabil/arquivo` — Baixa uma exportação contábil JÁ REGISTRADA (`exportarMesContabil` grava e audita; aqui só se lê o registro, para o arquivo ser exatamente o que ficou guardado…
- `POST /api/financeiro/contas/export`
- `POST /api/financeiro/documentos` — Recebe o arquivo do documento financeiro (NF/contrato) e devolve a metadata.
- `GET /api/financeiro/documentos/[id]/download`
- `GET /api/financeiro/extrato/xlsx` — Extrato de uma conta no mês, em Excel (mock "Extrato por conta").
- `POST /api/financeiro/extratos`
- `POST /api/financeiro/folha-projetistas/comprovante` — Upload de comprovante de um pagamento de produção → devolve metadata pra `anexarComprovantePagamento` (F8/D26).
- `GET /api/financeiro/folha-projetistas/comprovante/[id]` — Download de comprovante de pagamento de produção (G6/B3) — par estreito da rota de anexo de Lançamentos (`api/financeiro/lancamentos/anexo/[id]`), que gate `fi…
- `GET /api/financeiro/folha-projetistas/export` — Exporta a folha de produção respeitando os filtros ativos (status/projetista/projeto/ período/busca) e a ordenação da tabela — GET com os mesmos search params…
- `POST /api/financeiro/importacao` — Upload + parse da planilha (preview).
- `POST /api/financeiro/lancamentos/anexo` — Upload de comprovante de lançamento → devolve metadata.
- `GET /api/financeiro/lancamentos/anexo/[id]`
- `GET /api/financeiro/recibos/[id]/pdf` — PDF do recibo de produção (G5/D36).
- `GET /api/financeiro/relatorios/dimensao/xlsx`
- `GET /api/financeiro/relatorios/dre/xlsx`
- `POST /api/financeiro/relatorios/rentabilidade/export`
- `GET /api/health` — Health check para monitoramento (Uptime Kuma local, load balancer, etc.).
- `POST /api/juridico/docs/[id]/versao` — Upload de nova versão de documento jurídico (multipart).
- `GET /api/juridico/versoes/[id]/certificado` — Certificado de conclusão da assinatura, em PDF (Fase E).
- `GET /api/juridico/versoes/[id]/download`
- `POST /api/licitacoes/[id]/doc` — Upload de documento da licitação (cria doc + versão, ou nova versão se título igual).
- `GET /api/licitacoes/[id]/processo/pdf` — PDF do processo de licitação: o Chrome (CHROME_PATH) navega na página de impressão /licitacoes/[id]/processo (reutilizando o cookie de sessão) e imprime em A4.
- `GET /api/licitacoes/export/xlsx`
- `GET /api/licitacoes/versoes/[id]/download`
- `GET POST /api/p/aceite/[token]`
- `GET /api/p/arquivos/[token]/[uploadId]` — Download público (sem login) de um arquivo do projeto, via link somente-leitura.
- `GET /api/p/arquivos/[token]/art/[id]` — Download público (sem login) do PDF de uma ART do projeto, via link somente-leitura.
- `GET /api/p/arquivos/[token]/zip` — Download público (.zip) dos arquivos de um link somente-leitura.
- `POST /api/p/assinar/[token]` — Assinatura externa por link (Fase F).
- `GET /api/p/assinar/[token]/documento` — Serve o documento para o signatário externo (Fase F).
- `GET /api/p/certidoes/[token]/[id]` — Download público (sem login) de uma certidão, via link somente-leitura.
- `GET /api/p/certidoes/[token]/zip` — Download público (.zip) de todas as certidões liberadas por um link somente-leitura.
- `GET PUT /api/p/inputs/[token]`
- `PUT /api/p/inputs/[token]/briefing` — Salva o briefing de Start preenchido pelo cliente via link público (sem login).
- `GET /api/patrimonio/export`
- `GET /api/patrimonio/ti/[id]/pdf` — PDF do relatório por máquina (puppeteer + setContent).
- `GET /api/pedidos-cliente/anexo/[id]` — Download de um anexo do pedido de revisão do cliente: a coordenação (`arquivos:alterar_status` + a mesma muralha de aceitar/recusar — na prancha, a da discipli…
- `POST /api/pendencias/anexo` — Anexa um ARQUIVO ao apontamento (item 12).
- `GET /api/pendencias/anexo/[id]` — Serve um anexo de apontamento (item 12).
- `GET /api/pendencias/bcf` — Exporta apontamentos (Pendencia) de uma prancha como `.bcfzip` (BCF 2.1) — item 36.
- `POST /api/pendencias/pdf-carimbado` — PDF carimbado da prancha (itens 20 e 25) — o original com os apontamentos desenhados por cima e o bloco de análise no rodapé.
- `GET /api/pendencias/relatorio` — Relatório de apontamentos em planilha (item 20, parte "relatório") — a metade barata do item: `exceljs` já existia no projeto e nada aqui depende do PDF carimb…
- `POST /api/pendencias/thumb` — Anexa a miniatura do recorte a um apontamento já criado (item 14, R6) — criação em DOIS passos, igual ao snapshot da Coordenação: a Server Action cria a linha…
- `GET /api/pendencias/thumb/[id]` — Serve a miniatura do recorte de um apontamento (item 14) — mesmo gate de acesso ao projeto das rotas irmãs (`/api/pendencias/bcf`, `/api/pendencias/pdf-carimba…
- `GET /api/planejamento/[projetoId]/eap-export`
- `GET /api/planejamento/[projetoId]/pdf` — PDF do cronograma (gantt) de um projeto via puppeteer.
- `POST /api/planejamento/modelos/previa` — Lê um XML do MS Project e devolve a prévia do modelo de EAP (estrutura + conferência).
- `POST /api/portal/aprovacoes/[aprovacaoId]/comprovante`
- `GET /api/portal/aprovacoes/comprovantes/[comprovanteId]`
- `GET /api/portal/atas/arquivos/[arquivoId]`
- `POST /api/portal/atas/importar`
- `GET /api/portal/contratos/[pedidoId]/arquivo` — PDF do contrato que a equipe pediu para assinar, para a conta do portal do cliente (spec `docs/superpowers/specs/2026-11-21-portal-assinatura-contrato-design.m…
- `POST /api/portal/documentos`
- `POST /api/portal/mensagens/[mensagemId]/anexos`
- `GET /api/portal/mensagens/anexos/[anexoId]`
- `POST /api/portal/pedidos/[id]/anexos`
- `POST /api/portal/pedidos/[id]/marcacoes/[marcacaoId]/imagem`
- `GET /api/portal/projetos/[projetoId]/arquivos/[uploadId]` — Download de um arquivo das entregas pelo portal do cliente.
- `GET /api/portal/projetos/[projetoId]/arquivos/art/[id]` — Download do PDF de uma ART do projeto pelo portal do cliente.
- `GET /api/portal/projetos/[projetoId]/arquivos/zip` — Download (.zip) das entregas de um projeto pelo portal do cliente.
- `GET /api/portal/projetos/[projetoId]/modelos/[modeloId]` — `.frag` de um modelo 3D pelo portal do cliente (spec 2026-11-20, D4/D5).
- `GET /api/projetos/[id]/lista-mestre` — Lista Mestre de uma disciplina, montada dos documentos validados em Pranchas.
- `GET /api/projetos/[id]/registro-documentos` — Registro de documentos do projeto (`.xlsx`): situação de cada documento no ciclo, com datas, cliente, obra e aprovação.
- `POST /api/projetos/art` — Recebe o PDF de uma ART e devolve os metadados para a action `anexarArquivoArt` persistir.
- `GET /api/projetos/art/[id]/download` — Baixa o PDF de uma ART.
- `GET /api/projetos/carteira`
- `POST DELETE /api/push/subscribe`
- `POST /api/rh/abono` — Solicitação / aviso de ausência da PRÓPRIA pessoa — nasce pendente.
- `GET /api/rh/abono/[id]/atestado` — `?ver=1` abre no navegador (só PDF/imagem); sem ele — ou para outros formatos — baixa.
- `POST /api/rh/abono/lancar` — Lançamento de abono / atestado PELO RH, sem solicitação do colaborador (espelho de `lancarFeriasColaborador`).
- `POST /api/rh/folha/importar` — Import da folha CLT a partir do PDF do contador (plano 2026-09-13-folha-clt-import-assinatura.md, P2).
- `POST /api/rh/funcionarios/documentos` — Recebe documento de RH e devolve metadata para a action persistir.
- `GET /api/rh/funcionarios/documentos/[id]/download`
- `GET /api/rh/holerite/[id]/pdf` — PDF do holerite CLT (P3, espelha `/api/financeiro/recibos/[id]/pdf`).
- `POST /api/rh/meus-documentos` — A própria pessoa envia um documento para o cadastro dela (Minha conta).
- `POST /api/rh/nf`
- `GET /api/rh/nf/[id]/download`
- `GET /api/rh/produtividade/export` — Item 7: export CSV do relatório de produtividade (formato longo, 1 linha por projetista×período).
- `POST /api/suporte/anexo` — Upload de anexo de mensagem de ticket de suporte (imagem/vídeo/documento).
- `GET /api/suporte/anexo/[mensagemId]` — Serve o anexo de uma mensagem de ticket (autor do ticket ou gestor).
- `POST /api/t/proposta/[token]/documentos` — Upload público (sem login) de material do cliente numa proposta, por token.
- `GET /api/t/proposta/[token]/pdf` — PDF público da proposta — acesso por token (sem login), equivalente ao `/a/proposta/[token]`.
- `GET /api/t/proposta/[token]/pixel` — Pixel de rastreio: registra a abertura da proposta pelo cliente.
- `POST /api/tarefas/anexo` — Upload de anexo de comentário de tarefa.
- `GET /api/tarefas/anexo/[comentarioId]` — Serve o anexo de um comentário de tarefa (internos).
- `POST /api/uploads`
- `GET /api/uploads/[id]/download`
- `POST /api/uploads/chunk` — Recebe UM pedaço de um upload chunked.
- `GET /api/uploads/disciplina/[disciplinaId]/zip`
- `GET /api/uploads/pasta/zip` — .zip de uma pasta da aba Arquivos: disciplina, fase (`fase`) ou formato (`fase` + `ext`).
- `GET /api/uploads/zip` — Zip sob demanda de um conjunto de uploads (por id).
- `POST /api/uso/acesso` — Beacon de navegação: registra um page-view (AcessoPagina) por mudança de rota.

## 5. Rotinas automáticas

Jobs agendados (pg-boss, horário de São Paulo, formato cron: minuto hora dia mês dia-da-semana).

- `limpeza-pdfs-externos` — `30 3 * * *` — madrugada: fora do horário de uso, antes dos alertas das 08h
- `automacoes-comerciais` — `20 8 * * *` — diário 08:20 — depois dos alertas gerais, direto ao responsável
- `alertas-diarios` — `0 8 * * *` — 08:00 — prazos de disciplina, inadimplência, certidões, licitações
- `lembrete-ponto` — `15 9 * * 1-5` — dias úteis 09:15
- `snapshot-qualidade` — `0 2 1 * *` — dia 1º às 02:00 — foto do mês anterior
- `alerta-rateio` — `0 8 3 * *` — dia 3 às 08:00 — rateio do mês anterior ainda aberto
- `gerar-recorrentes` — `0 6 * * *` — diário 06:00
- `snapshot-dashboard` — `30 23 * * *` — diário 23:30 — foto dos KPIs do dia
- `rotinas-rh` — `0 1 * * *` — diário 01:00 — propostas vencidas, férias do dia
- `resumo-semanal` — `0 7 * * 1` — segunda 07:00
- `lembrete-inputs-cliente` — `0 9 * * 3` — quarta 09:00 — lembrete semanal de inputs pendentes
- `alerta-risco-projeto` — `0 8 * * 1` — segunda 08:00 — junto com alertas diários
- `pncp-import` — `0 6 * * *` — diário 06:00 — importa editais do PNCP (no-op se modo != "api" ou sem palavras-chave)
- `fechar-banco-horas` — `0 2 1 * *` — dia 1 às 02:00 — fecha banco de horas do mês anterior
- `alertas-ponto` — `*/5 * * * *` — a cada 5 min (a função já filtra a janela 05h–23h)
- `resumo-ponto-email` — `30 19 * * 1-5` — dias úteis 19:30 — resumo diário p/ quem escolheu esse modo
- `encerrar-jornadas-esquecidas` — `30 3 * * *` — diário 03:30 — jornadas abertas há >16h
- `limpar-chunks-orfaos` — `0 4 * * *` — diário 04:00 — remove pedaços de uploads abandonados (> 6h)
- `limpar-frags-orfaos` — `20 4 * * *` — diário 04:20 — remove .frag sem ConversaoModelo (upload excluído)
- `limpar-dxf-orfaos` — `25 4 * * *` — diário 04:25 — remove .dxf sem ConversaoDesenho (upload excluído)
- `limpar-comprovantes-aprovacao` — `30 4 * * *` — diário 04:30 — comprovante de aprovação enviado e não usado em 24h
- `alertas-prazo-apontamento` — `10 8 * * 1-5` — dias úteis 08:10 — antes do expediente começar de fato
- `avisos-agendados` — `* * * * *` — a cada minuto: o usuário escolhe hora:minuto, respeite o minuto
- `alerta-pendente-parado` — `15 8 * * 1` — segunda 08:15 — junto com os outros lembretes semanais de segunda
- `purgar-lixeira-arquivos` — `40 4 * * *` — diário 04:40 — purga arquivos na lixeira há >30 dias
- `purgar-lixeira-anotacoes` — `50 4 * * *` — diário 04:50 — apaga Anotações do chat na lixeira há >30 dias
- `backup-diario` — `0 3 * * *`
- `backup-storage-diario` — `30 3 * * *`

## 6. Permissões

Catálogo de `recurso:acao` do perfil de acesso (Configurações → Permissões). "abre" = tela que a permissão libera;
"leitura" = não muda nada; "dados" = amplia os registros visíveis.

### Clientes (`clientes`)

- `clientes:ver` — Ver clientes (leitura · abre: Clientes)
- `clientes:gerir` — Criar/editar clientes

### Projetos (`projetos`)

- `projetos:ver` — Ver projetos e a lista de apontamentos (leitura · abre: Projetos · Apontamentos)
- `projetos:gerir` — Criar/editar projetos e disciplinas
- `projetos:historico` — Ver o histórico (CDE) de documentos do projeto (leitura · abre: Aba Histórico do projeto)
- `projetos:servicos` — Ver a aba Serviços do projeto (leitura · abre: Aba Serviços do projeto)
- `projetos:arts` — Ver a aba ARTs do projeto (leitura · abre: Aba ARTs do projeto)
- `projetos:diario` — Ver o Diário de obra do projeto (leitura · abre: Aba Diário do projeto)
- `projetos:pastas` — Redesenhar a árvore de pastas do projeto
- `projetos:atuar_disciplina_alheia` — Agir na disciplina de outra pessoa (enviar e renomear arquivo, pendência, diário, coordenação)

### Aprovações (`aprovacoes`)

- `aprovacoes:disciplina` — Aprovar a entrega da disciplina (libera a demanda para o financeiro)

### Tarefas (`tarefas`)

- `tarefas:ver` — Ver tarefas na busca global (Ctrl+K) (leitura)
- `tarefas:gerir_todas` — Ver, editar e arquivar tarefas de todas as pessoas

### Uploads & Validação (`uploads`)

- `uploads:validar` — Revisar arquivos e criar apontamentos na prancha (abre: Aprovações)

### Arquivos gerais do projeto (`arquivos_gerais`)

- `arquivos_gerais:ver` — Ver a pasta "Geral" do projeto (leitura · abre: Aba Geral do projeto)
- `arquivos_gerais:gerir` — Adicionar/editar/excluir arquivos gerais

### Arquivos do projeto (Diretório) (`arquivos`)

- `arquivos:ver` — Ver o Diretório de arquivos (leitura · abre: Arquivos)
- `arquivos:baixar` — Baixar/abrir arquivos (leitura)
- `arquivos:ver_todas_disciplinas` — Ver arquivos de todas as disciplinas do projeto (senão, só as próprias) (leitura · dados)
- `arquivos:enviar` — Enviar arquivos (pelo projeto)
- `arquivos:renomear` — Renomear arquivos de qualquer disciplina
- `arquivos:excluir` — Excluir/restaurar arquivos (lixeira do projeto)
- `arquivos:editar_metadados` — Editar título, descrição e fase dos documentos
- `arquivos:alterar_status` — Liberar para obra e enviar ao cliente (revisão publicada) (abre: Pedidos do cliente)
- `arquivos:publicar` — Publicar e devolver revisões (aprovação do coordenador/RT)
- `arquivos:bloquear` — Aplicar e remover bloqueios e restrições em revisões
- `arquivos:somente_liberado_obra` — Restringir a ver só arquivos liberados para obra (equipe de obra)
- `arquivos:ver_acessos` — Ver quem baixou e visualizou cada documento (histórico de acessos)

### Financeiro (`financeiro`)

- `financeiro:ver` — Ver financeiro (cadastros, lançamentos, relatórios) (leitura · abre: Financeiro)
- `financeiro:gerir` — Lançar e gerir financeiro
- `financeiro:aprovar` — Aprovar despesas acima da alçada (abre: Financeiro → Aprovações)
- `financeiro:conciliar` — Conciliar extrato bancário e importar OFX (abre: Financeiro → Conciliação)
- `financeiro:fechar` — Fechar o mês (ato contábil, não lançamento) (abre: Financeiro → Fechamento)
- `financeiro:resultados` — Ver rentabilidade, balanço, DFC e relatórios (leitura · abre: Financeiro → Rentabilidade · Balanço · DFC · Relatórios)
- `financeiro:folha_pj` — Gerir a folha de projetistas (libera pagamento a terceiro) (abre: Financeiro → Folha de projetistas)
- `financeiro:folha_pj_corrigir` — Corrigir, estornar e excluir lote na Produção (desfaz pagamento já efetivado) (abre: Financeiro → Produção)
- `financeiro:extrato` — Ver apenas o próprio extrato (leitura · abre: Financeiro (só o próprio extrato))

### Comercial (CRM) (`comercial`)

- `comercial:ver` — Ver funil e propostas (leitura · abre: Comercial)
- `comercial:gerir` — Gerir leads, propostas e tabelas de preço
- `comercial:modelos` — Manter modelos de proposta e a biblioteca de cláusulas (abre: Comercial → Modelos de proposta)

### Jurídico (`juridico`)

- `juridico:ver` — Ver documentos jurídicos (leitura · abre: Jurídico)
- `juridico:gerir` — Gerir documentos jurídicos

### Certidões (`certidoes`)

- `certidoes:ver` — Ver certidões e histórico de versões (leitura · abre: Certidões)
- `certidoes:gerir` — Registrar, renovar e excluir certidões

### Licitações (`licitacoes`)

- `licitacoes:ver` — Ver licitações (leitura · abre: Licitações)
- `licitacoes:gerir` — Gerir licitações e medições

### Qualidade (`qualidade`)

- `qualidade:ver` — Ver índice de qualidade (leitura · abre: Qualidade)

### Planejamento (`planejamento`)

- `planejamento:ver` — Ver EAP e cronograma dos projetos (leitura · abre: Planejamento)
- `planejamento:gerir` — Editar EAP, linha de base e aplicar plano

### Coordenação BIM (`coordenacao`)

- `coordenacao:ver` — Ver maquete federada e apontamentos (leitura · abre: Aba Coordenação do projeto)
- `coordenacao:gerir` — Criar apontamentos, converter modelos e exportar BCF

### Recursos (`recursos`)

- `recursos:ver` — Ver matriz de recursos (leitura · abre: Recursos)
- `recursos:gerir` — Gerir capacidade e alocações (abre: Gestão de pessoas)

### Cronograma (`cronograma`)

- `cronograma:ver` — Ver cronograma e caminho crítico (leitura · abre: Cronograma)
- `cronograma:gerir` — Montar e editar o cronograma
- `cronograma:aprovar` — Aprovar cronograma e replanejar a linha de base
- `cronograma:executado` — Informar avanço, datas reais e Data de Status

### Estúdio de Documentos (`documentos`)

- `documentos:ver` — Ver e gerar documentos (abre: Doc Studio)
- `documentos:gerir` — Criar/editar modelos de documento

### Usuários (`usuarios`)

- `usuarios:gerir` — Gerir usuários (abre: Configurações → Usuários)

### Configurações (`configuracoes`)

- `configuracoes:gerir` — Gerir configurações (abre: Configurações)
- `configuracoes:disciplinas` — Administrar o catálogo de disciplinas (abre: Configurações → Disciplinas e nomenclatura)
- `configuracoes:licitacoes` — Administrar modalidades e critérios de licitação (abre: Configurações → Licitações)

### Notificações de gestão (`notificacoes`)

- `notificacoes:gestao` — Receber avisos de gestão global e dispensar pendências documentais (abre: Arquivos · Pendências documentais)
- `notificacoes:rh` — Receber avisos de RH (NF, abono, conta bancária, pedido de cadastro) (leitura)
- `notificacoes:operacional` — Receber avisos de operação (entregas, pagamentos, certidões, projeto ganho) (leitura)

### Avisos gerais (`avisos`)

- `avisos:enviar` — Enviar avisos e ver confirmações de leitura (abre: Avisos (abas Agendados e Enviados))

### Chat (`chat`)

- `chat:usar` — Participar do chat interno (leitura · abre: Chat)
- `chat:geral` — Participar do canal #geral (toda a empresa) (leitura)
- `chat:dm` — Abrir e receber conversa direta (DM) (leitura)
- `chat:grupo` — Criar grupos de conversa avulsos
- `chat:moderar` — Moderar o chat — ler canais de que não participa (menos Anotações) e editar/excluir mensagem alheia

### Auditoria (`auditoria`)

- `auditoria:ver` — Ver o log de auditoria e o uso por seção (leitura · abre: Auditoria · Uso por seção)

### Ferramentas de Engenharia (`ferramentas`)

- `ferramentas:usar` — Usar ferramentas e salvar cálculos (abre: Ferramentas)
- `ferramentas:gerir` — Ver cálculos de todos / administrar / testar calculadoras em validação

### Biblioteca técnica (Padrões, Normas e Referências) (`biblioteca_tecnica`)

- `biblioteca_tecnica:ver` — Ver padrões, normas e referências catalogadas (leitura · abre: Padrões, Normas e Referências)
- `biblioteca_tecnica:incluir` — Incluir novos padrões, normas e referências
- `biblioteca_tecnica:gerir` — Editar/excluir padrões, normas e referências de qualquer autor

### Treinamentos (`treinamentos`)

- `treinamentos:gerir` — Gerenciar treinamentos (cadastrar, publicar, arquivar vídeos) (abre: Gerenciar treinamentos)

### Engenharia de Custos (`custos`)

- `custos:ver` — Ver orçamentos, composições e insumos (leitura · abre: Engenharia de Custos)
- `custos:gerir` — Criar/editar orçamentos, quantitativos e revisões
- `custos:bancos` — Administrar bancos de composições, insumos e bases de preço
- `custos:cotacao` — Criar RFQs, receber propostas e escolher vencedor

### Patrimônio / Ativos (`patrimonio`)

- `patrimonio:ver` — Ver inventário de ativos (leitura · abre: Patrimônio)
- `patrimonio:gerir` — Criar/editar ativos do inventário
- `patrimonio:ti` — Gerenciar TI (máquinas, peças, manutenção) (abre: Patrimônio → TI)

### Ponto (`ponto`)

- `ponto:rateio` — Ver rateio de horas da equipe por projeto (leitura · abre: Aba Rateio do Ponto · Rateio de horas)
- `ponto:custo` — Ver o custo em reais do rateio de horas (por pessoa e por projeto) (leitura)
- `ponto:espelho_equipe` — Ver espelho de ponto de outros usuários (leitura · abre: Espelho de ponto da equipe)
- `ponto:gerir_escalas` — Configurar escalas de trabalho (por perfil e por usuário) (abre: Escalas)
- `ponto:ajustar` — Editar batidas de ponto de outros usuários (com ciência)

### Escopo de dados (`escopo`)

- `escopo:global` — Ver todos os projetos da empresa (não só os próprios) (leitura · dados)

### RH — Pessoas (`rh`)

- `rh:cadastro` — Ver a ficha de pessoas (cadastro, ausências, escala) (leitura · abre: Pessoas · RH — admin · Pessoas Jurídicas)
- `rh:produtividade` — Ver horas e produtividade dos projetistas (leitura · abre: Produtividade)
- `rh:folha` — Ver dados de folha/salário na ficha da pessoa (leitura · abre: Folha CLT)
- `rh:catalogos` — Administrar os catálogos de cargos e departamentos (abre: Cargos e departamentos)
- `rh:gerir` — Gestão de RH — aprovar férias e abonos, ajustar ponto e escalas, cadastro trabalhista, folha e contratos de equipe (abre: RH — admin · Folha CLT · Pessoas Jurídicas · Encargos da empresa · Configurações: encargos, feriados e permissões)

### Acessos e Credenciais (`acessos`)

- `acessos:ver` — Ver a Central de Acessos (leitura · abre: Acessos)
- `acessos:gerir` — Criar/editar acessos (sem revelar senha)
- `acessos:credencial` — Revelar/copiar credenciais (ação auditada)
- `acessos:permissoes` — Definir com quem cada acesso é compartilhado
- `acessos:auditoria` — Ver o histórico de auditoria do cofre (leitura · abre: Acessos → Auditoria)
- `acessos:categorias` — Gerenciar as categorias de acesso (abre: Acessos → Categorias)

## 7. Modelos de dados

Tabelas do banco (Prisma). Campos pelo nome; `campo→Model` = ligação com outra tabela.

### Models

- **AbonoFalta** — Abono de faltas via atestado. Campos: user→User, dataInicio, dataFim, motivo, atestadoPath, atestadoNome, motivoTipo, horaInicio, horaFim, tratamento, status, validadoPor→User, validadoEm, lancadoPorId
- **Account** Campos: accountId, providerId, user→User, accessToken, refreshToken, idToken, accessTokenExpiresAt, refreshTokenExpiresAt, scope, password
- **AceiteCliente** — Aceite digital do cliente para uma entrega validada. Campos: upload→Upload, token, situacao, expiraEm, revogadoEm, respondidoEm, respondidoPor, respondidoIp, respondidoUserAgent, observacao, geradoPor→User
- **AceiteDocumento** — Registro de aceite/assinatura interna (on-prem) de uma versão de documento jurídico: snapshot de quem assinou, quando, e o hash SHA-256 do arquivo no momento d…. Campos: versao→DocJuridicoVersao, userId, userNome, hashArquivo, assinadoEm, ip, userAgent
- **AceiteExternoDocumento** — Assinatura de quem NÃO é usuário do sistema (Fase F). Campos: link→LinkPublicoAssinatura, versao→DocJuridicoVersao, nome, cpf, hashArquivo, ip, userAgent, assinadoEm
- **AceiteTermo** — Registro append-only do aceite do Termo de Uso por usuário/tipo/versão. Campos: user→User, tipo, versao, conteudoHash, ip, userAgent, aceitoEm
- **AcessoPagina** — Registro de acesso (page-view) a uma seção, para a análise de uso (admin). Campos: userId, secao, path, dispositivo
- **AditivoContrato** — Termo aditivo de contrato (valor/prazo/objeto). Campos: contrato→ContratoLicitacao, tipo, valorDelta, novaVigencia, justificativa, data
- **AditivoEquipe** — Delta contratual de um aditivo de EQUIPE (1:1 com o `DocumentoJuridico` de `tipo = "aditivo"`). Campos: documento→DocumentoJuridico, vigenciaEm, cargo→Cargo, remuneracao, cargaSemanal, novoVencimento, motivo, observacao, criadoEm
- **AjusteCenario** — Um ajuste de um cenário (spec §6). Campos: cenario→CenarioFinanceiro, ordem, tipo, lancamento→Lancamento, alvo, antes, depois, criadoPorId, criadoEm, aplicadoEm, aplicadoPorId
- **AjustePonto** — Evento de edição de um DIA de ponto: snapshot antes/depois + workflow de ciência. Campos: user→User, editor→User, dia, justificativa, snapshotAntes, snapshotDepois, proprio, status, cienciaEm, contestacaoMotivo
- **AlertaLicitacaoEnviado** — Dedup persistente dos alertas automáticos de licitação por destinatário. Campos: user→User, chave, notificacao→Notificacao, enviadoEm
- **AlertaPontoEnviado** — Dedup de alertas de jornada já enviados — evita reenviar o mesmo alerta em ticks sucessivos do job (roda a cada 5 minutos). Campos: user→User, dia, chave, enviadoEm
- **Alocacao** — Alocação de um recurso a um projeto (percentual + período opcional). Campos: recurso→Recurso, projeto→Projeto, percentual, inicio, fim, observacao
- **AnexoLead** — Arquivo anexado a um lead do funil (proposta enviada, e-mail de solicitação da arquitetura, referências iniciais do orçamento). Campos: lead→Lead, nome, caminho, nomeArquivo, mime, tamanho, hashSha256, autorId
- **AnexoMensagemPortal** Campos: mensagem→MensagemPortal, caminho, nome, tamanho, tipo, criadoEm
- **AnexoPedidoCliente** — Anexo do pedido do cliente (arquivo no storage em portal/pedidos/<pedidoId>/). Campos: pedido→PedidoRevisaoCliente, nome, caminho, tamanho, mime
- **ApontamentoCoordenacao** — Coordenação BIM: apontamento 3D (nota de compatibilização) ancorado em elementos IFC (GUIDs) + câmera, no viewer federado. Campos: projeto→Projeto, disciplina→Disciplina, uploadId, numero, titulo, texto, guids, camera, referencial, snapshotPath, status, prioridade, bcfGuid, autorId, tarefaId, tarefaItemId, resolvidoPorId, resolvidoEm, fechadoPorId, fechadoEm
- **ApontamentoPadrao** — Apontamento-padrão (item 10): frases recorrentes por disciplina, pra não redigitar "cota ausente na planta baixa" a cada revisão. Campos: disciplina→Disciplina, texto, severidade, tipo, usos, ativo, autor→User
- **AprovacaoEntrega** Campos: projeto→Projeto, titulo, mensagem, status, impressaoDigital, parcela→ContratoParcelaEntrega, enviadoPorId, enviadoPorNome, enviadoEm, canceladoPorId, canceladoEm
- **AprovacaoEntregaItem** — Foto de um arquivo do pacote no envio — sem relação com `Upload` de propósito: é a prova do que o cliente viu. Campos: aprovacao→AprovacaoEntrega, uploadId, revisaoId, documentoId, disciplinaId, disciplinaNome, faseSigla, documentoTitulo, revisaoRotulo, nomeArquivo, hashSha256, ordem
- **ArquivoAta** — Arquivo interno da reunião (anotações originais, transcrição). Campos: reuniao→ReuniaoProjeto, tipo, caminho, nome, tamanho, enviadoPorId, criadoEm
- **Art** — Snapshot persistido de um cálculo de ferramenta de engenharia. Campos: projeto→Projeto, disciplina→Disciplina, tipo, numero, descricao, situacao, emitidaEm, valor, custeio, lancamentoId, reembolsoLancamentoId, responsavelUser→User, responsavelNome, responsavelRegistro, arquivoPath, arquivoNome, autor→User
- **ArtVersao** — Uma versão da ART (substituição/aditivo/baixa). Campos: art→Art, numero, numeroArt, situacao, emitidaEm, arquivoPath, arquivoNome, observacao, autor→User
- **AtaItem** — Item de uma versão. `chave` é a identidade estável entre versões (a mesma Tarefa / pendência). Campos: versao→AtaVersao, chave, tipo, titulo, descricao, responsavelId, prazo, ordem
- **AtaVersao** Campos: reuniao→ReuniaoProjeto, numero, estado, texto, titulo, data, publicadaEm, publicadaPorId, publicadaPorNome, resposta, observacao, respondidaPorId, respondidaPorNome, respondidaEm, criadaEm
- **Atividade** — Timeline unificada do Comercial (F3.1, `02-schema.md` §2.10). Campos: tipo, descricao, autor→User, metadata, cliente→Cliente, contato→ContatoCliente, lead→Lead, negociacao→Negociacao, proposta→Proposta
- **AtividadeLead** — DEPRECADO (F3.1) — não apagado, histórico pré-migração continua legível. Campos: lead→Lead, autor→User, nota
- **AtividadeOportunidade** — DEPRECADO (F3.1) — não apagado; `Oportunidade` já era órfã (F1.24 removeu o código, a tabela segue inerte). Campos: oportunidade→Oportunidade, tipo, descricao, autorId
- **Ativo** — Item do inventário do escritório (equipamentos, mobiliário, veículos…). Campos: nome, categoria, localizacao, responsavel→User, dataAquisicao, valor, status, observacao, maquina→MaquinaTI
- **AuditLog** Campos: user→User, modulo, acao, tipo, resultado, entidade, entidadeId, detalhe, ip
- **AutomacaoComercialEnviada** — dedup persistente das automações comerciais. Campos: user→User, chave, notificacao→Notificacao, enviadoEm
- **Aviso** — Comunicado direcionado que surge como modal bloqueante para o destinatário. Campos: titulo, corpo, imagemPath, criadoPor→User, alvoTipo, alvoRoles, alvoSetores, alvoContratacoes, alvoPerfis, alvoUserIds, incluirClientes, exigeConfirmacao, emailSolicitado, enviouEmail, agendadoPara, enviadoEm, canceladoEm, criadoEm
- **AvisoDestinatario** — Um destinatário de um aviso: registro de entrega (modal exibido) e de confirmação de leitura (lidoEm). Campos: aviso→Aviso, user→User, entregueEm, lidoEm, criadoEm
- **AvisoEtapaEnviado** — Aviso "a etapa começa em 2 dias úteis" (reunião de 08/10/2026, decisão 4): UMA vez por etapa e data de início. Campos: disciplinaEtapa→DisciplinaEtapa, inicio, enviadoEm
- **AvisoFinanceiroEnviado** — Aviso do Financeiro já enviado (M9): a chave (lançamento, tipo, destino, vencimento) é reservada ANTES de enviar, então job repetido ou duas instâncias nunca m…. Campos: lancamento→Lancamento, tipo, destino, vencimento, enviadoEm
- **AvisoPortalEnviado** — Resumo diário do portal do cliente já enviado (spec 2026-11-19-portal-resumo-diario-design.md). Campos: user→User, projeto→Projeto, dia, canal, enviadoEm
- **BancoHorasMensal** — Fechamento mensal do banco de horas: congela saldo do mês e o acumulado (carry-forward). Campos: user→User, ano, mes, saldoMinutos, acumuladoMinutos, fechadoEm
- **Batida** — Batida de ponto: fonte de verdade da jornada do dia (entrada → N descansos → saída). Campos: user→User, dia, tipo, horario, projetoId, tarefaId, tipoAlocacao, origem, editada, horarioOriginal, criadoPor→User, geo
- **BlocoDocumento** — Bloco reutilizável de elementos do Estúdio (cabeçalho, assinatura, carimbo) — biblioteca (D5). Campos: nome, conteudo, donoId, compartilhado
- **BriefingProjeto** — Briefing de Start (Mód 3): respostas do formulário multi-etapas (schema em modules/inputs/briefing-schema.ts). Campos: projeto→Projeto, respostasJson, status, preenchidoPor, preenchidoEm, secoesOcultas, camposOcultos, modelo→ModeloBriefing, esquemaProprio, esquemaProprioVersao, portalPedidoEm, portalPedidoPorId, portalEncerradoEm, portalEncerradoPorId, avisoEquipeEm
- **Caixinha** — Separação gerencial de parte do caixa atual para uma finalidade (CONTEXT.md). Campos: chave, nome, descricao, regra, meta, horizonteDias, ordem, ativo
- **CalculoFerramenta** Campos: ferramenta, titulo, norma, versaoCalc, entradasJson, resultadoJson, autor→User, projeto→Projeto, disciplina→Disciplina, art→Art, responsavelNome, responsavelRegistro
- **CalibracaoPrancha** — Thread de resposta do apontamento (item 39) — abre o ciclo pro projetista responder, não só mudar status. Campos: documento→DocumentoDisciplina, upload→Upload, pagina, modo, escalaDenominador, mmPorPonto, autor→User
- **Campanha** — Campanha de marketing/prospeccao (F1.23). Campos: nome, canal→CanalAquisicao, periodoInicio, periodoFim, responsavel→User, meta, observacao, ativo
- **Canal** Campos: tipo, nome, icone, imagemCapa, criadoPor→User, projeto→Projeto, disciplina→Disciplina, excluidoEm
- **CanalAquisicao** — Canal de aquisição (como o negócio chegou). Campos: nome, ativo, ordem
- **CanalMembro** Campos: canal→Canal, user→User, lastReadAt, silenciado
- **Cargo** — Catálogo de cargos administrado pelo RH — substitui o texto livre que existia em `User.cargo` e `Vinculo.cargo`. Campos: nome, ativo, ordem, criadoEm, atualizadoEm
- **CartaoCredito** — Cartão de crédito (M3). Campos: nome, ultimosDigitos, tipo, socio→Socio, limite, diaFechamento, diaVencimento, contaPadrao→ContaBancaria, ativo, ordem
- **CategoriaFinanceira** Campos: codigo, chave, nome, tipo, pai→CategoriaFinanceira, ordem, ativo, grupoDfc, prioridadePadrao, natureza, tipoCusto
- **CenarioFinanceiro** — Cenário salvo do planejador de caixa (spec §11): guarda SÓ a intenção — premissas e ajustes. Campos: nome, descricao, premissas, situacao, criadoPor→User, aplicadoEm, aplicadoPorId
- **CentroCusto** Campos: nome, ativo, ordem
- **Certidao** Campos: tipo→CertidaoTipo, descricao, validade, arquivoPath, arquivoNome, linkRenovacao, responsavel→User, excluidoEm
- **CertidaoTipo** Campos: nome, obrigatoria
- **CertidaoVersao** — Versão histórica de uma certidão (E3). Campos: certidao→Certidao, numero, validade, arquivoPath, arquivoNome, mimeType, autorId
- **ChecklistHabilitacaoModelo** — Modelo reutilizável de checklist de habilitação (global, editável em Configurações). Campos: nome, ativo, ordem
- **ChecklistHabilitacaoModeloItem** Campos: modelo→ChecklistHabilitacaoModelo, exigencia, obrigatorio, ordem
- **ChecklistItemPadrao** — Checklist por estágio (F7.6) — SOFT: só exibe percentual/aviso no card, nunca trava `moverEstagio` (veredito do dono, roadmap #14). Campos: estagio, texto, ativo, ordem
- **ClausulaProposta** — Biblioteca de clausulas: o texto padrao de cada secao, com variantes. Campos: slug, secao, titulo, texto, disciplina→DisciplinaCatalogo, uf, ordem, ativo
- **Cliente** Campos: tipo, nome, nomeFantasia, documento, email, telefone, cep, logradouro, numero, complemento, bairro, cidade, uf, observacoes, categoria, ativo, status, statusOverride, linkedinUrl, salesNavigatorUrl, listaSalesNavigator, dataInclusaoLista, statusAbordagem, segmento→Segmento, porte, usuarioId, modeloBriefing→ModeloBriefing, sobrevivente→Cliente, fusaoEm, excluidoEm
- **ComponenteMaquina** — Peça/componente instalado numa máquina. Campos: maquina→MaquinaTI, tipo, descricao, quantidade
- **Compromisso** Campos: titulo, descricao, local, inicio, fim, criador→User, entidadeTipo, entidadeId, tipo, concluidoEm, concluidoPor
- **CompromissoParticipante** Campos: compromisso→Compromisso, user→User, confirmado
- **CompromissoRecorrente** — Compromisso que se repete todo mês (ADR-0009, spec §9): é o CADASTRO, não um contas a pagar. Campos: descricao, valor, diaVencimento, regraVencimento, mesesAteVencimento, adiantamento, periodicidade, competenciaInicio, competenciaFim, categoria→CategoriaFinanceira, socio→Socio, caixinha→Caixinha, prioridade, antecedenciaDias, ativo
- **ComprovanteAprovacaoEntrega** — Comprovante da resposta recebida por fora. Campos: aprovacao→AprovacaoEntrega, enviadoPorId, caminho, nome, tamanho, tipo, criadoEm, usadoEm, resposta→RespostaAprovacaoEntrega
- **ConfigDocumentosProjeto** — Configuração do ciclo documental por projeto (só admin). Campos: projeto→Projeto, liberarObraAutomaticamente, permitirPublicarComPendencias, diasAlertaCompartilhado, enviarAoClienteAutomaticamente
- **ConfigSistema** Campos: chave, valor
- **ContaBancaria** Campos: nome, tipo, banco, agencia, numero, saldoInicial, saldoInicialEm, padrao, ativo, ordem, investimento→Investimento
- **ContaBancariaColaborador** — Conta bancária DE UM COLABORADOR (1:N). Campos: user→User, banco, agencia, conta, tipoConta, titular, pixTipo, pixChave, ativo, criadoEm, atualizadoEm, usuarioPrincipal→User
- **ContaContabil** — Integração contábil (M5, spec docs/superpowers/specs/2026-10-07-integracao-contabil.md). Campos: reduzido, classificacao, nome, analitica, natureza, aceitaCentroCusto, ativa
- **ContaObra** — Conta de obra do portal (spec 2026-11-25): externo SEM clienteId; vê só "Liberado para obra" das obras da lista. Campos: user→User, empresa, cliente→Cliente, criadoPorId
- **ContaObraProjeto** — Obra (projeto) na lista de uma conta de obra. Campos: contaObra→ContaObra, projeto→Projeto, concedidoPorId, criadoEm
- **ContatoCliente** Campos: cliente→Cliente, nome, cargo, email, telefone, principal, optOut, optOutAt, baseLegal, dataCollectionSource, dataCollectedAt, linkedinUrl, salesNavigatorUrl, listaSalesNavigator, dataInclusaoLista, statusAbordagem, papelDecisao, statusRelacionamento, excluidoEm
- **ContratoLicitacao** — Contrato/empenho pós-ganha (Item 3-B). Campos: licitacao→Licitacao, numeroContrato, numeroEmpenho, valorHomologado, valorHomologadoBase, vigenciaInicio, vigenciaFim, reajuste, garantiaTipo, garantiaValor, garantiaValidade, limiteAcrescimoPct
- **ContratoParcelaEntrega** — Parcela de contrato cobrado POR ENTREGA (F7.3 — D15): um percentual do valor, ligado a um marco da EAP. Campos: contrato→DocumentoJuridico, descricao, percentual, ordem, naAssinatura, marco→EapTarefa, lancamento→Lancamento
- **ControleRevisao** — Controle que coexiste com o estado da revisão (ISO 19650): liberação para obra, envio ao cliente, bloqueio e restrição. Campos: revisao→DocumentoRevisao, tipo, escopos, motivo, automatico, origem, aplicadoPorId, aplicadoEm, removidoPorId, removidoEm, motivoRemocao
- **ConversaoDesenho** — Visualizador DWG: estado da conversão DWG → DXF (via ODA File Converter, subprocesso externo — ver modules/dwg/). Campos: upload→Upload, documentoVersao→DocumentoVersao, status, progresso, caminhoDxf, tamanhoDxf, erro, duracaoMs, tentativas, iniciadoEm, concluidoEm
- **ConversaoModelo** — Coordenação BIM: estado da conversão IFC → Fragments (.frag) de um Upload. Campos: upload→Upload, documentoVersao→DocumentoVersao, status, progresso, caminhoFrag, tamanhoFrag, erro, duracaoMs, tentativas, iniciadoEm, concluidoEm
- **ConversaPortal** — Conversa do cliente com a coordenação, no portal (uma por projeto; nasce na 1ª mensagem). Campos: projeto→Projeto, criadaEm, ultimaMensagemEm, ultimoLado
- **Credencial** Campos: nome, nomeCompleto, categoria→CredencialCategoria, estado, descricao, url, usuarioEncriptado, senhaEncriptada, responsavel→User, departamento, status, vencimentoEm, proximaRevisaoEm, ultimaRevisaoEm, renovacaoAutomatica, fornecedor, tipoLicenca, numeroLicenca, assentos, dataContratacao, dataRenovacao, deletadoEm, criadoEm, criadoPor→User, atualizadoEm, atualizadoPor→User
- **CredencialCategoria** Campos: nome, icone, ativo
- **CredencialCompartilhamento** Campos: credencial→Credencial, tipoAlvo, alvoId, podeVerCadastro, podeVerCredencial, podeEditar, podeGerenciarPermissoes, criadoEm
- **CredencialFavorito** — §41 — favorito é preferência INDIVIDUAL: marcar não afeta o que ninguém mais vê. Campos: user→User, credencial→Credencial, criadoEm
- **CredencialProjeto** Campos: credencial→Credencial, projeto→Projeto
- **CredencialTag** Campos: credencial→Credencial, tag
- **CronogramaProjeto** — Estado do cronograma de um projeto. Campos: projeto→Projeto, aprovado, aprovadoEm, aprovadoPor→User, emRevisao, revisaoAbertaEm, revisaoAlterada, inicioProjeto, dataStatus, calendarioChave
- **CronogramaSaudeSnapshot** — Foto semanal da Saúde do Cronograma (D42). Campos: projeto→Projeto, dia, nota, faixa, erros, alertas, principalCausa, notaProvisoria
- **CustoBasePreco** — Base de preço (uf = sigla real) OU base estrutural (uf = "NACIONAL", âncora de CustoComposicao). Campos: nome, fonte, uf, regime, dataBase, ativo
- **CustoComposicao** Campos: base→CustoBasePreco, codigo, descricao, unidade, grupo
- **CustoComposicaoItem** — tipo=insumo → insumoId obrigatório/composicaoAuxId nulo; tipo=composicao → o inverso. Campos: composicao→CustoComposicao, tipo, insumo→CustoInsumo, composicaoAux→CustoComposicao, coeficiente, ordem
- **CustoFornecedor** — Fornecedor de material/insumo de obra — cadastro dedicado a Cotações (Onda C4), independente do `Fornecedor` do financeiro (serviços/subcontratados/despesas):…. Campos: tipo, nome, documento, email, telefone, observacoes, ativo, regioesAtendidas, categoriasFornecidas, prazoMedioDiasEntrega, condicoesComerciais, avaliacaoNota
- **CustoFornecedorRepresentante** — Suprimentos (Onda C4) — contato de um fornecedor. Campos: fornecedor→CustoFornecedor, nome, cargo, telefone, email, ativo
- **CustoImportacao** — Rastreio do import assíncrono — espelha ConversaoModelo (fila/processando/concluido/erro + progresso). Campos: fonte, dataBase, ufs, regimes, caminhoArquivo, status, progresso, insumosCriados, precosCriados, composicoesCriadas, itensCriados, erro, autor→User, iniciadoEm, concluidoEm
- **CustoInsumo** Campos: codigo, fonte, descricao, unidade, categoria
- **CustoOrcamento** — Cabeçalho do orçamento de obra. Campos: titulo, descricao, status, projeto→Projeto, nomeAvulso, contratante→Cliente, contratanteNome, dataBase, basePreco→CustoBasePreco, bdiAdmCentral, bdiSeguro, bdiRisco, bdiGarantia, bdiDespesasFinanceiras, bdiLucro, bdiPis, bdiCofins, bdiIss, bdiCprb, bdiPercentual, regimeEncargos, encargosPreset, encargosOverridesJson, encargosHoristaPct, encargosMensalistaPct, licitacao→Licitacao, criadoPor→User
- **CustoOrcamentoItem** — Nó da árvore do orçamento (grupo ou serviço). Campos: orcamento→CustoOrcamento, parent→CustoOrcamentoItem, tipo, codigo, ordem, descricao, unidade, quantidade, custoUnitario, bdiPercentual, bloqueado, totalSemBdi, totalComBdi, composicao→CustoComposicao, insumo→CustoInsumo, basePrecoUsada→CustoBasePreco, custoCalculadoEm
- **CustoOrcamentoRevisao** — Snapshot imutável de uma revisão do orçamento. Campos: orcamento→CustoOrcamento, numero, snapshotJson, valorTotal, valorTotalComBdi, dataBase, criadoPor→User
- **CustoPreco** Campos: base→CustoBasePreco, insumo→CustoInsumo, valor
- **CustoPrecoHistorico** — Append-only — nunca deletar/atualizar. Campos: insumo→CustoInsumo, descricao, fornecedor→CustoFornecedor, proposta→CustoProposta, valor, unidade, data
- **CustoProposta** Campos: rfq→CustoRfq, fornecedor→CustoFornecedor, status, frete, impostosInclusos, impostosValor, prazoEntregaDias, validadeAte, condicoesPagamento, observacoes, justificativaEscolha, escolhidoPor→User, escolhidoEm, criadoPor→User
- **CustoPropostaAnexo** — Mesma forma de LancamentoAnexo — sem passar por Upload/disciplina (proposta não pertence a projeto). Campos: proposta→CustoProposta, caminho, nome, mime, tamanho, autor→User
- **CustoPropostaItem** Campos: proposta→CustoProposta, rfqItem→CustoRfqItem, precoUnitario, observacao
- **CustoQuantitativo** — Levantamento de quantidade com rastro até a fonte. Campos: orcamento→CustoOrcamento, item→CustoOrcamentoItem, descricao, grandeza, unidade, quantidade, origem, confianca, uploadId, guids, pagina, ancoraJson, memoria, substituidoPor→CustoQuantitativo, substitui→CustoQuantitativo, criadoPor→User
- **CustoRfq** Campos: orcamento→CustoOrcamento, titulo, descricao, status, prazoResposta, criadoPor→User
- **CustoRfqConvite** Campos: rfq→CustoRfq, fornecedor→CustoFornecedor, status, convidadoEm, respondidoEm
- **CustoRfqItem** Campos: rfq→CustoRfq, insumo→CustoInsumo, descricao, quantidade, unidade
- **CustoVinculoBim** — Ligação item de orçamento ↔ elemento IFC — a base do 5D e do destaque no viewer. Campos: item→CustoOrcamentoItem, uploadId, ifcGuid
- **DashboardSnapshot** — Foto diária dos KPIs do dashboard (série histórica). Campos: dia, projetosAtivos, receitaPrevista, entregasPendentes, recebidoNoMes
- **DatasetDocumento** — Dataset reutilizável importado de CSV — vira uma coleção (linhas) p/ o Estúdio (D3). Campos: nome, colunas, linhas, donoId
- **DecisaoMensagemPortal** — Marca de decisão numa mensagem (só a equipe marca). Campos: mensagem→MensagemPortal, resumo, marcadaPorId, marcadaEm, removidaPorId, removidaEm
- **DeParaContabil** — De-para SenaHub → conta do contador. Campos: alvo, alvoId, contaReduzido, codigoCentro, naoExportar
- **Departamento** — Catálogo de departamentos administrado pelo RH — a subdivisão DENTRO de um setor. Campos: nome, setor, ativo, ordem, criadoEm, atualizadoEm
- **Dependente** — Dependente de um colaborador (p/ dedução de IRRF e cadastro de RH). Campos: user→User, nome, cpf, nascimento, parentesco, dependenteIrrf, atualizadoEm
- **DiarioEntrada** — Diário de projeto por disciplina: projetistas registram a evolução diária dos trabalhos. Campos: projeto→Projeto, disciplina→Disciplina, autor→User, data, texto
- **Disciplina** Campos: projeto→Projeto, disciplinaTextoLegado, catalogo→DisciplinaCatalogo, numeracaoInicioProjeto, numeracaoFimProjeto, status, prazo, entregueEm, valor, ordem, exigePacoteA, exigePacoteB, aprovacaoSolicitadaEm, aprovacaoSolicitadaPorId
- **DisciplinaCatalogo** — Catálogo configurável de disciplinas (Estrutural, Hidráulica…). Campos: nome, codigo, numeracao, numeracaoFim, categoria, icone, iconeSvg, ativo, ordem, sinonimos, versaoDesde, versaoAte
- **DisciplinaEtapa** — Etapa de uma disciplina: o par disciplina × fase (D30/D37). Campos: disciplina→Disciplina, etapa→PranchaCatalogo, inicio, prazo, status, entregueEm, percentual, ordem, liberadaEm, valorPagamento
- **DisciplinaResponsavel** Campos: disciplina→Disciplina, user→User, dedicacao
- **DisciplinaResponsavelHistorico** — Quem foi responsável pela disciplina e quando (R5, decisão 13). Campos: disciplina→Disciplina, user→User, inicio, fim
- **DisciplinaValorLicitacao** — Valor por disciplina dentro de uma licitação/edital (E5). Campos: licitacao→Licitacao, disciplina, valor
- **DispensaPendenciaCiclo** — Dispensa de uma pendência do ciclo documental (tela /arquivos/pendencias). Campos: alvoId, tipo, chave, motivo, criadaPorId, criadaEm, desfeitaEm, desfeitaPorId
- **DistribuicaoRecebimento** — Um recebimento realizado que passou por "Recebimentos a distribuir": distribuído (gera movimentos de caixinha) ou pulado. Campos: lancamento→Lancamento, regra→RegraDistribuicao, situacao, data, autor→User
- **DocJuridicoVersao** Campos: documento→DocumentoJuridico, numero, arquivoPath, arquivoNome, autor→User, documentoGerado→DocumentoGerado
- **DocLicitacaoVersao** Campos: documento→DocumentoLicitacao, numero, arquivoPath, arquivoNome, autor→User
- **Documento** Campos: cliente→Cliente, proposta→Proposta, projeto→Projeto, origem, canal, nome, categoria, descricao, exibirEmRecebidos, autor→User, enviadoPor
- **DocumentoDisciplina** — Documento LÓGICO de disciplina: agrupa as versões (Upload) do mesmo arquivo sob um id estável. Campos: disciplina→Disciplina, chave, nomeArquivo, titulo, descricao, fase→PranchaCatalogo, tipo→PranchaCatalogo, numeroPrancha, tamanhoPapel→PranchaCatalogo, subdisciplina→SubdisciplinaCatalogo, status→DocumentoStatus, revisaoCompartilhada→DocumentoRevisao, revisaoLiberadaObra→DocumentoRevisao, substituidoPor→DocumentoDisciplina
- **DocumentoEvento** — Item 8 — marca d'água de "até onde eu já analisei este documento". Campos: documento→DocumentoDisciplina, uploadId, revisaoId, tipo, categoria, origem, userId, linkId, detalhe, chaveAgrupamento, quantidade, auditLogId, ultimoEm
- **DocumentoFinanceiro** — Documento-fonte de movimentações financeiras (rastreabilidade + parcelamento). Campos: tipo, numero, dataEmissao, valorDocumento, fornecedorId, clienteId, referenciaId, arquivoPath, arquivoNome, arquivoMime, observacao, autorId
- **DocumentoGerado** — Documento gerado e persistido (histórico imutável do que foi produzido/enviado). Campos: modeloId, modeloNome, fonte, params, schemaSnapshot, dadosSnapshot, geradoPorId, geradoPorNome, serie, numero, arquivoPath
- **DocumentoJuridico** Campos: titulo, tipo, projeto→Projeto, cliente→Cliente, pasta→PastaJuridica, observacao, vinculo→Vinculo, proposta→Proposta, dataVencimento, valor, statusContrato, assinadoEm, alertaVencimentoEm, contratoOrigem→DocumentoJuridico, aditivoEquipe→AditivoEquipe, parcelas, primeiroVencimento, formaCobranca, clausulasAdicionais
- **DocumentoLicitacao** Campos: licitacao→Licitacao, titulo
- **DocumentoModelo** — Modelo (template) de documento. Campos: nome, descricao, tipo, fonte, schemaJson, ativo, donoId, visibilidade, perfis
- **DocumentoModeloVersao** — Histórico de versões (criada a cada salvar). Campos: modelo→DocumentoModelo, numero, schemaJson, autor→User
- **DocumentoRevisao** Campos: documento→DocumentoDisciplina, numero, createdBy→User, estado, estadoEm, descricao, descricaoOrigem, descricaoCarimbo, ultimaVersao
- **DocumentoStatus** — Revisão de um documento: o nível que faltava entre o documento lógico e o arquivo. Campos: nome, chave, ordem, cor, final, ativo
- **DocumentoVersao** Campos: documento→Documento, numero, caminho, nomeArquivo, mime, tamanho, hashSha256, autorId, conversao→ConversaoModelo, conversaoDesenho→ConversaoDesenho, geracaoFederado→GeracaoModeloFederado
- **EapAtribuicao** — Quem trabalha na linha, com qual papel e quantas horas (F5 — D17, D23, D41). Campos: tarefa→EapTarefa, user→User, papel, horasPrevistas, horasAutomaticas, principal, parceiro→ParceiroExterno
- **EapBaseline** — Versão da linha de base (BL-00, BL-01…, Doc 03 §20). Campos: projeto→Projeto, numero, motivo, observacao, autor→User
- **EapBaselineLinha** — Foto de uma linha num momento de baseline. Campos: baseline→EapBaseline, tarefa→EapTarefa, nome, codigoEap, inicio, fim, duracaoDias, trabalhoHoras, custoPrevisto, avancoPlanejado, resumo
- **EapCatalogo** — Catálogo de classificadores da EAP. Campos: categoria, sigla, nome, ativo, ordem, projeto→Projeto
- **EapCodigoHistorico** — Histórico de mudança do código da EAP (Doc 02 §27). Campos: tarefa→EapTarefa, codigoAnterior, codigoNovo, motivo, autor→User
- **EapDependencia** — Dependência entre linhas da EAP: os 4 tipos do Doc 03 §12 com defasagem (§13). Campos: tarefa→EapTarefa, predecessora→EapTarefa, tipo, lagDias
- **EapPassoDesfazer** — Um passo da pilha de DESFAZER da EAP (Ctrl+Z), por projeto e por pessoa (as 20 últimas ações do plano). Campos: projeto→Projeto, user→User, rotulo, antes, depoisImpressao
- **EapProgressoRegistro** — Histórico do % concluído de uma linha (decisão #17 de 2026-09-25). Campos: tarefa→EapTarefa, progresso, anterior, em, dataStatusVigente, origem, autor→User
- **EapSequencia** — Contador do ID Corporativo, por prefixo (`ATV-01842`). Campos: prefixo, ultimo
- **EapTarefa** — Linha da EAP de um projeto. Campos: projeto→Projeto, parent→EapTarefa, disciplina→Disciplina, nome, ordem, idCorporativo, codigoEap, tipoEap, duracaoDias, etapa→PranchaCatalogo, tipoAtividade→EapCatalogo, sistema→EapCatalogo, localizacao→EapCatalogo, origem→EapCatalogo, status, prioridade, inicioPrevisto, fimPrevisto, inicioReal, fimReal, inicioBaseline, fimBaseline, restricaoTipo, restricaoData, pausas, trechosPrevistos, motivoBloqueio, previsaoDesbloqueio, progresso, custoRealTerceiro, agendaPortal→MarcoAgendaPortal
- **EmailAcompanhamento** — E-mail de acompanhamento enviado ao cliente de um projeto (Lote 3, 2026-11-02). Campos: projeto→Projeto, enviadoPor→User, enviadoEm, assunto, messageId, destinatarios, copiaPara, observacao, itens
- **EmailTemplateVariante** — Modelo (variante) de um tipo de e-mail. Campos: slug, nome, assunto, corpoHtml, ativo, updatedById, criadoEm
- **EncargoFaixa** — Faixa de encargo da folha (INSS/IRRF). Campos: tipo, limite, aliquota, deduzir, ordem
- **EncontroUmAUm** — Encontro 1:1 (F3). O conteúdo nunca vai em notificação. Campos: liderado→User, liderId, data, pauta, decisoes, acoes, proximoEm, visibilidade, criadoPorId, criadoEm
- **EscalaContratacao** — Escala PADRÃO por contratação — uma linha por dia da semana (0=domingo .. Campos: contratacao, diaSemana, entrada, saida, descansos, horasDia, ativo, toleranciaMin
- **EscalaUsuario** — Override de escala por usuário — mesma grade da EscalaContratacao. Campos: user→User, diaSemana, entrada, saida, descansos, horasDia, ativo, toleranciaMin
- **EspelhoAceite** — "Assinatura" mensal do espelho de ponto pelo colaborador (S2) — mesmo padrão do AceiteTermo: hash SHA-256 do conteúdo aceito prova o não-repúdio. Campos: user→User, ano, mes, hash, aceitoEm
- **EstudoProjeto** — Estudo de um projeto (Lote 5d, aba Estudos). Campos: projeto→Projeto, tipo, nome, conteudo, versao, criadoPor→User, atualizadoPor→User
- **EventoAssinatura** — Trilha de evidência encadeada por hash de uma versão de documento (spec `2026-08-26-gerenciador-contratos.md`, Fase D). Campos: versao→DocJuridicoVersao, sequencia, tipo, ocorridoEm, ator, atorNome, ip, userAgent, hashArquivo, hashAnterior, hash
- **ExportacaoContabil** — Cada exportação de um mês fechado, como saiu. Campos: competencia, formato, linhas, hash, totalCentavos, pendencias, geradoPorId
- **ExtensaoArquivo** — Catálogo de extensões de arquivo (motor de nomenclatura, §3.4 da spec `docs/superpowers/specs/2026-09-15-motor-nomenclatura.md`). Campos: extensao, categoria, software, ehBackup, ehTemporario, ehConteiner, descricao, ativo, ordem
- **ExtratoBancario** Campos: conta→ContaBancaria, nomeArquivo, importadoEm, saldoBanco, saldoBancoEm
- **FaturaCartao** — Ciclo de um cartão. A fatura NÃO guarda situação: "aberta", "fechada" e "paga" são leitura das compras dela contra a data de hoje (puro, `situacaoDaFatura`). S…. Campos: cartao→CartaoCredito, competencia, inicioCiclo, fimCiclo, vencimento
- **FechamentoMensal** — Consolidação financeira do mês: receita/despesa confirmadas + folha de projetistas com retenções/descontos automáticos (alíquotas configuráveis). Campos: ano, mes, status, receitaConfirmada, despesaConfirmada, folhaBruta, retencaoIss, retencaoInss, retencaoIr, descontos, aliquotas, saldosContas, observacoes, responsavel→User, fechadoEm
- **FechamentoRateio** — Cabeçalho do fechamento do rateio de um mês — existe mesmo quando o mês não tem linha. Campos: ano, mes, calculo, custoTotal, fechadoEm, fechadoPor→User
- **FechamentoRateioEvento** — Histórico do fechamento do rateio (R3): fechou, reabriu (com motivo) e recalculou. Campos: ano, mes, tipo, motivo, calculo, custoTotal, autor→User, criadoEm
- **FeedbackHumor** — Feedback livre à empresa (Mód 1/9) enviado pelo herocard. Campos: conteudo, anonimo, user→User
- **FeedbackRH** — Feedback / 1:1 de RH sobre um colaborador (D5). Campos: user→User, autorId, tipo, conteudo
- **Feriado** — Feriado (cadastro p/ ponto/escala/banco de horas). Campos: data, nome, tipo
- **FeriadoRecorrente** — Feriado recorrente de data fixa (repete todo ano por dia/mês). Campos: dia, mes, nome, tipo
- **Ferias** — Solicitação de férias — ou lançamento direto pelo RH (ver `lancadoPorId`). Campos: user→User, inicio, fim, observacao, status, validadoPor→User, lancadoPorId, altInicio, altFim, altPorId, altOkAdmin, altOkFunc
- **FolhaLancamento** — Contas a pagar que o fechamento da folha lança ALÉM do líquido (R4, decisão 21): bolsa, INSS e IRRF retidos, FGTS e benefícios. Campos: folha→FolhaPagamento, parte, rotulo, lancamentoId
- **FolhaPagamento** Campos: ano, mes, tipo, status, fechadaEm, lancamentoId, lancamentoReaproveitado, lancamentoValorPrevisto, origemPdfPath, origemPdfNome, totalInssRetido, totalIrrfRetido, totalFgts
- **FolhaProjetista** — Lote mensal de pagamentos de projetistas (A8): agrupa PagamentoProjetista do período. Campos: ano, mes, status, total, fechadaEm, pagaEm
- **FolhaReabertura** — Reabertura da folha com motivo (R4, decisão 17). Campos: folha→FolhaPagamento, motivo, autor→User, criadoEm
- **FormaPagamento** Campos: nome, ativo, ordem
- **Fornecedor** Campos: tipo, nome, documento, email, telefone, servico, observacoes, ativo
- **FornecedorServico** — Serviço que um fornecedor presta (catálogo) — com valor de referência (A7). Campos: fornecedor→Fornecedor, descricao, valorReferencia, ativo
- **FuncionarioDocumento** — Documento de RH de um colaborador (contrato, RG, ASO, diploma…). Campos: user→User, tipo, validadeEm, avisoFaixa, conferidoEm, conferidoPorId, enviadoPelaPessoa, nome, caminho, nomeArquivo, mime, tamanho, hashSha256, autorId
- **FunilEtapa** — Etapa do funil de vendas (Kanban configurável). Campos: nome, ordem, cor, ativo
- **GeracaoModeloFederado** — Uma geração do IFC federado (spec 2026-10-04 §7). Campos: projeto→Projeto, status, composicao, erro, avisos, documentoVersao→DocumentoVersao, autor→User, criadoEm, iniciadoEm, concluidoEm
- **Habilidade** — Habilidade/competência (catálogo). Campos: nome, categoria, publicada, propostaPorId
- **HistoricoContratual** — Alteração contratual DATADA de uma pessoa: cargo, departamento e remuneração com vigência. Campos: user→User, vinculo→Vinculo, vigenciaEm, cargo→Cargo, departamento→Departamento, cargoNome, departamentoNome, remuneracao, motivo, observacao, autor→User, criadoEm
- **Holerite** Campos: folha→FolhaPagamento, user→User, enviadoEm, assinadoEm, assinante→User, assinaturaAnteriorEm, itensAssinadosAntes
- **HoleriteItem** Campos: holerite→Holerite, rubrica→RubricaFolha, descricao, tipo, valor
- **HoleriteVersao** — Cópia do holerite ASSINADO guardada antes de a folha ser reaberta (R4, decisão 17): reabrir cancela a assinatura e libera editar os itens; esta é a versão que…. Campos: holerite→Holerite, itens, assinadoEm, assinanteId, motivo, criadoEm
- **ImportacaoFinanceira** — Lote de importação financeira (migração de ERP externo). Campos: nomeArquivo, origem, totalLinhas, lancamentosCriados, categoriasCriadas, contasCriadas, formasCriadas, centrosCriados, fornecedoresCriados, clientesCriados, mapeamento, autor→User, desfeitoEm
- **InputProjeto** Campos: projeto→Projeto, disciplina, pergunta, resposta, ordem, template→InputTemplate, removidoEm
- **InputTemplate** — Campo de input do projeto (pergunta + resposta do cliente). Campos: disciplina, pergunta, ordem, ativo
- **IntegracaoPNCPLog** — Log de integração com o PNCP (import de editais / publicação de contrato). Campos: direcao, referencia, licitacao→Licitacao, status, mensagem, payload
- **Investimento** — Ativo da carteira de investimentos (M4). Campos: nome, tipo, instituicao, indexador, liquidez, vencimento, isentoIR, conta→ContaBancaria, contaOrigem→ContaBancaria, observacao, arquivado
- **ItemComposicaoLicitacao** Campos: composicao→LicitacaoComposicaoPreco, descricao, quantidade, valorUnitario, ordem
- **ItemComposicaoPreco** Campos: composicao→ProjetoComposicaoPreco, descricao, quantidade, valorUnitario, ordem
- **ItemTabelaPreco** Campos: tabela→TabelaPreco, disciplinaTextoLegado, disciplina→DisciplinaCatalogo, valorM2
- **Lancamento** — Lançamento financeiro. Campos: tipo, descricao, valor, valorEfetivo, status, data, vencimento, dataConfirmacao, dataCompetencia, categoria→CategoriaFinanceira, centro→CentroCusto, conta→ContaBancaria, forma→FormaPagamento, projeto→Projeto, fornecedor→Fornecedor, cliente→Cliente, observacao, recorrenciaGrupo, contrato→DocumentoJuridico, parcelaEntrega→ContratoParcelaEntrega, tags, documentoFinanceiro→DocumentoFinanceiro, aprovadoPorId, aprovadoEm, motivoRejeicao, pagamentoProjetistaId, prioridade, confianca, transferenciaId, caixinha→Caixinha, socio→Socio, recorrenciaOrigem→CompromissoRecorrente, recorrenciaCompetencia, distribuicao→DistribuicaoRecebimento, acessorioDeId, numeroDocumento, chaveNfe, retencaoDeId, retencaoImposto, cartao→CartaoCredito, fatura→FaturaCartao, restanteDe→Lancamento, autor→User, transacao→TransacaoBancaria, importLote→ImportacaoFinanceira, importHash, excluidoEm
- **LancamentoAnexo** — Anexo (comprovante) de um lançamento financeiro (A6). Campos: lancamento→Lancamento, caminho, nome, mime, tamanho, autorId
- **LancamentoStatusHistorico** — Trilha de mudanças de status de um lançamento (A6). Campos: lancamento→Lancamento, de, para, autorId
- **Lead** Campos: nome, contato, email, telefone, origem, valorEstimado, status, temperatura, needsReview, etapa→FunilEtapa, observacoes, motivoPerda, arquivado, cliente→Cliente, excluidoEm, responsavel→User, canal→CanalAquisicao, origemDetalhada, campanha→Campanha, parceiro→Parceiro, negociacao→Negociacao
- **LeadContato** — Junção Lead ↔ ContatoCliente (F2.3, ADR-01). Campos: lead→Lead, contato→ContatoCliente, principal
- **LeituraConversaPortal** — Até onde cada pessoa leu a conversa e quando foi avisada por e-mail (um aviso até ela abrir de novo). Campos: conversa→ConversaPortal, userId, lidaAte, emailAvisadoEm
- **LeituraDocumento** Campos: documento→DocumentoDisciplina, user→User, lidoEm
- **Licitacao** Campos: titulo, orgao, modalidade, numeroEdital, prazoProposta, valorEstimado, subcontratacaoMaxPct, status, observacoes, projeto→Projeto, numeroControlePNCP, pncpUrl, origemPNCP, publicadoPNCPEm, composicao→LicitacaoComposicaoPreco, contrato→ContratoLicitacao, resultado→ResultadoLicitacao, viabilidade→ViabilidadeLicitacao
- **LicitacaoComposicaoPreco** — Composição de preço da proposta da licitação (Item 2-A). Campos: licitacao→Licitacao, observacao
- **LicitacaoEvento** — Evento datado de uma licitação: datas-chave por fase (Item 1-B) e peças de recurso/impugnação (P1-B). Campos: licitacao→Licitacao, tipo, data, alertaDias, autoria, protocolo, observacao, concluidoEm
- **LicitacaoHabilitacaoItem** — Item do checklist de habilitação de uma licitação (instância). Campos: licitacao→Licitacao, exigencia, certidao→Certidao, atendido, obrigatorio, observacao, ordem
- **LicitacaoHistorico** — Evento na timeline de uma licitação (E4). Campos: licitacao→Licitacao, descricao, autorId
- **LicitacaoMetricaMensal** — Snapshot mensal de métricas de licitação (série histórica do funil). Campos: ano, mes, totalAbertas, totalGanhas, totalPerdidas, valorGanho, valorPerdido, valorEmDisputa
- **LicitacaoResponsavelTecnico** — Vínculo RT ↔ licitação com o documento comprobatório (ART/RRT/CAT). Campos: licitacao→Licitacao, responsavel→ResponsavelTecnico, documentoTipo, numeroDocumento, arquivoPath, arquivoNome
- **LiderancaPessoa** — Liderança direta datada (Gestão de Pessoas F3). Campos: lider→User, liderado→User, inicio, fim, cadenciaDias, lembradoEm, criadoPorId, criadoEm
- **LinkPublicoArquivos** Campos: projeto→Projeto, token, nome, escopo, ativo, expiraEm, disciplinaIds, uploadIds, agruparPorFase, faseIds, incluirSemFase, porSituacao, criadoPorId
- **LinkPublicoAssinatura** — Link público (sem login) para um NÃO-USUÁRIO assinar uma versão de documento (spec `2026-08-26-gerenciador-contratos.md`, Fase F). Campos: token, versao→DocJuridicoVersao, nome, email, ativo, expiraEm, criadoPorId, criadoEm, aceite→AceiteExternoDocumento
- **LinkPublicoCertidoes** — Link público (sem login) somente-leitura de certidões, p/ terceiros (contador, advogado). Campos: token, titulo, ativo, expiraEm, certidaoIds, criadoPorId
- **LinkPublicoInput** — Link público (por token) para o cliente preencher os inputs sem login. Campos: projeto→Projeto, token, ativo, expiraEm
- **ListaDocumentoItem** — Vínculo N:N entre uma ListaDocumentos e um DocumentoDisciplina. Campos: lista→ListaDocumentos, documento→DocumentoDisciplina, adicionadoEm
- **ListaDocumentos** — Coleção lógica compartilhada de documentos de um projeto (ex.: "Entrega 03"). Campos: nome, projeto→Projeto, criadoPor→User
- **ManutencaoMaquina** — Registro de manutenção/troca de uma máquina. Campos: maquina→MaquinaTI, data, descricao, custo
- **MaquinaTI** — PC/estação gerenciada pela TI — specs + peças + histórico de manutenção. Campos: nome, patrimonio→Ativo, responsavel→User, cpu, ram, armazenamento, so, observacao
- **MarcacaoModeloCliente** — Marcação 3D do cliente num pedido de tipo `modelo` (spec 2026-11-20-portal-visualizador-3d-design.md): o elemento clicado (GUIDs), o ponto e a vista, no espaço…. Campos: pedido→PedidoRevisaoCliente, ordem, modeloId, origemUploadId, documentoRecebidoId, guids, ponto, camera, texto, snapshotPath, apontamentoId
- **MarcacaoPedidoCliente** — Marcação do cliente num pedido — MESMO formato da Pendencia (x/y normalizados, marcacaoTipo/Geo, medida congelada). Campos: pedido→PedidoRevisaoCliente, ordem, pagina, x, y, texto, marcacaoTipo, marcacaoGeo, medidaMm, medidaFator, medidaModo, pendenciaId
- **MarcoAgendaPortal** — Agenda do portal (spec 2026-11-23-portal-agenda-contrato-design.md): nota de motivo da coordenação e a última previsão que a rotina de aviso conferiu, por marc…. Campos: projeto→Projeto, marco→EapTarefa, nota, notaPor→User, notaEm, previsaoVista, previsaoAnterior, previsaoAlteradaEm
- **MatriculaExternaIgnorada** — Matrícula do contador que o RH marcou como "sem acesso ao sistema" — achado no primeiro import real (2026-09-13): o PDF do contador tem gente que nunca vai ter…. Campos: matriculaExterna, nome, criadoEm
- **MatrizRiscoItem** — Item da matriz de risco do contrato (P4-B). Campos: contrato→ContratoLicitacao, evento, probabilidade, impacto, alocacao, mitigacao, ordem
- **MedicaoLicitacao** — Medição → vira Lançamento de receita (1.02) previsto. Campos: licitacao→Licitacao, numero, descricao, valor, data, lancamentoId
- **Mensagem** Campos: canal→Canal, autor→User, conteudo, fixada, encaminhada, anexoPath, anexoNome, anexoMime, editedAt, excluidaEm, respostaA→Mensagem
- **MensagemAnexo** — Anexo de mensagem de chat — permite múltiplos arquivos por mensagem (colar/anexar vários). Campos: mensagem→Mensagem, path, nome, mime, ordem
- **MensagemAudicao** — Registro de que um usuário OUVIU (reproduziu) um anexo de áudio de uma mensagem. Campos: mensagem→Mensagem, user→User, ouvidaEm
- **MensagemEntrega** — Confirmação de ENTREGA (recebimento no dispositivo) de uma mensagem a um usuário. Campos: mensagem→Mensagem, user→User, entregueEm
- **MensagemLeitura** — Confirmação de leitura de uma mensagem por um usuário (E6). Campos: mensagem→Mensagem, user→User, lidaEm
- **MensagemPortal** — Mensagem da conversa: nunca se edita nem se apaga (só some em cascata com a conversa). Campos: conversa→ConversaPortal, autorId, autorNome, lado, texto, comAnexos, criadaEm
- **MensagemReacao** Campos: mensagem→Mensagem, user→User, emoji
- **MetaComercial** Campos: ano, mes, valor
- **Modalidade** — Modalidade de licitação — lista configurável (config-driven, editável em Configurações). Campos: nome, ordem, ativo
- **ModeloBriefing** — Modelo de formulário do briefing (Lote 4): seções → campos em `esquema` (JSON validado por `modules/inputs/modelo-schema.ts`). Campos: nome, descricao, padrao, ativo, versao, esquema
- **ModeloCoordenacaoOculto** — Modelo tirado da Compatibilização pela coordenação: some do painel de disciplinas, do realinhamento, do diff e do IFC federado (continua na aba Arquivos e na l…. Campos: projeto→Projeto, serie, ocultadoPorId
- **ModeloEap** — Modelo de EAP (decisão #5): a estrutura de cronograma que a casa reusa em projeto novo, montada a partir de um XML do MS Project. Campos: nome, descricao, tipoEmpreendimento→TipoEmpreendimento, origem, arquivoNome, estrutura, totalLinhas, totalMarcos, ativo, autor→User, disciplinaCatalogo→DisciplinaCatalogo
- **ModeloProposta** — Modelo de proposta composta: quais secoes, em que ordem, com que clausulas por padrao. Campos: slug, nome, familia, descricao, secoesJson, pagamentoJson, validadeDias, ativo
- **MotivoPerda** — Motivo padronizado de perda — substitui o `Lead.motivoPerda` de texto livre. Campos: nome, ativo, ordem, exigeConcorrente
- **MovimentoCaixinha** Campos: caixinha→Caixinha, tipo, valor, data, descricao, transferenciaId, distribuicao→DistribuicaoRecebimento, autor→User
- **NecessidadeHabilidade** — O que um projeto precisa (F2): competência e nível mínimo — não uma pessoa obrigatória. Campos: projeto→Projeto, habilidade→Habilidade, nivelMinimo, observacao, criadoEm
- **Negociacao** — NEGOCIAÇÃO (F2.4, ADR-04/06/13) — o estágio que hoje acontece inteiramente FORA do sistema. Campos: titulo, cliente→Cliente, lead→Lead, responsavel→User, tipoEmpreendimento→TipoEmpreendimento, areaM2, valorEstimado, valorProposto, valorNegociado, desconto, probabilidade, probabilidadeOverride, temperatura, estagio, motivoPerdaRef→MotivoPerda, concorrente, observacaoPerda, previsaoFechamento, dataFechamento, canal→CanalAquisicao, campanha→Campanha, parceiro→Parceiro, needsReview, excluidoEm
- **NegociacaoChecklistItem** — Item marcado numa negociação. Campos: negociacao→Negociacao, item→ChecklistItemPadrao, marcadoPor→User, marcadoEm
- **NegociacaoContato** — Junção Negociacao ↔ ContatoCliente (F2.4). Campos: negociacao→Negociacao, contato→ContatoCliente, principal
- **NegociacaoDisciplina** — Junção Negociacao ↔ DisciplinaCatalogo (F2.4, ADR-13). Campos: negociacao→Negociacao, disciplina→DisciplinaCatalogo, valor
- **NomenclaturaConfig** — Configuração de nomenclatura da Lista Mestre. Campos: projeto→Projeto, exigir, exigirFase, padrao
- **NomenclaturaVersao** — Versão publicada do padrão global de nomenclatura (D1 da spec `2026-09-21-nomenclatura-versionada-subdisciplinas.md`). Campos: numero, nome, modelo, larguraNumero, sequenciaPor, vigenteDesde, publicadaEm, publicadaPor→User, descricao
- **NormaTecnica** — Catálogo de normas técnicas (upload de PDF + número/título/ano da versão). Campos: numero, titulo, ano, arquivoPath, arquivoNome, mime, tamanho, hashSha256, autorId, ativo
- **NormaTecnicaDisciplina** — Norma ↔ disciplina do catálogo: as "pastas" da tela de Normas Técnicas (chamado de 2026-09-10). Campos: norma→NormaTecnica, disciplina→DisciplinaCatalogo
- **NotaFiscalPJ** — Nota fiscal enviada por PJ/freelancer para faturar pagamentos. Campos: user→User, numero, valor, arquivoPath, arquivoNome, status, observacao, validadoPor→User, validadoEm, recibo→ReciboProjetista
- **NotaFiscalPJHistorico** — Trilha de status da NF de PJ (D6). Campos: nota→NotaFiscalPJ, de, para, autorId
- **Notificacao** Campos: userId, titulo, corpo, href, lida, alertaLicitacaoEnviado→AlertaLicitacaoEnviado, automacaoComercialEnviada→AutomacaoComercialEnviada
- **ObjetivoDesenvolvimento** — Objetivo de desenvolvimento (F3). Campos: user→User, titulo, resultadoEsperado, alvo, status, habilidade→Habilidade, criadoPorId, criadoEm, concluidoEm
- **OnboardingItem** Campos: processo→OnboardingProcesso, descricao, ordem, concluido, concluidoEm, responsavel, prazoEm, patrimonio, concluidoPorId, evidencia, lembradoEm
- **OnboardingProcesso** — Ciclo de entrada ou de saída de uma pessoa. Campos: user→User, template→OnboardingTemplate, tipo, status, iniciadoEm, concluidoEm, ancora, vinculoId
- **OnboardingTemplate** — Lista-modelo de entrada ou de saída. Campos: nome, ativo, tipo, publico
- **OnboardingTemplateItem** Campos: template→OnboardingTemplate, descricao, ordem, responsavel, prazoDias, patrimonio
- **Oportunidade** — Oportunidade comercial (estágio entre Lead e Proposta) com atividades próprias (C1). Campos: titulo, clienteId, valorEstimado, etapa, status, responsavelId, observacao
- **OrcamentoItem** — Valor orçado (planejado) de uma categoria para um ano — base do orçamento editável. Campos: ano, categoria→CategoriaFinanceira, valorPlanejado
- **PadraoTecnico** — Biblioteca de padrões técnicos por disciplina (pranchas, carimbos, detalhes, notas). Campos: titulo, descricao, tipo, disciplina→DisciplinaCatalogo, arquivoPath, arquivoNome, mime, tamanho, hashSha256, autorId, ativo
- **PagamentoProjetista** — Pagamento ao projetista por entrega validada. Campos: disciplina→Disciplina, projetista→User, valor, tipoProfissional, status, liberadoEm, pagoEm, observacao, lancamentoId, folha→FolhaProjetista, etapa→DisciplinaEtapa
- **Parceiro** — Parceiro/indicador (ADR-19, fecha a pendencia #13). Campos: nome, tipo, documento, email, telefone, observacao, ativo, excluidoEm
- **ParceiroExterno** — Parceiro externo (pool de recursos, parte 6 — decisão 4): quem executa a etapa de terceiro fora da casa (a equipe de climatização, a concessionária). Campos: nome, disciplina→DisciplinaCatalogo, ativo
- **PastaJuridica** — Pasta (árvore) para organizar documentos jurídicos. Campos: nome, parent→PastaJuridica, ordem
- **PastaProjeto** — Árvore de pastas por disciplina (auto-referente). Campos: disciplina→Disciplina, parent→PastaProjeto, nome, caminho, origem, ordem
- **PedidoAssinaturaPortal** — Pedido da equipe para o cliente assinar um contrato/aditivo pelo portal (spec `docs/superpowers/specs/2026-11-21-portal-assinatura-contrato-design.md`). Campos: documento→DocumentoJuridico, versao→DocJuridicoVersao, status, pedidoPorId, pedidoEm, canceladoPorId, canceladoEm, assinadoPorId, assinadoPorNome, assinadoEm, aceiteId
- **PedidoDadosCadastro** — O RH pede à pessoa que preencha os próprios dados que faltam no cadastro. Campos: user→User, solicitadoPorId, tipo, mensagem, prazo, status, criadoEm, atendidoEm, lembradoEm
- **PedidoRevisaoCliente** — Pedido de revisão de uma prancha feito pelo CLIENTE no portal (spec 2026-11-19-portal-pedido-revisao-design.md). Campos: projeto→Projeto, tipo, documento→DocumentoDisciplina, revisao→DocumentoRevisao, upload→Upload, autor→User, comentario, status, resposta, respondidoPor→User, respondidoEm, canceladoEm
- **Pendencia** — Apontamento posicional (pendência) sobre uma prancha PDF, na tela de visualização. Campos: upload→Upload, disciplinaId, projetoId, numero, pagina, x, y, texto, status, autorId, tarefaId, tarefaItemId, revisaoOrigem→DocumentoRevisao, revisaoResolucao→DocumentoRevisao, resolvidoPorId, resolvidoEm, fechadoPorId, fechadoEm, documento→DocumentoDisciplina, uploadVerificacao→Upload, ancoraTexto, ancoraOffset, ancoraDx, ancoraDy, severidade, tipo, marcacaoTipo, marcacaoGeo, prazo, publicadoEm, justificativaDescarte, reaberturas, medidaMm, medidaFator, medidaModo, thumbPath, excluidoEm, excluidoPor→User
- **PendenciaAnexo** — Anexo do apontamento (item 12) — print, foto, áudio, PDF ou link externo. Campos: pendencia→Pendencia, tipo, nome, caminho, nomeArquivo, mime, tamanho, hashSha256, url, momento, autor→User
- **PendenciaCliente** — Pendência do cliente nascida de um item da ata (uma linha por chave, reaproveitada se o item volta). Campos: reuniao→ReuniaoProjeto, projetoId, chave, titulo, descricao, prazo, situacao, feitaEm, feitaPorId, feitaPorNome, comentarioFeito, conferidaEm, conferidaPorId, reabertaEm, reabertaPorId, motivoReabertura, canceladaEm, criadaEm
- **PendenciaResposta** Campos: pendencia→Pendencia, autor→User, texto
- **PerfilAcesso** — Perfil de acesso nomeado e cadastrável — o "o que a pessoa pode fazer", independente de Setor/Contratação (que não concedem permissão nenhuma). Campos: chave, nome, descricao, sistema, ativo, criadoEm, atualizadoEm
- **PermissaoPerfil** — Matriz do perfil: mesmo par recurso:ação de `Permissao`/`PERMISSOES_CATALOGO`, só que por `perfilId` em vez de por `role`. Campos: perfil→PerfilAcesso, recurso, acao, permitido
- **PermissaoUsuario** — Override individual — 3 estados possíveis para um par (userId, recurso, acao): ausente (usa o perfil), concede (`permitido: true`) ou revoga (`permitido: false…. Campos: user→User, recurso, acao, permitido, motivo, expiraEm, concedidoPor→User, criadoEm
- **PessoaJuridica** — Item 6: Pessoa Jurídica (CNPJ) que agrupa N perfis de projetista/colaborador PJ. Campos: cnpj, razaoSocial, nomeFantasia, email, telefone, ativo
- **PlanejamentoLinha** — Linha do plano: um lançamento previsto (a pagar/receber) com ordem de prioridade e valor planejado (parcial permitido). Campos: plano→PlanejamentoPagamento, lancamento→Lancamento, ordem, valorPlanejado, selecionada
- **PlanejamentoPagamento** Campos: nome, status, saldoDisponivel, periodoIni, periodoFim, conta→ContaBancaria, centro→CentroCusto, projeto→Projeto, observacoes, responsavel→User, aprovadoPorId, aprovadoEm, executadoEm
- **Prancha** — Prancha (folha técnica) de uma disciplina — código, título, revisão, escala. Campos: disciplina→Disciplina, folha, tipo, fase, numeracao, revisao, conteudo, ordem
- **PranchaCatalogo** — Catálogo de siglas da Lista Mestre (folha/tipo/fase). Campos: categoria, sigla, nome, ativo, ordem, projeto→Projeto, sinonimos, versaoDesde, versaoAte, exigeDwg, formatosExigidos
- **ProbabilidadeEstagio** — Probabilidade padrão por estágio da negociação — configurável, NUNCA hardcoded na UI (ADR-12). Campos: estagio, probabilidade
- **Projeto** Campos: ano, sequencial, codigo, tipo, tipoEmpreendimento→TipoEmpreendimento, situacao, nome, descricao, cliente→Cliente, areaM2, endereco, prazoContrato, prazoPlanejado, valorContrato, abasConfig, cor, briefing→BriefingProjeto, linkInput→LinkPublicoInput, proposta→Proposta, licitacao→Licitacao, cronograma→CronogramaProjeto, composicaoPreco→ProjetoComposicaoPreco, nomenclaturaConfig→NomenclaturaConfig, nomenclaturaVersao→NomenclaturaVersao, configDocumentos→ConfigDocumentosProjeto, negociacao→Negociacao, conversaPortal→ConversaPortal
- **ProjetoComposicaoPreco** — Composição de preço detalhada do projeto (memória de cálculo) (B3). Campos: projeto→Projeto, observacao
- **ProjetoMembro** Campos: projeto→Projeto, user→User
- **ProjetoSequencia** — Sequência atômica do número do projeto por ano (AAXXXX até 2026, AAXXX a partir de 2027). Campos: ano, ultimo
- **Proposta** Campos: ano, sequencial, numero, titulo, cliente→Cliente, lead→Lead, negociacao→Negociacao, status, externa, formato, modelo→ModeloProposta, obraEndereco, obraCidade, obraUF, areaM2, validade, observacoes, token, autor→User, projeto→Projeto, enviadaEm, aceitaEm, alertaValidadeEm, motivoPerdaRef→MotivoPerda, concorrente, observacaoRecusa
- **PropostaCondicao** Campos: proposta→Proposta, descricao, tipo, valor, ordem
- **PropostaItem** Campos: proposta→Proposta, disciplinaTextoLegado, disciplina→DisciplinaCatalogo, descricao, valor, ordem
- **PropostaParcela** — Parcela do plano de pagamento da proposta composta. Campos: proposta→Proposta, descricao, percentual, prazo, ordem
- **PropostaSecao** — Clausula COPIADA para dentro de uma proposta — e o texto que o cliente le. Campos: proposta→Proposta, secao, titulo, texto, ordem, disciplina→DisciplinaCatalogo, clausula→ClausulaProposta
- **PropostaSequencia** Campos: ano, ultimo
- **PropostaVersao** — Snapshot da proposta a cada salvar (itens+condições serializados). Campos: proposta→Proposta, numero, snapshot, autor→User, valorOriginal, valorVersao, desconto, status, validade, dataEnvio, observacao, pdfPath, pdfHashSha256, pdfTamanho
- **PropostaVisualizacao** — Abertura registrada pelo pixel do link público. Campos: proposta→Proposta, ip, userAgent
- **PushSubscription** Campos: userId, endpoint, p256dh, auth
- **QualidadeSnapshot** — Foto mensal do índice de retrabalho (revisões por disciplina). Campos: ano, mes, indice, totalDisciplinas, comRevisao
- **RateioHora** — Rateio mensal do custo de horas (Fluxo C: ponto → custo → margem). Campos: user→User, projeto→Projeto, natureza, disciplina→Disciplina, contratacao, ano, mes, minutos, custoHora, custo, fechadoEm
- **RateioLancamento** — Rateio de um lançamento entre centros de custo e/ou projetos (M10) — só consumido pelo Relatório por dimensão (`relatorioPorDimensao`). Campos: lancamento→Lancamento, centro→CentroCusto, projeto→Projeto, percentualBp
- **ReajusteContrato** — Reajuste/repactuação do contrato por índice (P8). Campos: contrato→ContratoLicitacao, indice, percentual, dataBase, aniversario, valorAnterior, valorReajustado, aplicadoEm
- **ReciboProjetista** — Recibo de pagamento de produção (G5/D36). Campos: tipo, projetista→User, ano, mes, valor, texto, textoHash, geradoPor→User, criadoEm, assinadoEm, assinante→User
- **ReciboProjetistaItem** — Quais pagamentos entraram no recibo. Campos: recibo→ReciboProjetista, pagamento→PagamentoProjetista
- **Recurso** — Pessoa como recurso de planejamento (multiplicador de capacidade, custo/hora, cor). Campos: user→User, capacidade, custoHora, cor, ativo
- **ReferenciaPendencia** — Referência cruzada entre apontamentos (item 13): "isto se relaciona com o #7 da prancha de estrutura". Campos: origem→Pendencia, destino→Pendencia, nota, autor→User
- **ReferenciaTecnica** — Biblioteca de referências técnicas soltas (artigo/livro/nota técnica/outro). Campos: titulo, tipo, autorObra, ano, tags, descricao, linkExterno, arquivoPath, arquivoNome, mime, tamanho, hashSha256, autorId, ativo
- **RegistroEmocao** — Registro de clima emocional. Campos: user→User, humor, comentario, dia
- **RegraCategorizacao** — Regra de preenchimento (M2): QUANDO todas as `condicoes` batem → ENTÃO preenche categoria, centro, contato, forma, projeto e tags. Campos: termo, condicoes, ordem, categoria→CategoriaFinanceira, centro→CentroCusto, forma→FormaPagamento, projeto→Projeto, fornecedor→Fornecedor, cliente→Cliente, tags, usos, ultimoUsoEm, ativo
- **RegraDistribuicao** — Regra que SUGERE como dividir um recebimento entre as caixinhas (mock "Regras de distribuição"). Campos: nome, ativa, padrao, categoriasIds
- **RegraDistribuicaoItem** Campos: regra→RegraDistribuicao, caixinha→Caixinha, bp, ordem
- **ResponsavelTecnico** — Responsável técnico (CREA/CAU) — global; pode ser colaborador interno (userId). Campos: nome, registro, conselho, user→User, ativo
- **RespostaAprovacaoEntrega** — Resposta a um pacote. Campos: aprovacao→AprovacaoEntrega, resposta, texto, origem, respondidoPorId, respondidoPorNome, registradoPorId, registradoPorNome, respondidoEm, registradoEm, impressaoDigital, comprovante→ComprovanteAprovacaoEntrega, anuladaEm, anuladaPorId, anuladaPorNome, motivoAnulacao
- **ResultadoLicitacao** — Resultado/concorrência de uma licitação (quem ganhou, valor, nossa classificação). Campos: licitacao→Licitacao, vencedor, valorVencedor, nossaClassificacao, observacao
- **RetencaoLancamento** — Retenção de UM imposto numa nota (C4): valor em reais, digitado da nota (nunca alíquota). Campos: lancamento→Lancamento, imposto, valor
- **RetiradaSocio** — Retirada de sócio (pró-labore, distribuição de lucro, adiantamento). Campos: socio→Socio, data, valor, tipo, observacao
- **ReuniaoAgendada** — Reunião que a coordenação agenda para o cliente. Campos: projeto→Projeto, titulo, dia, horaInicio, duracaoMinutos, link, local, pauta, estado, motivoCancelamento, canceladaEm, diaAnterior, horaAnterior, mudancaEm, mudancaTipo, criadaPor→User, criadaEm, reuniao→ReuniaoProjeto
- **ReuniaoProjeto** Campos: projeto→Projeto, titulo, data, criadaPorId, criadaEm, retiradaEm, retiradaPorId, retiradaPorNome, motivoRetirada, agendada→ReuniaoAgendada
- **RevisaoDisciplina** — Log imutável de revisões (RV00, RV01…) por disciplina. Campos: disciplina→Disciplina, numero, motivo, autor→User
- **RiscoProjeto** — risco identificado para um projeto. Campos: descricao, probabilidade, impacto, mitigacao, status, projeto→Projeto
- **RubricaFolha** — Catálogo de rubricas da folha (salário, VT, INSS, IRRF…). Campos: nome, tipo, ordem, ativo, codigoExterno
- **SancaoConcorrente** — Sanção contra concorrente (inteligência comercial). Campos: fornecedor→Fornecedor, nomeLivre, tipo, valor, inicio, fim, orgao, processo, observacao
- **SancaoPropria** — Sanção contra a própria empresa (compliance). Campos: tipo, valor, inicio, fim, orgao, processo, observacao
- **Segmento** — Segmento de mercado do cliente. Campos: nome, ativo, ordem
- **ServicoTerceirizado** — Serviço terceirizado contratado para um projeto (fornecedor externo). Campos: projeto→Projeto, fornecedor→Fornecedor, descricao, valor, status, lancamentoId
- **SessaoTrabalho** — Uma sessão de trabalho (cronômetro). Campos: user→User, projeto→Projeto, tipoAlocacao, tarefa→Tarefa, disciplina→Disciplina, inicio, fim
- **Session** Campos: expiresAt, token, ipAddress, userAgent, user→User
- **SiglaNomenclatura** — Ligação "esta sigla significa este item" por faixa de versões (D4): a mesma sigla pode significar coisas diferentes em versões diferentes (`ESG` = HID na v1, s…. Campos: sigla, categoria, oficial, versaoDesde, versaoAte, disciplinaCatalogo→DisciplinaCatalogo, subdisciplina→SubdisciplinaCatalogo, pranchaCatalogo→PranchaCatalogo
- **SobreposicaoAlinhamento** — Alinhamento = similaridade camada→mundo (translação, giro, escala), um por camada+formato. Campos: camada→SobreposicaoCamada, formato, tx, ty, giro, escala, uploadConferido→Upload, versao, salvoPorId, salvoEm
- **SobreposicaoCamada** — Camada = documento + formato (pdf | dwg) dentro de uma sobreposição. Campos: sobreposicao→SobreposicaoPlanta, documento→DocumentoDisciplina, formato, base, cor, opacidade, visivel, ordem, pagina
- **SobreposicaoPlanta** — Sobreposição 2D de disciplinas (aba da Coordenação): um desenho por pavimento/área. Campos: projeto→Projeto, nome, ordem, criadoPorId
- **Socio** Campos: user→User, percentual, ativo
- **SolicitacaoCadastro** — Pedido público de cadastro (auto-cadastro → admin aprova) (E7). Campos: nome, email, telefone, mensagem, tipoPretendido, contratacaoPretendida, status
- **SolicitacaoExclusaoUpload** — Pedido de exclusão de um arquivo de disciplina (Upload) feito por um usuário sem permissão de excluir. Campos: upload→Upload, projetoId, justificativa, status, solicitante→User, decididoPor→User, decididoEm, motivoDecisao
- **SolicitacaoResetSenha** Campos: email, user→User, resolvida
- **SolicitacaoRevisao** — Solicitação de revisão de uma disciplina. Campos: disciplina→Disciplina, solicitanteId, motivo, tarefaId
- **SubcontratacaoLicitacao** — Subcontratado de uma licitação (P6). Campos: licitacao→Licitacao, fornecedor→Fornecedor, nomeLivre, objeto, percentual
- **SubdisciplinaCatalogo** — Sub-disciplina: etiqueta de documento dentro de um card (`AGF` em Hidrossanitário). Campos: disciplinaCatalogo→DisciplinaCatalogo, nome, ativo, ordem, versaoDesde, versaoAte
- **TabelaEncargos** — Versão da tabela de encargos de uma contratação, valendo a partir de `vigenciaEm` (sempre dia 1º). Campos: contratacao, vigenciaEm, parametros, observacao, autor→User, criadoEm
- **TabelaPreco** — Tabela de preço por m² por disciplina (preços automáticos da proposta). Campos: nome, ativo
- **Tarefa** Campos: titulo, descricao, status→TarefaStatus, prazo, prioridade, projeto→Projeto, disciplina→Disciplina, criador→User, arquivada, concluidaEm, eapTarefaId
- **TarefaComentario** — Comentário de tarefa (texto e/ou anexo). Campos: tarefa→Tarefa, autor→User, texto, anexoPath, anexoNome, anexoMime
- **TarefaDaAta** — Liga o item (pela chave) à Tarefa que a ata criou. Campos: reuniao→ReuniaoProjeto, chave, tarefaId
- **TarefaDependencia** Campos: tarefa→Tarefa, dependeDe→Tarefa
- **TarefaItem** Campos: tarefa→Tarefa, descricao, concluido, ordem
- **TarefaResponsavel** Campos: tarefa→Tarefa, user→User
- **TarefaStatus** Campos: nome, ordem, cor, concluido, ativo
- **TicketMensagem** Campos: ticket→TicketSuporte, autor→User, texto, anexoPath, anexoNome, anexoMime
- **TicketSuporte** Campos: titulo, descricao, status, prioridade, categoria, autor→User
- **TipoEmpreendimento** — Tipo de empreendimento (residencial, galpão, hospital…). Campos: nome, ativo, ordem, etapasPadraoIds
- **TransacaoBancaria** Campos: extrato→ExtratoBancario, conta→ContaBancaria, fitid, data, valor, descricao, conciliado, estadoAnterior, lancamento→Lancamento
- **Upload** Campos: disciplina→Disciplina, pacote, pasta→PastaProjeto, nomeArquivo, caminho, hashSha256, tamanho, mimeType, versao, origem, validado, validadoPor→User, validadoEm, revisaoObs, revisaoEm, revisaoPor→User, autor→User, excluidoEm, excluidoPorId, documento→DocumentoDisciplina, revisao→DocumentoRevisao, versaoNaRevisao, substituidoPorId, substituidoEm, realinhadoDeId, aceite→AceiteCliente, conversao→ConversaoModelo, conversaoDesenho→ConversaoDesenho
- **User** Campos: name, nomeCompleto, email, emailVerified, image, ativo, mustChangePassword, chatStatus, tipo, setor, contratacao, vinculoAtivo→Vinculo, perfil→PerfilAcesso, superUsuario, cliente→Cliente, pj→PessoaJuridica, salarioBase, dataAdmissao, matriculaFolhaExterna, acessoAte, cpf, rg, pis, ctpsNumero, ctpsSerie, tituloEleitor, cnh, dataNascimento, sexo, estadoCivil, nacionalidade, enderecoCep, enderecoLogradouro, enderecoNumero, enderecoComplemento, enderecoBairro, enderecoCidade, enderecoUf, telefone, telefoneEmergencia, contatoEmergenciaNome, emailPessoal, contaBancariaPrincipal→ContaBancariaColaborador, cargo, departamento, cargoRef→Cargo, departamentoRef→Departamento, conselho, registroProfissional, registroUf, socio→Socio, dadosConfirmadosEm, recurso→Recurso, preference→UserPreference, responsavelTecnico→ResponsavelTecnico, contaObra→ContaObra
- **UserHabilidade** — Vínculo colaborador × habilidade, com nível 1–5 (F2). Campos: user→User, habilidade→Habilidade, nivel, observacao, declaradoEm, validadoEm, validadoPorId
- **UserPreference** — Preferências do usuário (store dedicado, key-value em JSON) (E8). Campos: user→User, dados
- **ValorAgregadoApuracao** — Valor Agregado APURADO numa Data de Status (F8). Campos: projeto→Projeto, dataStatus, baselineNumero, ontHoras, vpHoras, vaHoras, crHoras, ontCusto, vpCusto, vaCusto, crCusto
- **Verification** Campos: identifier, value, expiresAt
- **ViabilidadeCriterio** — Critério livre de viabilidade (modo configurável). Campos: viabilidade→ViabilidadeLicitacao, criterio, atendido, observacao, ordem
- **ViabilidadeLicitacao** — Viabilidade (go/no-go) de uma licitação. Campos: licitacao→Licitacao, modo, margemEsperadaPct, equipeDisponivel, concorrenciaPrevista, decisao, decididoPor→User, decididoEm, justificativa
- **VideoTreinamento** — Vídeo de treinamento da equipe (Treinamentos, spec `docs/superpowers/specs/2026-11-29-videos-treinamento-design.md`). Campos: youtubeId, titulo, descricao, setor, disciplinaCatalogo→DisciplinaCatalogo, duracaoSeg, capitulos, ordem, publicado, publicadoEm, arquivadoEm, versao, criadoPorId
- **Vinculo** — Vínculo de trabalho de uma pessoa com a empresa — a fonte de verdade de **como e onde** ela trabalha, com DATA. Campos: user→User, contratacao, setor, cargo, cargaSemanal, remuneracao, pj→PessoaJuridica, agenteIntegracao, dataInicio, dataFim, motivoFim, ativo, criadoEm, atualizadoEm, usuarioAtivo→User
- **VistaCoordenacao** — Coordenação BIM: vista salva (câmera + visibilidade de modelos + corte). Campos: projetoId, nome, camera, modelosVisiveis, corte, autorId
- **VisualizacaoTreinamento** — Quanto uma pessoa assistiu de um vídeo de treinamento (E2, engajamento — spec `docs/superpowers/specs/2026-11-30-treinamentos-engajamento-design.md`). Campos: user→User, video→VideoTreinamento, blocos, totalBlocos, blocosVistos, primeiraVezEm, ultimaVezEm, concluidoEm

### Enums

- **AlvoDeParaContabil**: categoria, categoria_contrapartida, conta_bancaria, cartao, cliente, fornecedor, padrao, imposto_recolher, imposto_compensar, centro, projeto
- **AvisoAlvoTipo**: todos, categoria, usuarios, setor, contratacao, perfil
- **BaseLegalLgpd**: LEGITIMO_INTERESSE
- **CanalDocumento**: interno, portal, link
- **CategoriaEapCatalogo**: tipo_atividade, sistema, localizacao, origem
- **CategoriaInsumo**: servicos, material, mao_de_obra, encargos_complementares, equipamento, especiais
- **CategoriaPranchaCatalogo**: folha, tipo, fase
- **CategoriaSigla**: disciplina, subdisciplina, fase, tipo, folha
- **ChatStatus**: disponivel, ocupado, reuniao
- **ConfiancaRecebimento**: confirmada_cliente, provavel, estimada, incerta
- **Contratacao**: clt, estagio, pj, autonomo_rpa, pro_labore
- **CustoGrandeza**: area, volume, comprimento, contagem, peso
- **CustoOrigemDado**: manual, ifc, dwg, pdf, ia
- **CustoRegimeEncargos**: desonerado, nao_desonerado
- **CustoStatusConvite**: convidado, respondido, sem_resposta
- **CustoStatusProposta**: recebida, vencedora, nao_escolhida
- **CustoStatusRfq**: rascunho, aberta, encerrada, cancelada
- **CustoTipoItem**: grupo, servico
- **EscopoBloqueio**: download, atualizacao, exclusao
- **EscopoLinkArquivos**: disciplinas, projeto_todo, selecao
- **EstadoAtaVersao**: rascunho, publicada, substituida
- **EstadoReuniaoAgendada**: agendada, cancelada
- **EstadoRevisao**: em_andamento, compartilhado, publicado, arquivado
- **EstagioNegociacao**: LEVANTAMENTO, ORCAMENTO, PROPOSTA_ENVIADA, NEGOCIACAO, CONTRATADO, PERDIDO, EM_ESPERA, CANCELADO
- **FormaCobranca**: por_data, por_entrega
- **FormatoProposta**: legado, externa, composta
- **ImpostoRetido**: iss, irrf, inss, pis, cofins, csll
- **LadoMensagemPortal**: cliente, equipe
- **LiquidezInvestimento**: diaria, d1, vencimento, outra
- **MotivoAusencia**: atestado, consulta, exame, compromisso, outro
- **MudancaReuniaoAgendada**: remarcada, cancelada
- **NaturezaCategoria**: resultado, fora_do_resultado, transferencia
- **NaturezaRateio**: projeto, reuniao, nao_alocado
- **OrigemBatida**: app, offline, ajuste_proprio, ajuste_admin, migracao
- **OrigemDocumento**: recebido_cliente, interno, contrato, comercial, base_arquitetonica, modelo_federado
- **OrigemModeloEap**: mspdi, projeto
- **OrigemProgressoEap**: informado, execucao
- **OrigemRespostaEntrega**: portal, equipe
- **OrigemUpload**: manual, ferramenta
- **PacoteUpload**: A, B, OUTROS, RECEBIDOS
- **PapelEap**: dir, ger, coo, eng, pro, mod, rev, apr, est, ext
- **ParteFolha**: bolsa, inss_retido, irrf_retido, fgts, beneficio, taxa_agente
- **PeriodicidadeRecorrencia**: mensal
- **PrioridadeEap**: bai, med, alt, crt
- **PrioridadePagamento**: p1, p2, p3, p4
- **PublicoCicloRh**: clt_estagio, pj, todos
- **RegraNecessidade**: meta_fixa, compromissos_ligados
- **RegraVencimentoRecorrencia**: dia_fixo, dia_util
- **ResponsavelCicloRh**: rh, ti, lider, coordenador, pessoa
- **RespostaAta**: concorda, observacoes
- **RespostaEntrega**: aprovado, aprovado_com_ressalvas, nao_aprovado
- **RestricaoEap**: iniciar_em, iniciar_nao_antes_de, iniciar_nao_depois_de, terminar_em, terminar_nao_antes_de, terminar_nao_depois_de
- **SecaoProposta**: descricao, escopo, valor_observacao, pagamento_observacao, nao_incluso, competencia_contratada, competencia_contratante, documentos, alteracoes
- **SequenciaNomenclatura**: faixa, card, sub
- **Setor**: diretoria, administrativo, juridico, engenharia, ti
- **SituacaoCenario**: rascunho, aplicado, arquivado
- **SituacaoDistribuicao**: distribuida, pulada
- **SituacaoPendenciaCliente**: aberta, aguardando_conferencia, conferida, reaberta, cancelada
- **SituacaoProjeto**: em_andamento, concluido, arquivado, cancelado
- **StatusAbordagem**: NAO_ABORDADO, ABORDADO, RESPONDEU, SEM_RESPOSTA, RECUSADO
- **StatusAjustePonto**: pendente_ciencia, ciente, contestado
- **StatusAprovacaoEntrega**: aguardando, respondido, cancelado
- **StatusCicloRh**: em_andamento, concluido, cancelado
- **StatusComercialCliente**: PROSPECT, CLIENTE, EX_CLIENTE, PARCEIRO
- **StatusContrato**: rascunho, aguardando_assinatura, assinado, vencido, rescindido
- **StatusCustoOrcamento**: rascunho, em_elaboracao, concluido, aprovado, cancelado
- **StatusDisciplina**: aguardando, em_andamento, em_revisao, entregue, aprovado
- **StatusEap**: nin, and, agu, blq, rev, apr, con, sus, can, arq
- **StatusFechamento**: aberto, fechado
- **StatusFolha**: aberta, fechada
- **StatusFolhaProjetista**: aberta, fechada, paga
- **StatusLancamento**: previsto, aguardando_aprovacao, confirmado, cancelado, previsao
- **StatusLicitacao**: em_andamento, ganha, perdida, em_execucao, concluida
- **StatusNF**: enviada, aprovada, rejeitada
- **StatusObjetivo**: aberto, concluido, cancelado
- **StatusOportunidade**: aberta, ganha, perdida
- **StatusPagamento**: pendente, pago, cancelado
- **StatusPedidoAssinatura**: aguardando, assinado, cancelado
- **StatusPedidoDados**: aberto, atendido, cancelado
- **StatusPlanejamento**: rascunho, analise, aprovado, executado, cancelado
- **StatusProposta**: rascunho, enviada, em_negociacao, aceita, recusada
- **StatusProspeccao**: IDENTIFICADO, CONTATO_INICIADO, EM_CONTATO, QUALIFICADO, OPORTUNIDADE_CRIADA, SEM_OPORTUNIDADE, EM_ESPERA, DESCARTADO
- **StatusRelacionamentoContato**: ATIVO, AFASTADO, SAIU_DA_EMPRESA
- **StatusSolicCadastro**: pendente, aprovada, recusada
- **StatusSolicitacao**: pendente, aprovado, rejeitado
- **StatusSolicitacaoExclusao**: pendente, aprovada, recusada
- **StatusTicket**: aberto, em_atendimento, resolvido
- **Temperatura**: FRIO, MORNO, QUENTE
- **TipoAlocacaoPonto**: projeto, sem_projeto, reuniao_interna, reuniao_externa
- **TipoAncoraCompromisso**: LEAD, NEGOCIACAO, CLIENTE
- **TipoArquivoAta**: anotacoes, transcricao
- **TipoAtividade**: LIGACAO, WHATSAPP, EMAIL, LINKEDIN, REUNIAO, NOTA, ANEXO, SISTEMA
- **TipoBatidaPonto**: entrada, inicio_descanso, fim_descanso, saida
- **TipoCanal**: geral, projeto, disciplina, dm, grupo, socios, anotacoes
- **TipoCartao**: empresa, pessoal
- **TipoCategoria**: receita, despesa
- **TipoCicloRh**: entrada, saida
- **TipoCondicao**: percentual, valor
- **TipoContaBancaria**: corrente, poupanca, caixa, investimento
- **TipoControleRevisao**: liberado_obra, enviado_cliente, bloqueio, restricao, em_revisao
- **TipoCusto**: fixo, variavel
- **TipoDocumento**: relatorio, proposta, contrato, recibo, holerite, outro
- **TipoDocumentoFinanceiro**: nf_entrada, nf_servico, contrato, proposta, medicao
- **TipoEap**: prj, fas, pct, disc, loc, sis, res, atv, mrc
- **TipoEventoAssinatura**: visualizado, autenticado, assinado
- **TipoEventoLicitacao**: abertura, sessao, resultado, assinatura, vigencia_inicio, vigencia_fim, pedido_esclarecimento, impugnacao, recurso, contrarrazao
- **TipoFolha**: mensal, decimo_terceiro
- **TipoInvestimento**: cdb, lci, lca, tesouro, fundo, poupanca, debenture, outro
- **TipoItemAta**: decisao, tarefa_equipe, pendencia_cliente
- **TipoItemComposicao**: insumo, composicao
- **TipoLancamento**: receita, despesa
- **TipoMovimentoCaixinha**: alocacao, liberacao, transferencia, ajuste
- **TipoPedidoDados**: completar, reconfirmar
- **TipoPessoa**: PF, PJ
- **TipoPix**: cpf, cnpj, email, telefone, aleatoria
- **TipoProjeto**: particular, licitacao, aprovacao, laudo
- **TipoProximaAcao**: LIGACAO, WHATSAPP, EMAIL, LINKEDIN, REUNIAO, FOLLOW_UP, COBRAR_DOCUMENTACAO, COBRAR_ARQUITETURA, ENVIAR_PROPOSTA, REVISAR_PROPOSTA, RETORNO_AO_CLIENTE, OUTRO
- **TipoRecibo**: individual, mensal
- **TipoRetiradaSocio**: pro_labore, distribuicao, adiantamento
- **TipoRubrica**: provento, desconto
- **TipoSancao**: advertencia, multa, suspensao, impedimento, inidoneidade
- **TipoTermo**: colaborador, cliente, obra
- **TipoUsuario**: interno, externo
- **TipoVinculoEap**: fs, ss, ff, sf
- **TratamentoAusencia**: abonar, banco_horas
- **VisibilidadeRegistro**: lider_rh, compartilhado
