# Gerador de pranchas de formas a partir do TQS

Data: 2026-12-25. **Aprovado pelo dono em 2026-12-25.** Parte da especificação do dono "Gerador de pranchas de formas no SENAHub: especificação da versão 1" (mesma data)
e a corrige onde os testes ou as decisões seguintes mudaram algo (§14).

Marcação usada no texto: **[dono]** = decidido pelo dono; **[proposta]** = decisão de quem escreveu, que o dono pode trocar na
aprovação deste documento; **[medido]** = resultado de teste em cópia de modelo real.

## 1. Por quê

As pranchas de formas são desenhadas à mão a partir de um modelo que já tem toda a geometria. O escritório quer que o SENAHub
desenhe o que está no modelo do TQS, no padrão da Sena, por regras fixas e sem IA, e que o engenheiro gaste o tempo dele
conferindo e aprovando. O ponto de partida é um protótipo em Python que gerou as seis folhas do Lote 39 (projeto 260050), mas com
cotas, cortes e notas digitados para aquela obra.

## 2. Metas da versão 1

- Ler o **backup do modelo TQS que já está no projeto** e gerar as pranchas de formas, locação e quadros em DXF, DWG e PDF.
- Desenhar qualquer edifício do escritório sem mexer no programa: posição de cotas e rótulos calculada, não digitada.
- Escolher folha e escala sozinho, com a pessoa podendo trocar (§7).
- Cortes: a pessoa marca a linha na planta e o sistema desenha o corte.
- Notas padrão vindas de uma biblioteca com versões.
- O engenheiro confere, ajusta e aprova. Só a aprovação leva arquivos para Documentos.
- Mesmos dados, mesmo desenho.

## 3. Fora da versão 1

| Item | Quando |
| --- | --- |
| Vistas 3D de elementos e pavimentos, biblioteca de detalhes, plano de corte escolhido no 3D | versão 2 |
| Comparar com a revisão anterior e marcar o que mudou com nuvem de revisão | versão 2 |
| Pranchas de armação | versão 3, depois de um teste de leitura próprio (a armação não foi testada) |
| Quadro e detalhe de blocos, estacas e tubulões | depois (§9.3 diz o que acontece com eles na versão 1) |
| Detalhe de escada, piscina e reservatório (na planta entra só o contorno) | depois |
| Reprocessar o modelo no servidor a partir de um `.tqs` | depois, se testado com a licença |
| IFC da arquitetura como referência de fundo | depois |

## 4. O que faria isto falhar mesmo funcionando

- Um elemento do modelo sumir do desenho sem aviso.
- Um dado digitado em código passar por dado do modelo (fck, cobrimento, tipo de laje).
- Arquivo ir para Documentos sem a aprovação registrada do engenheiro.
- Uma prancha emitida mudar porque alguém mexeu na biblioteca ou no padrão.
- O engenheiro refazer os ajustes a cada backup novo.
- Prancha pronta que o resto do SENAHub não consegue publicar.

## 5. Caminhos considerados

| Caminho | A favor | Contra |
| --- | --- | --- |
| **A. TQS no servidor, lendo o backup do projeto** (escolhido) | Ninguém instala nada; a origem é o arquivo que o projetista já é obrigado a manter; tudo fica registrado no projeto | Depende de o TQS funcionar no servidor, sob a conta do serviço |
| B. Extrator pequeno na máquina do engenheiro, que envia só o modelo lido | Não precisa de TQS no servidor | Programa para instalar e atualizar em cada máquina; o modelo enviado pode não ser o do backup |
| C. Tudo na máquina do engenheiro, SENAHub só recebe as pranchas | Menos trabalho no servidor | Sem prévia nem ajustes na tela, sem controle da versão usada |

**[dono]** Caminho A; instalar o TQS no servidor é simples. O caminho B fica como reserva e só é construído se a etapa 0 (§13)
mostrar que o servidor não lê os modelos. Para isso a leitura termina sempre no mesmo **modelo neutro** (§6.2): trocar quem lê não
muda o restante.

## 6. Como funciona

```
Backup (pacote B)  →  extrair  →  ler (TQS)  →  modelo neutro  →  validar
                                                                     ↓
Documentos  ←  aprovar  ←  conferir e ajustar  ←  rascunho  ←  compor e desenhar
```

### 6.1 Entrada

