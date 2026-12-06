# QR code no carimbo da prancha — design

Data: 2026-12-06 · Status: proposta para aprovação do dono

## 1. Por quê

Na obra circula papel impresso. Quem está com a folha na mão não sabe se ela ainda vale. O cliente quer
se atualizar de forma prática, e passar a prancha certa para fornecedores e profissionais da obra sem
dar a eles acesso ao portal.

Um QR no carimbo de cada prancha liberada para obra abre, no celular, uma página que diz se aquela folha
ainda é a vigente e entrega o PDF vigente. O maior ganho é pegar **folha desatualizada** na obra.

## 2. Decisões do dono (2026-12-06)

1. **Um QR só** por prancha. Ele abre uma página da prancha, não um arquivo.
2. **Sem login a página abre o PDF** vigente. **Não abre o 3D.** O cliente pode repassar o QR a
   fornecedores e profissionais da obra.
3. **Inserção automática** pelo SenaHub. Se der dificuldade, uma fase 2 gera o QR antes da plotagem
   (bloco para o DWG). A fase 2 está fora deste design.
4. **Desligado até o padrão de carimbo estar pronto.** A equipe liga em Configurações quando decidir
   adotar.
5. **Abordagem escolhida: carimbar na hora de servir** (seção 4).
6. **Aprovação formal de entrega aceita a diferença de hash** entre a cópia com QR e o original (seção 7).

## 3. Objetivos, não objetivos, anti-objetivos

**Objetivos**
- Toda prancha PDF liberada para obra que sai do sistema (portal, conta de obra, link público, página do
  QR, download "com QR" da equipe) leva o QR no espaço reservado do carimbo.
- A página do QR diz, sem login, se a folha lida é a vigente para obra e abre o PDF vigente.
- Ligar e desligar vale na hora, inclusive para pranchas já liberadas.
- A equipe consegue testar o carimbo novo antes de ligar.

**Não objetivos (v1)**
- QR antes da plotagem (bloco DWG): fase 2.
- QR na margem quando o carimbo não tem o marcador.
- QR em revisão que não é a liberada para obra (Compartilhado, em análise).
- Abrir o 3D sem login.
- Revogar o QR de uma prancha específica.
- Arquivos que não são PDF.

**Anti-objetivos (falharia mesmo funcionando)**
- Mudar o arquivo guardado da revisão. Comparação de revisões, apontamentos, histórico e hash dependem dele.
- Um download falhar por causa do QR. Qualquer erro no carimbo serve o original.
- A página do QR entregar arquivo que o portal não entregaria (bloqueio de download, prancha não
  liberada, cliente inativo).
- QR apontando para uma revisão fixa. A página sempre resolve a vigente na hora da leitura.

## 4. Abordagens consideradas

| | Abordagem | Troca | Situação |
|---|---|---|---|
| 1 | **Carimbar ao servir**, com cópia em cache | Original intacto; ligar/desligar vale na hora e para o passado; 1º download de PDF grande mais lento | **Escolhida** |
| 2 | Carimbar uma vez na liberação, guardando segunda cópia | Pranchas liberadas antes de ligar ficam sem QR; cada caminho de liberação precisa gerar a cópia | Descartada |
| 3 | Gravar o QR por cima do arquivo original | Muda o arquivo da revisão: quebra comparação, apontamentos, histórico | Descartada |

## 5. Como funciona hoje (o que o design usa)

- **Identidade da prancha:** `DocumentoDisciplina.id`. Estável entre revisões; renomear não muda.
- **Revisão liberada para obra:** `DocumentoDisciplina.revisaoLiberadaObraId`, espelho do controle
  `liberado_obra` ativo, escrito só pelo serviço do ciclo (`modules/uploads/ciclo/service.ts`). Vale
  dentro e fora do ciclo documental.
- **Bloqueio de download:** `motivoBloqueioDosUploads(db, ids, "download")` /
  `uploadsComBloqueioDeDownload` (I7).
- **Rotas que servem PDF ao cliente:**
  `src/app/api/p/arquivos/[token]/[uploadId]/route.ts`, `.../[token]/zip`,
  `src/app/api/portal/projetos/[projetoId]/arquivos/[uploadId]/route.ts`, `.../arquivos/zip`.
  A conta de obra usa as rotas do portal.
- **Editar PDF existente:** `pdf-lib` já é usado em `modules/projetos/pendencias/carimbo/service.ts`.
  A conversão visual ↔ espaço do PDF, com `/Rotate`, está em `pendencias/carimbo/coords.ts` (puro, testado
  contra prancha real `/Rotate 270`).
- **Ler texto e posição da 1ª página no servidor:** `modules/uploads/ciclo/carimbo-servidor.ts`
  (pdfjs `legacy`, fora do bundle por `serverExternalPackages`).
- **Gerar QR:** `qrcode-generator` já é dependência (`components/pwa/abrir-no-celular.tsx`).
- **Histórico de acesso:** `registrarAcessoUploads` com `OrigemEvento = "interno" | "link_publico" | "portal"`.
- **Regra do cliente inativo** (decisão registrada): cliente inativo fica fora do portal e do link de arquivos.

