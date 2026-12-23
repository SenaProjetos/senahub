# Vento em estruturas metálicas — galpão, cobertura isolada e demais tipos (NBR 6123:2023)

Data: 2026-12-22 · Situação: rascunho para aprovação do dono

## 1. Intenção e porquê

O escritório também projeta estruturas metálicas, e o vento delas é calculado fora do SenaHub. A calculadora e o estudo de vento
de hoje (`vento-nbr6123-2023`, spec `2026-12-15-calculadora-vento-torres-design.md`) só fazem edificação em torre (forças por
pavimento para o TQS). Esta spec é a "etapa 2 e 3" prevista lá: **galpões, coberturas isoladas e os demais tipos de estrutura**.

Como o resultado é usado hoje (dono, 2026-12-22): lançado no **CYPE 3D**, quase sempre como **carga distribuída em panos** na
cobertura e nas paredes; às vezes como **forças direto nos pórticos**. O dono quer as várias opções.

Referência de escopo (não de layout nem de texto): a calculadora pública `calculadoravento6123.envall-gabriel.workers.dev` e os
9 memoriais modelo dela (galpão, cobertura isolada, arco, barra isolada, reticulado, barreiras, totem, platibanda, marquise),
guardados pelo dono em `D:\Downloads\Memorial de cálculo — vento0..8.pdf`. Servem para saber **o que** calcular e mostrar em cada
tipo; tela, memória e textos seguem o padrão SenaHub, sem copiar visual nem redação.

**Fonte das contas: a própria NBR 6123:2023** (PDF entregue pelo dono, em `docs/engenharia/referencias/NBR 6123-2023.pdf`,
fora do git por direito autoral — `.gitignore`). Tabela e regra entram no motor lidas da norma; os números dos memoriais modelo são
só conferência cruzada nos testes, nunca a fonte. Onde norma e memorial divergirem, vale a norma e a divergência vai para a ficha
de validação.

## 2. Metas, não-metas, anti-metas

### Metas

- Um tipo de cálculo por estrutura, na ordem de frequência dada pelo dono: **1) galpão** (cobertura normal: duas águas, uma
  água, calha central, com paredes), **2) cobertura isolada**; depois, um por fase: cobertura em arco, totem, platibanda,
  marquise, barras/reticulados (barra isolada, reticulado, barreiras). Todos já apareceram em obras.
- Para cada direção de vento e **cada hipótese de cpi como caso de carregamento independente** (nunca misturar cpi entre zonas;
  a envoltória é feita nos esforços, no CYPE):
  - pressão por **zona/pano** (paredes e cobertura), com as cotas de cada zona — a saída principal, para lançar panos no CYPE;
  - **carga linear por barra do pórtico** (pressão × espaçamento entre pórticos), zona mais nociva da barra;
  - **forças nos nós** do pórtico (proposta minha, aceita pelo dono) — ver 5.4;
  - cargas nas **terças** de cobertura e de fechamento (envoltória dos casos);
  - **ações locais** (faixas de borda/cumeeira) em tabela própria — dimensionam telha, terça de borda e fixação, não o pórtico;
  - **atrito** (6.1.5) quando aplicável.
- **DXF por caso de carga** (direção × cpi): planta das zonas com as cotas e a pressão escrita em cada zona, para usar de fundo
  no CYPE ao lançar os panos (proposta minha, aceita).
- **q por faixa de altura**, com a opção **"q no topo"** (conservador e simples, como o modelo de referência). Proposta minha,
  aceita. Regra (decisão minha, ver 5.2): cobertura sempre com q(H) no topo; calha central com S2 na altura h (nota da Tab. 9);
  paredes em faixas de 5 m a partir do chão (lista editável), cada corte divide os panos da parede na tabela e no DXF.
- Memória de cálculo no padrão do estudo do edifício (timbrado da empresa, PDF/DOCX/XLSX, itens conferidos com assinatura que
  caduca, pendência bloqueia a saída), com plantas, cortes e tabelas por caso.
- Unidades: kN/m² e kN/m, com tf/m² e tf/m entre parênteses (1 kN = 0,101972 tf), como o escritório usa.

### Não-metas

- Cobertura em **shed**, **torres reticuladas** (8.5, Figuras 15–16), **cpi pelo método detalhado** (6.3.3, cobertura ou forro
  permeáveis) e calha central de cobertura isolada (não tabelada na norma). Saem em "Limites de validade" da memória.
- Leitura de IFC para estes tipos: a geometria é **digitada** (o modelo metálico costuma nascer no próprio CYPE). Pode entrar
  depois.
- Exportar arquivo de carga que o CYPE importe sozinho. A saída é para lançar à mão (tabelas + DXF de fundo).
- Análise dinâmica.