- **[dono]** O sistema procura o backup do modelo no pacote B da disciplina Estrutural e mostra arquivo, data e autor. A pessoa
  confirma ou escolhe outro. Sem backup, envia ali mesmo: o arquivo entra pelo envio normal (`/api/uploads`, pacote B, até 1,5 GB) e
  vale como o backup obrigatório. Não existe um segundo lugar para guardar modelos.
- **[dono]** `.rar` e `.zip` da pasta processada geram prancha. `.tqs` continua aceito como backup, mas não gera: a tela explica que
  falta a pasta processada e como enviar. **[medido]** O `.TQS` testado não traz o `.E3D`.
- Um arquivo com vários edifícios (há casos reais): a tela pergunta qual. O edifício é a pasta com `EDIFICIO.BDE`; o modelo é o
  `ESPACIAL\<nome do edifício>.E3D`. Uma mesma pasta pode ter outros `.E3D` (cópias antigas ou de outro edifício): eles são ignorados.
- **Extração:** `tar.exe` do Windows, que lê `.rar` e `.zip` **[medido]**, numa pasta temporária apagada no fim. Antes de extrair, lista
  o conteúdo e recusa caminho absoluto, `..` e atalhos. Extrai só `.E3D`, `.LDF`, `.LST`, `.DAT`, `.XML`, `.PAV` e `.BDE`. Teto de
  6 GB extraídos **[proposta]**. Nada do conteúdo é executado. Arquivo com senha, corrompido ou em partes vira frase clara.

### 6.2 Leitura e modelo neutro

A leitura usa o pacote Python oficial do TQS: `TQSM3d.Model3D().file.ReadFileE3D(caminho)`, que lê sem abrir o modelo **[medido: 5 de 5
edifícios, versões 23.4 e 24.1]**. Nunca chama `Save` nem `OpenModel`. As listagens completam:

| Origem | Fornece |
| --- | --- |
| `.E3D` | contorno, nível, altura, tipo, nome e pavimento de cada elemento |
| `.LDF` de cada pavimento | seção declarada, rebaixo, ângulo, tipo de laje, lista de elementos |
| `GREFOR.LST` de cada pavimento | fck **[medido: presente nos 5]** |
| `.LST` de vigas e pilares | cobrimentos **[medido: presente nos 5]** |
| `.LST` do pavimento | áreas, para conferência |
| `FUNDAC\S0001.DAT` | sapatas (ausente no 418) |
| `ESTRUTURAL.XML` | fck e cobrimento por elemento, quando existe (2 de 101 pastas em `D:\TQS`) |

O fck e os cobrimentos vêm **das listagens**; o XML, quando existe, só confere. Valor que não for achado, ou que aparecer diferente no
mesmo tipo de elemento, é informado pelo engenheiro na tela e fica marcado como "informado por".

O modelo neutro é um JSON com número de versão do formato: edifício, versão do TQS, data de processamento, pavimentos (nome, nível,
repetições), elementos (nome, tipo, pavimento, seção, níveis, contorno em planta com vazios, sólido por faces, dados das listagens) e materiais.
**[dono]** Ele é lido uma vez e dele saem planta, corte, quadros e, na versão 2, as vistas 3D. O desenho nunca lê arquivo do TQS.

Lições da leitura que viram teste automático: arcos (terceiro valor de `ReadVertex`) precisam ser discretizados, senão some pilar
circular; laje nervurada vem em dois sólidos de mesmo nome (capa e nervuras); peças de encontro de vigas têm a altura da outra viga e
não ganham rótulo próprio; "segue, morre, nasce" decide-se pelo nível, não pelo pavimento seguinte.

### 6.3 Composição e desenho

- **[dono]** Uma prancha é um **conjunto de vistas**. Cada vista tem tipo, escala, lugar na folha e dados. Ferramenta nova entra como
  tipo de vista novo. Tipos da versão 1: `planta_formas`, `planta_locacao`, `corte`, `quadro`, `notas`, `legenda`, `mapa_chave`.
- Cada prancha tem uma **chave de papel** (tipo + pavimento, ou nome do corte, + trecho), e é ela, não o código, que liga a prancha ao
  documento, às escolhas e às gerações seguintes.
- A pessoa pode juntar pavimentos numa folha, ou mandar uma vista para outra folha, desde que caibam (o Lote 39 traz Coberta e Ático
  juntos) **[proposta]**.
