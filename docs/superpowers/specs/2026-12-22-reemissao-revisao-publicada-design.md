# Reemissão de revisão publicada (errata de formatação) — design

Data: 2026-12-22 · Status: aguardando aprovação do dono

## Por quê

Caso real (projeto 260053 IPOG – Grand Tower Recife, prancha `260053-SENA-PCI-EXE-001-PLB`): a R00 foi publicada e
enviada ao contratante em 21/12. No dia seguinte, o contratante pediu só a troca da logomarca no carimbo. Pelo ciclo
documental (ISO 19650, regra I2), revisão publicada não recebe arquivo, então o envio virou R01. O cliente final ainda
não recebeu nada, e a primeira entrega dele seria uma "R01". Para o dono, isso fica estranho, porque o conteúdo técnico
não mudou.

A reemissão deixa o administrador colocar arquivos corrigidos **dentro da revisão publicada**, como versão nova (R00 v2).
Ela vale só para correção de formatação, com motivo e rastro no histórico.

## Objetivos

- A correção de formatação de uma revisão publicada sai com o mesmo número (R00 v2), e não como R01.
- A v1 continua no "Histórico do documento", substituída e com download. O evento diz quem reemitiu, quando e por quê.
- Link público, portal, QR e `.zip` passam a servir a v2 sem mudança neles (já servem o arquivo vigente da revisão).
- Resolve o caso de hoje sem a projetista enviar de novo: os arquivos que já estão na R01 viram a v2 da R00.

## Fora do escopo

- Reemitir uma revisão que não seja a última publicada, ou uma arquivada.
- Mudar a descrição da revisão reemitida.
- Avisar o contratante, o cliente do portal ou quem baixou pelo link. O link não tem conta, e o resumo do portal fica
  como está.
- Botão de reemissão direto na revisão publicada (abordagem 2, descartada).

## Anti-objetivos (falha, mesmo funcionando)

- Virar atalho para mudança técnica sem revisão nova. Por isso: só administrador, motivo obrigatório, evento no
  histórico e só formatos que a revisão publicada já tem.
- Perder o rastro da v1, ou o contratante ficar sem arquivo em algum momento (nada sai de "publicado").

## Abordagens consideradas

1. **Reemitir a partir da revisão aberta (escolhida pelo dono).** A projetista envia como sempre, e o arquivo cai na
   R(n+1) em andamento. Na R(n+1), o administrador escolhe "Reemitir como R(n)". Os arquivos passam para a R(n) como
   versão nova, e a R(n+1) é apagada. Prós: reaproveita todas as conferências da rota de envio, que não muda. Resolve o
   caso de hoje sem envio novo. Alguém confere antes. Contra: a R(n+1) existe por um tempo.
2. **Botão "Reemitir" na revisão publicada**, com a rota `/api/uploads` aceitando entrar nela. Descartada: mexe na rota
   mais sensível do módulo, o arquivo entra sem conferência, e o caso de hoje exigiria excluir a R01 e enviar de novo.
3. **Reabrir a publicada e publicar de novo.** Descartada: quebra "publicada não volta" e derruba o "Enviado ao
   cliente". Também deixa o contratante sem arquivo durante a reabertura.

## Como funciona

### Quem e quando

- Ação `reemitirRevisao` (`defineAction`, recurso `arquivos`, permissão `publicar`, `interno`). Exige
  `ehAdminDoCiclo(user)` (superusuário) e o escopo da revisão (`exigirEscopoDaRevisao`). Motivo obrigatório, de 1 a 500
  caracteres.
- Alvo: a revisão ABERTA R(n+1). Ela tem de estar `em_andamento` e ser a última do documento. A revisão imediatamente
  anterior, R(n), tem de estar `publicado`. Uma R(n+1) em análise é devolvida antes, pelo caminho que já existe.

### Conferências (puro, `ciclo/reemissao.ts`, testado)

Recusa com uma frase, que é a mesma no menu desabilitado e no `ActionError`:

- R(n) com bloqueio ativo → `MOTIVO_BLOQUEADA`. "Liberado para obra" não impede: a obra passa a ver a v2, e o evento
  registra isso.
