# Treinamentos — engajamento (E2) — design

Data: 2026-11-30 · Pedido: dono · Ramo: `feat/treinamentos-engajamento`
Continua [2026-11-29-videos-treinamento-design.md](2026-11-29-videos-treinamento-design.md) (E1, já em `dev`). Esta spec
substitui a seção "E2 — Trilhas e assistido" de lá.

## Intenção

Saber se a equipe está assistindo aos treinamentos: quem abriu cada vídeo, quanto viu de verdade e em que ponto o pessoal
para. **É para medir interesse e engajamento, não para cobrar** (dono, 2026-11-30). Basta um relatório.

## Objetivos

- Registrar, por pessoa e por vídeo, os **trechos realmente tocados**, em blocos de 5 segundos.
- Relatório "Engajamento":
  - **por vídeo**: quantos abriram, quantos concluíram, média vista, onde o pessoal para e a lista de pessoas;
  - **por pessoa**: o que cada um viu e quanto.
- O líder vê o mesmo relatório, só com a própria equipe. Na página do liderado em `/rh/minha-equipe`, uma seção com os
  treinamentos dele.
- A pessoa vê o próprio progresso: selo "Assistido" e barra de quanto viu, na lista e na página do vídeo.
- Some o link "Abrir no YouTube" da página do vídeo.

## Não-objetivos

- **Trilhas, obrigatoriedade, prazos, avisos, item na lista de entrada do RH.** Fora agora (dono). Se um dia virar
  obrigatório, entram por cima deste mesmo registro.
- **Dados de antes desta etapa.** Nada era registrado; só conta o que for visto depois do deploy.
- **Impedir trapaça.** Quem quiser pode deixar o vídeo rodando sem olhar ou forjar a chamada. É medida interna de
  engajamento, não prova.
- **Histórico de cada sessão** (cada play, pause, pulo). Só o acumulado por pessoa e vídeo.
- **Exportar para Excel.** Pode vir depois.
- **Remover o botão do YouTube de dentro do player.** Não é possível: o player é do YouTube (respondido ao dono em 2026-11-30).

## Antiobjetivos (falharia mesmo "funcionando")

- **Líder ver gente fora da equipe dele**, em lista, contagem ou média. O filtro é do servidor, nunca da tela.
- **Quem pula até o fim aparecer como 100%.** É por isso que se contam blocos tocados, não a posição mais longe.
- **A gravação atrapalhar o vídeo** (travar, pedir confirmação, encher o AuditLog) ou o vídeo deixar de tocar porque a
  gravação falhou.
- **Excluir um vídeo e perder o engajamento dele sem querer.**

## Abordagens consideradas

1. **Blocos de 5 s tocados — ESCOLHIDA (dono, 2026-11-30).** O player marca cada bloco de 5 s que tocou e manda os novos a
   cada 15 s e ao sair. Dá o % real, o "concluiu" honesto e a curva de abandono. Uma linha por pessoa e vídeo, com poucos
   bytes. Ao fechar a aba, perde até os últimos 15 s.
2. Só a posição mais longe. Mais simples, mas quem arrasta até o fim vira 100% e a curva sai torta.
3. Registro de cada evento do player. Mais rico, tabela grande e relatório pesado para um ganho que engajamento não pede.

## Decisões

Marcadas *(chamada minha)* as que o dono não decidiu.

- **D1 — Bloco de 5 segundos** (`SEGUNDOS_POR_BLOCO = 5`). Total de blocos = `ceil(duração ÷ 5)`. *(chamada minha)*
- **D2 — Bloco tocado** = o tempo do player passou por ele com o vídeo tocando. A leitura é a de 1 s que o player já faz
  (`onTempo`). Pular marca só o bloco onde caiu. Velocidade 2× conta como visto. *(chamada minha)*