## 6. Design

### 6.1 Configuração

`ConfigSistema` chave `arquivos.qrPrancha`:

```ts
{ ativo: boolean;        // padrão false
  marcador: string;      // padrão "QR-SENAHUB"
  tamanhoMm: number;     // lado do QR impresso, padrão 25, faixa 15–40
}
```

Tela em Configurações: página nova **"QR na prancha"** (`/configuracoes/qr-prancha`), com a mesma
permissão das outras páginas de Configurações ligadas a arquivos (o builder confere qual é).
Conteúdo:
- interruptor Ligado/Desligado, marcador, tamanho;
- instrução para o carimbo (seção 6.3);
- **Testar:** escolher uma prancha PDF (qualquer revisão, função ligada ou não) e ver/baixar a cópia
  carimbada, com o resultado da busca do marcador ("marcador encontrado na página 1" / "não encontrado").
  É assim que a equipe valida o carimbo novo antes de ligar.

Desligado = nenhuma cópia nova sai com QR **e** a página do QR responde "indisponível" (ver 6.5).
*(Chamada do builder: desligar existe também para conter vazamento, então os QRs já impressos param
junto. O dono pode preferir que eles continuem funcionando.)*

### 6.2 Identidade do QR

Model novo `QrPrancha`:
- `documentoId` único, FK `DocumentoDisciplina` (`onDelete: Cascade`);
- `codigo` único, 10 caracteres de um alfabeto sem ambíguos (sem 0/O/1/I/L), aleatório;
- `createdAt`.

Criado na primeira vez que uma cópia carimbada da prancha é gerada (inclusive no Testar). Corrida de
dois downloads simultâneos: `upsert`/P2002 tratado como sucesso, os dois usam o mesmo código.

URL no QR: `${APP_URL}/q/<codigo>/<numeroDaRevisao>` (ex.: `/q/7KX2M9PQRT/3`). O número da revisão
impressa vai na URL para a página saber qual folha foi lida. É `DocumentoRevisao.numero` cru (começa em
1); a página mostra o rótulo (`rotuloRevisao`, 1 = R00). Basta o número: revisão liberada não recebe
versão nova em nenhum dos fluxos. **O formato da URL é definitivo** — QR impresso nunca muda.

**Documento fundido** (M4: o absorvido vira apelido com `substituidoPorId`): a página segue o apelido
até o documento canônico (`resolverDocumentoCanonico`). Como a numeração do absorvido pode não bater
com a do canônico, a página **não** dá veredito Vigente/Substituída para QR de documento absorvido:
mostra neutro "Revisão vigente para obra: R04 — confira com a sua folha" e o PDF vigente.
*(Chamada do builder.)*

### 6.3 Marcador no carimbo

- O projetista desenha no carimbo um quadrado vazio do tamanho configurado e escreve dentro, centrado, o
  texto do marcador (`QR-SENAHUB`), numa linha só.
- **O texto precisa sair como texto no PDF**: fonte TrueType (ex.: Arial), não SHX. Texto SHX vira
  traço na plotagem e o sistema não acha o marcador. A instrução da tela diz isso.
- Busca: em cada página, itens de texto cujo conteúdo, sem espaços e sem caixa, é igual ao marcador.
  Página sem marcador fica como está. PDF sem nenhum marcador sai **original, sem QR**.

### 6.4 Carimbar (servidor)

Módulo novo `modules/uploads/qr-prancha/`:
- `localizar.ts` (puro): itens de texto → posições do marcador no espaço visual.
- `desenho.ts` (puro): posição visual + tamanho + rotação da página → retângulo no espaço do PDF,
  usando `pendencias/carimbo/coords.ts`.
- `carimbar.ts` (server-only): lê o PDF, acha o marcador, cobre o texto do marcador com um retângulo
  branco e desenha o QR (módulos como retângulos vetoriais, correção de erro `M`, zona branca de 2
  módulos dentro do quadrado), em pé na orientação visual da página.
- `servir.ts` (server-only): `pdfParaServir(upload)` → caminho a servir (cópia carimbada ou original)
  + se o QR entrou. Regras, nesta ordem:
  1. função desligada, arquivo não é PDF, ou a revisão do upload não é a `revisaoLiberadaObraId` do
     documento, ou o upload foi substituído → original;
  2. cópia em cache existe → cópia;
  3. carimbar; marcador não encontrado → original (guarda essa resposta no cache para não reler);
  4. qualquer erro, ou arquivo acima do limite de tamanho → original, com log.

**Cache:** arquivo no storage, ao lado do upload, numa subpasta `QR/`, com nome derivado de
`uploadId + codigo + revisao + marcador + tamanhoMm + versaoDoAlgoritmo`. Mudou qualquer parte (inclusive
a configuração), o nome muda e a cópia velha não é mais usada. Grava em arquivo temporário e renomeia.
Caminho sempre por `resolverCaminho`.

**Onde entra:** as quatro rotas da seção 5 (arquivo e `.zip`, link público e portal) passam a chamar
`pdfParaServir` antes de abrir o stream. `Content-Length` vem do arquivo servido. O resto da rota
(acesso, bloqueio, auditoria, histórico) não muda.

