# Detecção de conflitos no jeito do Navisworks — design

Data: 2026-12-05. Origem: vídeo do Ryan mostrando o Clash Detective do Navisworks (a equipe usa o Navisworks hoje; a meta é
adesão). Protótipo aprovado pelo dono no mesmo dia: https://claude.ai/artifact/U3nMbSRDr5sScsmGxXHbYQ ("aprovado, pode fazer
tudo; decisões conforme recomendado").

## O que o Navisworks faz e o SenaHub não fazia

| Navisworks | SenaHub antes |
|---|---|
| Janelas presas à esquerda, abas verticais, fixar/soltar (solto some ao clicar fora), largura ajustável | Um cartão de 320 px flutuando à direita, por cima do modelo |
| Árvore de seleção: arquivo › local › pavimento › classe › tipo/nome | Pavimento › Categoria, um modelo por vez |
| Seleção A × Seleção B escolhidas na árvore até o nível do tipo | Modelo inteiro × modelo inteiro, modelos diferentes |
| Teste salvo (regra), rodado de novo depois | Nada salvo: cada detecção começa do zero |
| Situação de cada conflito (New, Active, Reviewed, Approved, Resolved) comparando execuções | Não existia; "ignorar combinação" ficava no navegador |
| Grupos de conflitos feitos à mão | Só o agrupamento automático por elemento |
| Exibição: cor do Item 1 e 2, esmaecer/ocultar os outros, câmera acompanha | Realce vermelho dos dois, sem controles |
| Itens: caminho de cada elemento na árvore | Nome e categoria |
| Relatório com escolha das situações e cabeçalho por grupo | Relatório HTML (imagem + planta), sem situação nem grupo |

## Decisões

1. **Painel lateral** (`components/coordenacao/painel-lateral.tsx`): todos os painéis do visualizador abrem na lateral
   ESQUERDA, num trilho de abas verticais. Fixado = empurra o modelo; solto = flutua por cima e fecha ao clicar no modelo. A
   largura arrasta pela borda (320–760 px) e, com o fixado/solto, fica no navegador (`localStorage`, preferência pessoal). No
   celular continua a gaveta de baixo.
2. **Árvore de seleção** (`conflitos/arvore-selecao.ts`, puro): todos os modelos carregados numa árvore só, Arquivo › Pavimento
   › Classe › Tipo. Tipo = atributo `Name` do IFC sem o id do Revit no fim (`Família:Tipo:123456` → `Família:Tipo`). A marcação
   vira CRITÉRIOS (série do modelo + pavimento + classe + tipo), não uma lista de elementos: a regra continua valendo na revisão
   nova do mesmo arquivo (mesma ideia dos "search sets" do Navisworks).
3. **Conjunto de seleção** (`ConjuntoSelecaoCoordenacao`): critérios com nome, do projeto, para usar como Seleção A ou B.
4. **Teste salvo** (`TesteConflito`): nome, Seleção A, Seleção B (critérios), tolerância (mm), conferir pela malha. Só o tipo
   "rígido" nesta versão (folga mínima e duplicados ficam para depois). A e B podem ser do mesmo modelo (elétrica × elétrica):
   o motor descarta o par do elemento com ele mesmo e o par espelhado.
5. **A detecção continua no navegador** (o motor já existe e é rápido). O resultado vai ao servidor
   (`registrarExecucaoTeste`), que MESCLA com o anterior pela chave do par de GUIDs (nunca pelo localId, que muda a cada
   conversão). Regra pura `mesclarExecucao`:
   - par novo → **Novo**;
   - par que já existia e foi achado de novo: Novo → **Ativo**; Ativo, Revisado e Aprovado ficam; Resolvido → **Ativo**
     (voltou);
   - par que não apareceu: Novo, Ativo e Revisado → **Resolvido** (automático, com a data); Aprovado e Resolvido ficam.
   Uma execução só vale se todos os modelos citados nas seleções estavam carregados (senão tudo viraria Resolvido); a tela
   confere antes e o servidor recusa sem a lista de séries.
6. **"Desatualizado"**: o teste guarda o `uploadId` usado de cada série; se a série tem revisão vigente diferente, o teste
   aparece como desatualizado (calculado na tela, nada gravado).
7. **Aprovado é do projeto**, com quem aprovou e quando (decisão recomendada e aceita). Substitui o "ignorar combinação" do
   navegador: na tabela, "Aprovar em lote" por marcação. O ignorar antigo saiu.
8. **Grupos** (`GrupoConflito`): nome e comentário, por teste; um conflito está em no máximo um grupo.
9. **Responsável**: uma disciplina do projeto (`Disciplina`); o relatório pode sair um arquivo por responsável.
10. **Relatório**: escolhe as situações que entram e o grupo vira cabeçalho. O resto (imagem, planta) continua igual.
11. **Nomes na tela**: Novo, Ativo, Revisado, Aprovado, Resolvido; Seleção A, Seleção B; Teste.
12. Permissões: ver testes e resultados = `coordenacao:ver` + enxergar o projeto (`veModelosDoProjeto`); criar, rodar, mudar
    situação, agrupar e atribuir = `coordenacao:gerir` + enxergar o projeto. Escrita condicionada (`versao` no teste) para duas
    pessoas rodando o mesmo teste ao mesmo tempo: a segunda recebe "outra pessoa rodou este teste agora".

## Fora desta versão

Folga mínima (clearance) e duplicados; Seleção por propriedade (Pset) nos critérios; BCF dos conflitos; detecção no servidor.
