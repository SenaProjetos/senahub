# Anotações na atividade da EAP + registro no diário da coordenação

Data: 2026-12-03 · Origem: áudio + print da equipe de planejamento (aba "Anotações" do "Informações da tarefa" do MS Project)

## Intenção

A equipe quer escrever texto livre dentro de cada atividade da EAP. Exemplos que ela citou:
- a lista de pendências daquela atividade naquela fase;
- o porquê de uma data, por exemplo: "a previsão real que está aqui é estimativa, informada pelo cliente".

Hoje a linha só guarda texto em `motivoBloqueio`, que vale apenas para a linha bloqueada. O dono quer que esses
registros também alimentem o diário da coordenação.

## Abordagens consideradas

- **A. Texto único e vivo** (como o MS Project): uma caixa que a pessoa reescreve. Serve bem para pendências e avisos.
  Não é um registro datado, então sozinha não serve para o diário.
- **B. Notas datadas por atividade**, cada uma uma entrada do diário. A ligação com o diário vem pronta. Uma lista de
  pendências, porém, vira várias notas soltas que não se editam juntas.
- **Escolhida pelo dono: A + B.** A anotação viva fica na linha. Um botão "Registrar no diário" grava uma entrada datada
  no diário da coordenação, ligada à atividade. O diário recebe só o que a pessoa escolheu registrar.

## Metas / não-metas / anti-metas

- Meta: anotar qualquer linha (atividade, agrupamento, marco), também com o cronograma aprovado, sem abrir revisão.
- Meta: ver de relance, na grade, que a linha tem anotação.
- Meta: levar uma anotação ao diário da coordenação com um clique, sem redigitar.
- Não-meta: texto formatado (negrito, alinhamento). Texto simples com quebra de linha basta.
- Não-meta: diário da disciplina. A regra de escrita dele é do responsável da disciplina, e o coordenador seria barrado.
- Anti-meta: a anotação mexer no plano. Ela não pode reagendar, marcar revisão, entrar na linha de base nem no Ctrl+Z.
- Anti-meta: duas pessoas editando ao mesmo tempo e uma apagar o texto da outra sem aviso.

## Desenho

1. **Dado.** `EapTarefa.anotacao String? @db.Text`, no singular para não confundir com o canal `anotacoes` do chat. Até
   5.000 caracteres. Texto vazio grava `null`.
2. **Escrita.** Ação própria, `salvarAnotacaoEap`, via `defineAction` com `capturarAntes` (AuditLog com antes/depois).
   - Permissão: `planejamento:gerir`, que é a permissão que abre o painel da linha; projeto no escopo da pessoa.
     *Correção na fase do plano:* a versão aprovada dizia `cronograma:gerir` ou `cronograma:executado`. Só que a EAP se
     edita com `planejamento:gerir`, e quem tem apenas `cronograma:executado` não abre o painel. Essa pessoa vê a anotação
     pelo ícone, só para leitura.
   - Trava pelo CONTEÚDO lido (`anotacaoLida`), não pelo `updatedAt`, porque o reagendamento regrava a linha (mesmo motivo
     das pausas). Se outra pessoa gravou antes, a ação recusa com a frase: "Outra pessoa mudou esta anotação. Recarregue
     para ver a versão atual."
   - Acompanhamento, não plano: nunca chama `exigirPlanoEditavel`, nunca chama `aposMudarEap`/reagenda e nunca marca
     `revisaoAlterada`.
   - A anotação NÃO entra em `CAMPOS_DO_PLANO`, logo não entra no Ctrl+Z. A linha recriada pelo desfazer leva a foto
     inteira e traz a anotação junto (conferir no teste).
3. **Leitura.** `EapTarefaDTO.anotacoes` para quem já vê a EAP. O portal do cliente não muda: os DTOs dele são
   allow-list, e a anotação nunca sai para o cliente.
4. **Tela da EAP.**
   - Seção "Anotações" no painel da linha (o que abre com dois cliques), com textarea e botão "Salvar anotação" próprio.
     Ela grava à parte do "Salvar" da linha, porque vale também quando o resto está travado no aprovado.
   - Fechar o painel com texto não salvo pede confirmação.
   - Ícone de nota na célula Nome, junto do cadeado e do alfinete. O `title` mostra o começo do texto e o clique abre o
     painel na seção.
   - Sem `planejamento:gerir` (aba EAP do projeto, quem só informa o executado): só o ícone com o texto no `title`.
5. **Registrar no diário.**
   - Botão na seção. Abre um diálogo com o texto já preenchido com a anotação atual (editável) e a data de hoje (dia de
     São Paulo, alterável, como no diário).
   - Grava `DiarioEntrada` com `disciplinaId = null` (diário da coordenação), `eapTarefaId` (FK `SetNull`) e
     `eapTarefaRotulo` (foto de "ATV-01842 · Modelagem superestrutura" no momento). Se a linha for apagada, o diário
     continua dizendo de qual atividade era.
   - Mesma regra de `criarEntradaCoordenacao` (`projetos:diario` + coordenador do projeto ou quem atua em disciplina
     alheia). Reaproveitar a ação com `eapTarefaId` opcional, que deve pertencer ao projeto.
   - Sem `projetos:diario`: o botão não aparece. Com a permissão, mas sem ser coordenador: o botão aparece desabilitado,
     com a mesma frase do servidor.
   - Registrar não muda a anotação: as duas seguem independentes.
6. **Diário.**
   - A entrada ligada mostra "Atividade: <rótulo>", com link para o Planejamento do projeto (`/planejamento/<projetoId>`).
     Hoje não existe link direto para uma linha, e ele fica fora deste escopo. Se a linha foi apagada, mostra só o rótulo.
   - O painel da linha mostra "No diário" com as últimas entradas ligadas (data, autor e começo do texto).
7. **Fora do escopo.** Duplicar projeto e salvar modelo de EAP não copiam anotações. Também ficam de fora: notificação,
   histórico de versões da anotação (o AuditLog basta) e a anotação no Gantt/barra.
8. **Exportação.** Coluna "Anotações" no Excel da EAP (`eap-export`).

## Fica com quem implementar

Nome exato da ação e do ícone, posição da seção no painel, quantas entradas mostrar em "No diário", testes puros da regra
de permissão/trava e um smoke (`smoke:anotacoes-eap`: trava pelo conteúdo, aprovado livre, sem revisão, desfazer,
registro no diário com rótulo e `SetNull`). Atualizar `docs/manual/` (planejamento e diário).
