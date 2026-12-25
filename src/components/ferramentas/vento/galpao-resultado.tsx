"use client";

import { useMemo } from "react";

import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { ResultadoGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/calcular";
import type { CasoCarga } from "@/modules/ferramentas/calc/vento/estruturas/galpao/casos";
import type { Cobertura, ModoInclinacao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada";
import { posicoesDosPorticos } from "@/modules/ferramentas/calc/vento/estruturas/galpao/porticos";
import { rotuloBarra, rotuloSuperficie, textoDoRet, tituloEnvoltoria } from "@/modules/ferramentas/calc/vento/estruturas/galpao/rotulos";
import { fmtKnTf, fmtSinal } from "@/modules/ferramentas/calc/vento/estruturas/unidades";
import { ROTULO_CATEGORIA, ROTULO_GRUPO_S3 } from "@/modules/ferramentas/calc/vento/tabelas";
import { DIRECOES, type Categoria, type Classe, type Direcao, type GrupoS3 } from "@/modules/ferramentas/calc/vento/tipos";
import { svgGalpaoPlanta } from "@/modules/ferramentas/memoria/diagramas/vento-galpao-planta";
import { COBERTURAS, qEstruturaDoCaso, ROTULO_COBERTURA, rotuloDoCaso, type TipoCpi } from "@/modules/ferramentas/vento-galpao-tela";
import type { Ct } from "@/modules/ferramentas/vento-tela";
import { CabecalhoCartao, Leitura } from "../cartao-calculadora";

/**
 * Peças do vento em galpão comuns à calculadora (`galpao-form.tsx`) e ao estudo do projeto
 * (`components/estudos/vento-galpao/editor.tsx`): os rótulos das escolhas e o resultado (q, envoltórias e o caso de
 * carga com a planta das zonas). Sem Zod, como as duas telas.
 */

export const ROTULO_DIRECAO: Record<Direcao, string> = { 0: "0° (+X)", 90: "90° (+Y)", 180: "180° (−X)", 270: "270° (−Y)" };
export const ROTULO_CLASSE: Record<Classe, string> = { A: "A (até 20 m)", B: "B (20 a 50 m)", C: "C (acima de 50 m)" };
export const GRUPO_S3_CURTO = Object.fromEntries(
  (Object.keys(ROTULO_GRUPO_S3) as GrupoS3[]).map((g) => [g, ROTULO_GRUPO_S3[g].split(" — ")[0]]),
) as Record<GrupoS3, string>;
export const CATEGORIA_CURTA = Object.fromEntries(
  (Object.keys(ROTULO_CATEGORIA) as Categoria[]).map((c) => [c, ROTULO_CATEGORIA[c].split(" — ")[0]]),
) as Record<Categoria, string>;
export const CT_CURTO: Record<Ct, string> = { "0.01": "0,01", "0.02": "0,02", "0.04": "0,04" };
export const OPCOES_COBERTURA = COBERTURAS.map((c) => ({ valor: c, rotulo: ROTULO_COBERTURA[c] }));
export const OPCOES_INCLINACAO: { valor: ModoInclinacao; rotulo: string }[] = [
  { valor: "graus", rotulo: "θ (°)" },
  { valor: "porcento", rotulo: "i (%)" },
  { valor: "altura", rotulo: "c (m)" },
];
export const OPCOES_MODO_Q = [
  { valor: "topo", rotulo: "No topo" },
  { valor: "faixas", rotulo: "Por faixas de altura" },
] as const;
export const ROTULO_TIPO_CPI: Record<TipoCpi, string> = {
  duas_faces: "Duas faces opostas permeáveis",
  quatro_faces: "Quatro faces igualmente permeáveis",
  estanque: "Faces impermeáveis",
  barlavento: "Abertura dominante a barlavento",
  informado: "Valor informado (com justificativa)",
};
export const ROTULO_FACES = { empenas: "Empenas (x = 0 e x = a)", laterais: "Laterais (y = 0 e y = b)" } as const;

/** Número na tela com vírgula; "—" quando não há. */
export const fx = (n: number | null | undefined, casas: number) =>
  n == null || !Number.isFinite(n) ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const kNm2 = (nPorM2: number) => fmtKnTf(nPorM2 / 1000, 2, "kN/m²");

/**
 * q e o que vale para todos os casos: envoltória das barras, terças e atrito. Com `r.semParedes` (cobertura isolada) o
 * resultado já vem só com as águas: sem colunas, terças do fechamento e atrito de 6.1.5.
 */
export function CartaoGeral({ r, cobertura }: { r: ResultadoGalpao; cobertura: Cobertura }) {
  const qCobertura = (d: Direcao) => {
    const caso = r.casos.find((c) => c.direcao === d);
    return caso ? (qEstruturaDoCaso(caso) ?? undefined) : undefined;
  };
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Pressão dinâmica e envoltórias" />
      <div className="space-y-4 p-4">
        <Tabela
          rotulo="q por direção"
          colunas={["Direção", "q estrutura (kN/m²)", "q vedação (kN/m²)"]}
          linhas={DIRECOES.map((d) => [ROTULO_DIRECAO[d], fx((qCobertura(d) ?? NaN) / 1000, 3), fx((r.qVedacao?.[d].q ?? NaN) / 1000, 3)])}
        />
        {r.envoltoria.length > 0 && (
          <Tabela
            rotulo={tituloEnvoltoria("Envoltória por barra (entre todos os casos e pórticos)", cobertura)}
            colunas={["Barra", "Máxima", "Mínima"]}
            linhas={r.envoltoria.map((b) => [rotuloBarra(b.barra, cobertura), fmtKnTf(b.max, 3, "kN/m"), fmtKnTf(b.min, 3, "kN/m")])}
          />
        )}
        {r.tercasCobertura.length > 0 && (
          <Tabela
            rotulo={tituloEnvoltoria("Terças da cobertura (q da vedação)", cobertura)}
            colunas={["y (m)", "Tipo", "Carga máx.", "Carga mín."]}
            linhas={r.tercasCobertura.map((t) => [fx(t.y, 2), t.tipo, fmtKnTf(t.kNmMax, 3, "kN/m"), fmtKnTf(t.kNmMin, 3, "kN/m")])}
          />
        )}
        {!r.semParedes && r.tercasFechamento.length > 0 && (
          <Tabela
            rotulo={tituloEnvoltoria("Terças do fechamento (q da vedação)", cobertura)}
            colunas={["Parede", "z (m)", "Tipo", "Carga máx.", "Carga mín."]}
            linhas={r.tercasFechamento.map((t) => [
              rotuloSuperficie(t.parede, cobertura),
              fx(t.z, 2),
              t.tipo,
              fmtKnTf(t.kNmMax, 3, "kN/m"),
              fmtKnTf(t.kNmMin, 3, "kN/m"),
            ])}
          />
        )}
        {r.diagonais && r.diagonais.length > 0 && (
          <Tabela
            rotulo="Direções de ±45° (Tab. 8): só o Ce, fora dos casos — aplique (Ce − cpi)·q à parte"
            colunas={["Direção", "Ce lado alto (H)", "Ce lado baixo (L)"]}
            linhas={r.diagonais.map((dg) => [dg.direcao > 0 ? "+45°" : "−45°", fmtSinal(dg.H, 2), fmtSinal(dg.L, 2)])}
          />
        )}
        {!r.semParedes && r.atrito.length > 0 && (
          <Tabela
            rotulo="Atrito (6.1.5), à parte das cargas dos pórticos"
            colunas={["Direção", "Telhado", "Paredes", "Total"]}
            linhas={r.atrito.map((a) =>
              a.exige
                ? [ROTULO_DIRECAO[a.direcao], fmtKnTf(a.telhado, 2, "kN"), fmtKnTf(a.paredes, 2, "kN"), fmtKnTf(a.total, 2, "kN")]
                : [ROTULO_DIRECAO[a.direcao], "não exigido", "—", "—"],
            )}
          />
        )}
      </div>
    </Card>
  );
}

/** Um caso de carga: seletor, planta das zonas, zonas, ações locais e grupos de pórticos. */
export function CartaoCaso({
  r,
  caso,
  cobertura,
  espacamento,
  onCaso,
}: {
  r: ResultadoGalpao;
  caso: CasoCarga;
  cobertura: Cobertura;
  /** Distância entre pórticos (m), para a posição x de cada um. */
  espacamento: number;
  onCaso: (id: string) => void;
}) {
  const planta = useMemo(() => svgGalpaoPlanta(caso, r.geometria), [caso, r.geometria]);
  const itens = Object.fromEntries(r.casos.map((c) => [c.id, rotuloDoCaso(c)]));
  const grupos = r.porticos.find((p) => p.caso === caso.id)?.grupos ?? [];
  const posicoes = posicoesDosPorticos(r.geometria.a, espacamento);
  const qCobertura = qEstruturaDoCaso(caso) ?? undefined;
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao titulo="Caso de carga">
        <span className="text-xs text-muted-foreground">p = (Ce − cpi)·q · positivo empurra a superfície, negativo é sucção</span>
      </CabecalhoCartao>
      <div className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,22rem)_repeat(3,minmax(0,10rem))]">
          <div className="min-w-0 space-y-1">
            <Label htmlFor="vg-caso" className="text-xs text-muted-foreground">
              Direção × cpi ({r.casos.length} casos)
            </Label>
            <Select items={itens} value={caso.id} onValueChange={(v) => v && onCaso(v)}>
              <SelectTrigger id="vg-caso" className="h-8 w-full rounded-sm">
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
          <Leitura rotulo="q estrutura" valor={`${fx((qCobertura ?? NaN) / 1000, 3)}`} detalhe="kN/m²" />
          <Leitura rotulo="q vedação" valor={fx(caso.qVedacao / 1000, 3)} detalhe="kN/m²" />
          <Leitura rotulo="cpi" valor={fmtSinal(caso.cpi, 2)} />
        </div>

        <div
          role="img"
          aria-label={`Planta das zonas — ${rotuloDoCaso(caso)}`}
          className="max-w-4xl [&>svg]:h-auto [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: planta }}
        />

        <Tabela
          rotulo="Zonas"
          colunas={["Zona", "Superfície", "Retângulo (m)", "Ce", "Ce − cpi", "Pressão"]}
          linhas={caso.zonas.map((z) => [
            z.nome,
            rotuloSuperficie(z.superficie, cobertura),
            textoDoRet(z.superficie, z.ret),
            fmtSinal(z.ce, 2),
            fmtSinal(z.ce - caso.cpi, 2),
            kNm2(z.pressao),
          ])}
        />
        {caso.locais.length > 0 && (
          <Tabela
            rotulo="Ações locais (vedação, telha, terça e fixação; não valem para o pórtico)"
            colunas={["Faixa", "Superfície", "cpe médio", "cpe − cpi", "Pressão"]}
            linhas={caso.locais.map((l) => [l.faixa, rotuloSuperficie(l.superficie, cobertura), fmtSinal(l.cpe, 2), fmtSinal(l.cpe - caso.cpi, 2), kNm2(l.pressao)])}
          />
        )}
        {grupos.length > 0 && (
          <Tabela
            rotulo="Pórticos por grupo (mesma carga em todas as barras)"
            colunas={["Grupo", "Pórticos (nº e x)", "Barra", "Trecho (m)", "Carga"]}
            linhas={grupos.flatMap((g, i) =>
              g.cargas.flatMap((cb) =>
                cb.trechos.map((t) => [
                  String(i + 1),
                  g.porticos.map((k) => `${k + 1} (${fx(posicoes[k]?.x, 2)} m)`).join("; "),
                  rotuloBarra(cb.barra, cobertura),
                  `${fx(t.de, 2)}–${fx(t.ate, 2)}`,
                  fmtKnTf(t.kNm, 3, "kN/m"),
                ]),
              ),
            )}
          />
        )}
      </div>
    </Card>
  );
}

/** Tabela de resultado com título; a primeira coluna em texto, as outras em números. */
export function Tabela({ rotulo, colunas, linhas }: { rotulo: string; colunas: string[]; linhas: string[][] }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{rotulo}</h3>
      {/* Rolável por teclado (tabela larga no celular): a região tem nome e foco visível. */}
      <div tabIndex={0} role="region" aria-label={rotulo} className="overflow-x-auto rounded-sm border outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            <tr>
              {colunas.map((c) => (
                <th key={c} className="px-2 py-1.5 whitespace-nowrap">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {linhas.map((l, i) => (
              <tr key={i}>
                {l.map((v, j) => (
                  <td key={j} className={cn("px-2 py-1 whitespace-nowrap", j > 0 && "font-mono tabular-nums")}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
