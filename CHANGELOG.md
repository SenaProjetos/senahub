# Changelog

Todas as mudanças relevantes do SenaHub. Formato baseado em Conventional Commits; versionamento SemVer.

## [1.42.0](https://github.com/SenaProjetos/senahub/compare/v1.41.0...v1.42.0) (2026-12-22)


### ✨ Funcionalidades

* **arquivos:** escritor da reemissão de revisão publicada ([1d8c2cd](https://github.com/SenaProjetos/senahub/commit/1d8c2cd871717af0bc178771f467b28c9f6d8b1b))
* **arquivos:** reemitir como R00 no menu do documento ([2958e7b](https://github.com/SenaProjetos/senahub/commit/2958e7b3c343920e853d8d994f821ddf775f74b8))
* **arquivos:** regra da reemissão de revisão publicada ([2534016](https://github.com/SenaProjetos/senahub/commit/25340163fb8ee9f090cfcd8cb0c1db00bc411bd0))
* **estudos,coordenacao:** busca por endereço ou CEP no mapa ([4c3bf9f](https://github.com/SenaProjetos/senahub/commit/4c3bf9f54f01e8d661d0d8f1aca18829822f1acd))
* **estudos:** clique no mapa das isopletas marca a obra ([42cfe36](https://github.com/SenaProjetos/senahub/commit/42cfe365711ff4fcd03067120d1dfa64cae1bb89))
* **estudos:** estudo sem coordenadas abre com a localização da Coordenação ([c9bee59](https://github.com/SenaProjetos/senahub/commit/c9bee593e672bc148a0e2a4df5476c433ff4d35a))
* **estudos:** geometria do mapa do vento (projeção, contorno, alça e isopletas) ([636def5](https://github.com/SenaProjetos/senahub/commit/636def5f1bda12eb52da5ff35405ef05b873055d))
* **estudos:** leitura do terreno vale até 100 m e 2° do ponto lido ([3e11737](https://github.com/SenaProjetos/senahub/commit/3e11737d56fac800fe045f136324f7c407756326))
* **estudos:** mapa do OpenStreetMap com o prédio e as isopletas na etapa Local ([5c064fe](https://github.com/SenaProjetos/senahub/commit/5c064fe3227665cc5241b12513d72e2ac2fb4b03))
* **estudos:** perfil do terreno com exagero vertical limitado e aproximar no prédio ([5f3bf8e](https://github.com/SenaProjetos/senahub/commit/5f3bf8e9f086e1521c767e3b63b5b54cfcdfef3c))
* **ferramentas:** ábaco do Ca abre sozinho quando há ponto fora ([f4f14f1](https://github.com/SenaProjetos/senahub/commit/f4f14f165216092000f65809b167d4c9a01fe374))
* **ferramentas:** Ca lido na borda do ábaco quando o ponto cai fora ([4dd9711](https://github.com/SenaProjetos/senahub/commit/4dd9711f976b251cb7fc49d65bddbba68f4f025b))
* **mapa:** roda do mouse aproxima e afasta no ponto do cursor ([3425850](https://github.com/SenaProjetos/senahub/commit/3425850a193e73290b4c2318cb66a31fc5866efa))
* **ponto:** espelho mostra o saldo do dia no lugar das extras ([f82091c](https://github.com/SenaProjetos/senahub/commit/f82091c2482236803cdbd12ae5bee7142b0f9b6b))


### 🐛 Correções

* **arquivos:** correções da revisão final da reemissão ([fcb2922](https://github.com/SenaProjetos/senahub/commit/fcb2922a7843cf28ecb581b59b1dc87af8582531))
* **deploy:** deploy automático não para no stderr do git e do npm ([3a3f0e8](https://github.com/SenaProjetos/senahub/commit/3a3f0e8aa3ae9697fe57dad0aef18c97c9dfd7f5))
* **estudos:** ajuste fino no mapa mantém o S1 confirmado e grava ao soltar ([effd7b0](https://github.com/SenaProjetos/senahub/commit/effd7b0fa0f5212e7f404f0f9be44563ae9b0dbf))
* **estudos:** memória do vento com o timbrado da empresa ([abf4b01](https://github.com/SenaProjetos/senahub/commit/abf4b01500c5c538f2ceab3f7d1f34cdb6ccaf32))
* **jobs:** partida do pg-boss tenta de novo quando o banco demora ([f40b772](https://github.com/SenaProjetos/senahub/commit/f40b7726e04b7cc0791711b00c51f1737f822988))


### ♻️ Refatorações

* **arquivos:** conferências do envio reaproveitáveis pela reemissão ([9065b5f](https://github.com/SenaProjetos/senahub/commit/9065b5f2f0eab4fd67135c4ca316d6cd8e2d6e5a))
* **coordenacao:** mapa de ladrilhos genérico com camadas ([02ec31f](https://github.com/SenaProjetos/senahub/commit/02ec31fa6b41dd5790828a0927b213b44e4de686))

## [1.41.0](https://github.com/SenaProjetos/senahub/compare/v1.40.0...v1.41.0) (2026-12-21)


### ✨ Funcionalidades

* **chat:** vídeo enviado toca no próprio balão ([8b56fb3](https://github.com/SenaProjetos/senahub/commit/8b56fb317989fcc273f76a7d3ec39734818fc164))
* **ponto:** ajuste próprio vira pedido e ações do RH ([c9a1c7d](https://github.com/SenaProjetos/senahub/commit/c9a1c7d42ccc75f1f8403da552b385415203d67d))
* **ponto:** aprovação automática em 7 dias e aviso diário ao RH ([aef7f6e](https://github.com/SenaProjetos/senahub/commit/aef7f6ea21b273dea17ec86552754b18dc58aa36))
* **ponto:** regras puras do pedido de ajuste ([94d7cf8](https://github.com/SenaProjetos/senahub/commit/94d7cf8515b0777f664d5a8488424b847afac272))
* **ponto:** serviço do pedido de ajuste (pedir, aprovar, recusar) ([02916e0](https://github.com/SenaProjetos/senahub/commit/02916e0ca72bba0dc7116517f32d5ddf1f88a049))
* **ponto:** tabela de pedidos de ajuste do próprio ponto ([cdcfb63](https://github.com/SenaProjetos/senahub/commit/cdcfb63f639b2054b25e1386cf6db57834f62944))
* **ponto:** tela de ajustes a validar e pedido no espelho ([210e0c4](https://github.com/SenaProjetos/senahub/commit/210e0c44f402e719fc22943f807ffb671f441d1f))


### 🐛 Correções

* **chat:** nota de voz volta a tocar no próprio chat ([687f769](https://github.com/SenaProjetos/senahub/commit/687f769398c828810eaec4e43a826e7f2c6cc10e))
* **ponto:** revisão do pedido de ajuste (jornada aberta, job, auditoria, recálculo) ([37c15de](https://github.com/SenaProjetos/senahub/commit/37c15de84d658eee9ab21f0f5d4197b13c0c08e3))


### ♻️ Refatorações

* **ponto:** separa validação e aplicação da edição do dia ([3744b76](https://github.com/SenaProjetos/senahub/commit/3744b76ffb7673544772a8fc5e6266cf136953d2))

## [1.40.0](https://github.com/SenaProjetos/senahub/compare/v1.39.1...v1.40.0) (2026-12-20)


### ✨ Funcionalidades

* **arquivos:** botões "Baixar" nas pastas das entregas do cliente ([c4f5654](https://github.com/SenaProjetos/senahub/commit/c4f5654b0296db177ceff0e247169f5eb59ef239))
* **arquivos:** publicar valida os arquivos que faltam ([c107f20](https://github.com/SenaProjetos/senahub/commit/c107f200391fb20ce0d1732f948fa6972d3a1f34))
* **coordenacao:** comentários do BCF e status pela mudança mais recente na reimportação ([017f23f](https://github.com/SenaProjetos/senahub/commit/017f23f29673a751f1ab25f55289634a2a2eb9e4))
* **estudos:** estudo de vento do projeto lendo IFCs, localização e terreno ([32049b0](https://github.com/SenaProjetos/senahub/commit/32049b0b1bf197d7f514687d1817d053c58079e7))
* **estudos:** extração de pavimentos e contornos dos IFCs para o estudo de vento ([cc93e8f](https://github.com/SenaProjetos/senahub/commit/cc93e8f8123185fc8790dafd41458804dbe1e251))
* **estudos:** terreno ANADEM e sugestão de S1 por direção ([eac39c0](https://github.com/SenaProjetos/senahub/commit/eac39c0e2fa8ea85a11057112f60991484f86035))
* **estudos:** vista 3D do estudo de vento com as forças por laje ([6b658ff](https://github.com/SenaProjetos/senahub/commit/6b658ffaf403a98bc454a4cbfb06542baf3cb2e5))
* **ferramentas:** calculadora de vento pela NBR 6123:2023 ([91ca402](https://github.com/SenaProjetos/senahub/commit/91ca4024298d33ba37850376f87d30dbeafbfdb5))
* **financeiro:** rentabilidade por projeto em caixa ou competência ([0690266](https://github.com/SenaProjetos/senahub/commit/06902664d1a286133584bc4f7abff7320810889e)), closes [#4](https://github.com/SenaProjetos/senahub/issues/4)
* **permissoes:** checar várias pessoas contra uma lista de permissões de uma vez ([52a3d3e](https://github.com/SenaProjetos/senahub/commit/52a3d3edcee44ab8710e8438c9bf76e4ec3a373e))
* **projetos:** fase começa também pela EAP e pelo envio de arquivos ([c6788e6](https://github.com/SenaProjetos/senahub/commit/c6788e6633e7bda21d2338851db0a1aea1b171f7))
* **projetos:** fase da disciplina começa quando a tarefa começa ([9cec429](https://github.com/SenaProjetos/senahub/commit/9cec42954a77626f85de8d2bfb78bd56aaf40eb1))
* **treinamentos:** coluna de permissões do vídeo e validação ao gravar ([876c77c](https://github.com/SenaProjetos/senahub/commit/876c77c38d4205d5e84dac4e7e7a801fe3177275))
* **treinamentos:** escolher quem pode ver o vídeo e selo de restrito ([799d6ce](https://github.com/SenaProjetos/senahub/commit/799d6cefbac7ef69ae6e000c76bc53ea2f6bf7ff))
* **treinamentos:** esconder vídeo restrito de quem não tem a permissão ([d773035](https://github.com/SenaProjetos/senahub/commit/d77303529d4ef450bc0476859cdb53390736f167))
* **treinamentos:** regra pura de vídeo restrito por permissão ([f7dff86](https://github.com/SenaProjetos/senahub/commit/f7dff86479815c222fe50fe38f4bf99dbc3b2930))
* **treinamentos:** relatório só conta quem pode ver o vídeo restrito ([7d98219](https://github.com/SenaProjetos/senahub/commit/7d98219af55aa6f2d8bd3191934a5ca97aba6d2a))
* **vento:** ábaco de Ca das Figuras 4 e 5 com interpolação entre curvas ([2242f11](https://github.com/SenaProjetos/senahub/commit/2242f111c7879e9b622f19aa3d405fa8d1d9b2a6))
* **vento:** classe do S2 por faixa ([8a84cca](https://github.com/SenaProjetos/senahub/commit/8a84cca4e89e3b8a40eed41cbd6a63376e899b69))
* **vento:** confirmações, esforços acumulados, bloco do TQS e direções no mapa ([73f4217](https://github.com/SenaProjetos/senahub/commit/73f42177e50b4570e7cee615c9ed58af7e30d28b))
* **vento:** desenhos da memória — ábaco, perfil, planta, elevação e mapa ([f7af45a](https://github.com/SenaProjetos/senahub/commit/f7af45ab53ebbdcb228a4cc9ffa446e469cd1313))
* **vento:** eixos do prédio, faixas de embasamento e torre e alturas de influência ([fe16e19](https://github.com/SenaProjetos/senahub/commit/fe16e195ce306a39625a2d1b8c3bee6c5cdaed95))
* **vento:** fator topográfico S1(z) para talude, morro, vale e plano ([86dd3a3](https://github.com/SenaProjetos/senahub/commit/86dd3a3fa2f84bb6cf5789b2e850f3117b7c784a))
* **vento:** fatores S2, S3, Vk, q e T1 da NBR 6123:2023 ([513fdf1](https://github.com/SenaProjetos/senahub/commit/513fdf178fa0312835f244e61d0b3820dcf8d402))
* **vento:** forças por pavimento, excentricidade, atrito e pendências ([f3c8d4d](https://github.com/SenaProjetos/senahub/commit/f3c8d4db2b57178f034a88c410f692786de89b41))
* **vento:** memória de cálculo com ábaco, perfis, planta e aba de forças ([fa0b1e2](https://github.com/SenaProjetos/senahub/commit/fa0b1e24fce198464c9ab5834e67640e7c3dcb96))
* **vento:** S1 pela envoltória das elevações do terreno ([c412072](https://github.com/SenaProjetos/senahub/commit/c4120727461729afde37f83b3caf114d380ca910))
* **vento:** V0 sugerido pelas isopletas da Figura 1 ([7a9da95](https://github.com/SenaProjetos/senahub/commit/7a9da95057e14443ebade25dc359a2fb19f4a093))


### 🐛 Correções

* **arquivos:** motivo da exclusão no diálogo e lixeira no ciclo documental ([21ca6e1](https://github.com/SenaProjetos/senahub/commit/21ca6e105d1f6b8b1e7020e6d9c245eac7cd4345))
* **ciclo:** carimbo deitado lido um caractere por item confere a revisão certa ([ab299c7](https://github.com/SenaProjetos/senahub/commit/ab299c73efaf80ff708dd7743784ee9540b7d96d))
* **coordenacao:** aviso no lugar do 3D quando o navegador não inicia o WebGL ([f4de5a9](https://github.com/SenaProjetos/senahub/commit/f4de5a90e7eae126035a293e3e74889e4b1f0864))
* **estudos:** confirmação do estudo de vento caduca com tudo de que depende ([6f19405](https://github.com/SenaProjetos/senahub/commit/6f19405074efc5be8b21e194a660a568fd6cb3cf))
* **estudos:** crista pelo limite de 3°, limiar de 10 m no dt refeito e aviso de encosta curta ([d9ffbb7](https://github.com/SenaProjetos/senahub/commit/d9ffbb7d6f7f6102a075305bc1356e59da537769))
* **estudos:** elevação de maior dt que alcança o prédio em terreno em degraus ([b5578d0](https://github.com/SenaProjetos/senahub/commit/b5578d031b923a4c64c5ecccd593fa2cf1105ede))
* **estudos:** elevação de maior S1 médio no prédio, sem salto em C ([bb4f6f4](https://github.com/SenaProjetos/senahub/commit/bb4f6f485241e409fd607b953fe9499651ffc374))
* **estudos:** faixas do vento caducam com a cota do terreno e Ca manual só volta na mesma faixa ([831b4d6](https://github.com/SenaProjetos/senahub/commit/831b4d68a2ab4cb34f9192e22d9deb5c781887c9))
* **estudos:** pormenores do Ca manual e da vista 3D do estudo de vento ([e8d7626](https://github.com/SenaProjetos/senahub/commit/e8d7626e51b584a8f9c7374c6c6a7168633aa5b2))
* **estudos:** S1 do terreno pela 5.2 (dt do topo, prédio na encosta, mar) ([5a92aac](https://github.com/SenaProjetos/senahub/commit/5a92aacd29c9a6dd1614d8356c397a7f98a593d0))
* **estudos:** tempo-limite mata a árvore do leitor IFC e avisos de cota da estrutura ([c59f59d](https://github.com/SenaProjetos/senahub/commit/c59f59dec79274072a5a1b10410a5860d075b9ec))
* **estudos:** topo e pé da encosta pelo limite de 3° e cota do prédio junto ao mar ([65378da](https://github.com/SenaProjetos/senahub/commit/65378daebb7c8e9ac766bef1d190534dc66e3ba6))
* **estudos:** vista 3D do vento abre a arquitetura só junto com a estrutura ([b2f4433](https://github.com/SenaProjetos/senahub/commit/b2f4433010561451b7384e4666b8c68a489e0836))
* **publico:** título longo sem espaço quebra no cabeçalho das páginas públicas ([1cdff1e](https://github.com/SenaProjetos/senahub/commit/1cdff1ea2ebae33f4c298e3f7a898ccdeb448aa0))
* **treinamentos:** público do relatório só pelas chaves do catálogo e lista normalizada na entrada ([3a9185b](https://github.com/SenaProjetos/senahub/commit/3a9185b30a2b192680a2d7da5fd42d61cc2e5b2f))
* **treinamentos:** seção "Quem pode ver" abre no erro e chave antiga não se repete ([9ceda63](https://github.com/SenaProjetos/senahub/commit/9ceda63641607e695b3832c6107254bf4fa7031b))
* **vento:** ábaco de Ca só lê ℓ1/ℓ2 a partir de 0,25, onde há curva desenhada ([ad576d0](https://github.com/SenaProjetos/senahub/commit/ad576d0eda5579bb82b600a337fc450388d8986e))
* **vento:** cada vão entre pavimentos é da faixa do pavimento de cima ([29e41c9](https://github.com/SenaProjetos/senahub/commit/29e41c93a484ee2034162aa3f80c13c62f6d4d31))
* **vento:** calculadora nasce sem categoria (e sem classe no modo pressão) ([3aca199](https://github.com/SenaProjetos/senahub/commit/3aca1991556a355f765a01d533aca39974d5298c))
* **vento:** degrau fundido só com patamar de verdade, nunca em encosta côncava ([3d5340d](https://github.com/SenaProjetos/senahub/commit/3d5340dc68e98eb1be549fed6384f3ed5434e171))
* **vento:** desenhos e planilha da memória (achados da revisão) e convenção do TQS confirmada ([2b1cf57](https://github.com/SenaProjetos/senahub/commit/2b1cf579f25a76064f6524704a71faea8f75927a))
* **vento:** ids estáveis entre servidor e navegador e coluna z na tabela de forças ([09c81fd](https://github.com/SenaProjetos/senahub/commit/09c81fdb9658bc8d3457b682950f921411f92a8a))
* **vento:** nota da grade de 30 m ao lado de toda sugestão de S1 do terreno ([f4fc059](https://github.com/SenaProjetos/senahub/commit/f4fc05946f131fe5e1766d2f4f70c8f93df06e0a))
* **vento:** patamar visto aceito sem estimativa e degrau curto de fora sempre com aviso ([8648374](https://github.com/SenaProjetos/senahub/commit/86483744f9a499e4e78e00ebf0bb74d9a19d1a12))
* **vento:** pormenores da classe por faixa na memória, no Excel e na ficha ([a28a601](https://github.com/SenaProjetos/senahub/commit/a28a601198f9b0ddced3d5e966ea01281041dea1))
* **vento:** pormenores do Ca manual vencido no estudo ([917e755](https://github.com/SenaProjetos/senahub/commit/917e755a429f7158438fa1cfd1d6071964027226))
* **vento:** rótulos dos grupos de S3 conforme a Tabela 4 e testes de limite do S2 ([b1ea496](https://github.com/SenaProjetos/senahub/commit/b1ea49641a8e2836fbcda58a8b82dc6d95ed24ce))
* **vento:** smoke diz quando pulou o caso do PDF e limpa sobras antigas ([c845d4f](https://github.com/SenaProjetos/senahub/commit/c845d4f07fd8cacc8d086e368e4dc92c314fd038))
* **vento:** TQS com a menor classe, atrito fora da tabela e aviso da classe subida por outra faixa ([f4baa5c](https://github.com/SenaProjetos/senahub/commit/f4baa5c1fab9330ccddb34c21244a4872e95d361))
* **vento:** usa fmtFixo e aplica os bloqueios de h e turbulência na pressão avulsa ([b62d5b5](https://github.com/SenaProjetos/senahub/commit/b62d5b598e3411ee5153a033f47a61610c438934))
* **vento:** vizinho da isopleta pela faixa (gancho de 45 no RS/SC) ([4d2d098](https://github.com/SenaProjetos/senahub/commit/4d2d098d95e34cfd09cd5258ca9623974318598b))


### ⚡ Performance

* **campos:** validação de e-mail sem Zod no navegador ([1d05e11](https://github.com/SenaProjetos/senahub/commit/1d05e11e47cec34bbe15fd531ffca0d9aa79cf47))
* **chat:** sincronia dos canais de projeto em lote ([3aadf1b](https://github.com/SenaProjetos/senahub/commit/3aadf1b04ce4ac3bf55329008492718b7f034a1d))
* **cliente:** Zod fora do carregamento de 26 páginas ([2faece7](https://github.com/SenaProjetos/senahub/commit/2faece76236c0ccd5ddeef190de6d4aefb3e7313))
* **dashboard:** leituras do layout em paralelo e overrides lidos uma vez por render ([cd4299c](https://github.com/SenaProjetos/senahub/commit/cd4299c972ae8e10c19e1f122433188588e5e4b7))
* **documentos:** Google Fonts só onde o documento usa a família ([3649e1d](https://github.com/SenaProjetos/senahub/commit/3649e1d14b400580a8549109cefab9028b2ee366))
* **shell:** chat, sair, QR e recorte de foto carregados sob demanda ([246a5de](https://github.com/SenaProjetos/senahub/commit/246a5de4d67d821bb9b129f7122abba73c1bb5ad))


### ♻️ Refatorações

* **ferramentas:** remove a calculadora de vento da NBR 6123:1988 ([3d486aa](https://github.com/SenaProjetos/senahub/commit/3d486aaebd9b0d6e399ee1eff6db5e2e70011fbc))

## [1.39.1](https://github.com/SenaProjetos/senahub/compare/v1.39.0...v1.39.1) (2026-12-09)


### 🐛 Correções

* **arquivos:** arquivo igual à revisão anterior só recusa quando nada mudou ou o PDF ficou velho ([9368c4d](https://github.com/SenaProjetos/senahub/commit/9368c4d58eebb99ab7781dd64ebfd38a7b5211c1))
* **arquivos:** texto técnico com forma de código não trava o envio pelo carimbo ([7351c8a](https://github.com/SenaProjetos/senahub/commit/7351c8abf1dec419a2b6b22906a8f244b610a18d))
* **projetos:** caixas de seleção na nomenclatura no lugar dos botões que trocavam o texto ([55b7342](https://github.com/SenaProjetos/senahub/commit/55b7342dc751bb2427cda8157da2fcc563d21c3e))

## [1.39.0](https://github.com/SenaProjetos/senahub/compare/v1.38.0...v1.39.0) (2026-12-07)


### ✨ Funcionalidades

* **financeiro:** lançamentos de caixa novos e leitura de documentos ([023dadd](https://github.com/SenaProjetos/senahub/commit/023dadd9fc201a942c183c9f59d9dc50453f9353))
* **planejamento:** compacta do controle sem início/término e responsáveis no gantt ([cd57d31](https://github.com/SenaProjetos/senahub/commit/cd57d31d0fe5effc43d2be037930601730b0bf0f))


### 🐛 Correções

* **arquivos:** página do QR sem a frase do rodapé ([043f53c](https://github.com/SenaProjetos/senahub/commit/043f53c3a55d896a77129a8a32b8b16e9498cd76))
* **financeiro:** anexo de lançamento só pelo caminho que a rota gravou ([8e67da4](https://github.com/SenaProjetos/senahub/commit/8e67da4dbe0a8006c2ed8b8d76b549cf0dff5eef))
* **financeiro:** pendências da auditoria dos lançamentos ([70ca996](https://github.com/SenaProjetos/senahub/commit/70ca996f85060e346fbfbc2c22361f018a7247dd))
* **planejamento:** hora da pessoa só nos dias da escala dela e ciclo de predecessoras com o caminho ([3e8526a](https://github.com/SenaProjetos/senahub/commit/3e8526a6881dcff82449a01d4ed8adb327efde4f))

## [1.38.0](https://github.com/SenaProjetos/senahub/compare/v1.37.0...v1.38.0) (2026-12-06)


### ✨ Funcionalidades

* **arquivos:** carimbar o QR no PDF ([49bb043](https://github.com/SenaProjetos/senahub/commit/49bb04309e10bc7a4b0b2ca3314eaa5ff8271af1))
* **arquivos:** configuração e código do QR da prancha ([6618a68](https://github.com/SenaProjetos/senahub/commit/6618a68b7e720f575b0d863329997a126c7e0871))
* **arquivos:** página pública do QR da prancha ([9314373](https://github.com/SenaProjetos/senahub/commit/9314373d5433c88e8da4f4dde44a3d95b3aa3a2a))
* **arquivos:** posição e módulos do QR da prancha ([aa22e64](https://github.com/SenaProjetos/senahub/commit/aa22e64adb312259a0bdf00723c2dcb1caa1f168))
* **arquivos:** pranchas liberadas para obra saem com QR no portal e no link ([eeb02e3](https://github.com/SenaProjetos/senahub/commit/eeb02e312dcb13d5a73d1e0d65a9af6683f43b75))
* **arquivos:** registro de documentos do projeto em Excel ([3c4ac98](https://github.com/SenaProjetos/senahub/commit/3c4ac98d5245aa5b939aeca33e010e9e76300fd4))
* **arquivos:** servir prancha com QR a partir do cache ([e1d510b](https://github.com/SenaProjetos/senahub/commit/e1d510be436cc34a83ec75582679a0936c6e945e))
* **certidoes:** site para emitir/renovar e Visualizar/Baixar na lista ([410775a](https://github.com/SenaProjetos/senahub/commit/410775a01e398ce108dbea3791b381725a997d61))
* **configuracoes:** QR na prancha — ligar, testar e baixar com QR ([f6c8669](https://github.com/SenaProjetos/senahub/commit/f6c8669c548ad1a311f2ee41643c45d6bb5e5275))
* **coordenacao:** caixa de corte desenhada na tela, com alças para arrastar ([edb0179](https://github.com/SenaProjetos/senahub/commit/edb0179cd81c4cf1dce4538d024ae8f47746c609))
* **coordenacao:** conflitos no jeito do Navisworks — painel lateral, árvore de seleção e testes salvos ([49c97e2](https://github.com/SenaProjetos/senahub/commit/49c97e259a2dd8b2c63303aacac9c204ef1c8843))
* **coordenacao:** cores por disciplina, progresso dos conflitos e pisos pela altura ([ef72159](https://github.com/SenaProjetos/senahub/commit/ef72159ac4321886bd9bec3bbd1f55b32bba79d9))
* **coordenacao:** face cortada preenchida, luz nova e qualidade Leve/Normal no visualizador 3D ([f0d52a5](https://github.com/SenaProjetos/senahub/commit/f0d52a5105351488bf04059d1d424aa5f6cf4622))
* **coordenacao:** insolação e passeio pelas vistas no portal do cliente ([218c1af](https://github.com/SenaProjetos/senahub/commit/218c1af02b3e4b9f2c27299db87d06b93cd56266))
* **coordenacao:** luz de céu, sombra do sol, fundo e estilo de apresentação no 3D ([162b44c](https://github.com/SenaProjetos/senahub/commit/162b44c45ad6581fa5cf52967d6a599da0832f80))
* **coordenacao:** mapa da localização, giro na seleção, andar da vista e painéis do 3D ([11a1e46](https://github.com/SenaProjetos/senahub/commit/11a1e46f507487ae444258597ce7e23b6fcbfbfd))
* **coordenacao:** navegação, menu do botão direito e andar com gravidade no 3D ([2570da7](https://github.com/SenaProjetos/senahub/commit/2570da7a26626802ba5a4ec5ff7e7ea4e83f9dcc))
* **coordenacao:** pilares em trechos nos pisos móveis e relatório de conflitos legível ([b33358d](https://github.com/SenaProjetos/senahub/commit/b33358dd1ac976232806c70212ff72fbbbe66f75))
* **coordenacao:** pisos móveis no visualizador 3D ([5435d59](https://github.com/SenaProjetos/senahub/commit/5435d5961dd1ee90686fd441506b34f1f3344e8a))
* **coordenacao:** qualidade Alta e vista ortogonal no visualizador 3D ([9bcb701](https://github.com/SenaProjetos/senahub/commit/9bcb7010446db338d1547c8462e876c5092ccbbe))
* **coordenacao:** refinar ao parar, giro automático e imagem em alta resolução no 3D ([d0e6376](https://github.com/SenaProjetos/senahub/commit/d0e6376b45e10f5cf8cde50e55734120142ac86c))
* **coordenacao:** relatório de conflitos novo, BCF e Excel ([4582bae](https://github.com/SenaProjetos/senahub/commit/4582baeedc1808bff98e06a37d58b8953df98db4))
* **coordenacao:** snap com símbolo do CAD, filtro por tipo nos conflitos e planta de locação no relatório ([c20449a](https://github.com/SenaProjetos/senahub/commit/c20449a5a012209f31cb5f3478da48385f6a07b5))
* **coordenacao:** solo no nível do projeto e rolagem nos painéis do 3D ([f974b54](https://github.com/SenaProjetos/senahub/commit/f974b544ae3158328698e8c17a563cc076cdc662))
* **diario:** entrada da coordenação ligada a uma atividade da EAP ([5f77e7a](https://github.com/SenaProjetos/senahub/commit/5f77e7a3165b557cc06a9d4f7f29ff27271f1b66))
* **docs:** catálogo do sistema para o Projeto do claude.ai ([309b92f](https://github.com/SenaProjetos/senahub/commit/309b92f43aabfbbd14df8b2302c9f04ed2da4f8c))
* **planejamento:** alcance, custo da hora e fatos dos relatórios ([d29ee18](https://github.com/SenaProjetos/senahub/commit/d29ee188350e0bd82b261dbcce92c721428fc10b))
* **planejamento:** campo de anotação na linha da EAP e ligação do diário com a atividade ([3294e25](https://github.com/SenaProjetos/senahub/commit/3294e25ae9871943c9f7a98c4c97f0ec07cf1305))
* **planejamento:** carga inicial do dicionário de tarefas ([580d4b8](https://github.com/SenaProjetos/senahub/commit/580d4b8d5f888191387cdeb0bb2e00e1102206c3))
* **planejamento:** classificação assistida das EAPs em andamento ([8fc6308](https://github.com/SenaProjetos/senahub/commit/8fc63081415ee82af7e09c842ffcc3a25c3fa622))
* **planejamento:** conta principal e aviso do dicionário ([3f4d025](https://github.com/SenaProjetos/senahub/commit/3f4d025cc87fe6029b534346897bea2d62b55564))
* **planejamento:** escolher tarefa do dicionário na EAP ([08038a8](https://github.com/SenaProjetos/senahub/commit/08038a838275d3b629a09ee0345a6d6c00dbbccd))
* **planejamento:** Excel dos relatórios por tarefa ([52e041e](https://github.com/SenaProjetos/senahub/commit/52e041e98040117efd71281b30364ef5542edc83))
* **planejamento:** gestão do dicionário e dos sistemas ([f77fd9c](https://github.com/SenaProjetos/senahub/commit/f77fd9ca1d52dce3640faab91e14b40a719e8d8a))
* **planejamento:** gráficos SVG dos relatórios ([7e399e6](https://github.com/SenaProjetos/senahub/commit/7e399e68b5d448aae9bda9079635093dd9da4baa))
* **planejamento:** ícone de anotação na EAP, atividade no diário e coluna no Excel ([74ea654](https://github.com/SenaProjetos/senahub/commit/74ea65477bf1cf0af314e4ab9a252ca059bac82a))
* **planejamento:** largura das colunas ajustável no Planejamento geral ([1288fd2](https://github.com/SenaProjetos/senahub/commit/1288fd29c47a03a6b3ece5154a4d5329a2c9ef80))
* **planejamento:** modelos de EAP guardam a tarefa do dicionário ([52b17fe](https://github.com/SenaProjetos/senahub/commit/52b17fe144914c4dd3dca162e1589607d10ad390))
* **planejamento:** motor de horas por período dos relatórios ([65bcdf8](https://github.com/SenaProjetos/senahub/commit/65bcdf85dfe567961b31816a83fa9213382dcd41))
* **planejamento:** motor de tarefas concluídas dos relatórios ([d03a998](https://github.com/SenaProjetos/senahub/commit/d03a99835f5942845b7a18ef4d2fe444c86ebf61))
* **planejamento:** nome das tarefas do dicionário em maiúsculas ([dac7446](https://github.com/SenaProjetos/senahub/commit/dac7446578f5eee0ce5fe25cbc569e42440b9c7e))
* **planejamento:** painel, ranking de estouros e modo apresentação nos relatórios ([fea5e1c](https://github.com/SenaProjetos/senahub/commit/fea5e1cf2f687a30cf1125b106c1cf0925bbf1bb))
* **planejamento:** parâmetros dos relatórios por tarefa ([cfd3bf9](https://github.com/SenaProjetos/senahub/commit/cfd3bf9bc6a133d4c107ed5c3299b51980419e29))
* **planejamento:** pedido de tarefa nova no dicionário ([7b31a37](https://github.com/SenaProjetos/senahub/commit/7b31a373cfc8e9066f7ef7c017676066b063aeef))
* **planejamento:** permissão e leitura dos relatórios por tarefa, faixas de área ([4fc54b8](https://github.com/SenaProjetos/senahub/commit/4fc54b895ee2a6c3fdf721fa89ab59895443cb6b))
* **planejamento:** regras do dicionário de tarefas ([96ceb10](https://github.com/SenaProjetos/senahub/commit/96ceb101a0f64fe3aa4e517966b85a2d5b02e7e4))
* **planejamento:** salvar anotação da linha com trava pelo conteúdo ([46a89e3](https://github.com/SenaProjetos/senahub/commit/46a89e3ba1230c8eb4c774eecb2dd3fdf64b6303))
* **planejamento:** script para apagar as EAPs de teste antigas ([b510271](https://github.com/SenaProjetos/senahub/commit/b510271d50a039f841ac4c18f7e0c68537aec2ac))
* **planejamento:** script para apagar as EAPs de teste antigas ([887ef3b](https://github.com/SenaProjetos/senahub/commit/887ef3bdc0829a0995307e913071f46d493c4ed5))
* **planejamento:** script para tirar as pessoas das EAPs de teste antigas ([444a3d6](https://github.com/SenaProjetos/senahub/commit/444a3d6298f88203a52b8111ff0cb385b52bbea4))
* **planejamento:** seção Anotações no painel da linha e registro no diário ([083533a](https://github.com/SenaProjetos/senahub/commit/083533a7a617e818dbd9ffdd72713b005f105a01))
* **planejamento:** sugestão de tarefa do dicionário na importação ([b6d3ae6](https://github.com/SenaProjetos/senahub/commit/b6d3ae6dc719199ff27e9738e1e276471621b89c))
* **planejamento:** tabelas do dicionário de tarefas e GEN ([59ce17a](https://github.com/SenaProjetos/senahub/commit/59ce17a9a9dec6dc935393b7a471eb69a3b66962))
* **planejamento:** tarefa do dicionário na linha da EAP ([54718d3](https://github.com/SenaProjetos/senahub/commit/54718d3f47e729ed1dd5be23bb444147c8f789bc))
* **planejamento:** tela de relatórios por tarefa — tabela por dimensão ([39a8786](https://github.com/SenaProjetos/senahub/commit/39a8786b58a25bff6d08724c12c06928a501be42))
* **planejamento:** tela do dicionário de tarefas ([277ebc7](https://github.com/SenaProjetos/senahub/commit/277ebc7576c7acbece47fa27bd183d6fbed22f7c))
* **planejamento:** tipos, estatística e períodos dos relatórios por tarefa ([f664249](https://github.com/SenaProjetos/senahub/commit/f6642498baf067e8276745dd296dc8400f301a10))
* **planejamento:** visões salvas dos relatórios por tarefa ([b60210f](https://github.com/SenaProjetos/senahub/commit/b60210f24e70e271e3512e8fee57eeea5782d3a6))


### 🐛 Correções

* **arquivos:** QR na prancha — freios do carimbo, .zip com orçamento, limpeza na purga e textos ([5062b6b](https://github.com/SenaProjetos/senahub/commit/5062b6b7021db377d590dc0a1bf098d26edf46f7))
* **configuracoes:** trilha com "QR na prancha" ([026ac74](https://github.com/SenaProjetos/senahub/commit/026ac74543e49f620424c385ea8ef5c58ff10ef8))
* **coordenacao:** achados da revisão do visualizador 3D (estilo, vazamentos, imagem) ([1e2a04f](https://github.com/SenaProjetos/senahub/commit/1e2a04fea2ed7ab653edc8bf962b8d5e4f8dbb33))
* **coordenacao:** câmera fora do olho no modo andar e ambientes no mini-mapa ([0f6cfb9](https://github.com/SenaProjetos/senahub/commit/0f6cfb987102723a725b8638b93a41e773d0e906))
* **coordenacao:** contagem de situação igual à lista e rótulo do eixo do corte ([57f1a2e](https://github.com/SenaProjetos/senahub/commit/57f1a2e13239fe12c11f34257c3885dafb107e76))
* **coordenacao:** criar teste de conflito só com o nome ([5206671](https://github.com/SenaProjetos/senahub/commit/5206671b73f4505d0e051e4c34ef45430f3c99e2))
* **coordenacao:** relatório de conflitos em modelo grande sem "Memory overflow" ([a290a1a](https://github.com/SenaProjetos/senahub/commit/a290a1a9e7d8d5aa506fdd1ce443cb4b5fee81cd))
* **planejamento:** achados da revisão completa do dicionário de tarefas ([1e58673](https://github.com/SenaProjetos/senahub/commit/1e5867368670c61309bcff214522c62e5be299ee))
* **planejamento:** achados da revisão do dicionário de tarefas ([b578290](https://github.com/SenaProjetos/senahub/commit/b578290f8cb4a681e72d04393e8f16d67ae60c07))
* **planejamento:** achados da revisão dos relatórios por tarefa ([209cafd](https://github.com/SenaProjetos/senahub/commit/209cafd9bf6b4137ce439f3ff880523888bfaeba))
* **planejamento:** achados menores dos relatórios por tarefa ([5ca3f64](https://github.com/SenaProjetos/senahub/commit/5ca3f6453c96aa190e25cf9da4ba6a0c064c4ff6))
* **planejamento:** desfazer religa o diário, conflito da anotação com escolha, erro da lista do diário ([ef638fa](https://github.com/SenaProjetos/senahub/commit/ef638fa953d37cefd72761afadfbba869bccba04))
* **planejamento:** nome da barra cortado na margem esquerda dos gráficos ([9bd7b69](https://github.com/SenaProjetos/senahub/commit/9bd7b69b2830d83807199f4182e855087d25d913))
* **planejamento:** permissão dos relatórios só para sócio com usuário interno ativo ([a782e0a](https://github.com/SenaProjetos/senahub/commit/a782e0a3b6cfbcc4689cd24a2f15169d4fb6c782))
* **planejamento:** trilha e texto do diálogo do dicionário ([c99fcf8](https://github.com/SenaProjetos/senahub/commit/c99fcf89e14e2c7f80f0fa68db667398b1eb5559))
* **recursos:** tirar desligados do pool e marcar "Desligado" quem segue na EAP ([055d5f5](https://github.com/SenaProjetos/senahub/commit/055d5f5af410367cbdedf8c65f130fbe76374638))
* **ui:** texto legível nos selos de situação e setas na barra do visualizador 3D ([be0e220](https://github.com/SenaProjetos/senahub/commit/be0e2200434b9a02a1b419e7872adc7bd4bb68f5))


### ♻️ Refatorações

* **arquivos:** leitura de texto do PDF por bytes e por página ([c37dbb0](https://github.com/SenaProjetos/senahub/commit/c37dbb0459cf9f1495bfcb38c5a48f42e004ae26))

## [1.37.0](https://github.com/SenaProjetos/senahub/compare/v1.36.0...v1.37.0) (2026-12-01)


### ✨ Funcionalidades

* **inputs:** disciplina da seção pelo catálogo e inclusão no projeto ([d635df3](https://github.com/SenaProjetos/senahub/commit/d635df3becaab33e3f9135bf8b0599b549d7af37))
* **inputs:** perguntas do briefing editáveis por projeto ([65e1ca9](https://github.com/SenaProjetos/senahub/commit/65e1ca9fb6cab63b267bf50b3830b47840cd972d))
* **treinamentos:** ações do vídeo na gestão ([2b0a24d](https://github.com/SenaProjetos/senahub/commit/2b0a24d769b1a3322006b679f3b63ddc18faa180))
* **treinamentos:** alcance e resumo do engajamento ([f07987d](https://github.com/SenaProjetos/senahub/commit/f07987da7d226fc88e8e21cb01a55b0a6a5abc29))
* **treinamentos:** leitura, actions e smoke do catálogo ([cf864c1](https://github.com/SenaProjetos/senahub/commit/cf864c15b383668948baa9ad764b87fe9df7b95c))
* **treinamentos:** leituras do engajamento por vídeo e por pessoa ([0edf537](https://github.com/SenaProjetos/senahub/commit/0edf537e700c89628e5e9674252158df93cad243))
* **treinamentos:** lista, página do vídeo e ligação com os guias ([ee6f214](https://github.com/SenaProjetos/senahub/commit/ee6f2140ce4321b7efbc24fa8536d20af012726d))
* **treinamentos:** player do YouTube com fachada e capítulos ([e4dfd96](https://github.com/SenaProjetos/senahub/commit/e4dfd962799623eaa2147ed9229c68f7249fb84c))
* **treinamentos:** player registra o que foi assistido e a pessoa vê o próprio progresso ([b4bff84](https://github.com/SenaProjetos/senahub/commit/b4bff84cbd88df9b2da67feb9bbdc4eea8ab4db7))
* **treinamentos:** prévia do YouTube e escrita do catálogo ([500469d](https://github.com/SenaProjetos/senahub/commit/500469debbacf52b573a42f175dc375d60446aaf))
* **treinamentos:** registra trechos assistidos e trava excluir e trocar link ([a6b3a88](https://github.com/SenaProjetos/senahub/commit/a6b3a884ead20724957f6a0bcae069ead26dd7c4))
* **treinamentos:** regras de blocos assistidos e coletor do player ([75f90ad](https://github.com/SenaProjetos/senahub/commit/75f90adf6fed505d35d5a25036b8f3143c6f58f8))
* **treinamentos:** regras de link do YouTube, capítulos, setor e busca ([172f60f](https://github.com/SenaProjetos/senahub/commit/172f60f575eed72e278fdcfaac2ffd8adf5c42e5))
* **treinamentos:** relatório de engajamento por vídeo e por pessoa ([a254d4d](https://github.com/SenaProjetos/senahub/commit/a254d4d9fb3f960a167daba7ad6269d0b4d59bfb))
* **treinamentos:** tabela de vídeos de treinamento e permissão de gestão ([e1ff435](https://github.com/SenaProjetos/senahub/commit/e1ff43584f819bc862772d8da49a8e394af28199))
* **treinamentos:** tabela de visualizações dos vídeos ([16a3494](https://github.com/SenaProjetos/senahub/commit/16a3494bd5794865e9ff1b35a7f6f769539b578d))
* **treinamentos:** tela de gestão dos vídeos ([d4ab7a8](https://github.com/SenaProjetos/senahub/commit/d4ab7a8c5db4371a0595d380fe941f994cfb4d3b))


### 🐛 Correções

* **treinamentos:** acabamento de telas, acessibilidade e mensagens ([2d2f952](https://github.com/SenaProjetos/senahub/commit/2d2f9524020f9ad077f850609af282ecda2e7877))
* **treinamentos:** achados da revisão do engajamento ([02319e2](https://github.com/SenaProjetos/senahub/commit/02319e250e683b67b5e953e4e3ae998e095902f0))
* **treinamentos:** achados da revisão no formulário, no player e na disciplina ([6dc46cb](https://github.com/SenaProjetos/senahub/commit/6dc46cbd33802b8eb60b2ae5f7e742c284d95951))
* **treinamentos:** capítulo com minutos inválidos, linha vazia de visualização e vídeo fora do ar ([1aba49f](https://github.com/SenaProjetos/senahub/commit/1aba49fce619394222f047e5855bee8785c340d1))
* **treinamentos:** faixa do guia carrega em Suspense, sem divergir a hidratação ([aadac6c](https://github.com/SenaProjetos/senahub/commit/aadac6c8c162fde692c6da8093a217dfb54218b9))

## [1.36.0](https://github.com/SenaProjetos/senahub/compare/v1.35.0...v1.36.0) (2026-11-29)


### ✨ Funcionalidades

* **arquivos:** alcance escolhe as pastas do cliente (obra = só Liberado para obra) ([d3bd03e](https://github.com/SenaProjetos/senahub/commit/d3bd03e90aa9e5db0a4f83b276baec637b083723))
* **auth:** esqueci minha senha por link no e-mail ([95ed30a](https://github.com/SenaProjetos/senahub/commit/95ed30ab60e2b00b0c437dad34930ff3dde6df37))
* **configuracoes:** conta de obra no cadastro de usuários ([eee3843](https://github.com/SenaProjetos/senahub/commit/eee3843647a8d09dd2605745d779c619396e24f4))
* **dashboard:** datas comemorativas no herocard ([579224c](https://github.com/SenaProjetos/senahub/commit/579224c1c20aa974edc5aea66b0d11d0dc1aa191))
* **dashboard:** herocard com céu de Recife, faixa do dia e tempo de casa ([92de272](https://github.com/SenaProjetos/senahub/commit/92de272715caf12eb8ec53492cf3bb2f6cdd3513))
* **ferramentas:** libera Cargas e demanda e leva até ela pela galeria ([0eec29a](https://github.com/SenaProjetos/senahub/commit/0eec29ac8ee2b6b73623ea92bfba3e0f40300c7a))
* **ferramentas:** libera Corrente e Demanda e tira a tarja do estudo de cargas ([4283e12](https://github.com/SenaProjetos/senahub/commit/4283e12615cb282dc8097ab477f8d37566bc465c))
* **legal:** termo de uso da conta de obra ([0d5feaf](https://github.com/SenaProjetos/senahub/commit/0d5feaf35eb5e958c77e12bca05d62b9d9d20c83))
* **planejamento:** alerta de conflito de recurso no cronograma ([2b9da87](https://github.com/SenaProjetos/senahub/commit/2b9da8728b18c49aa9fb3d0e9ded7ed3552e8b07))
* **planejamento:** aprovar e nova linha de base gravam o combinado nos cards ([18682ef](https://github.com/SenaProjetos/senahub/commit/18682ef60e4f967d70135a89b91d0e623813b8a4))
* **planejamento:** árvore efetiva e trava das datas do card pela EAP ([c7c9f4b](https://github.com/SenaProjetos/senahub/commit/c7c9f4bfb9d621506fecb4830cc84ded58f27dd6))
* **planejamento:** atalho da EAP para as disciplinas do projeto ([e8b2b4c](https://github.com/SenaProjetos/senahub/commit/e8b2b4cff7a1332c6be9ac1554e206d3033d6c1f))
* **planejamento:** atalho para o pool de recursos no Planejamento ([0515b90](https://github.com/SenaProjetos/senahub/commit/0515b9056ac857ea8fe95357dba1cd8a28c95447))
* **planejamento:** Atualizar tarefa conclui 100% sem término pelo planejado ([0c3ac48](https://github.com/SenaProjetos/senahub/commit/0c3ac483b3325515ce12ac94cf1b3485827163d6))
* **planejamento:** aviso em cascata ao registrar data real ou Data de Status (pool de recursos, parte 3) ([ae638b7](https://github.com/SenaProjetos/senahub/commit/ae638b7f15c9112a661c80e914be8374ec53755b))
* **planejamento:** carga das linhas em 100% sem datas e manual ([1765a1a](https://github.com/SenaProjetos/senahub/commit/1765a1af89e48d6d4871bcd062efcde580b01f8d))
* **planejamento:** célula e painel concluem 100% sem datas pelo planejado ([ac5e98c](https://github.com/SenaProjetos/senahub/commit/ac5e98c49446dd4191c6ee8b6a4839eeb3de7b43))
* **planejamento:** combinado da base por par e trava do prazo lida no banco ([be20591](https://github.com/SenaProjetos/senahub/commit/be2059126edf75cb6d2f7729d63901c3884d52be))
* **planejamento:** completar a equipe na linha de base (horas e custo, só atividades não iniciadas) ([3be7ffa](https://github.com/SenaProjetos/senahub/commit/3be7ffa236893dee82367325b9075a5667ab0e90))
* **planejamento:** gerar a EAP pelas fases dos cards ([1eca7f0](https://github.com/SenaProjetos/senahub/commit/1eca7f0136f718e5db7a9b36daf5f83c9ad819fb))
* **planejamento:** horas automáticas no perfil e aviso de atividades sem hora ([c8ff73b](https://github.com/SenaProjetos/senahub/commit/c8ff73b788b33a44c63007bcaaac9449fc4adbf2))
* **planejamento:** linha da EAP herda disciplina e fase do agrupamento ([71390db](https://github.com/SenaProjetos/senahub/commit/71390db058378c04b48742b299bf9f91da31c7ab))
* **planejamento:** motor quebra a atividade em pedaços pelas pausas ([780082b](https://github.com/SenaProjetos/senahub/commit/780082b1d9051152461ee911f8f13f88acd407a0))
* **planejamento:** pausar atividade (livre no aprovado, aviso à coordenação e em cascata) ([9b5b8db](https://github.com/SenaProjetos/senahub/commit/9b5b8dbf770521c5a34571da7fceec4071c22191))
* **planejamento:** pausas e pedaços gravados na linha da EAP ([cc62cee](https://github.com/SenaProjetos/senahub/commit/cc62ceea2f6de637c9a555ac8e969bb4a05ccf0e))
* **planejamento:** pausas no painel da linha e barra dividida no Gantt da EAP ([2ca3a51](https://github.com/SenaProjetos/senahub/commit/2ca3a51ac245697053afea1b64c61b42c4ed8d69))
* **planejamento:** Planejamento geral com todos os cronogramas (pool de recursos, parte 5) ([562dbf2](https://github.com/SenaProjetos/senahub/commit/562dbf2cd4fcc5ede8fd9221b6bea58f9854ca80))
* **planejamento:** pool de recursos — horas automáticas, dedicação e conflito por dia ([33e7028](https://github.com/SenaProjetos/senahub/commit/33e7028b550540b33d6971f655323fd14085a679))
* **planejamento:** prévia das datas dos cards ao aprovar e replanejar ([6f23277](https://github.com/SenaProjetos/senahub/commit/6f23277cd199ce322db4ec52e8b1130a323cf423))
* **planejamento:** regra da data do card pelo combinado da EAP ([09c1a7e](https://github.com/SenaProjetos/senahub/commit/09c1a7e989d35aa759ccd3c0887b3c0a435b61b8))
* **planejamento:** regra da EAP pelas fases dos cards ([fea7b47](https://github.com/SenaProjetos/senahub/commit/fea7b4707283f7ba7bebf06c88b3957a1177f4ad))
* **planejamento:** regra de concluir pelo planejado (100% sem datas reais) ([4051819](https://github.com/SenaProjetos/senahub/commit/4051819381d9cfd382ce0cd0c3780fb7257d7fec))
* **planejamento:** regras puras da pausa na atividade ([e9c2f3e](https://github.com/SenaProjetos/senahub/commit/e9c2f3eed54b2314237e87d9b192542315b7593c))
* **planejamento:** término do marco editável e barra de estrutura em linha própria ([85f6961](https://github.com/SenaProjetos/senahub/commit/85f6961420197237503ec60797870c16dcc23b03))
* **ponto:** atividade em pausa não é sugerida; pausas na exportação e no manual ([df31a9d](https://github.com/SenaProjetos/senahub/commit/df31a9d7906bce7f9236c67a2329f8930111cf5a))
* **portal:** agendar, remarcar e cancelar reunião; ata ligada à reunião ([ca551bd](https://github.com/SenaProjetos/senahub/commit/ca551bd34bf9ac77037529c8c18ba73a2970891d))
* **portal:** cartão Agenda do cliente ([5d8d2a2](https://github.com/SenaProjetos/senahub/commit/5d8d2a2f7b1afde44b88be8b674bbf885d72c710))
* **portal:** conferência de previsão e avisos da agenda no resumo diário ([8a5778a](https://github.com/SenaProjetos/senahub/commit/8a5778a656e2dd52e81174d99fec503750fa5741))
* **portal:** criar e editar conta de obra (lista de obras, empresa, acesso até) ([3818483](https://github.com/SenaProjetos/senahub/commit/38184836579510155d684a6483e3835dccadff2c))
* **portal:** itens da agenda no resumo diário (regras puras) ([b4edeca](https://github.com/SenaProjetos/senahub/commit/b4edeca51f2354bb2b6fc979c7585aba18f46e6f))
* **portal:** leituras da agenda para cliente e equipe ([b3cf6b1](https://github.com/SenaProjetos/senahub/commit/b3cf6b13f7afcf58662a06d8f3dd41dc5df46724))
* **portal:** nota de motivo por marco da agenda ([4492a97](https://github.com/SenaProjetos/senahub/commit/4492a9772740ed50437dbc9c7b3071a2108ddf64))
* **portal:** porta dos arquivos aceita conta de obra (só Liberado para obra) ([ac41a34](https://github.com/SenaProjetos/senahub/commit/ac41a3422df14dbc3907171a647dce4693232155))
* **portal:** regras puras da conta de obra ([c093009](https://github.com/SenaProjetos/senahub/commit/c0930091e338efc8f599a9d24415d535b1c51c16))
* **portal:** regras puras das reuniões agendadas ([7e66b34](https://github.com/SenaProjetos/senahub/commit/7e66b3461be5568a1827dc411b2888f7102c4c0d))
* **portal:** regras puras dos marcos da agenda ([4f81683](https://github.com/SenaProjetos/senahub/commit/4f81683b26abe18458afd04af1af4dff0e995a64))
* **portal:** resumo diário de obra (liberada, substituída, retirada) ([008f16d](https://github.com/SenaProjetos/senahub/commit/008f16d70018f1a193545ac9c191e064d8fdd932))
* **portal:** seção Agenda da equipe ([02bbe43](https://github.com/SenaProjetos/senahub/commit/02bbe437ebfd010c9036952e5f6d9a2bb2919cad))
* **portal:** tabelas da agenda (marco e reunião agendada) ([1a68017](https://github.com/SenaProjetos/senahub/commit/1a680171090e416acd7340e6d16c5ca807df281f))
* **portal:** tabelas da conta de obra e termo de obra no enum ([234fbbe](https://github.com/SenaProjetos/senahub/commit/234fbbe8db9c972075f59002c9233753d0980eba))
* **portal:** telas da conta de obra (lista, pasta, prancha e 3D só leitura) ([b90b80a](https://github.com/SenaProjetos/senahub/commit/b90b80aa93d4e654d2cb6ba034e375b508fa79bb))
* **projetos:** datas do card travadas pelo cronograma aprovado ([dd9b6b5](https://github.com/SenaProjetos/senahub/commit/dd9b6b53057aead1557b71bcc1bd3a1ecaaeb2db))
* **projetos:** projeto nas janelas de adicionar disciplina e dica no painel da EAP ([22954b6](https://github.com/SenaProjetos/senahub/commit/22954b6dbebe568dc10ed832229a82809ecafd69))
* **projetos:** quem tem acesso de obra na aba Cliente ([84f2b3c](https://github.com/SenaProjetos/senahub/commit/84f2b3cb09a9d1f0a04c9f88f9995c06e7b8e57e))
* **recursos:** arrastar na tela por pessoa (pool de recursos, parte 4) ([b4c55eb](https://github.com/SenaProjetos/senahub/commit/b4c55ebb4345bd4a71c3e3f6c895f2b91c1074ce))
* **recursos:** dia de pausa não conta hora na carga e nos conflitos ([23209ce](https://github.com/SenaProjetos/senahub/commit/23209cec4d7d50f57bd0bd9801339e5306cf35dd))
* **recursos:** parceiro externo com nome (pool de recursos, parte 6) ([5b575cb](https://github.com/SenaProjetos/senahub/commit/5b575cb759d62fc5d241113278c212192c8d04ec))
* **recursos:** pausar e retomar pela tela por pessoa; Planejamento geral em pedaços ([f0c53c0](https://github.com/SenaProjetos/senahub/commit/f0c53c01b8dc1ca187a2b4a0e54ab04b55b19391))
* **recursos:** tela por pessoa (pool de recursos, parte 2) ([47328ba](https://github.com/SenaProjetos/senahub/commit/47328ba8cc5e51dc7fcc1cacd06f124ffe1db409))
* **rh:** recesso em período no calendário de feriados ([afc85fb](https://github.com/SenaProjetos/senahub/commit/afc85fbba84a60801beacc85acb82a93a9f9d5d9))


### 🐛 Correções

* **planejamento:** aprovar travado enquanto a prévia dos cards carrega ([b4b85ce](https://github.com/SenaProjetos/senahub/commit/b4b85cec4f59d851a1d989f0be371771a54a85ba))
* **planejamento:** barra de seleção da EAP na barra da tela ([26b2a8f](https://github.com/SenaProjetos/senahub/commit/26b2a8f914c5ef06a0b3110e872369a97b3e64b4))
* **planejamento:** carga do card × EAP pula projeto encerrado ([586c8a3](https://github.com/SenaProjetos/senahub/commit/586c8a3a28fb249e923c98c0243594df1505a03a))
* **planejamento:** herança de responsáveis sem consultas paralelas na transação ([eb5585a](https://github.com/SenaProjetos/senahub/commit/eb5585a5e2dad4263bc505a3842d5ad0891b1b7d))
* **planejamento:** linha resumo da EAP não conta como "linha sem fase" ([58b953e](https://github.com/SenaProjetos/senahub/commit/58b953e3efac258b91537a162cb080392b5f4985))
* **planejamento:** pausa — término em linha começada, Salvar sem foto no aprovado e escritas condicionadas ([0e391f6](https://github.com/SenaProjetos/senahub/commit/0e391f66e98152022fcf751fa33cfd41b065398b))
* **planejamento:** pausa como piso no passe de volta e absorção pelo dia da pausa ([b2a0b33](https://github.com/SenaProjetos/senahub/commit/b2a0b33e0f2ae28eb475e8961da36e2f8f97d686))
* **planejamento:** pausa trava pelo conteúdo, término e duração conferem os vãos, conflito de término e só data presa "fica" ([18ce194](https://github.com/SenaProjetos/senahub/commit/18ce1949d977d84c1abe41c659cb67ac7427521d))
* **planejamento:** tela velha não conclui pelo planejado e achados da revisão ([b48f306](https://github.com/SenaProjetos/senahub/commit/b48f30660aaee0c9898d5de6466375b05a5bca41))
* **planejamento:** término digitado numa linha com pausa não conta a pausa como trabalho ([c76902b](https://github.com/SenaProjetos/senahub/commit/c76902b4832ad347bbc1d759fb64024727d57ef0))
* **portal:** agenda — prazo do dia certo, link do Teams no e-mail, sino sem escape e outros achados da revisão ([fab3ab9](https://github.com/SenaProjetos/senahub/commit/fab3ab934638d1ddc553e5f1105e10eb5f40ae9a))
* **portal:** travas e ajustes da revisão da conta de obra ([e11c295](https://github.com/SenaProjetos/senahub/commit/e11c295f77719f44a300388e0afea55b07429db9))
* **projetos:** etapas da disciplina sem travar enquanto salva ([6e20485](https://github.com/SenaProjetos/senahub/commit/6e2048558a8d90df04b42f923b2e2dfb7a422059))
* **projetos:** fase nova de par no cronograma nasce com o combinado; P-08 só quando o prazo muda ([714275c](https://github.com/SenaProjetos/senahub/commit/714275cc61c7b7b4abd19ff33d00e13c0f9bd11e))
* **recursos:** pausa na tela por pessoa recarrega na recusa e barras divididas com nome acessível ([658a56e](https://github.com/SenaProjetos/senahub/commit/658a56e6f102e9d8061a484023ef958243aa4112))


### ⚡ Performance

* listas que salvam item a item sem travar e sem refresh repetido ([b002d6e](https://github.com/SenaProjetos/senahub/commit/b002d6e8eb0ae8ddbf6751e3a3cd5bb617f45e38))
* orçamento, plano de contas e dedicação sem refresh repetido ([913fd88](https://github.com/SenaProjetos/senahub/commit/913fd88db9562235631d73fb89678af3ec1e210c))


### ♻️ Refatorações

* **projetos:** equipe sem papel; coordenação pelo perfil Coordenador ([443b51e](https://github.com/SenaProjetos/senahub/commit/443b51e788164df76f5013cda2f0b18add35cdaa))

## [1.35.0](https://github.com/SenaProjetos/senahub/compare/v1.34.0...v1.35.0) (2026-11-23)


### ✨ Funcionalidades

* **coordenacao:** modo andar em primeira pessoa no 3D (portal e coordenação) ([581c43d](https://github.com/SenaProjetos/senahub/commit/581c43d62784a871115cd0a9d5ec0632da008dca))
* **financeiro:** aceite do cliente nas parcelas a faturar ([cefb10d](https://github.com/SenaProjetos/senahub/commit/cefb10dcef5fe999159e842688d6273cf897b80d))
* **inputs:** bloco Portal do cliente na aba Inputs e link só leitura quando encerrado ([12a52f0](https://github.com/SenaProjetos/senahub/commit/12a52f04e51258050524f8e17db52d3ba72cfffa))
* **inputs:** pedido do portal no briefing, regra do canal na gravação e trava de aviso por projeto ([f3ee18b](https://github.com/SenaProjetos/senahub/commit/f3ee18b485e7159b9c87be71e3798ba8c05b4918))
* **inputs:** pedir e encerrar o briefing pelo portal, com e-mail ao cliente ([33a34f4](https://github.com/SenaProjetos/senahub/commit/33a34f4452e0080c295c1f2c5cd02b9028884458))
* **inputs:** regras do pedido do briefing pelo portal ([151712a](https://github.com/SenaProjetos/senahub/commit/151712a81b714b398c69ef6883a5de1874090571))
* **juridico:** pedir assinatura pelo portal na versão do contrato ([73aac4d](https://github.com/SenaProjetos/senahub/commit/73aac4d830edd2b6b54a09cdcb56c21320a49878))
* **portal:** andamento lido das entregas, também na lista de projetos ([b22837c](https://github.com/SenaProjetos/senahub/commit/b22837c61d474e79d6f374fb790bf17feae464d0))
* **portal:** anexos da conversa com a coordenação ([a9285c8](https://github.com/SenaProjetos/senahub/commit/a9285c83b44d8a01bec66391b97017d211da9cd5))
* **portal:** arquivo do contrato no portal ([7572876](https://github.com/SenaProjetos/senahub/commit/7572876cc91652e74d65c1ed751cde6dc8e9de35))
* **portal:** atas e pendências no portal ([80d1f05](https://github.com/SenaProjetos/senahub/commit/80d1f055ad7bfd7d374eb891f3fd298e90319de0))
* **portal:** avisos e situação dos pedidos de revisão no portal ([432a1b2](https://github.com/SenaProjetos/senahub/commit/432a1b2644727ee9d5ee16d6647697509edbeb39))
* **portal:** card de aprovações de entrega ([008e1b4](https://github.com/SenaProjetos/senahub/commit/008e1b4fc45d8678aca843bf6da425c22d4a2100))
* **portal:** card de contratos e assinatura no portal ([9e211eb](https://github.com/SenaProjetos/senahub/commit/9e211ebfed78d26d34bf89802603e363d0258806))
* **portal:** card de conversa com a coordenação ([132d24a](https://github.com/SenaProjetos/senahub/commit/132d24a58634950b83ae6770969c063eaabc2d50))
* **portal:** cards de andamento por fase e linha do tempo no projeto do cliente ([125fd57](https://github.com/SenaProjetos/senahub/commit/125fd57b29675d2a8e1b6a5dfcaad5b209ca0da8))
* **portal:** cliente preenche o briefing do projeto no portal ([01d09c2](https://github.com/SenaProjetos/senahub/commit/01d09c27ff738ff0fda34d463d1997c5447263a5))
* **portal:** comprovante da resposta registrada por fora ([8810518](https://github.com/SenaProjetos/senahub/commit/88105181d8e99172ecdf82e2946c19949a11641b))
* **portal:** conversa com a coordenação — serviço, avisos e smoke ([00103d8](https://github.com/SenaProjetos/senahub/commit/00103d874847b50068df4487e82350ae79cea275))
* **portal:** estados de carregando e de erro na página do briefing ([a55d3bb](https://github.com/SenaProjetos/senahub/commit/a55d3bbd372ae6758420ef0d80dacdf0be472fe0))
* **portal:** financeiro do cliente com parcelas em aberto e pagas ([9d29cb6](https://github.com/SenaProjetos/senahub/commit/9d29cb68dc6a433610bd33d28529c51a047d2146))
* **portal:** importar ata por arquivo ([e8fe836](https://github.com/SenaProjetos/senahub/commit/e8fe8369938db257f64658493f020f73fe8e96ff))
* **portal:** leitura das anotações do Gemini ([05d77b0](https://github.com/SenaProjetos/senahub/commit/05d77b060039df386010ab101ce7b45db218e22a))
* **portal:** leituras, ações e avisos da aprovação da entrega ([9814803](https://github.com/SenaProjetos/senahub/commit/9814803251bd76303144ecbc2f9c9c8c88c85835))
* **portal:** leituras, ações e avisos das atas ([bef684b](https://github.com/SenaProjetos/senahub/commit/bef684bb0cc3dda4820e348df8fa1c7420d8ba47))
* **portal:** liga e desliga do resumo diário e opção do cliente ([5d21017](https://github.com/SenaProjetos/senahub/commit/5d210175ecf73821699c23bb4dcd3e410d8d3fa5))
* **portal:** marcações do pedido viram rascunhos de apontamento no aceite ([e0601c5](https://github.com/SenaProjetos/senahub/commit/e0601c5687a7b53749992c9fd871b28bc298929a))
* **portal:** modelos 3D das entregas e do cliente, com o realinhamento da coordenação ([8e79711](https://github.com/SenaProjetos/senahub/commit/8e797112c38c08f899adb3c54fea313f3f48baf1))
* **portal:** pedido de assinatura de contrato - tabela e regras ([30ded14](https://github.com/SenaProjetos/senahub/commit/30ded144f40107c33948ba0826fe0bc1432d558c))
* **portal:** pedido de revisão do cliente — modelo, serviço e aprovação ([074def2](https://github.com/SenaProjetos/senahub/commit/074def27ef90a688055d00de8de9433af1461887))
* **portal:** pedido de revisão no modelo 3D vira apontamento da coordenação ([a9b03c4](https://github.com/SenaProjetos/senahub/commit/a9b03c4c5e5457219708d573d45f97142e84f280))
* **portal:** pedir revisão nas entregas e fila da coordenação ([5c2aee5](https://github.com/SenaProjetos/senahub/commit/5c2aee578cef98068e744f0a429442d152708f90))
* **portal:** pedir revisão no modelo 3D ([8bbadaf](https://github.com/SenaProjetos/senahub/commit/8bbadafdab6dcce65d5774956196a267faafcff4))
* **portal:** pedir, cancelar e assinar contrato pelo portal ([f86aa96](https://github.com/SenaProjetos/senahub/commit/f86aa96d9d776b5d16e13ad8cb8e9067e556523a))
* **portal:** regra do andamento por fase e da linha do tempo do cliente ([32e6ce0](https://github.com/SenaProjetos/senahub/commit/32e6ce083255d26e33270b7c4bd3f8ed034d84f0))
* **portal:** regra do resumo diário do cliente ([f2164da](https://github.com/SenaProjetos/senahub/commit/f2164da601838a87ee03101d789aa97c739e1426))
* **portal:** regras do 3D (modelo servido, pavimentos) ([c0260c4](https://github.com/SenaProjetos/senahub/commit/c0260c42c54c1d7170952bcca4856524d9ac3ce3))
* **portal:** regras do pedido de revisão do cliente ([c8b4bdf](https://github.com/SenaProjetos/senahub/commit/c8b4bdfe74e99a2984c25fc043817634958114c7))
* **portal:** resumo diário por e-mail ao cliente às 7h ([212236b](https://github.com/SenaProjetos/senahub/commit/212236bf40c5429145aaf1b400e3bf964e36db0a))
* **portal:** serviço da aprovação da entrega e smoke ([b024406](https://github.com/SenaProjetos/senahub/commit/b0244066c260fd4f55c9774e3a0f1dedaa9824ff))
* **portal:** serviço das atas de reunião e smoke ([7fa8be1](https://github.com/SenaProjetos/senahub/commit/7fa8be1fefcb0a046e3b86bf6ca4df3d6b1a1c9a))
* **portal:** sincronização das versões da ata ([213d58d](https://github.com/SenaProjetos/senahub/commit/213d58d5f04d37cc6a0f3701a046c066e47690a9))
* **portal:** tabelas e regras da aprovação da entrega ([d105963](https://github.com/SenaProjetos/senahub/commit/d105963a651a4e2b23eb27e85f1121b32c699a99))
* **portal:** tabelas e regras da conversa com a coordenação ([6a5b07b](https://github.com/SenaProjetos/senahub/commit/6a5b07b4ac6b5353c9f0463bcaa5e36728cb91b3))
* **portal:** tabelas e regras das atas de reunião ([7e43d89](https://github.com/SenaProjetos/senahub/commit/7e43d89ca317b032f83cd8404bda1e3be95be83b))
* **portal:** visualizador 3D das entregas ([abd12c4](https://github.com/SenaProjetos/senahub/commit/abd12c448de5527c8e249995eea430ac3435a071))
* **portal:** visualizador da prancha com marcações para pedir revisão ([88ebb8b](https://github.com/SenaProjetos/senahub/commit/88ebb8b8b42fc41490b981cc839222d294b1f87f))
* **projetos:** aba Cliente e lista de mensagens de clientes ([d44bcd5](https://github.com/SenaProjetos/senahub/commit/d44bcd5838c938fe367199f684f4d3b71b1ae7f3))
* **projetos:** aprovações de entrega na aba Cliente ([072fa32](https://github.com/SenaProjetos/senahub/commit/072fa32035b5b67f48f9428177abe8533f11a524))
* **projetos:** atas de reunião na aba Cliente ([caf5e5a](https://github.com/SenaProjetos/senahub/commit/caf5e5a0fab3b65159dec4139167651db10cb321))


### 🐛 Correções

* **arquivos:** .zip "completo" só quando o último pedaço foi entregue ([c96c828](https://github.com/SenaProjetos/senahub/commit/c96c8289c3ce927f13653f775a4703bea4855aa1))
* **arquivos:** .zip só conta como baixado quando o pacote termina de sair ([a1a0581](https://github.com/SenaProjetos/senahub/commit/a1a05815317bd6748b25144891b624f4fdc34d48))
* **arquivos:** botão "Ver tudo" legível no escuro, com foco, alvo de toque e nome do arquivo ([bcbe884](https://github.com/SenaProjetos/senahub/commit/bcbe8847d629a4d2aa6740ec66135ab997f76fe0))
* **arquivos:** descrição da revisão com "Ver tudo" quando passa de duas linhas ([ba47bcc](https://github.com/SenaProjetos/senahub/commit/ba47bccce2c2172cdca8e9d98488791d56d92710))
* **coordenacao:** andar fecha a medição e o piso ignora fundações ([6bfcb5b](https://github.com/SenaProjetos/senahub/commit/6bfcb5b851dd228ae871f80b34ee667f36881336))
* **coordenacao:** apontamento do cliente abre na vista dele com qualquer modelo carregado ([00e9167](https://github.com/SenaProjetos/senahub/commit/00e916725f34621270356c10758b0a77844ee1ed))
* **coordenacao:** piso do pavimento pela cota mais frequente das bases ([9a3f679](https://github.com/SenaProjetos/senahub/commit/9a3f6793ba727c46884556397ff7ed6e4090e58d))
* **coordenacao:** piso pelos pilares e paredes ([b1c1e1d](https://github.com/SenaProjetos/senahub/commit/b1c1e1d052817db03f893e667219a9dc221ee58d))
* **inputs:** acabamentos da revisão do briefing no portal ([ccb5cb6](https://github.com/SenaProjetos/senahub/commit/ccb5cb6b4980916b5260a1969e59ea11b89f4858))
* **inputs:** formulário somente leitura continua legível ([043f08e](https://github.com/SenaProjetos/senahub/commit/043f08e53ac7ec8b6d85d679e11c41aa1d40332a))
* **inputs:** resumo do pedido conta as perguntas do padrão que o Pedir cria ([645e5ff](https://github.com/SenaProjetos/senahub/commit/645e5ffbdb204fd991dd253025c503f33f48de18))
* **inputs:** teto de bytes lido em fluxo nas rotas públicas do link ([91a97d5](https://github.com/SenaProjetos/senahub/commit/91a97d5aa5b97f74190eead34ed232b9db58416d))
* **link-publico:** link de seleção só serve upload validado ([0594647](https://github.com/SenaProjetos/senahub/commit/05946477c751d91423df9e931275e1f72059000e))
* **link-publico:** link público de projeto de cliente desativado não abre ([7dda064](https://github.com/SenaProjetos/senahub/commit/7dda0640ed7efaaca7ddf1aef8d469a52cc358da))
* **pedido-revisao:** imagens da vista, anexos e e-mail da resposta ([20ba03a](https://github.com/SenaProjetos/senahub/commit/20ba03a913fa80a5797fd69bfbd5ccabf31bf47d))
* **pedido-revisao:** mensagens de tipo, detalhe sem 3D e links da Coordenação ([c626087](https://github.com/SenaProjetos/senahub/commit/c626087dd49a8a427ffabd542570e05353920d5f))
* **permissoes:** Financeiro da empresa só para pessoa interna ([3cabad3](https://github.com/SenaProjetos/senahub/commit/3cabad30a46bf87fd88cc63f207cfda7fee821f8))
* **portal:** "Tentar de novo" do card Entregas recarrega a página ([f8026e4](https://github.com/SenaProjetos/senahub/commit/f8026e410b0fa7f3edd4495f1d6f09d134b6c577))
* **portal:** acessibilidade e textos do card de contratos ([b64dce4](https://github.com/SenaProjetos/senahub/commit/b64dce48ea8dce8ea40f63050a645f0f181c97b4))
* **portal:** aprovação da entrega — data da resposta por fora, recusas, comprovantes e telas ([b7455ce](https://github.com/SenaProjetos/senahub/commit/b7455ce00985469feb56cc1cee3a79c1027edcd3))
* **portal:** atas — cabeçalho do Gemini fora do texto e data da reunião no card ([b9638db](https://github.com/SenaProjetos/senahub/commit/b9638db5ac1554bf0bd4cc98c101c57d207e84ad))
* **portal:** atas — título da correção só ao publicar, travas, leitura sem perda e telas ([634da7a](https://github.com/SenaProjetos/senahub/commit/634da7a916d3f04b6c0d10dac171432b723b7364))
* **portal:** botões do card de contratos descem no celular ([62b2fe4](https://github.com/SenaProjetos/senahub/commit/62b2fe4a0f65b072f836c5835eb15eaf06e12a4b))
* **portal:** conversa com a coordenação — janela do anexo, recusas e avisos ([b1f31e2](https://github.com/SenaProjetos/senahub/commit/b1f31e22a38ee31658a7d66f582fb8aef69b697a))
* **portal:** conversa com a coordenação — toque, ao vivo, carregamento e acessibilidade ([5dcea9b](https://github.com/SenaProjetos/senahub/commit/5dcea9b996bfbab25310120fe5abd1d4164328a9))
* **portal:** correções da revisão final do briefing no portal ([50c59c9](https://github.com/SenaProjetos/senahub/commit/50c59c9befeda663b8c62d535d994eb769191234))
* **portal:** data da migração não vale como marcação, fase com prancha não é "não iniciada" e lista mais leve ([68b67c4](https://github.com/SenaProjetos/senahub/commit/68b67c4ccbe12963e980bc6c495ec3c0515a39f5))
* **portal:** envio sem Content-Length também tem teto, e extensão só simples ([b075aac](https://github.com/SenaProjetos/senahub/commit/b075aacc7d601a14ed0c33b5593f43a69a30a8a0))
* **portal:** falha e erro de conversão visíveis no 3D ([dbd0d63](https://github.com/SenaProjetos/senahub/commit/dbd0d635d077a3c48a5613668e692026174695ac))
* **portal:** link dos arquivos do pedido legível no escuro; data da resposta por fora documentada ([b752e12](https://github.com/SenaProjetos/senahub/commit/b752e12e14ba2084a2f16c8441d59cacba8c0934))
* **portal:** pedido de modelo decidido por quem vê todas as disciplinas; modelo na lixeira é retirado ([14f446b](https://github.com/SenaProjetos/senahub/commit/14f446b586b965c2f97b3e0d076b0c9681224b51))
* **portal:** pedido de revisão — prancha retirada, fila pela muralha da disciplina, anexos conferidos e limpos na purga ([3c4a329](https://github.com/SenaProjetos/senahub/commit/3c4a329ece34cc8e02685a669546f99a20f36f9c))
* **portal:** pedido de revisão — revisão fora das pastas do cliente, numeração travada, mensagens e acessibilidade ([ac03bf8](https://github.com/SenaProjetos/senahub/commit/ac03bf8431fbd6434c50dc0d5a726aa8745bbbed))
* **portal:** recusar novo pedido de assinatura em versão já assinada pelo portal ([ba4b939](https://github.com/SenaProjetos/senahub/commit/ba4b93969034a17a1033b893e7364702f58f8b7e))
* **portal:** resumo da decisão fora da auditoria e emissão que não derruba a ação ([7f08b03](https://github.com/SenaProjetos/senahub/commit/7f08b03ee31d40358728ffcbe2a2dcc9dca116c3))
* **portal:** resumo diário não perde dia novo, não trava em um projeto e não religa sozinho ([5a6178e](https://github.com/SenaProjetos/senahub/commit/5a6178e814afaed1e512858d2dfc20b80170b21a))
* **portal:** rota do modelo 3D = a lista do portal ([b4bb334](https://github.com/SenaProjetos/senahub/commit/b4bb334c4599d0374c5c7fd700cedd4360a4e3cf))
* **portal:** rótulo da revisão do 3D igual ao das Entregas ([d15a48a](https://github.com/SenaProjetos/senahub/commit/d15a48ae8b2b14e134d3a94c6faf9e7e6dec35a1))
* **portal:** situação do pedido antes de ler o arquivo do contrato ([7db19c2](https://github.com/SenaProjetos/senahub/commit/7db19c2e263cc4caed5a535a5ec0fcbcee0d5d3b))
* **portal:** tela do modelo 3D clara e acessível ([8dd2f9b](https://github.com/SenaProjetos/senahub/commit/8dd2f9bb5e8d2ddf831947f2e19475d98d199627))
* **projetos:** cabeçalho de Projetos com duas ações e o resto no ⋯ ([a169c92](https://github.com/SenaProjetos/senahub/commit/a169c92cee65571ae496d7d530f1348faaa667f7))
* **socket:** conexão de cliente do portal sem presença nem rooms internos ([9f4eb52](https://github.com/SenaProjetos/senahub/commit/9f4eb52de1996a754735de6f9e543c22b8089209))


### ⚡ Performance

* **portal:** envio de documento grava em pedaços e recusa o grande antes de ler ([ec0f6af](https://github.com/SenaProjetos/senahub/commit/ec0f6af3ccfb3ff85989b918094cbdb960e90751))


### ♻️ Refatorações

* **juridico:** miolo da assinatura com trava do documento; conta externa só assina pelo portal ([b4867fc](https://github.com/SenaProjetos/senahub/commit/b4867fc237e8a8d6aa25da2daf77c628f4f30703))
* **juridico:** regra pura de quem assina pelo Jurídico ([c8bd464](https://github.com/SenaProjetos/senahub/commit/c8bd46428b74e276dfe2418d5770ef3e2b0fd9d2))
* **portal:** uma só leitura do formulário do cliente e selo do projeto só com perguntas extras ([bc128a7](https://github.com/SenaProjetos/senahub/commit/bc128a7f4c6f23c366a0b3ed97ff08e74d8081d6))
* **ui:** tamanho de arquivo com vírgula decimal em todas as telas ([9503d8b](https://github.com/SenaProjetos/senahub/commit/9503d8b62ce4f734606849d1cf5d8fce098c65e1))

## [1.34.0](https://github.com/SenaProjetos/senahub/compare/v1.33.0...v1.34.0) (2026-11-19)


### ✨ Funcionalidades

* **arquivos:** descrição da revisão e selo de download bloqueado na árvore do cliente ([deefde1](https://github.com/SenaProjetos/senahub/commit/deefde1ff43e6267c80826af282c15ff93ecb46c))
* **ciclo-documental:** enviar apontamentos devolve a revisão em análise para ajustes ([5bffa62](https://github.com/SenaProjetos/senahub/commit/5bffa62373916e16076537bc353d2c49ee996ff1))
* **coordenacao:** abas Modelo 3D e Sobreposição 2D na Coordenação ([6d28338](https://github.com/SenaProjetos/senahub/commit/6d283386d6b87a70c72e5e74db8642d3a9fd264e))
* **coordenacao:** alinhar camadas da sobreposição 2D ([764ae1c](https://github.com/SenaProjetos/senahub/commit/764ae1c274b95d2b5cb1615106b776d5aa162ad2))
* **coordenacao:** apontar interferência na sobreposição 2D ([fad3c5f](https://github.com/SenaProjetos/senahub/commit/fad3c5fca9feecde227ba0e9b17ef7203016ff2e))
* **coordenacao:** conta do alinhamento da sobreposição 2D ([4ed6dc8](https://github.com/SenaProjetos/senahub/commit/4ed6dc80449b106a53d41c2c56f94f031b8fe07b))
* **coordenacao:** cortina e cruzamentos na sobreposição 2D ([4ed8ff4](https://github.com/SenaProjetos/senahub/commit/4ed8ff40245fc45ac09883646767765d330bbc4d))
* **coordenacao:** regras da sobreposição 2D (arquivo vigente, SENA_ARQ, pino) ([b58c0b8](https://github.com/SenaProjetos/senahub/commit/b58c0b8f90dce268bae30291a52e93378fddcee1))
* **coordenacao:** serviço e ações da sobreposição 2D ([ee85074](https://github.com/SenaProjetos/senahub/commit/ee8507417498a168e7b5100186aa8e26708426f0))
* **coordenacao:** tabelas da sobreposição 2D ([6a7d527](https://github.com/SenaProjetos/senahub/commit/6a7d527f2d2def05708aee8ffb2b193a2799bec8))
* **coordenacao:** tela da sobreposição 2D com camadas PDF e DWG ([82419d0](https://github.com/SenaProjetos/senahub/commit/82419d0f80274b8b43a51d01481b420b5e89293a))
* **coordenacao:** tingir pixels e alinhamento efetivo da camada na sobreposição ([e531232](https://github.com/SenaProjetos/senahub/commit/e5312326e3f03b2335c461259af09b09e1054c23))
* **ferramentas:** calculadora Corrente e Demanda em tela larga ([201a2b3](https://github.com/SenaProjetos/senahub/commit/201a2b390b63f5f90b458cf5975a40e2bd5c2e06))
* **planejamento:** início real pelo ponto e término real pendente no Gantt de Controle ([bc9895c](https://github.com/SenaProjetos/senahub/commit/bc9895ca8d7bcdf88e4afc00d053d779d2015b85))
* **portal:** card Entregas carrega à parte, com esqueleto e erro no próprio card ([b31efcb](https://github.com/SenaProjetos/senahub/commit/b31efcb0f39108559c4f7fb785fba9468d77f484))
* **portal:** card Entregas com "Tentar de novo" no erro e descrição no vazio ([16d17be](https://github.com/SenaProjetos/senahub/commit/16d17be012520e79bead04385b0e70cb39be08ed))
* **portal:** entregas do projeto na página do cliente ([209f14f](https://github.com/SenaProjetos/senahub/commit/209f14f97cd59c3985f8fbe021335c188c10ae22))
* **portal:** rotas autenticadas de download das entregas do cliente ([349975e](https://github.com/SenaProjetos/senahub/commit/349975e34c481fa310fb632613dfa2f71aa9cdaa))
* **rh:** ausência e férias de quem é do RH só um administrador decide ([da16e18](https://github.com/SenaProjetos/senahub/commit/da16e18592dc4b02ec354c78e23d729a627a5bee))
* **rh:** RH lança abono/atestado pela pessoa; abono e férias decididos uma vez e nunca pelo próprio ([ab6227f](https://github.com/SenaProjetos/senahub/commit/ab6227fd2bd90dd6572f58cb142e41ee66404507))


### 🐛 Correções

* **arquivos:** .zip cancelado fecha o arquivo em leitura ([6016c58](https://github.com/SenaProjetos/senahub/commit/6016c58b96a152ef053a3f221c8d1dc533fb02bb))
* **arquivos:** .zip do portal e do link respeita o ritmo do cliente e para ao cancelar ([728ec6f](https://github.com/SenaProjetos/senahub/commit/728ec6f7a00da40a2b9157684bc0e0a0514a8b69))
* **arquivos:** .zip do portal e do link só registra o que entrou no pacote ([f14c274](https://github.com/SenaProjetos/senahub/commit/f14c2744e0423b7ef01697ccc53f2c8b290be460))
* **arquivos:** "Em revisão" uma vez só e selo "Download bloqueado" no AA ([8e2d5dc](https://github.com/SenaProjetos/senahub/commit/8e2d5dc4e8d6b3df9a9c6db367b237cbe69fbf7c))
* **arquivos:** ajustes da auditoria das entregas do portal ([65adb19](https://github.com/SenaProjetos/senahub/commit/65adb194a2d4526ee31d0937e62377474d610cb7))
* **arquivos:** arquivo ausente no disco aparece como "Indisponível", sem botões ([363ba1a](https://github.com/SenaProjetos/senahub/commit/363ba1a3d8e3148edd296a0b2b272b5b65285947))
* **arquivos:** descrição da revisão em linha própria, legível no celular ([a7d357b](https://github.com/SenaProjetos/senahub/commit/a7d357be15df2d69702271749f14a1e93fc1d30c))
* **arquivos:** explicação do "Download bloqueado" em texto visível ([4a6912d](https://github.com/SenaProjetos/senahub/commit/4a6912d7f1b4f6b15bfddf63174f7c3f4bd75cb3))
* **arquivos:** nome do arquivo com acento e espaço chega intacto no download ([c2692b9](https://github.com/SenaProjetos/senahub/commit/c2692b9094a04916110b57eeef005cc89a7c341c))
* **arquivos:** PDF aberto no navegador sai sempre como application/pdf ([cd4ff62](https://github.com/SenaProjetos/senahub/commit/cd4ff62b930ef8eaabd669dc8eed934b9ce7ddae))
* **arquivos:** tamanho do arquivo com vírgula decimal no portal e no link ([9b49e5e](https://github.com/SenaProjetos/senahub/commit/9b49e5ec9bfe8d7d9851dd76315c25a4fc443996))
* **coordenacao:** achados da conferência em tela da sobreposição 2D ([b783332](https://github.com/SenaProjetos/senahub/commit/b783332831801c9839044810445f8d8659b918de))
* **coordenacao:** correções da auditoria da sobreposição 2D (parte 1) ([f31bcb7](https://github.com/SenaProjetos/senahub/commit/f31bcb702015dc234c9edd07d214df92e34af94c))
* **coordenacao:** correções da auditoria da sobreposição 2D (parte 2) ([1fd6d31](https://github.com/SenaProjetos/senahub/commit/1fd6d3171d40db99a2f1ce5676bf94ab1897212d))
* **coordenacao:** só a primeira camada ganha alinhamento automático na sobreposição ([da6489c](https://github.com/SenaProjetos/senahub/commit/da6489cafbd319c89f38a06967827fdc459ad701))
* **coordenacao:** sobreposição lê a folha PDF com o /Rotate da página ([01b44aa](https://github.com/SenaProjetos/senahub/commit/01b44aa960f1dd040b932d3ed46d523677100240))
* **ferramentas:** rótulos de CASOS e engastes do 5B conferidos contra a Tabela 2.3 de Libanio ([ebc4bc8](https://github.com/SenaProjetos/senahub/commit/ebc4bc86b9627e3f0712401abf5823ffb3c1ecd3))
* **link-publico:** auditoria do download grava o linkId, nunca o token ([a8c062f](https://github.com/SenaProjetos/senahub/commit/a8c062f28e102efae9cd4b82ecb993d388dae31c))
* **link-publico:** link de seleção só serve upload do próprio projeto ([f5c8c8d](https://github.com/SenaProjetos/senahub/commit/f5c8c8d8f4135ab05110b247e0d84bb2e150ab3e))
* **link-publico:** página do link de seleção só lista upload do próprio projeto ([7c2514f](https://github.com/SenaProjetos/senahub/commit/7c2514f55da4127b0cf50de4b942bf370f1595ca))
* **pdf:** busca não repete a marca curta da digitação anterior ([a26b98a](https://github.com/SenaProjetos/senahub/commit/a26b98a4427e140c76e51430db2dddca87608b59))
* **pdf:** camada de texto recebe a escala que o pdf.js espera ([9a21e4c](https://github.com/SenaProjetos/senahub/commit/9a21e4caec6170bace844c29f3edec7eb0ca443c))
* **pdf:** cores da marca de busca viram tokens ([01a43bb](https://github.com/SenaProjetos/senahub/commit/01a43bb77ec0ab3a5e6eaecf066949d49272166a))
* **pdf:** falha ao desenhar a página deixa de ser silenciosa ([862ffac](https://github.com/SenaProjetos/senahub/commit/862ffac7ace65612600276d048759fd0fa6445da))
* **pdf:** falha de desenho libera o canvas, não trava a busca e não deixa aviso velho ([3dc276b](https://github.com/SenaProjetos/senahub/commit/3dc276b535b634a86e1b3210c50d110b720979cc))
* **pdf:** visualizador respeita o /Rotate da prancha e desenha o ponto do traço-ponto ([1aac563](https://github.com/SenaProjetos/senahub/commit/1aac563283bb74eb9ec2a32f105cd61190fabcdd))
* **portal:** .zip só com arquivo baixável, inline só para PDF e descrição em duas linhas ([6752a70](https://github.com/SenaProjetos/senahub/commit/6752a708705d068e10e192d8fd7ca4d2db2e01d5))
* **portal:** "Tentar de novo" não perde o foco e avisa o andamento ([ed0368e](https://github.com/SenaProjetos/senahub/commit/ed0368eb0bed625ea430b10689e56c90214f1f31))
* **portal:** cliente desativado fica fora do portal inteiro ([5ca84f9](https://github.com/SenaProjetos/senahub/commit/5ca84f95dd0509e1473515bbb099493606bb689a))
* **portal:** cliente desativado no cadastro não baixa entregas ([8d4c8ac](https://github.com/SenaProjetos/senahub/commit/8d4c8ac50b1a61d2b10acc3f984c102a523e9f9f))
* **portal:** envio de documento cobra termo e senha e não deixa arquivo órfão ([b266f94](https://github.com/SenaProjetos/senahub/commit/b266f942e152a1f9767de29f02dd31908c63b7be))
* **rh,storage:** férias com até 30 dias por período; gravação nunca deixa arquivo pela metade ([c64f5ef](https://github.com/SenaProjetos/senahub/commit/c64f5ef15b3e1bcd4f908037e8d02e5d01da963b))
* **rh:** atestado só para quem decide; férias e ausência sem sobreposição ([d377921](https://github.com/SenaProjetos/senahub/commit/d3779215e270f2c3d4d1a09bd971386648d4b705))
* **ui:** selo "perigo" no AA em todas as telas, com token destructive-text ([8db294d](https://github.com/SenaProjetos/senahub/commit/8db294da835976adb617517cca0d615bb1b6f950)), closes [#8f3d3](https://github.com/SenaProjetos/senahub/issues/8f3d3) [#e09a9](https://github.com/SenaProjetos/senahub/issues/e09a9)


### ⚡ Performance

* **arquivos:** conferência do disco em lotes e cabeçalhos validados antes do stream ([bc50d32](https://github.com/SenaProjetos/senahub/commit/bc50d32f55fa57177243453ffb3c173d51b3558e))
* **arquivos:** download do portal e do link em stream, com Content-Length ([f90a37c](https://github.com/SenaProjetos/senahub/commit/f90a37ca66c203ae5e80ac294d923a670af48ca6))


### ♻️ Refatorações

* **arquivos:** árvore de entregas recebe a base das URLs ([3dc9885](https://github.com/SenaProjetos/senahub/commit/3dc988596ae722a05b7f89d38aa2f12ae1baddee))
* **arquivos:** núcleo do link público por alcance, sem token ([25a3312](https://github.com/SenaProjetos/senahub/commit/25a33124258735e4dc70604957b1b0d412360a12))

## [1.33.0](https://github.com/SenaProjetos/senahub/compare/v1.32.0...v1.33.0) (2026-11-16)


### ✨ Funcionalidades

* **cargas-demanda:** aplica as respostas do engenheiro (Q1 a Q50) ([2c3333e](https://github.com/SenaProjetos/senahub/commit/2c3333ee9eff56dd356a3ffcd10f33d7212ee692))
* **cargas-demanda:** atendimento da Enel e da Energisa, Q34 e sistema de tensão ([9ee0b5a](https://github.com/SenaProjetos/senahub/commit/9ee0b5a5cd8d9651533f752807034debc9d5ca35))
* **cargas-demanda:** biblioteca da NBR 5410, Equatorial, Cemig, Copel e trechos ([f147c08](https://github.com/SenaProjetos/senahub/commit/f147c08a6592897d3173f99d9cc6176b2c966e8d))
* **cargas-demanda:** biblioteca de normas e motor inicial (WIP Fase 1) ([b8e4522](https://github.com/SenaProjetos/senahub/commit/b8e452209cbeb15063ed23a5112a283c7937ff59))
* **cargas-demanda:** composição por nível, atendimento e FD sugerido por tipo de carga ([0927935](https://github.com/SenaProjetos/senahub/commit/09279357eae9fac8e2b1bff39f82103ef4b36808))
* **cargas-demanda:** entrada (cabo e proteção) e métodos de área útil ([53d127f](https://github.com/SenaProjetos/senahub/commit/53d127f4ccc111bfbce236bf6300c69fa3cc89d1))
* **cargas-demanda:** entrada do flat individual, FD por tabela de aparelhos e ajustes de celular ([59b6038](https://github.com/SenaProjetos/senahub/commit/59b6038face8b0e47a93393d19d6cd75b7b0aa5b))
* **cargas-demanda:** FD de iluminação e tomadas por uso em degraus de carga ([597b2b3](https://github.com/SenaProjetos/senahub/commit/597b2b35aaea924a0a5a7dc71657fcad83b75f1c))
* **cargas-demanda:** módulos puros do estudo (levantamento, cálculos, centros e entrada) ([ec63ed8](https://github.com/SenaProjetos/senahub/commit/ec63ed808e48f70e4b24833733d8dbd3f65b097d))
* **cargas-demanda:** relatório em PDF, Word e Excel com o timbrado da empresa ([b21a601](https://github.com/SenaProjetos/senahub/commit/b21a60130dec08c27d31538a6f9f5d5aeafda6a7))
* **certidoes:** prazos de "Vence em breve" e dos avisos configuráveis ([7d2b9a0](https://github.com/SenaProjetos/senahub/commit/7d2b9a0316de7124d5597aba925c452ab7da9cc9))
* **ciclo:** exceção de administrador no envio para análise ([e98fd3c](https://github.com/SenaProjetos/senahub/commit/e98fd3c729df5667ac1bac4d1a3be059ad4c8d4b))
* **ciclo:** exceção de administrador no envio para análise ([d639c6a](https://github.com/SenaProjetos/senahub/commit/d639c6a4fdeb67fc9c7d7e434e92a028126b0966))
* **estudos:** esquema do estudo de cargas e demanda e vínculo com o levantamento ([243f400](https://github.com/SenaProjetos/senahub/commit/243f4000c78021d67396feb0b5171c2ac6659ffa))
* **estudos:** estudo de cargas e demanda por concessionária (telas e despacho por tipo) ([a9b0453](https://github.com/SenaProjetos/senahub/commit/a9b0453ae8187547ff6e9882246ab006afa0f191))
* **financeiro:** importação em modo estrito com projeto, sócio e saldo inicial datado ([5bc2931](https://github.com/SenaProjetos/senahub/commit/5bc2931c61394aed618e338d53866a710ba28466))
* **financeiro:** importador lê projeto, sócio e nº do documento; chave anti-duplicata sem categoria ([f556256](https://github.com/SenaProjetos/senahub/commit/f55625662c4e8a1e78092335ec2315000d992eb4))
* **financeiro:** prévia completa e opção de criar cadastros no importador ([34d2ccd](https://github.com/SenaProjetos/senahub/commit/34d2ccd518d3bcf8a23cd3c5987c951d13358122))
* **financeiro:** validação de cadastros da importação (modo estrito) ([148e6c1](https://github.com/SenaProjetos/senahub/commit/148e6c144d615c583ba1143cc857a37850339f62))
* **planejamento:** datas reais digitadas direto no Gantt de Controle ([cca7845](https://github.com/SenaProjetos/senahub/commit/cca78459542d5009724eebdd57d083435dfea2a4))
* **projetos:** status da disciplina calculado pelas fases ([bd4c784](https://github.com/SenaProjetos/senahub/commit/bd4c7840ddeefe40f5596c65c51925854d948729))
* **rh:** folha anterior ao corte não fecha no Financeiro ([8d410e6](https://github.com/SenaProjetos/senahub/commit/8d410e648c0a4d54fc66eb1d5a358f661b906f3b))


### 🐛 Correções

* **cargas-demanda:** Cemig Tabela 12 com rótulo "228" repetido ([b8b5388](https://github.com/SenaProjetos/senahub/commit/b8b53888c7320deb4c3b740d79e7fec6cbfb7840))
* **cargas-demanda:** conferência da Fase 4 — casos da planilha pelo documento e relatório por concessionária ([71b384b](https://github.com/SenaProjetos/senahub/commit/71b384bbca2979f6595e61cd0bf31bf42d53e48b))
* **financeiro:** correções da revisão final do importador ([83c12a7](https://github.com/SenaProjetos/senahub/commit/83c12a795d9948a62974a5ddb027a6c07fd32fd9))
* **financeiro:** importador estrito fecha os buracos da revisão ([43acc6a](https://github.com/SenaProjetos/senahub/commit/43acc6a12763cfe299c91f2f5970010413cfaec9))
* **jobs:** avisos diários com dia-alvo em UTC, no dia certo ([767df03](https://github.com/SenaProjetos/senahub/commit/767df0310f1c5a84d067bac886ad8ceb9b416326))
* **rh:** folha anterior ao corte que esteja fechada não reabre ([2d9b919](https://github.com/SenaProjetos/senahub/commit/2d9b9197573a4ff3f7b6c7e6f0207d58f6cc115e))

## [1.32.0](https://github.com/SenaProjetos/senahub/compare/v1.31.0...v1.32.0) (2026-11-06)


### ✨ Funcionalidades

* **projetos:** diário da coordenação na aba Diário ([4b19573](https://github.com/SenaProjetos/senahub/commit/4b195731521edcfbcac804d405faee5ff846928f))


### 🐛 Correções

* **arquivos:** revisão em análise sem arquivo não trava mais o reenvio ([7c7df17](https://github.com/SenaProjetos/senahub/commit/7c7df1718561a4cea9a0ecd71f15349a83f597cf))
* **projetos:** projeto novo nasce no padrão de nomenclatura mais atual ([d2abb5d](https://github.com/SenaProjetos/senahub/commit/d2abb5d5468dc19255e2dbd48641ba30e44174de))

## [1.31.0](https://github.com/SenaProjetos/senahub/compare/v1.30.0...v1.31.0) (2026-11-03)


### ✨ Funcionalidades

* **certidoes:** título do link público e bolinha de situação na lista de certidões ([8ede5a5](https://github.com/SenaProjetos/senahub/commit/8ede5a5eb2ad05f1d46a0b18d208adfdf6308cda))


### 🐛 Correções

* **acompanhamento,planejamento,recursos,rh:** clique duplo no e-mail, diálogo de execução desatualizado, rótulos e link do RH ([36810be](https://github.com/SenaProjetos/senahub/commit/36810bee68e3a319011411c90f6a49a90aaf38c4))
* **acompanhamento:** contato excluído fora, link e e-mail inteiros na observação, limites em português e timeout do SMTP ([901ef58](https://github.com/SenaProjetos/senahub/commit/901ef58463d76e469eebd4d3687cde752fd1babf))
* **clientes,inputs,projetos:** fusão relê após a trava e leva CRM, regras, próxima ação e de-para ([56d7357](https://github.com/SenaProjetos/senahub/commit/56d73573664d8279df56e53593b4f07ab827de50))
* **estudos,ferramentas:** nome longo não derruba o editor, memória avisa versão refeita e rascunho do manual fora do /ajuda ([235ab1f](https://github.com/SenaProjetos/senahub/commit/235ab1f7be336f80fddcd8ae94186f3690b89117))
* **inputs,planejamento:** correções da auditoria da revisão — pergunta oculta sem rótulo no link, teto de bytes, erro de rede no autosave, passo de desfazer pela hora da ação ([cda379f](https://github.com/SenaProjetos/senahub/commit/cda379f86ce589a7f53c4bd733605315ed3e8c5e))
* **inputs:** briefing avisa o que não gravou, status acompanha disciplina e adiados da auditoria ([26f7f01](https://github.com/SenaProjetos/senahub/commit/26f7f014c785988c68584b0bd2f1342da2d88782))
* **inputs:** revisão da reunião — aviso de descartado só do que o formulário mostra, autosave em fila, condicional e status pelas opções válidas ([c2cef81](https://github.com/SenaProjetos/senahub/commit/c2cef814cf16023a22bbd0af8621ad46825204ef))
* **inputs:** status do briefing filtra por disciplina e acompanha fusão, troca de cliente e modelo padrão ([e22e7ef](https://github.com/SenaProjetos/senahub/commit/e22e7efb15d044c09d92aa0cfc6657f768304b21))
* **planejamento,projetos:** escopo de dados nas escritas do cronograma e das disciplinas ([fc6fcb1](https://github.com/SenaProjetos/senahub/commit/fc6fcb1b6db5126bded89b8522382c78a3084bb9))
* **planejamento:** "hoje" pelo dia de São Paulo e hora apontada no agrupamento ([537207f](https://github.com/SenaProjetos/senahub/commit/537207fcdbfa16071b1955577b3fe522d5072623))
* **planejamento:** corridas da aprovação, da nova linha de base e da revisão ([f28f5f6](https://github.com/SenaProjetos/senahub/commit/f28f5f6179dde6426968ce54c1d198ee9cc32ea7))
* **planejamento:** revisão da reunião — reabrir pede o %, duração restante sem a espera, Ctrl+Z tira o card que o passo criou ([704bf2c](https://github.com/SenaProjetos/senahub/commit/704bf2c5a112e8597bb53ce018ec5ae86c7384f5))
* **projetos:** aba Problemas — prancha abre para quem participa, Resolver só em revisão posterior, adiado sem contador ([089f3e4](https://github.com/SenaProjetos/senahub/commit/089f3e4b996ea3d42000aab0cd1ff8b9b5519998))
* **recursos:** projeto cancelado ou arquivado fora da carga, Heatmap pelo projeto filtrado e semana ISO da produtividade ([8ea24a3](https://github.com/SenaProjetos/senahub/commit/8ea24a352ad4e8d7e8e3b66955675e72f48ae2e2))

## [1.30.0](https://github.com/SenaProjetos/senahub/compare/v1.29.1...v1.30.0) (2026-11-03)


### ✨ Funcionalidades

* **acompanhamento:** diálogo de e-mail de acompanhamento no menu de Arquivos ([f2a1b26](https://github.com/SenaProjetos/senahub/commit/f2a1b26c59a752b695451698ef31692665b151c3))
* **acompanhamento:** envio do e-mail de acompanhamento, modelo e registro ([abb03af](https://github.com/SenaProjetos/senahub/commit/abb03af9bba09cc1c0a423df0835deccb33a8d4b))
* **acompanhamento:** regras puras e cabeçalhos de conversa no e-mail ([608d3b6](https://github.com/SenaProjetos/senahub/commit/608d3b60e16f3e593eefe89f6240119400cffddb))
* **arquivos:** cada tipo de documento define quais arquivos exige para publicar ([5cfcaf6](https://github.com/SenaProjetos/senahub/commit/5cfcaf6dad18e82287a08a2dccc49ad84c62938a))
* **arquivos:** filtro de disciplinas na lista de pranchas do visualizador ([af538e8](https://github.com/SenaProjetos/senahub/commit/af538e8b1f6bb2f905a6c7d27d827c3afff8d1b6))
* **avisos:** atalho de Avisos ao lado do sino, com ponto de aviso recente ([531694a](https://github.com/SenaProjetos/senahub/commit/531694a77caff3e77d8649a6548c9a8f75503282))
* **contabil:** bloco Cartões no de-para (C1, acréscimo 1 do §6) ([c22184e](https://github.com/SenaProjetos/senahub/commit/c22184e2c6afd75738b93f9c6314300e0be3f1d8))
* **contabil:** cartão a pagar e adiantamento de sócios no plano; cartões ligados ([173ec4e](https://github.com/SenaProjetos/senahub/commit/173ec4e2f78c2bdca5da09fe33fc4d3291830a37))
* **contabil:** centro de custo e projeto como colunas extras à direita no layout do contador ([c36a6eb](https://github.com/SenaProjetos/senahub/commit/c36a6eb5a0cda6251041a89bcb55d2d30085d15f))
* **contabil:** conta pela classificação, complemento em 200 caracteres e chave da NF-e em coluna própria ([d53a046](https://github.com/SenaProjetos/senahub/commit/d53a04683ee0357eb87438c27da9ebfbead1cf46))
* **contabil:** integração contábil — plano do contador, de-para e exportação do mês fechado ([575e7e8](https://github.com/SenaProjetos/senahub/commit/575e7e819326051a1e9e17bbfdc845c99e3f4539))
* **contabil:** layout do contador (C5) — modelo de importação do Alterdata ([6d99706](https://github.com/SenaProjetos/senahub/commit/6d99706740d5a1a2424e000df6dfa858871b0002))
* **contabil:** provisiona ISS a Recolher, ISS a Compensar e INSS a Compensar ([fabe0b7](https://github.com/SenaProjetos/senahub/commit/fabe0b798f9cdf2605d82b288560055cfa68ed98))
* **estudos:** aba Estudos do projeto, levantamento de cargas por ambiente (lote 5d) ([94325ed](https://github.com/SenaProjetos/senahub/commit/94325ed10dee1e4957a1589e9104359594fdeac7))
* **ferramentas:** calculadora de destino final do esgoto, sumidouro por percolação e sondagem (lote 5c) ([08e5c9e](https://github.com/SenaProjetos/senahub/commit/08e5c9eebd5e2241fc2e51649b4bde49718b39e7))
* **ferramentas:** calculadoras de bomba de recalque e de piscina (lote 5b) ([a1b2808](https://github.com/SenaProjetos/senahub/commit/a1b28086bb34ae8e4aa54c08195ddfb5fb6ba48b))
* **ferramentas:** trava de validação e calculadoras de reservatórios e corrente/demanda (lote 5a) ([348431c](https://github.com/SenaProjetos/senahub/commit/348431c28d79367c5692f602ff7d62c92eb3ccef))
* **financeiro:** retenções na nota (C4 da integração contábil) ([e12280f](https://github.com/SenaProjetos/senahub/commit/e12280f47b5752cc760c819d3a04612d9ae954e5))
* **inputs:** editor de modelos de formulário, escolha do modelo no projeto e manual ([e23377b](https://github.com/SenaProjetos/senahub/commit/e23377b7d8bf3323318e1eec5b47ef4ad076a252))
* **inputs:** modelos de formulário do briefing no banco (esquema, resolvedor, ações e seed) ([0c26e30](https://github.com/SenaProjetos/senahub/commit/0c26e309bfd72661dead62921e75c82c5578d797))
* **inputs:** pergunta condicional, formulário padrão por cliente e migração de resposta ao renomear opção (lote 4b) ([8adacb5](https://github.com/SenaProjetos/senahub/commit/8adacb57439f66ded7f9069205a4565c00cd1b4e))
* **pendencias:** leitura dos problemas de um projeto ([9904a73](https://github.com/SenaProjetos/senahub/commit/9904a738108344b7582c4668dbceea20438e654b))
* **pendencias:** regras puras e descritor de ações da aba Problemas ([35c924e](https://github.com/SenaProjetos/senahub/commit/35c924e0f053087b9ed5b79c6154f7daa9fe5c47))
* **planejamento:** Atualizar tarefa informa percentual e valor do terceiro ([3d148c0](https://github.com/SenaProjetos/senahub/commit/3d148c06588de0c2804a93c4d0bfec8f21786b92))
* **planejamento:** base e execução com a mesma espessura no Gantt de controle ([ff9d13d](https://github.com/SenaProjetos/senahub/commit/ff9d13d8353aca0eed3ff2d06f201632c78a870f))
* **planejamento:** colunas de execução real no Gantt de controle ([f86eb5a](https://github.com/SenaProjetos/senahub/commit/f86eb5a801f06af3f55dcb729fde623d9812c666))
* **planejamento:** datas da grade da EAP com máscara e calendário ([5d542b2](https://github.com/SenaProjetos/senahub/commit/5d542b25ac68f3888862359f83597a9a10a65422))
* **planejamento:** execução grava percentual e valor da tarefa de terceiro ([b64398f](https://github.com/SenaProjetos/senahub/commit/b64398f433cc08a6f27b0860069b1797c05afc35))
* **planejamento:** máscara dd/mm/aaaa para a data digitada na grade ([f1cf7d1](https://github.com/SenaProjetos/senahub/commit/f1cf7d11687ea461525ff6a1debd25b251d4ce03))
* **planejamento:** modo Variação no cronograma do projeto ([f086e33](https://github.com/SenaProjetos/senahub/commit/f086e33c11aeb4200d1184979cc92dd9ecbd6be1))
* **planejamento:** painel da linha confirma a troca de disciplina das linhas de dentro ([8b296eb](https://github.com/SenaProjetos/senahub/commit/8b296eb0bb83d95c3f1c065704acb6e85d239908))
* **planejamento:** percentual na execução da linha sem concluir ([98fc111](https://github.com/SenaProjetos/senahub/commit/98fc1112cfcc9e75aef210d3ead8bf367bddbbae))
* **planejamento:** realizado por linha no DTO da EAP ([ee00310](https://github.com/SenaProjetos/senahub/commit/ee0031034893da448637fce33d735300b85c02cb))
* **planejamento:** regra pura da propagação de disciplina do agrupamento ([9721a69](https://github.com/SenaProjetos/senahub/commit/9721a69212c63147c3f9bfdb3ab3c0eba3fa58e8))
* **planejamento:** regras puras do realizado por linha da EAP ([8b55cb2](https://github.com/SenaProjetos/senahub/commit/8b55cb22a016c01d9804f5a928de471ca0b7a8e0))
* **planejamento:** trocar a disciplina do agrupamento leva as linhas de dentro ([dbc7fc7](https://github.com/SenaProjetos/senahub/commit/dbc7fc72ee02bf41770393ef9526d684a4a84080))
* **projetos:** aba Problemas no projeto (acesso e registro) ([43f693f](https://github.com/SenaProjetos/senahub/commit/43f693f88ddadd9020103594969abef7a0d0570a))
* **projetos:** competências que o projeto precisa passam para a Visão Geral ([43e1026](https://github.com/SenaProjetos/senahub/commit/43e1026c6c8d4ad7990c43ebf534c29c1b3b6bd4))
* **projetos:** conversa do problema na aba Problemas ([1983e50](https://github.com/SenaProjetos/senahub/commit/1983e50e00a5f7223ac0d02160181098c3c4a742))
* **projetos:** página da aba Problemas ([cf705f2](https://github.com/SenaProjetos/senahub/commit/cf705f29b22ee20518366b9625ee4adf3cfa5e42))
* **projetos:** papéis Gerente e Analista para membros do projeto ([a8a0304](https://github.com/SenaProjetos/senahub/commit/a8a03040f32c177f3fc38aab54f0f255e4a6596a))
* **projetos:** tela da aba Problemas ([12123f8](https://github.com/SenaProjetos/senahub/commit/12123f89e65d2abaa16b0461434a7fc7f1f18be1))
* **recursos:** matriz lê só as EAPs e traz disciplinas e sinal de projeto sem cronograma ([596ddd8](https://github.com/SenaProjetos/senahub/commit/596ddd87c4c296d51a20242b97dfeb8be60849f5))
* **recursos:** regras puras de filtro, janela e sinal ([3132d20](https://github.com/SenaProjetos/senahub/commit/3132d20d0f48746156152c4f8d6f4a287ffe7ea7))
* **recursos:** sugestões da carga planejada viram leitura com link da EAP ([e90b2b7](https://github.com/SenaProjetos/senahub/commit/e90b2b7e426501bd3994d5963256f3c0170516ee))
* **recursos:** tela só leitura com filtros e sinal de projeto sem cronograma ([f36d0af](https://github.com/SenaProjetos/senahub/commit/f36d0af6b0b858e9b4ca7376512a14f3e28e2368))


### 🐛 Correções

* **acompanhamento:** escopo do projeto, optOut e escape no servidor, novos pela lista enviada e ajustes de acessibilidade ([1482337](https://github.com/SenaProjetos/senahub/commit/1482337dd1d9ce78c4afd23abca17da950540297))
* **ciclo:** carimbo lê código gravado um caractere por item no PDF ([79602b0](https://github.com/SenaProjetos/senahub/commit/79602b0c851915d7964aa4ea38cd5ce43502409b))
* **ciclo:** junção de caracteres do carimbo exige proximidade horizontal ([58848ae](https://github.com/SenaProjetos/senahub/commit/58848ae8187bfc34c7dbe10ad726253a79e40d5f))
* **contabil:** classificação repetida no plano do contador é aceita ([e115969](https://github.com/SenaProjetos/senahub/commit/e11596986346a420cea772975e7eccb7903e565e))
* **contabil:** smoke acha o admin por superUsuario (User.role saiu na Onda F) ([70f30b6](https://github.com/SenaProjetos/senahub/commit/70f30b656e87fb3d11fe4e17498758c7aa287c65))
* **ferramentas:** vírgula decimal, mensagens de erro, acessibilidade dos alertas e dos campos ([e68bcd6](https://github.com/SenaProjetos/senahub/commit/e68bcd6b0f806dd7ec292c4818ddeaac60ea7742))
* **financeiro:** chave de acesso aceita NFS-e nacional ([06b7ab4](https://github.com/SenaProjetos/senahub/commit/06b7ab4f96f1d2954a6d41b1dd031cc03e5f7d82))
* **inputs:** abas do editor de modelos, foco depois de excluir e contraste do texto pequeno ([8e80c97](https://github.com/SenaProjetos/senahub/commit/8e80c97a2ab8f458a9e65db41f097043f41bdedf))
* **inputs:** correções da auditoria do lote 4b ([592d06e](https://github.com/SenaProjetos/senahub/commit/592d06edf142a43b74e8dab2617b7b9d58609745))
* **inputs:** correções da auditoria dos modelos de formulário ([680b957](https://github.com/SenaProjetos/senahub/commit/680b957cc1750005b7d41bf37022397cddf21598))
* **notificacoes:** atalho de Avisos com rótulo do ponto e visita à prova de relógio ([6812e5b](https://github.com/SenaProjetos/senahub/commit/6812e5ba5732a38dc1b29b1f09562643c0ace1a9))
* **pendencias:** vigente do problema só entre arquivos da mesma extensão da origem ([6a7fb93](https://github.com/SenaProjetos/senahub/commit/6a7fb93f26b3695885a2a12c29207a69fb7aa979))
* **planejamento:** a bandeira do calendário não sobrevive ao calendário fechado ([0be81b2](https://github.com/SenaProjetos/senahub/commit/0be81b250a0b726c6f58711cf75dcec35cae55d6))
* **planejamento:** auditoria legível e mensagens em português na execução ([905ec5f](https://github.com/SenaProjetos/senahub/commit/905ec5fbfae4714554b27ed2997f8c370f2f808b))
* **planejamento:** base visível no Variação e Custo real com espaço para "parcial" ([5c23efb](https://github.com/SenaProjetos/senahub/commit/5c23efbfc3700a3fa56cabbdc76a6f6411665a89))
* **planejamento:** coluna de data da EAP comporta dd/mm/aaaa com o ícone do calendário ([05b7ce8](https://github.com/SenaProjetos/senahub/commit/05b7ce8ac0d4ffdea7a5ba6cbfa3c31f7e11f66f))
* **planejamento:** execução grava condicionada ao estado lido e a tela não trava sem rede ([ab2bf42](https://github.com/SenaProjetos/senahub/commit/ab2bf4229328df21e29d0968562651340f8792f9))
* **planejamento:** propagação da disciplina recusa em vez de pular em silêncio ([1cb7516](https://github.com/SenaProjetos/senahub/commit/1cb7516fa416ce841de671635b8983a55cb130a3))
* **planejamento:** restaura o espaço perdido em MOTIVO_DURACAO_GRANDE ([5eedc68](https://github.com/SenaProjetos/senahub/commit/5eedc6824c1cb13f58674e54f92fa4727cbfbf83))
* **planejamento:** semana ISO errava quando a quinta-feira caía num dia do ano múltiplo de 7 ([e1103a2](https://github.com/SenaProjetos/senahub/commit/e1103a2b217db63c4446bfb0eedf7b1b35c65865))
* **planejamento:** textos da propagação, calendário fora do leitor e base suave no escuro ([b7eaa29](https://github.com/SenaProjetos/senahub/commit/b7eaa2935eccc711711725d055f4180a098919b7))
* **projetos,inputs:** correções da revisão das competências e do editor de modelos ([e37de5f](https://github.com/SenaProjetos/senahub/commit/e37de5fcf52eb97fcb5cd7fc8bc19b9bae18cc64))
* **projetos:** aba Problemas mostra só a linha cuja prancha a pessoa abre ([dea151b](https://github.com/SenaProjetos/senahub/commit/dea151b59c6126c38f99050a67772f8757933fb3))
* **projetos:** aba Problemas segue a muralha por disciplina do download ([4e1550e](https://github.com/SenaProjetos/senahub/commit/4e1550e2c7db575fe903dcd562fe7bfe72483b3a))
* **projetos:** menu da aba Problemas só some quando a ação única já é botão da linha ([75b93f3](https://github.com/SenaProjetos/senahub/commit/75b93f3b1d8cc1dd26ff93cfe1e52d33bb4e1666))
* **projetos:** tela da aba Problemas — menu fora do texto, Resolver na Rxx direto, estados ([7a24f13](https://github.com/SenaProjetos/senahub/commit/7a24f13a7466b68be1345de5c6f1de5f541b49ba))
* **recursos:** ajustes da revisão final — filtros, links da EAP e textos sem alocação digitada ([3a8f6a3](https://github.com/SenaProjetos/senahub/commit/3a8f6a395d8358eae71a3fd621055d6ddc0963bd))
* **recursos:** janela inválida avisa, limpar filtros e ajustes de acessibilidade da auditoria ([6350ef1](https://github.com/SenaProjetos/senahub/commit/6350ef12a4063237eff5cfaef37396a31720c882))


### ♻️ Refatorações

* **pendencias:** extrai papeisSobre e a regra de participação da conversa ([11b94a8](https://github.com/SenaProjetos/senahub/commit/11b94a8428ab738291c56f9b368b3329c4254f66))

## [1.29.1](https://github.com/SenaProjetos/senahub/compare/v1.29.0...v1.29.1) (2026-10-24)


### 🐛 Correções

* **deps:** corrige vulnerabilidades do npm audit ([8abc8e5](https://github.com/SenaProjetos/senahub/commit/8abc8e56bcb38e999dce0d235eff77da9a731646))

## [1.29.0](https://github.com/SenaProjetos/senahub/compare/v1.28.0...v1.29.0) (2026-10-24)


### ✨ Funcionalidades

* **coordenacao:** tirar modelo da compatibilização ([639dadb](https://github.com/SenaProjetos/senahub/commit/639dadbe3985d81644640d918ac4e0a646c198cf))
* **planejamento:** ações em lote da EAP com um passo de desfazer por lote ([af4930e](https://github.com/SenaProjetos/senahub/commit/af4930ec4f37329d670b15c90216a189a59e63da))
* **planejamento:** card gerado da EAP mostra a fase no título ([c811ac1](https://github.com/SenaProjetos/senahub/commit/c811ac11c8a089670be07c34a059703da3adb0a9))
* **planejamento:** colar várias tarefas de uma vez na EAP ([ac36e0e](https://github.com/SenaProjetos/senahub/commit/ac36e0e0216ff2e8e32304962a34eb19f8a0d88b))
* **planejamento:** converter a EAP de um projeto na estrutura de um modelo ([9b037c9](https://github.com/SenaProjetos/senahub/commit/9b037c9aa9ae82f0829f3731709db39253c39d80))
* **planejamento:** copiar um bloco da EAP e colar em outro lugar ([3f7dc6f](https://github.com/SenaProjetos/senahub/commit/3f7dc6f7734cbc526feb76b2ef615ae6c5df4ac7))
* **planejamento:** corrigir a disciplina da linha para a do agrupamento ([b686785](https://github.com/SenaProjetos/senahub/commit/b686785aa015ec4f281202fa5c85e7f18c2ccc9e))
* **planejamento:** Ctrl+Z e botão Desfazer na EAP ([8e310bf](https://github.com/SenaProjetos/senahub/commit/8e310bf0db5bd936a286de496ffcc394e4052832))
* **planejamento:** editar início e término na tabela e escolher "mover junto" ao mudar o início do projeto ([d07d2ae](https://github.com/SenaProjetos/senahub/commit/d07d2ae8666ac85d13e9aea10e02fd8e85a5167d))
* **planejamento:** escolher predecessoras numa árvore de tarefas ([7860c30](https://github.com/SenaProjetos/senahub/commit/7860c3017abaa00732f3109e9eb249c7f7c76deb))
* **planejamento:** estado do plano, impressão digital e plano de restauração do desfazer ([0ca6dfe](https://github.com/SenaProjetos/senahub/commit/0ca6dfea74d4249ac1bd225e582c3e6321cce754))
* **planejamento:** início e término da linha pela data e "mover junto" no início do projeto ([8a7849b](https://github.com/SenaProjetos/senahub/commit/8a7849b654705fc38101cef2eb77afa13d43812d))
* **planejamento:** ligar o desfazer às ações do plano e criar a ação desfazerEap ([fdf9186](https://github.com/SenaProjetos/senahub/commit/fdf9186a66ed7241ce88517270bc37867d2dfbf3))
* **planejamento:** painel da linha no lugar do modal de editar tarefa ([633b376](https://github.com/SenaProjetos/senahub/commit/633b3763d94a00d70190b57793e5a3f736e3a6ec))
* **planejamento:** recuar, avançar, mover e excluir várias linhas da EAP de uma vez ([84401d4](https://github.com/SenaProjetos/senahub/commit/84401d4d05fa2e4248081cad707f09a8b4f53454))
* **planejamento:** regra da disciplina da linha nova e da divergência com o agrupamento ([e621f6f](https://github.com/SenaProjetos/senahub/commit/e621f6fd18df52028b16cb939f9d303cb4a450e8))
* **planejamento:** regras puras da árvore da EAP em lote ([b272848](https://github.com/SenaProjetos/senahub/commit/b27284815c7782019bbc93b7a565ff773b3bc8f9))
* **planejamento:** regras puras de data da linha da EAP ([622cdcd](https://github.com/SenaProjetos/senahub/commit/622cdcd9cf41e2a2354c2ce97b0bc562ab9e0124))
* **planejamento:** salvar a EAP de um projeto como modelo ([4b4e214](https://github.com/SenaProjetos/senahub/commit/4b4e214e8486253be18736849622c5363f43ec42))
* **planejamento:** selecionar várias linhas da EAP e agir sobre elas pela barra de estrutura e pelo menu ([3b699c3](https://github.com/SenaProjetos/senahub/commit/3b699c360da56b015e9cfd0cfed8e65343eecb01))
* **planejamento:** serviço do desfazer da EAP com foto do plano e recusa se outra pessoa editou ([a0d7246](https://github.com/SenaProjetos/senahub/commit/a0d724639abb45806538622bf7c5a77ab0ce7754))
* **planejamento:** tabela dos passos do desfazer da EAP ([15a024a](https://github.com/SenaProjetos/senahub/commit/15a024aa294333a6dbd320f962cac8309e428695))
* **planejamento:** tela limpa — cabeçalho na barra do topo, faixa de status, painel de saúde e barra única ([3aba8d0](https://github.com/SenaProjetos/senahub/commit/3aba8d0cb4d40749437fdc2c2d15a3cd6b50a366))
* **planejamento:** verificador aponta disciplina diferente do agrupamento ([78c5e18](https://github.com/SenaProjetos/senahub/commit/78c5e185a6294248527f5c820da73f32e63ed627))


### 🐛 Correções

* **planejamento:** botão de corrigir disciplina em linha própria no celular ([e003bfc](https://github.com/SenaProjetos/senahub/commit/e003bfc4fdc3e675d18f834569f4228f7105962d))
* **planejamento:** correção de disciplina não troca agrupamento e preserva a fase da linha ([194d6d1](https://github.com/SenaProjetos/senahub/commit/194d6d1b84b1c31653493832a82edbb5c6729025))
* **planejamento:** correção de disciplina relê dentro da transação, grava condicionada e audita o antes ([8d9190b](https://github.com/SenaProjetos/senahub/commit/8d9190b35e6a753964b7ac4fb298ab12138d98c4))
* **planejamento:** correções da revisão da edição em lote da EAP ([be77174](https://github.com/SenaProjetos/senahub/commit/be771742964287f684664ec8823840a97e60a6ef))
* **planejamento:** correções da revisão da tela limpa e do painel da linha ([728b772](https://github.com/SenaProjetos/senahub/commit/728b7727b0469258564a4249fca506960a34c0a8))
* **planejamento:** desfazer reserva o passo, descarta a pilha em ações sem volta e cobre mais ações do plano ([ba1b035](https://github.com/SenaProjetos/senahub/commit/ba1b035c27042de9919d06780e213250e4295ffd))
* **planejamento:** desfazer sob lock do projeto, com histórico de % e recusa clara em erro inesperado ([dfc7b3d](https://github.com/SenaProjetos/senahub/commit/dfc7b3d9f9963fd2b05ec4ef3f994c08d0df9ffc))
* **planejamento:** início do projeto editável, escopo do salvar como modelo e correções da revisão das Fases D e E ([1d55cdd](https://github.com/SenaProjetos/senahub/commit/1d55cddf62ac8691cb2d1976ffc21d61e2b59748))
* **planejamento:** linha nova recebe a disciplina do agrupamento, não da vizinha ([8c38334](https://github.com/SenaProjetos/senahub/commit/8c383346ac21932499d0530f3165dfe39f2116c9))
* **planejamento:** mover junto respeita a direção do motor, célula não regrava valor velho e término fixado por restrição é recusado ([cc3e669](https://github.com/SenaProjetos/senahub/commit/cc3e6695ef7f8640d4e556508a430a73834de7cf))

## [1.28.0](https://github.com/SenaProjetos/senahub/compare/v1.27.0...v1.28.0) (2026-10-22)


### ✨ Funcionalidades

* **inputs:** formulário do projeto editável — briefing ocultável e perguntas extras removíveis ([2e0bf98](https://github.com/SenaProjetos/senahub/commit/2e0bf986cf271538dcfbd26afc6dadf9d8fb4c03))
* **ponto:** Minhas horas com seletor de pessoa para quem vê o espelho da equipe ([95c1773](https://github.com/SenaProjetos/senahub/commit/95c17738cae0a0d7e8f534d93bdca6d1e9384c4b))

## [1.27.0](https://github.com/SenaProjetos/senahub/compare/v1.26.1...v1.27.0) (2026-10-22)


### ✨ Funcionalidades

* **arquivos:** banco do envio automático ao cliente e do controle "Em revisão" ([47e6b39](https://github.com/SenaProjetos/senahub/commit/47e6b393ffe06e7e83af8d3215db0d3d4c463046))
* **arquivos:** descrição da revisão lida do carimbo, com contestação do projetista ([bf19ffd](https://github.com/SenaProjetos/senahub/commit/bf19ffddb3972a892b8fba0e267cc45d299a5d92))
* **arquivos:** leitura do quadro de revisão do carimbo ([66d1b0c](https://github.com/SenaProjetos/senahub/commit/66d1b0cee0ef7045c77e27839e03d90ec911395b))
* **arquivos:** link público mostra a revisão marcada "Em revisão" ([0a3bfdf](https://github.com/SenaProjetos/senahub/commit/0a3bfdf05a0ad6bc7377189b8dd31069980cdcc1))
* **arquivos:** marcar em revisão na aba Arquivos, em lote e no filtro ([4a78695](https://github.com/SenaProjetos/senahub/commit/4a7869576fab9f281f5e95eaf6cae3c93d3d825d))
* **arquivos:** publicar envia ao cliente e controle "Em revisão" no serviço ([72b6a15](https://github.com/SenaProjetos/senahub/commit/72b6a152925bc20790ca90fe6941dc8a9f272f95))
* **arquivos:** regras do controle "Em revisão" e do envio automático ao cliente ([3bc7ecf](https://github.com/SenaProjetos/senahub/commit/3bc7ecf4383a324e7ab7fae7773ac79080c85814))


### 🐛 Correções

* **arquivos:** 0000 não vira prancha 0, renomear relê fase/tipo/nº e sigla de projeto não repete a geral ([2c67856](https://github.com/SenaProjetos/senahub/commit/2c6785652680f42051c96feaa1be36d69321aba5))
* **arquivos:** ajustes da revisão final do envio ao cliente e do carimbo ([e66de9f](https://github.com/SenaProjetos/senahub/commit/e66de9f134bea50232330b9f43f392a5dee99219))
* **arquivos:** carimbo confere código separado por sublinhado ([df760c7](https://github.com/SenaProjetos/senahub/commit/df760c7db0acc2f07ad4be8773c8160d16f52cb9))
* **arquivos:** PDF só com desenho, DWG com confirmação em documento sem tipo e confirmações no lote ([6079c3b](https://github.com/SenaProjetos/senahub/commit/6079c3b61675e4a489267524631d366684313f1c))
* **arquivos:** quadro de revisão lê descrição com rótulo alinhado à esquerda ([3d75c3f](https://github.com/SenaProjetos/senahub/commit/3d75c3f6cf71878be8a505987f93b2d54ab0e15c))
* **arquivos:** quadro de revisão mantém a borda exata do rótulo centralizado ([000d6c4](https://github.com/SenaProjetos/senahub/commit/000d6c4a5d444ad35b069edaf26800cb1d571642))

## [1.26.1](https://github.com/SenaProjetos/senahub/compare/v1.26.0...v1.26.1) (2026-10-21)


### 🐛 Correções

* **arquivos:** carimbo com código que começa por dígito e letra (1SG-…) não acusa mais nome diferente ([fe5bf77](https://github.com/SenaProjetos/senahub/commit/fe5bf777e3712e0837f78e6c2aa3753d06539db1))

## [1.26.0](https://github.com/SenaProjetos/senahub/compare/v1.25.2...v1.26.0) (2026-10-20)


### ✨ Funcionalidades

* **rh:** banco de horas mostra o saldo fechado dos 3 meses anteriores ([af8e1ca](https://github.com/SenaProjetos/senahub/commit/af8e1ca24ff674c1b3ca5117339f078d74f2c6aa))


### 🐛 Correções

* **arquivos:** reenvio sobre arquivo da lixeira não divide mais o arquivo do disco ([11e9a09](https://github.com/SenaProjetos/senahub/commit/11e9a095dea0369edde22fa9a696f9c22571a23a))
* **ponto:** admissão corrige o início do vínculo e espelho mostra o motivo das horas extras ([6035b9a](https://github.com/SenaProjetos/senahub/commit/6035b9a8be62e0215a3c678cafcba838dc6a2b79))
* **rh:** recusa nova contratação que começa antes do vínculo atual ([12a5e48](https://github.com/SenaProjetos/senahub/commit/12a5e48faf59251d3fdf24f21dc0616be9598e3b))

## [1.25.2](https://github.com/SenaProjetos/senahub/compare/v1.25.1...v1.25.2) (2026-10-19)


### ✨ Funcionalidades

* **projetos:** aba EAP no projeto, só para consulta ([3d2c588](https://github.com/SenaProjetos/senahub/commit/3d2c58817761a7311b40b57bbe938862badc4f43))

## [1.25.1](https://github.com/SenaProjetos/senahub/compare/v1.25.0...v1.25.1) (2026-10-19)


### 🐛 Correções

* **arquivos:** badge de extensão mostra só o rótulo e baixa o arquivo ([f58a713](https://github.com/SenaProjetos/senahub/commit/f58a7138c97e351e9e9ae10ae734fd1b4e79603a))

## [1.25.0](https://github.com/SenaProjetos/senahub/compare/v1.24.1...v1.25.0) (2026-10-19)


### ✨ Funcionalidades

* **arquivos:** arrastar arquivos sobre a aba abre o envio ([eb720f5](https://github.com/SenaProjetos/senahub/commit/eb720f540e1b5458273590128d08d051e402e2cb))
* **arquivos:** liberar para obra e enviar ao cliente em lote, e ações do ciclo no painel de detalhes ([b7a72a7](https://github.com/SenaProjetos/senahub/commit/b7a72a78c19f872362ba1a52ae11311a880cf7cc))
* **arquivos:** tela de pendências documentais para administradores ([e13a977](https://github.com/SenaProjetos/senahub/commit/e13a977a86b2bd81f8078b771312de60f2adde3a))
* **ciclo:** ações de dispensar e desfazer dispensa de pendência ([8505851](https://github.com/SenaProjetos/senahub/commit/8505851f0ba213cb94c70ad168462f0d49807ebd))
* **ciclo:** aviso diário vira resumo das pendências abertas e encerra dispensas obsoletas ([7f60ae0](https://github.com/SenaProjetos/senahub/commit/7f60ae08cf7430bcc6a6217e6fa1922c84596e25))
* **ciclo:** descritor de ações, guia e filtro da tela de pendências ([9fa0c57](https://github.com/SenaProjetos/senahub/commit/9fa0c57eb037d82877fbd367679b24bedea3dd38))
* **ciclo:** leitura da tela de pendências documentais ([507fee5](https://github.com/SenaProjetos/senahub/commit/507fee5d2c9e9981096c5235d4317d39a553bd87))
* **ciclo:** núcleo puro das pendências documentais (assinatura, dispensa e resumo) ([c799cc3](https://github.com/SenaProjetos/senahub/commit/c799cc3d198543519dad81160f2816cd1c589467))
* **ciclo:** tabela de dispensa de pendência documental ([d775d08](https://github.com/SenaProjetos/senahub/commit/d775d08f7718c49efc15d4bb162765e104185f35))
* **ciclo:** varredura compartilhada e serviço de dispensa de pendência ([49358a7](https://github.com/SenaProjetos/senahub/commit/49358a786540ea03316499555a4f7c84d8eb8d98))
* **comercial:** actions do link projeto × ficha ([4de2262](https://github.com/SenaProjetos/senahub/commit/4de22623a95ef718b1a2dacbd4b4eaa2012f199e))
* **comercial:** anexo do lead até 500 MB com envio em pedaços ([1b263c3](https://github.com/SenaProjetos/senahub/commit/1b263c34debad877790b53226052893baa613de5))
* **comercial:** eventos de timeline para link e desfazer link de projeto ([df2dc2a](https://github.com/SenaProjetos/senahub/commit/df2dc2aaa83ea9571cbda7f304172882bca73779))
* **comercial:** leituras e prévia do link projeto × ficha ([050bd78](https://github.com/SenaProjetos/senahub/commit/050bd7825ee9f85a954f7c39092653976bc3660d))
* **comercial:** linkar projeto na ficha contratada com prévia e importação de anexos ([2083963](https://github.com/SenaProjetos/senahub/commit/208396345f8f396959cf037943be1ec8cfffd5e2))
* **comercial:** regras puras do link projeto × ficha ([a583fe4](https://github.com/SenaProjetos/senahub/commit/a583fe46db1f7ae69f7894296820a34867b615fe))
* **comercial:** serviço do link projeto × ficha com cópia de anexos e smoke ([9f3632a](https://github.com/SenaProjetos/senahub/commit/9f3632a0f0cd7a67145457b93bea2e38c98d1063))
* **historico:** eventos de dispensa de pendência documental ([bfd768b](https://github.com/SenaProjetos/senahub/commit/bfd768b346cfca78f3fbe4c1b46e05bc99a8c11e))
* **projetos:** linkar o projeto a uma ficha do funil pelo menu e mostrar a origem comercial ([1f36e69](https://github.com/SenaProjetos/senahub/commit/1f36e696a2e42fa7921af10df7a1ac488c45df63))


### 🐛 Correções

* **arquivos:** nomenclatura livre não bloqueia o envio para análise ([9659050](https://github.com/SenaProjetos/senahub/commit/9659050345d4b90504e650c784c63d3908d604ca))
* **arquivos:** título longo encolhe e o selo Novo não cobre a coluna ao lado ([6444df5](https://github.com/SenaProjetos/senahub/commit/6444df5fb0ae5f18f3d1402b690259679aec8938))
* **ciclo:** revisão final das pendências documentais ([3bf52e5](https://github.com/SenaProjetos/senahub/commit/3bf52e592586fd623ed6c89919c55de5ad580403))
* **comercial:** endurece o link projeto × ficha após a revisão ([a0c2256](https://github.com/SenaProjetos/senahub/commit/a0c2256f1f79369c6253fe2de211be49b376af0c))
* **dashboard:** nome do aniversariante legível no painel do herocard ([9e1ab4e](https://github.com/SenaProjetos/senahub/commit/9e1ab4e24ce27c7852cb355e9f49333d6f669df6))

## [1.24.1](https://github.com/SenaProjetos/senahub/compare/v1.24.0...v1.24.1) (2026-10-15)


### 🐛 Correções

* **ponto:** sem tarefa para escolher, hora entra no projeto sem disciplina ([8a81dbc](https://github.com/SenaProjetos/senahub/commit/8a81dbc0d45cf313de3fdab65196110c66390648))

## [1.24.0](https://github.com/SenaProjetos/senahub/compare/v1.23.1...v1.24.0) (2026-10-14)


### ✨ Funcionalidades

* **acesso:** censo da Onda F e semente de permissões fora do seed ([9c20596](https://github.com/SenaProjetos/senahub/commit/9c20596f6a3caeb5febe6182319ed8e5ae82b738))
* **acesso:** gestão de RH vira permissão rh:gerir dada pessoa a pessoa (Onda F, A1) ([ea2b5b5](https://github.com/SenaProjetos/senahub/commit/ea2b5b547ba0fb5d3a4abb3dd3da775c30ba1b32))
* **acesso:** matriz legada por papel sai do banco (Onda F, F1) ([4ce7824](https://github.com/SenaProjetos/senahub/commit/4ce7824c4d432dbe739e35b3583b7b693b958074))
* **actions:** ActionError pode apontar o campo com erro ([6ef4414](https://github.com/SenaProjetos/senahub/commit/6ef441420af1ec253bb2e89a7d6c277d30c8a214))
* **arquivos:** ciclo de vida da revisão (ISO 19650) com versões, controles e automações ([a901404](https://github.com/SenaProjetos/senahub/commit/a901404c9ae8a4695fd55e36bf6c17a7c1ae28f0))
* **arquivos:** conferência do carimbo, pagamento na publicação e DWG exigido por tipo ([98b196e](https://github.com/SenaProjetos/senahub/commit/98b196ede9f7b8c51fb414c020958e7efbcd0a3f))
* **arquivos:** IFC no ciclo, DWG obrigatório para publicar e validação barrada só por impeditivo ([c51e590](https://github.com/SenaProjetos/senahub/commit/c51e590aae0387f6e8c065c4e9a922657ae101f9))
* **arquivos:** menu de contexto age na seleção e barra da seleção no topo ([b6de649](https://github.com/SenaProjetos/senahub/commit/b6de649b0280a8d375fbbbb758f19de8f5d30651))
* **arquivos:** ordenar documentos pela coluna Nº ([9f44dbf](https://github.com/SenaProjetos/senahub/commit/9f44dbf8d8534e6c156fb5e1241c1b6cb64e134a))
* **arquivos:** pasta Desenvolvimento na raiz da aba Arquivos ([81381cb](https://github.com/SenaProjetos/senahub/commit/81381cbe0480ea772872a80280988302cdf911c5))
* **arquivos:** pasta Modelo federado dentro do Desenvolvimento ([16f1ceb](https://github.com/SenaProjetos/senahub/commit/16f1ceb67f8729a10390d22ac2f3ccf837fa8012))
* **arquivos:** status documental em lote, coluna Status e título que abre o visualizador ([bc7eabe](https://github.com/SenaProjetos/senahub/commit/bc7eabe717f411037026d8971bec304e7d061311))
* **avisos:** reler avisos recebidos em /avisos e envio sai de Configurações ([39373bb](https://github.com/SenaProjetos/senahub/commit/39373bbcc17212166c42d636dbcae35656785552))
* **campos:** catálogo com CPF, CNPJ, CPF/CNPJ e CEP ([52d02fd](https://github.com/SenaProjetos/senahub/commit/52d02fd4eeaf212058195c445b324af0fa885635))
* **campos:** helpers Zod e regra de edição que só valida o que mudou ([febc73a](https://github.com/SenaProjetos/senahub/commit/febc73ada2d41e1b4efa794eb16a879dad1fc67a))
* **campos:** máscara durante a edição com cursor estável e backspace sobre pontuação ([94875c9](https://github.com/SenaProjetos/senahub/commit/94875c90951f764268de04a66fbc5e50ce5efa28))
* **campos:** máscara e validação em configurações, usuários e telas públicas ([e0a768f](https://github.com/SenaProjetos/senahub/commit/e0a768f9ac5332dddd6c37db9c173bed706263e7))
* **campos:** RG, agência, conta, chave NF-e e PIX no catálogo ([ea39b5c](https://github.com/SenaProjetos/senahub/commit/ea39b5cbf33a5391a9b1fbcd9f53c03361f19429))
* **campos:** script único que normaliza os dados já gravados ([a5f8e98](https://github.com/SenaProjetos/senahub/commit/a5f8e980018d17e9f524d0ae01b290312651b684))
* **campos:** telefone e e-mail no catálogo, comercial passa a usar a mesma regra ([4e9fb76](https://github.com/SenaProjetos/senahub/commit/4e9fb76c05be42c7092c20716123c498a99ea8af))
* **chat:** foto da pessoa na barra "Marcando:" ([1022f78](https://github.com/SenaProjetos/senahub/commit/1022f784b91223d40114739f9d7d7bf1eacf0f04))
* **chat:** moderação por superUsuario + chat:moderar e Termo de Uso v2026-10-10 (Onda F, A4) ([d85c1c9](https://github.com/SenaProjetos/senahub/commit/d85c1c955be18b1a8fdff7707a2a2742e5436785))
* **chat:** Tab completa a menção ativa no compositor ([de3811f](https://github.com/SenaProjetos/senahub/commit/de3811f0dd9dc99d45dc33025492ca133d4333d8))
* **chat:** toast de mensagem nova mostra se veio no privado ou em grupo/canal ([6b23a9e](https://github.com/SenaProjetos/senahub/commit/6b23a9e3ce5e80de32bd7a61d8f54dea4081d71f))
* **clientes:** lista mostra só ativos por padrão e permite excluir cadastro vazio ([bb0f631](https://github.com/SenaProjetos/senahub/commit/bb0f6319ede6aed8c1ac9323b1495b9a0165a1b3))
* **clientes:** máscara e validação em clientes, contatos, leads e parceiros ([2323eaf](https://github.com/SenaProjetos/senahub/commit/2323eaf55b8ad12041c10f3ebce7ba40575d7fa3))
* **configuracoes:** cadastro de tipos de empreendimento, com as etapas em que a disciplina nasce ([18812e8](https://github.com/SenaProjetos/senahub/commit/18812e8a42ee68b0c98e49fbb3bdd6f821e8ea04))
* **coordenacao:** análise de IFC (schema, unidade, projeto) para o federado ([5ce8414](https://github.com/SenaProjetos/senahub/commit/5ce84143668a447cd39143453f79b2829875760f))
* **coordenacao:** desfazer e teclado no realinhar IFC; snap no meio da aresta ([580e714](https://github.com/SenaProjetos/senahub/commit/580e714a169be0b61342258e8edf90055cc7bc6f))
* **coordenacao:** detecção de conflitos rápida, sem ruído e com lista legível ([284b578](https://github.com/SenaProjetos/senahub/commit/284b5788d5ff5daaeb54d152d332e5610e3a4fd5))
* **coordenacao:** exportar IFC federado pelo painel Disciplinas ([d87151f](https://github.com/SenaProjetos/senahub/commit/d87151f4eff46811d59cfc00115ca7c92061d6f0))
* **coordenacao:** filtros valem para todos os modelos carregados ([fab85ea](https://github.com/SenaProjetos/senahub/commit/fab85eaab62d5466d000050c5bb2cbcc8a81a5c8))
* **coordenacao:** geração do IFC federado em segundo plano ([02b3d35](https://github.com/SenaProjetos/senahub/commit/02b3d35534315afda0fc94a59020299886557fed))
* **coordenacao:** giro em planta e mover por pontos no realinhar IFC ([9e5e40b](https://github.com/SenaProjetos/senahub/commit/9e5e40bc6e3ae7fada00a56ce5091ba8f61953fb))
* **coordenacao:** leitor STEP em pedaços para o IFC federado ([0a3b425](https://github.com/SenaProjetos/senahub/commit/0a3b425ff5f44fc282b2f6b427e21d5fb17a123b))
* **coordenacao:** montagem do IFC federado com projeto único ([0eb0b82](https://github.com/SenaProjetos/senahub/commit/0eb0b82e5cfaa52d463dcb3201dee876cb1a048e))
* **coordenacao:** processo filho que junta IFCs em streaming ([fa9b8a9](https://github.com/SenaProjetos/senahub/commit/fa9b8a9e172a151f0c49140cc3ebf8217df1ae34))
* **coordenacao:** regras de elegibilidade do IFC federado ([3bada48](https://github.com/SenaProjetos/senahub/commit/3bada48f4258cb15bb4d39f29a1e9dfbe543ff02))
* **coordenacao:** tabela de gerações e origem modelo_federado ([ff37df8](https://github.com/SenaProjetos/senahub/commit/ff37df8b2c9a5783903783d61d8eb82e0742520e))
* **coordenacao:** vistas padrão, aviso de origem, corte em DXF e alinhar por 2 pares ([37d1c11](https://github.com/SenaProjetos/senahub/commit/37d1c11b1ac800f0a0cdb295de0e39b64e53fedb))
* **engenharia:** PDF de normas, padrões e referências abre no visualizador do SenaHub ([a32e944](https://github.com/SenaProjetos/senahub/commit/a32e94478cc5cdd06fd7e64751e1d9d884e2e30c))
* **financeiro:** máscara e validação em fornecedores, contas e chave da NF ([ad6956f](https://github.com/SenaProjetos/senahub/commit/ad6956f3bec5b83b00997e53e569b21031f26b95))
* **folha:** assinatura do holerite sem travar o sistema + ajustes da importação ([da1a166](https://github.com/SenaProjetos/senahub/commit/da1a166fb1c4091c153c281c0363a20bfe00d0f6))
* **folha:** fechamento lança a taxa do agente de integração (IEL) ([f83c2d1](https://github.com/SenaProjetos/senahub/commit/f83c2d1a30ab4ceb778377e9254e02808b55e22d))
* **folha:** fechamento lança guias, bolsa e benefícios; reabertura com motivo e versão assinada ([15dae2e](https://github.com/SenaProjetos/senahub/commit/15dae2e434820482e65c2cd8d3467f3a36afc63f))
* **folha:** plano das contas a pagar da folha (puro) ([dd743da](https://github.com/SenaProjetos/senahub/commit/dd743dafc9b55bd35772605ad9266952b1dd6f69))
* **folha:** totais retidos, custo total e reabertura com motivo na tela ([06541e0](https://github.com/SenaProjetos/senahub/commit/06541e0e5c146ea067315e9e6e433ebd6676590e))
* **importacao:** documento, telefone e e-mail importados no formato padrão ([15c8323](https://github.com/SenaProjetos/senahub/commit/15c832365d660789013f9a7bb1d5f40b6625e6c8))
* **inicio:** card Minhas horas dos últimos 14 dias, atalho para o ponto ([19193bd](https://github.com/SenaProjetos/senahub/commit/19193bd43527f9e8169394ed319f5e88a87ebda4))
* **permissoes:** rh:produtividade — coordenador volta a ver Produtividade no menu ([5ac275f](https://github.com/SenaProjetos/senahub/commit/5ac275fcdadd0b0735cea5866901c6e0c9a80ee5))
* **permissoes:** ver custo do rateio só para admin e sócios ([2be17ec](https://github.com/SenaProjetos/senahub/commit/2be17ec6d6baf0f80b7302504178f43f5e97f972))
* **planejamento:** avisa o gestor quando alguém conclui uma atividade da EAP ([6be5d47](https://github.com/SenaProjetos/senahub/commit/6be5d47ecc90ed59b0aaa47135c88d25630afc19))
* **planejamento:** aviso da etapa que vem, 2 dias úteis antes do início ([75e4762](https://github.com/SenaProjetos/senahub/commit/75e4762298dcc370b37997b450b794ad7367afd9))
* **planejamento:** escolher o recurso direto na célula da tabela ([55445c1](https://github.com/SenaProjetos/senahub/commit/55445c1f8c09ca4aab6a527e6e3fa83daf3587f7))
* **planejamento:** modelo de EAP preenche os percentuais das etapas zeradas ([02d25d5](https://github.com/SenaProjetos/senahub/commit/02d25d546e790250df19901470e73112db4132e3))
* **planejamento:** papel Estagiário na linha da EAP ([06978f1](https://github.com/SenaProjetos/senahub/commit/06978f121e4e2095e72395fc1d553ea9d5da9626))
* **planejamento:** verde e vermelho na EAP e filtro A validar ([7c985c0](https://github.com/SenaProjetos/senahub/commit/7c985c0bf4ad1a66208545badd7872ae864c7bc5))
* **ponto:** aba Minhas horas com período livre e horas por projeto ([f9d6926](https://github.com/SenaProjetos/senahub/commit/f9d69260e9ff1f001bcbbb268aff254db7405fe4))
* **ponto:** atividade atrasada não some, outras da etapa e ponto abre na atividade de hoje ([2a142fa](https://github.com/SenaProjetos/senahub/commit/2a142fac1425173738035d8768b1e6af8bdd4592))
* **ponto:** disciplina na sessão, reunião em projeto e acesso conferido no servidor ([9394689](https://github.com/SenaProjetos/senahub/commit/9394689e5f627b782a2f6a89895d13d1e9dd3113))
* **ponto:** regras da disciplina da sessão e de quem marca horas no projeto (puro) ([5e69825](https://github.com/SenaProjetos/senahub/commit/5e69825a68a07b9d2b7b140951b49d3aec9998c2))
* **ponto:** reunião ligada a projeto e tarefa obrigatória no seletor ([bb89bca](https://github.com/SenaProjetos/senahub/commit/bb89bca5910236cd65b21f0f4ec02d72aa4707cd))
* **projetos:** card da disciplina lista todas as etapas com início e fim ([3e3558f](https://github.com/SenaProjetos/senahub/commit/3e3558f09818eeac549b296e0f4518fde15122c4))
* **projetos:** disciplina nasce com as etapas do ciclo e a etapa ganha início ([d6cda2b](https://github.com/SenaProjetos/senahub/commit/d6cda2be6540522b7774ffa50a8745ba3af06b39))
* **projetos:** histórico de responsáveis por disciplina e correção de ponto pela data ([c1f46e7](https://github.com/SenaProjetos/senahub/commit/c1f46e7c8d436e3fcf471ee66c5430f67e1a1bdc))
* **projetos:** horas orçadas × planejadas × realizadas por disciplina, com custo só para quem vê ([2ec0330](https://github.com/SenaProjetos/senahub/commit/2ec03303a38a42fb99ca458b66fc32d259670dc5))
* **projetos:** horas por disciplina no projeto e papel em lista fixa ([35d3576](https://github.com/SenaProjetos/senahub/commit/35d3576571546843f3bf86a2a1c37579e21c75ee))
* **projetos:** Minhas atividades no Meu trabalho, com Terminei ([d8fa781](https://github.com/SenaProjetos/senahub/commit/d8fa781e292cf2457486b17fd491d08577401f09))
* **projetos:** montar a EAP pelo modelo já na criação do projeto ([8ffd08f](https://github.com/SenaProjetos/senahub/commit/8ffd08f9aabb4c8bcc0caba8e5300ee86d21a048))
* **projetos:** papel fixo, histórico de responsáveis e horas por disciplina (puro) ([13b3b72](https://github.com/SenaProjetos/senahub/commit/13b3b72db4d13ab39063c1912399e4d733407cec))
* **projetos:** projetista sinaliza que enviou os documentos da etapa ([8593530](https://github.com/SenaProjetos/senahub/commit/8593530e225292c5301507829a4232d30396e33a))
* **projetos:** sugerir concluir o projeto quando todas as disciplinas forem aprovadas ([3bea771](https://github.com/SenaProjetos/senahub/commit/3bea7714a2091d2cbd88ad2017dbc73dd4c55e02))
* **rateio:** cálculo novo a partir de outubro, linha não alocado e cabeçalho do fechamento ([956175c](https://github.com/SenaProjetos/senahub/commit/956175c57ecb4a2ae62fb4c348256af62921be8b))
* **rateio:** carrega o custo do mês de cada pessoa (holerite, histórico, férias, tabela) ([b556c97](https://github.com/SenaProjetos/senahub/commit/b556c979a32444a9111d8b4eac90e93c0a436d31))
* **rateio:** custo do mês por pessoa com tabela de encargos (puro) ([13b6893](https://github.com/SenaProjetos/senahub/commit/13b68931ce84505d67377260bb96904c4f5d8da9))
* **rateio:** divisor, rateio em centavos e recorte do mês (puro) ([823ad12](https://github.com/SenaProjetos/senahub/commit/823ad121b7688695d85450ec5bae30776feafd55))
* **rateio:** fechamento travado, reabertura com motivo e recálculo de mês antigo ([85cf531](https://github.com/SenaProjetos/senahub/commit/85cf5314a9f30311e7534e54bc1f7b6f56a40829))
* **rateio:** linha por disciplina e reuniões separadas no custo do projeto ([2faf76a](https://github.com/SenaProjetos/senahub/commit/2faf76a1053e916d5176a18f9ca28b4f9526ed97))
* **rateio:** margem soma os meses abertos e o alerta lista todos ([5860390](https://github.com/SenaProjetos/senahub/commit/5860390ab9f8dc8f6fd98288e6f875ece7849d43))
* **rateio:** regras do fechamento travado, reabertura e recálculo (puro) ([0bb977e](https://github.com/SenaProjetos/senahub/commit/0bb977eea2f3a6590d681914f5951a213bb179d1))
* **rateio:** schema de R2 a R5 numa migração só ([f91875a](https://github.com/SenaProjetos/senahub/commit/f91875a3a36dcbe6486d0fa6d4a47ae936f893d7))
* **rateio:** segmentos do mês por contratação (puro) ([51efe35](https://github.com/SenaProjetos/senahub/commit/51efe350cd4515a82a819eaa6282c3ad3b53a255))
* **rateio:** tabela de encargos versionada, cabeçalho do fechamento e linha não alocado (schema) ([4c4ad1d](https://github.com/SenaProjetos/senahub/commit/4c4ad1dce0ccd00a5258443664763612533aa5b9))
* **rateio:** tela de fechamento com reabertura, recálculo e divergência ([a8501f7](https://github.com/SenaProjetos/senahub/commit/a8501f74a0544092eaba23e1596bc3b198ead15f))
* **rateio:** troca de contratação no meio do mês divide o custo pelos dias de cada vínculo ([ec94ea2](https://github.com/SenaProjetos/senahub/commit/ec94ea22f03e29a47d29712c60353f130ef041e6))
* **recursos:** carga da EAP em rascunho visível à parte, sem somar ([669d56f](https://github.com/SenaProjetos/senahub/commit/669d56fff41e97eb7fd705b02f9881f348801679))
* **recursos:** férias e abonos entram no planejamento da equipe (F1) ([3106f73](https://github.com/SenaProjetos/senahub/commit/3106f736de7f09e201973216b121664d52097113))
* **recursos:** uma habilidade por disciplina e quem a tem vem primeiro na célula ([0a4430d](https://github.com/SenaProjetos/senahub/commit/0a4430db2844b8c3cacba83d4d1e8a811496cf97))
* **rh:** "Atualize seus dados" — o RH pede e cada pessoa completa o próprio cadastro ([7832e6f](https://github.com/SenaProjetos/senahub/commit/7832e6fc1fb1134654675894ddfa1eb95fce1303))
* **rh:** ações da linha do ranking de horas (comparar, por projeto, espelho) ([6798874](https://github.com/SenaProjetos/senahub/commit/6798874b78924354c4051403d5265f35b1689e03))
* **rh:** agregação única das horas por pessoa, dia e projeto ([423078f](https://github.com/SenaProjetos/senahub/commit/423078fd2ab45e514c28a3b5acb6031d0bc9a62b))
* **rh:** competências com nível, validação e cobertura de necessidade (F2) ([c6bfcd2](https://github.com/SenaProjetos/senahub/commit/c6bfcd2a518299ab7fc3ae0f73d92bb02015a6c9))
* **rh:** documentos com validade e envio pela própria pessoa (F5) ([00f23db](https://github.com/SenaProjetos/senahub/commit/00f23db187835150e042ec5b21e997202d39b853))
* **rh:** foto de exibição na lista de Pessoas ([3595573](https://github.com/SenaProjetos/senahub/commit/3595573f44dac6421bf45dfdb713bca309a0719b))
* **rh:** horas no período com ranking, comparação de até 5 e horas por projeto ([ddff89a](https://github.com/SenaProjetos/senahub/commit/ddff89ab69cfbf3c1faf7de89f5dec5ad28b4fd2))
* **rh:** lembrete de item atrasado e itens da TI nas listas de entrada e saída (F4) ([4eab4e2](https://github.com/SenaProjetos/senahub/commit/4eab4e292163162302f7199a5f75d7292b036981))
* **rh:** liderança direta, encontros 1:1 e objetivos de desenvolvimento (F3) ([dfd4c83](https://github.com/SenaProjetos/senahub/commit/dfd4c838ae13fa3a715677fbcf0cfa8f13d4cad3))
* **rh:** listas de entrada e saída com dono e prazo por item (F4) ([5a6dc93](https://github.com/SenaProjetos/senahub/commit/5a6dc9361019b0659717e423b18f4eb043aeffdc))
* **rh:** máscara e validação em cadastro, PJ e contas bancárias ([370120d](https://github.com/SenaProjetos/senahub/commit/370120dd1f976c1476e5586bcacd414fcc3f3e9d))
* **rh:** painel de gestão de pessoas com sinais explicáveis (F6) ([ee3981e](https://github.com/SenaProjetos/senahub/commit/ee3981e0b1bf4237c17b4c13580e6c0fbfbf1914))
* **rh:** período livre das horas — atalhos, leitura da URL e agrupamento semanal ([1fd959f](https://github.com/SenaProjetos/senahub/commit/1fd959f09a00b2d48f4fe3779b49fd4e8a6cc423))
* **rh:** PIS/NIS, CTPS, título de eleitor e CNH no cadastro do colaborador ([56a4a8d](https://github.com/SenaProjetos/senahub/commit/56a4a8d25649ec0003addb2fb36979cc6918e03a))
* **rh:** reconfirmação anual dos dados do cadastro ([93a2ed6](https://github.com/SenaProjetos/senahub/commit/93a2ed6a87b118786adc913fb60da51128584428))
* **rh:** tela de encargos da empresa e agente de integração do estágio ([560a4b3](https://github.com/SenaProjetos/senahub/commit/560a4b30255805a5e3f61808f5faf5fef790ac5c))
* **tarefas:** concluídas saem do quadro após 7 dias e perdem a prioridade ([034b02a](https://github.com/SenaProjetos/senahub/commit/034b02a7e9d92661bfcbe05bcd836124ed9661a9))
* **ui:** InputFormatado com máscara e validação; RH passa a usar ([eeee217](https://github.com/SenaProjetos/senahub/commit/eeee2175201a75f06da1aa78c62baf2384d199de))
* **ui:** modo foco esconde também o menu lateral, a barra do topo e as abas ([98d0346](https://github.com/SenaProjetos/senahub/commit/98d0346a704b75e625b44b0762488be09ca2ce63))
* **ui:** seleção múltipla com busca no lugar dos botões soltos ([22f41db](https://github.com/SenaProjetos/senahub/commit/22f41dbca770c5ef02029740b4e8a394a4387de6))
* **usuarios:** cadastro sem papel — tipo, vínculo, perfil e permissões dadas pessoa a pessoa (Onda F) ([a238499](https://github.com/SenaProjetos/senahub/commit/a238499c3607c1e98182a17f39077ac5a37754f5))


### 🐛 Correções

* **acesso:** achados da revisão da Onda F — perfil no assistente do RH, aba pedida na ficha e rótulos sem papel ([94479ba](https://github.com/SenaProjetos/senahub/commit/94479ba39d145d1ae0ae993c6e92906a5948d6c2))
* **arquivos:** ordem fixa dos formatos — PDF, DWG, depois os demais ([0f34147](https://github.com/SenaProjetos/senahub/commit/0f34147b8e927e8f8e68774b512e120939b194ee))
* **arquivos:** revisão publicada trava a validação e coluna Status cabe na tela ([7a0110d](https://github.com/SenaProjetos/senahub/commit/7a0110d064c31ed6b5947920af0931609421f905))
* **campos:** "Editar meus dados" da Minha ficha segue a regra dos campos ([95094f5](https://github.com/SenaProjetos/senahub/commit/95094f59440cb61d07d754afe7c42b8a78faac14))
* **campos:** erro do campo não engole o clique nem acusa o legado não mexido ([03104dc](https://github.com/SenaProjetos/senahub/commit/03104dc8984143a040819eb240bf0229591f39f6))
* **campos:** guarda pega chave da NF quebrada em linha e PIX da empresa ([a56afc0](https://github.com/SenaProjetos/senahub/commit/a56afc03565c48f65faa9067caf52f478aa1b94c))
* **campos:** PIX da empresa e briefing só barram o que mudou ([65cd65c](https://github.com/SenaProjetos/senahub/commit/65cd65c4f618c522fcd2d4def43914c91c7dd1d1))
* **campos:** PIX do colaborador segue o D4 e teto de tamanho em português ([8afe331](https://github.com/SenaProjetos/senahub/commit/8afe33134e5228d5cfc4b66aaead70bc3f6e8cc2))
* **campos:** script não junta RG ou conta com outra informação ([165a20d](https://github.com/SenaProjetos/senahub/commit/165a20d36b39bc6ef9e06d5f793e2428b3be9068))
* **campos:** script só reescreve valor limpo e guarda o de/para ([dd90010](https://github.com/SenaProjetos/senahub/commit/dd90010ace1aa0bf737b525436d33b17e48ab9f9))
* **campos:** só valor limpo é válido — a regra mora no catálogo ([963ed09](https://github.com/SenaProjetos/senahub/commit/963ed0968b19d1f704a6720735b7d57bd4022a32))
* **coordenacao:** barra do visualizador não se sobrepõe e funciona no celular ([0d3e940](https://github.com/SenaProjetos/senahub/commit/0d3e940958d157f8e68d725e2c01105e55d2b685))
* **coordenacao:** barra do visualizador não se sobrepõe e funciona no celular ([496efea](https://github.com/SenaProjetos/senahub/commit/496efea09aa08f7f6ab0ccdea45ee515cd5df98b))
* **coordenacao:** diálogo do federado não puxa node:path para o navegador ([696bcdd](https://github.com/SenaProjetos/senahub/commit/696bcdd04cc29a157ea70a1df79496088cbfe4a3))
* **coordenacao:** dois modelos afastados geram um aviso de origem, não dois ([8ac46de](https://github.com/SenaProjetos/senahub/commit/8ac46de7aa0d2c78bee378c987c7dd39c3a7827b))
* **coordenacao:** federado não mostra erro técnico e avisa com hora de São Paulo ([7f3e7cb](https://github.com/SenaProjetos/senahub/commit/7f3e7cb3f10c48fb904bfc2b684fbe6fe6592ccf))
* **coordenacao:** federado não prende o IFC na memória ([c41107f](https://github.com/SenaProjetos/senahub/commit/c41107f1f6cdb6ac1c06dfdef04947894eeabaf8))
* **coordenacao:** filtro por pavimento lê a árvore agrupada do fragments 3.x ([427dc61](https://github.com/SenaProjetos/senahub/commit/427dc618578d6670a187ee0644d090cd1399cdd1))
* **coordenacao:** geração federada limpa o parcial, numera revisões sem reaproveitar e explica falha da fila ([28b6086](https://github.com/SenaProjetos/senahub/commit/28b608685792cbf91d9d30937b092fc9fd7a0495))
* **coordenacao:** geração travada se libera sozinha e ajustes do diálogo do federado ([c3452b2](https://github.com/SenaProjetos/senahub/commit/c3452b2ae7052ed8d2c44def81b41c4951aad331))
* **coordenacao:** GlobalId só com 1º caractere 0–3 e unidade não lida distinta de não declarada ([3d1c102](https://github.com/SenaProjetos/senahub/commit/3d1c102a978e892676d0ba98254901857df183a2))
* **coordenacao:** perfil C enrijecido não sai mais achatado na conversão do IFC ([06515a4](https://github.com/SenaProjetos/senahub/commit/06515a4dc4f1eed94170eb34de64e4cee618f8fe))
* **coordenacao:** processo filho responde erro de gravação em vez de travar ([e9fae6e](https://github.com/SenaProjetos/senahub/commit/e9fae6e5a513d915f12ba2875887ac7316bc1050))
* **coordenacao:** realinhar e converter recusam o modelo federado ([acb285c](https://github.com/SenaProjetos/senahub/commit/acb285cf4c0d13d6c24a6e74175889f70b835493))
* **coordenacao:** tamanho do federado em pt-BR na pasta de Arquivos ([61af630](https://github.com/SenaProjetos/senahub/commit/61af6302edf8fc5e10c5beecf64ef88e0df2813f))
* **coordenacao:** todos do projeto veem todos os IFCs na compatibilização ([44f28f7](https://github.com/SenaProjetos/senahub/commit/44f28f7d63ec5883cda71338583a5b2ae134aa60))
* **dashboard:** painel de aniversariantes legível em qualquer hora do dia ([b2895bf](https://github.com/SenaProjetos/senahub/commit/b2895bf3d18658750238adf239fd926c78e4af9c))
* **documentos:** download em streaming, sem carregar o arquivo inteiro na memória ([c1c6ac0](https://github.com/SenaProjetos/senahub/commit/c1c6ac060fc74ffc72894b6f236bdcde3ad94ea1))
* **feriados:** Consciência Negra (20/11) como feriado nacional ([4c4ca83](https://github.com/SenaProjetos/senahub/commit/4c4ca835b3108417ed50fe17c562f58fd06ca21d))
* **folha:** auxílios fora da base do INSS/IRRF e reassinatura pela ficha mostra o que mudou ([3f957fb](https://github.com/SenaProjetos/senahub/commit/3f957fb5e03eccedf729463bafb091036634e508))
* **folha:** INSS e IRRF do 13º vencem dia 20 de dezembro ([3d9ecc6](https://github.com/SenaProjetos/senahub/commit/3d9ecc61624ab619fce4abcb47150d3192419ded))
* **folha:** INSS trunca cada faixa no centavo, como o contador ([e7ab19c](https://github.com/SenaProjetos/senahub/commit/e7ab19c1ff3779f00a1bf601b7dd3c73daf70dd2))
* **folha:** trava contra fechar e reabrir em dobro, mesma conta do líquido ao refechar ([90424e1](https://github.com/SenaProjetos/senahub/commit/90424e1a5ed57d439e0e1203f3679b0f48a7e0b3))
* **menu:** minimizado só abre a seção no clique, com animação ([a5bb2d5](https://github.com/SenaProjetos/senahub/commit/a5bb2d575adc652b1e7fd834c3538e7139a43dcd))
* **pagamento:** categoria do DRE pela contratação; freelancer sem CNPJ vira autônomo/RPA ([e684013](https://github.com/SenaProjetos/senahub/commit/e6840132f109ff1b1a58915c76cac6c1a9a501ed))
* **planejamento:** endurece erros pós-commit, corrida do Terminei e avisos ([138cf31](https://github.com/SenaProjetos/senahub/commit/138cf31feb0000f803b9c7366cb6b164e1de1590))
* **ponto:** alinha os seletores de alocação e tarefa pelo topo ([b33f83c](https://github.com/SenaProjetos/senahub/commit/b33f83c01bc981d2596e0d4cbc40bd52683be0cd))
* **ponto:** editar o dia mantém a alocação e o celular troca para projeto que exige tarefa ([00a445c](https://github.com/SenaProjetos/senahub/commit/00a445c6b7ba36ad24391c4dda447fe06203c859))
* **ponto:** esperado do resumo mostra a jornada do período inteiro ([049107f](https://github.com/SenaProjetos/senahub/commit/049107fc299ab3ea6c38a26630d70e8bf04fa13e))
* **projetos:** disciplina com horas não se exclui; duplicar respeita o escopo; lote poda a equipe ([d81dae1](https://github.com/SenaProjetos/senahub/commit/d81dae1ee994c1309942f68e9675c4bb4b8e4fc1))
* **rateio:** achados da auditoria final da R1 ([411867c](https://github.com/SenaProjetos/senahub/commit/411867c2ad45f4c1ed39f72e9f1ac0999ff38068))
* **rateio:** correções da revisão final da R1 ([2cf40d3](https://github.com/SenaProjetos/senahub/commit/2cf40d3822ea1a22c48324295f8f98e5e387855c))
* **rateio:** detalhe com o gate da página, reais fora das actions e telas revistas ([ee4d647](https://github.com/SenaProjetos/senahub/commit/ee4d647d2d95f2fad785ca0a4a2dd4630e06a21a))
* **rateio:** menores da revisão final da R1 ([aef5ce1](https://github.com/SenaProjetos/senahub/commit/aef5ce1bf1221dcddcb7a93fe1ca2d17b1421764))
* **rateio:** migração não zera papel nem move compromissos; histórico de responsável legado ([3ee701f](https://github.com/SenaProjetos/senahub/commit/3ee701f9e6316e45611e35077f7a80667dc6fff7))
* **rh:** a pessoa abre e baixa os próprios documentos em Minha conta ([a820c70](https://github.com/SenaProjetos/senahub/commit/a820c7045d6fa23329ba9eeb97049b69f702f15a))
* **rh:** ajustes da conferência em tela das telas de Gestão de Pessoas ([01a2a5d](https://github.com/SenaProjetos/senahub/commit/01a2a5d0924e49d31df22c00c4e8826a728f08cd))
* **rh:** ajustes vistos na tela real — abas do ponto sem quebra, altura do gráfico e ranking no topo ([66b12f3](https://github.com/SenaProjetos/senahub/commit/66b12f33ae1908af3c1d43ff91b237b0f3ca0d31))
* **rh:** cores da pilha de horas não se repetem e trilha diz Minhas horas ([0a22ad2](https://github.com/SenaProjetos/senahub/commit/0a22ad21bb995cb7ad7f59ae18875c7fe02ee119))
* **rh:** correções da revisão das horas em gráficos ([fc65090](https://github.com/SenaProjetos/senahub/commit/fc6509016f6bb32041bc02e495289c3e5458df08))
* **rh:** desligado continua nas horas dos períodos em que trabalhou ([27e7af8](https://github.com/SenaProjetos/senahub/commit/27e7af8acc3458009ecf9227db055e7adaa15064))
* **rh:** gráfico de horas acessível — svg como grupo e uma parada de Tab com setas ([32d40cc](https://github.com/SenaProjetos/senahub/commit/32d40cc50ee643f3653a97b340777e25aebf8306))
* **rh:** proposta de edição de conta só valida agência e conta que mudaram ([d02cb88](https://github.com/SenaProjetos/senahub/commit/d02cb88f377466d3c9ffb0f822c97e13f8feea0a))
* **rh:** seletor avisa intervalo inválido; semanas com ano; índice do manual ([a017b4d](https://github.com/SenaProjetos/senahub/commit/a017b4de9293cf4eb86417b0478c35c50ff85031))


### ♻️ Refatorações

* **acesso:** gestão de RH e gates restantes deixam de ler o papel (Onda F, A2 + A3) ([b74920f](https://github.com/SenaProjetos/senahub/commit/b74920f89ca9cb333f1652f3fa4258c7a8b8517c))
* **acesso:** interno × externo passa a ler User.tipo (Onda F, bloco C) ([1ec7bb2](https://github.com/SenaProjetos/senahub/commit/1ec7bb2cc2d92e4cdf8db665668ff9c35ff6634f))
* **acesso:** poda do papel legado — DROP User.role e enum Role (Onda F) ([1f20a27](https://github.com/SenaProjetos/senahub/commit/1f20a270d47a0d0e50db9c2e3cafc385988e3eae))
* **acesso:** poderes de admin passam a ler superUsuario (Onda F, bloco B) ([6e5a0d1](https://github.com/SenaProjetos/senahub/commit/6e5a0d18aca01e5ff5d9ef30e25e859df7c668c6))
* **documentos:** filtros por origem em constantes únicas, prontos para o modelo federado ([a0a3288](https://github.com/SenaProjetos/senahub/commit/a0a3288e9341c51dbd25172994a8416dc03b6ff8))
* **rh:** jornada, apontamento, NF e pagamento por contratação (Onda F, bloco D) ([c1f4533](https://github.com/SenaProjetos/senahub/commit/c1f453362ef58dcbdb89f299dc88d1e9d6f91b08))

## [1.23.1](https://github.com/SenaProjetos/senahub/compare/v1.23.0...v1.23.1) (2026-10-04)


### 🐛 Correções

* **financeiro:** prazo do salário conta o sábado como dia útil ([14703bc](https://github.com/SenaProjetos/senahub/commit/14703bc0627ab830c9ea05de467493297bddf146))

## [1.23.0](https://github.com/SenaProjetos/senahub/compare/v1.22.0...v1.23.0) (2026-10-03)


### ✨ Funcionalidades

* **financeiro:** base visual do Financeiro (F1) ([4595b51](https://github.com/SenaProjetos/senahub/commit/4595b51a834868f9213ab243f1b22e9a9a0bae5c))
* **financeiro:** cabeçalhos, abas de resultados e menus que faltavam (F8) ([b04e486](https://github.com/SenaProjetos/senahub/commit/b04e486559fa9b199cd8e1c4e84342d08881792d))
* **financeiro:** caixinhas (F4) ([562cce5](https://github.com/SenaProjetos/senahub/commit/562cce5f1334963ef87e6f7aeec922f422ca7912))
* **financeiro:** cenários salvos e aplicar ao financeiro (F3) ([e3fed38](https://github.com/SenaProjetos/senahub/commit/e3fed387ccbdd170e3cd7ff95bbbe0919d1cd3cf))
* **financeiro:** compromissos recorrentes (F6A) ([9b5840b](https://github.com/SenaProjetos/senahub/commit/9b5840bebd50f65e53cb6aff37a998f20cb2a989))
* **financeiro:** distribuição e adiantamento de lucros (F6B) ([d9be449](https://github.com/SenaProjetos/senahub/commit/d9be449c620bd0bcde375d4f5d6292e448e2cf98))
* **financeiro:** fora do resultado em todas as consultas de dinheiro (F6C) ([fae8c85](https://github.com/SenaProjetos/senahub/commit/fae8c859b5db0b9010cc1253fc5cd90e431ca6f5))
* **financeiro:** M0 — menu novo, Pagas e recebidas e Extrato por conta ([8047623](https://github.com/SenaProjetos/senahub/commit/8047623b61702d25db896038d241c6c0049300ec))
* **financeiro:** M10 — rateio entre centros/projetos, comprovante na baixa e duplicar ([3ac11c4](https://github.com/SenaProjetos/senahub/commit/3ac11c4d5a61cb6b87d97892978a61ef54fd7062))
* **financeiro:** M2 — regras de preenchimento ([c9cadb5](https://github.com/SenaProjetos/senahub/commit/c9cadb57c13d77697bca0bbde5765b08ac0c28c7))
* **financeiro:** M3 — cartões de crédito e cartão pessoal do sócio ([8edcc9e](https://github.com/SenaProjetos/senahub/commit/8edcc9e783642d7872818b56232e7fc6234fef27))
* **financeiro:** M4 — investimentos (carteira detalhada) ([95fbf5f](https://github.com/SenaProjetos/senahub/commit/95fbf5f9b7695f557326171a30f14c05c2c4b1a9))
* **financeiro:** M6 — indicadores, relatório por dimensão, orçamento por centro ([f95dbb3](https://github.com/SenaProjetos/senahub/commit/f95dbb3be5f8bd86b3f2184f357062e01ac58d89))
* **financeiro:** M7 — baixa com juros, multa e desconto; documento e chave da NF ([d5da2fb](https://github.com/SenaProjetos/senahub/commit/d5da2fb18657688c6d79db849543d416b424464a))
* **financeiro:** M8 — transferência pela tela, data do saldo inicial e corrigir pagamento ([42b5e37](https://github.com/SenaProjetos/senahub/commit/42b5e371806c0106281d7ddf7cc315e7029aca46))
* **financeiro:** M9 — avisos de vencimento sem duplicar ([c9ce95a](https://github.com/SenaProjetos/senahub/commit/c9ce95a8fac98cf19ae8f2ce3f478f966230bc57))
* **financeiro:** menu em Documentos e confirmação ao remover sócio ([d39c38e](https://github.com/SenaProjetos/senahub/commit/d39c38e974b8f3afc4204089ea1f63c4e10a2d65))
* **financeiro:** motor de liquidez do planejador de caixa (F0) ([a9d557d](https://github.com/SenaProjetos/senahub/commit/a9d557d24054c5a848e1e9728f2dd6bc5431fbf7))
* **financeiro:** núcleo N1 — máquina de situações, estorno e reabertura ([cd5ece2](https://github.com/SenaProjetos/senahub/commit/cd5ece26bb2fd67c479331384c674a5a163b1d60))
* **financeiro:** núcleo N3 — alçada única ([89a1c90](https://github.com/SenaProjetos/senahub/commit/89a1c90df0636e949ef280154655817e3f5a9e1d))
* **financeiro:** núcleo N4 — conciliação confiável ([0dc6d79](https://github.com/SenaProjetos/senahub/commit/0dc6d79fb4e13277234c2463b40d0af7cb23a7a1))
* **financeiro:** núcleo N5 — mês fechado trava os lançamentos ([f6859bf](https://github.com/SenaProjetos/senahub/commit/f6859bf03fa242624b54b8bbcde6318a23183cb5))
* **financeiro:** ponto de equilíbrio por custo fixo/variável e licitação sem cobrança ([4324dea](https://github.com/SenaProjetos/senahub/commit/4324dea8ddd87503b92a7b038a44da910ff3a9ff))
* **financeiro:** regras de distribuição e recebimentos a distribuir (F5) ([17f75ef](https://github.com/SenaProjetos/senahub/commit/17f75ef432faf6b29e363f6bf2c775cb38d73dd4))
* **financeiro:** tela do Planejador de caixa (F2) ([1215aba](https://github.com/SenaProjetos/senahub/commit/1215abaf89525e65dd5fb994255e6b9fdf19fb0b))
* **financeiro:** Visão geral torre de controle e fluxo diário no motor (F7) ([409410d](https://github.com/SenaProjetos/senahub/commit/409410df6082e7500b613414a757d0eefc7b3381))
* **nomenclatura:** aba Formatos de folha, seletor com Todas as versões e versão escolhida ao adicionar ([c8dc0ef](https://github.com/SenaProjetos/senahub/commit/c8dc0ef03ebe06f90df17a27d9239ce1e2d52024))
* **nomenclatura:** ação do catálogo em lote, com transferência de sigla confirmada ([9dc2a09](https://github.com/SenaProjetos/senahub/commit/9dc2a0914dc57216c62a407fde1ab59308f58761))
* **nomenclatura:** actions do lápis (cadastro sem versão; pasta só sem uso) ([a2d741c](https://github.com/SenaProjetos/senahub/commit/a2d741c8fab164c8aa89b00efe63ef3aa07150ab))
* **nomenclatura:** arquivar sub/fase/tipo sem mexer em sigla e frases de em uso compartilhadas ([2339edb](https://github.com/SenaProjetos/senahub/commit/2339edbb659cb7d2ce46b12746ae915227ab2c24))
* **nomenclatura:** catálogo da versão mostra sinônimos, edita siglas e transfere sigla com aviso ([6ce5d6b](https://github.com/SenaProjetos/senahub/commit/6ce5d6b41e7e125ac4f5b8e3d5511e79c53bf649))
* **nomenclatura:** gravação do catálogo segue a simulação (sinônimo, voltar com siglas) + smoke ([cbc3b76](https://github.com/SenaProjetos/senahub/commit/cbc3b76bbf8d0191911e87c562488af0bb9daaf5))
* **nomenclatura:** lente Todas as versões (cadastro, histórico de siglas, ordem, arquivar, excluir, lote) ([d6ffdfe](https://github.com/SenaProjetos/senahub/commit/d6ffdfef9cef8d0c22537f367627e60f45475ecb))
* **nomenclatura:** menu da lente Todas (abrir na versão, ordem, arquivar, excluir) ([ef9f861](https://github.com/SenaProjetos/senahub/commit/ef9f861b894ee465f301bc17ddc4242f7618e5fb))
* **nomenclatura:** regras puras da lente Todas (faixa efetiva, siglas por faixa, filtro) ([42836ea](https://github.com/SenaProjetos/senahub/commit/42836ea9452cb8733cf9b871cce21c629c88afeb))
* **nomenclatura:** regras puras da lente vN (menu, agrupamento, busca, seletor) + plano da F2 ([b3e9671](https://github.com/SenaProjetos/senahub/commit/b3e9671214656affc21b6f4f3e623df921fd45e8))
* **nomenclatura:** sair e voltar da versão não mexem nas siglas; sinônimo por versão ([c3dd1c7](https://github.com/SenaProjetos/senahub/commit/c3dd1c78af2482bd6301cee2a6041555ba8734ed))
* **nomenclatura:** tela única na lente vN (rota [lente], versões em /versoes, abas, seletor em lista, menu, lápis) ([950b5c4](https://github.com/SenaProjetos/senahub/commit/950b5c416b5c7b186c6bbd13a6b9eae6aeb72229))
* **nomenclatura:** telas Disciplinas e Lista Mestre redirecionam para a tela única ([1b6174e](https://github.com/SenaProjetos/senahub/commit/1b6174e49c59e37983ae0ccb6d4122eaa7f912d4))
* **nomenclatura:** transferência de sigla e operações da tela de siglas ([a88a01d](https://github.com/SenaProjetos/senahub/commit/a88a01d6cfd81bad0d9e666522d6381112042ab2))
* **rh:** fechar a folha quita a conta a pagar prevista da competência (F6D) ([450c747](https://github.com/SenaProjetos/senahub/commit/450c7475fd62a1569f01ddea2d897c704fa938c9))


### 🐛 Correções

* **financeiro:** "use server" dos lucros de sócio só exporta função ([8adaabd](https://github.com/SenaProjetos/senahub/commit/8adaabddba0306038203dac6ed4db4a34eaef240))
* **financeiro:** movimento de caixinha não pode ficar negativo numa corrida ([caf3db1](https://github.com/SenaProjetos/senahub/commit/caf3db1d657570cf2f2556841194ccd100ebc20a))
* **financeiro:** núcleo N0 — folha no mês seguinte, parcelas, serviço e projetista pagos ([7adb1a4](https://github.com/SenaProjetos/senahub/commit/7adb1a4a9e70c57cc8a4dbab182867220510c784))
* **financeiro:** núcleo N2 — datas em São Paulo, recorrência confirmada e índices ([79458d3](https://github.com/SenaProjetos/senahub/commit/79458d33eb6cdc95d5534797a464062a984a0500))
* **financeiro:** núcleo N6 — categorias por chave e consistência ([74a985e](https://github.com/SenaProjetos/senahub/commit/74a985e88f3c3ed85f5ffcddcd105881f5ac4070))
* **financeiro:** revisão das fases N2–M10 antes do deploy ([63ff194](https://github.com/SenaProjetos/senahub/commit/63ff1946248d04776e08878bf7f9dfd643e9a7a1))
* **financeiro:** Visão geral mais curta e sem atalhos no fim da página ([4465d17](https://github.com/SenaProjetos/senahub/commit/4465d17df7e35c41205d14a7b7ad6143c1d7e4c1))
* **nomenclatura:** conflito de sigla detectado pelo dono novo (card que volta, subs dele, importação) ([927c053](https://github.com/SenaProjetos/senahub/commit/927c053320be390651e901f57cf8cc185c3e8c2a))
* **nomenclatura:** excluir só o que nada prende, arquivar com estado pedido e pontos menores da F3–F5 ([8d58ed9](https://github.com/SenaProjetos/senahub/commit/8d58ed9f4dd6b6f9eb4404bd2d632fc8dc501ed9))
* **nomenclatura:** formulário antigo reabre siglas cortadas e nunca corta ao estreitar ([47c4eca](https://github.com/SenaProjetos/senahub/commit/47c4eca697781f2f98ccf33fb2af7d89e2ad8f0b))
* **nomenclatura:** lápis carrega SVG sob demanda, agrupa campos e só salva com mudança ([2718836](https://github.com/SenaProjetos/senahub/commit/2718836736f9d7e570be52fb3f6f1fadee3dbf20))
* **nomenclatura:** mudar só a validade da disciplina não apaga mais as siglas dela ([942f74b](https://github.com/SenaProjetos/senahub/commit/942f74bee047df481beff7b80e4db8e3263642ff))
* **nomenclatura:** resposta atrasada do ícone não troca o diálogo aberto depois ([29d3736](https://github.com/SenaProjetos/senahub/commit/29d3736245593fb3032b5eec1feb01f1920da067))
* **nomenclatura:** revisão da F2 (links sem permissão, ação única sem menu, homônimo, pasta normalizada, tirar inerte) ([b55e48e](https://github.com/SenaProjetos/senahub/commit/b55e48eb2abf67f78b7f1bd3087ef02a73dcbd75))
* **nomenclatura:** revisão da F3–F5 (Entendi por versão, excluir travado por documentos, manual da lente Todas) ([fb786d4](https://github.com/SenaProjetos/senahub/commit/fb786d43e584eda45458b4f9c9fd1c1e7dbe053c))
* **nomenclatura:** texto das regras globais não aponta mais para a própria página ([e522d90](https://github.com/SenaProjetos/senahub/commit/e522d900579894802a806e485beeddabaf1ff356))
* **nomenclatura:** transferência só do que a tela mostrou; Voltar confere as siglas; Entendi por dono ([4bc390d](https://github.com/SenaProjetos/senahub/commit/4bc390d16883c385ec0474e2c6ed85f933214a58))


### ♻️ Refatorações

* **nomenclatura:** remove telas e actions antigas do catálogo; faixa só muda na versão ([8f1eef3](https://github.com/SenaProjetos/senahub/commit/8f1eef3f24912d0af95ae076437e2fe6c739e0b0))

## [1.22.0](https://github.com/SenaProjetos/senahub/compare/v1.21.0...v1.22.0) (2026-09-29)


### ✨ Funcionalidades

* **agenda:** no celular abre na lista do dia (lote 3.4) ([f128c5e](https://github.com/SenaProjetos/senahub/commit/f128c5e923c85e70ab76389a47af4eee906e512c))
* **apontamentos:** rabisco à mão livre sobre a prancha ([f182ce2](https://github.com/SenaProjetos/senahub/commit/f182ce210bb5c4a4cacf833946f075518014a12a))
* **apontamentos:** rabisco com cor e espessura, medida ao vivo e várias medidas ([2b053e5](https://github.com/SenaProjetos/senahub/commit/2b053e5f61c3623150ef952c5d83432774b560ac))
* **arquivos:** Base Arquitetônica, Recebidos e Geral no formato de tabela ([6299d5f](https://github.com/SenaProjetos/senahub/commit/6299d5fa02721901be0f35d29f93bfe03161caf5))
* **arquivos,coordenacao:** quadros na altura da tela e modo foco (lote 6.1) ([1eb990a](https://github.com/SenaProjetos/senahub/commit/1eb990a38b3c069d7d7153345e3f05663b1ea35a))
* **arquivos:** aba Arquivos navegada em pastas, como no Google Drive ([edb79c3](https://github.com/SenaProjetos/senahub/commit/edb79c35d0530c71690f9a8c4e8eca7f4f3825d9))
* **arquivos:** barra única de busca, filtros, fases e colunas; aviso de Novidade vira balão (lote 4.1) ([84e8f4c](https://github.com/SenaProjetos/senahub/commit/84e8f4ce7500aeb1db4a362a91d522f2c8abe699))
* **arquivos:** link público com as pastas Compartilhado e Liberado para obra; obsoleto fora do link ([6e1c37c](https://github.com/SenaProjetos/senahub/commit/6e1c37c7741e04fcaf11315da9529c18cee6bdf5))
* **arquivos:** menu Arquivos passa a ser a aba Arquivos do projeto, com ano → projeto por cima ([ba435c8](https://github.com/SenaProjetos/senahub/commit/ba435c8e7ab22dce7b6a312041a9b800bd1a94f7))
* **arquivos:** o "← Arquivos" do visualizador volta para a pasta em que a pessoa estava ([91b61a0](https://github.com/SenaProjetos/senahub/commit/91b61a02c506d389566949388bfd1c7f28e04a42))
* **arquivos:** pastas Compartilhado e Liberado para obra, na revisão marcada ([2871f14](https://github.com/SenaProjetos/senahub/commit/2871f14e1aa42dbef833b87ae0a84e2f1ecc77f6))
* **arquivos:** status documental "Compartilhado", cor por status e troca automática ([51ae74f](https://github.com/SenaProjetos/senahub/commit/51ae74f5280d059636beec4b700c49279a645690))
* **avisos:** página abre na lista e Novo aviso vira janela (opção B) ([77b49f1](https://github.com/SenaProjetos/senahub/commit/77b49f1058824904be8fbeeeccc8b3558d531ae1))
* **chat:** endereço colado na mensagem vira link clicável ([ff83a44](https://github.com/SenaProjetos/senahub/commit/ff83a4420fbd4fa48309d03ff6f21e06ecaae769))
* **chat:** número de mensagens não lidas no ícone do chat da barra ([0dae5bd](https://github.com/SenaProjetos/senahub/commit/0dae5bd99b1c128efd8d92dea502e73bf1312670))
* **comercial:** cabeçalho único na barra do topo, atalhos logo abaixo (opção A) ([a5d8c49](https://github.com/SenaProjetos/senahub/commit/a5d8c4932417c68c0dd3539f02d1cd529f239d9a))
* **comercial:** funil na altura da tela e uma etapa por vez no celular (lote 5.3) ([0952e6f](https://github.com/SenaProjetos/senahub/commit/0952e6fcbae7e4109b2a94adb22c885a78498bbe))
* **deploy:** abrir o banco de dados (psql) pelo menu do servidor ([d44de86](https://github.com/SenaProjetos/senahub/commit/d44de865ce3bd1c3e28102867e2217a29854397d))
* **disciplinas:** card redesenhado, ordem por urgência e botão direito no vazio da página ([9790fce](https://github.com/SenaProjetos/senahub/commit/9790fce1c588ad2fba4104b7598954c9d57496a5))
* **engenharia:** normas técnicas em pastas por disciplina ([a23bebb](https://github.com/SenaProjetos/senahub/commit/a23bebbd076344298a5a5d319d0a362b5306698d))
* **financeiro:** cobrança lançada à mão casa com a previsão do cronograma (decisão [#12](https://github.com/SenaProjetos/senahub/issues/12)) ([cb0bd29](https://github.com/SenaProjetos/senahub/commit/cb0bd29d3fffe8e8fa3832c16c711cd38d56ae7f))
* **financeiro:** lista "Parcelas a faturar" em Contas a receber (L2) ([277837b](https://github.com/SenaProjetos/senahub/commit/277837bc45ef2efb3bc16ca7f9320b555ba7691d))
* **financeiro:** previsão de recebimento do cronograma e contrato por entrega (F7.2/F7.3) ([06fcd7e](https://github.com/SenaProjetos/senahub/commit/06fcd7eaf88555df07e1bc78c412a6c98f7acb3a))
* **financeiro:** previsão do cronograma conta como receita prevista no resultado e no painel ([f44fcbb](https://github.com/SenaProjetos/senahub/commit/f44fcbbf561fe1ab0fc90b79d966f525e10c2da9)), closes [#13](https://github.com/SenaProjetos/senahub/issues/13)
* **financeiro:** schema da previsão de recebimento e do contrato por entrega (F7.2/F7.3) ([c60c4ed](https://github.com/SenaProjetos/senahub/commit/c60c4ed99f38bc134f436a6c96ea9d96b9470369))
* **juridico:** "na assinatura" explícito na parcela por entrega (F7.3) ([4063bb7](https://github.com/SenaProjetos/senahub/commit/4063bb78232a9ff2d74dc56330ac48cadf3150cb))
* **juridico:** tela do contrato por entrega, faturar e aviso de parcela (F7.3) ([b8b1c4f](https://github.com/SenaProjetos/senahub/commit/b8b1c4f26795f4645893801fa2442f96a582413c))
* **listas:** itens por página lembrados por lista ([68d5c67](https://github.com/SenaProjetos/senahub/commit/68d5c671c751edceb1d2e4bd0b909bffdee85c36))
* **menu:** menu lembra as seções abertas e só o item da página acende ([62eed98](https://github.com/SenaProjetos/senahub/commit/62eed981aaf8ede8459d3a4dd38a34cb75bb279e))
* **menu:** minimizado mostra os mesmos itens do aberto ([38234f9](https://github.com/SenaProjetos/senahub/commit/38234f9960a39657db9add6ee669cab2ebceeae9))
* **nomenclatura:** catálogo da versão como tabela, com importação da planilha CARD/SUB ([cd05dd0](https://github.com/SenaProjetos/senahub/commit/cd05dd08ab2753e41e554f2e8746b7e32e571cc7))
* **pagamento:** pagamento do projetista por fase (F7.4) ([c91b2bb](https://github.com/SenaProjetos/senahub/commit/c91b2bb7f71631a3b692536499879a0e31e119d0))
* **pagamento:** schema do pagamento por fase (F7.4) ([e50705f](https://github.com/SenaProjetos/senahub/commit/e50705f7271d77a226e720b8d26104c7dcb75c85))
* **pdf:** visualizador de pranchas com o dobro de área para a planta ([d9ba7aa](https://github.com/SenaProjetos/senahub/commit/d9ba7aae4016908b6d26b24894a65f6a27057909))
* **pdf:** zoom até 2000% nos visualizadores, nítido e ancorado no cursor ([b9af759](https://github.com/SenaProjetos/senahub/commit/b9af759f0b796ec1eada3372fded552157359e21))
* **planejamento:** adaptador, código da EAP e remoção do CPM antigo (F1.4/F1.5) ([99efdef](https://github.com/SenaProjetos/senahub/commit/99efdef4b104548572035e547b2d522acbcdfc5e))
* **planejamento:** apagar a EAP do projeto para recomeçar com outro modelo ([cb750be](https://github.com/SenaProjetos/senahub/commit/cb750beb8fcd1bb17cd166ee5e57c724fd71c7a4))
* **planejamento:** aplicar modelo de EAP num projeto, com prévia e poda (decisão [#5](https://github.com/SenaProjetos/senahub/issues/5)) ([bf9b9d3](https://github.com/SenaProjetos/senahub/commit/bf9b9d301c72b43c6cca3f0741962c3dc0bd171f))
* **planejamento:** atribuições, herança e cards do projetista a partir da EAP (F5) ([d4c7019](https://github.com/SenaProjetos/senahub/commit/d4c70191706564543d24a4759c32f23989f525fe))
* **planejamento:** biblioteca de modelos de EAP, importação conferida e Tipo de Empreendimento ([337532c](https://github.com/SenaProjetos/senahub/commit/337532c13f89e0c5d5b3c8e4ed4fb3f2928a1746)), closes [#5](https://github.com/SenaProjetos/senahub/issues/5)
* **planejamento:** calendário de trabalho puro (F1.1) ([9fe25ed](https://github.com/SenaProjetos/senahub/commit/9fe25edb6dd04ef5eb6159afb34290bb4c6f83d5))
* **planejamento:** concluir o marco de uma fase marca a fase como Entregue ([76d912b](https://github.com/SenaProjetos/senahub/commit/76d912be9fc825c57c25038fa735d9e711d2fb32)), closes [#8](https://github.com/SenaProjetos/senahub/issues/8)
* **planejamento:** Cronograma geral no layout do MS Project, com a barra compartilhada ([67908fc](https://github.com/SenaProjetos/senahub/commit/67908fcb225be5acbe9255220e0e8e213a4ed891))
* **planejamento:** custo previsto por linha da EAP (F7.1) ([571f657](https://github.com/SenaProjetos/senahub/commit/571f6579cd69388549bd7f15a71dcafa7822bf84))
* **planejamento:** datas reais e Data de Status movem a previsão do cronograma (L1 — D6) ([8363ece](https://github.com/SenaProjetos/senahub/commit/8363ece63722197cb031ec97372b478e6a678004))
* **planejamento:** datas reais e marco que oferece aprovar a fase (F7.0) ([14106e8](https://github.com/SenaProjetos/senahub/commit/14106e81e1d091d1d5c8a0e9bca9b0aff90c9cd3))
* **planejamento:** edição direto na célula da tabela (nome, duração, % e predecessoras) ([d35eb5c](https://github.com/SenaProjetos/senahub/commit/d35eb5c493236458a60a065c8d052fef479411ff))
* **planejamento:** editar o modelo de EAP na plataforma, no Gantt do projeto ([e4322ec](https://github.com/SenaProjetos/senahub/commit/e4322ecd218e86031b97c6fc96c46e4ff22f332e)), closes [#3](https://github.com/SenaProjetos/senahub/issues/3)
* **planejamento:** etapa de terceiro marcada pelo recurso "Externo" (decisão [#1](https://github.com/SenaProjetos/senahub/issues/1)) ([d4bb5f1](https://github.com/SenaProjetos/senahub/commit/d4bb5f1526a03cc636af48c1ce7732a73791108c))
* **planejamento:** governança do plano — aprovação, baseline versionada e apuração (F2) ([8534f30](https://github.com/SenaProjetos/senahub/commit/8534f30b5bb75f1f85cef9d2380e23aa0b22af1c))
* **planejamento:** grava cada apuração do Valor Agregado e mostra o histórico (F8) ([bfa1b00](https://github.com/SenaProjetos/senahub/commit/bfa1b0039624d649c2bfa69e9e64e652e4998ddf))
* **planejamento:** largura de coluna ajustável no Gantt, lembrada por usuário ([2db3301](https://github.com/SenaProjetos/senahub/commit/2db3301143728dd45817ce57d970bedc6e87e050))
* **planejamento:** leitura do XML do MS Project e a forma do modelo de EAP (decisão [#5](https://github.com/SenaProjetos/senahub/issues/5)) ([a6866e9](https://github.com/SenaProjetos/senahub/commit/a6866e97bda10d34bec509c860fcdb34900e98eb))
* **planejamento:** linha da EAP leva quem está nela para a tela (F5) ([c0a2851](https://github.com/SenaProjetos/senahub/commit/c0a28512d5c178047f699ceaf1ae2a651372e3b2))
* **planejamento:** linha de base guarda o custo previsto (F7.1) ([c978b9a](https://github.com/SenaProjetos/senahub/commit/c978b9a86bec5096e64022678f5ea41bb102ce23))
* **planejamento:** linha de base guarda quem era agrupamento (F8) ([ab5ce0c](https://github.com/SenaProjetos/senahub/commit/ab5ce0cf02f99fcc1389f623576cc9efe7452dfd))
* **planejamento:** matriz de recursos calculada e carga da equipe com sugestões (F5) ([cd9d19e](https://github.com/SenaProjetos/senahub/commit/cd9d19ee2fbf7b7a218afb491c9fcebaee77f92f))
* **planejamento:** menu da linha do cronograma — inserir acima, recuar, avançar e excluir (nível 2b) ([9575abb](https://github.com/SenaProjetos/senahub/commit/9575abba34f6b3db2d8ce84a6b150bd33e1c7ec4))
* **planejamento:** migration e classificadores corporativos da F0 ([35573bb](https://github.com/SenaProjetos/senahub/commit/35573bb9f945fc1b5a238fbc2819814bb596374d))
* **planejamento:** modelos de EAP por disciplina no "Gerar EAP das disciplinas" ([0006f9a](https://github.com/SenaProjetos/senahub/commit/0006f9a3e4084d3cf1d4012ebc5d2ff83e563fe7))
* **planejamento:** motor de agendamento (F1.2) e âncora de início do projeto ([29eddf5](https://github.com/SenaProjetos/senahub/commit/29eddf5ccf52d46d7a191909f2fa0a76bea74f48))
* **planejamento:** mover linhas da EAP, no projeto e no modelo, com as subtarefas junto ([156c8cb](https://github.com/SenaProjetos/senahub/commit/156c8cb3f7b5d9e300e6408ecf6c05746792c9df))
* **planejamento:** o Nº vira o código da EAP (1, 1.1, 1.1.1) e as predecessoras citam o código ([c1fa2d5](https://github.com/SenaProjetos/senahub/commit/c1fa2d59f7905f2d15c878edcf7f9747016140d4))
* **planejamento:** pagamento liberado ao PJ entra no custo real do Valor Agregado (decisão [#16](https://github.com/SenaProjetos/senahub/issues/16)) ([f71d131](https://github.com/SenaProjetos/senahub/commit/f71d131bc82394ff949cf37a0e9a4a41cea7c4e3)), closes [#1](https://github.com/SenaProjetos/senahub/issues/1)
* **planejamento:** peças puras do Gantt no molde do MS Project (escala, grade, predecessoras, setas) ([50463a9](https://github.com/SenaProjetos/senahub/commit/50463a95eac1dd1ac71a45922cafe17fd0b9bae8))
* **planejamento:** plano travado depois de aprovar, com "Revisar planejamento" ([012ece8](https://github.com/SenaProjetos/senahub/commit/012ece8c842e947c4471be0a11ed135571adb05e))
* **planejamento:** quem só consulta vê a estrutura do planejamento, sem datas ([fa9109a](https://github.com/SenaProjetos/senahub/commit/fa9109ad3cbcd97314260087035e35ffa3cea679)), closes [#3](https://github.com/SenaProjetos/senahub/issues/3)
* **planejamento:** regras de recursos na linha — carga, sobrecarga e sugestões (F5) ([71ea317](https://github.com/SenaProjetos/senahub/commit/71ea31747c9673cdf7627ccfb276fe6d8baecf38))
* **planejamento:** schema da F0 — TEAP, classificadores, vínculos e baseline versionada ([defd382](https://github.com/SenaProjetos/senahub/commit/defd3825eb49a98d8235d07432985c56d9bb6424))
* **planejamento:** schema da F5 — atribuição de pessoa ou perfil na linha ([54bfc6d](https://github.com/SenaProjetos/senahub/commit/54bfc6dddc82f965d978a18be450793e27aba1b3))
* **planejamento:** tabela das apurações do Valor Agregado (F8) ([05fa55c](https://github.com/SenaProjetos/senahub/commit/05fa55cb3ce4a590b4cc98bcb025007f07410725))
* **planejamento:** tela de recursos na linha da EAP (F5) ([ad46ae0](https://github.com/SenaProjetos/senahub/commit/ad46ae00b0a79239693daff1e04533ccb9ed27fa))
* **planejamento:** tela do cronograma no layout do MS Project (tabela + gráfico, Gantt de Controle) ([efe8167](https://github.com/SenaProjetos/senahub/commit/efe816702f2d2904caa5bcafbf17f6477aa9c845)), closes [#3](https://github.com/SenaProjetos/senahub/issues/3)
* **planejamento:** telas do cronograma — Planejar, Acompanhar, Painel Mestre, bloqueio (F3) ([b06d883](https://github.com/SenaProjetos/senahub/commit/b06d883228f8dba786084af5694d251d1d3b684e))
* **planejamento:** Valor Agregado — VP, VA, CR, IDP e IDC (F8) ([b98adb8](https://github.com/SenaProjetos/senahub/commit/b98adb815b8aaa96b9ca94da2b07a30c2a4dd3ec))
* **planejamento:** Valor Agregado usa o % da Data de Status, com histórico do avanço (decisão [#17](https://github.com/SenaProjetos/senahub/issues/17)) ([72b8de6](https://github.com/SenaProjetos/senahub/commit/72b8de69b8983e3607ddbe77fbef186ea738f12f))
* **planejamento:** verificador de qualidade e Saúde do Cronograma (F2.4/F2.5) ([727e1de](https://github.com/SenaProjetos/senahub/commit/727e1deb0b7b72c3914ce0b6ce4e43414c94902c))
* **planejamento:** versões da linha de base — lista, "Nova linha de base" e comparação no Gantt de Controle ([712d048](https://github.com/SenaProjetos/senahub/commit/712d048781b7c95c46946a32031f99e92fdac7a9))
* **ponto:** apontamento por tarefa e sugestão de % na EAP (F6) ([8eb626a](https://github.com/SenaProjetos/senahub/commit/8eb626a38d66760babebf2d18db88bbf2659ee92))
* **ponto:** Início no celular com o ponto em lista e troca em um toque (lote 1.2) ([854692c](https://github.com/SenaProjetos/senahub/commit/854692cd5c98f5a0c4083747b8ee68cb10784c5c))
* **ponto:** schema da F6 — tarefa opcional na sessão de trabalho e na batida ([dbe109c](https://github.com/SenaProjetos/senahub/commit/dbe109c1c4735ce85b1294aad987d00e8e5f6491))
* **ponto:** tarefa no ponto do celular, no Início e na tela Ponto (lote 9) ([ec9fb02](https://github.com/SenaProjetos/senahub/commit/ec9fb02052b0695fe3444832150e7243db77ce8a))
* **ponto:** tela Ponto no celular usa a lista de atividades do Início (lote 5.5) ([b115403](https://github.com/SenaProjetos/senahub/commit/b115403939862bc2d2581e1b02cb3ad9df868fc8))
* **preferencias:** duas abas no celular, Perfil e aparência e Notificações (lote 3.6) ([c07c4e6](https://github.com/SenaProjetos/senahub/commit/c07c4e6b361bd4c2c77c3688418cc9a13d412895))
* **projetos:** aba Extras sai; riscos e acessos na Visão Geral, composição no Financeiro ([1f822fd](https://github.com/SenaProjetos/senahub/commit/1f822fd250c5fdd3a344848500d9b90b8fe7040e))
* **projetos:** aba Resultados — horas previstas × apontadas por disciplina e tarefa ([995d55a](https://github.com/SenaProjetos/senahub/commit/995d55ab6244f2bed556bd540548f236df9f0080))
* **projetos:** botão "Aprovar fase" no card da disciplina ([05cfa31](https://github.com/SenaProjetos/senahub/commit/05cfa313f232ba5497c1f97da9adf4829323213c)), closes [#10](https://github.com/SenaProjetos/senahub/issues/10)
* **projetos:** cabeçalho do projeto mais compacto e ações recolhidas no celular (lote 5.1) ([56fd7b4](https://github.com/SenaProjetos/senahub/commit/56fd7b411c920b98335636890d00fb5d319602bb))
* **projetos:** etapas de disciplina e link público por fase (F4) ([0e79f8a](https://github.com/SenaProjetos/senahub/commit/0e79f8acd2d0d983f68c777c8df9dda8360d3190))
* **projetos:** fase de disciplina sem ninguém a pagar fica liberada com R$ 0 (decisão [#9](https://github.com/SenaProjetos/senahub/issues/9)) ([7348b77](https://github.com/SenaProjetos/senahub/commit/7348b775786e5f0233a7f35571e5061bf0061151))
* **projetos:** fila "Fases a aprovar" na página Aprovações (L3) ([e0be96e](https://github.com/SenaProjetos/senahub/commit/e0be96e7b2f41ca90cc3b79d9523e833b184f743))
* **projetos:** schema da F4 — etapa de disciplina e link público por fase ([ace72b0](https://github.com/SenaProjetos/senahub/commit/ace72b042f1763b146ebcef90157f8b2bd3d49de))
* **projetos:** Visão Geral em grade a partir de tela de 1280 px (lote 4.4) ([a4ae9c5](https://github.com/SenaProjetos/senahub/commit/a4ae9c535cd5094e1816bbff398548bd55193359))
* **pwa:** convite para instalar o app, atalhos no ícone e QR para abrir no celular (lote 3.5) ([7d5051a](https://github.com/SenaProjetos/senahub/commit/7d5051aedc02f692808250022e8eb27ff9e250b2))
* **recursos:** custo/hora escondido de quem não vê o financeiro (L7) ([00b942c](https://github.com/SenaProjetos/senahub/commit/00b942c6c61e807264af37248a828e92a820a039)), closes [#15](https://github.com/SenaProjetos/senahub/issues/15) [#2](https://github.com/SenaProjetos/senahub/issues/2)
* **recursos:** heatmap com período à escolha (1, 4 ou 12 semanas, ou meses) ([610fbbd](https://github.com/SenaProjetos/senahub/commit/610fbbd12263990b88cdbe1f7855f08e8c45fcc4)), closes [#4](https://github.com/SenaProjetos/senahub/issues/4)
* **recursos:** heatmap soma as horas dos cronogramas aprovados (L9) ([b2bb70f](https://github.com/SenaProjetos/senahub/commit/b2bb70f5d88cf985b7593bb1faf259a418db8db6))
* **recursos:** matriz com carga calculada e aba de carga planejada com sugestões (F5) ([245fb4c](https://github.com/SenaProjetos/senahub/commit/245fb4cc51ce7d890f4c96059bc725287efa1609))
* **rh:** abono aprovado passa a valer no ponto, aviso antecipado de ausência e anexo visível ([e7b8e15](https://github.com/SenaProjetos/senahub/commit/e7b8e155c9ef5f02951acb50b0b771348f5bc36c))
* **rh:** cargos e departamentos abrem a estrutura com as pessoas ([8264f0f](https://github.com/SenaProjetos/senahub/commit/8264f0fa7c9e102cbde1baa1648164b9a5871864))
* **rh:** escala padrão por contratação e fim da EscalaRole (Onda E, passo 4) ([8c8ee68](https://github.com/SenaProjetos/senahub/commit/8c8ee6896ecca084d84cc7fd040144c72583ec47))
* **rh:** permite alterar a contratação de quem já está cadastrado ([6adce69](https://github.com/SenaProjetos/senahub/commit/6adce691ecacadea9ce9d32d886b82158278b426))
* **shell:** barra do topo enxuta e barra de baixo com Ponto e Mais no celular (lotes 3.1, 3.2) ([8e9e305](https://github.com/SenaProjetos/senahub/commit/8e9e305bd521880fe8986a761dd22a55bc2b74fe))
* **shell:** cabeçalho de página na linha da barra do topo (lote 1.1) ([aac0802](https://github.com/SenaProjetos/senahub/commit/aac08027600ddcbf4fa99dcd8bab0b7baedcc93d))
* **shell:** cabeçalho único em ~40 telas de RH, Financeiro, Engenharia, Gestão e Sistema (lote 7) ([a994520](https://github.com/SenaProjetos/senahub/commit/a994520a1c6ad1551523902f33fc245490ef7adf))
* **shell:** cabeçalho único em Ponto, Espelho e Ajuda (lote 7) ([8f59da5](https://github.com/SenaProjetos/senahub/commit/8f59da5da1a99d9652dd22e3848d09e9353cc2b4))
* **shell:** cabeçalho único nas sub-páginas de Configurações, Estúdio de Documentos e Auditoria (lote 7) ([561a2a3](https://github.com/SenaProjetos/senahub/commit/561a2a3938150f44dffec9fcb5ec2717c55b0b20))
* **shell:** menu lateral com trilho nomeado, seções em lista flutuante e atalhos fixados (lote 5.2) ([e83a8b0](https://github.com/SenaProjetos/senahub/commit/e83a8b09159f6c811ec084894a289ad112fcb534))
* **tarefas:** card vindo do cronograma não edita o que a EAP escreve (F5) ([228f42f](https://github.com/SenaProjetos/senahub/commit/228f42f34a512e726e10c83cf99094805d2c339f))
* **tarefas:** quadro na altura da tela e uma etapa por vez no celular (lote 5.4) ([cb65a0e](https://github.com/SenaProjetos/senahub/commit/cb65a0ec545901f91184aa6be42c8a7341a5eb7b))
* **tarefas:** tela trava os campos que o cronograma escreve no card (F5) ([173b94c](https://github.com/SenaProjetos/senahub/commit/173b94c2821c500ccf10435e600a8e3ab1f2f472))
* **ui:** alvos de toque maiores em telas de toque (lote 3.3) ([8eae1f7](https://github.com/SenaProjetos/senahub/commit/8eae1f72b8dd9089212de4c5e81570d28552f2b1))
* **ui:** cartões no celular em Clientes e Pessoas; nome do arquivo visível em Aprovações (lote 4.3) ([5ade75e](https://github.com/SenaProjetos/senahub/commit/5ade75e61c8c8a9ad0643fca21f71cedcbeb39fb))
* **ui:** filtros em gaveta no celular em Projetos, Clientes, Produção e Auditoria (lote 4.2) ([89d3832](https://github.com/SenaProjetos/senahub/commit/89d3832ceb49aa2aa1afd10bdbbf827cb6b20747))
* **ui:** números em grade 2 x 2 no celular em Financeiro, Licitações e Qualidade (lote 3.7) ([38541f9](https://github.com/SenaProjetos/senahub/commit/38541f97787b14ec023053223bc29959b4270550))
* **uso:** análise de uso separa celular e computador (lote 4.5) ([38d7585](https://github.com/SenaProjetos/senahub/commit/38d7585343cfdbcf16c627ac909a4e30a36b8585))
* **visualizador:** barra de ícones com dicas, lista de pranchas do projeto e menu de contexto ([4bb89c3](https://github.com/SenaProjetos/senahub/commit/4bb89c3d97c8dbf8ed0c9d65893decdf7fb8804c))
* **visualizador:** pranchas e zoom no centro da barra; painéis recolhidos com título em pé ([565ad7b](https://github.com/SenaProjetos/senahub/commit/565ad7bda0cdc511a8720fab95edfd9ddb473a3d))


### 🐛 Correções

* **acessos,rh:** ações do cabeçalho quebram linha no celular ([cd692c5](https://github.com/SenaProjetos/senahub/commit/cd692c5ec5de57e77dd6efcb36ceb95a0100d256))
* **apontamentos:** valor da medida ao lado da cota no PDF carimbado ([da738b9](https://github.com/SenaProjetos/senahub/commit/da738b9718f1c3cf4f4b456e99488a5de79813ec))
* **arquivos,planejamento:** tag do status na hora, pasta Base aberta, resumo e linha de base do Gantt ([66d2994](https://github.com/SenaProjetos/senahub/commit/66d2994c517e45a6189ec2e61486894880de14fc))
* **arquivos:** barra de ferramentas única, como no modelo aprovado ([9dba16d](https://github.com/SenaProjetos/senahub/commit/9dba16dc2bc1660975f02525862224d7035c3ed5))
* **arquivos:** na pasta de formato a linha mostra o nome do arquivo daquele formato ([a6d31ff](https://github.com/SenaProjetos/senahub/commit/a6d31ffa081e045c915b789db0c56758c59b47cb))
* **avisos:** tira o cabeçalho único da aba Novo aviso ([794a317](https://github.com/SenaProjetos/senahub/commit/794a317780f89f72ffb7ccd0639a3393aa72a835))
* **chat:** esconde botão flutuante no celular (lote 2.3) ([b4250d3](https://github.com/SenaProjetos/senahub/commit/b4250d3d150322230a3e13e46fd226a529f88aef))
* **chat:** mensagem perdida com o socket caído e chat minimizado com lista velha ([001ed42](https://github.com/SenaProjetos/senahub/commit/001ed42397e5a2057261302e292bf8229400daca))
* **comercial,uploads:** consultas do tx em sequência dentro de transação ([62f6ef7](https://github.com/SenaProjetos/senahub/commit/62f6ef7ff24a2daccd6789b2355365f51cc0a3d6))
* **custos,suporte:** ações do cabeçalho quebram linha no celular (sobra do 2.1) + plano do lote 7 ([daeec01](https://github.com/SenaProjetos/senahub/commit/daeec0168144a4b3bd6b1911bfb1ea908e6a0ffa))
* **deploy:** git pull deixa de travar em prompt de pasta travada ([ba5fe07](https://github.com/SenaProjetos/senahub/commit/ba5fe07dab98ee0af1324e0c977bba6011c1abe3))
* **dev:** push da branch de IDE deixa de abortar no primeiro envio ([286c22b](https://github.com/SenaProjetos/senahub/commit/286c22ba9323e97e85177e0a84e95431cb989d2f))
* **financeiro:** faturar entrega cobra o valor informado, não o pool do projetista (B1) ([ef8f3f3](https://github.com/SenaProjetos/senahub/commit/ef8f3f3b021e0351f4f9c38a26a6c7076ec89c55))
* **financeiro:** gerar parcelas do projeto recusa com contrato por entrega (L6) ([4da3df1](https://github.com/SenaProjetos/senahub/commit/4da3df1426a31ee74f9a3d5e61dfedb68d91b38b))
* **financeiro:** previsão atrasada, marco apagado e contrato sem projeto (F7.2/F7.3) ([9a409dd](https://github.com/SenaProjetos/senahub/commit/9a409dda2bf6053e54543c6b27e45710a52f4df0))
* **financeiro:** série de receita do painel declara os status, e o casamento de previsão vai para a auditoria ([32e8218](https://github.com/SenaProjetos/senahub/commit/32e821885e71db64759f2e4a80bafec0eacd6c2c)), closes [#13](https://github.com/SenaProjetos/senahub/issues/13) [#12](https://github.com/SenaProjetos/senahub/issues/12)
* **menu:** menu lateral com duas barras de rolagem ([07099c3](https://github.com/SenaProjetos/senahub/commit/07099c3a02f91481940e5ef6f9dac1c6c637285b))
* **menu:** menu lateral em 9 seções, como no modelo aprovado ([8febce9](https://github.com/SenaProjetos/senahub/commit/8febce997059030e94bf446691120e8faeb420b1))
* **menu:** rodapé do menu aberto numa linha, como no modelo aprovado ([806e4a3](https://github.com/SenaProjetos/senahub/commit/806e4a306e1e53a140cb5d605b2eea34add7f131))
* **menu:** seções do menu aberto como no modelo aprovado ([d4d1319](https://github.com/SenaProjetos/senahub/commit/d4d13196df168d9a73a3b536cf3be7a62887df56))
* **nomenclatura:** siglas por versão não se perdem no lápis e catálogo ganha validade por versão ([149c106](https://github.com/SenaProjetos/senahub/commit/149c106cdd7fba7cfcbb453cac3759d87899163b))
* **pagamento:** "já tem pagamento" vira "já liberou tudo" no card e no SLA ([57ff8be](https://github.com/SenaProjetos/senahub/commit/57ff8be9efa28f5a6d222e369d50769ba96fe418))
* **pagamento:** etapas de disciplina já paga inteira não oferecem "Aprovar" ([82c8b7f](https://github.com/SenaProjetos/senahub/commit/82c8b7f23d0784276272b0e71d3c88fb998c3217))
* **pdf:** zoom alto sem travar e lista de zooms prontos na caixa da % ([6a34019](https://github.com/SenaProjetos/senahub/commit/6a340194fdc9665bba2d91ec4fd87ae0e42e16ea))
* **permissoes:** quem edita a EAP também informa o andamento (L4) ([1634f05](https://github.com/SenaProjetos/senahub/commit/1634f05d4fae9c5e84382880848bf79c46ef9895))
* **planejamento:** % informado pela coordenação (D19) substitui o derivado da disciplina (P-33) ([7744a3a](https://github.com/SenaProjetos/senahub/commit/7744a3ad6ab3193e4b5810582c92121527604fa1))
* **planejamento:** aplicar modelo cadastra as fases da disciplina com o percentual (D38) ([c6aa5cb](https://github.com/SenaProjetos/senahub/commit/c6aa5cb52b87953dc086d8109acf667a6b451228)), closes [#8](https://github.com/SenaProjetos/senahub/issues/8)
* **planejamento:** arremates do lote de decisões — cancelado no VA, sugestão por tipo e casamento à prova ([6917931](https://github.com/SenaProjetos/senahub/commit/69179313edfdbf0607098ab175b5018343dd1489)), closes [#16](https://github.com/SenaProjetos/senahub/issues/16) [#12](https://github.com/SenaProjetos/senahub/issues/12) [#16](https://github.com/SenaProjetos/senahub/issues/16) [#12](https://github.com/SenaProjetos/senahub/issues/12)
* **planejamento:** botão de gerar card fica desabilitado em rascunho, com o motivo ([c2b16aa](https://github.com/SenaProjetos/senahub/commit/c2b16aa8c043298aa2a70c7fa2257ee0ec142ac9))
* **planejamento:** card com prazo do motor e cinco divergências silenciosas da F5 ([2f87fdc](https://github.com/SenaProjetos/senahub/commit/2f87fdcaf114250590d32f9fc51b95cd0e380958))
* **planejamento:** disciplina do agrupamento no editor do modelo desce para os filhos ([d0dc7da](https://github.com/SenaProjetos/senahub/commit/d0dc7daee0e83339122aa7ae34c413fd2b9bdc74))
* **planejamento:** editor da linha pela duração em dias úteis e toda mudança reagenda (B2) ([7e30d56](https://github.com/SenaProjetos/senahub/commit/7e30d56a70c63367219056b0ac46d9e8cb518988))
* **planejamento:** quem lia "sem pessoa" como perfil não confunde mais o recurso "Externo" ([3380487](https://github.com/SenaProjetos/senahub/commit/3380487dfd8e40a9b6fd064a6b36440f0b383870))
* **planejamento:** sócio lê as datas do planejamento como supervisor ([9e587cb](https://github.com/SenaProjetos/senahub/commit/9e587cbf2b2be43878ccd4ec35ce389bd6066c92))
* **planejamento:** Valor Agregado e previsão não derrubam o que já foi gravado ([a3a0697](https://github.com/SenaProjetos/senahub/commit/a3a069778e449c5874830920eefdef0482e6c66d))
* **ponto:** libera geolocalização nas batidas (S6) ([19ccb4c](https://github.com/SenaProjetos/senahub/commit/19ccb4c37b11e0bf0c926db6ab2496ac0060c07e))
* **projetos:** abas não expandem viewport no celular (lote 2.2) ([cdb7e22](https://github.com/SenaProjetos/senahub/commit/cdb7e2237a48f6827b97b221c524b9abad1bef21))
* **projetos:** botões em coluna no celular, fila no desktop (lote 2.1) ([0648919](https://github.com/SenaProjetos/senahub/commit/0648919a1f4643e70c281e6a48042c0c5ae9c5a9))
* **projetos:** cabeçalho do projeto numa linha de 44 px, como no modelo aprovado ([da9b529](https://github.com/SenaProjetos/senahub/commit/da9b529b7cc0406a25a8eaaa2f1849b239a979f5))
* **projetos:** disciplina nova passa a ficar ligada ao catálogo ([bca1b31](https://github.com/SenaProjetos/senahub/commit/bca1b313aac7432c95444dfdbedc05530013f011))
* **projetos:** duplicar leva as etapas por fase e o vínculo com o catálogo da disciplina ([c2fe3c6](https://github.com/SenaProjetos/senahub/commit/c2fe3c6f23af091907464275e543924008cd695b))
* **projetos:** duplicar projeto copia a estrutura da EAP e dá ID novo a cada linha (B3) ([e51dac9](https://github.com/SenaProjetos/senahub/commit/e51dac9174c8c14cbb232eab82c1c05e9825a769))
* **projetos:** modo foco como no modelo aprovado ([f24554c](https://github.com/SenaProjetos/senahub/commit/f24554c130e6e172cc211200b57c0ed866ab3378))
* **projetos:** prazo e percentual da etapa gravam ao sair do campo ([c185491](https://github.com/SenaProjetos/senahub/commit/c1854919e9ec5d961eaf870ffb45d90be41b076a))
* **recursos,juridico:** avisos e link saem da descrição do cabeçalho ([efc6339](https://github.com/SenaProjetos/senahub/commit/efc6339d91d9523cd064a1168ba0649da577fb80))
* **recursos:** carga calculada na escala da jornada cheia para quem trabalha meio período ([71394b5](https://github.com/SenaProjetos/senahub/commit/71394b5bce05c99cbafb4354cd740c7bd153af98))
* **recursos:** o % da alocação é da capacidade da própria pessoa (meio período) ([4ec610f](https://github.com/SenaProjetos/senahub/commit/4ec610f38add078f9de3263b686a680ffb7afc58)), closes [#2](https://github.com/SenaProjetos/senahub/issues/2)
* **recursos:** sugestões sob demanda e seis acertos da tela da F5 ([e8564e3](https://github.com/SenaProjetos/senahub/commit/e8564e3f449f8b19f71edf035273fe5f41a48a8d))
* **rh,juridico:** tabela de pessoas rola em vez de cortar; ações de contrato quebram linha (lote 2.4) ([5ccf1aa](https://github.com/SenaProjetos/senahub/commit/5ccf1aa70645ff78a6e378a64799e016cf6e43eb))
* **rh:** estágio pode compensar horas entre os dias, teto só semanal ([f25fb47](https://github.com/SenaProjetos/senahub/commit/f25fb47e41ebfda0fcee282a00325cb8eb95c046))
* **rh:** folha CLT seleciona por contratação, não por papel ([5be07ea](https://github.com/SenaProjetos/senahub/commit/5be07eaf4cc070969d1a8ee1ab5cbe44fd946cb9))
* **shell:** barra do topo como no modelo aprovado (56 px, só ícones) ([de5c250](https://github.com/SenaProjetos/senahub/commit/de5c250cbdf3ba7778e3737941e4c3cb9beafe18))
* **shell:** cabeçalho que não cabe na barra do topo volta para linha própria ([7076054](https://github.com/SenaProjetos/senahub/commit/7076054e8f1623179c28fcbc3ef24dde5b6d0918))
* **ui:** aviso de Novidade vira balão sobre a lista, sem ocupar linha ([0595306](https://github.com/SenaProjetos/senahub/commit/0595306fe8c6fdd0d70dacb27010626835d50d33))
* **ui:** campos de 16 px em toda tela de toque e Lançamentos sem estourar a largura ([1217766](https://github.com/SenaProjetos/senahub/commit/1217766059cc11b7f7f10a2013ade966c966f288))
* **ui:** campos de texto com 16 px no celular para não dar zoom no iPhone (lote 2.5) ([2f02657](https://github.com/SenaProjetos/senahub/commit/2f02657d245d0a70165b374f06889fdf545da4f3))
* **ui:** Contas, Relatórios, Rentabilidade e Recursos cabem no celular ([abc6151](https://github.com/SenaProjetos/senahub/commit/abc61515ee1cfdc6982476e636aa3b6d7f40a2c8))
* **ui:** trilha e título do cabeçalho cortam em vez de vazar no celular ([ddd226d](https://github.com/SenaProjetos/senahub/commit/ddd226d0af0900a9f5bd23cdd5078d34ecfd992a))
* **visualizador:** copiar texto pelo menu sem clipboard seguro; textos que citavam o botão Apontar ([bca3cf0](https://github.com/SenaProjetos/senahub/commit/bca3cf02699f08e808ee60063d641aab80252806))
* **visualizador:** linha da medida armada some quando o esboço vira apontamento ([1252826](https://github.com/SenaProjetos/senahub/commit/1252826b612d6a2a525b3d7d5c49a815ac370ac6))
* **visualizador:** lista de pranchas ancora na vigente ao abrir revisão anterior; Esc em janela não desarma a medida ([d830f0e](https://github.com/SenaProjetos/senahub/commit/d830f0e5e2ffb07d1e767a337eb63a721a7525b1))
* três arestas da revisão das etapas 5-9 ([92e2f29](https://github.com/SenaProjetos/senahub/commit/92e2f29f18f87acb9ede452f415bcb41950b78b8))


### ⚡ Performance

* **arquivos:** áreas do projeto abrem sem esperar chunk nem probes de DWG ([a5f6899](https://github.com/SenaProjetos/senahub/commit/a5f6899f61c210cb78f269f22a31f1319e4d3005))

## [1.21.0](https://github.com/SenaProjetos/senahub/compare/v1.20.0...v1.21.0) (2026-09-23)


### ✨ Funcionalidades

* **apontamentos:** apontar em prancha girada e avisos sempre visíveis ([770e5ae](https://github.com/SenaProjetos/senahub/commit/770e5aedf998472384b1b120f681772a414b43b8))
* **nomenclatura:** motor lê pela versão do projeto e reconhece sub-disciplina (F2) ([d24ddca](https://github.com/SenaProjetos/senahub/commit/d24ddca9d4ca220aecb4e30830d70589a49de0ee))
* **nomenclatura:** nomes gerados seguem o modelo e as siglas da versão do projeto (F3) ([e9b77c2](https://github.com/SenaProjetos/senahub/commit/e9b77c2785a99e160bb22fb0af444b85c600d01f))
* **nomenclatura:** telas de versão, siglas e sub-disciplina; sub no envio e na lista (F4+F5) ([055fc42](https://github.com/SenaProjetos/senahub/commit/055fc424d30e6a62f2e8f9bc9d30a8e2ce11ceb9))
* **nomenclatura:** versões do padrão, siglas por versão e sub-disciplinas no schema (F1) ([40e2e2f](https://github.com/SenaProjetos/senahub/commit/40e2e2fe74d3a5686755662891dd1683be167879))
* **perfis:** lista os usuários de cada perfil de acesso ([b2f9bf5](https://github.com/SenaProjetos/senahub/commit/b2f9bf548ef7ce9c3a83f0b1698725a4b571d92b))
* **rh:** desligamento de colaborador com corte de login agendado ([0f51f35](https://github.com/SenaProjetos/senahub/commit/0f51f35470f76bc38b398a79854c1ab7e612157e))


### 🐛 Correções

* **prisma:** DROP INDEX com IF EXISTS na limpeza de índices órfãos ([3f7a07b](https://github.com/SenaProjetos/senahub/commit/3f7a07b00d2669630af66169d25da028317b4d1c))
* **schema:** remove índices órfãos de Pendencia/PendenciaAnexo ([bb10680](https://github.com/SenaProjetos/senahub/commit/bb10680fd1cb2c012e5fedf699253337e23c8b9b))

## [1.20.0](https://github.com/SenaProjetos/senahub/compare/v1.19.0...v1.20.0) (2026-09-21)


### ✨ Funcionalidades

* **agenda:** ações comerciais aparecem por padrão na agenda ([7c449bb](https://github.com/SenaProjetos/senahub/commit/7c449bbef5e91da06a275f6ad052f5021bf5c26a))
* **agenda:** menu de contexto no dia e no compromisso, com editar, duplicar e excluir (onda 2, F5) ([8f7c728](https://github.com/SenaProjetos/senahub/commit/8f7c728da1bfec0f44ecd69e93726513e083d207))
* **arquivos:** menu de contexto e seleção em lote no diretório e nas aprovações (onda 2, F2) ([a3eafff](https://github.com/SenaProjetos/senahub/commit/a3eafff234960b54cdd3af12dd4a120bd3de2b03))
* **arquivos:** menu de contexto na tabela de documentos ([983304b](https://github.com/SenaProjetos/senahub/commit/983304b16787a5d9fa14c3651a2f22966dfc2780))
* **auth:** cookie de sessão por worktree (AUTH_COOKIE_PREFIX) ([eea6d93](https://github.com/SenaProjetos/senahub/commit/eea6d93b238796b8f170d8f718f688114f3adad8))
* **cadastros:** menu de contexto e seleção em lote em clientes, usuários, parceiros e campanhas (onda 2, F3) ([b86e4db](https://github.com/SenaProjetos/senahub/commit/b86e4db68ceb8d3c1ecbd2f8a5e3f918d393cc45))
* **catalogos:** menu de contexto e seleção em lote nas disciplinas e no orçamento (onda 2, F3) ([86d24c0](https://github.com/SenaProjetos/senahub/commit/86d24c0e6e6f918eb4c15639768415fd0b199a59))
* **comercial:** "Nova proposta" abre a composta por padrão, legado e externa seguem (G6) ([d5632d1](https://github.com/SenaProjetos/senahub/commit/d5632d195b6f99483c50f7c4e14e39033b9a54e8))
* **comercial:** barra de navegação fixa em todas as telas ([f36d5a7](https://github.com/SenaProjetos/senahub/commit/f36d5a702e0b3ae3a96320b70df2ffc0f45ff817))
* **comercial:** biblioteca de cláusulas e modelos de proposta (G3) ([d65da59](https://github.com/SenaProjetos/senahub/commit/d65da5963a3df5b2593bbc0c2fb72b7781daaf9e))
* **comercial:** card do funil mostra parceiro, campanha, desconto e responsável ([aab8bfd](https://github.com/SenaProjetos/senahub/commit/aab8bfda198d171e7c039b88cc7e2c5681ff4b48))
* **comercial:** documento da proposta composta no Estúdio, com link público e PDF (G5) ([9ec4f48](https://github.com/SenaProjetos/senahub/commit/9ec4f4896adba51f123aae73f6efc6fee788e412))
* **comercial:** editar as disciplinas de interesse da negociação na ficha ([2ae7cdb](https://github.com/SenaProjetos/senahub/commit/2ae7cdb5a17927b95a55f24e2e6fdff463a186da))
* **comercial:** ficha do card em modal, com edição da negociação ([9f46d23](https://github.com/SenaProjetos/senahub/commit/9f46d23aac0efde0291465c43ac69a5454cd87f2))
* **comercial:** follow-ups em calendário (semana por padrão) com opção de lista ([2ff18cc](https://github.com/SenaProjetos/senahub/commit/2ff18cccd9b3cf80aa61e74eb0e4596b04e7130b))
* **comercial:** follow-ups em três linhas e reagendamento arrastando no calendário ([3bf9778](https://github.com/SenaProjetos/senahub/commit/3bf97784e2aaddfb32e88f8c379432a3be375072))
* **comercial:** limpeza dos PDFs de proposta externa que nunca viraram versão ([79dc41b](https://github.com/SenaProjetos/senahub/commit/79dc41bbb7db6413fbac92c62a4358f4cfab2467))
* **comercial:** menu de contexto nos quadros de prospecção e negociações e arrasto por toque (onda 2, F4) ([6a8b848](https://github.com/SenaProjetos/senahub/commit/6a8b848d17ed2e96187850c1b5bb7beb7e776f94))
* **comercial:** migração da proposta composta + concessão de comercial:modelos (G2) ([27855fc](https://github.com/SenaProjetos/senahub/commit/27855fc3cef9de8398b1580f20645882f5f4cffa))
* **comercial:** montar proposta a partir do modelo, com plano em percentual (G4) ([9747f8f](https://github.com/SenaProjetos/senahub/commit/9747f8f6ee4e6ff1046b2279be51f358acd71a94))
* **comercial:** nova entrada com alternador PJ/PF, máscara e validação de contato ([6ef3498](https://github.com/SenaProjetos/senahub/commit/6ef3498f64d38208ecd0b4362a857c89d5cdf0f5))
* **comercial:** novo desenho do diálogo de nova entrada ([ad5b02a](https://github.com/SenaProjetos/senahub/commit/ad5b02a83181b59a087f473cb24aa8edc7b1aebf))
* **comercial:** parceiros com linha expansível mostrando os leads indicados ([59ee84a](https://github.com/SenaProjetos/senahub/commit/59ee84aa7920e8b0b12acec533ae3aff5139776e))
* **comercial:** proposta montada fora do sistema, com PDF por versão ([2de83e5](https://github.com/SenaProjetos/senahub/commit/2de83e554ab1dbb526dc47a9120f9449f07d0948))
* **comercial:** prospecção e negociação num funil único ([6d2639b](https://github.com/SenaProjetos/senahub/commit/6d2639bc64a313be20f1ba0db650be41699da9a9))
* **comercial:** recolher/expandir todas as colunas do funil e cada fluxo ([9fc9359](https://github.com/SenaProjetos/senahub/commit/9fc9359be0d1611950958a1007f970bae4633586))
* **comercial:** regras puras da proposta composta — extenso, parcelas, cláusula por UF (G1) ([6fb1215](https://github.com/SenaProjetos/senahub/commit/6fb12152c678883828aa57f25ee0e2301248cd72))
* **comercial:** schema da proposta composta — modelo, cláusulas, seções e parcelas (G2) ([06d7cdf](https://github.com/SenaProjetos/senahub/commit/06d7cdfb7ce36911265a44c966f85e48f3179799))
* **comercial:** tela de follow-ups e follow-up na agenda do responsável ([dede053](https://github.com/SenaProjetos/senahub/commit/dede05341cf314ad10262bc098ed75509ab6d19d))
* **dev:** central do desenvolvedor ciente dos worktrees por IDE ([73bd0c7](https://github.com/SenaProjetos/senahub/commit/73bd0c7bf7874320debabc96e009c3c026eb7956))
* **dev:** escolha de worktree na Central e guarda de build presa à pasta ([8412e22](https://github.com/SenaProjetos/senahub/commit/8412e2206822a983eb24a849ce2b2d739953e5ad))
* **documentos:** faixa que cresce com o conteúdo no Estúdio (G0) ([0ae2075](https://github.com/SenaProjetos/senahub/commit/0ae2075660b36fc9f064f26c53325770ef269ebf))
* **documentos:** zoom estilo CAD no visualizador do Estúdio ([41cbca2](https://github.com/SenaProjetos/senahub/commit/41cbca2591dc1a058cd5fe244fd5fe74295fc53f))
* **financeiro:** menu de contexto e lote no livro-caixa e nas contas (onda 2, F3) ([53b1778](https://github.com/SenaProjetos/senahub/commit/53b17788779190c2061aad7b9d688f683c4a8e91))
* **gestao:** menu de contexto e seleção em lote em certidões e acessos (onda 2, F3) ([1fcc683](https://github.com/SenaProjetos/senahub/commit/1fcc683bd7c8942a02460013f69fe71fe3a00f67))
* **selecao:** "Selecionados (N)" em clientes, lançamentos e contas (onda 2) ([ece88b3](https://github.com/SenaProjetos/senahub/commit/ece88b33a14ee717be05de2c7de89468ac264cb3))
* **tarefas:** menu de contexto no quadro e na lista de tarefas ([982d479](https://github.com/SenaProjetos/senahub/commit/982d4793cbd3db1dc9b07a865e1383ee80285f0e))
* **ui:** guarda do menu de contexto, coachmarks e documentação ([71b409a](https://github.com/SenaProjetos/senahub/commit/71b409a750add11343f3c844c182adc0fdb9ca08))
* **ui:** motor de seleção e ação em lote (onda 2, F1) ([2295370](https://github.com/SenaProjetos/senahub/commit/22953707499376a89a7363b797eb2f7a8261e176))


### 🐛 Correções

* **auth:** laço de redirects entre /login e / com cookie de sessão inválido ([33fddc9](https://github.com/SenaProjetos/senahub/commit/33fddc90b7a65fdec2044e147411f1a5319498e4))
* **comercial:** a composta agora pode ser enviada, aceita e recusada — e a guarda de envio vale (G6) ([642c887](https://github.com/SenaProjetos/senahub/commit/642c887645b2a7923fa0251ac09ee5dbe41f3ed9))
* **comercial:** botão Meus voltava para a home e funil da Inteligência estava invertido ([27e04fb](https://github.com/SenaProjetos/senahub/commit/27e04fbd764827117002e5afd5e008d2df799210))
* **comercial:** campo em branco citado pelo LAYOUT também impede publicar (G5) ([a4d182a](https://github.com/SenaProjetos/senahub/commit/a4d182a297272c1eaa3960cfbc7bfea852e4e4d2))
* **comercial:** editar e criar lead pelo diálogo falhava sempre ([3c9f84b](https://github.com/SenaProjetos/senahub/commit/3c9f84b32af889f1029bbc1a11448d47aa142bca))
* **comercial:** lista de leads do parceiro não fica presa em "Carregando…" se a busca falhar ([4a65890](https://github.com/SenaProjetos/senahub/commit/4a6589040412f5c7b1df7379cff52d72491e0758))
* **comercial:** página pública da composta ganha Baixar PDF, envio de documentos e o pixel de abertura ([2b2c62d](https://github.com/SenaProjetos/senahub/commit/2b2c62d3b4f8a1f94e6f4c40c18d8df1cbc58dd5))
* **dev:** simulação da promoção conta commits como a execução real ([99d7fd1](https://github.com/SenaProjetos/senahub/commit/99d7fd16073abbe2f61f42329d4e03a1628db9b7))
* **documentos:** modelo recusado pelo schema não abre mais em branco (G0.1) ([42e9cb6](https://github.com/SenaProjetos/senahub/commit/42e9cb6d92f629248cd0be731fc97983a8bc34c8))
* **mobile:** barra inferior mais larga que a tela na página do projeto ([1e05ba2](https://github.com/SenaProjetos/senahub/commit/1e05ba2b4ff026639b97e7d43a4c8926ce84b1f9))
* **tarefas,arquivos:** achados do teste em tela do menu de contexto ([3c123b1](https://github.com/SenaProjetos/senahub/commit/3c123b12c855cc7ce3f3a665878c1b4b375ba571))


### ♻️ Refatorações

* **comercial:** leituras passam de `externa` para `formato` (G2, passo 2 de 3) ([812f3d3](https://github.com/SenaProjetos/senahub/commit/812f3d3b2180a22b57b25e08591f04e19041995f))

## [1.19.0](https://github.com/SenaProjetos/senahub/compare/v1.18.0...v1.19.0) (2026-09-18)


### ✨ Funcionalidades

* **arquivos:** aba de documentos do projeto responsiva no celular ([f3d3707](https://github.com/SenaProjetos/senahub/commit/f3d37078d7c5d381c624a140ddfd00c6913edec2))
* **arquivos:** diretório geral em pastas (ano → projeto → disciplina) ([1cdc96f](https://github.com/SenaProjetos/senahub/commit/1cdc96fe4df001139151e1fe881919d269a8cfba))
* **arquivos:** download de pastas e seleção no diretório geral, sem ações de validação ([daf3120](https://github.com/SenaProjetos/senahub/commit/daf31209c1ead8ecc98afd0fd33fee4231719d64))
* **arquivos:** gerar Lista Mestre dos documentos validados ([7a32850](https://github.com/SenaProjetos/senahub/commit/7a328503f054153e7adca0a1375d8bfb726d1818))
* **arquivos:** leitura da árvore do diretório geral ([352d32b](https://github.com/SenaProjetos/senahub/commit/352d32ba3138ae28d1ce15794f7607ac7510a974))
* **arquivos:** link público em pastas, com .zip por pasta ([718a499](https://github.com/SenaProjetos/senahub/commit/718a499f35bc9c954bc08d77e7d844733323587f))
* **arquivos:** Lista Mestre gerada já nasce validada ([ea550d5](https://github.com/SenaProjetos/senahub/commit/ea550d5ce7a951aaffce7abf2351c3f38b0b19e3))
* **arquivos:** padrão de nomenclatura e siglas do projeto na aba Arquivos ([3b544ee](https://github.com/SenaProjetos/senahub/commit/3b544eeafbab741d3fa7ab6248bc5a4e119f56a4))
* **arquivos:** painel esquerdo vira árvore de pastas (disciplina → fase → formato) ([c430690](https://github.com/SenaProjetos/senahub/commit/c430690b03ec976f1c70f13f272e9e3e1beac758))
* **arquivos:** regra pura da árvore do diretório geral ([b977cc3](https://github.com/SenaProjetos/senahub/commit/b977cc3c10ea7e8fbb2877995c3a8719c1df10f0))
* **arquivos:** separar por fase vira opção do link público ([11711b3](https://github.com/SenaProjetos/senahub/commit/11711b3e89a5483b064501701df5d5db3408d86f))
* **chat:** lista de canais em 2 linhas e ícone por disciplina ([915a8c7](https://github.com/SenaProjetos/senahub/commit/915a8c71b879f1a03630109c21b608ab02f6fd7a))
* **projetos:** barra faixa de numeração cruzada e permite renomear categoria ([b601c78](https://github.com/SenaProjetos/senahub/commit/b601c780640a69d9fca8ef80fbce07e9bd358ad7))
* **projetos:** card Equipe c/ avatares maiores e lista de membros legível ([b15afcb](https://github.com/SenaProjetos/senahub/commit/b15afcb3736db481ff9cd487580e0793a71d35b5))
* **projetos:** card Equipe exibe ícone de disciplina, sem expansão redundante ([098d6ad](https://github.com/SenaProjetos/senahub/commit/098d6ad1b36a5ef0c55c9868886270222d4d49cf))
* **projetos:** editor visual do padrão de nomenclatura, movido pra lugar visível (F5) ([7915a8e](https://github.com/SenaProjetos/senahub/commit/7915a8e2c1abc39064e446145e8bb765d6ccbc87))
* **projetos:** equipe do card linka disciplina, botão compacto e badge p/ membro sem disciplina ([cfa982a](https://github.com/SenaProjetos/senahub/commit/cfa982ae225327a9fd86d20c8bd401da946000da))
* **projetos:** faixa de numeração explícita por disciplina (global + por projeto) ([e9018d3](https://github.com/SenaProjetos/senahub/commit/e9018d3bc8980544c87adde1471472c87061a3e2))
* **scripts:** diagnóstico somente-leitura de nomenclatura e visibilidade na V2 ([80a3713](https://github.com/SenaProjetos/senahub/commit/80a3713b31f418968155e06dd53ca8e7bd488935))
* **uploads:** catálogo de extensões cobre mais softwares e reclassifica backup ([caa84c1](https://github.com/SenaProjetos/senahub/commit/caa84c1f6d4a7ecc895c4947fde12b8780cf323c))
* **uploads:** correção em lote cobre projeto errado, não só fora do padrão ([45a8463](https://github.com/SenaProjetos/senahub/commit/45a84633d0c9be3e78f8115211c433620c015744))
* **uploads:** etapas visíveis no envio e conferência por documento ([3bf094f](https://github.com/SenaProjetos/senahub/commit/3bf094ff5f7a5286bca5f984ffed645572761404))
* **uploads:** lista V2, tamanho de papel e selo Backup (F4) ([d6208ac](https://github.com/SenaProjetos/senahub/commit/d6208ac23ce3855c5fd244365a627c1edd96e52b))
* **uploads:** motor de nomenclatura no envio de arquivos (F3) ([d9da8d6](https://github.com/SenaProjetos/senahub/commit/d9da8d6d3ab196e18c90d85e597d6cfe04da9f45))
* **uploads:** motor de reconhecimento de nomenclatura (F1) ([9d31335](https://github.com/SenaProjetos/senahub/commit/9d31335207d4e39676a461346956a1b03bde44b2))
* **uploads:** motor decide pranchas/backup/outros pela extensão + nome ([a844b06](https://github.com/SenaProjetos/senahub/commit/a844b0679763b861d78979a4e138af88f8127bf4))
* **uploads:** motor reconhece disciplina pela faixa de numeração (fim explícito) ([4442d2a](https://github.com/SenaProjetos/senahub/commit/4442d2a341e5fe90ddb845bb617473b46ce16c54))
* **uploads:** schema e catálogos do motor de nomenclatura (F2) ([415cf20](https://github.com/SenaProjetos/senahub/commit/415cf202573461bdacd2df6be2d7398255b60718))
* **uploads:** sugere o título da prancha lendo o carimbo do PDF ([a9c34ef](https://github.com/SenaProjetos/senahub/commit/a9c34efb463e28a72ad5dc79a97b1d765aaf211e))
* **uploads:** tela de envio V2 detecta disciplina e destino sozinha (sem seletor prévio) ([1b4780e](https://github.com/SenaProjetos/senahub/commit/1b4780e26e3269325ac16d515a00fa3aa1b19182))


### 🐛 Correções

* **arquivos:** "Separar por fase" também na edição do link público ([d92e487](https://github.com/SenaProjetos/senahub/commit/d92e487a9868cba0d72cc6e510e2b69b4bc4153a))
* **arquivos:** barra de ações rola de lado no celular e gaveta não fecha sozinha ([f85bf27](https://github.com/SenaProjetos/senahub/commit/f85bf27834c0700e8b3b427284a4cab7e7069b1f))
* **arquivos:** cor de ícone de formato que realmente se distingue ([faf9b9c](https://github.com/SenaProjetos/senahub/commit/faf9b9ccc41668487c285cfd7922aba2edda5573)), closes [#1c2d58](https://github.com/SenaProjetos/senahub/issues/1c2d58)
* **arquivos:** padrão escrito como modelo não marca todo arquivo fora do padrão ([45d4a02](https://github.com/SenaProjetos/senahub/commit/45d4a0283f1fc84631f83c0746ce753cf927c704))
* **chat:** nome do canal acompanha o projeto renomeado ([21c5c98](https://github.com/SenaProjetos/senahub/commit/21c5c9809e4fd7aadebcfef1dbc2329536fe2d63))
* **coordenacao:** IFC recebido do cliente entra na fila de conversão ([37a9e2f](https://github.com/SenaProjetos/senahub/commit/37a9e2f990017975eb5c2064108a9dc1b31b14d3))
* **projetos:** botão Revisões reflete ajuste pendente nos arquivos ([705d145](https://github.com/SenaProjetos/senahub/commit/705d1455235bb89937474876b065066fc7b29a02))
* **projetos:** prazo de contrato visível só p/ gestão no card Prazos ([820423c](https://github.com/SenaProjetos/senahub/commit/820423c7bc58ac5e8fa84ebf92839d4c9cd64bb1))
* **scripts:** preencher fase roda em servidor ainda na v1.17.0 ([0487da5](https://github.com/SenaProjetos/senahub/commit/0487da5bb4758c1e4512902dc4de24853528aa38))
* **seed:** catálogo da Lista Mestre espelha o de produção ([9cafe6b](https://github.com/SenaProjetos/senahub/commit/9cafe6b52566e4a8816d88a0df31b811524f8527))
* **seed:** catálogo de fase da Lista Mestre alinhado ao padrão real (PL/AP/BS/EX) ([19bf0d8](https://github.com/SenaProjetos/senahub/commit/19bf0d8167da6f561137aa68386cac8e522b0d1a))
* **seed:** catálogos editáveis pela tela deixam de voltar a cada deploy ([6731c29](https://github.com/SenaProjetos/senahub/commit/6731c2935b66a82b41e121eb23efcd2101378af0))
* **seed:** disciplinas e Lista Mestre só são semeadas em instalação nova ([946acbd](https://github.com/SenaProjetos/senahub/commit/946acbd46a4560a744600172c519456748e20824))
* **seed:** religa conta-filha que a migration criou sem pai ([3357e0c](https://github.com/SenaProjetos/senahub/commit/3357e0c418c9d45baaa076ef65d6d1dbf4cf3460))
* **uploads:** arrastar pasta envia os arquivos de dentro, não a pasta ([d9bf25e](https://github.com/SenaProjetos/senahub/commit/d9bf25e71592e4e2c19416256b3c9d196940575f))
* **uploads:** download de PDF, feedback de padrão sempre visível, sugestão de revisão por nome e título no envio ([d8301fa](https://github.com/SenaProjetos/senahub/commit/d8301faa93f03aba2f5565ce7dc8e343b4af3a20))
* **uploads:** editor inline de fase/tipo pós-envio + placeholder de sinônimos ([c577e22](https://github.com/SenaProjetos/senahub/commit/c577e22b8e8b959cb0cfff3d646602efb3f78886))
* **uploads:** nova versão só no mesmo destino e vocabulário no escopo do projeto ([aa97068](https://github.com/SenaProjetos/senahub/commit/aa970684aa92966d22e2c980a5392b2e4dff3730))
* **uploads:** para de sugerir -Rnn no nome — quem versiona é o HUB ([5e50c6e](https://github.com/SenaProjetos/senahub/commit/5e50c6e9ea3478326663efb5ebafd3a3f425a91c))
* **uploads:** renomeia CategoriaDestino pra não colidir com DestinoEnvio existente ([ae5911c](https://github.com/SenaProjetos/senahub/commit/ae5911cd650a95634643ac77353ede85a4890ab8))


### ⚡ Performance

* **arquivos:** link público não repete a fase em cada arquivo ([b8166ef](https://github.com/SenaProjetos/senahub/commit/b8166efbb3588d9928a38dd293ea9d08907335d7))


### ♻️ Refatorações

* **arquivos:** completa a remoção do diretório antigo e o manual ([254f808](https://github.com/SenaProjetos/senahub/commit/254f808d368a743202ef8aceae7333c02ed2e411))
* **arquivos:** DocumentoDisciplina é a unidade única de contagem ([bd9ccee](https://github.com/SenaProjetos/senahub/commit/bd9ccee374f938cf476387efe4c6fefa13746373))
* **arquivos:** remove o diretório antigo, substituído pela tela em pastas ([7aa46ca](https://github.com/SenaProjetos/senahub/commit/7aa46ca531c382e380f86f0bebe12ed7d1f4445f))
* **projetos:** envio pelo card da disciplina vira atalho para a aba Arquivos ([dd96751](https://github.com/SenaProjetos/senahub/commit/dd96751b89c25bfcf61ac799939e9f75c6031641))
* **projetos:** remove a aba Lista Mestre e o cadastro manual de folhas ([b0e16a3](https://github.com/SenaProjetos/senahub/commit/b0e16a33a8b2adcb3a47fe10b4311ddc52ef7a42))
* **uploads:** árvore de navegação aceita um conjunto de projetos ([97a1250](https://github.com/SenaProjetos/senahub/commit/97a1250bd73fd1f779cf63b165945092c9aa6702))
* **uploads:** consulta de documentos aceita um conjunto de projetos ([50a518b](https://github.com/SenaProjetos/senahub/commit/50a518b83839615bfb17f7c6f483f7c0abb75b71))

## [1.18.0](https://github.com/SenaProjetos/senahub/compare/v1.17.0...v1.18.0) (2026-09-15)


### ✨ Funcionalidades

* **acesso:** perfil Coordenador volta a ver todos os projetos ([babfd2c](https://github.com/SenaProjetos/senahub/commit/babfd2c94b01bb250adc9330061c5d783146019b))
* **aprovacoes:** finalizar entrega e passo 2 por aprovacoes:disciplina, valor só p/ quem vê financeiro ([9641989](https://github.com/SenaProjetos/senahub/commit/96419895681739e0267d6ca4b57e94da7e87a8e5))
* **arquivos:** histórico de alterações e acessos por documento ([d4ec1ba](https://github.com/SenaProjetos/senahub/commit/d4ec1ba2861aa0d79c1efa7b9968bbff55de3051))
* **arquivos:** tabela de documentos prioriza numeração e título da prancha ([dc55949](https://github.com/SenaProjetos/senahub/commit/dc55949cabb4717ef828d15e60fb092506f08bac))
* **certidoes:** selecionar todas na tabela e no compartilhamento ([6156b54](https://github.com/SenaProjetos/senahub/commit/6156b54629c44bbf9e131160453ae42a271a21c8))
* **certidoes:** validade por prazo em dias e em layout de tabela ([08fc5e5](https://github.com/SenaProjetos/senahub/commit/08fc5e5ccbcbab7d235ba7ef127b7648e598cb75))
* **chat:** espaço de Anotações com lixeira de 30 dias ([d7c26cc](https://github.com/SenaProjetos/senahub/commit/d7c26ccb27f687ae285911991821a94b1bc9b73d))
* **legal:** termo de uso v2026-09-14 com dados da empresa ([824f6b8](https://github.com/SenaProjetos/senahub/commit/824f6b828b08cfe14c932d15779603998589b710))
* **links-publicos:** logo da marca na imagem do card de prévia ([3f6db7b](https://github.com/SenaProjetos/senahub/commit/3f6db7ba57e7875b4749149e02aa9951ca9a95ac))
* **permissoes:** agir em disciplina alheia pelo perfil, não pelo papel ([ae2e988](https://github.com/SenaProjetos/senahub/commit/ae2e988227cf15c953e98e42aa69cb32c324e6ac))
* **permissoes:** excluir documento do cliente exige arquivos:excluir ([fbbeb71](https://github.com/SenaProjetos/senahub/commit/fbbeb71adf8c4a42ce0379ea275a858f48b98765))
* **permissoes:** pares para disciplina alheia, tarefas de todos e aprovação de disciplina ([a5086fe](https://github.com/SenaProjetos/senahub/commit/a5086fe3a67d44907943f59685f2f2bb89dfd45c))
* **permissoes:** tarefas de todos e card de aprovações pelo perfil, não pelo papel ([450f8ac](https://github.com/SenaProjetos/senahub/commit/450f8acdd0b170fca525bf86c6634307b26e0daa))
* **projetos:** taxa de ART entra no financeiro e na margem do projeto ([e5cdefa](https://github.com/SenaProjetos/senahub/commit/e5cdefa516c248262b42796d3b8f9d063073a938))
* **publico:** moldura de marca nas páginas de link externo ([1d0b198](https://github.com/SenaProjetos/senahub/commit/1d0b19831482fc6ad83699eb863fb78831cab16b))
* **usuarios:** painel de acesso descreve os pares novos em vez do papel ([6622ba1](https://github.com/SenaProjetos/senahub/commit/6622ba1c2e18c7262bdb352b1160aa4072b4645e))


### 🐛 Correções

* **acesso:** resumo de acesso volta a dizer o que o sistema faz ([ef7238b](https://github.com/SenaProjetos/senahub/commit/ef7238b2fe6657a713519f4b078404653bf35d72))
* **acesso:** resumo diz as escritas que vêm com o escopo global ([0f7f6f5](https://github.com/SenaProjetos/senahub/commit/0f7f6f56579ca902feed602b082432acfab1b598))
* **arquivos:** disciplina e lista saem da área do projeto aberta ([8c59468](https://github.com/SenaProjetos/senahub/commit/8c59468377935e3306d11c572eae032e09da2c3f))
* **arquivos:** emissão original passa a ser R00 e a primeira revisão R01 ([75bd4ea](https://github.com/SenaProjetos/senahub/commit/75bd4ead4b85bdbe905c4ec6d0cca59634b1db23))
* **arquivos:** fase do documento deduzida do nome e fase vazia apagada no filtro ([de498d2](https://github.com/SenaProjetos/senahub/commit/de498d22f88c91c5b371fbe91d5d21598efe1dc4))
* **arquivos:** salvar metadados do documento não trava mais o painel ([414d094](https://github.com/SenaProjetos/senahub/commit/414d0948455330ab287770cf3e6ed98fc54647a5))
* **certidoes:** validade em período usa a data final, não a inicial ([b45bc17](https://github.com/SenaProjetos/senahub/commit/b45bc17496310623c5b8c9632543e3a675925147))
* **chat:** projetista retirado da disciplina perde o chat dela ([558cdcf](https://github.com/SenaProjetos/senahub/commit/558cdcf242f8a72238f26e9984f4be07ee243563))
* **notificacoes:** badge do sino conta itens agrupados, não linhas ([3a6465c](https://github.com/SenaProjetos/senahub/commit/3a6465c34c35943d0a13f63e82801429a9e288cd))
* **notificacoes:** valores financeiros só para quem acessa o financeiro ([60782fb](https://github.com/SenaProjetos/senahub/commit/60782fbdc365d34590d4a27eeb935478d2dbee44))
* **ponto:** jornada controlada passa a seguir a contratação, não o papel ([3b5c848](https://github.com/SenaProjetos/senahub/commit/3b5c8482dcd25f2d499a7e2208cc98bd50f45709))
* **ponto:** recálculo do banco apaga fechamento de quem não tinha vínculo no mês ([2c95563](https://github.com/SenaProjetos/senahub/commit/2c95563a4d653a5524e3f9e53c446bd17a62b0fb))

## [1.17.0](https://github.com/SenaProjetos/senahub/compare/v1.16.0...v1.17.0) (2026-09-14)


### ✨ Funcionalidades

* **acesso:** expõe `tipo` na sessão e adiciona `requireInterno()` ([3118798](https://github.com/SenaProjetos/senahub/commit/3118798f857ef95649b15826755d34f034aadb16))
* **avisos:** formatação no corpo e imagem em tamanho útil ([8f621b6](https://github.com/SenaProjetos/senahub/commit/8f621b6b28d5c10a356bc0a0dc7f651db978a929))
* **certidoes:** centro de conformidade com exclusão reversível ([292f101](https://github.com/SenaProjetos/senahub/commit/292f101c31f4954b0208517a6b645efc795b0270))
* **configuracoes:** prévia real do e-mail na tela + batidas no resumo diário ([4c333de](https://github.com/SenaProjetos/senahub/commit/4c333de97a72021000e208d2496914513b764584))
* **configuracoes:** timbrado (razão social/CNPJ/endereço/logo) no PDF do holerite ([c5741c5](https://github.com/SenaProjetos/senahub/commit/c5741c5242dc7684f622f1e45ffdb0e683e1302b))
* **deploy:** registra e mostra o histórico de inícios automáticos ([168a340](https://github.com/SenaProjetos/senahub/commit/168a3407e0dd95d52802857f8e0b30a9802c56c1))
* **financeiro:** ações de pagamento dentro do lote expandido (G9/B4) ([e7a2077](https://github.com/SenaProjetos/senahub/commit/e7a20774d785d830d72005e17c3620519a083777))
* **financeiro:** alerta semanal de pendente parado vira job (G13/D38) ([e409261](https://github.com/SenaProjetos/senahub/commit/e409261fd6aff0d39e95adde567fe804824a0b07))
* **financeiro:** anexar comprovante ao pagar projetista (F8, D26) ([43a89e5](https://github.com/SenaProjetos/senahub/commit/43a89e559091ba5ecc8026252a1bfc832c2d5a5b))
* **financeiro:** comprovante linha a linha nos pagamentos em lote (G7, B1) ([417f476](https://github.com/SenaProjetos/senahub/commit/417f4760f285554bec5276051c99d4fa3287c99e))
* **financeiro:** comprovante retroativo + remoção para quem só tem folha_pj (G6, B3) ([e42aebb](https://github.com/SenaProjetos/senahub/commit/e42aebb9ba2059c92ef22618e0d29aa0587c3b09))
* **financeiro:** corrigir pagamento conciliado acertando pelo extrato (G1a, D31) ([bc3b86d](https://github.com/SenaProjetos/senahub/commit/bc3b86d8eea747088e96979b980a103494ee47db))
* **financeiro:** corrigir pagamento de produção já efetivado, com justificativa (F11, D27) ([b1d6554](https://github.com/SenaProjetos/senahub/commit/b1d6554a5b2ea891c337dd885182b7d3f1f1d3c2))
* **financeiro:** desfazer conciliação, com caminho de volta (G1c, D31) ([1246f47](https://github.com/SenaProjetos/senahub/commit/1246f47682504542e10c56661fd92163f193f905))
* **financeiro:** estorno de pagamento efetivado e fim do cancelamento por fora (G1b, D31) ([6eed567](https://github.com/SenaProjetos/senahub/commit/6eed567b008c85ac88e12718bc4028da1278f2a6))
* **financeiro:** excluir lote de produção soltando os pagamentos (F12, D30) ([916af9d](https://github.com/SenaProjetos/senahub/commit/916af9d143283858c1d494be7f4d6d947ba4cf2c))
* **financeiro:** extrato do projetista mostra forma e anexos (G12/D35) ([0acb5be](https://github.com/SenaProjetos/senahub/commit/0acb5be45e680ac316cb3c50349f8679fd3dfe97))
* **financeiro:** F4 folha-projetistas — aba de lotes ([92f52cf](https://github.com/SenaProjetos/senahub/commit/92f52cfa06147d27a25256a924a4274c213882c1))
* **financeiro:** F5 folha-projetistas — dialog único, conta obrigatória, erro por campo ([cd687dc](https://github.com/SenaProjetos/senahub/commit/cd687dce23bd45202b981819f6c1fce3bc3956d0))
* **financeiro:** F7 folha-projetistas — exportação + manual ([5ddd629](https://github.com/SenaProjetos/senahub/commit/5ddd629022c84439515ac16b203c081b195ef2b0))
* **financeiro:** F9+F10 folha-projetistas — nome do export com filtros, lote expandido ([aefb835](https://github.com/SenaProjetos/senahub/commit/aefb83528ea092cfef76629d46f144b0acadeac2))
* **financeiro:** filtro "sem comprovante" na aba Pagamentos (G10/D33) ([6467806](https://github.com/SenaProjetos/senahub/commit/64678062738104752b45c3518c1cf323f3ff7cc1))
* **financeiro:** filtros, rastreabilidade e pagar selecionados na Produção ([95177ec](https://github.com/SenaProjetos/senahub/commit/95177ec48d4a6073491acb57e2e7a5e389b17cdd))
* **financeiro:** lote visível do lado do pagamento (G11/D34) ([62e1c82](https://github.com/SenaProjetos/senahub/commit/62e1c825434d2504ad952b6e75626d180396f338))
* **financeiro:** modo por projetista na tela Produção ([e5354dd](https://github.com/SenaProjetos/senahub/commit/e5354dd430e2b353d42f8a58939bed39a1dd7d37))
* **financeiro:** mostra nome do projeto ao lado do código nas listas ([1645e44](https://github.com/SenaProjetos/senahub/commit/1645e44855c497f9caf507b9412aadce1bfb49ae))
* **financeiro:** mover pagamento pendente entre lotes (G3, B5/N8) ([14fb7bc](https://github.com/SenaProjetos/senahub/commit/14fb7bcd129a1f0a1b906b0347c3b6524d4f4cca))
* **financeiro:** notificar projetista quando correção muda valor ou data (G8, B2) ([590c5c9](https://github.com/SenaProjetos/senahub/commit/590c5c9f86f51a9605a6303c7ede7d0e4056f37f))
* **financeiro:** recibo de produção assinável pelo projetista, com NF do PJ (G5, D36) ([385a90e](https://github.com/SenaProjetos/senahub/commit/385a90ea3b99a5557c7926e9bf176ece6368b034))
* **financeiro:** separa corrigir/estornar/excluir em financeiro:folha_pj_corrigir (G2, D37) ([967d281](https://github.com/SenaProjetos/senahub/commit/967d2816c822a373ff46fd983f9d750f618207d0))
* **financeiro:** status de recibo na linha e aba Recibos dedicada ([e62aeca](https://github.com/SenaProjetos/senahub/commit/e62aeca5f05a056f15600036bc0a16be403a2c40))
* **financeiro:** timbrado da empresa no PDF do recibo de produção ([0b5ab84](https://github.com/SenaProjetos/senahub/commit/0b5ab84e4043ac34c81312c39e0e9017415b6eab))
* **folha:** folha de 13º salário separada da mensal no mesmo mês ([a25906f](https://github.com/SenaProjetos/senahub/commit/a25906ff9f7f2b4007fcb90b492daf6c3a4e1ab7))
* **guias:** área Guias de uso por setor (F0) ([a485b77](https://github.com/SenaProjetos/senahub/commit/a485b7710cca9a8f160e861467ab8f69fbe95c7a))
* **guias:** guia de uso de Gestão (F4) — encerra o plano ([01d2a6a](https://github.com/SenaProjetos/senahub/commit/01d2a6a9e231571a6fc94a8d7b13937a59036165))
* **guias:** guia de uso de Projetos (F1) ([1104033](https://github.com/SenaProjetos/senahub/commit/110403339ce38142163ec0e05447f44e34d9a491))
* **guias:** guia de uso de RH e Ponto (F3) ([a5ea132](https://github.com/SenaProjetos/senahub/commit/a5ea132d84476317f70b492fcc81ff7a72cd0b58))
* **guias:** guia de uso do Financeiro (F2) ([ab59108](https://github.com/SenaProjetos/senahub/commit/ab5910828f4eaa0cfabba5aa96cc60c88e4079ed))
* **links-publicos:** card de prévia no WhatsApp/Telegram para páginas por token ([a0e1f1f](https://github.com/SenaProjetos/senahub/commit/a0e1f1f345131ec170296c2cff9298f1f2164119))
* **nav:** move Folha CLT para o grupo Financeiro e adiciona Produção ([48b0f86](https://github.com/SenaProjetos/senahub/commit/48b0f86b28224b1a585a3ddc271a47003553c775))
* **notificacoes:** deixa o texto dos alertas de ponto mais pessoal e claro ([53170ab](https://github.com/SenaProjetos/senahub/commit/53170abacbbec80fa535fc54e0dda5616c7c2492))
* **notificacoes:** reduz volume de e-mail de ponto e dá timbrado ao layout ([5f84095](https://github.com/SenaProjetos/senahub/commit/5f84095ec483d35ee7d3631e15a881f982118cbb))
* **projetos:** promove layout otimizado da Visão Geral a padrão ([671f374](https://github.com/SenaProjetos/senahub/commit/671f374b494554e879f2d864e751917ede5ee477))
* **rh:** assinatura eletrônica do holerite (P3) ([e2b3309](https://github.com/SenaProjetos/senahub/commit/e2b33094d532c6339d2b7bbe10523314f16a700e))
* **rh:** exige assinatura do holerite no próximo acesso (P4) ([03b4720](https://github.com/SenaProjetos/senahub/commit/03b4720ab3dc0cc9166c83cc27a00c2379227f2a))
* **rh:** import da folha CLT do PDF, com pendência e trava de sinal (P2) ([ebd4a62](https://github.com/SenaProjetos/senahub/commit/ebd4a6264d5c2f647c0aa88d54f31639924c10e3))
* **rh:** parser puro da folha CLT em PDF, testado com 4 meses reais (P1) ([5ae0364](https://github.com/SenaProjetos/senahub/commit/5ae03649696db1b32f951881a86ea671c8e4564a))
* **rh:** permite ignorar matrícula sem acesso ao sistema no import da folha ([37fd912](https://github.com/SenaProjetos/senahub/commit/37fd91223dbe00212e76998a50988624a97f946a))
* **rh:** tela de import da folha CLT + lembrete de assinatura (P5) ([685bbaa](https://github.com/SenaProjetos/senahub/commit/685bbaaa9d33dca877194eb4a0cead13cca1138f))
* **schema:** campos p/ import de folha CLT via PDF + assinatura (P0) ([d35aa70](https://github.com/SenaProjetos/senahub/commit/d35aa707050725ef8ded94c98fa6fa49441eb2d5))
* **uploads:** escopo de documento na exclusão e restauração ([d0ebeae](https://github.com/SenaProjetos/senahub/commit/d0ebeaea309fad040d1724bcd1edd1c3bc9c7e90))


### 🐛 Correções

* botões com confirmação que não faziam nada em certidões e produção ([9bb753f](https://github.com/SenaProjetos/senahub/commit/9bb753f9cac51529ac67c3b1afeb1db7706f3d51))
* **chat:** dot de status em DMs só colorido se usuário online ([9d85a82](https://github.com/SenaProjetos/senahub/commit/9d85a823df326829a8b9b8377a2949dc81436440))
* **comercial:** proposta avulsa herda leadId da negociação ([b3c100f](https://github.com/SenaProjetos/senahub/commit/b3c100fd97896bdc6986938ce15e0c0fa3e3e57b)), closes [#2](https://github.com/SenaProjetos/senahub/issues/2)
* **deploy:** arquivo não rastreado deixa de bloquear o deploy ([2269aba](https://github.com/SenaProjetos/senahub/commit/2269aba7d3612ea9a450a0e9c57e7af59d93822d))
* **deploy:** ordena o boot do serviço após o Postgres ([df57e87](https://github.com/SenaProjetos/senahub/commit/df57e87c1b2dd404f42b4550e6c07b31e88a0e86))
* **deploy:** pré-voo deixa de sair com 255 quando passa ([71d4d96](https://github.com/SenaProjetos/senahub/commit/71d4d96c10caa4a8d1d9b0eaf7d1baa20eff0970))
* **deploy:** versiona a regra que ignora o settings.local.json do Claude ([9c818cc](https://github.com/SenaProjetos/senahub/commit/9c818ccfe4a0bd62c2ce8566867b17acbf0cc170))
* **financeiro:** bloqueia pagamento de projetista com valor zero ([d9eaf7a](https://github.com/SenaProjetos/senahub/commit/d9eaf7a5920d29d8aeeec04a789ff090864da6ec))
* **financeiro:** desabilita Corrigir/Estornar quando bloqueado, em vez de toast ([880fd1b](https://github.com/SenaProjetos/senahub/commit/880fd1b41598f64eba4c811c164e08e5c1d2cd97))
* **financeiro:** ícone de comprovante muda de cor conforme anexo ([24318bf](https://github.com/SenaProjetos/senahub/commit/24318bff1772a4c8933e50ae64a33289bb834d25))
* **financeiro:** rotula onde a Data de competência realmente vale ([0029cdf](https://github.com/SenaProjetos/senahub/commit/0029cdf076fbba1d6958b8937939aca120c92488)), closes [#4](https://github.com/SenaProjetos/senahub/issues/4)
* **projetos:** explica o cartão "Pendências críticas" na Visão Geral ([4b0cef8](https://github.com/SenaProjetos/senahub/commit/4b0cef8818f01351125d6f7f2dc9ef7ee1682777)), closes [#3](https://github.com/SenaProjetos/senahub/issues/3)
* **rh:** botão "sem acesso ao sistema" não respondia a clique no import de folha ([876a275](https://github.com/SenaProjetos/senahub/commit/876a2756e44e185cc3cb5d0463c536d84e63c619))
* **rh:** confirm() travava dentro de startTransition (causa real do clique sem efeito) ([d8578ab](https://github.com/SenaProjetos/senahub/commit/d8578abfd1dd4b64797c73fd8ea4a939fa0a68ec))
* **rh:** import da folha CLT falhava contra PDF real do contador ([af9c9ac](https://github.com/SenaProjetos/senahub/commit/af9c9accf8044a69f27ac36bac1fa0a98a05a934))


### ⚡ Performance

* **financeiro:** índice [status, liberadoEm] em PagamentoProjetista (G4, D40) ([a670729](https://github.com/SenaProjetos/senahub/commit/a670729ccec43ada8b0b42c9b88f720edf974903))


### ♻️ Refatorações

* **financeiro:** agrega totais e pagina no banco na tela Produção ([40c592c](https://github.com/SenaProjetos/senahub/commit/40c592cffb351b0110a6241883d8febf2a3d3cf3))
* **financeiro:** F6 folha-projetistas — service do lote e primeiros testes ([b736e36](https://github.com/SenaProjetos/senahub/commit/b736e367399464b77b3220247fd10c7008b049e5))
* **financeiro:** título e abas na tela Produção (folha-projetistas) ([c8d9db0](https://github.com/SenaProjetos/senahub/commit/c8d9db0294fae653442e8abad1b7f8a4a2f48083))

## [1.16.0](https://github.com/SenaProjetos/senahub/compare/v1.14.0...v1.16.0) (2026-09-04)


### ✨ Funcionalidades

* **agenda:** convidados com busca e fim automático no compromisso ([c960be8](https://github.com/SenaProjetos/senahub/commit/c960be80378535790b5dc868cd28bc8ba2609fe5))
* **arquivos:** exibe número da revisão no link público ([0ab4191](https://github.com/SenaProjetos/senahub/commit/0ab4191a01e1cd848ee7b5660f65b3d650ff76c0))
* **arquivos:** reconhece .ed3 (CYPE 3D) como backup do modelo ([73e6141](https://github.com/SenaProjetos/senahub/commit/73e6141086cbc17d28793c8ee6e1aa5f9594976a))
* **chat:** quebra o chat por tipo de canal e tira audiência de papel fixo ([53811b6](https://github.com/SenaProjetos/senahub/commit/53811b609155427061af049c8dc85d6055579117))
* **comercial:** cliente PF e busca por texto na entrada comercial ([10efa05](https://github.com/SenaProjetos/senahub/commit/10efa05f0c33d380dde1e3a59c4a054ada9e2e49))
* **juridico:** E6 Parte B — remove o pipeline de modelo em texto puro ([85e8a8b](https://github.com/SenaProjetos/senahub/commit/85e8a8b5f15d210731569ada557a83b3b594505f))
* **permissoes:** amplia o catálogo e para de regravar perfil no seed ([f177b8d](https://github.com/SenaProjetos/senahub/commit/f177b8d9e9210c8f308f4bf98874cc1b884d873e))
* **permissoes:** nomeia os sócios no card do piso e marca quem tem bypass ([8d86c31](https://github.com/SenaProjetos/senahub/commit/8d86c311b224584cc532d47d9e65242e188ac514))
* **permissoes:** separa acesso a tela de funcionalidade nas matrizes ([3513e03](https://github.com/SenaProjetos/senahub/commit/3513e03cb31eb3cab88b4a78b3886e0bb17f8164))
* **permissoes:** tira gates de papel fixo de auditoria, financeiro e projeto ([68d7d0c](https://github.com/SenaProjetos/senahub/commit/68d7d0caa8be90e64aa283c6bf99900596dac497))
* **projetos:** prazo de contrato e prazo planejado ([0e5e185](https://github.com/SenaProjetos/senahub/commit/0e5e18556f0550ff0abcb06d13b97eeb55f5c48f))


### 🐛 Correções

* **acessos:** categorias no db:seed e tela para gerenciá-las ([5f4e673](https://github.com/SenaProjetos/senahub/commit/5f4e673eefc5a4b265244b453130e8ca4be54ff3))
* **dwg:** camadas em painel lateral, fora do cabeçalho ([147d89d](https://github.com/SenaProjetos/senahub/commit/147d89d257e0cc1f101e78503e266f7db5faf23b))
* **e6:** script paliativo para recriar modelo_contrato vazia ([a125f8c](https://github.com/SenaProjetos/senahub/commit/a125f8c3a540c17fce270bb54446d8183c7423b1))
* **permissoes:** corrige a trilha e o risco no nome do sócio com bypass ([50d2c89](https://github.com/SenaProjetos/senahub/commit/50d2c896f55b5333e0855f315a220caa09f52bff))
* **prazos:** trata prazo como dia-calendário, sem deslocar por fuso ([099513b](https://github.com/SenaProjetos/senahub/commit/099513bba60a933479ecc7b3e5b339ec063cae47))
* **prazos:** vencido só depois de o dia passar ([84c09db](https://github.com/SenaProjetos/senahub/commit/84c09db38109255f164799656ef036ec5a10b858))
* **ui:** dá rolagem ao diálogo e dobra as seções do cadastro de usuário ([4f24836](https://github.com/SenaProjetos/senahub/commit/4f248369422f8f66969a5208a42e0102d21a3b7e))
* **ui:** sobreposição do AvatarGroup acompanha o tamanho do avatar ([3bf08da](https://github.com/SenaProjetos/senahub/commit/3bf08da82b56a763f5684a0fd8a91b64e830afda))


### ♻️ Refatorações

* **permissoes:** /configuracoes/permissoes vira a tela do piso de sócio ([3a9de29](https://github.com/SenaProjetos/senahub/commit/3a9de29fa492dc1004425e77dacb46cf846ff244))
* **projetos:** isola a regra de deslocamento do prazo na reabertura ([640e43c](https://github.com/SenaProjetos/senahub/commit/640e43c0334c155e9b52bdd5ac1465b86a592b00))

## [1.15.0](https://github.com/SenaProjetos/senahub/compare/v1.14.0...v1.15.0) (2026-08-31)


### ✨ Funcionalidades

* **juridico:** E6 Parte B — remove o pipeline de modelo em texto puro ([85e8a8b](https://github.com/SenaProjetos/senahub/commit/85e8a8b5f15d210731569ada557a83b3b594505f))


### 🐛 Correções

* **e6:** script paliativo para recriar modelo_contrato vazia ([a125f8c](https://github.com/SenaProjetos/senahub/commit/a125f8c3a540c17fce270bb54446d8183c7423b1))

## [1.14.0](https://github.com/SenaProjetos/senahub/compare/v1.13.0...v1.14.0) (2026-08-30)


### ✨ Funcionalidades

* **versoes:** histórico de versões clicável a partir do sidebar ([bd4cc87](https://github.com/SenaProjetos/senahub/commit/bd4cc87b8da484b6354ba9f7046109a58254a2cf))


### 🐛 Correções

* **release:** URLs do changelog usavam variável inexistente ([16bceac](https://github.com/SenaProjetos/senahub/commit/16bceacd23b78afb2c39590b0a5261d994e4211e))

## [1.13.0](https://github.com/SenaProjetos//compare/v1.12.0...v1.13.0) (2026-08-30)


### ✨ Funcionalidades

* **acessos:** Fase 1 — schema do cofre, criptografia e permissões ([2dcba8c](https://github.com/SenaProjetos//commit/2dcba8c06e498f2fa78ab575e30cea9e4260aaff))
* **acessos:** Fase 2a — regras puras, schemas e escopo de leitura ([a79f8c5](https://github.com/SenaProjetos//commit/a79f8c53e68df0d840f64007e5be499efda176b1))
* **acessos:** Fase 2b — actions de CRUD com gate por registro ([2f4dab9](https://github.com/SenaProjetos//commit/2f4dab932bad147612e4894bd762fd7fb4a991df))
* **acessos:** Fase 2c — revelar e copiar credencial, com dois gates ([8cd9704](https://github.com/SenaProjetos//commit/8cd97040081855d75cce339c3246614842bbd5ad))
* **acessos:** Fase 5 — histórico da credencial, recentes e auditoria do cofre ([c618b2f](https://github.com/SenaProjetos//commit/c618b2f4fdb250801b51f691e006b1ff4fae5e94))
* **acessos:** Fase 6 — formulário de cadastro e edição ([50ab6ea](https://github.com/SenaProjetos//commit/50ab6eaef892913f5edfabfe967a1a72d5585495))
* **acessos:** Fase 7 — alertas agendados e vínculo com projetos ([f1c5d0d](https://github.com/SenaProjetos//commit/f1c5d0d44ed42ff5775334d5bc117d6f71bbe9f7))
* **acessos:** Fases 3 e 4 — listagem, filtros e a Central de Acessos ([8444316](https://github.com/SenaProjetos//commit/844431650054dc6d5ad6c3211e4be677767e61c9))
* **acessos:** redesenho da Central conforme a nova referência visual ([842d2c2](https://github.com/SenaProjetos//commit/842d2c2709bd9c9b7d9738bce3f5ed91629792e2))
* **acessos:** UI de compartilhamento — define quem enxerga cada acesso ([19eb18f](https://github.com/SenaProjetos//commit/19eb18f0017f9a4039d6a1693a0fa646c830cb96))
* **arquivos:** link de seleção também no explorer antigo, e manual ([a5b3626](https://github.com/SenaProjetos//commit/a5b36261cc3648eb744b8dbbfcdcf9bc430a3b74))
* **arquivos:** vários links públicos por projeto, com escopo e recorte ([de32124](https://github.com/SenaProjetos//commit/de32124455a7567215194b845412ac87383cd1c9))
* **auditoria:** foto do usuário na tabela de auditoria ([763a410](https://github.com/SenaProjetos//commit/763a410c40bf2a253ead5a9d05d6c12452aa08b2))
* **chat:** foto do usuário nas conversas (DM, grupos, pickers) ([5758eb8](https://github.com/SenaProjetos//commit/5758eb8005310d2bbb16a2f48960fdb13ae15523))
* **chat:** identifica origem da notificação (DM/grupo/projeto/disciplina) ([2b4113f](https://github.com/SenaProjetos//commit/2b4113f483657e013ce4feef89c2cdaad1d488b2))
* **clientes:** importar dados por CNPJ ([174f947](https://github.com/SenaProjetos//commit/174f947723e7afef1fd271cc124f8dff041e3eeb))
* **comercial:** foto do autor no histórico de notas/atividades ([5c54b3d](https://github.com/SenaProjetos//commit/5c54b3db77e6895fc439e6eb523fa66060a67fee))
* **coordenacao:** foto do autor em apontamentos e vistas salvas ([a9a7940](https://github.com/SenaProjetos//commit/a9a7940cd7c32eaf89ced96c8dc5e11cfdd82a8c))
* **dev:** inspetor visual de desenvolvimento com origem JSX ([fe452ed](https://github.com/SenaProjetos//commit/fe452ed91da0619227c5cd654ae52dfe6ee2e0b1))
* **diario:** foto do autor nas entradas do diário de obra ([4387708](https://github.com/SenaProjetos//commit/43877081b4914013ae166ad9d239a84d9ff5798e))
* **documentos:** ConfigSistema para rate limit geração PDF ([efafec2](https://github.com/SenaProjetos//commit/efafec2cc0478e7f194b419edf892bd37555c33d))
* **documentos:** fonte de dados "contrato" no Estúdio (E1) ([d138c4e](https://github.com/SenaProjetos//commit/d138c4eaca953c17adce3020b0f162a8c6d14e6a))
* **documentos:** traz as áreas do projeto para a tela nova ([f466a75](https://github.com/SenaProjetos//commit/f466a75367f9ea3ad5c0911e4d6ed281acc5a90e))
* **ferramentas:** campo de percentual nos formulários de engenharia ([9cc9a64](https://github.com/SenaProjetos//commit/9cc9a64780ecc3663eea2ecb3071a601f3d052a4))
* **juridico:** geração de contrato via Estúdio de Documentos (E2-E5) ([2c974e9](https://github.com/SenaProjetos//commit/2c974e90089dedb29bcd8bf539f5dca7666dcbc5))
* **juridico:** gerenciador de contratos de equipe e cliente ([c8d1ca5](https://github.com/SenaProjetos//commit/c8d1ca5119d58c2188e32c76ea46c74a863b9c05))
* **juridico:** token de resumo da última assinatura no contrato (E7b/M3) ([386cd72](https://github.com/SenaProjetos//commit/386cd72e01bb99fde84ac114c9f2c03c88f304ce))
* **projetos:** abas com conteúdo aparecem antes das vazias no menu do projeto ([281f644](https://github.com/SenaProjetos//commit/281f644a1a6d73104d610be0b18f7e0f80b59fc6))
* **recursos:** foto do usuário na matriz de recursos ([e7eab4c](https://github.com/SenaProjetos//commit/e7eab4cbc9b3b9d9a610083e393082efb21401e6))
* **rh:** aprimora controle de horas e capacidade ([25db95a](https://github.com/SenaProjetos//commit/25db95a5bd35b1a77d043c986dede9a7c8514f9d))
* **ui:** campo de percentual padronizado ([8ba2ed9](https://github.com/SenaProjetos//commit/8ba2ed9ca1c4fbb5c99d4d1670f167f7f1e6a2f1))
* **ui:** campo de valor monetário padronizado ([95ec511](https://github.com/SenaProjetos//commit/95ec5114669a97b6634c4bacaf4523ffe95634bc))
* **ui:** componente AvatarUsuario compartilhado + fotos em tarefas ([5fef3d3](https://github.com/SenaProjetos//commit/5fef3d36fed2e8af2d78cd8b84f24a2bace07027))


### 🐛 Correções

* **acessos:** busca com debounce, drawer no tamanho certo e favoritar fora do X ([a82e462](https://github.com/SenaProjetos//commit/a82e462f51667ca5ea0be81c7e416600537d9a03))
* **acesso:** UI mentia sobre o motor por perfil ([34bbff8](https://github.com/SenaProjetos//commit/34bbff82c949189dea6f68851aab796f989448d2))
* **arquivos:** corrige tipo de atualizarLinha no envio de documentos ([00ebb4c](https://github.com/SenaProjetos//commit/00ebb4c4ba4fa1e77e95d6e1e80143612d9045e9))
* **arquivos:** entidadeId do link segue a convenção das actions de criação ([6bcccd9](https://github.com/SenaProjetos//commit/6bcccd9a87af47f3fd5f232d6573f91777afe4e9))
* **arquivos:** tipagem do diagnóstico de link público ([c090249](https://github.com/SenaProjetos//commit/c090249e1121dc9d40ef89bed21cf7c4d5295e2d))
* **comercial:** condição percentual da proposta usa InputPercentual ([ac8296b](https://github.com/SenaProjetos//commit/ac8296b2f87227f9c9f21283bd9fb9256c499bc7))
* **comercial:** valor do item da proposta também usa InputMoeda ([200e672](https://github.com/SenaProjetos//commit/200e6729f81d5ca717c31a5d67b4b4235d7d1a8e))
* **coordenacao:** corrige índice e eixos do viewer ([fab46b5](https://github.com/SenaProjetos//commit/fab46b50ad15f672b8e751d9222b534e0fbdd7de))
* **documentos:** áreas do projeto quebravam a tela inteira ([5f2ff9c](https://github.com/SenaProjetos//commit/5f2ff9c4f6261ec15e4f2ba071790b0b1981f6db))
* **documentos:** rodapé de paginação saía por cima do texto ([a34a1b4](https://github.com/SenaProjetos//commit/a34a1b4bc4575e9d28ea9bf95cb1cd8eef6e472c))
* **ui:** exibe foto do usuário nas bolinhas de equipe, presença e ficha ([59104ff](https://github.com/SenaProjetos//commit/59104ff03ef7e9a37071b62874b57278d6e956c9))
* **ui:** símbolo escapava do campo em InputMoeda e InputPercentual ([d57addd](https://github.com/SenaProjetos//commit/d57addd149ddf3f4ad976af712eed14792038d7c))


### ♻️ Refatorações

* **documentos:** M4 — arquivoPath via resolverCaminho ([840521d](https://github.com/SenaProjetos//commit/840521de560ddd2e9899cf63de11028a8f7960e4))
* **juridico:** remove pipeline de contrato em texto puro (E6 parte A) ([063ffb7](https://github.com/SenaProjetos//commit/063ffb7c3ec0e0cf055096a8dfb98efe5ad3a3d2))

## [1.12.0](https://github.com/SenaProjetos//compare/v1.11.0...v1.12.0) (2026-08-26)


### ✨ Funcionalidades

* **acesso:** DocumentoModelo.perfis sai de Role e vai para Perfil de acesso ([8cf46c6](https://github.com/SenaProjetos//commit/8cf46c63a686659397d5c52a58c6ae3e384d19fa))
* **acesso:** SolicitacaoCadastro sai de Role e vai para tipo + contratacao ([ccc156b](https://github.com/SenaProjetos//commit/ccc156be80f9ab23c1eee125af65d8055776e372))
* **agenda:** Compromisso ganha Proxima Acao comercial + filtro (F2.1b+F2.1a) ([9fef17a](https://github.com/SenaProjetos//commit/9fef17aa90033ea36a88a9fac12f7a5ea1a7227f))
* **arquivos:** adiciona listas de documentos ([4cddef1](https://github.com/SenaProjetos//commit/4cddef1edeaf5bbcc1a545dc741da72e1281c037))
* **arquivos:** agrupa extensões na mesma revisão ([abb3d5a](https://github.com/SenaProjetos//commit/abb3d5af6c2a093564acda90c1bafb9521f9fe42))
* **arquivos:** contextualiza cabeçalho do visualizador ([5049bb9](https://github.com/SenaProjetos//commit/5049bb9e2c37e60c531d04d17956aa1b7ab15414))
* **arquivos:** contextualiza tarefa da pendência ([5421389](https://github.com/SenaProjetos//commit/5421389f480859818150c98b85ecc295a70927fe))
* **arquivos:** drawer de historico de revisoes por documento (F2-PR8) ([85d9f0e](https://github.com/SenaProjetos//commit/85d9f0e9a28f68478b7bc68f98eab92c6f28581c))
* **arquivos:** edita metadados de documentos ([83c0bca](https://github.com/SenaProjetos//commit/83c0bca03bc066d30b7de41106f91e570b3a2ebd))
* **arquivos:** estrutura painel de tarefas do documento ([b2ed79e](https://github.com/SenaProjetos//commit/b2ed79e9a21e1bcca59745b73c4d8957b4e26915))
* **arquivos:** exige fase por projeto ([a42c329](https://github.com/SenaProjetos//commit/a42c329018b211bfa429d3a3f0632f5cf7d47219))
* **arquivos:** organiza visualizador em três painéis ([4432c6c](https://github.com/SenaProjetos//commit/4432c6c9833450bd86878eaa788749c214afc0c0))
* **arquivos:** sincroniza tarefa e pino ([5dd7586](https://github.com/SenaProjetos//commit/5dd7586dbc9f30fa69291ed580b528fdb4e0e0f3))
* **avisos:** alvo por Setor, Contratacao e Perfil de acesso ([39a2b26](https://github.com/SenaProjetos//commit/39a2b26c8acc777d0e06afc30c9016bfd07f1ded))
* **comercial:** aceite fecha equipe e financeiro no projeto criado (F5.12) ([c15d9c1](https://github.com/SenaProjetos//commit/c15d9c147fe678ee6a74c5b53238f915750335ba))
* **comercial:** aceite reescrito numa transacao so (F5.9) ([bfd0bd9](https://github.com/SenaProjetos//commit/bfd0bd9ee7e67a96f3410d38fb13ca83b8139f20))
* **comercial:** adicionar entrada comercial ([74159a5](https://github.com/SenaProjetos//commit/74159a57923134871805671b73e11d9b88eac41e))
* **comercial:** alerta automatico de validade vencida (F5.7) ([4cd1522](https://github.com/SenaProjetos//commit/4cd15225e37bce157ad78f62cc64aff434aeccf7)), closes [#m9](https://github.com/SenaProjetos/senahub/issues/m9)
* **comercial:** campos de lista do Sales Navigator (F4.1) ([d3d0543](https://github.com/SenaProjetos//commit/d3d0543c3f7ea764233c049498fcb3110aec3fba))
* **comercial:** concluir proxima acao registra Atividade e sugere a proxima (F2.11) ([0380620](https://github.com/SenaProjetos//commit/038062092d257604dc5ad00c7a0928c838bb696f))
* **comercial:** concluir refatoração do CRM ([7924de4](https://github.com/SenaProjetos//commit/7924de4d60f92559774a570b67c834a0dad78837))
* **comercial:** CRUD + UI de Campanha (F4.2) ([79699d3](https://github.com/SenaProjetos//commit/79699d37c14e963605ce0671398607c3d86ce3e6))
* **comercial:** desconto acima do limite exige justificativa (F5.8) ([9e20d7f](https://github.com/SenaProjetos//commit/9e20d7f8ec34b4be17d2ce3399d080736d676092))
* **comercial:** dicionario de metricas, metricas.ts, regras.ts e score.ts (F6.1, F6.3, F7.1, F6.10) ([2a33bb7](https://github.com/SenaProjetos//commit/2a33bb75be7bd37c2994ac3147dea5951e1e46db))
* **comercial:** Empresa 360 -- tudo que aconteceu com a empresa numa tela (F3.7) ([dbfe975](https://github.com/SenaProjetos//commit/dbfe975e9432b54441a063c068b52cf2bc095221))
* **comercial:** export CSV de empresas/contatos/prospeccoes/negociacoes (F4.6) ([1467053](https://github.com/SenaProjetos//commit/14670533b154de384e433e9ec4307b411fc398ba))
* **comercial:** fecha a divida de auditoria + ADR-20 (F3.3) ([03b861c](https://github.com/SenaProjetos//commit/03b861c24ec7c8c7fa56b9cc1d6685398161649e))
* **comercial:** filtros na URL, contato rapido e boards responsivos (F2.15+F2.16+F2.17) ([07e917e](https://github.com/SenaProjetos//commit/07e917e3e25dd136715257ea7daca8dc5a0f004b))
* **comercial:** fluxo rapido de prospeccao numa tela so (F4.3) ([ab89323](https://github.com/SenaProjetos//commit/ab89323e98211b1069909ab8048d0f95424b218e))
* **comercial:** frescor da prospeccao com relogio injetado (F2.9) ([6af5c83](https://github.com/SenaProjetos//commit/6af5c83e763fdeb63fd152a15824152f066dfab7))
* **comercial:** jornada da negociacao + moverEstagio como ponto unico (F2.6+F2.7) ([f520515](https://github.com/SenaProjetos//commit/f520515e4c4a4c0490acc8babfa9a5bbf7fab2e8))
* **comercial:** Kanban de negociacoes (F2.14) ([c899fed](https://github.com/SenaProjetos//commit/c899fedbd0d163aea0876564779ab9f131cb6252))
* **comercial:** Kanban de prospeccao com movimento otimista (F2.13) ([9ab2cb8](https://github.com/SenaProjetos//commit/9ab2cb822ccca4bee8151e38d1bfcefdfb6795ec))
* **comercial:** Lead v2 -- status de prospeccao + juncao de contatos (F2.3) ([a8d34d1](https://github.com/SenaProjetos//commit/a8d34d1761f5402ea2f573835e98ea78d19bea11))
* **comercial:** mapeamento-crm.ts -- auto-mapeamento de import CRM (F4.4) ([fe278da](https://github.com/SenaProjetos//commit/fe278da1b60a962a8bd3f4f7da1347938344a95a))
* **comercial:** modelos prontos de notas (templates, F3.5) ([559ae02](https://github.com/SenaProjetos//commit/559ae02b36f0be12a819daf219070378652b833a))
* **comercial:** nasce Atividade -- timeline unificada do Comercial (F3.1) ([f94e555](https://github.com/SenaProjetos//commit/f94e555bd16738c0f8cd90e74149a91c6ba6a0bc))
* **comercial:** nasce Negociacao + juncoes + gancho no Projeto (F2.4) ([2166ad2](https://github.com/SenaProjetos//commit/2166ad2771b7efa3482a29f8edeae089f26b731f))
* **comercial:** PDF imutavel arquivado por versao enviada (F5.13) ([db4a3ad](https://github.com/SenaProjetos//commit/db4a3ad3ef039c940b6fd4628b548003f2cf85c6))
* **comercial:** perda estruturada - Negociacao ganha observacao, Proposta ganha o trio (F5.10) ([c2ba2a9](https://github.com/SenaProjetos//commit/c2ba2a9cfbfb6de776428574b53122b4415f1910))
* **comercial:** proposta nova exige negociacao (F5.3) ([4d36f49](https://github.com/SenaProjetos//commit/4d36f490de9b5d5786d217343db7c7ba58f9f20d))
* **comercial:** Proposta.negociacaoId + backfill (F5.2) ([dd935de](https://github.com/SenaProjetos//commit/dd935dee5204539fdb9fb213be84d9e5d9991bed))
* **comercial:** PropostaVersao com campos estruturados (F5.4) ([58dcc3b](https://github.com/SenaProjetos//commit/58dcc3b362103a40fce042c41dc0b496bb85d429))
* **comercial:** proxima acao ancorada na entidade (F2.10) ([96c67a0](https://github.com/SenaProjetos//commit/96c67a0b2d2abd2852762c5b0e120dadaa00def9))
* **comercial:** qualificar prospeccao cria Negociacao sem destruir o Lead (F2.8) ([9000e46](https://github.com/SenaProjetos//commit/9000e46ced914c7e01c56197c9f71c3e17d7c7f7))
* **comercial:** reabrir negociacao perdida volta ao estagio anterior (F5.11) ([8997afe](https://github.com/SenaProjetos//commit/8997afec477a8a156c5639346c1a478281d6f2ea))
* **comercial:** registro manual de interacao em 2 cliques (F3.4) ([0eaf122](https://github.com/SenaProjetos//commit/0eaf122c10bd143da3281fa7f33d508a60503054))
* **comercial:** script de migracao AnexoLead -> Documento (F3.9) ([085a357](https://github.com/SenaProjetos//commit/085a357da8f69c91c5ae9934d7cb72b726107496))
* **comercial:** seed de volume, config, checklist soft e Home/Meu Dia (F6.2, F7.2, F7.6, F6.5) ([6b37871](https://github.com/SenaProjetos//commit/6b378711acd360bc238728f76ef794d3da090f9a))
* **comercial:** sinal de reativacao ao criar prospeccao (F3.8) ([1be696c](https://github.com/SenaProjetos//commit/1be696c2a403bf2f6851c7b3219044eff96c2db8))
* **comercial:** StatusProposta.em_negociacao + transicoes (F5.5) ([3490dad](https://github.com/SenaProjetos//commit/3490dad342ddde92c49c5dfb6634d99e30490554))
* **comercial:** temperatura manual no lead + cor no card (F2.12) ([8093878](https://github.com/SenaProjetos//commit/8093878e80c27611e0a7953282fad99c6ec45996))
* **comercial:** timeline automatica -- registrarAtividade + hooks (F3.2) ([9dd6c1a](https://github.com/SenaProjetos//commit/9dd6c1a273dd34b28e6252f5bf4ede299538568e))
* **comercial:** timeline reutilizavel com scroll infinito e filtro (F3.6) ([73b606c](https://github.com/SenaProjetos//commit/73b606c05e43ec5ad21c2b4807b513e71106411d))
* **comercial:** uma prospeccao ativa por empresa + campanha (F2.5) ([de980df](https://github.com/SenaProjetos//commit/de980dfe4e92472bb106337f7820b9c761cf4538))
* **comercial:** validade de proposta em America/Recife (F5.6) ([b626d93](https://github.com/SenaProjetos//commit/b626d931e2e2192b8078aab2d6ec2af1cc265f9a))
* **comercial:** wizard de importacao CSV do Sales Navigator (F4.5) ([5b387f0](https://github.com/SenaProjetos//commit/5b387f0196e2632675aabed433185bbf658da5b5))
* **crm:** F2.18 cadastra a empresa faltante dentro da transacao ([4be8193](https://github.com/SenaProjetos//commit/4be8193bcacde6324ef9d23baaa27428fdfeab9b))
* **crm:** funde clientes duplicados e cria indice unico de documento (F1.15/F1.16) ([ea3f694](https://github.com/SenaProjetos//commit/ea3f6941f6742483021b6c9eb3c783207e34f6af))
* **crm:** migracao dos 8 leads reais para o modelo da Fase 2 (F2.18) ([6697022](https://github.com/SenaProjetos//commit/66970223292aa78de8a7b384d1c9e1f49b9eb70a))
* **crm:** smoke da Fase 2 e fecho da fase (F2.20) ([a9b8896](https://github.com/SenaProjetos//commit/a9b88964a2528003ddefb101c2e998a5701c6154))
* **documentos:** agrupa tabela por documento ([ce1b643](https://github.com/SenaProjetos//commit/ce1b643e87b1efe82569aefcb27105cd3addeae9))
* **documentos:** consulta agrupada por documento (F2-PR6a, parte 1) ([84bbd4b](https://github.com/SenaProjetos//commit/84bbd4bcea0ec990b0d35564f71aedb0903e9edc))
* **documentos:** exibe revisões das pendências ([c751fa0](https://github.com/SenaProjetos//commit/c751fa0290861bb9b0aabe2a8f7b4c6213cf4c1f))
* **documentos:** integra envio à tela V2 ([65ab2cf](https://github.com/SenaProjetos//commit/65ab2cfd34be399a08e1dd62f35f57925113b68d))
* **documentos:** orienta nomenclatura e navegação ([b35fea2](https://github.com/SenaProjetos//commit/b35fea2d8b245a118f73df4ca478d657cb088146))
* **documentos:** rastreia revisão das pendências ([d9b056b](https://github.com/SenaProjetos//commit/d9b056babb06fcb6298f11a94822f30467013fec))
* **documentos:** resolve pendência em nova revisão ([2811f59](https://github.com/SenaProjetos//commit/2811f59104d247b33a1b1ad9d92afa72305a8b2d))
* **projetos:** consolida as 6 grafias de disciplina no catalogo (F1.21) ([8fcef1f](https://github.com/SenaProjetos//commit/8fcef1f861e0198e18b1b1f3866886ce888cd9fb))
* **projetos:** Disciplina ganha FK do catalogo e nome vira texto legado (F1.19c) ([1bf91b9](https://github.com/SenaProjetos//commit/1bf91b9f4ee0e117a1f9dc22cf314d8408a6d354))
* **projetos:** mostra o nome do catalogo ao lado da disciplina quando difere ([baa1e21](https://github.com/SenaProjetos//commit/baa1e21d5830ffc3c1975268567381781525f743))
* **projetos:** redesenhar visão geral do projeto ([81f23bf](https://github.com/SenaProjetos//commit/81f23bffb7ffa002347dfff8619394b27d9b037a))
* **projetos:** sincroniza zoom/pan entre paineis e mostra % de opacidade no comparador ([c7813de](https://github.com/SenaProjetos//commit/c7813de3cf882cb8cf8ee625745e2898aa8e9892))
* **tarefas:** aprimorar execução e filtros ([c5593fb](https://github.com/SenaProjetos//commit/c5593fb39e4f35ae7d35f1ff4e7e0f2e7e282634))
* **ui:** kpi-card compartilhado, migra os 2 pontos do Comercial (F3.10) ([7d91a76](https://github.com/SenaProjetos//commit/7d91a765a3d4846b108276e4bd09d1f38e17c277))


### 🐛 Correções

* **aceite:** limita ciclo de vida público ([b937b83](https://github.com/SenaProjetos//commit/b937b83b96772ea84393b900a7499ab2677347cc))
* **arquivos:** aplica escopo nas ações de escrita ([3ae811e](https://github.com/SenaProjetos//commit/3ae811e3bad5d848923ed6fb7910aaad0abdf4fd))
* **arquivos:** histórico mostra a hora, não só a data ([4ff6505](https://github.com/SenaProjetos//commit/4ff6505d52aa20c30814a0641f4010d3be90ee55))
* **backup:** valida dump antes de publicar ([8f14b75](https://github.com/SenaProjetos//commit/8f14b75eed322b85d946acc3ac7edad72f81ecc7))
* **comercial:** export de empresas gateava por comercial:gerir, botao por clientes:gerir ([2b65ad5](https://github.com/SenaProjetos//commit/2b65ad53f29c846eb3bd0120bcf824a8ffce2387))
* **comercial:** protege leitura de templates ([09c06e0](https://github.com/SenaProjetos//commit/09c06e0ab4aed0ce78e83b6e19f3378dff2a9be1))
* **crm:** remove o indice sem-campanha que abortou o deploy (F2.5) ([ef3d73e](https://github.com/SenaProjetos//commit/ef3d73e3a4fd53d480b62f87c5899d0a4700addc))
* **crm:** smoke acusava como falha a empresa que a F2.18 criou com aprovacao ([4d0dcb7](https://github.com/SenaProjetos//commit/4d0dcb756ea54e0eca609e3f72ba2f6d4e17f524))
* **crm:** smoke afirmava que needsReview nao existia depois de a F2.3 cria-lo ([a6efafa](https://github.com/SenaProjetos//commit/a6efafae793910488fbd92d9107194bee7b758cb))
* **dev:** Verificar tudo nao aborta mais em warning de stderr benigno ([78bed6f](https://github.com/SenaProjetos//commit/78bed6f92db8318da4d68abb61aca1a6d9d2f4ac))
* **documentos:** conteúdo real da consulta agrupada ([91a2c5c](https://github.com/SenaProjetos//commit/91a2c5cdf2fd42e4efaa39e26c8fdae0866bc702))
* **documentos:** diagnóstico dava merge parcial como completo ([05718ea](https://github.com/SenaProjetos//commit/05718eaa56aa062f7d286406b0cab59bb8062ee8))
* **documentos:** diagnóstico deixava de acusar o merge pendente ([d1288c3](https://github.com/SenaProjetos//commit/d1288c3de09894602705d220845eaad98f868743))
* **documentos:** merge estourava UNIQUE de leitura e calibração ([9905d2c](https://github.com/SenaProjetos//commit/9905d2cf8b021d66a13afffd9d56f400083487a3))
* **documentos:** perfil inativo deixava o compartilhamento sem saida ([f3cce06](https://github.com/SenaProjetos//commit/f3cce06127649eb030d2da823c68e5a2d74c25ea))
* **documentos:** preserva colisões no merge ([c9e0b12](https://github.com/SenaProjetos//commit/c9e0b1210456cb688a1e1d1a0cbe56d3236c20e5))
* **documentos:** recupera lista e melhora contraste ([337d8fe](https://github.com/SenaProjetos//commit/337d8fe2e7421c1e86226fdd16a8422e838f48e7))
* **export:** neutraliza fórmulas em planilhas ([293b2d6](https://github.com/SenaProjetos//commit/293b2d6850e37fc635b046a23005bbd6ec18bb83))
* **pdf:** sincroniza worker com a biblioteca ([c42c93f](https://github.com/SenaProjetos//commit/c42c93fdd7979d5a61c5df2e5fdf3f56dc3af7ab))
* **segurança:** limita requisições caras ([0e765bc](https://github.com/SenaProjetos//commit/0e765bc13565d5c3834f52d04c557d52c427ed2d))
* **segurança:** reforça escopo de recursos ([72f4089](https://github.com/SenaProjetos//commit/72f40895b111cb57e334ce146580f738957e811d))
* **tarefas:** ajustar organização do formulário ([9218234](https://github.com/SenaProjetos//commit/92182342f4d98c59f74e5ee91d425da3afd9677a))
* **tarefas:** remove byte NUL da chave de re-vinculo do script de reparo ([77c0ee9](https://github.com/SenaProjetos//commit/77c0ee997e6951f13e8171ab6be271963b762d37))
* **tarefas:** reparo de ponteiro orfao re-vincula em vez de so zerar ([ea8e3cf](https://github.com/SenaProjetos//commit/ea8e3cfec059c8dc118b0c163d34daf203b32a96))
* **tipos:** corrige incompatibilidades de compilação ([bd096e0](https://github.com/SenaProjetos//commit/bd096e0ee35504263dd1db3c7f4abb2c4fc23bf6))
* **uploads:** endurece anexos recebidos ([3062816](https://github.com/SenaProjetos//commit/3062816247aa14def77def9d9f0629d1f3e62dd6))
* **uploads:** permite reenviar arquivos com erro ([4f595f8](https://github.com/SenaProjetos//commit/4f595f8829621081288b7d6f74ca83b1e8217d5d))

## [1.11.0](https://github.com/SenaProjetos//compare/v1.10.0...v1.11.0) (2026-08-16)


### ✨ Funcionalidades

* **avisos:** agendar o envio de um comunicado ([651a9b7](https://github.com/SenaProjetos//commit/651a9b75aa2f9819332f9a141c26221651edec93))
* **certidoes:** anexo no registro + gestão de links compartilhados ([77e5ce6](https://github.com/SenaProjetos//commit/77e5ce66eb0b91bdd46606fc4c6e27d68c83e161))
* **clientes:** alerta nao bloqueante de duplicata ao cadastrar (F1.13) ([543e242](https://github.com/SenaProjetos//commit/543e242156e37d6b4dc2eb2b7d591ce92778ab7a))
* **clientes:** filtros de segmento/classificacao, form em abas e contatos inline (F1.11) ([a8f3c3d](https://github.com/SenaProjetos//commit/a8f3c3d624df647ebd9d5d54b09510a67f39f4cd))
* **clientes:** fusao de duplicatas com auditoria (F1.14) ([e0eb9f4](https://github.com/SenaProjetos//commit/e0eb9f40c56bf260da70868b7624f5f3c7a9693a))
* **clientes:** soft delete em Cliente com filtro automatico (F1.17) ([a4f7ab6](https://github.com/SenaProjetos//commit/a4f7ab6efb39b69486889dfc4c22286f4959aa35))
* **comercial:** arquivo central de rotulos pt-BR dos enums do CRM (F1.4) ([d2b8d64](https://github.com/SenaProjetos//commit/d2b8d6434565dcf4a26adfd1e1e1e05cecaff232))
* **comercial:** campos comerciais no Cliente (F1.8) ([f9f120b](https://github.com/SenaProjetos//commit/f9f120b4b3facb44025047c6a62e5901449fc604))
* **comercial:** catalogos e enums do CRM (F1.5) ([97a0ecb](https://github.com/SenaProjetos//commit/97a0ecba4cd9f8a9f3386899dbedfbde7d0f1d01))
* **comercial:** checagem de LGPD centralizada em lgpd.ts (F1.10) ([02bc217](https://github.com/SenaProjetos//commit/02bc217792405e940ff748c4aa76d6a287916d46))
* **comercial:** CRUD de parceiros + selecao por lista no lead (F1.23b) ([4f57b25](https://github.com/SenaProjetos//commit/4f57b252381c20f51e57c10a5f6641dbd143d9c5))
* **comercial:** ItemTabelaPreco.disciplina vira FK do catalogo (F1.20) ([2416318](https://github.com/SenaProjetos//commit/241631843fdcd6150bf996e9d52033797ed73c46))
* **comercial:** Lead ganha atribuicao/origem/parceiro estruturados (F1.23 + F1.23a) ([ce8f96f](https://github.com/SenaProjetos//commit/ce8f96f28ddb419796fcc8f9b706223a1c449d98)), closes [#13](https://github.com/SenaProjetos/senahub/issues/13)
* **comercial:** LGPD e campos de CRM no contato do cliente (F1.9) ([73599d8](https://github.com/SenaProjetos//commit/73599d8548fdf477578187511c73216964ed467c))
* **comercial:** parametros configuraveis em ConfigSistema (F1.7) ([1c267c3](https://github.com/SenaProjetos//commit/1c267c32f357a48501c1e42fb01e67bdaa70bc88))
* **comercial:** primitivos de deduplicacao (F1.12) ([1da56be](https://github.com/SenaProjetos//commit/1da56bee6b98e9bd07cb808e863fb7ec92e87ab1))
* **comercial:** proposta pre-preenchida pela tabela de preco (F1.22) ([2ecab67](https://github.com/SenaProjetos//commit/2ecab67d313de5ffb6a1e2b5687e36c0edd7aae0))
* **comercial:** PropostaItem.disciplina vira FK do catalogo (F1.19) ([f5e5cb4](https://github.com/SenaProjetos//commit/f5e5cb47c7fff8fc146f8859d5f1eddd21019491))
* **comercial:** seed idempotente dos catalogos do CRM (F1.6) ([2645028](https://github.com/SenaProjetos//commit/2645028b643e2be8ed190e93c880436c011a749d))
* **comercial:** soft delete em Lead e ContatoCliente (F1.18) ([87e130e](https://github.com/SenaProjetos//commit/87e130e093f6294f62afb62090da3cf8ef7f3390))
* **documentos:** agrupar PDF e DWG no mesmo documento (F2-PR3, M4) ([0a3c361](https://github.com/SenaProjetos//commit/0a3c361fa92de9a0fcf5a3390805e689791b86df))
* **documentos:** colunas configuráveis na tabela (F2-PR10, item 8) ([d7fb7cd](https://github.com/SenaProjetos//commit/d7fb7cdbaebaef9f74889b98d42ea4eb8cc0ab30))
* **documentos:** dropzone nas pastas do cliente e aviso de nova versão (F1-PR8) ([c33e1b4](https://github.com/SenaProjetos//commit/c33e1b49364a33902f96954b54fb21e1501033e3))
* **documentos:** girar página e tela cheia no visualizador (F1-PR11) ([cf637de](https://github.com/SenaProjetos//commit/cf637de59aed9dd65bb371a6ad95c42d0de5f7fb))
* **documentos:** metadados do documento e catálogo de status (F2-PR5, M5+M6) ([1dedc04](https://github.com/SenaProjetos//commit/1dedc04836deeac2d96c8f974087c8d2d327133f))
* **documentos:** nível de revisão entre documento e arquivo (F2-PR1, M1+M2) ([c4d9d7c](https://github.com/SenaProjetos//commit/c4d9d7c0efa1c20154748047607c35a1b3a3a532))
* **documentos:** nova tela de documentos atrás de flag (Fase 1, PR1-PR7) ([cd4bcba](https://github.com/SenaProjetos//commit/cd4bcba4d53232682f04e44709da9ae53def2cf8))
* **documentos:** reconciliar uploads sem documento lógico (F2-PR2, M3) ([8ab7caf](https://github.com/SenaProjetos//commit/8ab7caf5da5b9d193b59b6425688b8a8635264f7))
* **documentos:** resolver a cadeia de merge e gravar a revisão no upload (F2-PR4) ([5b485d4](https://github.com/SenaProjetos//commit/5b485d443f9d8324bf9fc10ac886a377ee927f84))
* **inputs:** link do cliente ganha revogacao, validade e aviso de preenchimento ([daa7b18](https://github.com/SenaProjetos//commit/daa7b18648ca0c9ee44d003dc93302b12bd69a46))
* **permissoes:** catalogar exclusão e renomeação de arquivos (F1-PR9) ([609f8cd](https://github.com/SenaProjetos//commit/609f8cd58f7d5bbe2860fca96bc72d3648ea73f9))
* **projetos:** aprovacao de disciplina deixa de ser um beco sem saida ([5724bc2](https://github.com/SenaProjetos//commit/5724bc256149da2407937e01c3354cad3578b27b))


### 🐛 Correções

* **certidoes:** retorno de toast dentro de startTransition (TS2345) ([4ff47c2](https://github.com/SenaProjetos//commit/4ff47c2bf8bf1ff3836fe9e6e4f237aeef90989c))
* **comercial:** trava disciplina fora do catalogo no preenchimento (F1.22) ([52c0434](https://github.com/SenaProjetos//commit/52c04341f9369ef06d0a4c396a27fdd9066a4927))
* **crm:** passa tipo do cliente para normalizarNomeEmpresa em auditoria-crm.ts ([eda1216](https://github.com/SenaProjetos//commit/eda12165f948b309f00d61298b519fb2c72de0a5))
* **deploy:** corrige receita do ODA que travava a conversao de DWG ([13f8123](https://github.com/SenaProjetos//commit/13f8123ca097a79197c894bbfb4b639cd23bc215))
* **deploy:** deploy automatico registra a saida do git status ao abortar ([745a9c2](https://github.com/SenaProjetos//commit/745a9c2ad1ae92fefb91767aae8be9fa6df5b34a))
* **deploy:** deploy confere o branch do checkout antes de publicar ([a18272d](https://github.com/SenaProjetos//commit/a18272d2b6487ab14c9be8b9236ca105460522f4))
* **deploy:** horario padrao do deploy automatico sai de 03:30 para 04:00 ([f8c655b](https://github.com/SenaProjetos//commit/f8c655b84a29dc652b9a8a6eefba52077c3c280c))
* **documentos:** página fora do range e trilha duplicada (achados ao rodar) ([181836f](https://github.com/SenaProjetos//commit/181836f0bfc550f93863d8996fdf1d9e5726104e))
* **financeiro:** impede pagamento de projetista com valor zerado ([b31487f](https://github.com/SenaProjetos//commit/b31487ffc5025e48beb1193f628adbc5acb9873f))
* **tarefas:** apontamento para de quebrar quando o item de checklist some ([68739bd](https://github.com/SenaProjetos//commit/68739bd2b2775e9ddc055d7e29c8705f55a1c700))
* **uploads:** arquivo na lixeira deixa de vazar em visualizar, comparar e zip ([bcd482c](https://github.com/SenaProjetos//commit/bcd482cdd2816fefb407a40ca0f90119553f5340))


### ⚡ Performance

* **documentos:** paginar a listagem no banco e adicionar skeleton (F1-PR10) ([d68429e](https://github.com/SenaProjetos//commit/d68429efb5af2515509fe41ee40c74ef90bd7988))


### ♻️ Refatorações

* **comercial:** extrai etapaEhPerdido para status.ts testado (F1.1) ([80ac5d8](https://github.com/SenaProjetos//commit/80ac5d8a1fb82471d10e5e030124d9b4bf7a5c9f))
* **comercial:** extrai formatarNumeroProposta para numeracao.ts (F1.2) ([0924430](https://github.com/SenaProjetos//commit/092443061da0d25b7879634e003c2bc345a78be7))
* **comercial:** extrai service.ts com teste de caracterizacao do aceite (F1.3) ([a7498ee](https://github.com/SenaProjetos//commit/a7498eecb665d9fb1cc9b4ae926f83ea59a19baa))
* **comercial:** remove Oportunidade code (F1.24) ([768fd4a](https://github.com/SenaProjetos//commit/768fd4a689854963461ac4a168f7bd1ef7ced5ba))

## [1.10.0](https://github.com/SenaProjetos//compare/v1.9.0...v1.10.0) (2026-08-09)


### ✨ Funcionalidades

* **rh:** jornada passa a ser chaveada por contratacao, nao por papel ([42db539](https://github.com/SenaProjetos//commit/42db5392ac565aca9ebfb1e8a47aba62d68f2233))

## [1.9.0](https://github.com/SenaProjetos//compare/v1.8.1...v1.9.0) (2026-08-09)


### ✨ Funcionalidades

* **acesso:** can() passa a resolver pelo motor de Perfil de acesso ([8530d2f](https://github.com/SenaProjetos//commit/8530d2f93ad215257be75aebeaa8760bf57510e9))
* **acesso:** carregamento em lote das permissoes efetivas ([638d21d](https://github.com/SenaProjetos//commit/638d21d9652ba837330aa1907da63997ec1a8d33))
* **acesso:** escopo de dados sai do codigo e entra no motor de perfil ([414ed95](https://github.com/SenaProjetos//commit/414ed9557e75a3663207037de5664eec5597903d))
* **nav:** menu deixa de depender de roles[] e passa a permissao + tipo ([dba185f](https://github.com/SenaProjetos//commit/dba185f655e231057d5474ab45e896da98e65655))
* **ponto:** registrarBatida restrito a quem tem jornada controlada ([2a1abcc](https://github.com/SenaProjetos//commit/2a1abccf1dadc2e6b5517bd3762c561303de6f75))
* **projetos:** gestao ve o "Meu trabalho" de qualquer pessoa ([2375c25](https://github.com/SenaProjetos//commit/2375c25e0017359725a1e729fa03c0558ee9d4a2))


### ♻️ Refatorações

* **acesso:** can() passa a receber o sujeito, nao o papel ([4b8d259](https://github.com/SenaProjetos//commit/4b8d2593ce8ea68b04a1f7024188803d0b5171d8))

## [1.8.1](https://github.com/SenaProjetos//compare/v1.8.0...v1.8.1) (2026-08-09)


### 🐛 Correções

* **acesso:** linha final do gate dizia "zero ganhos" logo apos listar 5 ([9024f7d](https://github.com/SenaProjetos//commit/9024f7d59ebd61d7c03429dbb144ada0466c17fc))

## [1.8.0](https://github.com/SenaProjetos//compare/v1.7.0...v1.8.0) (2026-08-09)


### ✨ Funcionalidades

* **acesso:** allowlist versionada do gate de equivalencia ([4709d3d](https://github.com/SenaProjetos//commit/4709d3d811cc764c441c11235828b0258772c029))


### 🐛 Correções

* **acesso:** mensagem do gate afirmava diagnostico em vez de reportar medicao ([9002e84](https://github.com/SenaProjetos//commit/9002e8489c7adc370ff798189c584b6532566f34))

## [1.7.0](https://github.com/SenaProjetos//compare/v1.6.0...v1.7.0) (2026-08-09)


### ✨ Funcionalidades

* **acesso:** piso de socio passa a ser so de leitura ([de4e79d](https://github.com/SenaProjetos//commit/de4e79d68b911e1a54aa31aafee8038cedcc05ea))


### 🐛 Correções

* **acesso:** gate media so um dos dois caminhos de autorizacao ([30d014f](https://github.com/SenaProjetos//commit/30d014f1bfd14970497aeccb65d98148c120f730))
* **acesso:** poda so encosta em par que o catalogo conhece; runbook atualizado ([1190b1d](https://github.com/SenaProjetos//commit/1190b1d05dbb13eb0bebb84777e6327735cb244d))
* **vinculo:** socio que fatura pela propria PJ nao vira pro-labore ([b8c8668](https://github.com/SenaProjetos//commit/b8c86684a0825133bbe500a243daee62fb51663b))

## [1.6.0](https://github.com/SenaProjetos//compare/v1.5.0...v1.6.0) (2026-08-09)


### ✨ Funcionalidades

* **acesso:** arnes de audiencia — o gate que faltava para a Onda D ([29c7c94](https://github.com/SenaProjetos//commit/29c7c9473fd2be0f63c544486c2b902fc95e1745))
* **acesso:** baseline versionada de audiencia para a Onda D medir contra ([1610f2d](https://github.com/SenaProjetos//commit/1610f2d208e3fdd38fe2678a0994d92cbf779cb9))
* **apontamentos:** estados intermediarios, prazo, referencias e novidades entre revisoes ([45caf64](https://github.com/SenaProjetos//commit/45caf64ecfaa65512859fe0246594e36cdaad3f9))
* **apontamentos:** revisao ancorada em documento, marcacoes vetoriais, medicao calibrada e diff entre revisoes ([8d1b410](https://github.com/SenaProjetos//commit/8d1b410ad3448aac210052d74275f83022940f21))
* **arquivos:** ARTs do projeto no explorador e no link publico ([7ce162b](https://github.com/SenaProjetos//commit/7ce162ba4124bc54ae0a26179dbd33f5ca045318))
* **arquivos:** completa pasta Base Arquitetonica (origem no Documento) ([01a6ed5](https://github.com/SenaProjetos//commit/01a6ed5d819bfecaf1bb9ede3649baa70c71283f))
* **arquivos:** solicitacao de exclusao com justificativa e decisao do admin ([261f264](https://github.com/SenaProjetos//commit/261f26449e7a3abc4e2543a8c814b6d67133f141))
* **auth:** estende sessão pra 7 dias e revoga outros devices na troca de senha ([d6eb527](https://github.com/SenaProjetos//commit/d6eb52793588b93c9648f3ecb7bbb635f59b4917))
* **backup:** restauração de banco e backup dos arquivos ([d27e270](https://github.com/SenaProjetos//commit/d27e27027790f3d70d3d7ad1bf086fbc0def3577))
* **certidoes:** separa modulo de certidoes com versionamento real, download e link publico ([6d5e80e](https://github.com/SenaProjetos//commit/6d5e80ec3b974f8850a3b95f5a1479ee4c5499eb))
* **coordenacao:** clash por malha, multifiltro por Pset e vistas renomeáveis ([012bb01](https://github.com/SenaProjetos//commit/012bb01f709b3fd5d80d70ee3c36bd94500bab57)), closes [#0](https://github.com/SenaProjetos/senahub/issues/0) [#1](https://github.com/SenaProjetos/senahub/issues/1) [#3](https://github.com/SenaProjetos/senahub/issues/3) [#7](https://github.com/SenaProjetos/senahub/issues/7)
* **coordenacao:** FK em projetoId/disciplinaId do apontamento ([d9257fc](https://github.com/SenaProjetos//commit/d9257fc9d9117c450489a8935662cff5241e8b6a))
* **custos:** banco de composições, insumos e importador SINAPI ([3bd05d9](https://github.com/SenaProjetos//commit/3bd05d9cf520d0a936e7ffcd205183ecdef0b295))
* **custos:** busca de banco integrada + item de insumo direto no orçamento ([1f41e48](https://github.com/SenaProjetos//commit/1f41e4864e8afbdd4776ea0a22ab84b5eef87b35))
* **custos:** busca em tempo real, vínculo na raiz, criação inline de insumo/composição ([7020ed8](https://github.com/SenaProjetos//commit/7020ed87a96e177dc6ba7dd1e071fd1c82300e1e))
* **custos:** detecta mês de referência do SINAPI e limpa upload abandonado ([68b8580](https://github.com/SenaProjetos//commit/68b8580643cfef2be19fdfe8aaf40206b65a65f8))
* **custos:** fundação do módulo de engenharia de custos ([9c0c2d5](https://github.com/SenaProjetos//commit/9c0c2d5986bb696de221a0ba788a3d5b90830423))
* **custos:** planilha orçamentária com árvore, composição e export ([0223f85](https://github.com/SenaProjetos//commit/0223f854a7f1b02d570dcea316edf3aab58217db))
* **custos:** planilha orçamentária com colunas Item/Código/Banco separadas ([5541fe9](https://github.com/SenaProjetos//commit/5541fe9ef8fc23f7cc0ebd89aa34092aafa88b0b))
* **custos:** quantitativos com rastro à fonte e vínculo BIM ([c739a03](https://github.com/SenaProjetos//commit/c739a03c0289e4f156c4b6f9616fb69e3e2e8dfe))
* **custos:** RFQ, propostas, comparador e histórico de preços ([13ff95c](https://github.com/SenaProjetos//commit/13ff95caa40935315f3e9727692ca96672510cbc))
* **engenharia:** biblioteca de referências técnicas (artigo/livro/nota/outro) ([9eaa289](https://github.com/SenaProjetos//commit/9eaa2899bd934a62d3cc3d5d07edddd69d0418f5))
* **ferramentas:** cabecalho tecnico (ART/CREA) e assinaturas opcionais no memorial ([90c28e2](https://github.com/SenaProjetos//commit/90c28e2b8541343de747a37a1526f2229253d1f2))
* **ferramentas:** diagrama de tensoes no solo no memorial da sapata excentrica ([f056f59](https://github.com/SenaProjetos//commit/f056f59de0ab17a20d128d740e280db7c9435d6b))
* **ferramentas:** engine de recalque de fundacao rasa (4 modos) ([a459bcd](https://github.com/SenaProjetos//commit/a459bcd487cdd05747f853d6d8a1d3e6337ffd48))
* **ferramentas:** integra recalque-fundacao (registry/service/savefile/UI) ([c7fcefa](https://github.com/SenaProjetos//commit/c7fcefa69f2856b9c3cf53eb48d1b18a17d4fec2))
* **ferramentas:** sapata por SPT (Alonso) com verificacao de bulbo ([c422ea4](https://github.com/SenaProjetos//commit/c422ea41f86b8a013ac35344cf0ebf88421ec27e))
* **ferramentas:** selecao de ART e responsavel tecnico no memorial ([1ecc3b6](https://github.com/SenaProjetos//commit/1ecc3b6962aa090451c594d9108b053b9589d6ed))
* **ferramentas:** suporte a imagem/SVG na memoria de calculo (HTML/PDF) ([bf06d31](https://github.com/SenaProjetos//commit/bf06d318da6a5fc3f66a9747e385d4aaf0cab21c))
* **licitacoes:** alertas de habilitação e vencimento de contrato ([2694c6a](https://github.com/SenaProjetos//commit/2694c6aac45aec4e1b4ef70bbdeae72845120fb6))
* **notificacoes:** agrupa avisos repetidos no sino ([558caba](https://github.com/SenaProjetos//commit/558cabafb47408949ec810264fb68d85954bfe47))
* **ponto:** relogio da jornada no header com atalhos rapidos ([9bc032f](https://github.com/SenaProjetos//commit/9bc032fd6007b03174e29852de38ca81b606a4d4))
* **ponto:** separa apontamento de horas do controle de jornada (Onda B) ([1212ca2](https://github.com/SenaProjetos//commit/1212ca2301d2d675cd81c437f9df44875a268c15))
* **projetos:** cadastro de ARTs do projeto com versionamento ([8827fba](https://github.com/SenaProjetos//commit/8827fba5c2a3ccc9dc3fea41a2d1fc1f1b6b01ef))
* **rh:** amplia cadastro do colaborador — contas 1:N, cargo/depto por catalogo, historico contratual, dependentes e completude ([23e5e89](https://github.com/SenaProjetos//commit/23e5e89c47c4138fa19adf2f69c50aa5060d567a))
* **rh:** materializa EscalaUsuario pra todo interno ativo (Onda E, passo 2) ([e548932](https://github.com/SenaProjetos//commit/e5489320b87baadc221946e95ab803f4218d7ee0))
* **rh:** registro profissional (CREA/CAU) no cadastro do usuario ([d8d4e1a](https://github.com/SenaProjetos//commit/d8d4e1af483a3e61d2c61f2fbdd2f77d46a33e43))
* **usuarios:** Fase 0 -- Vinculo + Setor + Contratacao (cache) + Meu acesso ([c0167d0](https://github.com/SenaProjetos//commit/c0167d070cf8665c89808ba609dc52aa367aed14))
* **usuarios:** Onda A -- motor de Perfil de acesso (PerfilAcesso/PermissaoPerfil/PermissaoUsuario) ([804bc37](https://github.com/SenaProjetos//commit/804bc370106f383911695225873341152752d070))
* **usuarios:** Onda B parcial -- perfis semente + backfill + piso de socio via override ([83476f7](https://github.com/SenaProjetos//commit/83476f78dd2e48a1baa551113e2f58d0ce646181))
* **usuarios:** Onda C -- CRUD de Perfis, overrides, wizard cria Vinculo, botao Suporte ([009a05a](https://github.com/SenaProjetos//commit/009a05a997f9ce8356da1004616cc5f4ae40275e))


### 🐛 Correções

* **acesso:** gate de equivalencia aprovava o conjunto vazio; ensaio contra dado de producao ([0026435](https://github.com/SenaProjetos//commit/00264354c37646e1d137d7755b41ad24bebdc80e))
* **anexos:** remove target=_blank de downloads forcados ([a699b3a](https://github.com/SenaProjetos//commit/a699b3ad55f9026518a6dad857f29507f4db4e17))
* **api:** tira /api do middleware (teto de 10 MB) ([49a3ef5](https://github.com/SenaProjetos//commit/49a3ef568f40120cd2c9503d602f96debdb75cb9))
* **arquivos:** concordância de "disponível/disponíveis" na view pública ([900e67e](https://github.com/SenaProjetos//commit/900e67e7d2ba160a774cab5d15f804fdad3baef2))
* **build:** eleva o heap do type-check para nao estourar no next build ([9fad6a2](https://github.com/SenaProjetos//commit/9fad6a2fa6d66940129160c7b29a2e3022c4eb5f))
* **coordenacao:** tooltip explica diferença entre fechar e descartar apontamento ([43d51da](https://github.com/SenaProjetos//commit/43d51daae837a8a703cbefa58d1b675e261d4c10))
* **custos:** fornecedor de obra exige UF/categoria e mostra CPF×CNPJ ([811efd8](https://github.com/SenaProjetos//commit/811efd8f722e29e664872e7f7f5ec2d0067a02c0))
* **dashboard:** rótulos do eixo X sem sobreposição + histórico de clima emocional ([0e3b7ac](https://github.com/SenaProjetos//commit/0e3b7acb1b9ba094202aa6493b6a6b0e93e9ce13))
* **ferramentas:** fator de alivio parcial (default 50%) na viga de equilibrio ([648dd62](https://github.com/SenaProjetos//commit/648dd62638258a54b703e1c06e656e8fc4f2b5ef))
* **notificacoes:** badge do sino conta ate 99+ ([3b3821f](https://github.com/SenaProjetos//commit/3b3821fb65e480a8ee322c1ea172f9fa60b66a26))
* **perfis:** overrides de permissão gateiam por `usuarios:gerir` ([d8efc4d](https://github.com/SenaProjetos//commit/d8efc4d2f430c60d9188ee27aa8971d5c7547628))
* **perfis:** remove export de constante em arquivo "use server" ([7c444b1](https://github.com/SenaProjetos//commit/7c444b1a96b5e59ddfb91de010aeddc51f2d5687))
* **permissoes:** alinha a matriz semente do coordenador com a matriz real ([a55e9e9](https://github.com/SenaProjetos//commit/a55e9e994cf566745c51caaf4e3754addd78591e))
* **ponto:** apura banco de horas só dentro do vínculo ([a3e37c5](https://github.com/SenaProjetos//commit/a3e37c51dd1c48c4b4aa9275ee1afecbd59ac0f5))
* **projetos:** gate de fluxo de aprovação passa a ser por disciplina ([bcff24f](https://github.com/SenaProjetos//commit/bcff24fdfc0ffb44e133897474d9686cf2dbcb39))
* **rh:** corrige largura dos inputs de hora na grade de escalas ([637d0b0](https://github.com/SenaProjetos//commit/637d0b028c634dbd8bd47b067c239c12a780250a))
* **rh:** encargos com 2 casas e sem coluna morta no INSS ([2d3e0f2](https://github.com/SenaProjetos//commit/2d3e0f239198463145d28a7a1497a472fea3902a))
* **rh:** jornada legal de estagio, INSS indevido e gates de ponto/ferias ([61b8342](https://github.com/SenaProjetos//commit/61b834285025be1fe9188a84fbcf431fa26fabd5))
* **rh:** Pessoa 360 só consulta o domínio que o observador pode ver ([c356983](https://github.com/SenaProjetos//commit/c356983d4b11ab9c5a5fa16f50c4828692ae347d))
* **rh:** sempre exibir nome completo na Pessoa 360 ([6cb3307](https://github.com/SenaProjetos//commit/6cb33077405c818389cc8bd5c6aa6b7fd9105499))
* **usuarios:** Coordenador perde escopo global (SS9.7 resolvido) ([8c668e6](https://github.com/SenaProjetos//commit/8c668e6fbb30be8e8f3bc87ffba1517621365082))


### ♻️ Refatorações

* **custos:** remove regime tributário do orçamento ([52a599d](https://github.com/SenaProjetos//commit/52a599db17e774d7f19da53acd0bb620f6e86d4e))
* **custos:** separa fornecedor de obra do fornecedor do financeiro ([b66c92b](https://github.com/SenaProjetos//commit/b66c92b1be14e5b5b98ff6a7be036b2507f3026e))
* **ferramentas:** extrai perfil de SPT compartilhado (spt-shared) ([2596303](https://github.com/SenaProjetos//commit/25963035a43e9b7824649820e91be006684d9c7f))
* **usuarios:** renomeia o perfil Supervisor para Coordenador ([8fd2f6f](https://github.com/SenaProjetos//commit/8fd2f6f8dd0e44565cdcaabe60ba471fe8c7ad40))

## [1.5.0](https://github.com/SenaProjetos//compare/v1.4.0...v1.5.0) (2026-07-24)


### ✨ Funcionalidades

* **arquivos:** aprovação em lote de arquivos selecionados ([eb460be](https://github.com/SenaProjetos//commit/eb460bebf9551ff5ad334d0adf61129ebc37d14d))
* **comercial:** anexos no lead e observação em caixa maior ([9d9e7af](https://github.com/SenaProjetos//commit/9d9e7afc73fb8621a96aae50220bcbbbf7c2d5c9))
* **configuracoes:** variáveis de e-mail visíveis e clicáveis no editor ([4c4df84](https://github.com/SenaProjetos//commit/4c4df8483d3256f374adc2319b0ca44f6edd7eec))
* **coordenacao:** comparação de versões (model diff) por IfcGuid ([#4](https://github.com/SenaProjetos/senahub/issues/4)) ([14f1048](https://github.com/SenaProjetos//commit/14f1048b56ff59ad7d209805382c2f8748c86a9d))
* **coordenacao:** detecção de conflitos (clash) + relatório com imagem ([#1](https://github.com/SenaProjetos/senahub/issues/1)) ([c5d76cc](https://github.com/SenaProjetos//commit/c5d76ccb70c8a088d04e788c453a95247e64a3cf))
* **coordenacao:** georreferenciamento IFC (IfcMapConversion) ([#9](https://github.com/SenaProjetos/senahub/issues/9)) ([ea4c8a2](https://github.com/SenaProjetos//commit/ea4c8a2febf5ad83a8c4c1af15daeb79cf866914))
* **coordenacao:** importação de BCF (round-trip) ([#3](https://github.com/SenaProjetos/senahub/issues/3)) ([c8f72e6](https://github.com/SenaProjetos//commit/c8f72e69c9ca0f7b92688b4cba6e3f8dea775782))
* **dwg:** visualizador web de arquivos DWG ([8f0dfd4](https://github.com/SenaProjetos//commit/8f0dfd4074cc9d78d4120699c3f962862eb9d0c7))
* **notificacoes:** página "Ver tudo" com todas as notificações ([b0dc004](https://github.com/SenaProjetos//commit/b0dc0046f02e164860d53c94c4492091207f2c68))
* **projetos,financeiro,notificacoes:** decisões do blueprint de processos ([81550a8](https://github.com/SenaProjetos//commit/81550a8c5cc151a8f13473298e6362cb81489f0a))
* **projetos:** enviar link do projeto por e-mail + convite de cadastro ([99eeb8a](https://github.com/SenaProjetos//commit/99eeb8a575f562e2cb6a1d4ff5a4c3b8b8825d79))
* **projetos:** estrutura de pastas por tipo (aprovação/laudo), aprovação em 2 etapas e pastas personalizadas ([4c7f313](https://github.com/SenaProjetos//commit/4c7f3132be9b4f279672cd493b3d0d3a82dcfbbe))
* **projetos:** validar prancha no visualizador, abas vazias e config por projeto ([3a193e9](https://github.com/SenaProjetos//commit/3a193e9b7758b810d7a35823569370e45fe57efd))


### 🐛 Correções

* **coordenacao:** corrige overlap de selects e vista salva desligando modelo ([5790f16](https://github.com/SenaProjetos//commit/5790f1629153ab7e630e2877dfe3270c9dab6049))
* **coordenacao:** destacar sem efeito, IFC explodindo, medição sem XYZ, sem snap ([9528804](https://github.com/SenaProjetos//commit/9528804adb0f151997371d45eb62f077a4d2dbb6))
* **coordenacao:** reorganiza UI do viewer + corrige duplicação no diff ([2f5386f](https://github.com/SenaProjetos//commit/2f5386ffa38938a6fbbfe527f35b47345ac30b9d))
* **coordenacao:** seleção de elemento não fecha mais o painel Apontamentos ([98d3b43](https://github.com/SenaProjetos//commit/98d3b43aef16c5739dc1390f7d0e50429309baed))
* **ponto,configuracoes:** melhora atalhos de navegação em listas ([93b9946](https://github.com/SenaProjetos//commit/93b9946568af8ceb94b43d23b72704281d3e368e))
* **projetos:** placeholder no seletor de pacote/pasta antes de escolher a disciplina ([b54ccca](https://github.com/SenaProjetos//commit/b54ccca183167f9e80f45314ec3e64c2b6647f17))
* **ui:** impedir blowout do grid no DialogContent ([011248e](https://github.com/SenaProjetos//commit/011248e21714112cbffeb1787cf72a2b7348b387))

## [1.4.0](https://github.com/SenaProjetos//compare/v1.3.0...v1.4.0) (2026-07-22)


### ✨ Funcionalidades

* **comercial:** criar proposta direto do lead ([8ad0ff4](https://github.com/SenaProjetos//commit/8ad0ff4d052e37163c45a0b0d1ee676a54e7f9bc))
* **coordenacao:** Filtros ([#5](https://github.com/SenaProjetos/senahub/issues/5)) e Dashboard ([#8](https://github.com/SenaProjetos/senahub/issues/8)) de apontamentos ([9209c9c](https://github.com/SenaProjetos//commit/9209c9c165fed6c0075d15b53629dd1a18efbf0d))
* **coordenacao:** markup 2D no snapshot de apontamentos ([#7](https://github.com/SenaProjetos/senahub/issues/7)) ([81846c8](https://github.com/SenaProjetos//commit/81846c8f81f58197c49333df833ff4765d8764bc))
* **coordenacao:** Onda 0 (índice), Medição ([#2](https://github.com/SenaProjetos/senahub/issues/2)), Vistas salvas ([#6](https://github.com/SenaProjetos/senahub/issues/6)), Realinhamento IFC + Recebidos ([4541513](https://github.com/SenaProjetos//commit/4541513452c5ab5ec46dd20e83b824b6043f2d3b)), closes [#5](https://github.com/SenaProjetos/senahub/issues/5) [#8](https://github.com/SenaProjetos/senahub/issues/8) [#7](https://github.com/SenaProjetos/senahub/issues/7)
* **projetos:** histórico completo de todas as ações da aba de projetos ([bfa5a31](https://github.com/SenaProjetos//commit/bfa5a31bddb89471eb6e50d5c89da57e8657fe98))
* **projetos:** link público de arquivos (ver e baixar) ([39165a4](https://github.com/SenaProjetos//commit/39165a45b35c015dad8c450bcebe5e277bc9c49a))


### 🐛 Correções

* **deploy:** rodar db:seed nos fluxos de deploy do gerenciador ([85543d2](https://github.com/SenaProjetos//commit/85543d2b02762547f889d081978c09fa0cc2870f))
* **ponto:** esconder horas devidas/extras/saldo para não-CLT ([0f4bfc4](https://github.com/SenaProjetos//commit/0f4bfc4b71aa22dc5e60aec1b39d6dc411a9545f))
* **projetos:** corrigir largura do preview de PDF nos arquivos ([6f2e77d](https://github.com/SenaProjetos//commit/6f2e77d5c36ac7ee27070d553854b5cf72eedf38))
* **projetos:** projetista responsável muda status/revisão da disciplina ([f25c70a](https://github.com/SenaProjetos//commit/f25c70a719d0088ad3b1900b7ec1b31568cc6f70))


### ♻️ Refatorações

* **uploads:** extrair estrutura de pastas e exclusão em lote ([b71dd6b](https://github.com/SenaProjetos//commit/b71dd6b0bba294a260be4a277c69f263d20f678e))

## [1.3.0](https://github.com/SenaProjetos//compare/v1.2.1...v1.3.0) (2026-07-20)


### ✨ Funcionalidades

* **chat:** anexos até 500 MB com upload chunked e barra de progresso ([44cac39](https://github.com/SenaProjetos//commit/44cac399c916e783e1d44ebbf876216008d85606))
* **disciplinas:** amplia catálogo pré-criado com novas disciplinas e ícones ([27feb74](https://github.com/SenaProjetos//commit/27feb7465e05036a2fc20bbb43e8f02cc504cbe2))
* **disciplinas:** numeração-base no catálogo e nomenclatura por bloco ([91396c1](https://github.com/SenaProjetos//commit/91396c182f83386f32d75dacac267f81e8f430ea))
* **ferias:** espelho, agenda, regra CLT e dupla aprovação ([1dcee0f](https://github.com/SenaProjetos//commit/1dcee0f0c4d9b5a8c0abc2b1508ce3a37d485da9))
* **suporte:** anexo de imagem/vídeo ao abrir ticket ([ef8faf0](https://github.com/SenaProjetos//commit/ef8faf05d22338d0518d8d9d12280fb4f1e0c59f))


### 🐛 Correções

* **avisos:** rolagem no modal para manter botão de confirmação visível ([0509610](https://github.com/SenaProjetos//commit/0509610c304a90520bb1e42ef436bfc7196cc12b))
* **ponto:** avisos só em dia útil (pula feriado, folga e férias) ([6f314d6](https://github.com/SenaProjetos//commit/6f314d6c11561bae21c8954c73a4f05ea6a5d332))

## [1.2.1](https://github.com/SenaProjetos//compare/v1.2.0...v1.2.1) (2026-07-16)


### 🐛 Correções

* **uploads:** exclui rotas de upload do middleware (teto 10 MB do Next 15.5) ([cb3327d](https://github.com/SenaProjetos//commit/cb3327d35b9e6381c4704f7c9008bda2dba744ec))

## [1.2.0](https://github.com/SenaProjetos//compare/v1.1.0...v1.2.0) (2026-07-16)


### ✨ Funcionalidades

* **arquivos:** Diretório /arquivos + Painel de Aprovações + permissão por disciplina ([3b6cb3f](https://github.com/SenaProjetos//commit/3b6cb3ff0d8dd3218ff6b5ba575086a9687f2ac0))
* **arquivos:** histórico de versões com acordeão ver/baixar/excluir ([525b8ec](https://github.com/SenaProjetos//commit/525b8ecf5b8d924b74436fc2243552dbb95e07c1))
* **chat,tarefas,documentos:** regras de reação, movimentação e exclusão + limite char 4000 ([1c53c4d](https://github.com/SenaProjetos//commit/1c53c4d91943eca3395e15ce323a8d189c89e955)), closes [#2](https://github.com/SenaProjetos/senahub/issues/2) [#3](https://github.com/SenaProjetos/senahub/issues/3) [#4](https://github.com/SenaProjetos/senahub/issues/4) [#7](https://github.com/SenaProjetos/senahub/issues/7)
* **chat:** editor de imagem com zoom, pan e janela maior; desativa texto ([05a35ed](https://github.com/SenaProjetos//commit/05a35edd21b37299c2ec86f399862645aedfd163))
* **chat:** editor de imagem no anexo (cortar, girar, desenhar, texto) ([13e7c76](https://github.com/SenaProjetos//commit/13e7c768c3ae3aecf4c970e56a07e2550eba477b))
* **chat:** editor rico, gestos mobile, referências, anexo de projeto e agendamento ([a0beea5](https://github.com/SenaProjetos//commit/a0beea5ab5013f178c253b7b5f87640b587b300f))
* **chat:** lightbox com zoom, mutar canal de projeto e recibos de mensagem ([d7eba15](https://github.com/SenaProjetos//commit/d7eba1501babb6f18a24af47f3c1836e21e6aa4c))
* **coordenacao:** barra de progresso e erros acionaveis na conversao IFC ([a6ebd3a](https://github.com/SenaProjetos//commit/a6ebd3a2dc5a3e23a845b49da454cccc4a822a9a))
* **coordenacao:** compatibilizacao BIM com viewer IFC federado e export BCF ([c3f8d36](https://github.com/SenaProjetos//commit/c3f8d36f1726f9a9f8261090ce5f49ab70f595a9))
* **coordenacao:** destaque por disciplina, pin ancorado e atalho no checklist ([ee10a49](https://github.com/SenaProjetos//commit/ee10a4991762d0f1bb535313615ffbe88eb300bf))
* **coordenacao:** renomear aba, upload com progresso, listas colapsaveis e selecionar todos ([84e1c59](https://github.com/SenaProjetos//commit/84e1c5971724f1d810f1249e4fbcfe7730ecfb3d))
* **deploy:** adiciona IniciarTodos/PararTodos/ReiniciarApp/ReiniciarTunel ao dispatch do ps1 ([647a2cb](https://github.com/SenaProjetos//commit/647a2cbca92217ebb00d7b6cbb4dc7f07356f335))
* **deploy:** automatiza deploy noturno via Windows Task Scheduler ([c075e54](https://github.com/SenaProjetos//commit/c075e5490afab236034e2696ffd350ec86f218b4))
* **deploy:** menu de gerenciamento do servidor (gerenciar-servidor.bat) ([4faebd5](https://github.com/SenaProjetos//commit/4faebd59ffa957087e041c9dc8dc2e1b3f78c6f4))
* **documentos:** compartilhar arquivo do Geral em Recebidos sem duplicar ([1809c29](https://github.com/SenaProjetos//commit/1809c29ae9460c6364212eba8f387fe0d0e07870))
* **documentos:** pre-visualizacao de PDF em Recebidos e Geral (sem apontamentos) ([08d10c6](https://github.com/SenaProjetos//commit/08d10c65f74c0d667c91b9de75b7e5e597e18c6e))
* **engenharia:** Padrões Técnicos + Normas Catalogadas na Biblioteca técnica ([5e3174a](https://github.com/SenaProjetos//commit/5e3174a78554f1c9567b053ef6a2ce0688df5cd5))
* **gui:** EnvFileReader para ler .env (equivalente ao Get-EnvValue do ps1) ([e22962f](https://github.com/SenaProjetos//commit/e22962fbc20cae117ed4525da3bdfca7f9b6bbb4))
* **gui:** GitInfo - status do repo (branch/commit/ahead-behind/sujo) ([c960a93](https://github.com/SenaProjetos//commit/c960a93af3c519ab6170dfd26f0e2005c74443c5))
* **gui:** instalar-monitor-bandeja.ps1 - autostart do SenaHub Manager ao logon ([83f7fcd](https://github.com/SenaProjetos//commit/83f7fcd3e65c69cf5ab19460193f9f9bb1474699))
* **gui:** LogTailer - leitura incremental de logs ao vivo (FileSystemWatcher) ([9ab73cc](https://github.com/SenaProjetos//commit/9ab73cc4ab467c961921022f763b698b178e690c))
* **gui:** MainForm - aba Acoes (paridade com o menu do .bat) + ConfirmDialog ([68c2e0e](https://github.com/SenaProjetos//commit/68c2e0e3d1996b0a083eb55b0446ff39d2fcb262))
* **gui:** MainForm - aba Logs (tail ao vivo) e aba Git/Deploy ([e9aa3a3](https://github.com/SenaProjetos//commit/e9aa3a3dabe80396d17d2820ac0e5b20806ce631))
* **gui:** MainForm - aba Status e aba Processos ([56fd30f](https://github.com/SenaProjetos//commit/56fd30f0ca4a3e430128a58b86f3d87984231d90))
* **gui:** manifesto requireAdministrator + Program.cs com instancia unica (Mutex) ([1bb03a8](https://github.com/SenaProjetos//commit/1bb03a88d53a810e34f50a24ec4c762e0dbce164))
* **gui:** parser de menu-audit.log e de proxima execucao agendada ([6967ddd](https://github.com/SenaProjetos//commit/6967dddd92275ca95c72adcd88e112d4bdb56ba4))
* **gui:** PowerShellActionRunner + switch -Confirmar no .ps1 (chamada nao-interativa) ([090cfcc](https://github.com/SenaProjetos//commit/090cfcc9144fa88a1340e541e9561610d453d3f2))
* **gui:** ProcessoMonitor - lista processos/portas com CPU/memoria e encerra por PID ([bafebf2](https://github.com/SenaProjetos//commit/bafebf22f428b88983edca38a3f69c8ad5e50ddd))
* **gui:** scaffold do projeto SenaHubManager (WinForms) e testes (xUnit) ([2796dd9](https://github.com/SenaProjetos//commit/2796dd93ec8f99e4b9185dced0762e81b0c760be))
* **gui:** ServicoStatus - checagem de servicos/porta/URL/banco (equivalente ao Invoke-Status) ([0b2bd84](https://github.com/SenaProjetos//commit/0b2bd843c36827b1598d0aa3ac8dae41fbfe1b07))
* **gui:** TrayIconManager - icone na bandeja com cor de saude (verde/amarelo/vermelho) ([e9751a8](https://github.com/SenaProjetos//commit/e9751a8a87fc730c3e5504597dfb29b91d604053))
* **jobs:** purga diaria da lixeira e fila de mensagem agendada do chat ([52e62fa](https://github.com/SenaProjetos//commit/52e62fa1fd804dcb4a3b7092f94bda96ff547290))
* **notificacoes:** ativar push por dispositivo + supressao com janela focada ([0e202db](https://github.com/SenaProjetos//commit/0e202db87d0fa7a2f11420e913a182f5b12cda9e))
* **notificacoes:** avisos gerais com confirmacao + e-mails personalizaveis ([445875d](https://github.com/SenaProjetos//commit/445875d50ddfb3fc5ae4251213bd937a58e8a5bc))
* **ponto:** atalho do diario tambem na timeline de hoje (tela de registro) ([83e2e97](https://github.com/SenaProjetos//commit/83e2e974cbb7dd8ceea10a5fe56c1f6b21df634b))
* **ponto:** espelho mostra todos os ajustes do dia, nao so o ultimo ([d66bcdd](https://github.com/SenaProjetos//commit/d66bcddcbb6f2fef08fd5c2c855330cf21710eb2))
* **ponto:** mostra motivo e autor do ajuste no espelho de ponto ([8422ebb](https://github.com/SenaProjetos//commit/8422ebb9a408e1da16096d2655b79be977486ca2))
* **projetos,tarefas:** papel pre-preenchido na equipe + responsaveis em lista/busca ([2d2b65a](https://github.com/SenaProjetos//commit/2d2b65ad8e465d4c33bc3d863970856e01c5e44a)), closes [#5](https://github.com/SenaProjetos/senahub/issues/5) [#6](https://github.com/SenaProjetos/senahub/issues/6)
* **projetos:** atalhos do diario no card da disciplina e no ponto ([9a38083](https://github.com/SenaProjetos//commit/9a3808315223b43ca1a080329bcc921dac0003a4))
* **projetos:** backend do diario de projeto por disciplina ([c0c6c14](https://github.com/SenaProjetos//commit/c0c6c1429c9665e291dbf405a31c73988859ca69))
* **projetos:** UI do diario de projeto por disciplina ([7b9e10a](https://github.com/SenaProjetos//commit/7b9e10ae65e40ada6105a899de3252292dcfe766))
* **rh:** feriados com esfera + recorrência anual e separação CLT/Projetista no cadastro ([06f9a51](https://github.com/SenaProjetos//commit/06f9a512f7f5b85031af8e7ee030f816e1dc04b7))
* **rh:** ficha unica Pessoa 360 + criacao unificada de pessoas ([2729e9d](https://github.com/SenaProjetos//commit/2729e9d769e02e65d7f9057c7c31f7771727077d))
* **rh:** gate fino rh:cadastro/rh:folha + log de leitura na ficha (Fase 3) ([b257815](https://github.com/SenaProjetos//commit/b2578152d4e165e03c8074f7a66b7fd7344fb112))
* **rh:** minha-ficha (self-view da propria ficha) ([48dcf7c](https://github.com/SenaProjetos//commit/48dcf7cd18b64da1b8e41aa73080254bad728b62))
* **rh:** self-edit de cadastro com validacao do RH (Fase 4) ([e6a5deb](https://github.com/SenaProjetos//commit/e6a5deb68911f308cff1653208ecf95934e30df4))
* **rh:** unifica cadastro de funcionários na ficha única de Pessoas ([01038ed](https://github.com/SenaProjetos//commit/01038ed58a6c5592b3439bea40025a229a46c48e))
* **rh:** unifica self-service na Minha conta (ficha + preferências) ([58af926](https://github.com/SenaProjetos//commit/58af9260fb457e4012d3b92d4b77df5cb906a431))
* **uploads:** lixeira de arquivos com purga automatica ([59652f9](https://github.com/SenaProjetos//commit/59652f91f224b2b5cce09c8c7d10d21ac07292b5))
* **uploads:** upload em chunks p/ arquivos grandes (IFC) via Cloudflare ([9efa271](https://github.com/SenaProjetos//commit/9efa2719ba11549d8582d5c7b2a438c32afa6ec8))
* **ux:** espelho vira aba de Ponto e renomeia Documentos p/ Doc Studio ([4741b58](https://github.com/SenaProjetos//commit/4741b58d5815d21db5dad3a961f2b6762f4ebcd5))
* **ux:** onboarding guiado, ajuste da foto de perfil e imagem no Aviso Geral ([f2b68d5](https://github.com/SenaProjetos//commit/f2b68d590ed1d8da89444c59c0dd173af8f1da9e))


### 🐛 Correções

* **auth:** redirect de login usa APP_URL em vez do host interno do bind ([7b0809d](https://github.com/SenaProjetos//commit/7b0809d1309da36e2a82106278513d9a043b62d4))
* **coordenacao:** mensagem clara para abort do web-ifc + log cru no servidor ([c12f5c6](https://github.com/SenaProjetos//commit/c12f5c6de46904ebdae45d9472c3ab31dfc8408b))
* correcoes da revisao de codigo da branch (seguranca + consistencia) ([7f3ae36](https://github.com/SenaProjetos//commit/7f3ae3619b9ba91cfad659a711f5eb24bffca554))
* **datas:** corrige data exibida um dia antes em fusos atras de UTC ([ce4470e](https://github.com/SenaProjetos//commit/ce4470e4ab370fef395ac7dca184815699abe5af))
* **deploy:** aborta deploy automaticamente se backup falhar e -Confirmar for usado ([37471a8](https://github.com/SenaProjetos//commit/37471a82cb3ad0f968d3b02d35eb15e9686627bc))
* **deploy:** BOM no instalar-servico.ps1 e timeout do pg-boss no cold start ([8fd03b9](https://github.com/SenaProjetos//commit/8fd03b9f4f3b40e7e9ce024e19aeb80fdc71736c))
* **deploy:** ignora pasta logs/ (gerada em runtime pelo NSSM) ([45e84df](https://github.com/SenaProjetos//commit/45e84df5bf78e1563e16eb3c0e47e2c1812e3f16))
* **deploy:** para o SenaHub antes de npm ci/build no deploy completo ([b4dcaaa](https://github.com/SenaProjetos//commit/b4dcaaa81e390189011bcb5ef749dba04bacee23))
* **diario:** gate leitura do atalho a role interna + remove action morta ([2c81e9d](https://github.com/SenaProjetos//commit/2c81e9daa50aa1c8353bc1fe056b72d4764c21c6))
* **documentos:** esconde botao excluir p/ quem perdeu a permissao ([0890531](https://github.com/SenaProjetos//commit/0890531f2f3d71e0011b81f6d0618af7660fb4f0))
* **gui:** cacheia os icones da bandeja para nao vazar handle GDI a cada tick ([1d2e3eb](https://github.com/SenaProjetos//commit/1d2e3eb7b28dc1ea69da31163359fa8317a7256b))
* **gui:** confirm-typed nas acoes de servico destrutivas + texto do dialogo ([f31c802](https://github.com/SenaProjetos//commit/f31c8022377c2912348d21541c7111ccdb3f1fee))
* **mail:** usa "SenaHub" como nome de exibicao no remetente dos e-mails ([6a5f3f8](https://github.com/SenaProjetos//commit/6a5f3f80d95009dd11283ed228ab32f452cbe821))
* **ponto:** permitir encerrar jornada presa há mais de 16h ([1682435](https://github.com/SenaProjetos//commit/168243563aa0d0faeefd581ac168859df9d0022c))
* **projetos:** remove scroll horizontal no dialog de arquivos da disciplina ([e3ca4bc](https://github.com/SenaProjetos//commit/e3ca4bc6fdadf5b8ecfcab0bcd1d0e5b9223211e))
* **tarefas:** desabilita drag do card no client p/ quem não pode mover ([005abf4](https://github.com/SenaProjetos//commit/005abf407e8fdb214f43e5c6cd40e487134b545d))
* **uploads:** limite de tamanho do card de disciplina respeita o pacote ([8104557](https://github.com/SenaProjetos//commit/81045578e85fd476f59d2a9f98f313607f6c1a78))
* **uploads:** responsavel de disciplina baixa arquivos das demais disciplinas do projeto ([b8ee825](https://github.com/SenaProjetos//commit/b8ee82509e5be889689e594723a0f9b9ee2b5753))
* **utils:** corrige data exibida um dia atras em campos [@db](https://github.com/db).Date (ferias, etc.) ([3870c4d](https://github.com/SenaProjetos//commit/3870c4d586db700f5555010a8a1001a9dcf0e59e))

## [1.1.0](https://github.com/SenaProjetos//compare/v1.0.0...v1.1.0) (2026-07-07)


### ✨ Funcionalidades

* **auth:** animacao da marca como sinal de "entrando" no login e troca de senha ([77068a6](https://github.com/SenaProjetos//commit/77068a6eb5d75338e72ea43fc5ba8ec5a16bb369))
* **chat:** múltiplos anexos com colar, ordenação ao vivo, categorias, divisor de data e lightbox ([0b740c5](https://github.com/SenaProjetos//commit/0b740c58dc288e61e84ce3fc1fa37471f87d61d2))
* **dev:** Central do Desenvolvedor — menu .bat/.ps1 para o fluxo diário ([1f7b357](https://github.com/SenaProjetos//commit/1f7b35732d71d4be19b93f6c053a4eb3221a5a79))
* **ponto:** reforma Ponto v2 — batidas, escalas, espelho, ajustes e alertas ([8da0816](https://github.com/SenaProjetos//commit/8da0816b8c5432b178a1870e594d0e17f729d44f))
* **usuarios:** admin exclui usuários desativados sem histórico ([a7e7877](https://github.com/SenaProjetos//commit/a7e7877a8b2ea5731913ff1f2bb6db02f9c75b65))


### 🐛 Correções

* **dev:** corrige bugs da Central do Desenvolvedor + atalhos CLI e melhorias ([d798f2e](https://github.com/SenaProjetos//commit/d798f2e0ad9adbf0c49292a5334245c9f3ca83a9))

## 1.0.0 (2026-07-06)


### ✨ Funcionalidades

* **#10:** aviso geral (broadcast admin -> todos) + confirma [#6](https://github.com/SenaProjetos/senahub/issues/6) ([15e6d2c](https://github.com/SenaProjetos//commit/15e6d2cb464a4d0cab8c5eba6043d4504918c602)), closes [#10](https://github.com/SenaProjetos/senahub/issues/10) [#10](https://github.com/SenaProjetos/senahub/issues/10)
* **#3:** inputs padrao por disciplina (auto no link do cliente) ([3198292](https://github.com/SenaProjetos//commit/319829236d2f8d1b51e3fc7e4ebc9c15408490a9)), closes [#3](https://github.com/SenaProjetos/senahub/issues/3)
* **#4:** validacao de CPF/CNPJ (lib + cliente form/schema + fornecedor) ([1a954d5](https://github.com/SenaProjetos//commit/1a954d578a7dc8b3d230c12c6c04c3373dbb7d14)), closes [#4](https://github.com/SenaProjetos/senahub/issues/4) [#5](https://github.com/SenaProjetos/senahub/issues/5)
* **#7:** cronograma geral dos projetos ativos (com linha de base) ([02d77f4](https://github.com/SenaProjetos//commit/02d77f4d72b81404d763fe3e7895aa965d325cdc)), closes [#7](https://github.com/SenaProjetos/senahub/issues/7) [#1](https://github.com/SenaProjetos/senahub/issues/1)
* **#8:** zoom in/out no Gantt (px/dia configuravel + controles no workspace) ([e42e2c7](https://github.com/SenaProjetos//commit/e42e2c72257e6ce26bc8d5eb0bfbc6b7e216e520)), closes [#8](https://github.com/SenaProjetos/senahub/issues/8)
* **#9:** chat flutuante em todas as telas ([50fecf9](https://github.com/SenaProjetos//commit/50fecf914f44e488372d33503dbda42e5d7d07fc)), closes [#9](https://github.com/SenaProjetos/senahub/issues/9)
* 6 direcoes visuais (3 originais + 3 na paleta da marca) com tema claro/escuro ([76c6c43](https://github.com/SenaProjetos//commit/76c6c4327286a7c30d70ede50469886a55dc1ed2))
* **agenda): editar compromisso + test(tarefas:** tarefaBloqueada (56 arqs, 454 testes) ([85dcee8](https://github.com/SenaProjetos//commit/85dcee85b865f0c111e8840d904ba6d6c7091663))
* **agenda:** resumo da agenda no relógio do header (item 2) ([aa9d8a4](https://github.com/SenaProjetos//commit/aa9d8a44c478fe7c2e65b1be9fdad47f23815292))
* **agenda:** vistas semanal/diária + export .ics on-prem (M5) ([acc41c5](https://github.com/SenaProjetos//commit/acc41c5dd1c023633d081ad7e8655252f17f616f))
* **ajuda:** seção Ajuda no sistema servindo o manual do usuário ([0da0555](https://github.com/SenaProjetos//commit/0da055553487fd92b7353a75faccd5db0c1b87f3))
* **app:** página 404 personalizada ([71039ff](https://github.com/SenaProjetos//commit/71039ff5e836e5a6d90bb83fadd81a8c8683982b))
* **auditoria:** análise de uso por seção (métricas + page-views + drill-down) ([0853206](https://github.com/SenaProjetos//commit/0853206623750d9a76c6f08b260cd0d5a28cf7a9))
* **auditoria:** filtro de período, export CSV, ações legíveis, destaque de falha (M5) ([9dd5337](https://github.com/SenaProjetos//commit/9dd5337789aa293590d5cde916c37d5e3e7ea10d))
* **auditoria:** heatmap de uso por seção (módulo × dia) ([ad6e545](https://github.com/SenaProjetos//commit/ad6e545ad09a54de6b344f81d8075f1763c3ef47))
* **auth:** botão para exibir a senha na tela de login ([b678ce7](https://github.com/SenaProjetos//commit/b678ce73a26de8c019b1626e4904f2077df3fd8b))
* **auth:** exibir senha também na troca/definição de senha ([72dd147](https://github.com/SenaProjetos//commit/72dd1475fda192c3e5e6f3f80035628c9f28555a))
* **auth:** sessao de 16h com renovacao deslizante ([30e7ab6](https://github.com/SenaProjetos//commit/30e7ab6b47d956b0a0695d7c99817766bcf75185))
* **auth:** sócio = acesso de leitura elevado (piso de supervisor) ([96be636](https://github.com/SenaProjetos//commit/96be63660711001bf61c4e10fdaf4c0ddc009f2a))
* **avatares:** foto de perfil - upload (sharp 256²), serve route e UI no menu do usuário ([ae2659b](https://github.com/SenaProjetos//commit/ae2659b51e13ade00614a87090537558699bb4a6))
* bloco 4 - comentários/anexos em tarefas, anexos em tickets, habilidades, serviços terceirizados ([20019ce](https://github.com/SenaProjetos//commit/20019ceebf25e03a51694ffe3115ecd3f9acc35e))
* **busca,roles:** busca global inclui licitações e propostas; constantes de role centralizadas (P-10) ([47357b4](https://github.com/SenaProjetos//commit/47357b4d2a32528a628d848b2b382fdd4d7c29a2))
* **busca:** busca global Ctrl+K (projetos, clientes, lançamentos) ([b9bd799](https://github.com/SenaProjetos//commit/b9bd799a1d3b8f3c58e2af0cebba947175c08411))
* **busca:** Ctrl+K indexa também tarefas e documentos (M2.4) ([f111b13](https://github.com/SenaProjetos//commit/f111b13e8df68d01c588d9c707b053c0e88c55d6))
* **chat:** anexos em mensagens (imagem com preview, arquivo com link) ([cd3c70f](https://github.com/SenaProjetos//commit/cd3c70f57d01722ce462d7edae97cead4fa2d4f3))
* **chat:** catálogo completo de emojis por categoria no composer ([561870c](https://github.com/SenaProjetos//commit/561870cc00af0c937b10fc24f37901ffa8f0ad71))
* **chat:** confirmação de exclusão em modal, avatar do autor ([5614480](https://github.com/SenaProjetos//commit/561448031f2688169c345382cb6c827bd13ef159))
* **chat:** emoji picker e menções com autocomplete ([b20e741](https://github.com/SenaProjetos//commit/b20e741c68554b76fbcfe4394eb18ca20d1c950c))
* **chat:** evolução do chat — ondas C0–C5 + extras (auditoria 2026-06-21) ([056090e](https://github.com/SenaProjetos//commit/056090eaa6785a4af9c7518dfcb52634f458b354))
* **chat:** hierarquia de canais por projeto, recolher subcanais, lista de online, codigo do projeto, scroll no flutuante ([d8ef01f](https://github.com/SenaProjetos//commit/d8ef01fe73d124b9fd6ccfc8905a2a53d4f164bc))
* **chat:** indicador de não lidas e projetos recolhidos por padrão ([541d1ec](https://github.com/SenaProjetos//commit/541d1ecb8fe0dfbcb9c30a105f5454edcbea12e5))
* **chat:** não abrir nenhuma conversa por padrão ([9a57039](https://github.com/SenaProjetos//commit/9a5703960e54f077b63299365a318c46f667572d))
* **clientes:** + contato no detalhe e timeline de histórico (M5) ([07b5a85](https://github.com/SenaProjetos//commit/07b5a85ed1714b98f63a671646897162dcc85366))
* **clientes:** categoria do cliente (form, filtro, exibição) (M5 schema) ([1168a04](https://github.com/SenaProjetos//commit/1168a0444f33b8072f3e8f4f380dc61fc317b3f7))
* **clientes:** filtros, ordenação e paginação na listagem (M2.2) ([d391828](https://github.com/SenaProjetos//commit/d391828d2bdbc2531d4251329c737705335c96aa))
* **clientes:** indicação de carregamento na busca de CEP ([888230d](https://github.com/SenaProjetos//commit/888230d844124b9301acd65deeef48223832b9d1))
* **comercial+configuracoes:** funil de etapas configurável ([65d56d0](https://github.com/SenaProjetos//commit/65d56d0d5df51c4e76620299d8c792795d36c798))
* **comercial:** filtro por origem no funil (M2.4) ([94a792f](https://github.com/SenaProjetos//commit/94a792f13d2687c75c8796b25d4ba9304711c38f))
* **comercial:** motivo da perda obrigatório ao perder lead (M5 schema) ([4122ed5](https://github.com/SenaProjetos//commit/4122ed534ea688c3156dc01cbbdbcf07b4a61bb4))
* **comercial:** página de lead /comercial/[id], histórico de notas, follow-up na agenda (M5) ([b9fedf8](https://github.com/SenaProjetos//commit/b9fedf86be41e0546af831390a9521cbd3cbfebb))
* **comercial:** PDF publico da proposta via /api/t/proposta/[token]/pdf + botao Baixar PDF ([d95d47b](https://github.com/SenaProjetos//commit/d95d47b72eb86591673fbda3fbefc36b3da59c36))
* **config:** tela de modelos de checklist de habilitação (Task 5.3) ([3002aab](https://github.com/SenaProjetos//commit/3002aab0bdf26f1f4450afef26a607730668d156))
* **configuracoes:** grupos, preview do aviso, seção de integrações on-prem (M5) ([186598b](https://github.com/SenaProjetos//commit/186598b0eba3b9980df23b0ba07bdb48fc3961d7))
* **configuracoes:** página de parâmetros de licitação (admin) ([d5932a6](https://github.com/SenaProjetos//commit/d5932a67cb60304468b7e01f8943514e349aaa00))
* **dashboard/nav:** KPIs clicáveis + contas vencidas, citação dispensável, sidebar colapsável, breadcrumb (M3) ([581afa1](https://github.com/SenaProjetos//commit/581afa144908919aa4504d6f355609781842c33c))
* **dashboard+qualidade+ponto:** carteira, índice de qualidade e cronômetro por projeto ([0d040b3](https://github.com/SenaProjetos//commit/0d040b3d7461baf2ad73c5a6fffad17ca551a384))
* **dashboard:** add pure KPIs module with percentual and taxaVitoria (TDD) ([2f2e9ec](https://github.com/SenaProjetos//commit/2f2e9ec62362b2685f1643f1a72d19d086d18a17))
* **dashboard:** aniversariantes + visibilidade financeira (itens 4, 5) ([c0f3bd6](https://github.com/SenaProjetos//commit/c0f3bd60304ba9ed5249706d41e29480d0cf90fb))
* **dashboard:** aniversariantes do dia (destaque) + do mês no herocard ([906a828](https://github.com/SenaProjetos//commit/906a828c15baa03edf0038313022f1d92a03c22b))
* **dashboard:** herocard com animação do dia + frase do dia fixa (itens 1, 3) ([35c94cd](https://github.com/SenaProjetos//commit/35c94cd5d15994723b613099ad48905ca37cc427))
* **dashboard:** home executiva (gráfico de receita 6m + projetos recentes) e /api/health ([8680d0d](https://github.com/SenaProjetos//commit/8680d0d71c2e59a8035839681cbc7623b9a59b4e))
* **dashboard:** snapshot diário de KPIs + evolução na home (fecha automação §5.3) ([47d2c1c](https://github.com/SenaProjetos//commit/47d2c1c5ef5d657004cb7f0100eb52ff5683bc43))
* **db:** PessoaJuridica + cadastro completo do colaborador (itens 4, 6) ([cb2449f](https://github.com/SenaProjetos//commit/cb2449f2dbc9c444c1708fcbfcb3e3f864237449))
* **db:** tarefa.prioridade, briefing, feedback_humor, patrimônio + papel ti ([fb487f1](https://github.com/SenaProjetos//commit/fb487f162c5a61590820bfc22d61ea5ad4a52158))
* **design:** mapa único disciplina->ícone + STATUS_TEXT (Mód 15) ([e8e8bf2](https://github.com/SenaProjetos//commit/e8e8bf2574c744c44d012c518a02a6086726535e))
* direcao visual final aprovada (Marca Registrada + bordas retas + mosaico SVG da marca) ([9e84a07](https://github.com/SenaProjetos//commit/9e84a073fb7ddca22bc12acff65b7f1be8e63fd6))
* **disciplinas:** catálogo configurável de disciplinas (admin) ([d9a0a34](https://github.com/SenaProjetos//commit/d9a0a343ba50edb9efadb529efc1f4b6ec486b94))
* **disciplinas:** reordenar catálogo + governança de categoria (Fase B) ([2c463d1](https://github.com/SenaProjetos//commit/2c463d13284939691be5a8c2fa4dd7cb28e554b0))
* **documentos:** busca/filtro de modelos, doc de variáveis, preview (M5) ([c1f8e7e](https://github.com/SenaProjetos//commit/c1f8e7eba1567d1ecf7859a82e61cf26ef6c200d))
* **documentos:** cliente envia arquivos pelo link público da proposta (Fase 3) ([7d61937](https://github.com/SenaProjetos//commit/7d61937b2176429231eb391a21fe7b930bb82443))
* **documentos:** Fase 5a — absorve "Geral" do projeto no repositório Documento ([65b56f9](https://github.com/SenaProjetos//commit/65b56f9b7f99035814c5d31be205b3aedbfabb10))
* **documentos:** portal do cliente + aba Documentos na ficha do cliente (Fase 4) ([54be5d3](https://github.com/SenaProjetos//commit/54be5d343965559311afa03f59be21a5a3c594db))
* **documentos:** projeto herda "Recebidos do cliente" da sua proposta (Fase 2) ([9276b91](https://github.com/SenaProjetos//commit/9276b913193ea52e87fb33242bcb24f93f9e30d5))
* **documentos:** repositório de documentos do cliente ancorado na proposta ([a31086c](https://github.com/SenaProjetos//commit/a31086c210b30c13184591f3bf7555d48bc751d0))
* **E6:** UI de recibo de leitura no chat (checkmark + ao vivo) ([f72ba48](https://github.com/SenaProjetos//commit/f72ba482e872870ffe1a91efe4a8f41c91e96c70))
* **E8:** UI de preferencias do usuario (/preferencias) + efeito real no chat ([e9ee8e6](https://github.com/SenaProjetos//commit/e9ee8e6f127eedcec411265e7a2c0a4edd2927b3))
* **estudio:** [Pagina]/[Paginas] só inseríveis em bandas de rodapé (não no corpo) ([8a81e66](https://github.com/SenaProjetos//commit/8a81e66b3dfdf6333a6ccbb12c2c20c144288ec7))
* **estudio:** agrupamento + subtotais (bandas de grupo, [Grupo]) e envio por e-mail do PDF (D3/D2) ([16971b3](https://github.com/SenaProjetos//commit/16971b332b7285aca2686fc86918d3f6bc08bbfc))
* **estudio:** atalhos Ctrl+C/V/D no editor de documentos ([1e7d436](https://github.com/SenaProjetos//commit/1e7d4363f8d5b65292403ba2c8ae49a713d44088))
* **estudio:** botão Gerar documento no projeto, proposta e holerite ([0987f74](https://github.com/SenaProjetos//commit/0987f744cc43c459037e3e728d0cefd8e988a9d5))
* **estudio:** condicionais (ocultar por expressão), campos calculados [= ], guias/régua no editor (D5) ([cf1dca9](https://github.com/SenaProjetos//commit/cf1dca959aa7c5d273d1094c144b278f087f7c8a))
* **estudio:** datasets CSV reutilizáveis, carimbos ABNT por formato, compartilhamento por perfil (D3/D4/D5) ([fe7495d](https://github.com/SenaProjetos//commit/fe7495d97381922cdb230967e4bd444c0cba347b))
* **estudio:** DocumentoGerado - histórico imutável de documentos gerados ([8dd8a88](https://github.com/SenaProjetos//commit/8dd8a883f4fb97c4528fd9eb1ea59f7ccc9ef372))
* **estudio:** elemento QR Code (qrcode-generator, SVG SSR-safe, conteúdo com tokens) (D5) ([3b50bd1](https://github.com/SenaProjetos//commit/3b50bd1c2dd5fa506b52b02f0116e97a57af0ee1))
* **estudio:** elemento tabela (colunas) + marca d'água de página (D3/D5) ([3bc756a](https://github.com/SenaProjetos//commit/3bc756a4404f545f1d52b25a365d3b8ee6c53383))
* **estudio:** enriquecer fonte licitacao com contrato/composicao/viabilidade/resultado/PNCP ([b44a922](https://github.com/SenaProjetos//commit/b44a922a9bf168f3ada526e8f859f634b09161b2))
* **estudio:** export DXF (carimbo/CAD) — writer próprio + rota + botão (D4) ([d5f2efe](https://github.com/SenaProjetos//commit/d5f2efe12738c599d4aaa7ef0b4c7dc6dd99b1b7))
* **estudio:** fonte de dados DRE do mês (reusa relatorioDRE) ([8b444d8](https://github.com/SenaProjetos//commit/8b444d8f03a43532c26528ac079085011ac7c4e6))
* **estudio:** formatos ABNT A0-A4, estilo de linha, família de fonte, parágrafo e assinatura (D1-core) ([a4757cb](https://github.com/SenaProjetos//commit/a4757cb5208e08c3c7c48ff249a98ae974d721f2))
* **estudio:** GerarDocumentoButton no detalhe do cliente (fonte cliente) ([73244cf](https://github.com/SenaProjetos//commit/73244cf34c2ef8789debdd37d168b5fae9aa36d7))
* **estudio:** modelo padrão por tipo em Configurações ([10e64e8](https://github.com/SenaProjetos//commit/10e64e8c05bdc153803ca154155b568d3eaf29fd))
* **estudio:** multi-coleção (sub-relatórios) — fonte por banda + resolverModelo + params por fonte (D3) ([b9f40d2](https://github.com/SenaProjetos//commit/b9f40d2e765935552b3d39ffae39977112eced2d))
* **estudio:** multi-seleção (shift/marquee) + alinhar/distribuir + blocos reutilizáveis (D5) ([0bcee3e](https://github.com/SenaProjetos//commit/0bcee3ed162db562e76b06f34db9f69f9bdeaeac))
* **estudio:** novas fontes de dados - cliente, licitação (+medições), holerite (+itens) ([42c4862](https://github.com/SenaProjetos//commit/42c4862bb43b97eedfd13eafe45172d3c1cb0ae6))
* **estudio:** numeração automática de documentos gerados (série por tipo + token [NumeroDocumento]) (D2) ([03882e3](https://github.com/SenaProjetos//commit/03882e3a986c6413e10a50df336ac685b90c7ba1))
* **estudio:** paginação — numeração opt-in (footer PDF) + cabeçalho de tabela repete por página (D2) ([161f5fc](https://github.com/SenaProjetos//commit/161f5fc758a13563962b9a2c1e6b48266e304b30))
* **estudio:** PDF server-side respeita formato/orientação ABNT (D2) ([9406563](https://github.com/SenaProjetos//commit/940656303d55c9820517c8af4cc9eb3d49ceccc2))
* **estudio:** PDF server-side via puppeteer-core (Chrome) - botão Baixar PDF ([7dbc411](https://github.com/SenaProjetos//commit/7dbc41142edecd4eebec9cec599018062e8fef89))
* **estudio:** PDF snapshot de DocumentoGerado via /api/documentos/gerados/[id]/pdf ([fd38c9b](https://github.com/SenaProjetos//commit/fd38c9b5e1389468c54075c578d07004d258a5cc))
* **estudio:** permissão por fonte (bloqueio server) + dataset CSV como fonte (D3) ([606b7ab](https://github.com/SenaProjetos//commit/606b7abe54abbb48e18b6536c318cea4f0236d64))
* **estudio:** reabrir documento gerado usa snapshot (nao modelo atual) ([df2f515](https://github.com/SenaProjetos//commit/df2f51564339929ab25165c456184712bc12cd31))
* **estudio:** salvar PDF no storage apos geracao (DocumentoGerado.arquivoPath + cache) ([a30239c](https://github.com/SenaProjetos//commit/a30239c9cd9c5a2ffe4743409f25d6fc8629f01a))
* **estudio:** toast de salvar geracao inclui link direto ao snapshot ([f8d5123](https://github.com/SenaProjetos//commit/f8d5123cff6b6b8b47b47444c5c93a2bedc3610f))
* **estudio:** upload de imagem personalizada + catálogo de fontes configurável por admin (D1b) ([662ed46](https://github.com/SenaProjetos//commit/662ed461f7c64e469d9eeeeafb0342d8780a2f6e))
* **ferramentas:** ação do vento E13 (NBR 6123:1988) ([1f70fa5](https://github.com/SenaProjetos//commit/1f70fa586e849d0fd7c254a8404e33712c1312f7))
* **ferramentas:** associação a projeto/disciplina + auto-store (F2d) ([44f6c3e](https://github.com/SenaProjetos//commit/44f6c3e969a034a7300446d524d7afd3c8e64398))
* **ferramentas:** combinações de ações E14 (NBR 8681:2003) ([3bf08ae](https://github.com/SenaProjetos//commit/3bf08aea59efa7819bb28411dc84020665e69a46))
* **ferramentas:** descida de cargas E12 (NBR 6120:2019) ([fceb7c6](https://github.com/SenaProjetos//commit/fceb7c6452c166ae1c40d015511c780558047bd2))
* **ferramentas:** escada de lance reto E08 (NBR 6118:2023) ([ba19622](https://github.com/SenaProjetos//commit/ba19622d8ac66f80ba8592194486c58a093cc844))
* **ferramentas:** fissuração (estádio II/Branson) na flecha do E05 ([7465b5d](https://github.com/SenaProjetos//commit/7465b5d2975caab13710d3668da07c569eb14514))
* **ferramentas:** fundação do módulo + conversor de unidades (F0) ([84490ae](https://github.com/SenaProjetos//commit/84490aef6a02127797e4f43ac746972ec49d436f))
* **ferramentas:** guia de entrada ilustrado (shell) + viga-concreto ([1391977](https://github.com/SenaProjetos//commit/1391977f2bbb5f53a7ff0075f9e3d96bb07e1cb4))
* **ferramentas:** guia ilustrado em pilar, laje, punção e escada ([2f5c391](https://github.com/SenaProjetos//commit/2f5c3916ca8de4fb1bd241dcdb1202c0984ba7ff))
* **ferramentas:** guia ilustrado em sapatas, ancoragem, estaca e descida de cargas ([7fb68a1](https://github.com/SenaProjetos//commit/7fb68a10b05b45149250537d1c1b692603561935))
* **ferramentas:** guia ilustrado nas 5 ferramentas restantes (rollout completo) ([216e23c](https://github.com/SenaProjetos//commit/216e23cae00f95d8cf321156ed4ebc060cc9c2d6))
* **ferramentas:** laje maciça E05 — tabelas de Bares (NBR 6118:2023) ([91b80ad](https://github.com/SenaProjetos//commit/91b80adf7d3b171775ed4e6ff765bd7b35a42d50))
* **ferramentas:** memória + exportação PDF/Word/Excel/DXF + propriedades de seção (F1) ([8a34ea8](https://github.com/SenaProjetos//commit/8a34ea8aaab88e130e3f98224149f078da60583e))
* **ferramentas:** pilar de concreto E04 — flexo-compressão oblíqua (NBR 6118:2023) ([9d70bfd](https://github.com/SenaProjetos//commit/9d70bfd4f6b2ff9069e5eb847032c0716c860181))
* **ferramentas:** preview SVG dos desenhos na tela (U02/E01/E04/E05) ([85bfbba](https://github.com/SenaProjetos//commit/85bfbba9cbf4341c2d574d2f9952399df3b5cbc3))
* **ferramentas:** punção em laje lisa E07 (NBR 6118 §19.5) ([165daa8](https://github.com/SenaProjetos//commit/165daa82c55f1982c2c56170d567333734998e35))
* **ferramentas:** rápidas estruturais/fundações E10, E11, E23 (F2c) ([0a4a736](https://github.com/SenaProjetos//commit/0a4a736ed2f954382ae8ad9b14c27a653e698f4f))
* **ferramentas:** sapata isolada E21 (NBR 6118/6122) ([a64ef8f](https://github.com/SenaProjetos//commit/a64ef8f440c7d0c04c9c6d366fe82f9f6bed775e))
* **ferramentas:** sapatas excêntricas E22 (NBR 6118/6122) ([3cbe6cc](https://github.com/SenaProjetos//commit/3cbe6ccb8550ba502aeaf07cbc37553d597c37d1))
* **ferramentas:** viga de concreto à flexão E01 (NBR 6118:2023) (F2a) ([aeb095b](https://github.com/SenaProjetos//commit/aeb095ba0f4208841f2215729d86dd452bf888d9))
* **ferramentas:** viga E01 — cisalhamento + DXF de armadura (F2b) ([ab30145](https://github.com/SenaProjetos//commit/ab30145ce92c03f7da2dfcd0e121751a1ddfed74))
* **ferramentas:** viga E01 — flecha ELS (Branson) completa a E01 (F2b) ([7e90f64](https://github.com/SenaProjetos//commit/7e90f64506c59c1db16c34c96a821aef6a593fb3))
* **financeiro:** agrupamentos no Planejamento de Pagamentos ([44629ef](https://github.com/SenaProjetos//commit/44629ef29bffa578ac64f84d9599e4396176e615))
* **financeiro:** badges de contagem nos quicklinks (aprovações/vencidas/conciliação) (M4) ([b219881](https://github.com/SenaProjetos//commit/b219881493205fc753351f81196e7f1d3b0cfc6f))
* **financeiro:** colunas redimensionaveis no livro-caixa + painel mais largo ([13bc795](https://github.com/SenaProjetos//commit/13bc7956633c7bc8ecb75345b8b504c016095e26))
* **financeiro:** custo e receita do projeto — CLT fora da entrega (P-24) e composição como referência (P-23/N-22) ([c611394](https://github.com/SenaProjetos//commit/c6113948e1ca4383609705f3765d4b45c9e09279))
* **financeiro:** dashboard KPIs, DRE AH/AV/EBITDA, edição+anexos e pagamento parcial ([4c99486](https://github.com/SenaProjetos//commit/4c9948623c886915a329dfc915dba9a7f598210f))
* **financeiro:** data de competência + DRE por regime (caixa/competência) ([3dd92a7](https://github.com/SenaProjetos//commit/3dd92a7f6f9e611d583075782662d3c187f1c074))
* **financeiro:** DFC (método direto, por atividade) e Balanço gerencial ([5be98d5](https://github.com/SenaProjetos//commit/5be98d5df1e99d9a95a81e51c9e1ada377094fb8))
* **financeiro:** DRE por projeto (rentabilidade, rankings e alertas de margem) ([2460898](https://github.com/SenaProjetos//commit/24608985ea33cfb98e1b1e7591a203167611bf88))
* **financeiro:** evolução da margem no tempo na Rentabilidade ([9ddeba2](https://github.com/SenaProjetos//commit/9ddeba2ee0f734613391b83f93cee3862b1b4634))
* **financeiro:** evolução mensal de despesas por categoria nos relatórios ([42f4b8b](https://github.com/SenaProjetos//commit/42f4b8bd2cee2aeb8922578f122970ad313fde51))
* **financeiro:** Fechamento Mensal (consolidação + retenções automáticas) ([1539ca3](https://github.com/SenaProjetos//commit/1539ca3832e6b403c4e88fde4ba1d1d2d6a57dba))
* **financeiro:** gráfico de resultado mensal no orçamento (barras divergentes) ([73b839c](https://github.com/SenaProjetos//commit/73b839c75e16ff63fbebdf3048f1d36b494fbfd4))
* **financeiro:** importacao de dados do "Meu Dinheiro" (Excel/CSV) ([929d04e](https://github.com/SenaProjetos//commit/929d04ef92efe165fea8db7a6e2e1be4cb176e84))
* **financeiro:** livro-caixa em Lançamentos (mesmos filtros das contas) ([3ffe20b](https://github.com/SenaProjetos//commit/3ffe20bf74dc94493a93e1eaeaedc10a633cd037))
* **financeiro:** módulo de Planejamento de Pagamentos (mesa de planejamento) ([3d70d3a](https://github.com/SenaProjetos//commit/3d70d3abb85532f972ba1e7aecf06a624df3692e))
* **financeiro:** multi-nível de alçada por faixa de valor ([7731634](https://github.com/SenaProjetos//commit/77316341495fc90d6be4e2b3d8e94febdac544b3))
* **financeiro:** N-23 — exportar rentabilidade por projeto (CSV/XLSX) ([d0af80a](https://github.com/SenaProjetos//commit/d0af80a463735cb29b911feb7534bd4048d032f1))
* **financeiro:** orçamento anual - previsto × realizado por categoria ([8df5b30](https://github.com/SenaProjetos//commit/8df5b309e4f99bae8270c7cc7aa55ea8582ab318))
* **financeiro:** P-24 — pagar folha de projetistas em lote ([fdcdd6f](https://github.com/SenaProjetos//commit/fdcdd6f4824bd92550fe27d1f8f6d5bde8d00f08))
* **financeiro:** projeção de caixa 8 semanas (detecção de gap) ([fd0b2aa](https://github.com/SenaProjetos//commit/fd0b2aa65b40d524417c9c8fad19a3b4a9b32d3f))
* **financeiro:** seletor de período, DRE resumido, subcategorias no donut, tooltip de projeção (M5) ([b390150](https://github.com/SenaProjetos//commit/b3901503fc5142b8d5818c6f04fcbb7e33e8ecda))
* **financeiro:** senha de exclusão + rentabilidade por coordenador/disciplina ([8c47e3e](https://github.com/SenaProjetos//commit/8c47e3e2d278125a7142d582a7cde9575b95e753))
* **financeiro:** soft delete de lançamentos + auditoria valor-anterior×novo ([41dcecd](https://github.com/SenaProjetos//commit/41dcecdb742c2b81ec340055b7a32d78878feec8))
* **financeiro:** tela unificada de Contas a pagar e receber ([3cc2461](https://github.com/SenaProjetos//commit/3cc2461a86b9c5caaf62709d4115492fd67ef7e3))
* **folha:** encargos INSS/IRRF - motor progressivo + faixas configuráveis (sem valores) ([09319ff](https://github.com/SenaProjetos//commit/09319fffc0b6eff279161c67db143344649eff09))
* **folha:** histórico paginado + preview do holerite antes de fechar (M5) ([daa6cde](https://github.com/SenaProjetos//commit/daa6cde35999933d765f3a70a56aaf8748f180ce))
* **H1:** custo-hora -> margem do projeto ([a55f317](https://github.com/SenaProjetos//commit/a55f317a5f834b29534b8fd359dccad8881f0360))
* **H2:** repositorios de arquivo (ArquivoProjeto, FuncionarioDocumento, PastaJuridica) ([0cf8cd7](https://github.com/SenaProjetos//commit/0cf8cd7683d3c38301c588f8cd720b14c4a9e269))
* **H3:** ferias CLT (periodo aquisitivo) + fechamento de banco de horas ([1dc09b8](https://github.com/SenaProjetos//commit/1dc09b8840f8cded3eb9ae37588b7a287dee9144))
* **H4:** orcamento editavel (planejado por categoria/ano vs realizado) ([a9f0ce4](https://github.com/SenaProjetos//commit/a9f0ce48bda2d0fefc07f6afc49321f2a6cd8ce4))
* **H5:** documento financeiro (doc-link hibrido) + parcelamento + rastreabilidade ([4b2a22d](https://github.com/SenaProjetos//commit/4b2a22db9118dee4fa68a61b91a933933dab12c5))
* **H6:** aging de recebiveis/pagaveis ([a4364dc](https://github.com/SenaProjetos//commit/a4364dcf3248a7b759fb25875f64c98792e8dce2))
* **H7:** aprovacao por alcada (financeiro:aprovar + limite ConfigSistema) ([db30d74](https://github.com/SenaProjetos//commit/db30d744491c5d2000bc95300c31182d8b7206cd))
* **H8-com:** oportunidades (CRM 2 estagios), anexos de proposta, comparar versoes ([755d731](https://github.com/SenaProjetos//commit/755d7316aeb0665cfad6714e6ef5149e75bb11ee))
* **H8-fin:** retiradas de socio, anexo/tag/historico de lancamento, catalogo de fornecedor, lote de folha ([15fc02f](https://github.com/SenaProjetos//commit/15fc02f95349e0de1816807914fce409b4612f74))
* **H8-jur:** modelos de contrato, versao de certidao, historico/valores de licitacao, recibo de leitura, auto-cadastro, preferencias ([0db59fc](https://github.com/SenaProjetos//commit/0db59fc77594d5a902621d9119ce957903bcaeee))
* **H8-proj:** solicitacao de revisao, composicao de preco, config LM, linhas de base ([255e6cf](https://github.com/SenaProjetos//commit/255e6cf9640f69e3c70f115f6672594aacdf0aa4))
* **H8-rh:** feedback/1:1, historico de NF de PJ, ponto manual ([1b3b2b2](https://github.com/SenaProjetos//commit/1b3b2b2c077297cd75eb219a5c0c8380c8a0b782))
* **health:** adiciona checagem de storage/chrome/smtp ao /api/health; fix teste DocSchema ([51b82e4](https://github.com/SenaProjetos//commit/51b82e471a70a37a0bf50005a3dc30f9fb571c9b))
* **infra:** security headers (X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) ([1da4296](https://github.com/SenaProjetos//commit/1da4296bb29360290e85e08cab0cdb8b54e50332))
* **jobs:** alertaInadimplencia envia e-mail de cobranca ao cliente (SMTP opt-in) ([6b2a9b4](https://github.com/SenaProjetos//commit/6b2a9b4c1fc3e8a3cc0840324b14f02e57cba7bd))
* **juridico:** assinatura/aceite on-prem com hash SHA-256 (M5) ([74471b6](https://github.com/SenaProjetos//commit/74471b60e48d2923aaf601c55286f773878c7955))
* **juridico:** preview inline de PDFs (Content-Disposition inline) (M5) ([93ee7c5](https://github.com/SenaProjetos//commit/93ee7c5483f4190799270e73eefad02690e67c96))
* **lancamentos:** GerarDocumentoButton para relatorio mensal do livro-caixa ([debb8e1](https://github.com/SenaProjetos//commit/debb8e11b31be783a8b0872c4491207019722e4f))
* **legal:** termo de uso e aceite obrigatório (colaboradores + clientes) ([20761dc](https://github.com/SenaProjetos//commit/20761dc64b5b73f29ad82cb420cb8fb1ccc4139f))
* **licitacoes/config:** add reajuste.percentualPadrao ([93f5b55](https://github.com/SenaProjetos//commit/93f5b55cf530ed25cc97079f3f07204bfd249aac))
* **licitacoes:** add LicPNCP section to licitacao detail card ([abbcf1d](https://github.com/SenaProjetos//commit/abbcf1d0de6556bb96684987ba1a40f7a0643327))
* **licitacoes:** alerta vermelho de prazo de proposta vencido/hoje (M4) ([b03229e](https://github.com/SenaProjetos//commit/b03229e3d16c23dcdbba70c91314d329e2c37639))
* **licitacoes:** alertas de eventos D-n — módulo puro + job handler ([f46f447](https://github.com/SenaProjetos//commit/f46f447b76a0c68d935e9217c323bfc7bb7663c0))
* **licitacoes:** aviso de saldo na medição + job alertaLimiteAditivo ([c035c98](https://github.com/SenaProjetos//commit/c035c9806e3ec73e0a41158dc01795b0645a4f3e))
* **licitacoes:** checklist de habilitação no card (Task 5.4) ([33d5ea8](https://github.com/SenaProjetos//commit/33d5ea87cc764d597fcd97e3644c009b926dac48))
* **licitacoes:** composição de preço — módulo puro, action salvar, listagem, cópia no import ([4ab0c5d](https://github.com/SenaProjetos//commit/4ab0c5ddbff4a8270467feb230f8522a8eef1d0d))
* **licitacoes:** contrato/aditivos actions + listagem + criação no import ([9cdcc2d](https://github.com/SenaProjetos//commit/9cdcc2d3f52c70595eb5fbd41f2085efa205551e))
* **licitacoes:** dashboard KPIs + funil + prazos acima da lista (F9.4) ([7df7ef5](https://github.com/SenaProjetos//commit/7df7ef5f09d562dce689fc44969ea787b111a76f))
* **licitacoes:** dashboard query on-the-fly + snapshot mensal job (F9.3) ([e1f02ee](https://github.com/SenaProjetos//commit/e1f02ee843dfbd3984a602acd72f356ca3b24095))
* **licitacoes:** eventos — módulo puro + actions CRUD + listagem ([17080a7](https://github.com/SenaProjetos//commit/17080a7e9ed71f0ce9956139e1a7bf382e567077))
* **licitacoes:** export Excel do pipeline com filtros ativos ([004e419](https://github.com/SenaProjetos//commit/004e419d0dec75180402624e07094f64f43d98d8))
* **licitacoes:** F11 integracao com Estudio de Documentos ([c669ab8](https://github.com/SenaProjetos//commit/c669ab81404c3ca3279fd45985be575af7979205))
* **licitacoes:** habilitacao puro + queries + actions (5.2) ([d4c2e0b](https://github.com/SenaProjetos//commit/d4c2e0b1dd3f0cad8edcd7f6708fce7c18d57a6e))
* **licitacoes:** importação automática de editais do PNCP por palavras-chave (config + job + UI) ([feb7f94](https://github.com/SenaProjetos//commit/feb7f94aebd813e5288655f7461a1d893381e2ca))
* **licitacoes:** matriz de risco — salvarMatrizRisco action + riscos na listagem ([8164f48](https://github.com/SenaProjetos//commit/8164f4891bd24ffc6480ff80fdab3f13abdbb672))
* **licitacoes:** módulo de configuração (defaults, queries, action) ([177650c](https://github.com/SenaProjetos//commit/177650c23551b1d80423a43ee3633f64c9888dff))
* **licitacoes:** módulo puro de reajuste com cálculo percentual e aniversário anual ([9ac8f32](https://github.com/SenaProjetos//commit/9ac8f327e1fbbcb7b8258f722ae8dc2f264467ab))
* **licitacoes:** página de detalhe /licitacoes/[id] + excluir redireciona para lista ([a8113d0](https://github.com/SenaProjetos//commit/a8113d0551c79fa78d2c220513a900a99dceded1))
* **licitacoes:** PDF do processo via print-page + puppeteer route ([5a9c7b0](https://github.com/SenaProjetos//commit/5a9c7b067b991263aeff4b85302d54b0c3fa59d3))
* **licitacoes:** PNCP actions + alerta + campos no detalhe (10.2) ([df3ed4d](https://github.com/SenaProjetos//commit/df3ed4d8e24e65594af4bbb8cf89407997be7552))
* **licitacoes:** pure saldo/limite module with 10 test cases (TDD) ([3903cc6](https://github.com/SenaProjetos//commit/3903cc6fa9a36701663f7087590d4ec96a7610a8))
* **licitacoes:** quick-wins — máquina de estados, modalidades config, exclusão medição/doc com storage, histórico automático, busca/filtro/paginação ([4830c0d](https://github.com/SenaProjetos//commit/4830c0d2e10c74e0a2b52dcdfc6ed6e35b78cdce))
* **licitacoes:** reajuste — actions (registrar/aplicar/remover) + listagem + job de aniversário ([50a6abd](https://github.com/SenaProjetos//commit/50a6abdc76863565b7c8ca69fe4fbffe905cee4a))
* **licitacoes:** RT/subcontratação — pure logic, actions, listagem (task 6.2) ([154cbbe](https://github.com/SenaProjetos//commit/154cbbe4acd99cba3ca64a3231bdcabc3a7b17ff))
* **licitacoes:** sanções/resultado — pure sancaoAtiva + actions + resultado no DTO ([ba22e98](https://github.com/SenaProjetos//commit/ba22e988966220e7a7b636997a2b9ca1bfdcf129))
* **licitacoes:** schema checklist de habilitação + migration ([43a77a0](https://github.com/SenaProjetos//commit/43a77a0b52fa597744e89d21def1ea1a129ee6b6))
* **licitacoes:** schema LicitacaoComposicaoPreco + ItemComposicaoLicitacao ([c1c652f](https://github.com/SenaProjetos//commit/c1c652fecb336e844b05c2a5160a2a6f2a7e2918))
* **licitacoes:** schema LicitacaoEvento (datas-chave + recursos) ([e0d58fd](https://github.com/SenaProjetos//commit/e0d58fdf0ef7ffd2019047f6e7bcc6d7e55f0add))
* **licitacoes:** seção de composição de preço no card (Task 2.3) ([0920075](https://github.com/SenaProjetos//commit/0920075410e39e1d737b1820b6b551e0fe0ffb4c))
* **licitacoes:** UI de contrato/aditivos/saldo no card + aviso de medicao ([05bf660](https://github.com/SenaProjetos//commit/05bf6607194ce88b64ba45e544106215df72707e))
* **licitacoes:** UI de eventos/datas-chave no card ([99cb632](https://github.com/SenaProjetos//commit/99cb6326ef8bf2585abd2faa44301f75dff32453))
* **licitacoes:** UI de responsável técnico e subcontratação no card ([29b2357](https://github.com/SenaProjetos//commit/29b235720219bbb5b4fac805d1eb770bcf39c716))
* **licitacoes:** UI de sanções + LicResultado no card ([3e03a82](https://github.com/SenaProjetos//commit/3e03a8272b07262e659f4b45a8eaeae151c50f6a))
* **licitacoes:** UI de viabilidade (go/no-go) no card ([34eb79f](https://github.com/SenaProjetos//commit/34eb79f910df2a9553cc7772c198cd6ed5436469))
* **licitacoes:** UI matriz de risco + reajustes no card (Task 4.6) ([160b427](https://github.com/SenaProjetos//commit/160b42707ab03ea1009e115d7aa002fa39a2224e))
* **licitacoes:** UI usa valorHomologadoBase como denominador do % de acréscimo ([497b95e](https://github.com/SenaProjetos//commit/497b95e16f5019b4fd6bd278814b79ba6cd86dfc))
* **licitacoes:** usa valorHomologadoBase como denominador do % de acrésimo (4F.2) ([aa0aa3e](https://github.com/SenaProjetos//commit/aa0aa3ec1ea4d83165dec59314a4c5e13b720acd))
* **licitacoes:** viabilidade actions + listagem DTO (task 8.2) ([1525834](https://github.com/SenaProjetos//commit/15258345196ba6c5dd0e47038bb98f7dfe0c1bf6))
* **onda-0:** autenticacao com better-auth ([ecd30c2](https://github.com/SenaProjetos//commit/ecd30c22efba46f07f2744b7766145c9a99c3e9d))
* **onda-0:** design system Marca Registrada + shell do app ([9479701](https://github.com/SenaProjetos//commit/947970190ca395bfa2f27a9b64cc81e0a2af9cbb))
* **onda-0:** notificacoes (sino+push+som) + PWA + frase do dia ([8376cdf](https://github.com/SenaProjetos//commit/8376cdf8af5f217822e6e2a306b61273f4901fd2))
* **onda-0:** servidor custom (Next + Socket.io + pg-boss) ([dd8dbb5](https://github.com/SenaProjetos//commit/dd8dbb54fddc347539e67c092808e21333a5900c))
* **onda-0:** telas de usuarios e matriz de permissoes ([2b5063c](https://github.com/SenaProjetos//commit/2b5063cbf14cab6365ad3a801fd1862a0ca2e54a))
* **onda-0:** withAction (HOF central) + permissoes + auditoria ([99062b7](https://github.com/SenaProjetos//commit/99062b78803fefd90837e52f3fcd75f609216459))
* **onda-1a:** modulo de clientes (PF/PJ, contatos, CEP via ViaCEP) + permissoes + nav ([5eb7d2b](https://github.com/SenaProjetos//commit/5eb7d2b2da3513330f9fec1f9555bb558ab8cd80))
* **onda-1b:** projetos (numeracao AAXXXX) + disciplinas (status independente, multiplos responsaveis, prazos, revisoes RVxx) com escopo por perfil ([dfb76e6](https://github.com/SenaProjetos//commit/dfb76e69a21b7b1cf444b81a10229a0896ebe599))
* **onda-1c:** uploads Pacote A/B (validacao arquivo-a-arquivo, SHA-256, versoes, ZIP) + validacao do supervisor libera pagamento automatico + notificacoes ([fcea581](https://github.com/SenaProjetos//commit/fcea58198b5d19371ebf31d9bb81357969536cb9))
* **onda-1d:** inputs do projeto + link publico por token (cliente preenche sem login, autosave) + painel admin/projetista ([960afc3](https://github.com/SenaProjetos//commit/960afc355511e5da1e28dc0c76a9c10b354d97c7))
* **onda-2a:** cadastros financeiros (plano de contas, contas bancarias, fornecedores, socios, centros, formas) + permissoes financeiro + extrato proprio por escopo ([754c834](https://github.com/SenaProjetos//commit/754c834599f640d7e58bc4a3e52e06a884bc283a))
* **onda-2b:** lancamentos (ledger unificado, recorrencia mensal, valor efetivo parcial) + contas a pagar/receber com confirmacao e alerta de vencidos ([80400d7](https://github.com/SenaProjetos//commit/80400d7f6d4003a45a342912ffc39495e5a1038e))
* **onda-2c:** folha de projetistas (pagar -> cria lancamento confirmado por tipo, entra no caixa/DRE) + fluxo de caixa (saldo por conta, movimentos) ([06b9448](https://github.com/SenaProjetos//commit/06b9448ecbdbdefad544cd3ab57730cf75d26c16))
* **onda-2d:** importacao OFX + conciliacao bancaria (auto-conciliar matches exatos, criar lancamento da transacao) + DRE/indicadores com export Excel + resumo financeiro do cliente real ([6114e5b](https://github.com/SenaProjetos//commit/6114e5b989c3b3b5fbdd48821315198edecac065))
* **onda-3a:** chat tempo-real (Socket.io) - #geral + canais projeto/disciplina auto-criados + DM, presenca, status do usuario, push+som confiavel em todas as conversas (dor historica) ([6b34afe](https://github.com/SenaProjetos//commit/6b34afe29d25b749026aaec22c17f5c5309800e6))
* **onda-3b:** ponto digital (cronometro, troca de projeto na jornada com contabilizacao - dor historica) + banco de horas + espelho do mes + rateio de horas por projeto ([64c897c](https://github.com/SenaProjetos//commit/64c897c657f2fb8b413530e06165fa0a955ad0f1))
* **onda-3c:** RH self-service (abono com atestado+validacao - dor historica, ferias, clima emocional anonimo) + painel admin (validar abonos/ferias, clima agregado) ([417f71a](https://github.com/SenaProjetos//commit/417f71a7841fb808b32ab320241cd40e5e5d2004))
* **onda-3efg:** folha CLT (rubricas, holerites, fechar->lancamento 2.03 na DRE, holerite por email) + onboarding (templates, checklist admissao) + NF de PJ (upload, validacao, notificacoes) ([042e203](https://github.com/SenaProjetos//commit/042e2037ac0ba44801866dde0abfc1857e77938b))
* **onda-4:** comercial/CRM - funil Kanban dnd-kit (leads, etapas, atividades, converter->cliente), metas mensais, propostas (itens, condicoes %/R$, versoes snapshot, copiar, tabela de preco R\$/m2 x area), pagina publica por token + pixel de abertura + envio por email, fonte 'proposta' no Estudio, aceite gera projeto+disciplinas+canais de chat ([fefbfbf](https://github.com/SenaProjetos//commit/fefbfbfa22221d7fdb4f8c3a6fa2510133b886d3))
* **onda-5:** jurídico, licitações, tarefas, agenda, qualidade, suporte + automações ([05e8b13](https://github.com/SenaProjetos//commit/05e8b136462dcfbc9b2fbd1524a58991e47d9ad0))
* **onda-5:** planejamento/recursos - EAP, gantt linha-dupla, linha de base, matriz de recursos, superalocação ([cbb7dbd](https://github.com/SenaProjetos//commit/cbb7dbd65ffddbe9719c25fe48018397d5e8992d))
* **onda-d:** Estudio de Documentos - editor visual em bandas (drag/resize/snap, paleta, propriedades, undo/redo, versoes), motor de tokens [Campo]/[Sum(X):c2], fontes de dados dos modulos do Hub, preview com dados reais + impressao/PDF, modelo exemplo no seed ([d785e8a](https://github.com/SenaProjetos//commit/d785e8a261304d31bc0d2f5faf8fa476da869a3e))
* **patrimonio:** módulo Patrimônio/TI + papel ti (Mód 16) ([8151b8a](https://github.com/SenaProjetos//commit/8151b8a7674ff082da246998fdcc5a81286523e0))
* **planejamento+recursos:** EAP/gantt, export PDF/print, plano×real, marcos ([e5db021](https://github.com/SenaProjetos//commit/e5db021684e7951959830c9de5243b59ca624aa7))
* **planejamento:** CTA iniciar, caminho crítico (CPM) no Gantt, confirmação ao aplicar (M5) ([62ef373](https://github.com/SenaProjetos//commit/62ef373315d4d4dbba7e0ad86920bf298521feae))
* **planejamento:** gerar tarefa de kanban a partir de item da EAP (link leve) ([f2b701e](https://github.com/SenaProjetos//commit/f2b701e3499c6917de89816611d7d7dfe2918870))
* **planejamento:** P-49 filtro 'com atraso' no cronograma geral ([d56b7ab](https://github.com/SenaProjetos//commit/d56b7ababb1e089b6f0a86d03b09b2b7217f0898))
* **planejamento:** P3 bloco A — EAP gerar/progresso/reagendar/dedup ([835875a](https://github.com/SenaProjetos//commit/835875a78fcce07b64188413d0afeda3af6c7cc4))
* **plataforma:** error boundaries por módulo (isola falhas) (M6) ([f7a4549](https://github.com/SenaProjetos//commit/f7a45498b8836c10cccb3d91d41d7a579e0aa646))
* **plataforma:** sidebar drawer mobile, boards com scroll contido, contraste AA + foco visível (M6) ([dfb4d1d](https://github.com/SenaProjetos//commit/dfb4d1da818b53ccac4f19d2b1d86fc120d5a740))
* **ponto:** espelho com todos os dias do mês, export CSV, tooltip do banco de horas (M5) ([a129c8d](https://github.com/SenaProjetos//commit/a129c8d80a62be426dff0cc164c9f061534154ae))
* **ponto:** suporte offline (fila local + sync) + service worker network-first (PWA) ([fe722d6](https://github.com/SenaProjetos//commit/fe722d6682da045bc63f92837e1a22d30cda0efa))
* **portal:** portal do cliente externo read-only (projetos + disciplinas) ([611a2d1](https://github.com/SenaProjetos//commit/611a2d10c85ed1988181eb46e37ea27ab154371f))
* PostgreSQL 17 nativo (porta 5433) + Prisma 7 configurado com adapter pg ([4a69ddd](https://github.com/SenaProjetos//commit/4a69ddd7f05bed8abc0f93076550c7d8d13df898))
* **preferencias:** adiciona categoria risco_projeto e status_report nas notificacoes ([55a1236](https://github.com/SenaProjetos//commit/55a1236ab635d32bff29415a0aeea49dc63192a9))
* **preferencias:** opt-out de notificacoes por categoria (prazo, inadimplencia, certidao, licitacao, digest) ([9964302](https://github.com/SenaProjetos//commit/9964302e376810e308e4a139d0e6d20645b92961))
* **projetos,financeiro:** N-27 atalho lancar no projeto; N-50 filtro meus projetos ([db2fd8e](https://github.com/SenaProjetos//commit/db2fd8ed224ced40919539d33b32a04d7af658ab))
* **projetos,tarefas:** editar projeto completo, numeração sem hífen ([83c0d59](https://github.com/SenaProjetos//commit/83c0d59031c36cbd5049f879f714b3211462f269))
* **projetos,tarefas:** oculta valor de disciplina p/ CLT, trava edição de tarefa ([596d4e5](https://github.com/SenaProjetos//commit/596d4e51bd3144fee2d290506adb8a9ffc50bad2))
* **projetos,uploads:** disciplinas novas, tipo Aprovação, categoria Recebidos ([d292f52](https://github.com/SenaProjetos//commit/d292f528c709e2f3f4352db70c061afebb6e3bd7))
* **projetos+dashboard:** Inputs de Start (briefing) + herocard + preferências (Etapa 3) ([c76452c](https://github.com/SenaProjetos//commit/c76452cf1503c99067004f98cf0ca2940ba90a6e))
* **projetos:** auditoria projetos — saúde, timeline, equipe c/ papel, pranchas auto, KPIs ([79ebf3a](https://github.com/SenaProjetos//commit/79ebf3ad5dbce79cce2c1bf0e83b14420daab3a8))
* **projetos:** bloco 2 - pranchas por disciplina + SLA de entregas ([8b52021](https://github.com/SenaProjetos//commit/8b520216e9f688df61c97b950cffdf014788caea))
* **projetos:** botao para adicionar membros manuais a equipe ([0e7833c](https://github.com/SenaProjetos//commit/0e7833c9b8c27af3da6677a438eea7fb34c4b537))
* **projetos:** Lista Mestre, explorer de arquivos e historico ([3c91de2](https://github.com/SenaProjetos//commit/3c91de26d3fa5c0d465c4ec68e3fe13cbeaa294d))
* **projetos:** N-03 saúde do projeto na lista + fix(p-57) revalidação de cronograma e dashboard ([b81704e](https://github.com/SenaProjetos//commit/b81704eee0958842147d3046f4c49a14c8cb0ee6))
* **projetos:** N-08 — pagina Meu trabalho (disciplinas atribuidas ao usuario em projetos ativos) ([56683e0](https://github.com/SenaProjetos//commit/56683e067116027a69a35ed90203d498e99a8c51))
* **projetos:** N-19 — composição de custo e margem projetada na margem ([2df7c57](https://github.com/SenaProjetos//commit/2df7c571ddd622a2f491dd30c41b57a6f1b1cc3e))
* **projetos:** N-26 — faturar por entrega validada (complemento de receita) ([f8fb63d](https://github.com/SenaProjetos//commit/f8fb63dc1ddfa51c9b8b4365a6bf3bbb9fa3cf15))
* **projetos:** N-53 — duplicar projeto com opções (responsáveis, membros, EAP, composição) ([6207ae4](https://github.com/SenaProjetos//commit/6207ae4d4309bb4754fec0dabbe3ac9f65f14c98))
* **projetos:** N-54 canal por disciplina no card + criarDisciplina cria canal ([23019cc](https://github.com/SenaProjetos//commit/23019ccaf353582b7ef1c0bbeb848e8e902eca1b))
* **projetos:** onda P0 — quick wins e coerência ([27a92e9](https://github.com/SenaProjetos//commit/27a92e947ea5c323cd37bf95cca5e6804cd96d07))
* **projetos:** onda P5 — CRUD disciplinas, máquina de estados, catálogo, checklist, riscos, carteira CSV ([3846d28](https://github.com/SenaProjetos//commit/3846d28f9b321d2bb3f38393bad314c4630ff4f2))
* **projetos:** ordenação, filtros e paginação na listagem (M2.1) ([b8514dc](https://github.com/SenaProjetos//commit/b8514dc5f86aa2f2afb2bff13f081c6466ef4b14))
* **projetos:** P-25 — atalho lançamentos filtrado por projeto (defaultProjetoId via URL) ([350debb](https://github.com/SenaProjetos//commit/350debbe8bb3a86240637281f4ac439a732142a1))
* **projetos:** P1 backbone — custo real integrado ao financeiro (P-19/P-20/P-21) ([ecf6880](https://github.com/SenaProjetos//commit/ecf688010d1cc22f99a67fa2ad5b508ffd230d76))
* **projetos:** P2 — receita/contrato (valor de contrato + parcelas/recebíveis) ([41e0c6c](https://github.com/SenaProjetos//commit/41e0c6c993ab93da521fd4ca757fdd1a382e846d))
* **projetos:** P3 bloco C — custo de horas do mês corrente e plano × real ([9925089](https://github.com/SenaProjetos//commit/99250890cc58bfd8a2c562bb7b49deacf2de80bd))
* **projetos:** P4 — visão geral & UX (abas, KPIs, kanban, gantt, donut) ([23934eb](https://github.com/SenaProjetos//commit/23934ebf5328b2ad359a08d3fc9b15946282b98b))
* **projetos:** P6 — colaboração, portal do cliente, EVM e jobs de projeto ([f674409](https://github.com/SenaProjetos//commit/f6744097608f3bb7927e82ad3aa6e49d1bfe0e82))
* **projetos:** progresso geral, duplicar projeto, inputs colapsável quando vazio (M5) ([9ddac45](https://github.com/SenaProjetos//commit/9ddac45fa83580a6659e0f27fe8e0fc3d1ffd68c))
* **projetos:** StatusBadge nas disciplinas, alerta de atraso no detalhe, toggle tabela/kanban (M1.5/M4/M2.5) ([6c52fb0](https://github.com/SenaProjetos//commit/6c52fb0e029dd7f7475a15f344cb53cf4ed5d0af))
* **projetos:** visualizador de pranchas PDF com apontamentos → tarefas → revisão ([d09b747](https://github.com/SenaProjetos//commit/d09b747ccedf38498904cb789a6e998f4c55ee74))
* **pwa:** favicon SVG que acompanha o tema, com fallback PNG ([e2cdd6f](https://github.com/SenaProjetos//commit/e2cdd6fb45086a00af8113c00c86b86933bca777))
* **qualidade:** linha de tendência do índice de retrabalho (SVG) ([48a94be](https://github.com/SenaProjetos//commit/48a94bed54476e92f9d409e918713f6120cd9b74))
* **recursos:** filtro por projeto, heatmap mensal, sugestão de rebalanceamento (M5) ([036ea7e](https://github.com/SenaProjetos//commit/036ea7e2b111079be356d9fba5f48884e86a4f96))
* **recursos:** P3 bloco B — matriz respeita período e ausências ([c9b09f7](https://github.com/SenaProjetos//commit/c9b09f7c27ffca97f4c7dcc28ca57dd6a9c988a6))
* **refinos:** agenda×prazos de tarefa, briefing público por token, PDF do relatório (Etapa 5) ([8958bb6](https://github.com/SenaProjetos//commit/8958bb69997684e958d4a66efa370516d4306224))
* **rh-admin:** progresso onboarding X/Y, histórico de NFs validadas, prazo do banco de horas (M5) ([d6951f9](https://github.com/SenaProjetos//commit/d6951f9de9abc8b5101b01c49c187ce626c25bbb))
* **rh:** bloco 1 - dependentes + dedução IRRF por dependente + feriados ([c51e295](https://github.com/SenaProjetos//commit/c51e295d3e216e2d13ffed464f9d0afd2b0c4dca))
* **rh:** bloco 3 - geração automática de folha CLT + cron RH noturno ([75175ba](https://github.com/SenaProjetos//commit/75175ba5f1596db11f62c622f25e5994303b11dd))
* **rh:** CRUD de Pessoas Jurídicas + gestão de membros (item 6) ([de87070](https://github.com/SenaProjetos//commit/de87070e8911de74027adff926c9620a3295b221))
* **rh:** edição e detalhe do cadastro completo + máscaras (item 4) ([18c96bb](https://github.com/SenaProjetos//commit/18c96bb3c4bac9fe563c3019f72d7115cf5eee02))
* **rh:** fechamento automatico de banco de horas no dia 1 de cada mes ([bec26eb](https://github.com/SenaProjetos//commit/bec26eb71c5c73d0a77a00de2537e23239fa7af3))
* **rh:** GerarDocumentoButton extrato do projetista na pagina RH ([d2f9bce](https://github.com/SenaProjetos//commit/d2f9bcecbfbd6020f3485c15bf7dd5cd16a52c48))
* **rh:** minhas solicitações, upload customizado de atestado (M5) ([cb9bc7f](https://github.com/SenaProjetos//commit/cb9bc7fdd0b320b71818dabe8465b3db770817b0))
* **rh:** P-25 — alerta mensal de rateio de horas em aberto ([12dc71e](https://github.com/SenaProjetos//commit/12dc71ec026e631578a7624f921ec9fbbfcd6e4a))
* **rh:** produtividade — concluidaEm, atrasos de EAP e export CSV (item 7) ([e721512](https://github.com/SenaProjetos//commit/e72151216a738e31548ced47bb4d8ad2739fff56))
* **rh:** relatório de produtividade por projetista (item 7) ([2641318](https://github.com/SenaProjetos//commit/2641318b47c6b9297e6c2f2127d6c48f826d653f))
* **rh:** wizard de cadastro completo de colaborador + PJ (itens 4, 6) ([9bdb9f7](https://github.com/SenaProjetos//commit/9bdb9f76ab1959a68decf0e1956ec290391b13dc))
* scaffold inicial Next 15 + TypeScript + Tailwind 4 + deps base ([d852a4c](https://github.com/SenaProjetos//commit/d852a4c364e67446a26a510c37d2359d6a0e17fd))
* **schema:** add ContratoLicitacao + AditivoContrato models + migration ([89035e1](https://github.com/SenaProjetos//commit/89035e1045ae6964a00259b2d104030da2e33aec))
* **schema:** add ContratoLicitacao.valorHomologadoBase + backfill migration ([c714b77](https://github.com/SenaProjetos//commit/c714b7705348bab86119ffd46e9a0a61f40b2505))
* **schema:** add LicitacaoMetricaMensal snapshot model + migration ([4c11bc3](https://github.com/SenaProjetos//commit/4c11bc3debefa265bd8345887294813b7fa166a5))
* **schema:** add MatrizRiscoItem + ReajusteContrato models (Task 4.1) ([b018b43](https://github.com/SenaProjetos//commit/b018b434b14bb3045d3ce0984887da6b082f3382))
* **schema:** Estúdio v2 — numeração de gerados, DatasetDocumento, BlocoDocumento, compartilhamento de modelo + migração ([94dd412](https://github.com/SenaProjetos//commit/94dd412e694228119beb86f3ac903a60543ac245))
* **schema:** motivoPerda (Lead), categoria (Cliente), prioridade/categoria (Ticket), AceiteDocumento + migração ([49c42ad](https://github.com/SenaProjetos//commit/49c42adeb32614d1ec207ed5aec3af00a59d8400))
* **schema:** PNCP fields on Licitacao + IntegracaoPNCPLog model ([62ee505](https://github.com/SenaProjetos//commit/62ee505841e56f66993a052e1979d3a7a220a288))
* **schema:** responsável técnico + subcontratação (task 6.1) ([1849f7c](https://github.com/SenaProjetos//commit/1849f7cfe1cb69fe7293aace3d0b1fdae9f02710))
* **schema:** sanções + ResultadoLicitacao (task 7.1) ([bdc2f9f](https://github.com/SenaProjetos//commit/bdc2f9f93f2d1b556ef4ed832f43cd862beeba4e))
* **schema:** viabilidade go/no-go por licitação + migration ([ff80ccd](https://github.com/SenaProjetos//commit/ff80ccdf0aa7664b97389aa7e279fe53b08f91de))
* **seed:** ponto (6 meses) + PJ no seed-demo ([ae127f6](https://github.com/SenaProjetos//commit/ae127f613380c0b7fd3741cd126c0338795a3803))
* **suporte:** filtro meus/todos, SLA visível, notifica autor na mudança de status (M5) ([ddedd75](https://github.com/SenaProjetos//commit/ddedd751c6bcca71ba2536a02375308c9020a53b))
* **suporte:** prioridade e categoria de ticket (M5 schema) ([2093bd2](https://github.com/SenaProjetos//commit/2093bd215db9e015f1a880605957567926c667fc))
* **tarefas:** filtros (projeto/responsável/período) e busca no quadro (M2.3) ([fe731a0](https://github.com/SenaProjetos//commit/fe731a0802f55aed790ddf74dfbb2a9690e5443e))
* **tarefas:** Tarefa.concluidaEm + registro na conclusão ([0c45bed](https://github.com/SenaProjetos//commit/0c45bed885382163f950cce49f6dbf2cb6353199))
* **tarefas:** vista lista alternativa ao kanban (M2.5) ([cbb577d](https://github.com/SenaProjetos//commit/cbb577d51c0a9ea360650cc900817f4ac978710f))
* **ui:** adota EmptyState nos estados vazios (M1.3, ~78 sites) ([5420041](https://github.com/SenaProjetos//commit/5420041040b18f0881256172aa5eebae15d225f1))
* **ui:** brlInteiro (moeda sem centavos) em lib/utils ([f7b05fe](https://github.com/SenaProjetos//commit/f7b05fec247fc895635d11590b8d5939e1faaab7))
* **ui:** componente EmptyState ([7c433b2](https://github.com/SenaProjetos//commit/7c433b2876ee3ad96bd449272e514d692d886336))
* **ui:** ConfirmDialog + useConfirm com provider no dashboard ([b045f4e](https://github.com/SenaProjetos//commit/b045f4e48120dda859ca060d0491680e4e1f0cba))
* **ui:** formatadores brl/data centralizados em lib/utils ([3559514](https://github.com/SenaProjetos//commit/3559514bc6e0fff8c1cfd4ff5a4a1e354bf62721))
* **ui:** primitivos de listagem (parseListParams, useSetParams, SortableHead, Pagination) ([bd6c65d](https://github.com/SenaProjetos//commit/bd6c65dc31e513fa4eafa30d82a6d739cfc4a114))
* **ui:** prop loading no Button (spinner + disabled) ([a95059f](https://github.com/SenaProjetos//commit/a95059fd978a39a0d3c037dfd32383e9a174db59))
* **ui:** quick wins (Etapa 2) — projetos, tarefas, suporte, ponto, shell ([a231eed](https://github.com/SenaProjetos//commit/a231eed1e71528d279f13452a4759d1bb6b4d09a))
* **ui:** StatusBadge (cor+ícone) nos status + aria-labels no clima RH (M1.5) ([e6365e5](https://github.com/SenaProjetos//commit/e6365e50cabc9eb573bfa4f51a9c9f8bac17814e))
* **ui:** StatusBadge com ícone por tom (acessibilidade daltonismo) ([251b768](https://github.com/SenaProjetos//commit/251b768fd3e02c3f6c26c985b70388e0ef4d6132))
* **uploads:** aceite digital do cliente (N-43) + marco de EAP no schema (N-18) ([2d650da](https://github.com/SenaProjetos//commit/2d650da9b579bfbf0dcb7b7def69d0d0eb8520fb))
* **uploads:** validação parcial de entregas arquivo a arquivo ([6bfb0c9](https://github.com/SenaProjetos//commit/6bfb0c9567377c58fdcb6dfbbf9e506e9a0c0788))


### 🐛 Correções

* **#1,#2:** codigo de projeto com traco + selects mostram rotulo ([27be343](https://github.com/SenaProjetos//commit/27be343251929a061b09e0e3a8460f9422c6f483)), closes [#1](https://github.com/SenaProjetos/senahub/issues/1) [#2](https://github.com/SenaProjetos/senahub/issues/2) [#1](https://github.com/SenaProjetos/senahub/issues/1) [#2](https://github.com/SenaProjetos/senahub/issues/2)
* **auditoria:** classifica ActionError como 'rejeitado', não 'falha' ([c0b3fd3](https://github.com/SenaProjetos//commit/c0b3fd300bb41b3c3abffb02d4fe14031dc65da3))
* **auditoria:** label para editar-compromisso ([805dd44](https://github.com/SenaProjetos//commit/805dd44929ad43b2648fe491cb2b27b5ed9cdd98))
* **auth:** corrige precedência de operador na mensagem de erro do login ([6ea8618](https://github.com/SenaProjetos//commit/6ea8618a13b3e1801af50d631ec20ed4fc7f82c5))
* **chat:** avatar do autor sumia para quem não tem foto ([1621a3f](https://github.com/SenaProjetos//commit/1621a3fea8f8b7239426951f4f2f49a16b325706))
* **chat:** badge de não lidas colidia com hover; separa projeto × disciplina ([fc0a064](https://github.com/SenaProjetos//commit/fc0a064a8e12d948bafb7a20a275c3c1b2655dac))
* **chat:** barra de ações do hover estourava a margem direita ([2516ac7](https://github.com/SenaProjetos//commit/2516ac7959186b220af3ad6dc10e34f6f3768fd0))
* **chat:** ConfirmProvider não cobria o FloatingChat ([97a2549](https://github.com/SenaProjetos//commit/97a2549790e8b7d316804eeb616131c4960b9923))
* **chat:** conter altura da lista de canais (min-h-0) - parava de vazar a pagina ([0a8b64e](https://github.com/SenaProjetos//commit/0a8b64e87b7546f4737c02e2f8dcf98bc43415a0))
* **chat:** largura do chat flutuante (sm:max-w-sm do DialogContent espremia para ~384px) ([bb1c75a](https://github.com/SenaProjetos//commit/bb1c75a0ec53c03997a63d20dfa920e0fbedd85b))
* **chat:** microfone bloqueado globalmente pela Permissions-Policy ([95563a0](https://github.com/SenaProjetos//commit/95563a04966caa8910a3825577fd54e5cce4bb32))
* **chat:** snapshot inicial de presença ao conectar ([5367600](https://github.com/SenaProjetos//commit/5367600b58ee0b79d59643305ef077c0eeab3ab8))
* **clientes:** remove texto de roadmap interno do detalhe ([2a80219](https://github.com/SenaProjetos//commit/2a802191b630be3e8a8acda54be76c9dc6537cba))
* **core:** auditoria não pode falhar nem mascarar sucesso de action ([a7439a9](https://github.com/SenaProjetos//commit/a7439a9fe1445542b89f061e2b20feb5a89b716e))
* **dashboard,chat,ui:** KPIs por escopo, card overflow, chat e server ([76bd15c](https://github.com/SenaProjetos//commit/76bd15c3cbed1de891dce6d325f63405ae755660))
* **dashboard:** previsto original por vencimento na série de receita ([404f815](https://github.com/SenaProjetos//commit/404f815e28a59a59a68287a55f7d2990470aa263))
* **data:** rollout formatarData/formatarDiaMes nos remanescentes (M1.2) ([95c95d3](https://github.com/SenaProjetos//commit/95c95d3e4bb2623551929041c8ee5e03d77b1e72))
* Decimal->number no funil comercial + Button nativeButton=false quando ha render ([f2de656](https://github.com/SenaProjetos//commit/f2de6568502ff8326bb817db4659642214d17669))
* **deploy:** .bat adota pasta existente sem .git (ZIP) e sincroniza com o remote ([1c17b22](https://github.com/SenaProjetos//commit/1c17b229f878adb73af3364661cf229154db32aa))
* **design:** fidelidade ao mockup - fonte aplicada, card com acento+sombra, chips ([b6d8242](https://github.com/SenaProjetos//commit/b6d8242964e137a02b49191f034d4413b74ec092))
* **documentos:** selects do 'Novo modelo' com w-full (label longo vazava do modal) ([5d8c271](https://github.com/SenaProjetos//commit/5d8c271b59eaede62fc7a5adfb5fec0deb23b921))
* DropdownMenuLabel sem Menu.Group (crash no menu de perfil/logout) ([79d3494](https://github.com/SenaProjetos//commit/79d3494551075b69774acb15498f752be4a1e7f1))
* **estudio:** estimativa de [Paginas] baseada em altura das bandas ([69a6087](https://github.com/SenaProjetos//commit/69a6087773c5dfb65bd9e98207bd0f6ddef43830))
* **ferramentas:** recarregar campos ao abrir cálculo recente ([cc3a7c1](https://github.com/SenaProjetos//commit/cc3a7c15d43a5123cc2a0ebaf54521a237fe1667))
* **ferramentas:** resolve registry no cliente (boundary RSC do ícone) ([969f429](https://github.com/SenaProjetos//commit/969f4295fb22a67ed41cb4e3c026abd5bee38718))
* **financeiro:** hub usa podeVerFinanceiro (inclui sócio) — item 5 reaudit ([04dd350](https://github.com/SenaProjetos//commit/04dd350c667ce60ec7185fda6e86a3a4ecc34fbf))
* **licitacoes:** copiar arrays de default na config (evita mutação compartilhada) ([5d57914](https://github.com/SenaProjetos//commit/5d5791458de1d6fdea74939851614870ff5706d7))
* **licitacoes:** migration de backfill idempotente p/ valorHomologadoBase (deploy-safe) ([14f72fc](https://github.com/SenaProjetos//commit/14f72fc1b2983450be06302a9a12b96e25b2b849))
* **planejamento:** matrizRecursos inclui projetos em_andamento e concluido (P-41) ([a4b2e62](https://github.com/SenaProjetos//commit/a4b2e6281b751d02e82dd816bae884265ea62c8b))
* **projetos:** equipe derivada de responsaveis ∪ membros manuais ([f17a3a9](https://github.com/SenaProjetos//commit/f17a3a94f50ebd085d62b40832f5105f7fef2714))
* **projetos:** menu de acoes usa onClick (base-ui nao dispara onSelect) ([3510eac](https://github.com/SenaProjetos//commit/3510eacf155286ce8780484afa6db90d7999b262))
* **projetos:** não passar Decimal cru para a lista (client component) ([eda81eb](https://github.com/SenaProjetos//commit/eda81eb7d9927bedd3cc46dbfc01aa49b433d8d3))
* **projetos:** responsavel de disciplina entra na equipe do projeto ([8cdaa66](https://github.com/SenaProjetos//commit/8cdaa663ec4e90795f050817b2b2904ce6f50110))
* **select:** popup nao corta opcoes longas ([e389704](https://github.com/SenaProjetos//commit/e38970479b1310dbff5dcb01ffba6e1e415ffa6c))
* serializa Decimal->number nas queries de lancamentos e folha (Client Components) ([139e188](https://github.com/SenaProjetos//commit/139e18817e490a674722a824bc016af13fbd9493))


### ⚡ Performance

* chat flutuante carrega dados sob demanda (remove queries do chat de toda navegacao) ([bc9934f](https://github.com/SenaProjetos//commit/bc9934f11f1ad4a585299db587518b54e104ebdf)), closes [#9](https://github.com/SenaProjetos/senahub/issues/9)
* **documentos:** lazy load do editor via next/dynamic (M6) ([62bc7d2](https://github.com/SenaProjetos//commit/62bc7d24f46daabd483d489b00ea1fc5e247ba3e))


### ♻️ Refatorações

* **comercial:** usa brl/brlInteiro de lib/utils ([c2b14b5](https://github.com/SenaProjetos//commit/c2b14b5d123f2be64f79748258042a9637163ef5))
* **disciplinas:** reorganiza catálogo (Fase A do conselho de FE) ([159d5d2](https://github.com/SenaProjetos//commit/159d5d25729ed95c783eab1efdd35c1b7f93f737))
* **ferramentas:** keys semanticas (slugs) e nome amigavel na UI ([dce67b1](https://github.com/SenaProjetos//commit/dce67b1ef6a3efc01f932d6f740ce85880a2484e))
* **financeiro:** usa brl/brlInteiro de lib/utils ([f23fc3f](https://github.com/SenaProjetos//commit/f23fc3f70cd404e7fb3d9481c719068cdbec266f))
* **licitacoes:** extract includeDetalhe + mapLicitacaoDetalhe, add obterLicitacao + listarLicitacoesResumo ([97ee66b](https://github.com/SenaProjetos//commit/97ee66ba304e646c8481548eae0fc1c31f7152ef))
* **licitacoes:** lista enxuta com linhas linkadas para detalhe (R4) ([95a76ce](https://github.com/SenaProjetos//commit/95a76cee266c012b21b596e85dcabac6c6f24d3a))
* **licitacoes:** split detail view into licitacao-detail-view.tsx ([10e886b](https://github.com/SenaProjetos//commit/10e886b144f55a2301d16a60eaac1fa9ea4110aa))
* **licitacoes:** unifica brl em lib/utils (_shared re-export + Intl) ([3aa835f](https://github.com/SenaProjetos//commit/3aa835fa7f7368ef9952a6c333705553ca5a01cf))
* **rh:** usa brl de lib/utils ([64f592e](https://github.com/SenaProjetos//commit/64f592ee920c9801e5a2521c853b51c495cbde20))
* **ui:** formatarData/DiaMes de lib/utils (parcial agentes) ([209a0fd](https://github.com/SenaProjetos//commit/209a0fd6a2fbd579d3146286062c48d38257ed35))
* **ui:** formatarData/MesCurto/DiaMes de lib/utils (rollout data) ([9c23538](https://github.com/SenaProjetos//commit/9c235388accdf90edf9c6f0e2d551566db494b31))
* **ui:** usa brl/brlInteiro de lib/utils (restantes) ([da88ff0](https://github.com/SenaProjetos//commit/da88ff060d6d355515292e70e8d58740dd21b7c7))
* **ui:** window.confirm -> useConfirm (ConfirmDialog) ([47e92ac](https://github.com/SenaProjetos//commit/47e92ac686f083842852db25319983419b1e37e8))
