# Lançamentos de caixa: tela nova, formulário largo e leitura de documentos

Data: 2026-12-07 · Dono: Ryan · Protótipo: branch `prototipo/lancamentos-2026-12`
(`docs/prototipos/2026-12-07-lancamentos/index.html`, abrir no navegador).

## Decisões do dono (2026-12-07)

1. Lista: variante **A** do protótipo ("extrato por dia") + a faixa **"precisa de atenção"** da C + o aviso de
   **lançamento sem comprovante** da B.
2. Formulário de lançamento **largo** (o trabalho é em tela Full HD), em duas colunas: documento à esquerda,
   campos à direita. Em tela estreita volta a uma coluna.
3. **Auto-preencher** a partir de boleto, nota (NF-e / NFS-e) e comprovante. **OCR permitido** para imagem e PDF
   escaneado: a pessoa confere sempre antes de salvar, então erro de leitura é pego por ela.
4. Fornecedor/cliente que o documento traz e não está cadastrado: **oferecer o cadastro** ali mesmo.
5. **Vários arquivos de uma vez** (lote) entram já na primeira entrega.

## Regras que valem em tudo

- **Nada grava sozinho.** A leitura só PREENCHE campo vazio do formulário (nunca troca o que a pessoa escolheu);
  salvar é sempre um clique da pessoa. No lote, cada linha precisa ser marcada **Conferido** para ser criada.
- **A leitura roda no navegador.** Texto de PDF pelo `lib/ler-texto-pdf.ts` (pdfjs, já usado), XML pelo
  `fast-xml-parser` (já dependência), OCR pelo `tesseract.js` com os arquivos servidos pelo próprio SenaHub
  (`public/tesseract/`, copiados no `postinstall` como o worker do pdf.js). Nenhum documento sai da empresa.
- **Os leitores são puros e testados** (`modules/financeiro/leitura/`), sem Prisma/Next — rodam no navegador.
  O servidor só resolve o que depende do banco: fornecedor/cliente pelo CNPJ/CPF, duplicidade e a regra de
  preenchimento (M2) — action `analisarLeituraDocumento`.
- **Confiança por campo**, mostrada na tela:
  - `exato` — XML, linha digitável com DV conferido, PIX copia e cola com CRC conferido, chave de acesso com DV;
  - `texto` — achado no texto do PDF por padrão (rótulo + valor): "confira";
  - `ocr` — lido de imagem: "confira".
- O **arquivo vira o anexo** do lançamento criado (rota `/api/financeiro/lancamentos/anexo` +
  `adicionarAnexoLancamento`, as mesmas de hoje). Em recorrência/parcelado, só na primeira ocorrência. Já pago =
  é o comprovante (resolve "sem comprovante" na hora).
- Criar continua passando por `criarLancamento` (alçada, período fechado, retenções, casamento com previsão).
  Nenhum caminho novo de escrita de `Lancamento`.

## Leitores (o que cada documento dá)

| Documento | Fonte | Campos |
|---|---|---|
| Boleto bancário | linha digitável (47) ou código de barras (44), colado ou achado no texto do PDF | valor, vencimento, banco — exatos (DV mod10 por campo + DV geral mod11) |
| Conta de consumo / guia | código de arrecadação (48, começa com 8) | valor (exato quando o identificador de valor é 6/7/8/9) |
| NF-e (produto) | XML `nfeProc`/`NFe` | emitente (CNPJ, nome), número, emissão, chave, valor total, duplicatas (vencimentos), retenções (`retTrib`) |
| NFS-e nacional | XML `NFSe`/`DPS` | prestador, tomador, número, competência, chave (50), valor do serviço, ISS retido, IRRF, INSS (CP), PIS, COFINS, CSLL |
| NFS-e municipal (ABRASF) | XML | prestador, número, competência/emissão, valores e retenções pelos nomes ABRASF |
| Chave de acesso | 44 (NF-e, DV mod11) ou 50 (NFS-e) colada ou no PDF | emitente (CNPJ), número, mês |
| PIX copia e cola | BR Code (EMV, CRC16) | valor (se houver), nome e cidade do recebedor |
| PDF com texto (DANFE, DANFSe, boleto, comprovante) | texto do pdfjs | os acima quando o código/linha está no texto; senão CNPJ, valor e datas por rótulo (`texto`) |
| Imagem / PDF escaneado | OCR (`tesseract.js`, português) | o mesmo leitor de texto sobre o texto do OCR (`ocr`) |

