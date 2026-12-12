# Zod fora do bundle do navegador

Data: 2026-12-09. Situação: concluído. Passos 1 e 2 em 2026-12-10; 3 (ferramentas e estudos ficam como exceção) e 4 (guarda) em 2026-12-11.

## Problema

O build de produção manda o Zod inteiro (chunk de **94 KB gzip**) para o navegador em **50 das 222 páginas**.
A mediana de JS por página é 390 KB gzip, então nessas telas o Zod é cerca de 15–25% do que se baixa e se
interpreta. Entre elas estão telas muito usadas: Lançamentos, Contas, Cadastros do Financeiro, Funil, Clientes,
Pessoas, Arquivos, EAP, Disciplinas, Preferências e Minha ficha.

O navegador quase não usa o Zod. As telas importam uma função ou constante de um módulo puro, e esse módulo
também declara um `z.object(...)`. O Zod 4 clássico não sai no tree-shaking: um `import { z } from "zod"` traz a
biblioteca inteira.

## Como foi medido

- Tamanho por página: `.next/app-build-manifest.json` do `npm run build`, com o gzip de cada chunk. O chunk do
  Zod começa com `t.s(["z",…` e exporta `ZodAny`, `ZodArray` etc.
- Caminho até o Zod: grafo de imports a partir de cada `page.tsx` e dos seus `layout.tsx`. A busca passa pelos
  componentes de servidor até um arquivo `"use client"` e daí segue o grafo do cliente. Arquivos `"use server"`
  e `import type` ficam fora. O script deu as mesmas 50 páginas do build. Ele está descrito no passo 4, que o
  transforma em guarda.

## Onde o Zod entra (módulos que importam `zod` e chegam ao cliente)

Ordem: quantos componentes de cliente alcançam o módulo.

| Módulo | Componentes | O que o cliente usa dele |
|---|---|---|
| `lib/campos/email.ts` | 57 | o tipo `email` do catálogo; o Zod serve só para `z.string().email()` |
| `modules/ferramentas/calc/*.ts` (25 motores) + `ferramentas/savefile.ts` | ~25 | a função de cálculo; o `entradaSchema` mora no mesmo arquivo |
| `modules/planejamento/{execucao,pausas,anotacao}.ts` | EAP e planejamento | `execucaoDaCelula`, `textoDaPausa`, `resumoDaAnotacao`… |
| `modules/planejamento/relatorios/parametros.ts` | relatórios | constantes (`DIMENSOES`, `CARTOES`…) |
| `modules/treinamentos/capitulos.ts` | 3 páginas de Guias | `formatarTempo`, `capituloAtual` |
| `modules/documentos/schema.ts` | carimbos, compor proposta | tipos e funções do esquema do documento |
| `modules/inputs/modelo-schema.ts` | inputs, modelos de briefing | validação do esquema no editor |
| `modules/financeiro/{config/liquidez,liquidez/ajustes,planejador/rascunho}.ts` | planejador | rascunho do navegador, formato dos ajustes |
| `modules/estudos/conteudo.ts`, `estudos/cargas-demanda/conteudo.ts` | estudos | estado do estudo |
| `schemas.ts` de acessos, clientes, engenharia, patrimônio, rh/{catalogos,contas,escalas}, notificacoes/avisos, coordenacao/conflitos | 1–2 telas cada | constantes e enums que moram ao lado dos schemas |
| 5 componentes de `components/ferramentas/*` | 1 página | importam `zod` direto |

## Passos

1. **`lib/campos/email.ts` sem Zod.** Trocar `z.string().email()` por uma expressão regular própria, com teste de
   equivalência contra o Zod (o teste pode importar o Zod porque roda no Node) em uma lista de e-mails válidos e
   inválidos. Medido: as páginas com Zod no cliente caem de **50 para 29**. Saem Lançamentos, Contas, Cadastros,
   Funil, Clientes/[id], Pessoas, Arquivos, Disciplinas, Preferências, Configurações → Usuários e Empresa,
   Juridico, as rotas públicas `/p/assinar`, `/p/inputs` e `/solicitar-cadastro`, entre outras. São cerca de
   10 linhas, e este passo vale sozinho.
   **Feito em 2026-12-10:** `FORMATO_EMAIL` é a expressão `regexes.email` do Zod 4.6.7, e `email.test.ts` confere
   36 casos contra o próprio Zod. Medido no build: 29 de 223 páginas levam o Zod ao navegador.