- R(n+1) sem arquivo atual.
- Arquivo da R(n+1) com formato (extensão) que a R(n) não tem: "A reemissão só troca arquivos que a R00 já tem."
- Arquivo idêntico (hash) ao do mesmo formato da R(n): reaproveita `problemasDeArquivoIgual` (tudo igual = nada mudou;
  PDF igual com DWG mudado = PDF desatualizado).
- Nome: o mesmo motor do envio para análise (`interpretarNomeArquivo` + padrão do projeto), conferido contra o número
  da R(n). Revisão no nome (padrão antigo) tem de indicar R(n).
- Carimbo do PDF: `conferirCarimbo` com `numero = R(n)`, então o carimbo tem de dizer R00. Carimbo ilegível pede
  confirmação, como no envio. Nomenclatura livre não confere revisão, como hoje.
- R(n+1) com pendência (origem ou resolução), pedido de revisão do cliente ou controle → recusa (não há o que levar).

### Escrita (`ciclo/reemissao-service.ts`, uma transação)

1. Trava as duas revisões (`FOR UPDATE`, R(n) primeiro), relê os estados e as conferências. Se mudou →
   `MOTIVO_MUDOU`.
2. `v = R(n).ultimaVersao + 1`, gravado na R(n).
3. Cada upload atual da R(n+1) passa para `revisaoId = R(n)`, `versaoNaRevisao = v`, validado pelo administrador. A
   revisão publicada exige arquivo validado, e a validação congelada (`MOTIVO_VALIDACAO_CONGELADA`) não se aplica a
   esta escrita. O upload atual da R(n) do mesmo formato recebe `substituidoPorId`/`substituidoEm`.
4. Uploads já substituídos ou na lixeira da R(n+1) também passam para a R(n), mantendo `substituidoPorId`. Os arquivos
   ficam no mesmo lugar no disco, porque o caminho não leva a revisão.
5. Os `DocumentoEvento` da R(n+1) passam para a R(n) ("enviou arquivo" segue no histórico).
6. Evento `revisao_reemitida` na R(n): motivo, versão de → para, arquivos trocados (nome e formato) e de qual revisão
   vieram.
7. Apaga a R(n+1). AuditLog pelo `defineAction`, com `capturarAntes` das duas revisões.

Nada muda em `estado`, nos controles ou nos ponteiros `revisaoCompartilhadaId`/`revisaoLiberadaObraId`. O QR gera cópia
nova sozinho, porque a chave do cache leva o `uploadId`.

### Tela

- Menu da revisão (descritor ADR-0002 em `ciclo/acoes.ts`): item "Reemitir como R00…" na revisão em andamento.
  Omitido para quem não é administrador; desabilitado com o motivo quando a regra recusa.
- Diálogo: lista a troca por formato (`PDF v1 → v2`, `DWG v1 → v2`), campo de motivo e aviso de que link, portal e QR
  passam a servir a v2. Carimbo ilegível pede confirmação.
- "Histórico do documento": a R00 mostra os arquivos v2 e o selo "reemitida em dd/mm — motivo". A v1 aparece como
  substituída, com download.
- Painel "Histórico": o evento novo com rótulo "reemitiu a revisão".

### Avisos

Uma notificação `ciclo_documental` para os responsáveis da disciplina e para quem enviou os arquivos, sem o autor da
ação. Nada sai para fora da empresa.

## Verificação

- Testes puros de `reemissao.ts`: cada recusa e o caso feliz.
- `npm run smoke:reemissao-revisao` contra o banco de dev:
  - caso feliz: R00 v2 servida pelo link público e pela lista;
  - recusas: bloqueio, formato novo, arquivo idêntico, carimbo R01, não administrador;
  - corrida: dois cliques resultam em uma reemissão;
  - histórico: o evento e a v1 continuam baixáveis.

## Fica para quem implementa

Nomes internos, o texto exato das frases e a forma do diálogo. Se `DocumentoEvento.tipo` é texto livre ou enum
(se for enum, a migração acrescenta o valor). A ordem das travas, desde que seja sempre R(n) antes de R(n+1).