- **Despesa ou receita** pelo CNPJ da empresa (Configurações → Empresa): a nota emitida pela empresa é receita
  (o cliente é o tomador); a recebida é despesa (o fornecedor é o emitente/prestador). Sem CNPJ configurado,
  fica o tipo que a pessoa escolheu.
- **Fator de vencimento do boleto**: a contagem recomeçou em 22/02/2025 (fator 1000). Das duas datas possíveis
  (ciclo antigo e novo), vale a mais perto de hoje. Fator `0000` = sem vencimento.

## Duplicidade (aviso, nunca bloqueio)

Na ordem, o primeiro que casar: mesma **chave de acesso**; mesmo **nº do documento + fornecedor**; mesmo
**valor + fornecedor** com vencimento a até 5 dias, em aberto. Aviso com "Anexar o arquivo nele" (não cria) ou
"Criar outro mesmo assim". Cancelado e excluído não contam.

## Fornecedor novo

CNPJ/CPF lido sem cadastro, numa **despesa** → "Cadastrar e usar este fornecedor" no painel; cria pelo
`criarFornecedor` existente (mesma permissão e validação, PF ou PJ pelo tamanho do documento) e já seleciona. O
nome vem do documento; sem nome lido, o botão fica desabilitado. Numa **receita** o painel só avisa "cadastre o
cliente em Clientes": o cadastro de cliente pede mais do que o documento traz (decisão na implementação).

## Lote

Arrastar 2+ arquivos abre **"Lançar vários documentos"**: uma linha por arquivo (até 20), lida em sequência, com
os campos principais editáveis na própria linha (tipo, descrição, contato, valor, vencimento, categoria) e o
aviso de duplicidade. **Criar só os conferidos** — cada linha tem o seu "Conferido". Falha parcial é relatada por
linha (padrão `useLote`), e as criadas saem da lista.

## Lista (variante A)

Regras puras em `modules/financeiro/lancamentos/livro-caixa.ts` (testadas); a tela só filtra no navegador.

- Período no topo (‹ mês ›, Mês/Trimestre/Ano/Tudo/Personalizado, "Hoje"), abrindo no **mês atual**. Link com
  projeto ou centro (margem, rentabilidade) abre em "Tudo"; `?mes=AAAA-MM` abre naquele mês.
- **Dia no livro** (`diaNoLivro`): o pago pelo dia do pagamento (como o Extrato por conta), o em aberto pelo
  vencimento (como o planejador), a data de lançamento só quando falta a outra. Antes tudo andava pela data de
  lançamento, e uma conta lançada hoje para vencer dia 20 caía no dia errado do saldo.
- Contas como botões com o **saldo realizado de hoje** (saldo inicial + o que já foi pago nela); "Sem conta" à
  parte, com a contagem; "Todas as contas" volta tudo.
- Faixa **Saldo no início + Entradas − Saídas = Saldo previsto no fim**, sobre as contas marcadas e o período,
  sem olhar aba nem filtro (senão a conta não fecha). Entradas e saídas incluem as pernas de transferência entre
  as contas marcadas; o **Resultado** embaixo tira transferência e o que está fora do resultado (ADR-0008).
- Situação em abas com contagem: Tudo, Vencidos, Vence hoje, A vencer, Pagos e recebidos, Conciliados,
  Aguardando aprovação, Cancelados. "Tudo" esconde só o cancelado. **Vencido de mês anterior** continua visível:
  a aba Vencidos pega tudo o que venceu até o fim do período, e "Tudo" mostra o aviso "N vencidos de antes de …".
- Filtros secundários (categoria, centro, forma, tag, projeto, valor, agrupar) na gaveta `FiltrosGaveta`, ativos
  como etiquetas removíveis.
- Lista agrupada por dia (total do dia, saldo no fim do dia, marca "Hoje"); situação escrita (não só cor); botão
  Pagar/Receber na linha só quando o próprio menu oferece a baixa; clipe com o número de anexos; "Exportar" num
  menu (XLSX, CSV, imprimir/PDF). O **saldo no fim do dia só aparece na aba Tudo, sem filtro, foco, agrupamento
  nem "Selecionados"**: sobre uma lista filtrada ele não significaria nada.
