# Calculadora de vento — pendências depois do plano

Registro do que ficou para depois ao fechar o plano `2026-12-15-calculadora-vento-torres.md` (2026-12-18).

## Decisão do dono

- 2026-12-18: **classe por faixa**, a favor da segurança (Ruling 44, substitui o aviso do Ruling 42). Cada faixa: a maior entre a largura frontal e a altura dela desde o terreno (a do Ca); no pavimento onde duas faixas se encontram, a menor das duas; o TQS recebe a menor entre faixas e direções. A 5.3.2 admite "parte de edificação".

## Fora do código

- Engenheiro confere e assina `docs/engenharia/validacao/vento-nbr6123-2023.md`; só então entra `validacao` no registry.
- Confirmar a licença do ANADEM; baixar as folhas das regiões de trabalho em produção (`docs/DEPLOY.md`); testar uma baixa real pela fila sob `dev:server`.
- Aplicar no `CLAUDE.md` o texto abaixo quando o arquivo não tiver edição pendente de outra sessão.

## Texto para o CLAUDE.md


### 1. Bloco de comandos — logo depois da última linha `npm run smoke:…` (smoke:testes-conflito)

```
npm run smoke:vento                # estudo de vento: IFCs de verdade em processo filho (mm e m, mesmas cotas), IFC de outro projeto recusado antes do processo, forças = entrada escrita à mão, confirmação que caduca (V0, cota do terreno) bloqueia a memória, trava de versão, quem grava, memória em Documento + PDF (sem Chrome = PULADO e a última linha diz INCOMPLETO; `-- --exigir-pdf` faz falhar), sobras de execução morta apagadas no começo, cálculo antigo acao-vento não abre; confere que nada sobrou
npm run terreno:baixar -- --folhas=24L,25L  # baixa as folhas do terreno (ANADEM) para o servidor, por NOME de folha e arquivo inteiro: a coordenada do projeto nunca sai
```

(`smoke:estudos` não está na lista de hoje; fora do escopo desta task.)

### 2. Parágrafo da Ferramentas — trocar na linha do `calc/`

De: `punching, rebar-anchorage, wind-force, unit-convert, …), each `*.test.ts`-covered. No I/O.`

Para: `punching, rebar-anchorage, unit-convert, …), each `*.test.ts`-covered. No I/O. Wind (NBR 6123:2023) is a folder, `calc/vento/` (`edificio.ts` is the entry point), shared with the "Vento" study.`

(O `AGENTS.md`, linha 150, já foi corrigido com o mesmo texto.)

### 3. Parágrafo novo — logo depois de **Estudos (levantamento de cargas por projeto)**

**Vento (NBR 6123:2023)** (`ferramentas/calc/vento/` + `modules/estudos/vento/`, spec
`docs/superpowers/specs/2026-12-15-calculadora-vento-torres-design.md`, ficha
`docs/engenharia/validacao/vento-nbr6123-2023.md`): um motor puro (`calcularEdificio`), duas portas — a calculadora
`vento-nbr6123-2023` (a chave `acao-vento`, da norma de 1988, foi removida e nunca é reaproveitada) e o estudo `vento` do projeto, que
lê estrutura e arquitetura dos IFC (`leitura.ts` → processo filho, só upload DESTE projeto), sugere V0 pelas isopletas e S1 pelo
terreno. **Direção num ponto só** (`ladosDaDirecao`): 0° = vento no sentido +U (o +X do modelo só com o giro do eixo U em 0°; girado,
o bloco do TQS avisa), a convenção do TQS; a face exposta a 0°/180° tem `larguraV`. A classe do S2 é POR FAIXA (`ResultadoEdificio.classes`, 5.3.2): a maior entre a largura frontal e a altura da faixa
desde o terreno; no pavimento de transição, a menor das duas (`LinhaPavimento.classe`). O bloco do TQS leva UM S1 (o maior) e
UMA classe (a MENOR entre faixas e direções, a de S2 maior — Rulings 41 e 44), com aviso quando variam; o atrito (6.1.5) fica fora da tabela e do
TQS, em aviso com cada F'. O vão entre dois pavimentos é da faixa do pavimento de CIMA; laje no nível do terreno não recebe força pela largura dela.
Cada um dos dez `ITENS_CONFIRMAVEIS` guarda a ASSINATURA do que foi conferido: mudou o valor ou algo de que ele depende, caduca — um
campo novo que entra na conta entra também na assinatura. Pendência bloqueia toda saída da memória, também no servidor
(`salvarMemoriaVentoNosArquivos`, `/api/estudos/[id]/memoria`). Nenhum resultado é gravado. **A coordenada do projeto nunca sai do
servidor**: o terreno (ANADEM) é baixado por folha inteira com `terreno:baixar`, nunca por ponto nem `Range`. Vista 3D:
`components/estudos/vento/vista-3d.tsx` sobre o `ViewerEngine` da Coordenação. Em validação (`exigeValidacao`): `validacao` só entra
no registry com a ficha assinada, e aí libera a calculadora e o estudo. Smoke: `npm run smoke:vento`.

