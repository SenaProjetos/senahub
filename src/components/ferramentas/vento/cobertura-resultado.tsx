"use client";

import { useId, useState, type ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ResultadoCobertura } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/calcular";
import { gruposDoAtrito } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/complementos";
import type { CoberturaIsolada } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/entrada";
import type { CasoTabela } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/metodo-tabelas";
import {
  linhasDoMetodo,
  ROTULO_BORDA_ABA,
  ROTULO_TIPO_ABA,
  tituloDoCaso,
} from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/rotulos";
import { sentido } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/tabelas";
import { posicoesDosPorticos } from "@/modules/ferramentas/calc/vento/estruturas/galpao/porticos";
import { rotuloBarra } from "@/modules/ferramentas/calc/vento/estruturas/galpao/rotulos";
import { fmtKnTf, fmtSinal } from "@/modules/ferramentas/calc/vento/estruturas/unidades";
import { DIRECOES } from "@/modules/ferramentas/calc/vento/tipos";
import { rotuloDoCasoTabela } from "@/modules/ferramentas/vento-cobertura-tela";
import type { PendenciaTela } from "@/modules/ferramentas/vento-tela";
import { CabecalhoCartao, Leitura } from "../cartao-calculadora";
import { CartaoCaso, CartaoGeral, fx, ROTULO_DIRECAO, Tabela } from "./galpao-resultado";
import { ListaPendencias } from "./lista-pendencias";

/**
 * Resultado do vento em cobertura isolada, comum à calculadora (`cobertura-form.tsx`) e ao estudo do projeto. O cartão
 * "Método" muda a tela inteira: no método 2 (edificação fechada com cpi de obstrução) entram os cartões do galpão, já sem
 * paredes; no método 1 (Tabelas 24/25), os panos com o sentido escrito, os pórticos e as terças, sem cpi. Atrito, abas e
 * vedações valem nos dois. Sem Zod, como as duas telas; resultado sem cálculo (`q` nulo) só mostra as pendências.
 */

const kNm2 = (nPorM2: number) => fmtKnTf(nPorM2 / 1000, 2, "kN/m²");
const comSentido = (kNm: number) => `${fmtKnTf(kNm, 3, "kN/m")} ${sentido(kNm)}`;

/** O cartão "Método" (spec §8): método, motivo e casos de carga. */
export function CartaoMetodo({ cobertura, r }: { cobertura: CoberturaIsolada; r: ResultadoCobertura }) {
  const [metodo, motivo, casos] = linhasDoMetodo(cobertura, r.metodo);
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Método" />
      <div className="space-y-1.5 p-4 text-sm">
        <p className="font-semibold">{metodo}</p>
        <p>{motivo}</p>
        <p className="text-muted-foreground">{casos}</p>
      </div>
    </Card>
  );
}

/**
 * Lado direito do resultado: pendências e avisos, o cartão Método e o que vale para todos os casos (q, envoltória e
 * terças). Sem cálculo, só as pendências.
 */
export function CoberturaResumo({
  r,
  cobertura,
  pendencias,
  avisos,
  onIrPara,
  depoisDasPendencias,
}: {
  r: ResultadoCobertura | null;
  cobertura: CoberturaIsolada;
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
      {r?.q && <CartaoMetodo cobertura={cobertura} r={r} />}
      {r?.q && r.galpao && r.galpao.casos.length > 0 && <CartaoGeral r={r.galpao} cobertura={cobertura} />}
      {r?.q && r.tabelas && <CartaoGeralTabelas r={r} cobertura={cobertura} />}
    </>
  );
}

/** Embaixo, em toda a largura: o caso de carga do método e o atrito, as abas e as vedações. */
export function CoberturaDetalhe({
  r,
  cobertura,
  espacamento,
}: {
  r: ResultadoCobertura | null;
  cobertura: CoberturaIsolada;
  /** Distância entre pórticos (m), para a posição x de cada um. */
  espacamento: number;
}) {
  const [casoId, setCasoId] = useState<string | null>(null);
  if (!r?.q) return null;
  const casoGalpao = r.galpao ? (r.galpao.casos.find((c) => c.id === casoId) ?? r.galpao.casos[0] ?? null) : null;
  const casoTabela = r.tabelas ? (r.tabelas.casos.find((c) => c.id === casoId) ?? r.tabelas.casos[0] ?? null) : null;
  return (
    <>
      {r.galpao && casoGalpao && (
        <CartaoCaso r={r.galpao} caso={casoGalpao} cobertura={cobertura} espacamento={espacamento} onCaso={setCasoId} />
      )}
      {r.tabelas && casoTabela && (
        <CartaoCasoTabela r={r} caso={casoTabela} cobertura={cobertura} espacamento={espacamento} onCaso={setCasoId} />
      )}
      <CartaoComplementos r={r} />
    </>
  );
}