- **D3 — Concluído = 90% dos blocos** (`LIMITE_CONCLUIDO = 0.9`). Fica gravado na primeira vez (`concluidoEm`) e nunca
  volta atrás. Abriu = pelo menos 1 bloco tocado; só abrir a página não conta. *(chamada minha, alinhada à conversa)*
- **D4 — Quem vê o engajamento dos outros** (dono, 2026-11-29):
  - **admin e RH** veem todos: `treinamentos:gerir` ou superusuário, mais `rh:gerir` (`gereRh` da sessão);
  - **líder** vê só os liderados ATIVOS (`LiderancaPessoa` com `fim = null`, a mesma relação de `/rh/minha-equipe`).
  - Ninguém mais, nem colega.
  - Quem é admin/RH e também líder vê tudo.
  - Nenhuma permissão nova.
- **D5 — Público de "nunca abriu"**: admin/RH = usuários **internos ativos**; líder = os liderados ativos. Quem saiu da
  empresa não aparece em "nunca abriu", mas o que ele assistiu continua contando no vídeo. *(chamada minha)*
- **D6 — Período** do relatório: "Tudo" (padrão), "Últimos 30 dias" e "Últimos 90 dias", pela **última vez** que a pessoa
  assistiu (`ultimaVezEm`). O % visto é sempre o acumulado. *(chamada minha)*
  - Com o período ligado, contagens, média e curva consideram só quem assistiu no período. A lista "nunca abriu" some e dá
    lugar a "N pessoas não assistiram no período".
  - Quem viu antes do período não vira "nunca abriu": isso só existe em "Tudo", e lá é o público menos quem tem qualquer
    registro.
- **D7 — Excluir vídeo com visualização é recusado**: "Este vídeo já tem visualizações. Arquive em vez de excluir."
  Arquivado some da equipe, mas continua no relatório, marcado "Arquivado". Cumpre o D7 da E1. *(chamada minha)*
- **D7a — Link travado depois da primeira visualização.** Com visualização, `editarVideo` recusa trocar o `youtubeId`:
  "Este vídeo já tem visualizações. Para trocar o vídeo, arquive este e cadastre outro." O campo do link fica desabilitado
  no formulário, com a mesma frase.
  - Sem isso, os blocos gravados descreveriam outro filme.
  - Título, descrição, setor, disciplina e capítulos continuam livres.
  - A duração não muda sozinha: é o mesmo vídeo. Se mudar, cada linha usa o próprio `totalBlocos` para o %, e a curva
    converte os blocos de cada linha pela própria proporção.
  - *(chamada minha)*
- **D7b — Rascunho nunca registra**, nem para quem gerencia. A prévia do admin não vira engajamento nem trava o "Excluir
  de vez".
  - Vídeo publicado assistido pelo admin conta como de qualquer pessoa interna.
  - Um vídeo publicado que volta para rascunho guarda o que já tinha.
  - *(chamada minha)*
- **D8 — Aviso na página do vídeo**, uma linha discreta: "Seu progresso neste vídeo fica registrado para acompanhar o
  engajamento da equipe." *(chamada minha)*
- **D9 — "Abrir no YouTube" sai da página do vídeo.** Fica no menu da gestão (só admin) e na mensagem de erro do player,
  que é a única saída quando o vídeo não toca embutido (dono, 2026-11-30).

## Modelo de dados

Migração aditiva: uma tabela nova, sem carga de dados.

```prisma
/// Quanto uma pessoa assistiu de um vídeo de treinamento (E2, engajamento). Uma linha por pessoa e vídeo.
model VisualizacaoTreinamento {
  id           String           @id @default(cuid())
  userId       String
  user         User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  videoId      String
  video        VideoTreinamento @relation(fields: [videoId], references: [id], onDelete: Restrict)
  /// Mapa de bits dos blocos de 5 s tocados (bit i = bloco i). Só cresce (OR).
  blocos       Bytes
  /// Total de blocos do vídeo quando foi gravado = ceil(duração ÷ 5).
  totalBlocos  Int
  /// Quantos bits ligados em `blocos` (guardado para o relatório não decodificar tudo).
  blocosVistos Int
  primeiraVezEm DateTime        @default(now())
  ultimaVezEm  DateTime
  /// Primeira vez que chegou a 90%. Nunca volta a nulo.
  concluidoEm  DateTime?

  @@unique([userId, videoId])
  @@index([videoId])
  @@map("visualizacao_treinamento")
}
```

