"use client";

import { useId, useMemo, useState, type ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ResultadoArco } from "@/modules/ferramentas/calc/vento/estruturas/arco/calcular";
import type { CasoArco } from "@/modules/ferramentas/calc/vento/estruturas/arco/casos";
import type { EntradaArco } from "@/modules/ferramentas/calc/vento/estruturas/arco/entrada";
import {
  grupoMaisCarregado,
  linhasDoMetodoArco,
  linhasDosPanos,
  retDoArco,
  sentidoDaParede,
  sentidoDaTerca,
  sentidoFh,
  sentidoFv,
  sentidoNoArco,
  tituloDoCasoArco,
} from "@/modules/ferramentas/calc/vento/estruturas/arco/rotulos";
import { gruposDoAtrito } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/complementos";
import { ROTULO_BORDA_ABA, ROTULO_TIPO_ABA } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/rotulos";
import { posicoesDosPorticos } from "@/modules/ferramentas/calc/vento/estruturas/galpao/porticos";
import { ROTULO_SUPERFICIE, rotuloBarra, rotuloSuperficie } from "@/modules/ferramentas/calc/vento/estruturas/galpao/rotulos";
import { fmtKnTf, fmtSinal } from "@/modules/ferramentas/calc/vento/estruturas/unidades";
import { DIRECOES } from "@/modules/ferramentas/calc/vento/tipos";
import { svgArcoCorte } from "@/modules/ferramentas/memoria/diagramas/vento-arco-corte";
import type { PendenciaTela } from "@/modules/ferramentas/vento-tela";
import { CabecalhoCartao, Leitura } from "../cartao-calculadora";
import { fx, ROTULO_DIRECAO, Tabela } from "./galpao-resultado";
import { ListaPendencias } from "./lista-pendencias";

/**
 * Resultado do vento em cobertura em arco, comum à calculadora (`arco-form.tsx`) e ao estudo do projeto: o cartão "Método"
 * (condição e, no aberto, a extensão de 7.2), q e envoltórias, e o caso de carga com o corte do pórtico mais carregado, panos,
 * pórticos (w, Fh, Fv), nós e, no fechado, as paredes; depois atrito, abas (aberto) e terças de fechamento (fechado). Os
 * textos e o sentido em palavras são os da memória (`arco/rotulos.ts`). Sem Zod; sem cálculo (`q` nulo) só as pendências.
 */

const kNm2 = (nPorM2: number) => fmtKnTf(nPorM2 / 1000, 2, "kN/m²");
const kNm = (v: number) => fmtKnTf(v, 3, "kN/m");
const kN = (v: number) => fmtKnTf(v, 2, "kN");
const comPalavras = (valor: string, palavras: string) => (palavras ? `${valor} ${palavras}` : valor);

/** O cartão "Método" (spec do arco §6): a condição, no aberto a extensão por extenso, e os casos. */
export function CartaoMetodoArco({ r }: { r: ResultadoArco }) {
  const [metodo, ...resto] = linhasDoMetodoArco(r.condicao, r.casos.some((c) => c.tipo === "para_baixo"));
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Método" />
      <div className="space-y-1.5 p-4 text-sm">
        <p className="font-semibold">{metodo}</p>
        {resto.map((l, i) => (
          <p key={i} className={i === resto.length - 1 ? "text-muted-foreground" : undefined}>
            {l}
          </p>
        ))}
      </div>
    </Card>
  );
}

/** Lado direito: pendências e avisos, o cartão Método e o que vale para todos os casos. Sem cálculo, só as pendências. */
export function ArcoResumo({
  r,
  pendencias,
  avisos,
  onIrPara,
  depoisDasPendencias,
}: {
  r: ResultadoArco | null;
  pendencias: PendenciaTela[];
  /** Padrão: os do motor. O estudo passa também os do terreno. */
  avisos?: string[];
  /** "Ir para" de uma pendência (padrão: foca o campo pelo id; o estudo troca de etapa antes). */
  onIrPara?: (campo: string) => void;
  /** Logo abaixo das pendências (a calculadora põe ali o cartão das leituras de tabela). */
  depoisDasPendencias?: ReactNode;
}) {
  return (
    <>
      <ListaPendencias pendencias={pendencias} avisos={avisos ?? r?.avisos ?? []} onIrPara={onIrPara} />
      {depoisDasPendencias}
      {r?.q && <CartaoMetodoArco r={r} />}
      {r?.q && <CartaoGeralArco r={r} />}
    </>
  );
}

