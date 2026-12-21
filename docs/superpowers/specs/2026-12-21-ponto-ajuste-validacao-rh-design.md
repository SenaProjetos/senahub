# Ajuste do próprio ponto passa pela validação do RH

Data: 2026-12-21 · Status: aguardando aprovação do dono

## Por quê

Hoje o colaborador que edita o próprio dia no espelho (`ajustarPontoProprio` → `editarDia` com `proprio: true`)
muda as batidas na hora: o dia, o saldo, o banco de horas e o rateio por projeto passam a usar os horários
digitados, e ninguém confere. Isso abre espaço para "fraude" de horário. O RH consegue conferir o horário real
pelas câmeras, então o ajuste deve virar um **pedido** que o RH valida antes de valer.

## Decisões do dono (2026-12-21)

1. **Opção A:** o ajuste próprio é um pedido. Enquanto aguarda, as batidas originais continuam valendo (dia,
   saldo, banco de horas, sessões/rateio). Aprovar aplica; recusar não muda nada.
2. **Aviso diário** a quem tem `rh:gerir` enquanto houver pedido aguardando.
3. **Mais de 7 dias sem decisão → aprovado automaticamente.**
4. Aprovou o detalhamento abaixo ("está certo, pode seguir"), incluindo:
   - tela "Ajustes a validar" no Ponto; recusar exige motivo e avisa o colaborador;
   - o colaborador vê "Aguardando RH" no dia do espelho e é avisado da decisão;
   - aviso às 08:00, seg–sex, um por pessoa, só se houver pedido;
   - 7 dias corridos desde o pedido; histórico mostra "aprovado automaticamente";
   - ninguém aprova o próprio pedido;
   - novo pedido no mesmo dia substitui o que ainda aguarda;
   - pedido de um dia que mudou depois (ex.: o RH corrigiu) fica **desatualizado** e não é aplicado, nem na mão
     nem pelos 7 dias;
   - ajustes antigos ficam como estão;
   - não se pede ajuste de dia de mês já fechado no banco de horas; pedido feito antes do fechamento pode ser
     aprovado depois, e aí o banco do mês e dos seguintes é recalculado.

## Objetivos

- Nenhuma hora digitada pelo próprio colaborador entra no ponto sem decisão do RH (ou do prazo de 7 dias).
- O RH tem uma fila única, com antes/depois e motivo, e é lembrado dela.
- O colaborador sabe o estado do pedido.

## Fora do escopo

- Ajuste feito pelo RH/gestor no ponto de outra pessoa (`ajustarPontoEquipe`): continua aplicando na hora, com o
  fluxo de ciência/contestação do colaborador. Não muda.
- Batida normal (app/offline): não muda.
- Anexo de prova no pedido, conferência das câmeras dentro do sistema.
- Converter ajustes próprios antigos.

## Anti-objetivos

- Pedido aguardando que mexe em saldo, banco de horas, sessão ou rateio.
- Aprovação (manual ou automática) que apaga uma correção feita depois do pedido.
- Dois aprovadores simultâneos aplicando o mesmo pedido duas vezes.

## Abordagens consideradas

1. **Modelo novo `PedidoAjustePonto` (escolhida).** O pedido guarda os itens digitados e a foto do dia no
   momento do pedido; aprovar chama o mesmo `editarDia` de hoje, que grava as batidas e o `AjustePonto` como
   sempre. `AjustePonto` continua significando "edição aplicada" — o histórico do espelho, a ciência e o
   snapshot seguem iguais. Custo: uma tabela e uma migração.
2. **Estender `AjustePonto` com um status do RH.** Menos tabelas, mas `AjustePonto` passaria a ter linhas que
   não foram aplicadas; todo leitor (histórico do espelho, `ajustePorDia`, ciência) precisaria filtrar, e é
   fácil um leitor novo esquecer. Descartada.
3. **Aplicar e reverter na recusa** (opção B da conversa) — descartada pelo dono.

## Desenho

### Dados (migração nova)

