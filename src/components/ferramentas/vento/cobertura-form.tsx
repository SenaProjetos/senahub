"use client";

import { useMemo, useState } from "react";
import { BookOpen, ChevronDown, Download, FileDown, Save, Upload } from "lucide-react";
import { toast } from "sonner";

import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import type { AcaoItem } from "@/components/ui/acoes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ACAO_ARQUIVO_EXPORTAR, ACAO_ARQUIVO_IMPORTAR } from "@/modules/ferramentas/acoes-carga";
import type { CoberturaIsolada } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/entrada";
import type { ModoInclinacao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "@/modules/ferramentas/calc/vento/pendencias";
import { ROTULO_CATEGORIA, ROTULO_GRUPO_S3 } from "@/modules/ferramentas/calc/vento/tabelas";
import { DIRECOES } from "@/modules/ferramentas/calc/vento/tipos";
import { getGuia } from "@/modules/ferramentas/guia-meta";
import { getFerramenta, situacaoValidacao, versaoCalcDe } from "@/modules/ferramentas/registry";
import type { FormatoExport, RecenteCalculo } from "@/modules/ferramentas/types";
import {
  aprovarLeiturasCobertura,
  calcularCoberturaDaTela,
  COBERTURAS_ISOLADAS,
  entradasSalvasCobertura,
  estadoDeEntradasCobertura,
  inclinacaoLigadaCobertura,
  ROTULO_COBERTURA_TELA,
  tituloSugeridoCobertura,
  type EstadoCobertura,
} from "@/modules/ferramentas/vento-cobertura-tela";
import { ID_CARTAO_LEITURAS } from "@/modules/ferramentas/vento-galpao-tela";
import { idCampo } from "@/modules/ferramentas/vento-tela";
import { AvisoValidacao } from "../aviso-validacao";
import { CabecalhoCartao, Leitura } from "../cartao-calculadora";
import { GuiaPainel } from "../guia/guia-ferramenta";
import { RecentesList } from "../recentes-list";
import { SalvarDialog } from "../salvar-dialog";
import { useSavefile } from "../savefile-buttons";
import { Segmentado } from "../segmentado";
import { CamposS1 } from "./campos-s1";
import { CartaoLeituras, FaixaLeiturasPreliminares } from "./cartao-leituras";
import { CoberturaDetalhe, CoberturaResumo } from "./cobertura-resultado";
import { CampoEscolha, CampoNumero } from "./galpao-form";
import { CATEGORIA_CURTA, fx, GRUPO_S3_CURTO, OPCOES_INCLINACAO, ROTULO_CLASSE, ROTULO_DIRECAO } from "./galpao-resultado";

// Sem Zod aqui nem no que este arquivo importa: a tela confere pelas regras puras (`problemasDaCobertura`, via
// `calcularCoberturaDaTela`); o esquema fica no servidor.

const FERRAMENTA = "vento-cobertura-isolada-nbr6123-2023";
const ACAO_GUIA = "guia";
const MOTIVO_SALVAR_PARA_EXPORTAR = "Salve o cálculo para exportar a memória e o DXF.";
const MOTIVO_SEM_CALCULO = "Complete os dados para exportar o arquivo.";

const ROTULO_FORMATO: Record<"pdf" | "docx" | "xlsx" | "dxf", string> = {
  pdf: "Memória em PDF",
  docx: "Memória em Word (.docx)",
  xlsx: "Memória em Excel (.xlsx)",
  dxf: "Panos e zonas em DXF",
};

const OPCOES_COBERTURA = COBERTURAS_ISOLADAS.map((c) => ({ valor: c, rotulo: ROTULO_COBERTURA_TELA[c] }));

type RecenteSerializado = Omit<RecenteCalculo, "createdAt"> & { createdAt: string };

type Props = {
  initialEntradas?: Record<string, unknown>;
  onSalvo: (id: string) => void;
  recentes: RecenteSerializado[];
  onAbrir: (id: string) => void;
  exportaveis: FormatoExport[];
  /** Nome do usuário da sessão: é quem aprova as leituras de tabela. */
  usuarioNome: string;
};

/**
 * Calculadora "Vento em cobertura isolada — NBR 6123:2023" em tela larga: entradas à esquerda (vento, escolhas,
 * geometria, estrutura e abas), pendências, o cartão Método e as envoltórias à direita, e o caso de carga com atrito,
 * abas e vedações embaixo. O método (Tabelas 24/25 ou edificação fechada com cpi de obstrução) sai do motor. Memória e
 * DXF só exportam salvos e sem pendências.
 */
export function CoberturaVentoForm({ initialEntradas, onSalvo, recentes, onAbrir, exportaveis, usuarioNome }: Props) {
  const meta = getFerramenta(FERRAMENTA);
  const guia = getGuia(FERRAMENTA);
  const [st, setSt] = useState<EstadoCobertura>(() => estadoDeEntradasCobertura(initialEntradas, usuarioNome));
  const [salvo, setSalvo] = useState<{ id: string; json: string } | null>(null);
  const [salvarOpen, setSalvarOpen] = useState(false);
  const [guiaAberto, setGuiaAberto] = useState(false);

  const { entrada, resultado, pendencias, leituras, avisos } = useMemo(() => calcularCoberturaDaTela(st), [st]);
  // A aprovação das leituras vai junto no JSON: aprovar deixa o cálculo "não salvo" até salvar de novo.
  const entradas = useMemo(() => entradasSalvasCobertura(st), [st]);
  const json = useMemo(() => JSON.stringify(entradas), [entradas]);
  const titulo = tituloSugeridoCobertura(st);

  const { exportar, importar, campoArquivo } = useSavefile({
    ferramenta: FERRAMENTA,
    versaoCalc: versaoCalcDe(FERRAMENTA),
    titulo,
    entradas,
    onImport: (n) => setSt(estadoDeEntradasCobertura(n, usuarioNome)),
  });

  const set = <K extends keyof EstadoCobertura>(k: K, v: EstadoCobertura[K]) => setSt((a) => ({ ...a, [k]: v }));

  /** O RT aprova a lista atual: a mesma regra do servidor; a recusa (justificativa que falta) vira aviso. */
  function aprovarLeituras(justificativa: string) {
    try {
      setSt(aprovarLeiturasCobertura(st, usuarioNome, new Date().toISOString(), justificativa));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível aprovar as leituras.");
    }
  }

  if (!meta || !guia) return null;
  const emValidacao = situacaoValidacao(meta) === "em_validacao";
  const salvoAtual = salvo !== null && salvo.json === json;
  const motivoExportar = pendencias.length > 0 ? MOTIVO_EXPORTAR_COM_PENDENCIAS : !salvoAtual ? MOTIVO_SALVAR_PARA_EXPORTAR : null;
  const formatos = (["pdf", "docx", "xlsx", "dxf"] as const).filter((f) => exportaveis.includes(f));
  const itensMais: AcaoItem[] = [
    { tipo: "acao", id: ACAO_GUIA, rotulo: "Como preencher", icone: BookOpen },
    { tipo: "separador", id: "sep-arquivo" },
    {
      tipo: "acao",
      id: ACAO_ARQUIVO_EXPORTAR,
      rotulo: "Exportar arquivo (.shcalc.json)",
      icone: Download,
      desabilitado: entrada ? undefined : MOTIVO_SEM_CALCULO,
    },
    { tipo: "acao", id: ACAO_ARQUIVO_IMPORTAR, rotulo: "Importar arquivo (.shcalc.json)", icone: Upload },
  ];
  const chips = (
    <div className="flex flex-wrap gap-1.5">
      <Badge variant="outline">{meta.disciplina}</Badge>
      {meta.norma && <Badge variant="secondary">{meta.norma}</Badge>}
    </div>
  );

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={meta.nome}
        descricao="Panos, cargas nos pórticos, terças, atrito, abas e vedações de uma cobertura isolada, por caso de carga."
        trilha={[
          { href: "/", label: "Início" },
          { href: "/ferramentas", label: "Ferramentas" },
          { label: meta.nome },
        ]}
        acoes={
          <>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button type="button" variant="outline" size="sm">
                    <FileDown aria-hidden />
                    Exportar
                    <ChevronDown aria-hidden />
                  </Button>
                }
              />
              <DropdownMenuContent align="end" className="max-w-72">
                {motivoExportar && <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{motivoExportar}</DropdownMenuLabel>}
                {formatos.map((f) =>
                  motivoExportar ? (
                    <DropdownMenuItem key={f} disabled>
                      {ROTULO_FORMATO[f]}
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem key={f} render={<a href={`/api/ferramentas/calculos/${salvo!.id}/${f}`} />}>
                      {ROTULO_FORMATO[f]}
                    </DropdownMenuItem>
                  ),
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button type="button" size="sm" disabled={!entrada} onClick={() => setSalvarOpen(true)}>
              <Save aria-hidden />
              Salvar cálculo
            </Button>
            <BotaoAcoes
              itens={itensMais}
              onSelect={(item) => {
                if (item.id === ACAO_GUIA) setGuiaAberto(true);
                if (item.id === ACAO_ARQUIVO_EXPORTAR) exportar();
                if (item.id === ACAO_ARQUIVO_IMPORTAR) importar();
              }}
              rotulo="Mais ações do cálculo"
              className="size-7 border border-input text-foreground"
            />
          </>
        }
      />
      {campoArquivo}

      {emValidacao ? <AvisoValidacao>{chips}</AvisoValidacao> : chips}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <CartaoVento st={st} setSt={setSt} set={set} />
          <CartaoEscolhas st={st} set={set} />
          <CartaoGeometria st={st} set={set} />
          <CartaoEstrutura st={st} set={set} />
          <CartaoAbas st={st} set={set} />
        </div>
        <div className="min-w-0 space-y-4">
          <FaixaLeiturasPreliminares leituras={leituras} aprovacao={st.aprovacaoLeituras ?? undefined} />
          <CoberturaResumo
            r={resultado}
            cobertura={st.cobertura}
            pendencias={pendencias}
            avisos={avisos}
            depoisDasPendencias={
              <CartaoLeituras
                id={ID_CARTAO_LEITURAS}
                leituras={leituras}
                aprovacao={st.aprovacaoLeituras ?? undefined}
                podeEditar
                onAprovar={aprovarLeituras}
              />
            }
          />
        </div>
      </div>

      {entrada && <CoberturaDetalhe r={resultado} cobertura={entrada.cobertura} espacamento={entrada.espacamentoPorticos} />}

      <Card className="gap-0 py-0">
        <CabecalhoCartao titulo="Recentes">
          <span className="text-xs text-muted-foreground">Abrir troca os dados da tela pelos do cálculo salvo.</span>
        </CabecalhoCartao>
        <div className="p-3">
          <RecentesList recentes={recentes} onAbrir={onAbrir} exportaveis={exportaveis} />
        </div>
      </Card>

      <SalvarDialog
        open={salvarOpen}
        onOpenChange={setSalvarOpen}
        ferramenta={FERRAMENTA}
        comPendencias={pendencias.length > 0}
        tituloSugerido={titulo}
        entradas={entradas}
        onSalvo={(id) => {
          setSalvo({ id, json });
          onSalvo(id);
        }}
      />

      <Sheet open={guiaAberto} onOpenChange={setGuiaAberto}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Como preencher</SheetTitle>
            <SheetDescription>{guia.subtitulo}</SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-4">
            <GuiaPainel slug={FERRAMENTA} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

type Setter = <K extends keyof EstadoCobertura>(k: K, v: EstadoCobertura[K]) => void;

function CartaoVento({
  st,
  set,
  setSt,
}: {
  st: EstadoCobertura;
  set: Setter;
  setSt: (f: (a: EstadoCobertura) => EstadoCobertura) => void;
}) {
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={1} titulo="Vento e terreno" />
      <div className="grid grid-cols-2 gap-3 p-4">
        <CampoNumero id={idCampo.geral("v0")} rotulo="V0 (m/s)" valor={st.v0} onChange={(v) => set("v0", v)} dica="Velocidade básica do mapa de isopletas" />
      </div>
      <ul className="divide-y border-t">
        {DIRECOES.map((d) => (
          <li key={d} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 px-4 py-2.5">
            <span className="pt-1.5 text-sm font-semibold">{ROTULO_DIRECAO[d]}</span>
            <CamposS1 valor={st.s1[d]} onChange={(s) => setSt((a) => ({ ...a, s1: { ...a.s1, [d]: s } }))} alvo={d} rotulo={`vento a ${d}°`} />
          </li>
        ))}
      </ul>
      <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
        S1 pelo terreno de onde o vento vem (5.2). 0° = vento no sentido +X, paralelo à geratriz (ao longo de a).
      </p>
    </Card>
  );
}

function CartaoEscolhas({ st, set }: { st: EstadoCobertura; set: Setter }) {
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={2} titulo="Escolhas" />
      <div className="grid grid-cols-2 gap-3 p-4">
        <CampoEscolha
          id={idCampo.geral("categoria")}
          rotulo="Categoria de rugosidade"
          valor={st.categoria}
          opcoes={ROTULO_CATEGORIA}
          curtos={CATEGORIA_CURTA}
          placeholder="Escolha a categoria"
          onChange={(v) => set("categoria", v)}
          className="col-span-2 sm:col-span-1"
        />
        <CampoEscolha
          id={idCampo.geral("classe")}
          rotulo="Classe (maior dimensão)"
          valor={st.classe}
          opcoes={ROTULO_CLASSE}
          placeholder="Escolha a classe"
          onChange={(v) => set("classe", v)}
          className="col-span-2 sm:col-span-1"
        />
        <CampoEscolha
          id={idCampo.geral("grupoS3")}
          rotulo="Grupo do S3 (Tabela 4)"
          valor={st.grupoS3}
          opcoes={ROTULO_GRUPO_S3}
          curtos={GRUPO_S3_CURTO}
          onChange={(v) => set("grupoS3", v)}
          className="col-span-2 sm:col-span-1"
        />
        <label className="col-span-2 flex items-start gap-2 text-sm">
          <Checkbox checked={st.reduzirS3Vedacao} onCheckedChange={(v) => set("reduzirS3Vedacao", v === true)} className="mt-0.5" />
          Usar 0,92·S3 na vedação e nas terças (nota da Tabela 4)
        </label>
        <p className="col-span-2 text-xs text-muted-foreground">q sempre no topo da cobertura, z = h + c.</p>
      </div>
    </Card>
  );
}

function CartaoGeometria({ st, set }: { st: EstadoCobertura; set: Setter }) {
  const ligada = inclinacaoLigadaCobertura(st);
  const rotuloValor = st.modoInclinacao === "graus" ? "θ (°)" : st.modoInclinacao === "porcento" ? "i (%)" : "c (m)";
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={3} titulo="Geometria" />
      <div className="space-y-3 p-4">
        <div id={idCampo.geral("cobertura")} tabIndex={-1} className="space-y-1 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <p className="text-xs text-muted-foreground">Cobertura</p>
          <Segmentado<CoberturaIsolada> opcoes={OPCOES_COBERTURA} valor={st.cobertura} onChange={(v) => set("cobertura", v)} rotulo="Cobertura" className="w-full" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <CampoNumero id={idCampo.geral("a")} rotulo="a (m)" valor={st.a} onChange={(v) => set("a", v)} dica="Comprimento, ao longo da geratriz (eixo X)" />
          <CampoNumero id={idCampo.geral("b")} rotulo="b = ℓ2 (m)" valor={st.b} onChange={(v) => set("b", v)} dica="Largura, perpendicular à geratriz (eixo Y)" />
          <CampoNumero
            id={idCampo.geral("h")}
            rotulo="h (m)"
            valor={st.h}
            onChange={(v) => set("h", v)}
            dica={st.cobertura === "uma_agua" ? "Altura livre até o beiral baixo" : "Altura livre até o beiral"}
          />
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Inclinação</p>
          <div className="flex flex-wrap items-end gap-3">
            <Segmentado<ModoInclinacao>
              opcoes={OPCOES_INCLINACAO}
              valor={st.modoInclinacao}
              onChange={(v) => set("modoInclinacao", v)}
              rotulo="Informar a inclinação por"
            />
            <CampoNumero id={idCampo.geral("inclinacao")} rotulo={rotuloValor} valor={st.inclinacao} onChange={(v) => set("inclinacao", v)} className="w-24" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Leitura rotulo="θ (°)" valor={fx(ligada.theta, 2)} />
          <Leitura rotulo="i (%)" valor={fx(ligada.i, 2)} />
          <Leitura rotulo="c (m)" valor={fx(ligada.c, 3)} />
        </div>
        <p className="text-xs text-muted-foreground">
          {st.cobertura === "uma_agua" ? "Beiral alto em y = 0, h medido no beiral baixo (y = b). " : ""}
          As Tabelas 24 e 25 valem com h ≥ 0,5·ℓ2; abaixo disso, a cobertura é calculada como edificação fechada.
        </p>
      </div>
    </Card>
  );
}