/** Embaixo, em toda a largura: o caso de carga escolhido e o atrito, as abas e as terças de fechamento. */
export function ArcoDetalhe({ r, entrada }: { r: ResultadoArco | null; entrada: EntradaArco }) {
  const [casoId, setCasoId] = useState<string | null>(null);
  if (!r?.q) return null;
  const caso = r.casos.find((c) => c.id === casoId) ?? r.casos[0] ?? null;
  return (
    <>
      {caso && <CartaoCasoArco r={r} caso={caso} espacamento={entrada.espacamentoPorticos} onCaso={setCasoId} />}
      <CartaoComplementosArco r={r} entrada={entrada} />
    </>
  );
}

/** q por direção, envoltórias (cordas e colunas), terças e telhas, entre todos os casos. */
function CartaoGeralArco({ r }: { r: ResultadoArco }) {
  const tituloPorId = new Map(r.casos.map((c) => [c.id, tituloDoCasoArco(c)]));
  const extremo = (v: number) => comPalavras(kNm(v), sentidoDaTerca(v));
  const casa = (v: number) => (Math.abs(v) < 1e-9 ? "—" : extremo(v));
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Pressão dinâmica e envoltórias" />
      <div className="space-y-4 p-4">
        <Tabela
          rotulo="q no topo (z = h + f) por direção"
          colunas={["Direção", "q estrutura (kN/m²)", "q vedação (kN/m²)"]}
          linhas={DIRECOES.map((d) => [ROTULO_DIRECAO[d], fx(r.q![d].estrutura.q / 1000, 3), fx(r.q![d].vedacao.q / 1000, 3)])}
        />
        {r.envoltoria.cordas.length > 0 && (
          <Tabela
            rotulo="Envoltória por corda (carga normal, entre todos os casos e pórticos)"
            colunas={["Corda (parte)", "Máxima", "Mínima"]}
            linhas={r.envoltoria.cordas.map((b) => [String(b.parte), extremo(b.max), extremo(b.min)])}
          />
        )}
        {r.envoltoria.colunas.length > 0 && (
          <Tabela
            rotulo="Envoltória por coluna (entre todos os casos e pórticos)"
            colunas={["Coluna", "Máxima", "Mínima"]}
            linhas={r.envoltoria.colunas.map((b) => [
              rotuloBarra(b.barra, "duas_aguas"),
              comPalavras(kNm(b.max), sentidoDaParede(b.max)),
              comPalavras(kNm(b.min), sentidoDaParede(b.min)),
            ])}
          />
        )}
        {r.tercas.length > 0 && (
          <Tabela
            rotulo="Terças da cobertura (q da vedação, maior empurrando e maior puxando entre os casos)"
            colunas={["s no arco (m)", "Parte", "Empurrando", "Caso", "Puxando", "Caso", "Vão extremo, empurrando", "Vão extremo, puxando"]}
            linhas={r.tercas.map((t) => [
              fx(t.s, 2),
              Array.isArray(t.parte) ? `${t.parte[0]} e ${t.parte[1]} (divisa)` : String(t.parte),
              casa(t.baixo),
              tituloPorId.get(t.governa.baixo) ?? "—",
              casa(t.cima),
              tituloPorId.get(t.governa.cima) ?? "—",
              casa(t.baixoExtremo),
              casa(t.cimaExtremo),
            ])}
          />
        )}
        {r.telhas && (
          <Tabela
            rotulo={`Telhas e fixação (q da vedação${r.condicao === "aberto" ? "; ±2,0 de 7.2.6" : ""})`}
            colunas={["Região", "Sentido", "Pressão"]}
            linhas={[
              ["Geral", "Sobrepressão, empurra a telha", kNm2(r.telhas.geral.pressao)],
              ["Geral", "Sucção, puxa a telha", kNm2(r.telhas.geral.succao)],
              ["Vãos extremos (Tabela 17)", "Sucção, puxa a telha", kNm2(r.telhas.extremo.succao)],
            ]}
          />
        )}
      </div>
    </Card>
  );
}

