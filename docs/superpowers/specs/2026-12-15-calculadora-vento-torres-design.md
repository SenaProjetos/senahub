# Calculadora de vento — etapa 1: base comum e torres (NBR 6123:2023)

Data: 2026-12-15 · Situação: rascunho para aprovação do dono

## 1. Intenção e porquê

O escritório lança as forças de vento das estruturas no **TQS** ou no **CYPE 3D**. A calculadora de vento do TQS
"costuma dar muito erro" — o dono não sabe dizer onde, e hoje o engenheiro vai **ao ábaco à mão** para estimar o Ca.
O SenaHub passa a calcular o vento pela **NBR 6123:2023**, o mais automático possível a partir do que o projeto já
tem (IFC de estrutura e de arquitetura, localização), e a entregar:

1. a **tabela de forças por pavimento e direção** para digitar no TQS/CYPE;
2. a **memória de cálculo completa** (PDF/DOCX/XLSX), que serve de documentação do projeto.

O dono pediu explicitamente: norma mais nova (2023), **S1 e Ca calculados automaticamente**, leitura do IFC de
arquitetura além do estrutural, e os **dois caminhos**: calculadora avulsa (estudos independentes) e estudo dentro
de um projeto.

## 2. Escopo desta etapa

O trabalho foi dividido em três etapas, uma de cada vez (decisão do dono, 2026-12-15):

1. **Esta etapa:** motor comum da NBR 6123:2023 (V0, S1, S2, S3, q) + memória + **edificações paralelepipédicas**
   (torre única e torre sobre embasamento), nos dois caminhos.
2. Galpões fechados (Ce/cpe de paredes e telhados, Tabelas 6–12; abóbadas 6.2.3; cpi 6.3). Spec própria depois.
3. Coberturas isoladas (7.2, Tabelas 24/25) e barras/reticulados (Cap. 8): quadras abertas, pergolados, pórticos,
   treliças. Spec própria depois.

O motor comum desta etapa precisa servir às etapas 2 e 3 sem retrabalho (q(z) por altura, S1(z), memória).

Perfil das obras (dono): torres simples de até 20 pavimentos, às vezes com embasamento. Além disso, estruturas
metálicas e de madeira (galpões, quadras, pórticos, pergolados) — etapas 2 e 3.

### Metas

- Forças por pavimento, por direção (0°, 90°, 180°, 270° nos eixos do prédio), com excentricidade e momento torsor,
  prontas para lançar no TQS/CYPE.
- S1(z) calculado do terreno real (perfil por direção), conferido pelo engenheiro.
- Ca lido automaticamente do ábaco (Figuras 4 e 5) por interpolação, com o ponto desenhado na memória.
- Geometria (pavimentos, cotas, contorno, altura total) lida dos IFCs do projeto.
- Memória que cita a seção da norma de cada passo e mostra fórmula, substituição e resultado.

### Fora (não metas desta etapa)

- Análise dinâmica (Cap. 9) e conforto (9.6). A ferramenta estima T1 e **bloqueia** acima de 1 s.
- Edifícios acima de 80 m (Anexo A). Bloqueia.
- Cálculo automático de vizinhança/alta turbulência (6.1.3.1) e do fator de vizinhança fv (6.4) — entram como escolha
  e campo manual.
- Mudança de rugosidade (5.5) — o engenheiro escolhe a categoria.
- Pressões em vedações e componentes (cpe médio, 0,92·S3) — fica para a etapa 2.
- Exportar arquivo de importação direta para TQS/CYPE. A saída é a tabela (e o XLSX); formato de importação pode vir
  depois, se o dono pedir.

### Anti-metas (seria fracasso mesmo funcionando)

- **Número automático que o engenheiro não consegue conferir.** Todo valor automático (V0, S1, Ca, pareamento de
  pavimentos, eixos) aparece com a origem e é conferível na tela e na memória.
- **Repetir o problema do TQS:** resultado opaco. A memória precisa permitir refazer a conta à mão.
- **Vazar a localização dos projetos** para serviço externo.
- Calcular fora da validade do método estático sem avisar.

## 3. Restrições