function CartaoEstrutura({ st, set }: { st: EstadoCobertura; set: Setter }) {
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={4} titulo="Estrutura e obstrução" />
      <div className="grid grid-cols-2 gap-3 p-4">
        <CampoNumero id={idCampo.geral("espacamentoPorticos")} rotulo="Pórticos a cada (m)" valor={st.espacamentoPorticos} onChange={(v) => set("espacamentoPorticos", v)} />
        <CampoNumero
          id={idCampo.geral("tercas")}
          rotulo="Terças a cada (m)"
          valor={st.tercas}
          onChange={(v) => set("tercas", v)}
          dica="Distância entre terças, ao longo da água"
        />
        <label className="col-span-2 flex items-start gap-2 text-sm">
          {/* O "Ir para" da pendência foca a própria caixa (o id vai para a entrada dela, que passa o foco à caixa). */}
          <Checkbox id={idCampo.geral("obstrucao")} checked={st.obstrucao} onCheckedChange={(v) => set("obstrucao", v === true)} className="mt-0.5" />
          Pode haver obstrução sob ou junto à cobertura (7.2.1): calcula como edificação fechada
        </label>
      </div>
    </Card>
  );
}

function CartaoAbas({ st, set }: { st: EstadoCobertura; set: Setter }) {
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={5} titulo="Abas (7.2.5)" />
      <div className="grid grid-cols-2 gap-3 p-4">
        <CampoNumero
          id={idCampo.geral("abas-longitudinal")}
          rotulo="Aba nas bordas ao longo de a (m)"
          valor={st.abaLongitudinal}
          onChange={(v) => set("abaLongitudinal", v)}
          dica="Altura da aba em y = 0 e y = b; 0 = sem aba"
        />
        <CampoNumero
          id={idCampo.geral("abas-transversal")}
          rotulo="Aba nas bordas ao longo de b (m)"
          valor={st.abaTransversal}
          onChange={(v) => set("abaTransversal", v)}
          dica="Altura da aba em x = 0 e x = a; 0 = sem aba"
        />
        <p className="col-span-2 text-xs text-muted-foreground">0 = sem aba. Valem para até 30° com a vertical.</p>
      </div>
    </Card>
  );
}