/** Método 1: q por direção, envoltória das barras e terças, entre todos os casos. */
function CartaoGeralTabelas({ r, cobertura }: { r: ResultadoCobertura; cobertura: CoberturaIsolada }) {
  const t = r.tabelas!;
  const casoPorId = new Map(t.casos.map((c) => [c.id, tituloDoCaso(c)]));
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Pressão dinâmica e envoltórias" />
      <div className="space-y-4 p-4">
        <Tabela
          rotulo="q no topo por direção"
          colunas={["Direção", "q estrutura (kN/m²)", "q vedação (kN/m²)"]}
          linhas={DIRECOES.map((d) => [ROTULO_DIRECAO[d], fx(r.q![d].estrutura.q / 1000, 3), fx(r.q![d].vedacao.q / 1000, 3)])}
        />
        {t.envoltoria.length > 0 && (
          <Tabela
            rotulo="Envoltória por barra (entre todos os casos e pórticos)"
            colunas={["Barra", "Maior ↓", "Maior ↑"]}
            linhas={t.envoltoria.map((b) => [
              rotuloBarra(b.barra, cobertura),
              b.baixo > 0 ? comSentido(b.baixo) : "—",
              b.cima < 0 ? comSentido(b.cima) : "—",
            ])}
          />
        )}
        {t.tercas.length > 0 && (
          <Tabela
            rotulo="Terças (q da vedação, maior ↓ e maior ↑ entre os casos)"
            colunas={["y em planta (m)", "Maior ↓", "Caso do ↓", "Maior ↑", "Caso do ↑"]}
            linhas={t.tercas.map((tc) => [
              fx(tc.posicao, 2),
              tc.governa.baixo ? comSentido(tc.baixo) : "—",
              casoPorId.get(tc.governa.baixo) ?? "—",
              tc.governa.cima ? comSentido(tc.cima) : "—",
              casoPorId.get(tc.governa.cima) ?? "—",
            ])}
          />
        )}
      </div>
    </Card>
  );
}

