# Treinamentos (vídeos da equipe) — design

Data: 2026-11-29 · Pedido: dono · Ramo sugerido: `feat/treinamentos`

## Intenção

Ter no SenaHub uma área com os vídeos de instrução da equipe. Os vídeos já são postados no YouTube como **não
listados**. A pessoa assiste dentro do sistema, ao lado do que está aprendendo, sem ir para o YouTube.

O YouTube continua sendo a hospedagem: o SenaHub guarda só o catálogo (link, título, setor, capítulos) e desenha o
player.

## Objetivos

- **Catálogo por setor** com busca, miniatura e duração. Os setores são os mesmos 9 dos Guias de uso
  (`SETORES_GUIA`, `lib/guias.ts`).
- **Player embutido** do YouTube, com capítulos clicáveis que pulam para o trecho.
- **Cadastro simples**: quem gerencia cola o link do YouTube; o sistema tira o ID, a miniatura e o título sozinho.
- **Rascunho antes de publicar**: o vídeo cadastrado só aparece para a equipe quando é publicado.
- O modelo de dados já comporta as etapas 2 (trilhas e "assistido") e 3 (vídeo por tela) sem migração destrutiva.

## Não-objetivos (etapa 1)

- **Hospedar o vídeo no servidor.** O túnel da Cloudflare corta envios acima de 100 MB e o servidor do escritório
  passaria a entregar vídeo para todo mundo. O YouTube já entrega qualidade adaptativa, legenda e velocidade.
- **Vídeo para o cliente do portal.** A área é formação da equipe (mesma decisão N5 dos Guias). Fica para depois.
- **Vídeo privado de verdade.** Não listado é "quem tem o link assiste" (ver Riscos).
- Trilhas, "assistido" e vídeo por tela: etapas 2 e 3, descritas no fim só para o modelo nascer certo.
- Playlist do YouTube como fonte (sincronizar uma playlist inteira). O cadastro é vídeo a vídeo.

## Antiobjetivos (falharia mesmo "funcionando")

- **Carregar o player do YouTube na lista.** Cada iframe do YouTube baixa perto de 1 MB de script. A lista mostra só
  a miniatura; o iframe nasce no clique, na página do vídeo.
- **O vídeo publicado não tocar.** Se o dono do canal desligar "Permitir incorporação" no YouTube Studio, o player
  embutido mostra erro. O cadastro precisa avisar disso antes de publicar.
- **Segunda cópia da verdade dos setores.** O setor do vídeo é a chave de `SETORES_GUIA`. Nada de enum novo nem de
  lista de setores repetida.

## Abordagens consideradas

1. **Catálogo no banco + player embutido do YouTube — ESCOLHIDA.** Quem gerencia cadastra pela tela, sem deploy.
2. **Catálogo em código** (como os Guias, ADR-0001). Versionado e revisado em PR, mas cada vídeo novo exigiria um
   deploy. Vídeo é publicado com muito mais frequência que um guia, por quem não programa.
3. **Só uma lista de links.** Joga a pessoa para fora do sistema e não dá capítulo, progresso nem vídeo por tela.
4. **Hospedar o arquivo.** Descartado pelos motivos dos não-objetivos.

## Decisões

Marcadas *(chamada minha)* as que o dono ainda não confirmou. As do dono são de 2026-11-29.

- **D0 — Nome na tela: "Treinamentos"** (dono). Rota, módulo e permissão seguem o nome: `/guias/treinamentos`,
  `modules/treinamentos/`, `treinamentos:gerir`. A tabela continua `VideoTreinamento`, porque cada linha é um vídeo.
- **D1 — A área mora dentro dos Guias de uso**, em `/guias/treinamentos`. Guia e vídeo são o mesmo par: formação por setor,
  mesmo público, mesmo gate. *(chamada minha)*
- **D2 — Gate de leitura = colaborador interno** (`requireInterno()`), sem permissão de módulo. Mesmo motivo da N5 dos
  Guias: assistir ao vídeo do Financeiro sem ter `financeiro:ver` é o caso de uso de quem está sendo formado.
- **D3 — Gestão por uma permissão nova `treinamentos:gerir`, só para o admin** (dono). Cadastrar, editar, publicar,
  arquivar e excluir. No sistema, "admin" não é um perfil de acesso: é o `superUsuario`, que passa pelo bypass de
  `permissaoEfetiva` (o papel `admin` não tem chave em `CHAVE_POR_ROLE`). Então a permissão nasce **sem semente**:
  nenhuma linha em `PERMISSOES_BASE` e nenhuma migração de `PermissaoPerfil`. Dar a outra pessoa é um override em
  Configurações → Usuários, sem mudança de código.