/** Um caso de carga: seletor, corte do pórtico mais carregado, panos, pórticos, colunas, nós e paredes (fechado). */
function CartaoCasoArco({
  r,
  caso,
  espacamento,
  onCaso,
}: {
  r: ResultadoArco;
  caso: CasoArco;
  /** Distância entre pórticos (m), para a posição x de cada um. */
  espacamento: number;
  onCaso: (id: string) => void;
}) {
  // Id único: a tela do estudo e a da calculadora não podem repetir o id do seletor.
  const idCaso = useId();
  const titulo = tituloDoCasoArco(caso);
  const itens = Object.fromEntries(r.casos.map((c) => [c.id, tituloDoCasoArco(c)]));
  const grupos = r.porticos.find((p) => p.caso === caso.id)?.grupos ?? [];
  const posicoes = posicoesDosPorticos(r.geometria.a, espacamento);
  const nomeDosPorticos = (porticos: number[]) => porticos.map((k) => `${k + 1} (${fx(posicoes[k]?.x, 2)} m)`).join("; ");
  const corte = useMemo(() => {
    const gs = r.porticos.find((p) => p.caso === caso.id)?.grupos ?? [];
    const mais = grupoMaisCarregado(gs);
    if (mais < 0) return null;
    return svgArcoCorte(r.geometria, gs[mais]!.cargas, `Corte do pórtico — grupo ${mais + 1}, o mais carregado — ${tituloDoCasoArco(caso)}`, caso.tipo);
  }, [r, caso]);
  const nos = r.nos.filter((n) => n.caso === caso.id);
  const parede = r.paredes?.casos.find((c) => c.id === caso.id);
  const colunas = grupos.flatMap((gr, i) =>
    gr.colunas.flatMap((cb) =>
      cb.trechos.map((t) => [
        String(i + 1),
        nomeDosPorticos(gr.porticos),
        rotuloBarra(cb.barra, "duas_aguas"),
        `${fx(t.de, 2)}–${fx(t.ate, 2)}`,
        kNm(t.kNm),
        sentidoDaParede(t.kNm),
      ]),
    ),
  );
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Caso de carga">
        <span className="text-xs text-muted-foreground">
          {caso.tipo === "cpi"
            ? "c = cpe − cpi · positivo empurra a cobertura (sobrepressão), negativo puxa (sucção)"
            : "positivo ↓ comprime a cobertura, negativo ↑ levanta"}
        </span>
      </CabecalhoCartao>
      <div className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,26rem)_repeat(3,minmax(0,10rem))]">
          <div className="min-w-0 space-y-1">
            <Label htmlFor={idCaso} className="text-xs text-muted-foreground">
              Caso de carga ({r.casos.length} casos)
            </Label>
            <Select items={itens} value={caso.id} onValueChange={(v) => v && onCaso(v)}>
              <SelectTrigger id={idCaso} className="h-8 w-full rounded-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {r.casos.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {itens[c.id]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Leitura rotulo="q estrutura" valor={fx(caso.q / 1000, 3)} detalhe="kN/m²" />
          <Leitura rotulo="q vedação" valor={fx(caso.qVedacao / 1000, 3)} detalhe="kN/m²" />
          <Leitura rotulo="cpi" valor={caso.cpi === null ? "—" : fmtSinal(caso.cpi, 2)} />
        </div>

        {corte && (
          // No celular o desenho rola dentro da própria faixa, com largura mínima para os rótulos seguirem legíveis.
          <div className="max-w-4xl overflow-x-auto">
            <div
              role="img"
              aria-label={`Corte do pórtico mais carregado — ${titulo}`}
              className="min-w-[640px] [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: corte }}
            />
          </div>
        )}

        <Tabela
          rotulo={`Panos — ${titulo}`}
          colunas={["Parte (de y = 0)", "Trecho x (m)", caso.tipo === "cpi" ? "c = cpe − cpi" : "c", "Sentido", "q (kN/m²)", "Pressão"]}
          linhas={linhasDosPanos(caso)}
        />
        {grupos.length > 0 && (
          <Tabela
            rotulo="Pórticos por grupo (mesma carga e mesma largura de influência)"
            colunas={["Grupo", "Pórticos (nº e x)", "Largura (m)", "Corda (parte)", "w", "Sentido", "Fh", "Fv"]}
            linhas={grupos.flatMap((gr, i) =>
              gr.cargas.map((cg) => [
                String(i + 1),
                nomeDosPorticos(gr.porticos),
                fx(gr.largura, 2),
                String(cg.parte),
                kNm(cg.w),
                sentidoNoArco(cg.w, caso.tipo),
                comPalavras(kNm(cg.fh), sentidoFh(cg.fh)),
                comPalavras(kNm(cg.fv), sentidoFv(cg.fv)),
              ]),
            )}
          />
        )}
        {colunas.length > 0 && (
          <Tabela
            rotulo="Colunas (paredes y = 0 e y = b)"
            colunas={["Grupo", "Pórticos (nº e x)", "Coluna", "Trecho z (m)", "Carga", "Sentido"]}
            linhas={colunas}
          />
        )}
        {nos.some((n) => n.nos.length > 0) && (
          <Tabela
            rotulo="Nós das terças (primeiro pórtico de cada grupo)"
            colunas={["Grupo", "s no arco (m)", "Força normal", "Sentido", "Fh", "Fv"]}
            linhas={nos.flatMap((n) =>
              n.nos.map((no) => [
                String(n.grupo + 1),
                fx(no.s, 2),
                kN(no.kN),
                sentidoNoArco(no.kN, caso.tipo),
                comPalavras(kN(no.fh), sentidoFh(no.fh)),
                comPalavras(kN(no.fv), sentidoFv(no.fv)),
              ]),
            )}
          />
        )}
        {parede && (
          <Tabela
            rotulo="Zonas das paredes (Tabela 6)"
            colunas={["Zona", "Superfície", "Retângulo (m)", "Ce", "Ce − cpi", "Pressão", "Sentido"]}
            linhas={parede.zonas.map((z) => [
              z.nome,
              rotuloSuperficie(z.superficie, "duas_aguas"),
              retDoArco(z.superficie, z.ret),
              fmtSinal(z.ce, 2),
              fmtSinal(z.ce - parede.cpi, 2),
              kNm2(z.pressao),
              sentidoDaParede(z.pressao),
            ])}
          />
        )}
        {parede && parede.locais.length > 0 && (
          <Tabela
            rotulo="Ações locais das paredes (vedação, terça e fixação; não valem para o pórtico)"
            colunas={["Faixa", "Superfície", "Retângulos (m)", "cpe médio", "cpe − cpi", "Pressão"]}
            linhas={parede.locais.map((l) => [
              l.faixa,
              rotuloSuperficie(l.superficie, "duas_aguas"),
              l.rets.map((rt) => retDoArco(l.superficie, rt)).join("; "),
              fmtSinal(l.cpe, 2),
              fmtSinal(l.cpe - parede.cpi, 2),
              comPalavras(kNm2(l.pressao), sentidoDaParede(l.pressao)),
            ])}
          />
        )}
      </div>
    </Card>
  );
}

