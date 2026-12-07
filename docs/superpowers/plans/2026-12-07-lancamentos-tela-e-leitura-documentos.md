# Plano: Lançamentos de caixa (tela A) e leitura de documentos

Spec: `docs/superpowers/specs/2026-12-07-lancamentos-tela-e-leitura-documentos-design.md`.
Protótipo (3 variantes): branch `prototipo/lancamentos-2026-12`. Decisão do dono: variante A + faixa "Precisa de
atenção" da C + aviso "sem comprovante" da B; formulário largo; leitura com OCR; oferecer cadastro do fornecedor;
lote de documentos já nesta entrega.

## Tarefas

| # | O quê | Onde | Situação |
|---|---|---|---|
| T1 | Leitores puros: boleto, arrecadação, PIX, chave, XML de nota | `modules/financeiro/leitura/{boleto,pix,chave,xml-nota}.ts` | feito, testado |
| T2 | Texto do PDF/OCR por rótulo, colar, mesclar leituras | `leitura/{texto,ler}.ts` | feito, testado |
| T3 | Análise no servidor (tipo, contato, forma, duplicidade) | `leitura/{analise,service,actions}.ts` | feito, testado (puro) |
| T4 | Preencher só o vazio | `leitura/preencher.ts` | feito, testado |
| T5 | Ler arquivo no navegador (pdfjs + tesseract.js local) | `components/financeiro/lancamentos/leitura/ler-arquivo.ts`, `scripts/sincronizar-tesseract.mjs` | feito |
| T6 | Formulário largo + painel do documento + lote | `lancamento-form.tsx`, `leitura/{painel-documento,lote-documentos-dialog}.tsx` | feito |
| T7 | Lista variante A | `lancamentos-view.tsx`, regras puras em `lancamentos/livro-caixa.ts` | feito, testado (puro) |
| T8 | Spec, manual, novidades, CLAUDE.md | `docs/` | feito |
| T9 | Lint, testes, tsc, build, auditoria nível 4 com tela | — | ver relatório da auditoria |

## Decisões tomadas na implementação

- Cliente novo não se cadastra pelo painel (o cadastro de cliente pede mais do que o documento traz): só aviso.
- "Sem comprovante" olha só despesa paga nos últimos 30 dias, para não marcar o histórico do extrato importado.
- "Pagos sem conta" = realizado sem conta; o em aberto sem conta não é alerta (ainda vai ter uma).
- O dia da linha deixou de ser a data de lançamento: pago pelo pagamento, em aberto pelo vencimento (`diaNoLivro`).
- O saldo do dia só aparece na aba Tudo, sem filtros; a faixa de saldo do período ignora aba e filtros.