`PedidoAjustePonto`:
- `userId` (dono do ponto), `dia` (`@db.Date`), `justificativa`;
- `itens` (JSON, exatamente o `itens` do `ajustePontoProprioSchema`, para reaplicar por `editarDia`);
- `snapshotAntes` (JSON: batidas do dia no momento do pedido, `tipo`, `horario`, `projetoId`, `tipoAlocacao`)
  e `resumoDepois` (JSON, mesmo formato do `snapshotDepois` do `AjustePonto`, para a tela);
- `status`: `aguardando | aprovado | aprovado_automatico | recusado | substituido | desatualizado`;
- `decididoPorId?`, `decididoEm?`, `motivoRecusa?`, `ajusteId?` (o `AjustePonto` gerado ao aprovar);
- `createdAt`.
- Índice parcial único: um `aguardando` por `userId + dia` (fora do `schema.prisma`, como os outros índices
  parciais do projeto). Índices em `status` e `(userId, dia)`.

Nova origem de batida não é necessária: a batida aplicada continua `ajuste_proprio`, com
`criadoPorId` = o colaborador (quem digitou). Quem aprovou fica no pedido.

### Pedir (colaborador)

`ajustarPontoProprio` deixa de chamar `editarDia`. Passa a chamar `pedirAjusteProprio` (service):
- mesmas validações de hoje antes de gravar (dia futuro, mês fechado, sequência, 20 h, R2 de projeto) — a
  validação é extraída de `editarDia` para uma função comum, para pedido e aplicação recusarem pelas mesmas
  frases;
- transação: marca como `substituido` o pedido `aguardando` do mesmo dia (se houver), lê as batidas do dia
  (foto) e cria o pedido. Corrida de dois pedidos → P2002 no índice parcial → "Já existe um pedido aguardando
  para este dia; tente de novo." (raro; a substituição é condicionada).
- avisa o RH? **Não** na hora — o aviso é o diário (decisão do dono). O retorno da action é
  `{ pedidoId }` e o toast diz "Pedido enviado ao RH."

### Decidir (RH)

Ações `aprovarAjustePonto` / `recusarAjustePonto` com `gereRh: true`.
- **Quem decide** reaproveita `bloqueioDeDecisao` (`modules/rh/quem-decide.ts`): ninguém decide o próprio;
  pedido de quem é do RH só um administrador (superusuário) decide; superusuário decide qualquer um, inclusive
  o próprio. É a regra já em vigor para ausência e férias (dono, 2026-11-16) — ver "Chamadas minhas".
- **Aprovar** (uma transação): lê o pedido `FOR UPDATE`; recusa se não está `aguardando`; compara as batidas
  atuais do dia com `snapshotAntes` — diferentes → grava `desatualizado` e devolve "O dia mudou depois do
  pedido; o colaborador precisa pedir de novo."; iguais → aplica pelo núcleo de `editarDia` (mesma transação,
  `proprio: true`, editor = colaborador, **sem** a trava de mês fechado), grava `aprovado`, `decididoPorId`,
  `ajusteId`. A conferência de projeto (R2) vale no momento do pedido e não se repete na aprovação: quem saiu
  do projeto nesse meio-tempo não trava a aprovação. Depois do commit: se o mês do dia já tem `BancoHorasMensal`, `recalcularBancoDaPessoa(userId, dia)`.
- **Recusar**: `updateMany` condicionado a `aguardando`, motivo obrigatório (mín. 5), grava `recusado`.
- Ambos notificam o colaborador (categoria `ajuste_ponto`, link `/ponto/espelho?a=&m=`).

Para aplicar dentro da transação do pedido, `editarDia` é dividido em validação + `aplicarEdicaoDiaNoTx(tx, …)`;
`ajustarPontoEquipe` continua usando o caminho completo.

### Aprovação automática e aviso (jobs)