- **D3a — Vídeo que vale para todos os setores fica no setor "Início e Portal"** (`inicio`) (dono). Exemplo: "Primeiro
  acesso ao SenaHub". Não existe setor "Geral".
- **D3b — Disciplina opcional no vídeo.** Muitos vídeos são técnicos e de uma disciplina, como o primeiro, "Estudo
  preliminar – Elétrica". A lista filtra por disciplina, além do setor. A disciplina vem do cadastro
  `DisciplinaCatalogo`, que é a mesma lista das telas de projeto, e não de texto livre. *(chamada minha)*
- **D4 — Host `youtube-nocookie.com`.** O YouTube não grava cookie antes do play. `rel=0` faz as sugestões do fim
  mostrarem só vídeos do mesmo canal.
- **D5 — Metadados sem chave de API.** Título pelo oEmbed público do YouTube (funciona com não listado), miniatura
  por `i.ytimg.com/vi/<id>/hqdefault.jpg`. Nada é baixado nem guardado no `STORAGE_BASE_PATH`.
- **D6 — Capítulos colados no formato da descrição do YouTube** (`00:00 Abertura`, uma linha por capítulo). Quem já
  escreveu os capítulos no YouTube cola o mesmo texto. *(chamada minha)*
- **D7 — Arquivar em vez de excluir.** Arquivado some de todas as telas da equipe. Excluir de vez só um vídeo já
  arquivado; na etapa 2, só sem visualização registrada. *(chamada minha)*

## Modelo de dados

Migração aditiva: uma tabela nova, sem carga de dados.

```prisma
/// Vídeo de treinamento da equipe. O arquivo fica no YouTube (não listado); aqui só o catálogo.
model VideoTreinamento {
  id          String    @id @default(cuid())
  /// ID de 11 caracteres do YouTube. Único: o mesmo vídeo não entra duas vezes no catálogo.
  youtubeId   String    @unique
  titulo      String
  descricao   String?
  /// Chave de SETORES_GUIA (lib/guias.ts). Validada no schema Zod, sem enum: o catálogo de setores é código.
  setor       String
  /// Disciplina técnica do vídeo (D3b). Nulo = não é de uma disciplina. Disciplina excluída do catálogo = nulo.
  disciplinaCatalogoId String?
  disciplinaCatalogo   DisciplinaCatalogo? @relation(fields: [disciplinaCatalogoId], references: [id], onDelete: SetNull)
  /// Duração em segundos, lida do player na prévia do cadastro. Nulo = desconhecida (não mostra).
  duracaoSeg  Int?
  /// [{ inicioSeg: number, titulo: string }], em ordem crescente de inicioSeg. Nulo = sem capítulos.
  capitulos   Json?
  /// Ordem dentro do setor (menor primeiro).
  ordem       Int       @default(0)
  publicado   Boolean   @default(false)
  publicadoEm DateTime?
  arquivadoEm DateTime?
  /// Trava otimista do formulário de edição.
  versao      Int       @default(1)
  criadoPorId String?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@index([setor, publicado, ordem])
  @@index([disciplinaCatalogoId])
}
```

`DisciplinaCatalogo` ganha o lado inverso `videosTreinamento VideoTreinamento[]`.

## Regras puras (`modules/treinamentos/`, testadas, sem Prisma)

- **`youtube.ts`**
  - `extrairIdDoYoutube(texto)`: aceita `youtu.be/<id>`, `youtube.com/watch?v=<id>`, `/embed/<id>`, `/shorts/<id>`,
    `/live/<id>`, `m.youtube.com`, `youtube-nocookie.com` e o ID solto. Ignora `t=`, `list=`, `si=` e outros
    parâmetros. ID = `[A-Za-z0-9_-]{11}`. Link só de playlist ou de canal = `null`.
  - `urlDoEmbed(id, { inicioSeg? })`, `urlDaMiniatura(id)`, `linkNoYoutube(id)`.
- **`capitulos.ts`**
  - `lerCapitulos(texto)`: uma linha por capítulo, `m:ss` ou `h:mm:ss` no começo, título depois. Linhas sem tempo são
    ignoradas (permite colar a descrição inteira do YouTube).
  - Recusa tempos fora de ordem ou repetidos, nomeando a linha. Com a duração conhecida, recusa capítulo depois do fim.
  - `formatarTempo(seg)` para a tela.
