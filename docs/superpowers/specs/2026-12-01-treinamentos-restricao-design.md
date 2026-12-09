# Treinamentos — vídeo restrito por permissão — design

Data: 2026-12-01 · Pedido: dono · Ramo sugerido: `feat/treinamentos-restricao`
Continua [2026-11-29-videos-treinamento-design.md](2026-11-29-videos-treinamento-design.md) (E1) e
[2026-11-30-treinamentos-engajamento-design.md](2026-11-30-treinamentos-engajamento-design.md) (E2), os dois já em `dev`.
Esta spec muda a decisão **D2 da E1** ("gate de leitura = colaborador interno") só para os vídeos que forem restritos.

## Intenção

Alguns treinamentos só fazem sentido para quem executa aquele trabalho. Um vídeo da gestão do RH (fechar a folha,
abrir o ciclo de entrada) só deve aparecer para quem gere o RH. Um vídeo de montar a EAP só deve aparecer para quem
edita a EAP. Hoje todo colaborador interno vê todo vídeo publicado.

## Objetivos

- Quem gere os treinamentos marca, **vídeo a vídeo**, quais permissões do sistema dão acesso a ele.
- O vídeo aparece para quem tem **qualquer uma** das permissões marcadas (dono, 2026-12-01).
- Vídeo sem permissão marcada continua aberto a todo interno, como hoje. Nenhum vídeo já cadastrado muda.
- O relatório de engajamento não conta como "nunca abriu" quem não pode ver o vídeo.

## Não-objetivos

- **Proteger o arquivo do vídeo.** O vídeo continua não listado no YouTube: quem tiver o link assiste, dentro ou fora
  da empresa. A restrição só decide o que o SenaHub mostra (ver Riscos).
- **Exigir duas permissões ao mesmo tempo** ("tem A **e** B"). O dono escolheu "qualquer uma". Se um dia precisar, o
  campo cresce sem migração destrutiva.
- **Restringir por pessoa, perfil de acesso, setor ou cargo.** A unidade de acesso do sistema é a permissão
  `recurso:acao`; perfil e ajuste por pessoa já chegam nela pela resolução de `permissaoEfetiva`.
- **Sugerir permissões a partir do setor do vídeo.** Exigiria um mapa setor → recursos que não existe e viraria uma
  segunda verdade. O seletor com busca basta.
- **Restringir o guia escrito** (`/guias/[setor]`). Só os vídeos mudam; o guia segue a N5 dos Guias.

## Antiobjetivos (falharia mesmo "funcionando")

- **O vídeo restrito sair do servidor para quem não pode vê-lo**: na lista, na busca, na contagem do índice dos Guias,
  no filtro de disciplinas, em "Mais deste setor", na faixa do guia do setor ou pelo endereço direto. O filtro é do
  servidor, nunca da tela.
- **Ligar a permissão à categoria (setor).** Foi a ideia inicial do dono e foi descartada na conversa de 2026-12-01: o
  setor "RH e Ponto" tem "como bater o ponto", que é de todos, e "como fechar a folha", que é de quem gere o RH.
- **O relatório mostrar "Fulano nunca abriu"** num vídeo que Fulano não tem como abrir.
- **Um vídeo restrito sumir de todo mundo sem ninguém perceber**, por exemplo porque a permissão marcada saiu do
  catálogo.

## Abordagens consideradas

1. **Lista de permissões por vídeo, basta uma — ESCOLHIDA (dono, 2026-12-01).** Granular, usa a mesma regra de acesso do
   resto do sistema, e ajuste por pessoa também vale para vídeo.
2. Permissão por setor. Descartada: o setor mistura vídeos de todos com vídeos de quem gere (ver Antiobjetivos).
3. Lista de perfis de acesso por vídeo. Descartada: não enxerga o ajuste por pessoa (`PermissaoUsuario`), e o perfil
   muda de nome e de conteúdo; a permissão é estável.
4. Lista de pessoas por vídeo. Descartada: não escala e precisa de manutenção a cada contratação.

## Decisões

Marcadas *(chamada minha)* as que o dono ainda não confirmou.