- Padrões do SenaHub (CLAUDE.md): `defineAction`, auditoria, motores puros e testados, **sem Zod no navegador**
  (esquemas em arquivo irmão `*-schema.ts`), chave do registro **estável** (chave publicada nunca muda de nome),
  memória pelos renderizadores de `modules/ferramentas/memoria/` (`MemoriaDoc`).
- Trava de validação das ferramentas: a ferramenta nova nasce com `exigeValidacao` e fica "em validação" até a ficha
  assinada por engenheiro (`docs/engenharia/validacao/…`). Até lá só quem gere ferramentas vê a calculadora nova e o
  estudo de vento (regra já existente em `estudos/acesso.ts` e no registro). A `acao-vento` de 1988 sai já
  (decisão do dono, 2026-12-15): até a ficha ser assinada, só quem gere ferramentas tem calculadora de vento (5.9).
- Privacidade: coordenadas de projeto nunca vão para serviço externo.
- Implantação nativa em Windows, sem serviços novos.

## 4. Abordagens consideradas

1. **Estudo de vento dentro do projeto** (aba Estudos, leitura de IFC e localização). Integrado e documentado no
   projeto; exige IFC convertido e localização.
2. **Calculadora avulsa em Ferramentas com "importar IFC".** Mais simples; perde o vínculo com o projeto, S1
   automático fica difícil sem localização, memória solta.
3. **As duas, com um único motor 2023.** Estudo no projeto (automático) + calculadora avulsa (entrada manual,
   estudos independentes), mesmo motor e mesma memória.

**Escolhida: 3** (dono, 2026-12-15). A avulsa serve a estudos independentes; o estudo serve a um projeto específico.

## 5. O que foi decidido

### 5.1 Onde vive

- **Estudo no projeto:** novo tipo `vento` em `EstudoProjeto.tipo` (aba `/projetos/[id]/estudos`), seguindo o padrão
  existente (`estudos/tipos.ts`, `acesso.ts`, `memoria.ts`, rota `/api/estudos/[id]/memoria`): o documento JSON
  guarda **só entradas** (inclusive os instantâneos lidos do IFC e do terreno, que são entradas), trava otimista por
  `versao`, nenhum resultado gravado. `FERRAMENTA_POR_TIPO.vento = "vento-nbr6123-2023"`, então a validação da
  calculadora nova libera o estudo. Permissões iguais às dos Estudos (leitura: interno + `ferramentas:usar` + projeto
  visível; escrita: o mesmo + responsável de disciplina ou `projetos:atuar_disciplina_alheia`).
- **Um estudo = um prédio.** IFC com vários `IfcBuilding`: o engenheiro escolhe um, e a extração filtra os pavimentos
  por ele. Um IFC por torre: escolhe os arquivos daquela torre. Várias torres no projeto = vários estudos.
- **Avulsa:** ferramenta **nova** em Ferramentas, chave `vento-nbr6123-2023` ("Ação do Vento — NBR 6123:2023"),
  `exigeValidacao`, `exportaveis` `pdf`, `docx`, `xlsx`. Dois modos de entrada:
  - **Pressão numa altura:** V0, S1, categoria, classe, S3, z → Vk e q (o uso de hoje da `acao-vento`; base das
    etapas 2 e 3). Ca e força opcionais.
  - **Edifício por pavimento:** pavimentos digitados ou "n pavimentos × pé-direito", ℓ1, ℓ2, faixas de embasamento,
    parâmetros do S1 — o mesmo cálculo do estudo, sem IFC nem terreno automático.

### 5.2 Fluxo do estudo no projeto

1. **Localização:** vem de `LocalizacaoCoordenacao` (latitude, longitude, `norteGraus`) como sugestão; o estudo
   guarda a sua cópia (editável), para não exigir `coordenacao:gerir`. Sem localização no projeto, o engenheiro
   digita.
2. **V0:** sugerido pela isopleta (Figura 1, inalterada desde 1988) no ponto; o engenheiro confirma ou corrige.
3. **Geometria pelos IFCs:** o engenheiro escolhe o IFC de estrutura e o de arquitetura (pré-selecionados pela
   disciplina do arquivo). O sistema extrai pavimentos (IfcBuildingStorey: nome, cota), contorno de cada pavimento e
   topo do prédio. Mostra o **pareamento dos pavimentos pela cota** entre os dois modelos para conferência.