- `User` e `VideoTreinamento` ganham o lado inverso.
- `Restrict` no vídeo sustenta o D7 no banco. A regra da tela é a mesma frase.

## Regras puras (`modules/treinamentos/`, testadas, sem Prisma)

**`blocos.ts`**
- `totalDeBlocos(duracaoSeg)`.
- `blocoDoTempo(seg)`.
- `juntarBlocos(atual: Uint8Array, novos: number[], total): Uint8Array`: OR, ignora índice fora de `[0, total)`.
- `contarBlocos(mapa)`.
- `percentualVisto(vistos, total)`: inteiro de 0 a 100, arredondado para baixo.
- `concluiu(vistos, total)`.
- `curvaDeAbandono(mapas, total, faixas)`: para cada faixa (capítulo ou 10 partes iguais), o % de quem abriu que tocou
  algum bloco dela.

**`engajamento.ts`**
- `resumoDoVideo(linhas, publico)`: abriram, concluíram, média vista entre quem abriu, lista de pessoas ordenada com
  "nunca abriu" no fim.
- `resumoDaPessoa(linhas, videos)`.
- `alcanceDoEngajamento({ podeGerir, gereRh, lideradosAtivos })`: `"todos"`, os ids da equipe ou `null` (sem acesso).

**`coletor.ts`** (para o player; puro, para dar para testar)
- Estado dos blocos tocados e ainda não enviados.
- `marcar(seg)`: marca o bloco do tempo.
- `retirarPendentes()`: devolve os blocos ainda não enviados e limpa a fila.

## Servidor

**`queries.ts`**
- `alcanceDoEngajamento(user)`: lê a sessão e os liderados ativos.
- `engajamentoPorVideo(alcance, periodo)` e `engajamentoDoVideo(videoId, alcance, periodo)`.
- `engajamentoPorPessoa(alcance, periodo)` e `engajamentoDaPessoa(userId, alcance)`.
- `meuProgresso(userId)`: mapa `videoId → { percentual, concluido }` para os selos da lista.
- O filtro do alcance vai **dentro** do `where`. Uma pessoa fora do alcance nunca sai do servidor.

**`service.ts`** — `registrarVisualizacao(user, { videoId, blocos, duracaoSeg })`:
- Só vídeo publicado e não arquivado (D7b). Senão, recusa calado: a tela não mostra erro.
- O total vem de `VideoTreinamento.duracaoSeg`. Se for nulo, usa a duração que o player mandou (1 a 86 400 s) e grava
  `duracaoSeg` no vídeo, se ainda for nulo.
- No máximo 800 blocos por chamada.
- Uma transação:
  1. `INSERT … ON CONFLICT DO NOTHING`;
  2. `SELECT … FOR UPDATE` da linha;
  3. junta os blocos e conta;
  4. grava `ultimaVezEm` e, ao passar de 90%, `concluidoEm`.
- Duas abas da mesma pessoa somam sem perder nada.

**`actions.ts`** — `registrarVisualizacaoAction`:
- `interno: true`, **sem permissão de catálogo** (assistir é de todo interno), `audit: false`. Progresso não é mutação de
  negócio, e auditar a cada 15 s encheria o AuditLog.
- Erro inesperado volta como `ok: false` e a tela ignora.

**`excluirVideo`** passa a recusar vídeo com visualização (D7) e **`editarVideo`** recusa trocar o link (D7a).
`itensDoVideo` recebe `temVisualizacao` e desabilita "Excluir de vez" com a mesma frase.
`LinhaGestao` leva `temVisualizacao` para o formulário travar o link.

