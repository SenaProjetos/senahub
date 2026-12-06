# Relatório de conflitos — capa, fichas, agrupamento, BCF e Excel (06/12/2026)

Proposta visual aprovada pelo dono em 06/12/2026: `docs/SenaHub relatório de conflitos (proposta visual).html`.
Ponto de partida: o relatório da aba Relatório de um teste de conflito (spec `2026-12-05-conflitos-estilo-navisworks-design.md`
§8), gerado no navegador com uma foto por conflito.

## Decisões do dono (06/12/2026)

1. **Gravidade pela penetração**: leve ≤ 2 cm, média ≤ 10 cm, grave > 10 cm — padrão, ajustável depois pela equipe.
2. **Agrupar**: o mesmo elemento (pelo GUID) de um lado e o mesmo tipo de elemento do outro, com 3 ou mais conflitos, viram
   UMA ficha. Cada conflito entra numa ficha só (a maior ganha). A gravidade da ficha é a do pior conflito.
3. **QR em cada ficha** (além do link).
4. **Logo**: padrão SenaHub; pode trocar para o da Sena Projetos.

## O que muda

| Nº | Melhoria | Onde |
| --- | --- | --- |
| 1 | Foto e planta em JPEG (≈ 26 MB → 2 MB em 40 conflitos) | `engine.fotoDoConflito/plantaDoConflito` |
| 2 | ID do Revit separado do nome (`Família:Tipo:ID`) | `relatorio/elemento.ts` |
| 3 | Planta com o nome do pavimento e um quadro de zoom (segunda planta, 8 m em volta do ponto) | engine + `relatorio/html.ts` |
| 4 | Gravidade com cor e texto, limites em `ConfigSistema` `coordenacao.relatorioConflitos` | `relatorio/gravidade.ts`, `relatorio/ajustes.ts` |
| 5 | Capa com resumo (gravidade, situação, pavimento, tipo de par, responsável) e índice clicável | `relatorio/resumo.ts`, `relatorio/html.ts` |
| 6 | Folhas A4 deitadas (uma ficha por folha), faixa, rodapé com página, campos da reunião | `relatorio/html.ts` |
| 7 | Link e QR que abrem o conflito no 3D: `/projetos/[id]/coordenacao?teste=<id>&conflito=<n>` | `relatorio/qr.ts`, página + painel |
| 8 | Fichas agrupadas | `relatorio/agrupamento.ts` |
| 9 | BCF 2.1 dos conflitos (um tópico por conflito, câmera da foto, GUIDs A/B coloridos, snapshot JPEG) | `relatorio/bcf.ts` + `bcf/writer.ts` |
| 10 | Excel (aba Conflitos com filtro e aba Resumo) | `relatorio/xlsx.ts` |

## Regras

- **Tudo continua no navegador.** Relatório, BCF e Excel saem dos MESMOS conflitos (situações, só marcados, um arquivo por
  responsável — no BCF e no Excel o "por responsável" vira uma coluna, é um arquivo só). BCF e Excel usam `fflate`
  (já no projeto) — nada de exceljs no cliente, nada de rota nova.
- **Os módulos de `conflitos/relatorio/` são puros** (sem DOM, Prisma, Next): recebem os conflitos já com rótulos, imagens
  como data URL e o link pronto. A guarda `pureza-guarda.test.ts` confere.
- **Gravidade** compara em décimos de milímetro (`Math.round(m × 10000)`), para 0,02 m cair em "leve" com limite 2 cm.
  O "só pela caixa" continua com aviso próprio; a gravidade é a da penetração medida.
- **Ajustes** (`coordenacao.relatorioConflitos`): `leveAteCm` (0,1–100), `mediaAteCm` (> leve, ≤ 100), `logo`
  (`senahub | sena`). Valor ilegível no banco = padrão. Edita quem tem `coordenacao:gerir`, na própria aba Relatório.
  Vale para todos os projetos. Auditado pelo `defineAction` (antes/depois).
- **Agrupamento** só no relatório: no teste cada par continua um conflito com situação, responsável e comentário próprios.
  Agrupa dentro da seção (grupo manual do teste); nunca junta seções. Guloso: a maior candidata com o que sobrou ganha;
  empate = a que começa no menor número. Ordem das fichas = o menor número de cada uma.
- **Link**: o painel abre o teste, liga os modelos do teste e foca o conflito (uma vez por visita). Conflito que saiu do
  teste avisa; teste que não é do projeto é ignorado.
- **BCF**: GUID do tópico e da vista derivados do id do conflito (mesma exportação = mesmos GUIDs, para um retorno futuro).
  Situação → `TopicStatus` (Novo/Ativo/Revisado = Open, Aprovado = Closed, Resolvido = Resolved); gravidade → `Priority`;
  responsável → `AssignedTo` (nome da disciplina); comentário na `Description`.
- **Paginação**: capa (1) + índice (18 linhas por folha) + fichas; ficha agrupada mostra 12 linhas e continua em folhas de 22.
  A página é contada pelo gerador (a folha tem altura fixa e esconde o que passar).

## Fora

- Importar o BCF de volta (respostas do Revit) — o GUID estável deixa pronto.
- Logo enviado em Configurações → Empresa (o dono pediu SenaHub ou Sena; os dois estão em `public/MARCA`).