### Anti-metas (falharia mesmo "funcionando")

- Misturar hipóteses de cpi numa mesma carga, ou mostrar só a envoltória dos coeficientes.
- Um tipo novo liberado para a equipe sem a ficha de validação dele assinada.
- Mudar a conta de um tipo e invalidar memórias de outro.
- Poluir o "Novo estudo" e o catálogo de Ferramentas para quem não usa vento (ver 6).

## 3. Restrições

- Motor puro, sem I/O, centavos não se aplicam; tudo testado (`*.test.ts`), padrão de `calc/vento/`. Nenhum resultado é
  gravado: o estudo guarda só entradas (regra do módulo Estudos).
- Reaproveitar a base comum existente — `fatores.ts` (`s2`, `s3`, `vk`, `pressaoDinamica`, `classePelaDimensao`), `s1.ts`
  (S1 de feições/terreno), `isopletas.ts` (`v0NoPonto`), `confirmacoes.ts` (assinatura do conferido), terreno ANADEM
  (`estudos/vento/terreno/`), mapa e localização (`estudos/vento/mapa/`, `local.ts`) e a memória com timbrado — sem duplicar
  regra. Onde a função hoje é específica do edifício, generalizar sem mudar o resultado do edifício (os testes dele são a trava).
- Trava de validação por chave do registry (`exigeValidacao`, `versaoCalc`): cada tipo tem a própria chave e a própria ficha em
  `docs/engenharia/validacao/`.
- Sem Zod no navegador (guarda `zod-fora-do-cliente`); diálogo e telas pelos padrões do projeto (`CabecalhoPagina`,
  `DialogBody`, ADR-0002 para menus).
- **A coordenada do projeto nunca sai do servidor** (regra já existente do estudo de vento, terreno por folha inteira).

## 4. Abordagens consideradas

- **A. Uma calculadora e um tipo de estudo por tipo de estrutura** — **escolhida pelo dono.** Chaves
  `vento-galpao-nbr6123-2023`, `vento-cobertura-isolada-nbr6123-2023`, … ; motor de cada tipo numa pasta própria. Ganho: a trava
  de validação, que é por chave, libera cada tipo quando a ficha dele é assinada, e a versão do cálculo de um tipo não mexe nos
  outros. Custo: até 8 entradas de vento no catálogo — resolvido pelo agrupamento (6).
- **B. Uma calculadora "Vento — estruturas" com seletor de tipo.** Uma entrada só, mas a trava de validação é uma por chave:
  liberar o galpão liberaria o arco não conferido, ou exigiria uma trava por tipo que o sistema não tem. Descartada.
- **C. Estender a calculadora do edifício.** O fluxo dela é de torre (pavimentos, Ca pelo ábaco, TQS). Descartada.

## 5. Desenho

### 5.1 Organização

- Motor: `src/modules/ferramentas/calc/vento/estruturas/<tipo>/` (ex.: `galpao/`, `cobertura-isolada/`), cada um com entrada,
  tabelas da norma, cálculo e memória; um módulo comum `estruturas/` para o que galpão e cobertura isolada compartilham (casos de
  carga direção × cpi, zonas, carga no pórtico, terças, DXF). A cobertura isolada **fora do campo de aplicação das Tabelas 24/25**
  (ex.: h < 0,5·b) cai no cálculo do galpão com o cpi de obstrução do último parágrafo de 7.2.1 (+0,8 / −0,3), avisando a troca —
  e a marquise reaproveita o mesmo caminho (7.2.1 + 7.2.6).
- Registry: uma entrada por tipo, `disciplina: "Estrutural"`, `exigeValidacao: true`, `versaoCalc: 1`, exportáveis
  `pdf | docx | xlsx` + o DXF (6.3). A chave nunca é renomeada.
- Estudo: um `EstudoProjeto.tipo` por estrutura (`vento_galpao`, `vento_cobertura_isolada`, …) em `TIPOS_DE_ESTUDO`, ligado à
  chave em `FERRAMENTA_POR_TIPO`. Conteúdo próprio (Zod em arquivo `*-schema.ts`) com **local** (lat/lon, norte), V0, S1
  (manual ou pelo terreno), rugosidade, S3 e a geometria digitada.

### 5.2 Galpão (fase 1)

Entradas (referência: memorial `vento0`):
- Identificação vem do projeto (estudo) ou é digitada (calculadora avulsa): obra, cliente, local, responsável, CREA/ART,
  documento, revisão.
- Vento: V0 (sugerido pelas isopletas no estudo), S1 (plano, vale, talude/morro, ou terreno ANADEM no estudo), categoria de
  rugosidade, S3 (grupos; 0,92·S3 só para vedações), classe pela maior dimensão (sugerida).
