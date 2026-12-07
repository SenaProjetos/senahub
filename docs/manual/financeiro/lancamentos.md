---
titulo: Lançamentos (receitas e despesas)
descricao: Cadastro de receitas e despesas, com previsto/confirmado, recorrência, campos obrigatórios e exclusão reversível.
resumo: Registre receitas e despesas (previstas ou já confirmadas), com categoria, conta, forma, projeto, fornecedor/cliente; confirme o realizado, use recorrência mensal e exclua com segurança (soft delete).
tags: [lançamentos, boleto, nota fiscal, comprovante, leitura de documento, receita, despesa, previsto, confirmado, recorrência, categoria, conta, forma de pagamento, soft delete]
palavras-chave: [lançamento, auto-preencher, OCR, linha digitável, PIX, XML, sem comprovante, precisa de atenção, receita, despesa, previsto, confirmado, realizado, recorrência, vencimento, competência, categoria, fornecedor, cliente, estornar, estorno, reabrir, desfazer pagamento, histórico]
sinonimos: [movimentações, entradas e saídas, transações]
---

# Lançamentos (receitas e despesas)

## Objetivo

Registrar todas as **receitas** e **despesas** do escritório — a base de todo o módulo
financeiro (DRE, caixa, aging, relatórios).

## Como acessar

- Menu → **Financeiro** → cartão **Lançamentos** (`/financeiro/lancamentos`). Exige
  `financeiro:ver` para ver; **criar/editar/confirmar exige `financeiro:gerir`**.

## A tela

- **Período** no topo: ‹ › anda um mês (ou trimestre, ou ano). Escolha **Mês, Trimestre, Ano, Tudo** ou
  **Personalizado**; **Hoje** volta ao mês atual. A tela abre no mês atual.
- **Contas:** cada botão mostra o saldo **já realizado hoje** daquela conta. Clique para tirar ou pôr a conta no
  saldo; **Todas as contas** volta tudo. Lançamento sem conta tem o botão **Sem conta**.
- **Saldo do período:** saldo no início + entradas − saídas = **saldo previsto no fim**, nas contas marcadas.
  Embaixo, o **resultado** do período, sem transferências.
- **Precisa de atenção:** cartões com o que está pendente em qualquer data — contas a pagar vencidas,
  recebimentos atrasados, o que vence hoje, despesas aguardando aprovação, pagos **sem conta** e pagos **sem
  comprovante** (despesa paga nos últimos 30 dias sem arquivo anexado). Clique num cartão para ver só aqueles; o
  × da etiqueta volta à lista normal. Os cartões somem quando está tudo em dia.
- **Abas:** Tudo, Vencidos, Vence hoje, A vencer, Pagos e recebidos, Conciliados, Aguardando aprovação e
  Cancelados, cada uma com a contagem. A aba **Vencidos** mostra também o que venceu em meses anteriores; na aba
  Tudo, um aviso conta quantos vencidos ficaram antes do período.
- **Filtros** (categoria, centro, forma, tag, projeto, valor) e **Agrupar por** ficam no botão **Filtros**; cada
  filtro ligado vira uma etiqueta com ×.
- **Lista por dia:** o pago aparece no dia do pagamento e o em aberto no dia do vencimento. Cada dia mostra o
  total e o **saldo no fim do dia** (só na aba Tudo e sem filtro). A situação vem escrita (Vencido, Vence hoje,
  Pago…), o clipe mostra quantos arquivos o lançamento tem e o botão **Pagar/Receber** dá baixa direto.
- **Exportar** (planilha, CSV ou imprimir/PDF) exporta o que está na lista.
- Lançamento **pago sem conta** não entra em saldo de conta nenhuma: escolha a conta em **Corrigir pagamento**.

## Criar um lançamento

O formulário é largo: à esquerda, o painel do **documento**; à direita, os campos.

Campos:

- **Tipo:** receita ou despesa.
- **Descrição**, **valor** (> 0), **vencimento** e **data** (ou **Pago em**, se já foi pago).
- **Data de competência** (opcional).
- **Categoria** (obrigatória), **centro de custo**, **conta**, **forma de pagamento**.
- **Projeto**, **fornecedor** (despesa) ou **cliente** (receita), **observação**.
- **Nº do documento** (boleto, NF, recibo) e **chave de acesso da nota** — a da **NFS-e** (nota de
  serviço, padrão nacional) tem 50 caracteres e a da **NF-e** (nota de produto) tem 44. Conta a receber só aceita a chave da
  NFS-e, porque a empresa emite nota de serviço; conta a pagar aceita as duas. O sistema confere o formato (na NF-e, também
  o dígito verificador) e avisa se a chave foi digitada errada. Chave de emitente com CNPJ alfanumérico (letras) é aceita.