- **D1 — "Quem pode ver" = lista de permissões do catálogo, basta ter uma** (dono). Cada item é uma chave
  `recurso:acao` de `PERMISSOES_CATALOGO` (`lib/permissions-catalog.ts`). Exemplos: `rh:gerir`, `planejamento:gerir`,
  `cronograma:gerir`, `cronograma:aprovar`.
- **D2 — Lista vazia = todo interno vê** (dono, implícita na conversa). É o padrão no cadastro e o estado de todo vídeo
  que já existe.
- **D3 — A permissão é a efetiva**: superusuário, ajuste por pessoa (inclusive negando e com validade) e perfil de
  acesso, na mesma ordem de `permissaoEfetiva`. Conta externa continua sem acesso a Treinamentos, restrito ou não.
- **D4 — Quem gere os treinamentos (`treinamentos:gerir`) vê todo vídeo, em todas as telas**, com o selo "Restrito".
  Quem cadastra precisa conferir o que a equipe vê. (dono, 2026-12-01)
- **D5 — Vídeo restrito pelo endereço direto = "Vídeo não encontrado"**, a mesma resposta do arquivado. A tela não diz
  que o vídeo existe nem qual permissão falta. *(chamada minha)*
- **D6 — O registro de visualização recusa calado** (`registrado: false`) para quem não pode ver o vídeo, como já faz
  com rascunho e arquivado.
- **D7 — Relatório de engajamento**:
  - o **público** do vídeo (quem entra em "nunca abriu" e em "N pessoas não assistiram no período") passa a ser só quem
    pode ver o vídeo **hoje**, dentro do alcance de quem lê;
  - as visualizações já gravadas **continuam contando**, mesmo de quem perdeu o acesso depois: são histórico;
  - quem lê o relatório só vê os vídeos que **ele mesmo** pode ver (D4 vale: quem gere vê todos). Assim um líder
    sem `rh:gerir` não vê, na página do liderado, o título de um vídeo restrito ao RH. (dono, 2026-12-01: a
    alternativa — RH e líder verem todos os títulos e números — foi recusada)
- **D8 — No máximo 10 permissões por vídeo**, sem repetição, gravadas em ordem alfabética (a auditoria compara listas
  iguais como iguais). *(chamada minha)*
- **D9 — Permissão que saiu do catálogo**: ninguém a tem, então ela não libera o vídeo para ninguém.
  - A tela de gestão mostra o aviso "Permissão que não existe mais: `x`" na linha e no formulário.
  - Salvar o vídeo com uma chave fora do catálogo é recusado: "A permissão `x` não existe mais. Tire-a da lista."
  - Se todas as permissões do vídeo saíram do catálogo, o vídeo some para todos, menos para quem gere. O aviso da
    gestão é o que impede o sumiço silencioso. *(chamada minha)*
- **D10 — Aviso fixo no formulário**, abaixo do campo: "Restringir esconde o vídeo no SenaHub. Quem tiver o link do
  YouTube ainda consegue assistir."

## Modelo de dados

Migração aditiva, sem carga de dados.

```prisma
model VideoTreinamento {
  // ...campos atuais...
  /// Chaves `recurso:acao` de PERMISSOES_CATALOGO. Vazio = todo interno vê. Com itens = basta ter uma (spec 2026-12-01).
  permissoes String[] @default([])
}
```

Postgres `text[] DEFAULT '{}'` — sem `NOT NULL`, que é o que o Prisma gera para lista (a migração saiu assim e ficou;
linhas antigas recebem `{}`; só um NULL gravado à mão por SQL esconderia o vídeo de quem não gere). Sem índice: o catálogo tem dezenas de vídeos e o filtro é por igualdade de
elemento (`hasSome`), que o Postgres resolve bem sem GIN nesse tamanho.

## Regras puras (`modules/treinamentos/restricao.ts`, testadas, sem Prisma)

- `podeVerVideo(permissoesDoVideo, chavesDoLeitor)`: lista vazia → `true`; senão `true` se alguma chave do vídeo está
  no conjunto do leitor. Recebe `"tudo"` no lugar das chaves para quem gere (D4).