- **`setor.ts`**: `setorValido(chave)` lê `SETORES_GUIA`. O schema Zod usa a mesma função.
- **`acoes.ts`**: descritor ADR-0002 `itensDoVideo(video, { podeGerir })`. Itens: Editar, Publicar / Voltar para
  rascunho, Mover para cima / para baixo, Abrir no YouTube, Arquivar / Desarquivar, Excluir (só arquivado). Bloqueio
  pelo estado vem desabilitado e com a mesma frase do `ActionError`.

## Servidor

- **`queries.ts`**
  - `videosPublicados({ setor?, disciplinaCatalogoId?, q? })`: publicados e não arquivados. A busca cobre título, descrição e títulos de
    capítulo, sem diferenciar acento nem caixa.
  - `videoParaAssistir(id, user)`: publicado para a equipe; rascunho só para `treinamentos:gerir`; arquivado = 404.
  - `videosParaGestao()`: todos, com filtro por situação.
  - `contagemPorSetor()`: para o índice dos Guias.
- **`service.ts`**
  - `previaDoYoutube(url)`: extrai o ID e chama `https://www.youtube.com/oembed?url=<link>&format=json` com
    `AbortSignal.timeout(5000)`. Devolve `{ youtubeId, titulo?, aviso? }`. Resposta 401/403 = aviso "Este vídeo não
    permite incorporação ou é privado. No YouTube Studio, deixe-o não listado e ative Permitir incorporação."; 404 =
    "Vídeo não encontrado". Falha de rede = aviso e título em branco. O aviso **não bloqueia** o salvar: quem
    gerencia confere na prévia do player.
  - A chamada ao oEmbed leva só o link do vídeo. Nenhum dado de pessoa sai do servidor.
- **`actions.ts`** (todas com `defineAction`, `interno: true`, `recurso: "treinamentos"`, `permissao: "gerir"`)
  - `previaVideoYoutube`: só leitura, `audit: false`.
  - `criarVideo`: `youtubeId` repetido → `ActionError("Este vídeo já está no catálogo.")`, pela P2002 do índice
    único. Nasce no fim da ordem do setor.
  - `editarVideo`: `updateMany` condicionado à `versao` lida; 0 linhas → "Outra pessoa editou este vídeo. Recarregue
    a página." Trocar o setor manda o vídeo para o fim da ordem do setor novo.
  - `publicarVideo` / `despublicarVideo`, `moverVideo`, `arquivarVideo` / `desarquivarVideo`, `excluirVideo`.
  - Todas com `capturarAntes` para a auditoria guardar o antes e o depois.
- **Permissão** em `lib/permissions-catalog.ts`: recurso `treinamentos` ("Treinamentos"), ação `gerir`
  ("Gerenciar treinamentos", `abre: "Gerenciar treinamentos"`).

## Telas

Todas abrem com `CabecalhoPagina`.

1. **`/guias` (índice dos Guias)** ganha um cartão "Treinamentos" no topo, com o total publicado.
   - Cada cartão de setor mostra "N vídeos" quando tem.
   - Setor `em-breve` com vídeo vira link para os vídeos dele, porque o vídeo pode chegar antes do guia.
2. **`/guias/treinamentos`**: "Treinamentos".
   - Busca, filtro por setor em chips com `flex-wrap` e filtro por disciplina (`Select`, só com as disciplinas que têm
     vídeo publicado).
   - Grade de cartões agrupada por setor na ordem de `SETORES_GUIA`. Cada cartão: miniatura 16:9 com `<img>` de
     largura/altura fixas e `loading="lazy"`, título, disciplina (pelo mapa central `lib/disciplinas.ts`), duração e
     número de capítulos.
   - Ação "Gerenciar" só com `treinamentos:gerir`.
   - Estado vazio com a frase certa: sem vídeo nenhum e busca sem resultado são casos diferentes.
   - Esqueleto em `loading.tsx`.
3. **`/guias/treinamentos/[id]`**: o vídeo.
   - Player 16:9 no alto, título e setor. Abaixo, ou ao lado a partir de `lg`: lista de capítulos e "Mais deste
     setor".
   - Link "Guia de <setor>" quando o guia do setor está pronto, e "Abrir no YouTube".
   - Rascunho, só para quem gerencia: tarja "Rascunho — a equipe ainda não vê este vídeo".
   - `?t=<seg>` abre no tempo. Cada capítulo tem "copiar link deste trecho".