### 6.5 Página do QR — `/q/[codigo]/[revisao]`

Pública, fora do `(dashboard)`, mesmo molde das páginas `/p/...`. Pensada para celular. O acesso ao
arquivo reaproveita o recorte da conta de obra (`alcanceDaObra(projeto)` + `uploadLiberadoNoAlcance`),
que já cobre "só validado". `Projeto.clienteId` é obrigatório, então todo projeto tem cliente para a
regra do inativo. Origem `qr_prancha` no histórico não pede migração (`origem` é texto).

Mostra: logo da empresa, projeto (código e nome), prancha (código, título), e um destes estados:

| Estado | Quando | O que aparece | Arquivo |
|---|---|---|---|
| Vigente | revisão da URL = revisão liberada para obra | selo verde "Esta folha é a revisão vigente para obra (R03, liberada em dd/mm/aaaa)" | Abrir PDF · Baixar |
| Substituída | revisão da URL ≠ revisão liberada | selo vermelho "Esta folha foi substituída. Vigente: R04, liberada em dd/mm/aaaa" | Abrir PDF vigente · Baixar |
| Não liberada | documento sem revisão liberada para obra | selo amarelo "Esta prancha não está liberada para obra no momento. Fale com a coordenação do projeto." | nenhum |
| Bloqueada | revisão vigente com bloqueio de download | estado vigente/substituída, mais "Download suspenso. Fale com a coordenação." | nenhum |
| Indisponível | código inexistente, função desligada, cliente do projeto inativo, documento na lixeira | "QR indisponível." (sem dizer o motivo) | nenhum |

O PDF servido pela página passa por `pdfParaServir`: quem repassa o arquivo baixado repassa também o QR.

Abaixo, quando o projeto tem modelo 3D no portal (`modelosDoPortal`), um link **"Ver modelo 3D (entrar
no portal)"** para `/portal/[projetoId]/modelo`. Sem login, o portal pede login. Nada do 3D é servido
pela página. *(Chamada do builder; o dono pode tirar.)*

Rota de arquivo da página: `/api/q/[codigo]/arquivo?disposition=inline|attachment`, sempre a revisão
vigente (nunca a da URL), com as mesmas recusas da tabela.

Registro: `logAudit` (`acao: "download-qr-prancha"`) e `registrarAcessoUploads` com origem nova
`qr_prancha` (somar a `OrigemEvento` e ao rótulo do histórico).

### 6.6 Download "com QR" da equipe

O download interno continua servindo o original. No menu da prancha (descritor ADR-0002 do documento)
entra **"Baixar com QR"**, só quando a função está ligada, o arquivo é PDF e a revisão é a liberada para
obra. Rota interna com o mesmo acesso do download interno atual. Se o marcador não for encontrado, baixa o
original e a tela avisa "Carimbo sem o marcador QR-SENAHUB: baixado sem QR".

## 7. Limitações aceitas

- **Assinatura digital:** a cópia carimbada perde a validade de uma assinatura digital do PDF. O original
  guardado continua assinado. A fase 2 (QR antes da plotagem) resolve, se for preciso.
- **Aprovação formal de entrega** (`portal/aprovacao-entrega`, decisão do dono 2026-12-06, opção A): a
  impressão digital registrada continua sendo a do arquivo ORIGINAL guardado (`hashSha256`), mesmo que o
  cliente tenha revisado a cópia com QR. O comprovante e o texto da tela passam a dizer "impressão digital
  do arquivo original" (ajustar também `docs/manual/` onde fala disso). Nenhuma exceção nas rotas.
- Quem tem a foto do QR abre o PDF vigente enquanto a função estiver ligada e o cliente ativo. Foi decidido
  assim (decisão 2). Não há revogação por prancha na v1.
- O primeiro download de um PDF grande demora mais (carimbo + cache). O builder pode adiantar o carimbo
  num job na liberação para obra, se medir necessidade.

## 8. Deixado para o builder

- Permissão exata da página de Configurações (seguir as páginas vizinhas).
- Limite de tamanho do PDF para carimbar (o `pdf-lib` carrega o arquivo inteiro na memória).
- Limpeza das cópias velhas do cache (job ou ao gerar a nova).
- Texto pequeno ao lado do QR (ex.: "Confira a revisão vigente"), se couber no quadrado.
- Layout da página `/q/...` dentro do design system.

## 9. Verificação

- Testes puros: `localizar.ts` (marcador partido, caixa, espaços, várias ocorrências), `desenho.ts` (páginas
  `/Rotate` 0/90/180/270), regra de estado da página, regra de `pdfParaServir`.
- Smoke `smoke:qr-prancha`: desligado não carimba; ligado carimba só a revisão liberada; sem marcador =
  original; cache reaproveitado e trocado ao mudar a configuração; página nos cinco estados; cliente
  inativo; bloqueio de download; `.zip` com cópias carimbadas; corrida de dois downloads = um código.
- Em tela: prancha real com o marcador, lida com celular no QR impresso em A1 e A3.