- `normalizarPermissoes(lista)`: sem espaço, sem repetição, ordem alfabética.
- `chavesForaDoCatalogo(lista)`: as que não existem em `PERMISSOES_CATALOGO`, para o aviso e para a recusa de D9.
- `rotuloDaPermissao(chave)`: "RH — Pessoas · Gerir RH" a partir do catálogo, ou a própria chave quando ela não existe
  mais.
- `opcoesDePermissao()`: as opções do seletor (`OpcaoSeletor[]`), na ordem do catálogo, com o rótulo acima.

## Servidor

### Leitor

- `chavesDoLeitor(user)` em `queries.ts`: `"tudo"` se `podeGerirTreinamentos(user)`, senão o conjunto de
  `permissoesEfetivas(user)` (duas leituras, já usada pelo menu). Calculado uma vez por requisição pela página e
  passado às consultas.
- `ondeLeitorVe(chaves)`: o pedaço do `where` do Prisma. `"tudo"` → nada; senão
  `{ OR: [{ permissoes: { isEmpty: true } }, { permissoes: { hasSome: [...chaves] } }] }`.

### Consultas que passam a receber o leitor

Todas aplicam `ondeLeitorVe` no `where`, antes da busca por texto:

- `videosPublicados`, `videoParaAssistir`, `maisDoSetor`, `contagemPorSetor`, `disciplinasComVideo`;
- o `generateMetadata` da página do vídeo (o título vai para a aba do navegador);
- a faixa `components/treinamentos/faixa-treinamentos-setor.tsx` (usa `videosPublicados`);
- `meuProgresso` não muda: só devolve o progresso, e a lista que o usa já vem filtrada.

### Engajamento (D7)

- `engajamentoPorVideo` e `engajamentoDoVideo`: os vídeos passam por `ondeLeitorVe` de quem lê; o vídeo fora dele
  devolve `null` (a página dá 404).
- `engajamentoDaPessoa` (usada também em `/rh/minha-equipe/[userId]`): tira da lista os vídeos que quem lê não pode ver.
- Público por vídeo: `publicoDoAlcance` continua igual; o resumo do vídeo restrito recebe o público filtrado por
  `quemPodeVer(pessoas, permissoesDoVideo)`.
- `engajamentoPorPessoa` não muda: conta visualizações, que são histórico. Limitação aceita: na aba Pessoas um líder
  pode ver "abriu 3" e, na página da pessoa (filtrada pelo leitor), 2 vídeos — nenhum título restrito vaza.
- O público do relatório usa só as chaves do catálogo (`chavesDoPublico`): chave que saiu não põe ninguém no público,
  mesmo quem ainda tem uma linha antiga dela (D9).

### Quem pode ver, em lote (`lib/permissao-efetiva.ts`)

- `usuariosComAlguma(userIds, chaves): Promise<Set<string>>` — nova função, para o público do relatório sem uma
  consulta por pessoa.
  - Três leituras: os usuários (`ativo`, `superUsuario`, `perfilId`, `tipo`), a matriz de cada perfil pelo LRU que já
    existe (`loadPerfil`) e um `findMany` dos ajustes desses usuários só para as chaves pedidas.
  - Mesma ordem de resolução de `permissaoEfetiva`: inativo nega, só-interno nega externo, superusuário passa, ajuste
    vigente vence o perfil (inclusive negando), depois o perfil.
  - Teste: para um conjunto de sujeitos montado no teste, o resultado é igual a chamar `permissaoEfetiva` um por um.

### Escrita

- `schemas.ts`: `camposDoVideo` ganha `permissoes: z.array(texto(...)).max(10, "No máximo 10 permissões por vídeo.")`.
  A validação contra o catálogo (D9) fica no serviço, porque a mensagem cita a chave.
- `service.ts`: `criarVideo` e `editarVideo` gravam `normalizarPermissoes(i.permissoes)` e recusam
  `chavesForaDoCatalogo` não vazio com `ActionError("A permissão x não existe mais. Tire-a da lista.")`.
- A auditoria do antes/depois já vem do `capturarAntes` das duas actions; nenhuma action nova.
- `registrarVisualizacao` (D6): lê `permissoes` do vídeo e, quando não vazio, confere com `chavesDoLeitor(user)`;
  sem acesso → `{ registrado: false }`.