/** Atrito (6.1.5 no fechado, 7.2.2 no aberto), abas (aberto) e terças de fechamento (fechado), à parte dos pórticos. */
function CartaoComplementosArco({ r, entrada }: { r: ResultadoArco; entrada: EntradaArco }) {
  const atrito = r.atrito;
  const fechamento = r.paredes?.tercasFechamento ?? [];
  const aberto = r.condicao === "aberto";
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo={aberto ? "Atrito e abas" : "Atrito e terças de fechamento"}>
        <span className="text-xs text-muted-foreground">À parte das cargas dos pórticos</span>
      </CabecalhoCartao>
      <div className="space-y-4 p-4">
        {atrito?.metodo === "6.1.5" && atrito.direcoes.length > 0 && (
          <Tabela
            rotulo={`Atrito (6.1.5), Ct = ${fx(entrada.ct, 2)}`}
            colunas={["Vento", "Entra na análise", "Telhado", "Paredes", "Total"]}
            linhas={atrito.direcoes.map((a) =>
              a.exige
                ? [`${a.direcao}°`, "Sim", kN(a.telhado), kN(a.paredes), kN(a.total)]
                : [`${a.direcao}°`, "Não", "—", "—", "—"],
            )}
          />
        )}
        {atrito?.metodo === "7.2.2" && atrito.direcoes.length > 0 && (
          <Tabela
            rotulo="Atrito (7.2.2), vento paralelo à geratriz: Ft = 0,5·q·a·b; cada pórtico com Ft × largura de influência ÷ a"
            colunas={["Vento", "q (kN/m²)", "Ft", "Pórticos", "Nº e x", "Largura (m)", "Por pórtico"]}
            linhas={atrito.direcoes.flatMap((a) =>
              gruposDoAtrito(a.porPortico, r.geometria.a).map((g) => [
                `${a.direcao}°`,
                fx(a.q / 1000, 3),
                kN(a.ft / 1000),
                g.rotulo,
                g.porticos.map((k) => `${k + 1} (${fx(a.porPortico[k]!.x, 2)} m)`).join("; "),
                fx(g.largura, 2),
                kN(g.ft / 1000),
              ]),
            )}
          />
        )}
        {aberto &&
          (r.abas.length > 0 ? (
            <Tabela
              rotulo="Abas (7.2.5)"
              colunas={["Vento", "Borda", "Tipo", "Coeficiente", "Altura (m)", "Pressão", "Por metro de borda"]}
              linhas={r.abas.map((ab) => [
                `${ab.direcao}°`,
                ROTULO_BORDA_ABA[ab.borda],
                ROTULO_TIPO_ABA[ab.tipo],
                fx(ab.coef, 2),
                fx(ab.altura, 2),
                kNm2(ab.pressao),
                kNm(ab.porMetro),
              ])}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Abas (7.2.5): sem aba nas bordas da cobertura.</p>
          ))}
        {fechamento.length > 0 && (
          <Tabela
            rotulo="Terças de fechamento (envoltória entre os casos, q da vedação)"
            colunas={["Parede", "z (m)", "Tipo", "Sobrepressão máx.", "Sucção máx.", "Carga máx.", "Carga mín."]}
            linhas={fechamento.map((t) => [
              ROTULO_SUPERFICIE[t.parede],
              fx(t.z, 2),
              t.tipo,
              kNm2(t.pressaoMax),
              kNm2(t.succaoMax),
              kNm(t.kNmMax),
              kNm(t.kNmMin),
            ])}
          />
        )}
      </div>
    </Card>
  );
}
