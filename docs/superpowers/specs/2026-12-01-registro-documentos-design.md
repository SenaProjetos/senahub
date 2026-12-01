# Registro de documentos (Fase 4a do roteiro CDE) — design

Roteiro: `docs/superpowers/plans/2026-12-01-cde-contratos-bim-roteiro.md`, Fase 4a.

## Intenção

Num contrato com CDE, o fiscal do órgão cobra a situação de cada documento do projeto: revisão vigente, em que ponto do
ciclo está, quando foi para análise, quando foi publicado, o que o cliente recebeu, o que foi liberado para obra e o que ele
aprovou. Hoje isso só se vê documento a documento na aba Arquivos. O Registro de documentos é UMA planilha do projeto
inteiro, baixada pela equipe e enviada ao fiscal quando ele pede.

## Não é a Lista Mestre

A Lista Mestre (`modules/projetos/lista-mestre/`) é um ENTREGÁVEL por disciplina (só Pranchas validadas, vira documento do
projeto com revisão própria). O Registro é um RELATÓRIO de controle: projeto inteiro, com ciclo e datas, nunca gravado como
documento. Nome diferente de propósito (o roteiro chamava de "lista mestra" — corrigido).

## Decisões

- **Só a equipe** (dono, 2026-12-01). Nada no portal nesta fase; versão filtrada para o fiscal fica para quando ele pedir.
- **Formato:** só `.xlsx` (o fiscal filtra e ordena). Sem PDF.
- **Quem baixa:** usuário interno com `projetos:ver` (aba do projeto) ou `arquivos:ver` (diretório geral), com o mesmo
  piso de sócio de `requirePermission`, que enxerga o projeto (`projetoVisivel`). Mesma muralha por disciplina
  da aba Arquivos: a leitura passa por `listarDocumentosAgrupados` com `veTodas = podeVerTodasDisciplinas(user)` — quem só
  vê as próprias disciplinas recebe só as linhas delas.
- **Linhas:** todo documento que a aba Arquivos lista no projeto, MENOS Recebidos (é o que o cliente mandou, não entrega da
  Sena). Ordem: disciplina → sub → número → documento. Teto 5000 documentos; acima disso a planilha avisa no cabeçalho.
- **Colunas:** Disciplina · Sub · Pasta · Nº · Documento · Título · Fase · Tipo · Folha · Revisão · Versão · Estado ·
  Descrição da revisão · Formatos · Enviado para análise · Publicado · Com o cliente · Enviado ao cliente · Liberado para
  obra · Liberado em · Pedido de revisão do cliente · Bloqueio / restrição · Aprovação do cliente · Revisões · Atualizado.
- **Estado:** rótulo do ciclo (`ROTULO_ESTADO`); fora do ciclo = "Fora do ciclo" + status documental, se houver.
- **Datas** (dia de São Paulo, célula de data do Excel):
  - Enviado para análise / Publicado: o ÚLTIMO evento `estado` da revisão vigente com `para` = `compartilhado` /
    `publicado`; sem evento e o estado atual é esse, `DocumentoRevisao.estadoEm` (revisões migradas sem evento).
  - Enviado ao cliente / Liberado em: `aplicadoEm` do controle ATIVO `enviado_cliente` / `liberado_obra` do documento (a
    revisão marcada pode não ser a vigente — a coluna ao lado diz qual).
- **Pedido de revisão do cliente:** controle ativo `em_revisao` em qualquer revisão do documento → "Sim (Rnn) desde dd/mm/aaaa".
- **Bloqueio / restrição:** controles ativos `bloqueio`/`restricao` da revisão vigente, com o motivo (planilha interna).
- **Aprovação do cliente:** o pacote de aprovação de entrega mais recente, não cancelado, com item deste documento →
  resposta ativa (`ROTULO_RESPOSTA`) ou "Aguardando resposta", com a revisão do item e a data (resposta ou envio).
- **Onde fica:** item "Registro de documentos" no ⋯ da barra de Arquivos, link de download direto.
- **Nada é gravado.** Leitura pura; sem AuditLog (não é mutação).

## Camadas

- `modules/projetos/registro-documentos/montar.ts` — puro, testado: recebe as linhas da listagem + eventos, controles,
  revisões e aprovações já lidos e devolve `LinhaRegistro[]`.
- `service.ts` — `server-only`: lê (listagem + 4 consultas planas) e chama `montar`.
- `planilha.ts` — preenche o workbook (exceljs só como tipo, igual à Lista Mestre).
- `app/api/projetos/[id]/registro-documentos/route.ts` — sessão, gate, `xlsx`.

## Fora

Portal, PDF, filtros na geração (o Excel já filtra), códigos ISO (Fase 1 acrescenta as colunas), GRD (Fase 3).
