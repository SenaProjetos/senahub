"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { getFerramenta, situacaoValidacao } from "@/modules/ferramentas/registry";
import { getGuia } from "@/modules/ferramentas/guia-meta";
import type { RecenteCalculo } from "@/modules/ferramentas/types";
import { buscarCalculo } from "@/modules/ferramentas/actions";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { UnitConvertForm } from "./unit-convert-form";
import { SectionPropertiesForm } from "./section-properties-form";
import { ConcreteBeamForm } from "./concrete-beam-form";
import { AnchorageForm } from "./anchorage-form";
import { SteelSummaryForm } from "./steel-summary-form";
import { PileSptForm } from "./pile-spt-form";
import { SapataSptForm } from "./sapata-spt-form";
import { SettlementForm } from "./settlement-form";
import { LoadDescentForm } from "./load-descent-form";
import { ActionCombosForm } from "./action-combos-form";
import { ConcreteColumnForm } from "./concrete-column-form";
import { SlabBaresForm } from "./slab-bares-form";
import { StairForm } from "./stair-form";
import { PunchingForm } from "./punching-form";
import { FootingForm } from "./footing-form";
import { EccentricFootingForm } from "./eccentric-footing-form";
import { ReservoirForm } from "./reservoir-form";
import { CorrenteDemandaView } from "./corrente-demanda-view";
import { VentoForm } from "./vento/vento-form";
import { GalpaoVentoForm } from "./vento/galpao-form";
import { CoberturaVentoForm } from "./vento/cobertura-form";
import { ArcoVentoForm } from "./vento/arco-form";
import { AvisoValidacao } from "./aviso-validacao";
import { PumpRecalqueForm } from "./pump-recalque-form";
import { PoolPumpForm } from "./pool-pump-form";
import { SoilInfiltrationForm } from "./soil-infiltration-form";
import { RecentesList } from "./recentes-list";

type RecenteSerializado = Omit<RecenteCalculo, "createdAt"> & { createdAt: string };

type Props = {
  /** Chave da ferramenta (string serializável); o `meta` é resolvido aqui no cliente. */
  ferramentaKey: string;
  recentes: RecenteSerializado[];
  /** Nome do usuário da sessão: quem aprova as leituras de tabela nas calculadoras de vento em estrutura. */
  usuarioNome: string;
};

function renderForm(key: string, initialEntradas: Record<string, unknown> | undefined, onSalvo: (id: string) => void) {
  switch (key) {
    case "conversor-unidades":
      return <UnitConvertForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "propriedades-secao":
      return <SectionPropertiesForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "viga-concreto":
      return <ConcreteBeamForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "ancoragem":
      return <AnchorageForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "resumo-aco":
      return <SteelSummaryForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "estaca-spt":
      return <PileSptForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "sapata-spt":
      return <SapataSptForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "recalque-fundacao":
      return <SettlementForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "descida-cargas":
      return <LoadDescentForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "combinacoes-acoes":
      return <ActionCombosForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "pilar-concreto":
      return <ConcreteColumnForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "laje-macica":
      return <SlabBaresForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "escada":
      return <StairForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "puncao":
      return <PunchingForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "sapata-isolada":
      return <FootingForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "sapata-excentrica":
      return <EccentricFootingForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "reservatorios":
      return <ReservoirForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "bomba-recalque":
      return <PumpRecalqueForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "bomba-piscina":
      return <PoolPumpForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    case "esgoto-infiltracao":
      return <SoilInfiltrationForm initialEntradas={initialEntradas} onSalvo={onSalvo} />;
    default:
      return <p className="text-muted-foreground text-sm">Ferramenta em desenvolvimento.</p>;
  }
}