- Geometria: tipo de cobertura (duas águas — Tab. 7; uma água — Tab. 8, h/b < 2 e θ 5°–30°; calha central — Tab. 9), a
  (comprimento), b (largura), h (beiral), e θ / i / c **vinculados** (mudar um recalcula os outros); espaçamento entre pórticos;
  distância entre terças de cobertura e de fechamento; beiral até 0,1·b incluído nas zonas.
- Pressão interna (6.3.2.1): a condição de aberturas da norma; quando a condição dá duas hipóteses, **as duas são casos**:
  a) duas faces opostas permeáveis +0,2 / −0,3; b) quatro faces permeáveis −0,3 ou 0; c) abertura dominante pelas tabelas da
  norma; edificação estanque (6.3.2.2) −0,2 ou 0.
- S2 (6.1.1): **classe A** para vedação, telha, terça e fixação; classe pela maior dimensão (A/B/C) para a estrutura principal
  (pórtico). Os dois q aparecem lado a lado na memória; o fator 0,92·S3 (nota da Tab. 4) só vale para vedações.
- Opção "alta turbulência" (6.1.3): sucção na parede de sotavento reduzida a 2/3, só quando o engenheiro marca a condição.
- Opção de q: por faixa de altura (padrão) ou no topo.

Saídas, por direção (0°, 90°, 180°, 270°; 0° = vento na empena, paralelo à cumeeira) e por hipótese de cpi:
- planta das paredes e planta da cobertura com as zonas (A/B/C/D; E/F/G/H/I/J), cotas das faixas, cpe, cpi e pressão;
- corte (longitudinal ou transversal) com o carregamento;
- tabela por face/zona: q, cpe, cpi, resultante, pressão (kN/m² e tf/m²);
- carga linear por barra do pórtico (colunas e águas);
- forças nos nós (5.4);
- terças de cobertura e de fechamento: envoltória;
- ações locais do telhado e cpe médio de paredes em tabela à parte;
- direções ±45° da Tab. 8 (uma água) em tabela, sem planta própria;
- atrito (6.1.5): ℓ1, ℓ2, força no telhado, nas paredes, total — só quando ℓ2/h ou ℓ2/ℓ1 > 4 (Ct 0,01 / 0,02 / 0,04).
- Avisos de validade (fora de h/b, θ, a/b das tabelas) na tela e na memória.

### 5.3 Cobertura isolada (fase 2)

Referência: memorial `vento1`. Tabelas 24 (uma água) e 25 (duas águas); sentido do vento na uma água; carregamentos 1 e 2
(resultante para baixo / para cima); barlavento × sotavento; atrito Ft = 0,5·q·a·b (7.2.2); abas/beirais verticais (7.2.5.1–7.2.5.2);
vedações cp ±2,0 (7.2.6); cpi de obstrução (7.2.1) e a troca automática para o galpão fora do campo (5.1). Campo das tabelas:
uma água 0 ≤ tgθ ≤ 0,7; duas águas 0,07 ≤ tgθ ≤ 0,6; h ≥ 0,5·ℓ2. Fora dele: edificação fechada com cpi +0,8 ou −0,3. Abas
(7.2.5): 1,3 / 0,8 e 0,05 no vento paralelo. Sem terças de fechamento.

### 5.4 Saída para o CYPE 3D

- **Panos** (principal): por caso, lista de zonas com retângulo em coordenadas do galpão (origem no canto, eixos a e b,
  em metros), plano (parede X/Y, água esquerda/direita) e pressão — na memória (tabela) e no DXF (6.3).
- **Pórtico**: kN/m por barra (coluna barlavento, coluna sotavento, água esquerda, água direita), **por grupo de pórticos**: os
  pórticos que caem na mesma faixa de zona (ex.: extremidade, faixa de borda, miolo) formam um grupo, com uma tabela cada e a
  lista dos pórticos do grupo. Uma linha à parte dá a **envoltória por barra** (o pior valor de todos os pórticos), para quem
  lança um pórtico tipo só. Um pórtico que cai entre duas zonas recebe a média ponderada pela largura de influência. Decisão
  minha, a confirmar pelo dono.
- **Nós** (proposta minha): para cada pórtico, as forças concentradas equivalentes nos nós das terças (carga linear × distância
  entre terças), para quem lança em barras sem pano. Convenção de sinais escrita junto: positivo = sobrepressão, contra a
  superfície (4.2.4).
- **Terças** (decisão minha): terça comum com o valor da zona onde está; terça de borda e de cumeeira com a ação local
  (cpe local + cpi), em tabela própria. As duas com S2 classe A.