- **Já pago/recebido:** marque para já lançar como **realizado** (senão entra como **previsto**).
- **Repetir:** nº de ocorrências (1 = sem recorrência; até 60), que gera lançamentos mensais repetidos.
- **Salvar e criar outro** grava e deixa o formulário limpo para o próximo. **Ctrl+Enter** salva.

> **Campos obrigatórios são configuráveis.** O administrador pode exigir centro de custo,
> forma, projeto, contato (fornecedor/cliente) e/ou observação — veja Configurações do
> financeiro. Se faltar um campo exigido, o sistema avisa qual é.

## Preencher pelo documento

Arraste para o painel do formulário (ou escolha) o **boleto**, a **nota** (XML ou PDF) ou o **comprovante** (PDF
ou imagem). Também dá para **colar** a linha digitável, a chave da nota ou o PIX copia e cola.

- A leitura acontece **no seu navegador**: o arquivo não sai do computador até você salvar, e aí fica **anexado**
  ao lançamento.
- O sistema preenche **só os campos vazios** — valor, vencimento, pagamento, nº do documento, chave, fornecedor,
  forma, retenções da nota. O que você já digitou nunca é trocado.
- Cada campo preenchido ganha um selo: **conferido** (lido de código com dígito verificador ou do XML) ou
  **confira** (lido do texto do PDF ou da imagem, que pode ter erro). **Confira sempre antes de salvar.**
- Imagem e PDF escaneado passam por **reconhecimento de texto (OCR)**, que leva alguns segundos.
- Se o CNPJ é da **empresa**, o sistema sabe se é receita ou despesa e procura o outro lado no cadastro.
  **Fornecedor fora do cadastro:** o painel oferece **Cadastrar e usar este fornecedor**. Cliente novo se
  cadastra em Clientes.
- **Parece que já foi lançado:** se outro lançamento tem a mesma chave, o mesmo número com o mesmo fornecedor,
  ou o mesmo valor e fornecedor vencendo perto, o painel avisa. **Anexar o arquivo nele e fechar** junta o arquivo
  ao que já existe; **Não é o mesmo** libera criar outro.

### Vários documentos de uma vez

No ⋯ do topo, **Lançar vários documentos** recebe até 20 arquivos. Cada um vira uma linha lida e preenchida, que
você ajusta na própria linha e marca como **Conferido**. Comprovante (já pago) entra na conta escolhida em
**Conta dos já pagos**. **Lançar** cria só os conferidos, cada um com o seu
arquivo anexado; os que derem erro ficam na lista com o motivo.

## Estados do lançamento

| Estado | Significado |
| --- | --- |
| **Previsto** (em aberto) | Lançado, ainda não realizado (entra no aging e na projeção) |
| **Aguardando aprovação** | Despesa acima da alçada: não se paga nem se concilia até ser aprovada |
| **Pago / Recebido** | Realizado (entra no caixa, no resultado e na DRE). No filtro do livro caixa aparece como "Pagos e recebidos" e, no painel por conta, como "Realizado" |
| **Cancelado** | Fora do caixa e das contas; pode ser reaberto |

Cada mudança de estado fica no **histórico** do lançamento (em **Detalhes**), com quem fez e quando.

- **Confirmar** (dar baixa) num lançamento previsto pede: conta, forma, **data** e o **valor do título quitado**
  (deixe o total para quitar tudo; menos que o total é **pagamento parcial** e o resto fica em aberto).
- **Juros, multa e desconto** (seção dobrável da baixa) ficam **separados do título**: cada um vira um lançamento
  próprio, na mesma conta e data, ligado ao principal. Na **despesa**, juros e multa vão para *Juros e multas pagos*
  (despesa) e o desconto para *Descontos obtidos* (receita); no **recebimento**, juros e multa vão para *Juros e multas
  recebidos* (receita) e o desconto para *Descontos concedidos* (despesa). A tela mostra antes de confirmar quanto
  sai (ou entra) na conta. **Quitar com desconto** só vale quitando o título inteiro.
- Os juros/multa/desconto de uma baixa **andam junto com o principal**: estornar, excluir ou corrigir o pagamento
  do principal leva eles; sozinhos não se mexem.

## Editar e excluir

- **Editar:** descrição, valor, datas, categoria, centro, projeto, contato, observação.
- **Excluir:** é **reversível** — o lançamento é marcado como excluído (soft delete) e
  some das listas, mas permanece registrado internamente.

## Estornar e reabrir