4. **Terreno e S1:** perfil do terreno em cada uma das quatro direções, classificação sugerida (plano / talude /
   morro) com dt, θt e a posição do prédio (A/B/C), e S1(z) pela 5.2. O engenheiro vê o perfil desenhado e confirma
   ou ajusta (inclusive vale profundo = 0,9, só manual).
5. **Escolhas do engenheiro:** categoria de rugosidade (I–V), grupo de S3 (Tabela 4 de 2023), turbulência (baixa por
   padrão; alta só marcando que as condições de 6.1.3.1 se cumprem), efeitos de vizinhança (sim/não, muda a
   excentricidade), fv manual (padrão 1,0), sistema estrutural para T1 (Tabela 31).
6. **Cálculo:** S2(z), S3, Vk(z), q(z), Ca por direção, forças por pavimento, excentricidade e momento torsor,
   verificações.
7. **Memória:** exportar PDF/DOCX/XLSX; botão "Salvar nos arquivos do projeto" grava o PDF no projeto.

### 5.3 Leitura dos IFCs

- Arquitetura dá a **forma externa** (paredes, cortina de vidro, platibanda, caixa d'água, casa de máquinas,
  telhado) e a altura total h. Estrutura dá a **cota de cada laje**, onde a força é aplicada (diafragma).
- Só estrutural carregado: usa o contorno das lajes e **avisa** que platibanda e reservatório podem faltar.
- Modelos em origens diferentes (cotas não batem): **avisa e não calcula**; o caminho é o realinhamento da
  Coordenação.
- Pareamento por cota, nunca por nome ("Tipo 3" × "Pav. 05").
- O instantâneo extraído (ids dos uploads lidos + pavimentos + contornos) fica gravado no estudo. Se o IFC vigente
  mudar depois, o estudo mostra "modelo mudou desde a leitura" e oferece ler de novo (mesma ideia do
  `uploadConferidoId` da Sobreposição); não relê sozinho.
- **Decisão técnica:** a extração roda no **servidor, em child process com web-ifc**, sob demanda (padrão de
  `scripts/federar-ifc.ts` / `converter-ifc.ts`), não no visualizador — o índice de elementos da Coordenação hoje é
  montado no navegador e não é persistido.

### 5.4 Eixos e direções

- Eixos do prédio: retângulo envolvente de menor área do contorno do primeiro pavimento-tipo da torre; o engenheiro
  pode girar. 0° e 180° perpendiculares a um eixo, 90° e 270° ao outro.
- O azimute real de cada direção (para o perfil do terreno) sai dos eixos + `norteGraus`. A memória registra os
  azimutes.
- Ca é o mesmo para 0°/180° e para 90°/270°; S1 muda por direção (terreno).

### 5.5 Torre única e torre com embasamento (aprovado pelo dono)

- **Torre única:** um volume. ℓ1, ℓ2 e h pelo retângulo envolvente e altura total.
- **Com embasamento:** o sistema detecta pelo IFC onde o contorno muda e propõe **faixas** de pavimentos (embasamento,
  torre); o engenheiro confere e edita as faixas.
  - **Torre:** dimensões dela e **h = altura total desde o solo** (a favor da segurança).
  - **Embasamento:** dimensões e altura dele.
  - Nos pavimentos do embasamento entra **só a força do embasamento** (a torre está "dentro" dele nessa faixa).
- Planta não retangular: usa o retângulo envolvente e avisa (os ábacos são para planta retangular).
- Subsolos ficam fora; a cota do terreno (z = 0) é escolhida/confirmada pelo engenheiro (sugestão: pavimento térreo).

### 5.6 Coeficientes e regras da NBR 6123:2023 a aplicar