- Modelo do pórtico geral desde a fase 1: 1 ou 2 vãos, 1 ou 2 águas por vão. Ordem de entrega na fase 1: duas águas, depois
  uma água, depois calha central.

### 5.5 Demais tipos (fases seguintes, uma por tipo)

Cada um ganha spec curta própria antes do código, a partir do memorial modelo correspondente: arco (`vento2`, 6.2.3, Tab. 15–20),
barra isolada (`vento3`, Tab. 26–28), reticulado (`vento4`, 8.3–8.4, Fig. 12–14), barreiras (`vento5`, Cap. 11), totem
(`vento6`, 7.1, Tab. 23), platibanda (`vento7`, 7.1, Tab. 23 ao nível do solo), marquise (`vento8`, 7.2.1 + 7.2.6).

## 6. Escolher o estudo e a calculadora (decidido com o dono)

**"Novo estudo"** (hoje `NovoEstudoDialog` em `components/estudos/estudos-view.tsx`, cartões soltos) passa a ter:

- **Abas por disciplina** no topo (Elétrica, Estrutural, …). Só aparecem disciplinas com algum tipo de estudo disponível para
  quem abriu. Abre na disciplina da pessoa no projeto (responsável de disciplina); sem uma, na primeira.
- Dentro da aba, **agrupado por assunto**: os tipos de vento ficam sob um título só, "Vento — NBR 6123:2023", em lista compacta
  (Edifício (torre), Galpão, Cobertura isolada, …), com uma linha de descrição cada.
- Regra de validação existente mantida: tipo em validação só aparece para `ferramentas:gerir`. A lista cresce sozinha conforme
  cada ficha é assinada.

```
Novo estudo                                         ✕
[ Elétrica ]  [ Estrutural ]           ← abas, abre na sua

Vento — NBR 6123:2023
  ○ Edifício (torre)      forças por pavimento, IFC, TQS
  ● Galpão                paredes e cobertura, pórticos e terças
  ○ Cobertura isolada     Tabelas 24 e 25

Nome do estudo  [______________________]
                               [Cancelar] [Criar estudo]
```

**Catálogo de Ferramentas**: já separa por disciplina; os tipos de vento ficam juntos sob o título "Vento".

### 6.1 Tela do estudo / calculadora

Etapas como no estudo do edifício, sem a de modelos IFC: **Local** (mapa, V0, terreno — reaproveitados), **Geometria** (dados
digitados + vista em corte/3D esquemática cotada que acompanha as entradas), **Escolhas** (rugosidade, S3, classe, cpi, q por
faixa ou no topo), **Resultado** (seletor de direção × hipótese de cpi; plantas, corte, tabelas; exportar memória e DXF).
Fase 1: o DXF sai só pela calculadora; o estudo exporta a memória e salva o PDF nos arquivos do projeto (aceito na revisão
final de 2026-12-22, registrado nos limites da ficha de validação).
Na calculadora avulsa, Local é só digitar V0 e S1 (como hoje na avulsa do edifício).

### 6.2 Memória

Seções: 1 Objetivo · 2 Base normativa e convenção de sinais · 3 Dados de entrada (com a origem de cada dado e os conferidos) ·
4 Vk e q (por faixa ou no topo) · 5 Coeficientes, pressões e esforços (por direção e hipótese: plantas, corte, tabelas, pórtico,
nós, terças, ações locais, atrito) · 6 Limites de validade (o que o tipo não cobre) · 7 Notas e responsabilidade técnica.
Salvar nos Documentos do projeto pelo mesmo caminho da memória do edifício.

### 6.3 DXF

Um arquivo `.dxf` por caso (ou um arquivo com uma camada por caso — escolha do construtor, ver 8), sobre `lib/dxf.ts` (R12, mm,
Y para cima): contorno, zonas com cotas, texto com cpe/cpi/pressão em cada zona, título do caso e a convenção de sinais.

## 7. Itens conferidos (assinatura que caduca)

Mesmo mecanismo de `confirmacoes.ts`: V0, S1, categoria, S3, classe e a condição de cpi são conferidos pelo engenheiro; mudou o
valor ou o que ele depende, caduca; pendência bloqueia toda saída da memória e do DXF, também no servidor.

## 8. Deixado para o construtor

- Formato exato do DXF (um arquivo por caso × camadas), nomes de camada.
- Tamanho e posição dos desenhos (planta, corte, vista) na tela e na memória.
- Como generalizar as funções hoje específicas do edifício (local, memória, confirmações) sem mudar o resultado dele.
- Divisão do trabalho da fase 1 em tarefas e commits; o diálogo por disciplina (6) entra na fase 1.
- Smoke da fase (`smoke:vento-galpao`) nos moldes de `smoke:vento`.