## Telas

1. **Player** (`player-youtube.tsx` + `coletor.ts`): ao tocar, marca o bloco a cada leitura de 1 s. Envia os pendentes:
   - a cada 15 s;
   - ao pausar e ao terminar;
   - quando a aba fica oculta (`visibilitychange`);
   - ao desmontar.

   Envio falhou: os blocos voltam para a fila e vão no próximo. Prop nova `aoRegistrar?(blocos, duracao)`; quem não passa,
   não registra (a prévia do cadastro não registra).
2. **Página do vídeo**:
   - sem o link "Abrir no YouTube" (D9);
   - com o aviso do D8;
   - para a pessoa, "Você assistiu X%" ou "Assistido".
3. **Lista** (`/guias/treinamentos`): no cartão, selo "Assistido" (concluído) ou barra fina com o % (abriu e não concluiu).
4. **Engajamento** (`/guias/treinamentos/engajamento`):
   - **Acesso:** só com alcance (D4); senão, `/sem-permissao`.
   - **Entrada:** botão "Engajamento" no cabeçalho de Treinamentos, ao lado de "Gerenciar", para quem tem alcance.
   - **Cabeçalho:** abas "Por vídeo" e "Por pessoa", mais o filtro de período (D6) e o de setor. Na aba "Por vídeo", a
     tabela tem as colunas Vídeo, Abriram, Concluíram e Média vista, e o vídeo arquivado leva a marca "Arquivado".
   - **Líder:** uma linha acima avisa "Mostrando só a sua equipe (N pessoas)".
   - **`/engajamento/video/[id]`:** curva "onde o pessoal para" em barras, uma por capítulo (sem capítulos, 10 partes
     iguais), e a lista de pessoas com assistido, concluído e última vez; quem nunca abriu fica no fim, em cinza.
   - **`/engajamento/pessoa/[userId]`:** os vídeos que a pessoa abriu, com % e última vez. Pessoa fora do alcance dá 404.
5. **`/rh/minha-equipe/[userId]`**: seção "Treinamentos" com o mesmo bloco da página da pessoa, com alcance de líder.
6. **Manual** (`docs/manual/sistema/treinamentos.md`) e **Novidades**.

Telas novas seguem o padrão: `CabecalhoPagina`, `loading.tsx`, vazios com a frase certa, 390×844 sem rolagem lateral.
A curva segue a skill de visualização de dados.

## Verificação

- **Unitários:**
  - `blocos.test.ts`: limites, OR, fora de faixa, contagem, 90%, curva com e sem capítulos;
  - `engajamento.test.ts`: média só de quem abriu, "nunca abriu" no fim, alcance;
  - `coletor.test.ts`: marca sem repetir, retira e limpa, falha devolve para a fila;
  - testes de ações (excluir com visualização).
- **`smoke:treinamentos`**, ampliado:
  - pular até o fim não conclui;
  - duas chamadas somam;
  - chamadas concorrentes não perdem bloco;
  - rascunho não registra, nem para quem gerencia;
  - trocar o link com visualização recusa, e mudar o título passa;
  - período: quem viu antes do período fica fora das contagens e não vira "nunca abriu";
  - duração nula aprendida;
  - líder vê só a equipe, também em contagem e média;
  - pessoa fora do alcance dá nulo;
  - excluir com visualização recusa;
  - usuário apagado leva as visualizações junto.
- **Em tela:**
  - tocar um trecho e conferir o % no relatório;
  - pular até o fim e ver que não conclui;
  - líder × RH × colega;
  - celular.

## O que fica para quem constrói

- Visual exato da curva e dos selos, dentro do design system.
- Mensagens de vazio de cada aba.
- Ordenação padrão das tabelas (proposta: mais aberto primeiro em "Por vídeo"; nome em "Por pessoa").