- Vk = V0·S1·S2·S3; q = 0,613·Vk²; força = q·Ca·Ae·fv.
- **S1 (5.2):** plano = 1,0; talude/morro no ponto B: θt ≤ 3° → 1,0; 6° ≤ θt ≤ 17° → S1(z) = 1 + (2,5 − z/dt)·tg(θt − 3°)
  ≥ 1; θt ≥ 45° → S1(z) = 1 + (2,5 − z/dt)·0,31; interpolar 3–6° e 17–45°; A e C = 1,0 com interpolação linear
  A–B e B–C; vale profundo 0,9. S1 varia com z, então é calculado **por pavimento**.
- **S2:** Tabela 1 (bm, p por categoria e classe) e Tabela 2 (Fr), zg da Tabela 5; categoria V constante até 10 m.
  Classe pela maior dimensão (A ≤ 20 m, B ≤ 50 m, C > 50 m), uma para o edifício todo em cada direção: a maior largura
  frontal entre as faixas ou a altura total. Quando a largura de outra faixa sobe a classe de uma faixa acima da que as
  dimensões dela dão (a maior entre a largura frontal dela e a altura usada para ela), aviso com as duas classes e o
  efeito aproximado na força dessa faixa; as forças não mudam — classe por faixa é decisão do dono (Ruling 42).
- **S3 (Tabela 4 de 2023):** G1 1,11 · G2 1,06 (aglomerações > 300 pessoas, creches > 150, escolas > 250) · G3 1,00 ·
  G4 0,95 · G5 0,83.
- **Ca:** Figura 4 (baixa turbulência) e Figura 5 (alta) por h/ℓ1 e ℓ1/ℓ2, digitalizadas e interpoladas. Fora do
  alcance do ábaco: sem Ca automático, com a frase do motivo. **Ca manual** (no estudo e na avulsa) substitui o do
  ábaco em qualquer caso, com justificativa obrigatória, impressa na memória ao lado do valor que o ábaco daria.
- **Resultado parcial:** o motor nunca falha inteiro. Devolve tudo o que conseguiu calcular mais a lista de
  **pendências** (Ca fora do ábaco sem Ca manual, item automático não confirmado, cotas que não batem). A parte que
  depende de uma pendência sai vazia com o motivo; bloqueios (T1 > 1 s, h > 80 m) também são pendências, que só
  somem mudando a entrada. A exportação da memória exige zero pendências.
- **Excentricidade (6.1.4):** ea = 0,075·a, eb = 0,075·b; 0,15 com efeitos de vizinhança. Momento torsor = F·e,
  com os dois sinais.
- **Atrito (6.1.5):** verificado; entra quando ℓ2/h > 4 ou ℓ2/ℓ1 > 4.
- **T1 (Tabela 31)** pelo sistema escolhido; T1 > 1 s → bloqueia (exige dinâmica). h > 80 m → bloqueia.
- **Desprendimento de vórtices (10.2):** h/d0 ≥ 6 → aviso na memória.

### 5.7 Saída

- **Tabela de forças:** por pavimento: nome, cota, z, faixa (torre/embasamento), S1(z), S2(z), Vk, q, área de
  exposição, força em cada direção, excentricidade e momento torsor (+e e −e). Área de exposição = largura
  perpendicular ao vento × altura de influência (metade do pé-direito abaixo + metade acima; topo até a altura total).
- **XLSX:** a tabela de forças numa aba própria, pronta para digitar no TQS/CYPE, mais os parâmetros (V0, categoria,
  S3, Ca por direção) numa aba de resumo.
- **Memória (PDF/DOCX):** identificação (obra, cliente, local, responsável, ART), dados de entrada com origem de cada
  um, V0 e isopleta, perfis do terreno e S1 por direção (desenho), S2/q por pavimento, ábaco redesenhado com o ponto
  h/ℓ1 × ℓ1/ℓ2 marcado, forças, excentricidade, verificações com a seção da norma, itens confirmados pelo engenheiro.
  Desenhos em SVG pelos builders de `memoria/diagramas/` (no DOCX/XLSX, onde o renderizador ignora imagem, vão as
  tabelas).