- **Saldo corrido** (`entraNoSaldoCorrido`): cancelado nunca; o já pago só com a conta marcada — **pago sem conta
  não entra em conta nenhuma** (antes entrava e deixava o saldo negativo sem motivo); o em aberto sem conta entra
  quando "Sem conta" está marcado.
- Faixa **"Precisa de atenção"** (some quando está tudo em dia), sobre o histórico inteiro e sem filtro: a pagar
  vencidas, recebimentos atrasados, vencem hoje, aguardando aprovação, **pagos sem conta** (realizado sem conta)
  e **pagos sem comprovante** (despesa paga nos **últimos 30 dias**, sem arquivo, fora perna de transferência e
  juros/multa — a janela evita marcar todo o histórico do extrato importado). Cada cartão põe a lista naquele
  grupo, em todas as datas, com uma etiqueta removível; as abas somem enquanto isso.
- O cabeçalho tem "Novo lançamento" e o ⋯ com "Lançar vários documentos" e "Transferir entre contas".
- Menus, ações em lote, diálogos (baixa, rateio, transferência, regra, corrigir pagamento) seguem os de antes. A
  largura de coluna arrastável saiu (a lista não é mais tabela).

## Ajustes da auditoria (2026-12-07)

- **Anexo só pelo caminho que a rota gravou**: `adicionarAnexoLancamento` (e o comprovante da Produção) recusa caminho fora
  de `financeiro/lancamentos/<24 hex>.<ext>` (`lancamentos/anexo-caminho.ts`), caminho já ligado a outro anexo e lançamento
  inexistente. Antes, quem tinha `financeiro:gerir` podia ligar — e depois baixar ou apagar — arquivo de outra área do
  storage. As rotas de upload usam `extensaoSegura`, recusam corpo acima do teto pelo `Content-Length` e devolvem erro em
  JSON quando a gravação falha.
- **Pagamento lido só com rótulo** ("data do pagamento", "data da transação", "pago em"…): a primeira data do texto podia
  ser o vencimento. "Comprovante de agendamento" não é comprovante. Pagamento lido no futuro não marca "já pago".
- **Valores diferentes entre os arquivos** (nota cheia × boleto de uma parcela) viram aviso na leitura.
- **Duplicado**: a busca pela chave de acesso é separada da do contato (um contato com 200+ títulos não esconde a chave), e
  o corte em 5 é pela força do motivo (chave, número, valor).
- **Lote**: falha só no anexo conta como criado (repetir criaria outro lançamento) e vira aviso; uma falha de leitura
  marca só a linha; não fecha no meio do lançamento; "Conta dos já pagos" para os comprovantes.
- **Lista**: filtros recolhidos atrás de "Filtros" no computador; contas, abas e período são botões com `aria-pressed`.

## Pendências da auditoria, resolvidas (2026-12-07)

- **Anexo órfão**: o job diário `limpar-anexos-lancamento-orfaos` (04:35, `lancamentos/anexo-orfaos.ts`) apaga o arquivo
  que a rota de anexo gravou há mais de 24 h e nenhum `LancamentoAnexo` usa (também na pasta de comprovantes da Produção).
  Só olha nomes no formato da rota; arquivo antigo de outro formato nunca é tocado.
- **PDF escaneado**: o OCR lê a 1ª página e, sem valor nela, as seguintes até a 3ª; acima disso, avisa.
- **Abas de situação** no padrão ARIA completo (tablist, tab, tabpanel, setas, Home e End).
- **Esqueleto** próprio da rota (`financeiro/lancamentos/loading.tsx`).
- **`tesseract.js-core`** é dependência direta (7.0.0, a mesma do `tesseract.js`); o script de cópia se ancora na raiz.
- **Sem CNPJ da empresa** em Configurações: dois documentos no texto não decidem o contato, e o painel avisa
  (`AVISO_EMPRESA_SEM_CNPJ`).
- **Arquivos menores**: as seções "Planejamento de caixa" e "Retenções na nota" foram para `lancamento-form-secoes.tsx`
  e a baixa em lote para `baixar-em-lote-dialog.tsx`.

## Fora desta entrega

E-mail/WhatsApp como entrada de documentos; leitura por IA externa; conciliação automática a partir do
comprovante (a conciliação OFX segue sendo a do extrato).
