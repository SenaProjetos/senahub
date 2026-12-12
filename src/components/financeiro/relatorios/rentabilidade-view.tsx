"use client";

import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, TrendingUp, Users, Wallet, FileSpreadsheet, Download } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import type { RentabilidadeRelatorio, MargemMensal, CustoDisciplina, BaseDRE } from "@/modules/financeiro/relatorios/queries";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CoordenadorRentab } from "@/modules/financeiro/relatorios/dre-projeto";
import { formatarCodigo } from "@/modules/projetos/numbering";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputPercentual } from "@/components/ui/input-percentual";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { Valor } from "@/components/financeiro/valor";
import { brl } from "@/lib/utils";

function pct(v: number | null) {
  return v == null ? "—" : `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

export function RentabilidadeView({
  dados,
  evolucao,
  ano,
  porCoordenador,
  custoDisciplina,
  subnav,
}: {
  dados: RentabilidadeRelatorio;
  evolucao: MargemMensal[];
  ano: number;
  porCoordenador: CoordenadorRentab[];
  custoDisciplina: CustoDisciplina[];
  subnav?: React.ReactNode;
}) {
  const router = useRouter();
  const [de, setDe] = useState(dados.de);
  const [ate, setAte] = useState(dados.ate);
  const [margem, setMargem] = useState<number | null>(dados.margemMinima);
  const [regime, setRegime] = useState<BaseDRE>(dados.base);
  const [exportando, startExport] = useTransition();
  const competencia = dados.base === "competencia";

  function aplicar() {
    router.push(`/financeiro/rentabilidade?de=${de}&ate=${ate}&margem=${margem ?? 0}&base=${regime}`);
  }

  function exportar(formato: "xlsx" | "csv") {
    startExport(async () => {
      const res = await fetch("/api/financeiro/relatorios/rentabilidade/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formato, de: dados.de, ate: dados.ate, margem: dados.margemMinima, base: dados.base }),
      });
      if (!res.ok) {
        toast.error("Falha ao exportar.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rentabilidade-${dados.de}_${dados.ate}${competencia ? "_competencia" : ""}.${formato}`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const t = dados.totais;

  return (
    <div className="space-y-6">
      <CabecalhoPagina
        titulo="Rentabilidade por projeto"
        descricao="DRE por projeto. Indiretos (despesas sem projeto) rateados pela receita."
        acoes={
          <>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="rentab-de" className="text-xs text-muted-foreground">De</Label>
              <Input id="rentab-de" type="date" value={de} onChange={(e) => setDe(e.target.value)} className="w-36" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rentab-ate" className="text-xs text-muted-foreground">Até</Label>
              <Input id="rentab-ate" type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="w-36" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Margem mín. (%)</Label>
              <InputPercentual value={margem} onChange={setMargem} className="w-24" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rentab-regime" className="text-xs text-muted-foreground">Regime</Label>
              <Select
                value={regime}
                onValueChange={(v) => setRegime(v === "competencia" ? "competencia" : "caixa")}
                items={{ caixa: "Caixa", competencia: "Competência" }}
              >
                <SelectTrigger id="rentab-regime" className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="caixa">Caixa</SelectItem>
                  <SelectItem value="competencia">Competência</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={aplicar}>Aplicar</Button>
            <Button variant="outline" onClick={() => exportar("xlsx")} disabled={exportando || dados.projetos.length === 0}>
              <FileSpreadsheet className="size-4" /> XLSX
            </Button>
            <Button variant="outline" onClick={() => exportar("csv")} disabled={exportando || dados.projetos.length === 0}>
              <Download className="size-4" /> CSV
            </Button>
          </div>
          </>
        }
      />
      {subnav}

      <p className="text-sm text-muted-foreground">
        Regime:{" "}
        <span className="font-medium text-foreground">
          {competencia ? "competência (pago e em aberto, no mês a que pertence)" : "caixa (só o pago, pela data do pagamento)"}
        </span>
        {" "}· {dados.de} a {dados.ate}
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard variante="indicador" label="Receita" valor={<Valor valor={t.receita} />} />
        <KpiCard variante="indicador" label="Custos diretos" valor={<Valor valor={-t.diretos} />} />
        <KpiCard variante="indicador" label="Indiretos (rateados)" valor={<Valor valor={-t.indireto} />} />
        <KpiCard variante="indicador" label="Lucro líquido" valor={<Valor valor={t.lucroLiquido} />} detalhe={`Margem ${pct(t.margemLiquida)}`} />
      </div>

      {dados.alertas.length > 0 && (
        <Card className="border-destructive/40">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-destructive">
              <AlertTriangle className="size-4" /> Projetos abaixo da margem mínima ({pct(dados.margemMinima)})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {dados.alertas.map((p) => (
                <li key={p.projetoId} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    <span className="font-mono text-xs text-muted-foreground">{formatarCodigo(p.codigo)}</span> {p.nome}
                  </span>
                  <span className="font-mono text-destructive">{pct(p.margemLiquida)} · {brl(p.lucroLiquido)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Ranking de projetos</CardTitle>
          <CardDescription>Ordenados por lucro líquido no período.</CardDescription>
        </CardHeader>
        <CardContent>
          {dados.projetos.length === 0 ? (
            <EmptyState icon={TrendingUp} title={competencia ? "Sem movimento por projeto no período." : "Sem movimento confirmado por projeto no período."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="py-1.5 font-medium">Projeto</th>
                    <th className="py-1.5 text-right font-medium">Receita</th>
                    <th className="py-1.5 text-right font-medium">Diretos</th>
                    <th className="py-1.5 text-right font-medium">Indireto</th>
                    <th className="py-1.5 text-right font-medium">Lucro líq.</th>
                    <th className="py-1.5 text-right font-medium">M. líq.</th>
                    <th className="py-1.5 text-right font-medium">ROI</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.projetos.map((p) => (
                    <tr key={p.projetoId} className="border-b last:border-0">
                      <td className="py-1.5">
                        <span className="font-mono text-xs text-muted-foreground">{formatarCodigo(p.codigo)}</span> {p.nome}
                        {p.cliente && <span className="block text-xs text-muted-foreground">{p.cliente}</span>}
                      </td>
                      <td className="py-1.5 text-right font-mono">{brl(p.receita)}</td>
                      <td className="py-1.5 text-right font-mono text-muted-foreground">{brl(p.diretos)}</td>
                      <td className="py-1.5 text-right font-mono text-muted-foreground">{brl(p.indiretoRateado)}</td>
                      <td className={`py-1.5 text-right font-mono font-semibold ${p.lucroLiquido < 0 ? "text-destructive" : "text-success"}`}>
                        {brl(p.lucroLiquido)}
                      </td>
                      <td className={`py-1.5 text-right font-mono ${p.margemLiquida != null && p.margemLiquida < 0 ? "text-destructive" : ""}`}>{pct(p.margemLiquida)}</td>
                      <td className="py-1.5 text-right font-mono">{pct(p.roi)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><TrendingUp className="size-4" /> Ranking de clientes</CardTitle>
          <CardDescription>Clientes mais lucrativos no período.</CardDescription>
        </CardHeader>
        <CardContent>
          {dados.clientes.length === 0 ? (
            <EmptyState icon={Users} title="Sem dados por cliente." />
          ) : (
            <ul className="divide-y text-sm">
              {dados.clientes.map((c) => (
                <li key={c.cliente} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="truncate">{c.cliente} <span className="text-xs text-muted-foreground">· {c.projetos} projeto(s)</span></span>
                  <span className="flex items-center gap-3">
                    <span className="font-mono text-xs text-muted-foreground">{brl(c.receita)}</span>
                    <span className={`font-mono font-semibold ${c.lucroLiquido < 0 ? "text-destructive" : "text-success"}`}>{brl(c.lucroLiquido)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Ranking de coordenadores</CardTitle>
          <CardDescription>Resultado dos projetos agregado por coordenador.</CardDescription>
        </CardHeader>
        <CardContent>
          {porCoordenador.length === 0 ? (
            <EmptyState icon={Users} title="Sem dados por coordenador." />
          ) : (
            <ul className="divide-y text-sm">
              {porCoordenador.map((c) => (
                <li key={c.coordenador} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="truncate">{c.coordenador} <span className="text-xs text-muted-foreground">· {c.projetos} projeto(s)</span></span>
                  <span className="flex items-center gap-3">
                    <span className="font-mono text-xs text-muted-foreground">{brl(c.receita)}</span>
                    <span className={`font-mono font-semibold ${c.lucroLiquido < 0 ? "text-destructive" : "text-success"}`}>{brl(c.lucroLiquido)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Custo por disciplina</CardTitle>
          <CardDescription>Orçado (valor da disciplina) × pago aos projetistas no período, pela data do pagamento em qualquer regime.</CardDescription>
        </CardHeader>
        <CardContent>
          {custoDisciplina.length === 0 ? (
            <EmptyState icon={Wallet} title="Sem pagamentos de projetistas no período." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="py-1.5 font-medium">Disciplina</th>
                    <th className="py-1.5 text-right font-medium">Orçado</th>
                    <th className="py-1.5 text-right font-medium">Pago</th>
                    <th className="py-1.5 text-right font-medium">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {custoDisciplina.map((d) => (
                    <tr key={d.disciplinaId} className="border-b last:border-0">
                      <td className="py-1.5">
                        {d.nome}
                        <span className="block text-xs text-muted-foreground">{d.projeto}</span>
                      </td>
                      <td className="py-1.5 text-right font-mono text-muted-foreground">{brl(d.orcado)}</td>
                      <td className="py-1.5 text-right font-mono">{brl(d.pago)}</td>
                      <td className={`py-1.5 text-right font-mono font-semibold ${d.saldo < 0 ? "text-destructive" : ""}`}>{brl(d.saldo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Evolução da margem — {ano}</CardTitle>
          <CardDescription>
            {competencia
              ? "Receita, resultado e margem líquida por mês de competência (pago e em aberto)."
              : "Receita, resultado e margem líquida realizados por mês."}
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-right uppercase tracking-wider text-muted-foreground">
                <th className="py-1.5 text-left font-medium">Mês</th>
                {evolucao.map((m) => <th key={m.mes} className="px-1.5 py-1.5 font-medium capitalize">{m.rotulo}</th>)}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b">
                <td className="py-1.5 text-left text-muted-foreground">Receita</td>
                {evolucao.map((m) => <td key={m.mes} className="px-1.5 py-1.5 text-right font-mono text-muted-foreground">{m.receita ? brl(m.receita) : "—"}</td>)}
              </tr>
              <tr className="border-b">
                <td className="py-1.5 text-left text-muted-foreground">Resultado</td>
                {evolucao.map((m) => <td key={m.mes} className={`px-1.5 py-1.5 text-right font-mono ${m.resultado < 0 ? "text-destructive" : ""}`}>{m.resultado ? brl(m.resultado) : "—"}</td>)}
              </tr>
              <tr>
                <td className="py-1.5 text-left font-medium">Margem</td>
                {evolucao.map((m) => (
                  <td key={m.mes} className={`px-1.5 py-1.5 text-right font-mono font-semibold ${m.margem == null ? "text-muted-foreground" : m.margem < 0 ? "text-destructive" : "text-success"}`}>
                    {pct(m.margem)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