- **Bloco "Lançar no TQS"** (pedido do dono, 2026-12-15, com a tela Dados do edifício › Cargas › Vento): na tela, no
  XLSX e na memória, na ordem do TQS — V0, S1 (um só: quando S1 varia com a altura, o maior, com aviso de que o S1
  de cada altura só entra lançando as forças da tabela), categoria, classe (uma só: a MENOR entre as direções, a de
  S2 maior, a favor da segurança, com aviso que diz a classe de cada direção quando elas diferem — Ruling 41,
  2026-12-17; a regra anterior, "a maior", dava ao TQS até 14% menos cortante sem aviso), S3, FV, excentricidade em % (7,5 ou 15),
  turbulência, "Cálculo automático de CA" desmarcado e a tabela Ângulo | C.A. | Def Cot | Cot ini na ordem 90, 270,
  0, 180 (embasamento a partir da cota 0; torre com Def Cot "Sim" e Cot ini = topo do embasamento). Convenção de
  direção do TQS: 0° = vento no sentido +X do modelo (+U), 90° = +Y (+V). Eixos U/V girados em relação ao X/Y do
  modelo geram aviso. O atrito (6.1.5), quando há, não entra na tabela de forças nem no bloco do TQS: aviso com cada
  F' no bloco, linhas próprias na aba Forças do XLSX e uma linha embaixo da tabela de forças da direção.
- **Visualização** (pedido do dono, 2026-12-16 — "faz todos"):
  - **Elevação com as forças** (avulsa e estudo, e na memória): silhueta lateral com os pavimentos nas cotas, faixas
    em cores, uma seta por laje proporcional à força da direção escolhida, com o valor; ao lado o perfil q(z) e os
    diagramas de cortante e momento acumulados até a base. Na tela, clicar numa seta destaca a linha da tabela.
  - **Mapa** (estudo e memória): ponto da obra sobre o contorno do Brasil com as isopletas digitalizadas e as 4
    linhas de perfil saindo do prédio, giradas pelo Norte; abaixo, o perfil do terreno de cada direção com dt, θ e
    A/B/C.
  - **Ábaco de Ca com o ponto marcado** (já previsto).
  - **Vista 3D** (só no estudo): o modelo IFC lido no visualizador da Coordenação, fantasma, com as faixas em caixas
    translúcidas, uma seta por laje na direção escolhida, eixos U/V, Norte e rosa das 4 direções; "Baixar imagem".
    A memória usa a elevação 2D (a vista 3D não entra no PDF).
  - Os desenhos 2D são **um só código** (builders SVG puros em `memoria/diagramas/`), usado pela tela e pela memória.
- Itens automáticos ainda **não confirmados** (V0, S1, pareamento, faixas, eixos) bloqueiam a exportação da memória,
  com a lista do que falta confirmar.

### 5.8 Terreno (fonte para o S1)

- **ANADEM** (UFRGS/HGE): modelo digital de terreno de 30 m para a América do Sul, derivado do Copernicus GLO-30 com o
  viés da vegetação removido, folhas MGRS em GeoTIFF. (Copernicus GLO-30 puro é modelo de superfície, com
  prédios e árvores, e inflaria o S1.)
- Fonte: GeoTIFF por folha no servidor da ANA,
  `https://metadados.snirh.gov.br/files/anadem_v1_tiles/anadem_v1_<zona+faixa MGRS>.tif` (ex.: `anadem_v1_22L.tif`;
  52 folhas; índice em `https://www.ufrgs.br/hge/wp-content/uploads/2024/04/anadem_mgrs.zip`; sem dado = −9999).
  Cada folha é uma zona MGRS inteira (6° × 8°), então é grande: tamanho a medir pelo construtor.
- O servidor baixa a **folha inteira** e guarda em disco; leituras seguintes são locais. **Nunca leitura parcial por
  faixa de bytes** no servidor remoto: os bytes pedidos revelariam o local do projeto. O caminho principal é um
  script que pré-carrega as folhas das regiões onde o escritório trabalha; a baixa sob demanda é a reserva.
- O perfil amostrado de cada direção é gravado no estudo (instantâneo), para a conta não mudar se a folha mudar.
- **Ordem dentro da etapa:** motor, leitura do IFC, S1 por parâmetros digitados e memória primeiro; o terreno
  automático por último. A etapa só termina com o S1 automático (pedido do dono). Sem folha disponível, o estudo cai
  no S1 por parâmetros, com aviso.