export function FerramentaView({ ferramentaKey, recentes, usuarioNome }: Props) {
  const router = useRouter();
  const [initialEntradas, setInitialEntradas] = useState<Record<string, unknown> | undefined>();
  // Incrementado a cada recente aberto → força re-mount do form, reinicializando os campos.
  const [formKey, setFormKey] = useState(0);
  const meta = getFerramenta(ferramentaKey);

  const handleSalvo = useCallback(
    (id: string) => {
      // Recarrega o Server Component → atualiza a lista de recentes via novas props.
      router.refresh();
      void id;
    },
    [router],
  );

  const handleAbrir = useCallback(async (id: string) => {
    const r = await buscarCalculo({ id });
    if (r.ok) {
      setInitialEntradas(r.data.entradasJson);
      setFormKey((k) => k + 1);
    } else {
      // Antes falhava em silêncio: o clique em "Abrir" não fazia nada.
      toast.error(r.error);
    }
  }, []);

  if (!meta) {
    return <div className="p-6 text-sm text-muted-foreground">Ferramenta não encontrada.</div>;
  }

  // Tela larga: a calculadora desenha a página inteira (cabeçalho com as ações, resultado no topo,
  // recentes no fim), sem a coluna de 1024 px. As demais seguem no formato abaixo.
  if (meta.key === "corrente-demanda") {
    return (
      <CorrenteDemandaView
        key={formKey}
        initialEntradas={initialEntradas}
        onSalvo={handleSalvo}
        recentes={recentes}
        onAbrir={handleAbrir}
        exportaveis={meta.exportaveis}
      />
    );
  }
  if (meta.key === "vento-nbr6123-2023") {
    return (
      <VentoForm
        key={formKey}
        initialEntradas={initialEntradas}
        onSalvo={handleSalvo}
        recentes={recentes}
        onAbrir={handleAbrir}
        exportaveis={meta.exportaveis}
      />
    );
  }

  if (meta.key === "vento-galpao-nbr6123-2023") {
    return (
      <GalpaoVentoForm
        key={formKey}
        initialEntradas={initialEntradas}
        onSalvo={handleSalvo}
        recentes={recentes}
        onAbrir={handleAbrir}
        exportaveis={meta.exportaveis}
        usuarioNome={usuarioNome}
      />
    );
  }

  if (meta.key === "vento-cobertura-isolada-nbr6123-2023") {
    return (
      <CoberturaVentoForm
        key={formKey}
        initialEntradas={initialEntradas}
        onSalvo={handleSalvo}
        recentes={recentes}
        onAbrir={handleAbrir}
        exportaveis={meta.exportaveis}
        usuarioNome={usuarioNome}
      />
    );
  }

  if (meta.key === "vento-arco-nbr6123-2023") {
    return (
      <ArcoVentoForm
        key={formKey}
        initialEntradas={initialEntradas}
        onSalvo={handleSalvo}
        recentes={recentes}
        onAbrir={handleAbrir}
        exportaveis={meta.exportaveis}
        usuarioNome={usuarioNome}
      />
    );
  }

  const Icon = meta.icon;
  // Ferramentas com guia já renderizam o próprio cabeçalho (no shell); evita duplicar.
  const temGuia = !!getGuia(meta.key);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <Link
        href="/ferramentas"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Ferramentas
      </Link>

      {!temGuia && (
        <div className="flex items-start gap-3">
          <div className="rounded-md bg-primary/10 p-1.5">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-semibold">{meta.nome}</h1>
              <Badge variant="outline" className="text-xs">
                {meta.disciplina}
              </Badge>
              {meta.norma && (
                <Badge variant="secondary" className="text-xs">
                  {meta.norma}
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-1">{meta.descricao}</p>
          </div>
        </div>
      )}

      {situacaoValidacao(meta) === "em_validacao" && <AvisoValidacao />}

      {/* Formulário da ferramenta — key muda ao abrir recente, reinicializando os campos */}
      <div key={formKey} className="rounded-lg border bg-card p-6">
        {renderForm(meta.key, initialEntradas, handleSalvo)}
      </div>

      {/* Recentes (largura total, abaixo do guia) */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium">Recentes</h2>
        <Separator />
        <RecentesList recentes={recentes} onAbrir={handleAbrir} exportaveis={meta.exportaveis} />
      </section>
    </div>
  );
}