2. **Separar schema e lógica nos módulos puros compartilhados.** O Zod vai para um irmão `*-schema.ts`, importado
   só pelas actions e pelos serviços. Funções, constantes e tipos ficam no arquivo que o cliente importa. Use
   `z.infer` apenas no lado do schema; o tipo exportado ao cliente é declarado à mão ou com `import type` do
   irmão. Ordem por alcance: planejamento (`execucao`, `pausas`, `anotacao`, `relatorios/parametros`),
   `treinamentos/capitulos`, os `schemas.ts` de módulo que só exportam constantes, `documentos/schema.ts`,
   `inputs/modelo-schema.ts`, financeiro/planejador, estudos.
   Cuidado: onde o NAVEGADOR valida de verdade (rascunho do planejador no `localStorage`, esquema do modelo de
   briefing no editor), o Zod continua necessário no cliente. Esses casos passam para `zod/mini`, que tem
   tree-shaking, ou ficam como exceção na guarda com o motivo escrito.
   **Feito em 2026-12-10.** Os dois casos em que o navegador valida carregam o Zod com `import()` em vez de `zod/mini`
   (não duplica o schema): o planejador lê o rascunho por `planejador/rascunho-leitura.ts` depois da hidratação, e os
   editores de formulário do briefing importam `validarEsquema` só ao clicar em Salvar. Arquivos novos sem Zod:
   `constantes.ts` (acessos, avisos, clientes, conflitos, engenharia, referências, patrimônio, catálogos, contas),
   `rh/escalas/regras.ts`, `proposta-composta/secoes.ts`, `documentos/doc-base.ts` (o estilo padrão virou
   `ESTILO_PADRAO`, conferido contra o `estiloSchema` em `doc-base.test.ts`), `inputs/modelo-campos.ts` e
   `inputs/formulario-impressao.ts`. Arquivos novos com o Zod: `pausas-schema.ts`, `anotacao-schema.ts`,
   `execucao-schema.ts`, `relatorios/parametros-schema.ts`, `treinamentos/capitulos-banco.ts`,
   `relatorio/ajustes-schema.ts`, `config/liquidez-schema.ts`, `liquidez/ajustes-schema.ts` e
   `planejador/rascunho-leitura.ts`. Medido no build: **3 de 223** páginas levam o Zod no carregamento
   (`/ferramentas/[key]` e as duas de estudos, que dependem dos motores das ferramentas — passo 3).
3. **Ferramentas e estudos.** São 25 motores com `entradaSchema` e uma só página (`/ferramentas/[key]`); os estudos
   (`estudos/conteudo.ts`, `estudos/cargas-demanda/conteudo.ts`) usam o motor `electrical-demand` e entram junto. Fazer o mesmo
   corte (`calc/<motor>-schema.ts`) ou deixar como exceção, porque a página já é dinâmica por chave. Decidir na hora
   pelo tamanho medido da página.
   **Decidido em 2026-12-11: ficam como exceção.** Cada motor chama `entradaSchema.parse(input)` dentro de `calcular`
   (valida e completa os padrões, como `gamaF = 1.4`) e a conta roda no navegador a cada digitação, também no estudo de
   cargas. Tirar o Zod daqui é reescrever a validação dos 25 motores à mão, com risco de mudar o resultado de uma
   calculadora de norma, para 3 páginas pouco visitadas. Não vale; a exceção está na guarda com o motivo.
4. **Guarda.** Um teste no estilo dos guardas existentes (`lib/campos/guarda-campos.test.ts`,
   `natureza-nas-consultas.test.ts`): parte de cada arquivo `"use client"` e falha se o grafo de imports chegar a
   `zod`. Ele não segue `"use server"` nem `import type`. A lista de exceções fica no próprio teste, com o motivo
   de cada uma. Sem a guarda, o primeiro `schemas.ts` novo traz o Zod de volta.
   **Feito em 2026-12-11:** `src/lib/zod-fora-do-cliente.test.ts`. Também ignora `import()` (chunk à parte) e falha se
   uma exceção deixar de ser usada. Conferida ao contrário: um `import { z } from "zod"` posto em
   `planejamento/anotacao.ts` faz o teste falhar com o caminho `anotacao-secao.tsx → anotacao.ts`.

## Como conferir

- `npm run build` e somar o gzip por página do `app-build-manifest.json`, antes e depois. O número a acompanhar
  é quantas páginas contêm o chunk do Zod, mais o total de KB gzip das 10 páginas mais usadas.
- `npm test`: os testes de schema e das actions não podem mudar de comportamento. O passo 1 precisa do teste de
  equivalência do e-mail.
- Auditoria em tela: um formulário com e-mail (cliente ou pessoa) continua recusando um e-mail inválido com a
  mesma mensagem.

## Fora do escopo

- Trocar o Zod do servidor por `zod/mini`. No servidor o tamanho não importa, e a API muda em todo schema.
- Outras bibliotecas pesadas no cliente (three, pdfjs, exceljs). Elas já estão atrás de `next/dynamic` ou em
  rotas próprias.