4. **Página de cada guia `/guias/[setor]`**: faixa "Treinamentos deste setor" logo depois do cabeçalho, com até 4
   miniaturas e "ver todos".
   - As 5 views ganham uma prop opcional `videos?: ReactNode`; o `page.tsx` passa a faixa quando o setor tem vídeo.
   - A faixa vem depois do `CabecalhoPagina`, nunca antes.
5. **`/guias/treinamentos/gerenciar`** (`treinamentos:gerir`): tabela com situação (Rascunho, Publicado, Arquivado), setor,
   ordem e atualizado em.
   - `LinhaComMenu`, `BotaoAcoes` e `BarraSelecao` pelo mesmo `itensDoVideo`. Lote: publicar e arquivar. Trocar setor
     em lote fica de fora até o catálogo crescer.
   - **Dialog "Novo vídeo" / "Editar vídeo"** (`DialogBody`):
     1. Campo "Link do YouTube". Ao sair do campo, chama a prévia: miniatura, título sugerido e aviso, se houver.
     2. Player de prévia. Ao carregar, ele lê `getDuration()` e preenche a duração. Se o player der erro de
        incorporação, mostra o aviso de D5 em vermelho.
     3. Setor, disciplina (opcional), título, descrição e capítulos (texto livre no formato do YouTube, com o erro na
        linha).
     4. "Publicar agora" (desligado por padrão).

**Menu "?" da barra do topo**: entra "Treinamentos" entre "Guias de uso" e "Ajuda", com `tipo: "interno"` e
`foraDoMenu: true` em `nav-config.ts`.

## Player (`components/treinamentos/player-youtube.tsx`, client)

- **Fachada**: até o clique, só a miniatura com botão "Assistir" (acessível por teclado, `aria-label` com o título).
  No clique, carrega `https://www.youtube.com/iframe_api` uma vez por página e cria o player com:
  - host `https://www.youtube-nocookie.com`;
  - `playerVars`: `rel: 0`, `playsinline: 1`, `autoplay: 1` (o clique é o gesto do usuário), `start` vindo de `?t`,
    `origin: window.location.origin`.
- Capítulo clicado: `seekTo(seg, true)` e foco de volta no player. O capítulo atual fica marcado, por um intervalo
  leve que só roda enquanto o vídeo toca.
- O componente expõe `onProgresso(seg, duracao)` e `onTerminou()`. Na etapa 1 ninguém escuta; a etapa 2 liga o
  "assistido" aqui sem mexer no player.
- Erro do player (códigos 101/150/153): mensagem "O dono do vídeo não permite assisti-lo fora do YouTube." e link
  "Abrir no YouTube".
- **Cabeçalhos do sistema**: hoje não há Content-Security-Policy e o `Referrer-Policy` é
  `strict-origin-when-cross-origin`.
  - O YouTube exige o referrer para tocar embutido (sem ele, erro 153). Não pôr `referrerpolicy="no-referrer"` no
    iframe nem mudar a política geral.
  - Se um dia entrar CSP, ela precisa liberar `frame-src https://www.youtube-nocookie.com` e
    `script-src https://www.youtube.com https://s.ytimg.com`.
  - O `X-Frame-Options: DENY` não atrapalha: ele vale para o SenaHub ser incorporado, não o contrário.
  - O service worker deixa passar requisição de outra origem, então não interfere.

## Etapas

### E1 — Catálogo, player e gestão (esta especificação)

1. Migração `VideoTreinamento`, mais a permissão no catálogo (sem semente, D3).
2. Regras puras e os testes delas.
3. `queries.ts`, `service.ts`, `actions.ts`.
4. Telas: gestão primeiro, para ter dado; depois a lista, o vídeo, a faixa nos guias, o cartão no índice e o item no
   menu "?".
5. Manual: `docs/manual/sistema/treinamentos.md` (como cadastrar, como deixar o vídeo incorporável no YouTube Studio) e
   uma entrada em `novidades.md`.

### E2 — Trilhas e "assistido" (só o desenho)