/** Método 1: um caso (direção × carregamento) com os panos, as bordas (uma água) e os pórticos por grupo. */
function CartaoCasoTabela({
  r,
  caso,
  cobertura,
  espacamento,
  onCaso,
}: {
  r: ResultadoCobertura;
  caso: CasoTabela;
  cobertura: CoberturaIsolada;
  espacamento: number;
  onCaso: (id: string) => void;
}) {
  const t = r.tabelas!;
  // Id único: a tela do estudo e a da calculadora não podem repetir o id do seletor.
  const idCaso = useId();
  const itens = Object.fromEntries(t.casos.map((c) => [c.id, rotuloDoCasoTabela(c)]));
  const grupos = t.porticos.find((p) => p.caso === caso.id)?.grupos ?? [];
  const posicoes = posicoesDosPorticos(r.geometria.a, espacamento);
  const borda = cobertura === "uma_agua" ? caso.bordas[0] : undefined;
  // O vento a 90° entra pela borda alta (y = 0); a 270°, pela baixa (y = b).
  const [alta, baixa] = borda ? (caso.direcao === 90 ? [borda.barlavento, borda.sotavento] : [borda.sotavento, borda.barlavento]) : [0, 0];
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Caso de carga">
        <span className="text-xs text-muted-foreground">p = cp·q · positivo ↓ comprime a cobertura, negativo ↑ levanta</span>
      </CabecalhoCartao>
      <div className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,22rem)_minmax(0,10rem)]">
          <div className="min-w-0 space-y-1">
            <Label htmlFor={idCaso} className="text-xs text-muted-foreground">
              Direção × carregamento ({t.casos.length} casos)
            </Label>
            <Select items={itens} value={caso.id} onValueChange={(v) => v && onCaso(v)}>
              <SelectTrigger id={idCaso} className="h-8 w-full rounded-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {t.casos.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {itens[c.id]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Leitura rotulo="q estrutura" valor={fx(caso.q / 1000, 3)} detalhe="kN/m²" />
        </div>

        <Tabela
          rotulo={`Panos — ${tituloDoCaso(caso)}`}
          colunas={["Água", "Trecho em planta y (m)", "cp", "Sentido", "Pressão"]}
          linhas={caso.panos.map((p) => [
            rotuloBarra(p.agua, cobertura),
            `${fx(p.v0, 2)}–${fx(p.v1, 2)}`,
            fmtSinal(p.cp, 2),
            sentido(p.cp),
            kNm2(p.pressao),
          ])}
        />
        {borda && (
          <Tabela
            rotulo="Valores nas bordas (variação linear entre elas)"
            colunas={["Borda", "cp", "Sentido", "Pressão"]}
            linhas={[
              [`Alta (y = 0)${caso.direcao === 90 ? ", barlavento" : ", sotavento"}`, fmtSinal(alta, 2), sentido(alta), kNm2(alta * caso.q)],
              [`Baixa (y = b)${caso.direcao === 90 ? ", sotavento" : ", barlavento"}`, fmtSinal(baixa, 2), sentido(baixa), kNm2(baixa * caso.q)],
            ]}
          />
        )}
        {grupos.length > 0 && (
          <Tabela
            rotulo="Pórticos por grupo (mesma largura de influência)"
            colunas={["Grupo", "Pórticos (nº e x)", "Largura (m)", "Barra", "Início", "Fim", "Sentido"]}
            linhas={grupos.flatMap((g, i) =>
              g.cargas.map((cb) => [
                String(i + 1),
                g.porticos.map((k) => `${k + 1} (${fx(posicoes[k]?.x, 2)} m)`).join("; "),
                fx(g.largura, 2),
                rotuloBarra(cb.barra, cobertura),
                fmtKnTf(cb.inicio, 3, "kN/m"),
                fmtKnTf(cb.fim, 3, "kN/m"),
                sentido(cb.inicio !== 0 ? cb.inicio : cb.fim),
              ]),
            )}
          />
        )}
      </div>
    </Card>
  );
}

/** Nos dois métodos: atrito de 7.2.2, abas de 7.2.5 e vedações de 7.2.6, à parte das cargas dos pórticos. */
function CartaoComplementos({ r }: { r: ResultadoCobertura }) {
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Atrito, abas e vedações">
        <span className="text-xs text-muted-foreground">À parte das cargas dos pórticos</span>
      </CabecalhoCartao>
      <div className="space-y-4 p-4">
        {r.atrito.length > 0 && (
          <Tabela
            rotulo="Atrito (7.2.2), vento paralelo à geratriz: Ft = 0,5·q·a·b; cada pórtico com Ft × largura de influência ÷ a"
            colunas={["Vento", "q (kN/m²)", "Ft", "Pórticos", "Nº e x", "Largura (m)", "Por pórtico"]}
            linhas={r.atrito.flatMap((a) =>
              gruposDoAtrito(a.porPortico, r.geometria.a).map((g) => [
                `${a.direcao}°`,
                fx(a.q / 1000, 3),
                fmtKnTf(a.ft / 1000, 2, "kN"),
                g.rotulo,
                g.porticos.map((k) => `${k + 1} (${fx(a.porPortico[k]!.x, 2)} m)`).join("; "),
                fx(g.largura, 2),
                fmtKnTf(g.ft / 1000, 2, "kN"),
              ]),
            )}
          />
        )}
        {r.abas.length > 0 ? (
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
              fmtKnTf(ab.porMetro, 3, "kN/m"),
            ])}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Abas (7.2.5): sem aba nas bordas da cobertura.</p>
        )}
        {r.vedacoes && (
          <Tabela
            rotulo="Vedações (7.2.6): telha e fixação, ±2,0 × q da vedação"
            colunas={["Sentido", "cp", "Pressão"]}
            linhas={[
              ["Empurra a telha (pressão)", fmtSinal(2, 2), kNm2(r.vedacoes.pressao)],
              ["Puxa a telha (sucção)", fmtSinal(-2, 2), kNm2(r.vedacoes.succao)],
            ]}
          />
        )}
      </div>
    </Card>
  );
}