Um handler novo em `lib/jobs-handlers.ts`, registrado em `lib/jobs.ts`:
- `aprovar-ajustes-ponto-vencidos`, diário 03:15: pedidos `aguardando` com `createdAt` há mais de 7 dias
  corridos → mesmo serviço de aprovar, com `status = aprovado_automatico`, `decididoPorId = null`. Dia que
  mudou → `desatualizado` (nunca aplica). Cada pedido na sua transação; falha de um não para os outros. Avisa o
  colaborador.
- `aviso-ajustes-ponto`, seg–sex 08:00: conta os `aguardando` e manda **um** aviso a cada destinatário que pode
  decidir pelo menos um deles (audiência `rh_gestao` para pedidos de não-RH; `administradores` para pedidos de
  quem é do RH; sem o próprio dono do pedido). Texto: "N ajuste(s) de ponto aguardando validação", link
  `/ponto/ajustes`, `tag` por dia (`ajustes-ponto-AAAA-MM-DD`) para não repetir se o job rodar duas vezes.
  Sem pedido → nada.

Categoria de notificação nova `ajuste_ponto` (lista de Preferências + CLAUDE.md).

### Telas

- **`/ponto/ajustes` — "Ajustes a validar"** (aba no `PontoSubnav`, item visível só com `rh:gerir`; página
  com `requireGestorRh`). Lista os `aguardando` (mais antigos primeiro): pessoa, dia, antes → depois (mesmo
  resumo `resumoSnapshot` do espelho, mais a lista de batidas), motivo, há quantos dias, aviso "aprova
  sozinho em X dias", e "Desatualizado" calculado ao vivo quando o dia já não bate com a foto. Ações por
  linha pelo descritor puro (ADR-0002, `modules/ponto/acoes-pedido-ajuste.ts`): Aprovar, Recusar (diálogo com
  motivo), Ver espelho do dia. Item proibido pelo `bloqueioDeDecisao` aparece desabilitado com a frase. Seleção
  em lote para aprovar (`useLote`). Filtro "Decididos" mostra os últimos 30 dias.
- **Espelho do colaborador**: no dia com pedido aguardando, selo "Aguardando RH" e o bloco do pedido (como o
  bloco "Ajuste próprio" de hoje, com antes → depois e motivo). Recusado mostra o motivo; desatualizado/
  substituído aparecem no histórico do dia. O diálogo "Editar dia" continua o mesmo; o toast passa a
  "Pedido enviado ao RH." e o título/rodapé do diálogo explica que o ajuste só vale após a validação.
- **Espelho visto pelo RH** (outra pessoa): mesmo selo, com atalho para a tela de ajustes.

### Fechamento do mês

- Pedir ajuste de dia de mês fechado: recusado como hoje ("Mês já fechado no banco de horas — não pode ser
  editado.").
- Aprovar (manual ou automático) depois do fechamento: aplica e recalcula o banco daquele mês em diante
  (`recalcularBancoDaPessoa`). O rateio (`FechamentoRateio`) não é reaberto: a mudança aparece como divergência
  depois do fechamento, como já acontece hoje.

## Chamadas minhas (para o dono conferir)

1. **Pedido de quem é do RH:** a conversa disse "outra pessoa do RH decide". A regra já em vigor para ausência
   e férias (`quem-decide.ts`, dono 2026-11-16) é: só administrador decide o de quem é do RH. Segui a regra
   existente para não ter duas. Os 7 dias continuam valendo.
2. Aviso não sai na hora do pedido, só no diário.
3. Aprovação em lote na tela.
4. Batida aplicada guarda o colaborador como `criadoPorId`; quem aprovou fica só no pedido.
5. Horário dos jobs: 03:15 (automático) e 08:00 seg–sex (aviso).

## Fica com quem implementa

- Nomes exatos de funções/arquivos, forma do JSON de `itens`/foto, texto final das mensagens.
- Smoke `smoke:ajuste-ponto-rh`: pedido não muda o dia; substituição; corrida de dois aprovadores = um aplica;
  dia mudado → desatualizado (manual e automático); 7 dias; mês fechado recalcula; quem decide; aviso uma vez
  por dia e por pessoa.
- Manual (`docs/manual/`) e novidades.