- **Estornar** (lançamento pago ou recebido): ele volta a ficar **em aberto**, sem data nem valor
  pagos. Use quando a baixa foi feita por engano.
  - **Baixa parcial:** o saldo restante que ainda estava em aberto sai junto e o lançamento volta ao
    valor cheio. Se o saldo restante já foi pago, estorne ele primeiro.
  - **Receita distribuída entre as caixinhas:** a distribuição é desfeita junto. Se uma caixinha já
    liberou ou transferiu o que recebeu, reserve de volta antes.
  - **Conciliado com o extrato** não se estorna: desconcilie a transação antes.
  - **Pagamento de produção** (projetista) se estorna pela tela de [Produção](producao.md).
- **Reabrir** (lançamento cancelado): volta a ficar em aberto. Despesa **rejeitada** na aprovação
  volta para a **fila de aprovação**.
- Lançamento **pago não se cancela**: estorne antes. Conciliado também não se exclui.

## Menu de ações e seleção em lote

Clique com o **botão direito** num lançamento (ou use o botão **⋯**) para **abrir os detalhes**,
**editar**, **confirmar** (quando está previsto), **estornar** (quando está pago), **reabrir** (quando
está cancelado), **copiar a descrição**, **duplicar** (abre o formulário de um lançamento novo com os mesmos dados — data de hoje,
sem vencimento nem nº do documento), **ratear entre centros e projetos**, **cancelar** ou **excluir**. O que o estado do
lançamento não permite aparece esmaecido, com o motivo.

**Rateio:** divide um lançamento entre centros de custo e/ou projetos por percentual (a soma tem que fechar 100%).
Muda só o **Relatório por dimensão** (centro e projeto); o centro e o projeto do cadastro continuam valendo no livro
caixa, nas contas a pagar e no resto do sistema.

**Comprovante na baixa:** se **Configurações → Comprovante na baixa** estiver ligado, não dá para confirmar um
lançamento lançado à mão (uma baixa, em lote ou em Pagamentos em lote) sem anexar pelo menos um comprovante.
Folha, projetistas, ART, recorrências e compras no cartão não entram nessa regra.

Marque vários lançamentos e a barra da parte de baixo da tela oferece **baixar**, **cancelar** e
**excluir** todos de uma vez, com a contagem na confirmação. A seleção continua valendo ao mudar
de filtro ou de página, e o botão **Selecionados (N)** mostra só os marcados, de qualquer filtro (nessa
visão o saldo do dia fica oculto). O resultado mostra quantos deram certo e quais falharam.

## Aprovação de despesas

Despesas acima de determinada faixa de valor exigem **aprovação por alçada** antes de
seguir. Veja [Aprovações](aprovacoes.md).

## Permissões

| Ação | Permissão |
| --- | --- |
| Ver lançamentos | `financeiro:ver` |
| Criar / editar / confirmar / estornar / reabrir / excluir | `financeiro:gerir` |

## Erros possíveis e soluções

| Mensagem / situação | Causa | Solução |
| --- | --- | --- |
| "Valor deve ser maior que zero." | Valor ≤ 0 | Informar valor positivo |
| "Selecione a categoria." | Categoria vazia | Escolher categoria |
| Avisa que falta um campo (ex.: "Centro de custo") | Campo obrigatório pela configuração | Preencher o campo exigido |
| Despesa fica "aguardando aprovação" | Valor acima da alçada | Aguardar aprovador |
| "Já foi pago ou recebido: estorne antes." | Cancelar um lançamento pago | Estornar e depois cancelar |
| "Conciliado com o extrato: desconcilie a transação antes." | Estornar, cancelar ou excluir um conciliado | Desconciliar em Conciliação |
| "Lançamento cancelado: reabra antes." | Baixar, conciliar ou editar um cancelado | Reabrir |
| "O saldo restante desta baixa parcial já foi pago: estorne ele antes." | Estornar a primeira parte de uma baixa parcial | Estornar o saldo restante primeiro |
| "As caixinhas já liberaram ou transferiram parte do que esta receita reservou…" | Estornar receita distribuída | Reservar de volta nas caixinhas |

## Funcionalidades relacionadas

- [Contas e Aging](contas-e-aging.md) · [Conciliação](conciliacao-ofx.md) · [Aprovações](aprovacoes.md) · [Relatórios](relatorios.md)

## FAQ

**Qual a diferença entre previsto e confirmado?** Previsto é o que deve acontecer (agenda
de caixa); confirmado é o que de fato ocorreu (entra no resultado).

**Excluí um lançamento por engano.** A exclusão é lógica (soft delete); peça ao
administrador para recuperar.