## Itens adiados (triagem da revisão final)

### The two quantified items
- **Curve 1.7 of Figure 4:** −0.017 on Ca about 1.7 is −1.0% of force, only for h/ℓ1 10–15 and ℓ1/ℓ2 1–1.5 (a tower under 80 m would have to be less than about 8 m wide). Below the reading error of the chart. LATER.
- **V0:** steps of 0.57–0.6 m/s at V0 32 change q by up to 3.8%. Vitória and BH read above the figure, so they are safe; rounding to 1 m/s already moves V0 by up to 0.5. The map value with a decimal is on screen and the engineer confirms V0. LATER. Outside Brazil: Asunción gets 50 and the Atlantic 33 without the flag, but that needs a wrong coordinate, and the map shows the point. DROP.

### LATER

- T1: CLAUDE.md still cites wind-force (text ready in task-13-claude-md.md)
- T2: no tests for the zg clamp and for z below 5 m in every category
- T3: middle points on curve 1.7 and on the 2.0 arc
- T3: tautological "ponto do meio" test; freeze known readings
- T4: tests at θ 3/6/17/45° and morro to windward
- T5: weak parallelogram test and no test at the 10% boundary
- T6: friction test with terrain level other than 0
- T7: step where a closed loop starts to pull; reach of the Brasília loop
- T7: continuity test across the loops
- T8: repeated rules (friction q, highest class, S1 varies; the 10.2 limit is still copied in memoria.ts)
- T8: svgPerfil and svgPlanta without a convention test
- T8: labels ("-30 m de B", "no topo", repeated titles)
- T9: the Ca used is not labelled in PainelCa
- T9: same aria-label on every band name
- T9: export links in Recentes answer 422 as plain text
- T9: message says "largura U", screen says "Em X"
- T10: a distant element coarsens the grid of the whole floor
- T10: gaps up to 0.6 m are closed; the memory should say so
- T10: nested sub-storeys dropped without a warning
- T10: proc.kill in coordenacao/conversao.ts:44 and georreferenciamento.ts:35 leaves the grandchild alive (other session's area)
- T11: queue without exclusive policy (singletonKey has no effect)
- T11: orphan .parcial and no explicit download time limit
- T11: hill with a gentle lee slope read as talude, S1 up to −0.067 (the "primeira aproximação" warning covers it)
- T11: jumps of 0.084 in mean S1 at terrace fusion
- T11B: three or more features overlap labels in the profile drawing
- T11B: the test lock asks for a warning only for steps of 11 m or more
- T12: web-ifc crash on one real IFC (the calculator is the way out)
- T12: AuditLog stores the whole geometry at each save
- T12: "folhas pedidas" also appears with no worker running
- T12: IFC received from the client is not offered
- T12: an old action id after a deploy says "save again"; only a reload works
- T12B: architecture shifted only in plan is not detected (known limit in the sheet)
- T12C m1: old base without angle offers reuse with swapped widths (entrada-do-estudo.ts, `situacaoDoVencido`); only dev documents can have it, but the fix is one line
- T12C m2: one sentence for a mixed list
- T12C m3: editing the justification rewrites the angle; widths must still match exactly, so the Ca barely changes
- T12/T13: remove the test studies and documents from the dev database

### DROP

- T1: listarCalculos without a screen — harmless
- T2: negative T1 for steel under 1.9 m, z ≤ 0 or NaN — refused at input or without effect
- T2: label of group 2 — fixed
- T2: 0.92·S3 for cladding — out of scope
- T2: NOTA_GRUPO_S3 unused — now used
- T3: name of the "alta nunca passa da baixa" test — wording
- T3: make turbulencia mandatory in the message — the caller passes it
- T3: NaN in the sentence — refused at input
- T3: 2/1 test tolerance — cosmetic
- T4: dt = 0 gives NaN — refused at input
- T4: comments on s1TopoExtremo — cosmetic
- T5: basement cut without tolerance — the 0.05 m rule covers it
- T5: influences only close with top ≥ last level — enforced at input
- T5: alturaDaFaixa NaN — now 0
- T6: messages of first/last index — not reachable from the screens
- T6: key "00:0" — only from a hand-edited file
- T6: transition test uses the engine's own q — the independent script covers it
- T6: unrecorded change of test dimensions — history only
- T6: fictitious lerCa(0,0) in pressure mode — no effect
- T6: 0.15 eccentricity on every floor — safe, and the memory says so
- T6: ℓ1 > 0 guard — enforced at input
- T7: Belém jump of 0.57 — same size as above, in the 30–31 range
- T7: suggestion outside the territory — needs a wrong coordinate
- T7: curves reprojected at each call — fast enough for one point
- T7: report text about Campinas — history only
- T8 (1): moment heading cut — fixed
- T8 (2): ground-floor labels — fixed
- T8 (3): Ca rounding in the XLSX — fixed
- T8 (4): note "em confirmação" — superseded by Ruling 17
- T8 (5): isopleth clipping and Figure 5 labels — sent to T9 by Ruling 16
- T8 (9): file size and test-file name — style
- T9: highlighted floor name may hide in the elevation — the table highlights the row
- T9: vento-form.tsx length — style
- T9: 30 m/s x 30,00 m/s — same value
- T9: .at(-1)! without guard — the list always ends with the base row
- T9: TDD without the red step — history only
- T9: tautological determinism test — harmless
- T10: no automatic mm/m test — the smoke is meant to cover both units
- T10: simple-polygon check after simplification — no failure seen
- T10: --absoluto without guard — command-line only
- T10: taskkill without automatic test; "600 s" in the log — cosmetic
- T11: hill 1.4 km to leeward keeps the crest value — safe side
- T11: wrong comment "<1 m em 3 km" — harmless
- T11: bossVivo repeats getBoss — import cycle, intended
- T11: AmostraPerfil location — style
- T11: samples end at +990 m — enough for the rule
- T11: talude x morro on rounded hills — S1 at or above the norm
- T11: cuesta −0.0067 — about 1% of force
- T11: flat-top hill −0.025 — covered by the "primeira aproximação" warning
- T11: two-sample window without its own test — covered by the random lock
- T11: fused terraces low at z 0 — superseded by 11B and Ruling 31
- T11: two "confira" in a row — wording
- T11B: `fundido` zone rule — safe side
- T11B: excess in terraces under 100 m — safe side
- T11B: dead comment, old probe, exception in the probe-dois test — cosmetic
- T11B: envelope not recoverable on screen — fixed by "Usar a sugestão do terreno"
- T11B: shoulder without a flat stretch — text now says "inferido"
- T12 R1–R3 — fixed in 12C
- T12 N3: slab up to 0.05 m uses the upper width — −0.4% of base shear, accepted
- T12B: round 1 minors — fixed