## Telas

1. **Formulário "Novo vídeo" / "Editar vídeo"** (`DialogBody`): nova seção recolhível "Quem pode ver"
   (`CollapsibleSection`), depois de setor e disciplina.
   - `resumo` da seção quando recolhida: "Todos os colaboradores" ou "Restrito: N permissões", para não esconder um
     estado diferente do padrão.
   - `SeletorMultiplo` com `opcoesDePermissao()`, busca e chips.
   - Chave que não existe mais aparece como chip vermelho com "não existe mais", removível.
   - Aviso fixo de D10.
2. **Gestão (`/guias/treinamentos/gerenciar`)**: coluna "Quem vê" com "Todos" ou "Restrito (N)" e a lista no `title`
   / dica. Aviso de D9 na linha. O descritor `itensDoVideo` não muda (a restrição se edita no formulário).
3. **Catálogo e página do vídeo**: para quem gere, selo "Restrito" no cartão e no cabeçalho do vídeo, com as
   permissões na dica. Quem não gere não vê selo: se o vídeo apareceu, ele pode ver.
4. **Relatório de engajamento**: selo "Restrito" ao lado do título na lista por vídeo e no detalhe; no detalhe, a
   linha "Público: quem tem uma destas permissões — …" acima da lista de pessoas.

## Etapas

1. Migração `permissoes`, regras puras e testes.
2. `usuariosComAlguma` e o teste de equivalência com `permissaoEfetiva`.
3. Consultas com o leitor, engajamento e `registrarVisualizacao`.
4. Formulário, gestão, selos.
5. Manual: `docs/manual/sistema/treinamentos.md` ganha "Restringir um vídeo" (com o aviso de D10) e entrada em
   `novidades.md`.
6. `CLAUDE.md`, parágrafo Treinamentos: uma linha sobre `permissoes` e `ondeLeitorVe`.

## Verificação

- **Testes unitários**: `restricao.test.ts` (vazio, uma, várias, nenhuma em comum, `"tudo"`, normalização, chave fora
  do catálogo), teste de equivalência de `usuariosComAlguma` e `schemas.test.ts` (mais de 10).
- **`npm run smoke:treinamentos`** ganha:
  - vídeo restrito a `rh:gerir`: some da lista, da busca, da contagem por setor, do filtro de disciplina, de "Mais deste
    setor" e do endereço direto para quem não tem; aparece para quem tem pelo perfil e para quem tem só por ajuste na
    pessoa;
  - ajuste negando `rh:gerir` numa pessoa cujo perfil tem `rh:gerir` esconde o vídeo; ajuste vencido não libera;
  - duas permissões marcadas: quem tem só a segunda vê;
  - quem gere vê tudo;
  - registro de visualização sem acesso → `registrado: false`, nenhuma linha criada;
  - relatório: quem não pode ver não entra em "nunca abriu"; a visualização de quem perdeu o acesso continua contando;
    o líder sem a permissão não vê o vídeo restrito na página do liderado;
  - salvar com chave fora do catálogo é recusado com a frase de D9; mais de 10 é recusado;
  - vídeo que já existia (lista vazia) continua visível para todo interno.
- **Em tela** (protocolo de auditoria, §13): formulário com a seção recolhida e aberta, o selo para quem gere, a lista
  de um usuário de demonstração sem a permissão, em 390×844 e em 1366×768 com o menu aberto.

## Riscos

- **Não listado não é privado** (já está na E1). Restringir aqui não impede que o link circule. Vídeo com dado
  sensível de verdade (salário, dado pessoal, senha) não vai para o YouTube, restrito ou não.
- **Permissão renomeada no catálogo.** Renomear uma chave publicada esconde os vídeos que a usam (D9). Vale a regra que
  já existe para o catálogo: chave publicada não muda de nome.
- **Custo por requisição.** `permissoesEfetivas` são duas leituras por página do catálogo; o relatório soma três para o
  público. Medido contra o tamanho atual (dezenas de vídeos, dezenas de pessoas), é desprezível.