### 5.9 Calculadora avulsa e a `acao-vento` de 1988

- Mesma memória e mesmo motor do estudo, sem IFC nem terreno automático; os dois modos estão em 5.1. Ca automático pelo
  ábaco a partir de h, ℓ1 e ℓ2, ou manual com justificativa.
- A `acao-vento` (NBR 6123:1988) **sai agora** (decisão do dono, 2026-12-15), antes da nova estar pronta: some do
  catálogo, da tela, do guia e do serializador; o motor `calc/wind-force.ts` e o formulário são apagados (o motor novo
  não herda o S3 de 1988, que está errado para a norma vigente). A remoção pode ser a primeira entrega do plano.
- Cálculos de vento já salvos (`CalculoFerramenta` com a chave `acao-vento`) ficam no banco como histórico e
  aparecem na lista como "Calculadora removida — NBR 6123:1988", sem abrir; os arquivos que o auto-store já gravou
  nos projetos (PDF, DOCX, `.shcalc.json`) continuam onde estão. A chave `acao-vento` nunca é reaproveitada.

## 6. Decisões minhas (para o dono conferir)

- Extração do IFC no servidor (child process + web-ifc), sob demanda, com instantâneo no estudo.
- Estudo guarda a própria cópia da localização.
- Categoria de rugosidade: escolha do engenheiro, sem padrão automático (não há fonte confiável da vizinhança real);
  a tela traz a descrição de cada categoria.
- q de cada pavimento calculado na cota do pavimento, com área de influência de meia altura para cima e para baixo.
- Eixos pelo retângulo envolvente de menor área.
- Exportação bloqueada enquanto houver pendência (itens automáticos não confirmados, Ca faltando, bloqueios).
- PDF salvo nos arquivos do projeto: Geral do projeto, categoria "Memórias de cálculo", origem interna.
- Ferramenta nova com chave própria (`vento-nbr6123-2023`).
- Cálculos salvos na `acao-vento` ficam como histórico, listados sem abrir; nada é convertido (5.9).
- Ca manual com justificativa, nas duas telas.
- Modo "pressão numa altura" mantido na avulsa.
- Um estudo por prédio; IFC com vários `IfcBuilding` pede a escolha.
- Terreno automático por último na ordem de construção, com folhas pré-carregadas por script.

## 7. Deixado para quem construir

- Estrutura de arquivos do motor (ex.: `ferramentas/calc/vento-2023/`), esquemas Zod em arquivo irmão, testes.
- Digitalização das Figuras 1 (isopletas), 4 e 5 (ábacos) e o método de interpolação; precisão conferida contra
  leituras manuais do engenheiro.
- Algoritmo de classificação do perfil (plano/talude/morro, dt, θt, posição A/B/C), suavização do perfil de 30 m e
  comprimento amostrado por direção.
- Leitor de GeoTIFF no Node (dependência nova, se preciso) e formato do cache de folhas.
- Como o job de extração do IFC reporta andamento e erro (pg-boss ou child process síncrono com tempo-limite).
- Layout das telas, seguindo `CabecalhoPagina`, ADR-0002 e o padrão das telas de Estudos.
- Smoke de ponta a ponta e a ficha de validação do motor.

## 8. Riscos e pontos a confirmar antes de publicar

- **Licença do ANADEM:** as páginas lidas dizem só que o dado é livre ("freely available"); o MIT do GitHub cobre o
  código, não o dado. Confirmar no guia do usuário / artigo (Remote Sensing, 2024, doi 10.3390/rs16132321) ou com
  os autores (UFRGS/HGE) antes de produção. Datum vertical não informado nas páginas lidas (não afeta o S1, que usa
  diferenças de cota).
- Servidor de produção precisa de saída para a internet para baixar as folhas (ou receber as folhas copiadas à mão).
- O ANADEM remove o viés da vegetação; em área urbana densa pode restar efeito de prédios no modelo. O perfil é
  sugestão, sempre conferido.
- O próprio S1 da norma é "primeira aproximação" para escoamento 2D: a memória diz isso.
- Validação do motor por engenheiro com casos reais calculados à mão (mínimo: uma torre simples, uma com
  embasamento, um terreno em talude).