- **Cortes [proposta]:** seguem as folhas entregues do Lote 39. O que a linha atravessa sai cortado e hachurado, inclusive escada, piscina e
  reservatório; o que está atrás sai em linha fina até o apoio seguinte, com profundidade ajustável. Cotas: níveis dos pavimentos, altura de
  vigas e lajes, vãos entre apoios. Nomes nos elementos cortados.
- Conjunto padrão **[proposta]**: locação com quadros de pilares e sapatas; uma folha por pavimento (pavimento repetido = uma folha, com
  os níveis de todos); cortes, se houver linha marcada; quadros de vigas, lajes e quantitativos, no espaço livre das folhas ou em folha própria.
- Convenções da planta, layers, penas e textos: as da especificação original (seção "Padrão de desenho").
- Colocação automática **[medido em 10 plantas de 5 edifícios]**: cadeias de cotas pelos eixos e grupos de laje, rótulos pelo menor
  custo de colisão. O que não couber sem sobreposição vira aviso com o nome do elemento, nunca some.
- Defeitos conhecidos do teste que a versão 1 corrige: cota cruzando viga inclinada em diagonal; cota em cima do rótulo em laje
  estreita (usar linha de chamada); pilar distante que pertence a outro pavimento; laje sem viga em volta cotada por uma cadeia longa.
- Viga de altura variável (rampa) sem seção no `.LDF`: rótulo com as duas alturas lidas do sólido.

### 6.4 Saída

- **DXF** (ezdxf), com CTB, layers e carimbo em bloco com atributos.
- **DWG**, convertido do DXF pelo ODA File Converter que o SENAHub já usa. **Entra na versão 1 por necessidade:** o tipo `DET` exige DWG e
  PDF para publicar na configuração de partida (conferido também no banco de desenvolvimento; não em produção), então DXF e PDF sozinhos parariam em Documentos. **[medido]** As seis folhas do Lote 39
  foram a DWG e voltaram pelo ODA em 2 s com entidades, textos, atributos, cotas, papel e CTB iguais. Falta abrir no AutoCAD.
- **PDF** no tamanho da folha, uma página, com **texto de verdade**. **[medido]** O PDF do protótipo não tem nenhum texto extraível, e
  sem isso o "Enviar para análise" não lê código, revisão e quadro de revisão do carimbo, e o QR não acha o lugar dele. O carimbo leva o
  marcador `QR-SENAHUB`.
- Determinismo: duas gerações com os mesmos dados têm as mesmas entidades, na mesma ordem, com os mesmos valores. Data de criação e
  identificadores internos do arquivo não contam.

## 7. Folha e escala

**[dono]** Ordem, por prancha de planta, na primeira em que couber:

1. A1 1:50
2. A1 1:75
3. A1L 1:50
4. A1L 1:75
5. A0 1:50
6. A0 1:75
7. 1:100 na menor folha que couber (A1, A1L, A0)
8. Dividir em **trechos**, cada folha com um mapa-chave que mostra todos os trechos e destaca o dela

A1L = largura da A0 e altura da A1 (1189 × 594 mm), para plotar no plotter de A1.

- "Couber" conta a planta com suas cotas, sem invadir carimbo, notas e legenda. A área útil pode ser em L em volta do carimbo.
- Divisão **[proposta]**: usa a primeira opção de 1 a 6 que resolva em até 4 trechos; se nenhuma, a de menos trechos. A linha de divisão
  passa por lajes, não ao longo de viga ou pilar, e os trechos se sobrepõem o bastante para nenhum elemento ficar sem rótulo e cota.
- A pessoa pode trocar folha e escala de cada prancha. A escolha fica salva; se um backup novo não couber mais nela, avisa e volta para a
  ordem automática.
- Cortes: 1:50, ou a escala da planta quando não couberem. Quadros não têm escala.
- A1L entra no catálogo de folhas e na leitura de tamanho do papel (`tamanho-papel.ts`), que hoje só conhecem A0 a A4.

## 8. Escolhas do engenheiro

**[dono]** Ficam guardadas à parte do desenho e sobrevivem a um backup novo. Cada escolha aponta para o elemento pelo **nome e pavimento**, nunca
por coordenada solta. Junto vai a posição que o elemento tinha: se o nome continua mas o elemento está em outro lugar (o TQS renumerou), a
escolha **não** é reaplicada sozinha e entra na lista de referências perdidas:

- folha e escala por prancha;
- rótulo movido (elemento + deslocamento em mm de papel);
- linha de cota movida, removida ou acrescentada (elementos que ela cota + afastamento);
- linha de corte (nome do corte, elementos ou faces de apoio mais próximas, sentido do olhar);
- notas usadas em cada prancha, e nota própria da obra;
- **origem das coordenadas da locação [dono]**: um canto de pilar ou um ponto do modelo, escolhido na tela e impresso na prancha;
- fck, cobrimento e outros valores informados;
- código, assunto e descrição da revisão.

Quando o modelo muda, o sistema reaplica o que ainda serve e **lista o que perdeu a referência** ("rótulo da V12 do Térreo: a viga não
existe mais"). A pessoa descarta ou refaz; nada é descartado em silêncio.

Duas pessoas ajustando ao mesmo tempo: trava por versão, como nos Estudos. Quem gravar depois recebe o aviso para recarregar.

## 9. Validações

Três resultados: **erro** bloqueia o conjunto; **erro da prancha** bloqueia só aquela folha; **aviso** exige "ciente", com nome e data. O ciente vale
para aquele estado do alerta: mudou o valor, pede de novo.

### 9.1 Sobre o backup

| Verificação | Resultado |
| --- | --- |
| Falta `.E3D`, `.LDF` ou `GREFOR.LST`, ou arquivo ilegível | erro |
| Versão do TQS que não foi testada | erro, com a versão na frase |
| **Backup misturado**: 3D e listagens de processamentos diferentes | erro **[dono]** |
| Área do pavimento difere mais de 1% da listagem | erro |
| Seção do contorno difere da seção declarada | erro |

**Backup misturado.** A data sozinha não decide: em modelos corretos as listagens saem minutos depois do 3D. A regra compara, por pavimento,
os nomes e a quantidade de pilares, vigas e lajes do `.E3D` com os do `.LDF`. Diferenças legítimas conhecidas ficam fora da conta: vigas de
escada e auxiliares (`VT…` no 3D, `V80xx` na listagem) e pilares que nascem no pavimento de cima. A tela lista as diferenças e pede para
reprocessar no TQS e enviar de novo. Casos de teste: 418 e 2501 têm de bloquear; 2579, Lote 39 e João Aldeia têm de passar.

### 9.2 Sobre o desenho

| Verificação | Resultado |
| --- | --- |
| Elementos do modelo × elementos desenhados e rotulados não batem | erro da prancha, com os nomes |
| Elemento com vértice a mais de 1 cm do modelo | erro da prancha |
| Texto sobreposto a outro texto | aviso, com os nomes |
| fck ou cobrimento não encontrado | erro até ser informado |
| Escolha que perdeu a referência | aviso |

### 9.3 Sobre o projeto

| Verificação | Resultado |
| --- | --- |
| Pilar do primeiro lance sem fundação | erro da prancha de locação |
| Origem das coordenadas não escolhida, ou o pilar de origem sumiu ou mudou de lugar | erro da prancha de locação |
| Fundação em bloco, estaca ou tubulão | contorno desenhado, sem quadro, com aviso |
| Laje com altura diferente das outras do mesmo tipo | aviso |
| Espelhos diferentes no mesmo lance de escada | aviso |
| Cobrimento abaixo do mínimo da classe de agressividade informada | aviso |

Os cinco primeiros itens de 9.1 e a contagem de 9.2 são o núcleo e não podem ser adiados.

## 10. Telas

Aba **Pranchas** no projeto (`/projetos/[id]/pranchas`), só quando existe disciplina Estrutural (código `EST` do catálogo) e a pessoa tem
permissão **[proposta]**. Com mais de um edifício, um seletor no topo.

1. **Modelo.** Backup em uso, com data, autor e "Trocar". Depois da leitura: versão do TQS, data de processamento, pavimentos com
   níveis e a contagem de pilares, vigas, lajes e sapatas. Backup mais novo no projeto: faixa "Há um backup mais novo", com botão.
2. **Alertas.** Erros e avisos, com o elemento e o que fazer. "Ciente" por aviso.
3. **Pranchas.** Lista das folhas (código, assunto, folha, escala, situação) e a prévia da folha escolhida.
4. **Conferência.** "Gerar" roda em segundo plano e avisa no sino. O PDF abre no visualizador que já existe. "Aprovar" por folha ou todas.

```
Pranchas · Bloco A                             [Trocar modelo] [Gerar]
Modelo: 260050-bloco-a.rar · 23/12 15:02 · enviado por Fulano · TQS 24.1
┌ Pranchas ──────────────┐ ┌ Prévia ────────────────────────────────┐
│ 4001 Locação   A1 1:50 │ │                                         │
│ 4002 Térreo    A1 1:50 │ │        planta com rótulos e cotas       │
│ 4003 Superior  A1 1:75 │ │        que se arrastam                  │
│ 4004 Cortes    A1 1:50 │ │                                         │
└────────────────────────┘ └─ [+ Cota] [+ Corte] [Notas] [Folha…] ───┘
2 avisos sem ciente                                         [Aprovar]
```

A prévia é um SVG gerado pelo mesmo motor do desenho, em que cada rótulo, cota e linha de corte tem um identificador. O navegador só arrasta
e envia o ajuste; quem recalcula é o servidor. Assim não existe um segundo desenho para divergir do primeiro.

**Dados do carimbo.** Projeto, cliente, endereço e fase vêm do cadastro. Responsável técnico, validado e desenhado são escolhidos entre as
pessoas e lembrados por projeto.

**Código [proposta].** Sugerido pelo padrão e pela versão de nomenclatura do projeto (`resolverNomenclatura`), e trocável por prancha antes
da primeira aprovação:

| Vista principal | Tipo na v1 | Tipo na v2 |
| --- | --- | --- |
| Formas e locação | DET | PLB |
| Cortes e quadros | DET | DET |

As siglas `FOR`, `FUN` e `COR`, usadas nas folhas do Lote 39, não são tipos do catálogo; se o escritório as quiser, cria em Configurações e
escolhe ali. Disciplina: `EST`, trocável pela sub-disciplina (`CON`) quando a versão a tiver. Tudo, inclusive a locação, entra no card
Estrutural, como no Lote 39, mesmo que o projeto tenha o card Fundação. Número: o primeiro livre entre os documentos da disciplina, a partir do
bloco dela na v1 (4001) e de 001 na v2; é preciso criar essa função, que hoje não existe.

O código não muda depois da primeira aprovação. Pavimento novo recebe o próximo número livre, sem renumerar os outros. Pavimento renomeado: a
tela pergunta se é o mesmo. Prancha dividida em trechos: o primeiro fica com o código, os outros recebem números novos. Prancha que
deixou de existir: a tela avisa e o documento fica como está em Documentos; arquivar é decisão da pessoa.

**Configurações → Pranchas.** Padrão gráfico (carimbo, layers, CTB) e notas padrão.

## 11. Encaixe no SENAHub

### 11.1 O que se reaproveita

| Preciso de | Já existe |
| --- | --- |
| Fila, processo filho, trava de "uma geração viva", liberar geração travada | `coordenacao/federado/` (copiar o padrão) |
| Envio do backup em partes, limite de 1,5 GB | `/api/uploads` e `/api/uploads/chunk` |
| DXF ↔ DWG | ODA, em `modules/dwg/` (hoje só DWG → DXF; falta o sentido inverso) |
| Revisão, versão, análise, publicação, liberação para obra | `uploads/ciclo/` sem mudança de regra |
| Leitura do carimbo, QR, tamanho do papel | já rodam sobre o PDF enviado |
| Código do documento | `uploads/nomenclatura/` |

### 11.2 Aprovar

**[dono]** Nada vai para Documentos antes da aprovação do engenheiro. Ao aprovar, PDF, DWG e DXF da prancha entram **na mesma revisão em andamento** do
documento, pelo mesmo caminho do envio manual. Daí em diante segue o ciclo de sempre: enviar para análise, publicar, liberar. Aprovar no
gerador **não publica** **[proposta]**: são duas responsabilidades, e o ciclo já tem a dele.

- Destino da revisão pela regra que existe (`destinoNoCiclo`): documento novo nasce R00; em andamento recebe versão nova; publicada abre a
  próxima; **em análise recusa**, com a mesma frase.
- A revisão impressa no carimbo é decidida ao gerar. Se mudou até a aprovação, a folha pede nova geração em vez de sair com número errado.
- Da R01 em diante a descrição da revisão é obrigatória na geração e entra no quadro de revisão do carimbo, com as anteriores.
- Folha sem mudança no desenho desde a última enviada (comparação sem o carimbo) aparece como "sem mudança" e não entra na aprovação em
  lote, para não criar revisão idêntica.
- Falha no meio: ou os três arquivos da prancha entram, ou nenhum. Aprovar duas vezes ao mesmo tempo = uma aprovação.

Hoje a gravação do envio está dentro da rota (`persistir`, em `src/app/api/uploads/route.ts`). Ela precisa sair para um serviço usado pela rota e
pela aprovação, **sem mudar o comportamento da rota**. O `autoStore` das ferramentas não serve: grava sem documento nem revisão.

### 11.3 Permissões **[proposta]**

| Ação | Quem |
| --- | --- |
| Ver a aba e as pranchas geradas | interno que vê os arquivos da disciplina, com `pranchas:gerar` ou `pranchas:aprovar` |
| Ler modelo, ajustar, gerar | `pranchas:gerar` + a regra de envio de hoje (responsável da disciplina ou quem atua em disciplina alheia, com `arquivos:enviar`) |
| Aprovar | `pranchas:aprovar` + a mesma regra de envio. Quem gerou pode aprovar, se tiver a permissão. **[dono]** Não precisa ser o responsável técnico impresso no carimbo; o sistema registra quem aprovou |
| Padrão gráfico e notas | `pranchas:padrao` |

As permissões nascem sem ninguém além do superusuário; o dono concede em Configurações.

### 11.4 Dados novos

Nenhuma tabela de Documentos é duplicada; estas guardam só o que ainda não existe:

| Registro | Conteúdo |
| --- | --- |
| Leitura do modelo | upload de origem e hash, edifício, versão e data do TQS, caminho do modelo neutro, resumo, situação, erro. Reaproveitada se o mesmo arquivo e edifício já foram lidos pela mesma versão do leitor |
| Plano de pranchas | um por disciplina e edifício: as escolhas do §8, com `versao` |
| Geração | leitura usada, cópia do plano, versão do programa e do padrão, situação, erro, autor. Uma viva por plano (índice parcial) |
| Prancha gerada | código, assunto, folha, escala, vistas, versões das notas, impressão digital do desenho, arquivos, revisão impressa, quem aprovou e quando, uploads criados |
| Alerta com ciência | regra, elemento, assinatura do estado, quem e quando |
| Padrão gráfico e nota | versões que nunca se editam: mudar cria outra |

**[dono]** Cada prancha registra a versão do padrão e de cada nota que usou, e a biblioteca nunca muda prancha emitida. Uma geração nova oferece as
versões novas; não troca sozinha. Notas aceitam campos como `{fck}` e `{cobrimento_vigas}`, preenchidos pelo modelo; campo sem valor bloqueia.

Rascunhos não aprovados são apagados depois de 90 dias; os aprovados ficam em Documentos, e a leitura e o plano continuam **[proposta]**.

### 11.5 Processo Python

Um pacote Python na raiz do repositório, `servicos/pranchas/`, chamado como processo filho pelo job, com um manifesto JSON e uma linha JSON
de resposta. São dois ambientes: o **leitor** usa o Python e o pacote do TQS; o **desenho** usa um ambiente próprio com `ezdxf`, `shapely` e `numpy`
em versões fixas, e não depende do TQS. Uma leitura ou geração por vez, prazo de 10 min, frase nossa na tela e o detalhe técnico só no log.
Variáveis novas no `.env`: caminho do Python do desenho e do TQS. Sem elas, a aba explica que falta configurar. Jobs só rodam em
`dev:server` e em produção.

Do protótipo: aproveitar as regras de `plan.py`, a folha e o carimbo de `lib.py`, a função `section` de `secs.py` e a pasta `padrao/`. Descartar
`e4.py` e `model.py` (substituídos pela leitura oficial) e reescrever `main.py`.

## 12. Aceite

Edifícios de teste, sempre em cópia; os originais nunca são alterados. As cópias ficam numa pasta fora do repositório, apontada por variável de
ambiente do teste. Há várias versões de alguns deles, então valem estas (início do MD5 do `.E3D`):

| Nome | Pasta | `.E3D` |
| --- | --- | --- |
| 2501 | `C:\TQS\2501_UNI_FIEMG_JOAO_MONLEVADE_NOVO-10-25` | `3aeb59a6` |
| 2579 | `C:\TQS\2579 escola benjamin orobó` | `2e4d7d97` |
| 418 | `C:\TQS\418 - EREF MONSENHOR JOSÉ ELIAS DE ALMEIDA` | `c30a8ba2` |
| Lote 39 | `D:\TQS\CONDOMÍNIO TROPICAL VILLAGE- LOTE 39` (a de fora; há uma cópia antiga dentro dela) | `dc489222` |
| João Aldeia | `C:\TQS\res joao aldeia` (a de `D:` é outra versão) | `8a856b07` |

- [ ] Os cinco são lidos, no servidor, pela conta em que o SENAHub roda.
- [ ] 418 e 2501 bloqueiam por backup misturado. 2579, Lote 39 e João Aldeia geram sem mexer no programa. Para testar o desenho, 418 e 2501
      rodam também com a trava desligada, só no teste automático.
- [ ] Todo pilar, viga, laje e sapata do modelo aparece com nome na planta e no quadro.
- [ ] Os três cortes do Lote 39 saem equivalentes aos entregues, e um corte em cada outro edifício é conferido pelo engenheiro.
- [ ] Nenhum vértice a mais de 1 cm do modelo; nas plantas com forma do TQS convertível, também a no máximo 1 cm dela.
- [ ] Duas gerações iguais têm as mesmas entidades.
- [ ] DXF e DWG abrem no AutoCAD sem recuperação e plotam com o CTB, em A1, A1L e A0.
- [ ] O PDF passa pelo "Enviar para análise" com código, revisão e descrição lidos do carimbo, e recebe o QR.
- [ ] Uma prancha aprovada no gerador é publicada em Documentos sem arquivo enviado à mão.
- [ ] Um backup novo reaplica os ajustes e lista os que perderam a referência.
- [ ] Mudar uma nota na biblioteca não muda prancha já gerada.
- [ ] Planta forçada a não caber sai em trechos com mapa-chave, sem elemento de fora.
- [ ] Uma pessoa ajusta e aprova um projeto do porte do Lote 39 em até 1 hora.

## 13. Ordem e riscos

| Etapa | Entrega | Para seguir |
| --- | --- | --- |
| 0. Servidor | TQS instalado; os cinco modelos lidos pelo serviço; `.rar` extraído lá; uma folha aberta e plotada no AutoCAD | se a leitura falhar, caminho B (§5) antes de qualquer tela |
| 1. Motor | leitura, modelo neutro, validações, plantas, folha e escala, locação, quadros, cortes, DXF, DWG e PDF; testes nos cinco | o engenheiro confere os PDFs |
| 2. Tela | backup, alertas, prévia, ajustes, carimbo, geração em fila | |
| 3. Documentos | aprovação e entrada na revisão | |
| 4. Biblioteca | padrão e notas com versões, em Configurações | |
| 5. Piloto | um projeto novo, em paralelo ao processo atual | |

| Risco | Resposta |
| --- | --- |
| TQS não roda sob a conta do serviço, ou exige licença ligada à máquina | é a etapa 0; reserva: caminho B |
| O TQS do servidor fica mais velho que o dos projetistas | versão não testada bloqueia com a frase; atualizar o servidor faz parte da troca de versão |
| `.rar` não abre no Windows do servidor | conferir na etapa 0; reserva: UnRAR |
| Planta densa ilegível | aviso de sobreposição e ajuste na prévia |
| Confiança demais no automático | aprovação obrigatória e contagem modelo × desenho |

Ainda **não testado**: locação, cortes e escadas fora do Lote 39; A1L, A0 e trechos; laje com cubeta; pavimento repetido; leitura no servidor. Cada um
ganha teste na etapa 1 antes de a tela depender dele.

## 14. O que muda em relação à especificação original

| Original | Agora |
| --- | --- |
| Enviar um .zip na tela do gerador | usar o backup que já está no projeto |
| Só A1 em 1:50 | A1, A1L, A0; 1:50, 1:75, 1:100; trechos com mapa-chave |
| Cortes fora da versão 1 | dentro, por linha marcada na planta |
| Saída DXF e PDF | também DWG, exigido para publicar |
| fck e cobrimento do `ESTRUTURAL.XML` | das listagens; o XML quase nunca existe |
| Arquivos processados em datas diferentes: aviso | backup misturado: erro |
| Aprovar cria uma revisão R00, R01… | aprovar entra na revisão em andamento; a revisão só avança pelo ciclo que já existe |

## 15. Fica para quem constrói

Nomes de tabelas, colunas, rotas e arquivos; formato interno do JSON; algoritmo de colocação e de escolha da linha de divisão; biblioteca que
gera o PDF (desde que cumpra o §6.4); aparência fina da tela dentro do padrão do SENAHub; textos exatos dos alertas; organização dos testes.