- `VideoVisualizacao (userId, videoId, maiorPosicaoSeg, assistidoEm?, atualizadoEm)`, única por pessoa e vídeo.
  - O player manda a maior posição a cada 15 s enquanto toca, por uma action `audit: false` (progresso não é
    mutação de negócio, e auditá-lo encheria o AuditLog).
  - Grava só quando a posição aumenta.
  - Assistido = chegou a 90% da duração, ou o vídeo terminou. Assistido não volta atrás.
- `TrilhaVideo` com itens ordenados: uma sequência de vídeos com nome, como "Primeiros dias" ou "Coordenador". A
  pessoa vê o próprio progresso. A tela de vídeo diz, em uma linha, que o progresso é registrado.
- **Quem vê o "assistido" de outra pessoa** (dono): o líder ativo dela (`LiderancaPessoa`, só dos próprios liderados,
  pela mesma regra `papelSobre` de `rh/desenvolvimento/regras.ts`), o Administrador (`treinamentos:gerir`) e o RH
  (`rh:gerir`). Ninguém mais, nem o colega. A decisão é do servidor: a consulta já filtra, e o dado de quem não
  pode ver nunca sai.
- Item de modelo da lista de entrada do RH (`OnboardingItem`) ligado a uma trilha, que se marca sozinho quando a
  trilha fica completa.

### E3 — Vídeo da tela (só o desenho)

- `VideoTela (videoId, prefixoRota, inicioSeg?)`. O menu "?" mostra "Treinamentos desta tela" quando a rota atual casa com o
  prefixo mais longo.
- Diretiva no manual `docs/manual/**`, por exemplo `::video[<id>]`, renderizada pelo `react-markdown` da Ajuda como
  a fachada do player.
- Item das Novidades com link para o vídeo da versão.

## Verificação (E1)

- **Testes unitários**: `youtube.test.ts` (todos os formatos de link, ID inválido, playlist), `capitulos.test.ts`
  (descrição inteira colada, fora de ordem, `h:mm:ss`, depois do fim), `acoes.test.ts`, `setor.test.ts`, e a guarda
  do catálogo de permissões, que já existe.
- **`npm run smoke:treinamentos`**:
  - criar e repetir o mesmo vídeo (recusado);
  - rascunho invisível para quem não gerencia e visível para quem gerencia;
  - conta externa recusada na leitura e na escrita;
  - duas edições com a mesma `versao` (uma vence);
  - arquivado some da lista e do link direto;
  - excluir recusado em vídeo não arquivado;
  - mover só dentro do setor.
- **Em tela** (protocolo de auditoria, §13), em 390×844 e em 1366×768 com o menu aberto:
  - a lista sem rolagem horizontal;
  - o player tocando o primeiro vídeo real (abaixo) e pulando de capítulo;
  - o aviso de incorporação desligada;
  - a faixa no guia de um setor.

## Riscos

- **Não listado não é privado.** Quem tiver o link assiste, e o link pode ser repassado fora da empresa. Regra de
  gravação: dados de demonstração (`seed:demo`), nunca dado real de cliente, financeiro, folha ou senha na tela. Se
  um dia precisar de vídeo restrito, troca a fonte do player por um serviço de hospedagem privada; catálogo e telas
  ficam.
- **O YouTube muda a API do player.** O player fica confinado a um componente, como o `viewer/engine.ts` da
  Coordenação. A fachada continua mostrando a miniatura e o link mesmo se o player quebrar.
- **Vídeo apagado ou tornado privado no YouTube.** O player mostra o erro com o link. Uma checagem periódica pelo
  oEmbed que marque "indisponível" fica para depois, se acontecer de fato.

## Primeiro vídeo

Enviado pelo dono em 2026-11-29: `https://youtu.be/hnjmVHlAYUs`.

- Conferido pelo oEmbed no mesmo dia: HTTP 200, canal "SENA PROJETOS", título "Estudo preeliminar - Elétrica", com
  HTML de incorporação. A incorporação está permitida, então o player embutido toca.
- O título no YouTube tem um erro de digitação ("preeliminar"). O cadastro sugere o título do oEmbed e deixa editar:
  cadastrar como "Estudo preliminar – Elétrica" e corrigir também no YouTube Studio.
- Cadastro: setor `projetos` e disciplina Elétrica. É o vídeo da verificação em tela da E1, cadastrado pela própria
  tela de gestão, não por seed.

## Perguntas abertas

Nenhuma bloqueia a E1. As decisões marcadas *(chamada minha)* (D1, D3b, D6, D7) valem até o dono dizer o contrário.
