"use client";

import { useMemo, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, Download, FileDown, Save, Upload } from "lucide-react";

import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import type { AcaoItem } from "@/components/ui/acoes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { ACAO_ARQUIVO_EXPORTAR, ACAO_ARQUIVO_IMPORTAR } from "@/modules/ferramentas/acoes-carga";
import type { ResultadoGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/calcular";
import type { CasoCarga } from "@/modules/ferramentas/calc/vento/estruturas/galpao/casos";
import type { Cobertura, ModoInclinacao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada";
import { posicoesDosPorticos } from "@/modules/ferramentas/calc/vento/estruturas/galpao/porticos";
import { rotuloBarra, rotuloSuperficie, textoDoRet } from "@/modules/ferramentas/calc/vento/estruturas/galpao/rotulos";
import { fmtKnTf, fmtSinal } from "@/modules/ferramentas/calc/vento/estruturas/unidades";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "@/modules/ferramentas/calc/vento/pendencias";
import { ROTULO_CATEGORIA, ROTULO_CT, ROTULO_GRUPO_S3 } from "@/modules/ferramentas/calc/vento/tabelas";
import { DIRECOES, type Categoria, type Classe, type Direcao, type GrupoS3 } from "@/modules/ferramentas/calc/vento/tipos";
import { getGuia } from "@/modules/ferramentas/guia-meta";
import { svgGalpaoPlanta } from "@/modules/ferramentas/memoria/diagramas/vento-galpao-planta";
import { getFerramenta, situacaoValidacao, versaoCalcDe } from "@/modules/ferramentas/registry";
import type { FormatoExport, RecenteCalculo } from "@/modules/ferramentas/types";
import {
  calcularGalpaoDaTela,
  COBERTURAS,
  entradaGalpaoDaTela,
  estadoDeEntradasGalpao,
  inclinacaoLigada,
  qEstruturaDoCaso,
  ROTULO_COBERTURA,
  rotuloDoCaso,
  tituloSugeridoGalpao,
  type EstadoGalpao,
  type TipoCpi,
} from "@/modules/ferramentas/vento-galpao-tela";
import { idCampo, type Ct } from "@/modules/ferramentas/vento-tela";
import { AvisoValidacao } from "../aviso-validacao";
import { CabecalhoCartao, Leitura } from "../cartao-calculadora";
import { GuiaPainel } from "../guia/guia-ferramenta";
import { RecentesList } from "../recentes-list";
import { SalvarDialog } from "../salvar-dialog";
import { useSavefile } from "../savefile-buttons";
import { Segmentado } from "../segmentado";
import { CamposS1 } from "./campos-s1";
import { ListaPendencias } from "./lista-pendencias";

// Sem Zod aqui nem no que este arquivo importa: a tela confere pelas regras puras (`problemasDoGalpao`, via
// `calcularGalpaoDaTela`); o esquema fica no servidor.

const FERRAMENTA = "vento-galpao-nbr6123-2023";
const ACAO_GUIA = "guia";
const MOTIVO_SALVAR_PARA_EXPORTAR = "Salve o cálculo para exportar a memória e o DXF.";
const MOTIVO_SEM_CALCULO = "Complete os dados para exportar o arquivo.";
const CAMPO = "h-8 rounded-sm font-mono tabular-nums";

const ROTULO_DIRECAO: Record<Direcao, string> = { 0: "0° (+X)", 90: "90° (+Y)", 180: "180° (−X)", 270: "270° (−Y)" };
const ROTULO_CLASSE: Record<Classe, string> = { A: "A (até 20 m)", B: "B (20 a 50 m)", C: "C (acima de 50 m)" };
const GRUPO_S3_CURTO = Object.fromEntries(
  (Object.keys(ROTULO_GRUPO_S3) as GrupoS3[]).map((g) => [g, ROTULO_GRUPO_S3[g].split(" — ")[0]]),
) as Record<GrupoS3, string>;
const CATEGORIA_CURTA = Object.fromEntries(
  (Object.keys(ROTULO_CATEGORIA) as Categoria[]).map((c) => [c, ROTULO_CATEGORIA[c].split(" — ")[0]]),
) as Record<Categoria, string>;
const CT_CURTO: Record<Ct, string> = { "0.01": "0,01", "0.02": "0,02", "0.04": "0,04" };
const OPCOES_COBERTURA = COBERTURAS.map((c) => ({ valor: c, rotulo: ROTULO_COBERTURA[c] }));
const OPCOES_INCLINACAO: { valor: ModoInclinacao; rotulo: string }[] = [
  { valor: "graus", rotulo: "θ (°)" },
  { valor: "porcento", rotulo: "i (%)" },
  { valor: "altura", rotulo: "c (m)" },
];
const OPCOES_MODO_Q = [
  { valor: "topo", rotulo: "No topo" },
  { valor: "faixas", rotulo: "Por faixas de altura" },
] as const;
const ROTULO_TIPO_CPI: Record<TipoCpi, string> = {
  duas_faces: "Duas faces opostas permeáveis",
  quatro_faces: "Quatro faces igualmente permeáveis",
  estanque: "Faces impermeáveis",
  barlavento: "Abertura dominante a barlavento",
  informado: "Valor informado (com justificativa)",
};
const ROTULO_FACES = { empenas: "Empenas (x = 0 e x = a)", laterais: "Laterais (y = 0 e y = b)" } as const;
const ROTULO_FORMATO: Record<"pdf" | "docx" | "xlsx" | "dxf", string> = {
  pdf: "Memória em PDF",
  docx: "Memória em Word (.docx)",
  xlsx: "Memória em Excel (.xlsx)",
  dxf: "Zonas em DXF",
};

type RecenteSerializado = Omit<RecenteCalculo, "createdAt"> & { createdAt: string };

type Props = {
  initialEntradas?: Record<string, unknown>;
  onSalvo: (id: string) => void;
  recentes: RecenteSerializado[];
  onAbrir: (id: string) => void;
  exportaveis: FormatoExport[];
};

/** Número na tela com vírgula; "—" quando não há. */
const fx = (n: number | null | undefined, casas: number) =>
  n == null || !Number.isFinite(n) ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const kNm2 = (nPorM2: number) => fmtKnTf(nPorM2 / 1000, 2, "kN/m²");

function CampoNumero({
  id,
  rotulo,
  valor,
  onChange,
  className,
  dica,
}: {
  id: string;
  rotulo: ReactNode;
  valor: string;
  onChange: (v: string) => void;
  className?: string;
  dica?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {rotulo}
      </Label>
      <Input id={id} inputMode="decimal" value={valor} onChange={(e) => onChange(e.target.value)} className={CAMPO} title={dica} />
    </div>
  );
}

function CampoEscolha<T extends string>({
  id,
  rotulo,
  valor,
  opcoes,
  curtos,
  onChange,
  placeholder,
  className,
}: {
  id: string;
  rotulo: string;
  /** Vazio = nada escolhido (campo âmbar com o `placeholder`, e a pendência da conferência). */
  valor: T | "";
  opcoes: Record<T, string>;
  curtos?: Record<T, string>;
  onChange: (v: T) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {rotulo}
      </Label>
      <Select items={curtos ?? opcoes} value={valor === "" ? null : valor} onValueChange={(v) => v && onChange(v as T)}>
        <SelectTrigger id={id} className={cn("h-8 w-full rounded-sm", valor === "" && "border-warning/60 bg-warning/15")}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(opcoes) as T[]).map((k) => (
            <SelectItem key={k} value={k}>
              {opcoes[k]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * Calculadora "Vento em galpão — NBR 6123:2023" em tela larga: entradas à esquerda (vento, escolhas, geometria,
 * estrutura e cpi), pendências à direita, e o resultado por caso de carga (direção × cpi) embaixo, com a planta das
 * zonas, as tabelas e os grupos de pórticos. Memória e DXF só exportam salvos e sem pendências.
 */
export function GalpaoVentoForm({ initialEntradas, onSalvo, recentes, onAbrir, exportaveis }: Props) {
  const meta = getFerramenta(FERRAMENTA);
  const guia = getGuia(FERRAMENTA);
  const [st, setSt] = useState<EstadoGalpao>(() => estadoDeEntradasGalpao(initialEntradas));
  const [casoId, setCasoId] = useState<string | null>(null);
  const [salvo, setSalvo] = useState<{ id: string; json: string } | null>(null);
  const [salvarOpen, setSalvarOpen] = useState(false);
  const [guiaAberto, setGuiaAberto] = useState(false);

  const { entrada, resultado, pendencias } = useMemo(() => calcularGalpaoDaTela(st), [st]);
  const entradas = useMemo(() => entradaGalpaoDaTela(st) as unknown as Record<string, unknown>, [st]);
  const json = useMemo(() => JSON.stringify(entradas), [entradas]);
  const titulo = tituloSugeridoGalpao(st);

  const { exportar, importar, campoArquivo } = useSavefile({
    ferramenta: FERRAMENTA,
    versaoCalc: versaoCalcDe(FERRAMENTA),
    titulo,
    entradas,
    onImport: (n) => setSt(estadoDeEntradasGalpao(n)),
  });

  const set = <K extends keyof EstadoGalpao>(k: K, v: EstadoGalpao[K]) => setSt((a) => ({ ...a, [k]: v }));
  const setCpi = (parte: Partial<EstadoGalpao["cpi"]>) => setSt((a) => ({ ...a, cpi: { ...a.cpi, ...parte } }));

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
  const caso = resultado?.casos.find((c) => c.id === casoId) ?? resultado?.casos[0] ?? null;

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo={meta.nome}
        descricao="Pressões por zona, cargas nos pórticos, terças e atrito de um galpão, por caso de carga."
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
          <CartaoVento st={st} set={set} setSt={setSt} />
          <CartaoEscolhas st={st} set={set} />
          <CartaoGeometria st={st} set={set} />
          <CartaoEstrutura st={st} set={set} />
          <CartaoCpi st={st} setCpi={setCpi} />
        </div>
        <div className="min-w-0 space-y-4">
          <ListaPendencias pendencias={pendencias} avisos={resultado?.avisos ?? []} />
          {resultado && entrada && resultado.casos.length > 0 && <CartaoGeral r={resultado} cobertura={entrada.cobertura} />}
        </div>
      </div>

      {resultado && entrada && caso && (
        <CartaoCaso r={resultado} caso={caso} cobertura={entrada.cobertura} espacamento={entrada.espacamentoPorticos} onCaso={setCasoId} />
      )}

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

type Setter = <K extends keyof EstadoGalpao>(k: K, v: EstadoGalpao[K]) => void;

function CartaoVento({ st, set, setSt }: { st: EstadoGalpao; set: Setter; setSt: (f: (a: EstadoGalpao) => EstadoGalpao) => void }) {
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
        S1 pelo terreno de onde o vento vem (5.2). 0° = vento no sentido +X, ao longo do comprimento a.
      </p>
    </Card>
  );
}

function CartaoEscolhas({ st, set }: { st: EstadoGalpao; set: Setter }) {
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
        <CampoEscolha
          id={idCampo.geral("ct")}
          rotulo="Ct — atrito (6.1.5)"
          valor={st.ct}
          opcoes={ROTULO_CT}
          curtos={CT_CURTO}
          onChange={(v) => set("ct", v)}
          className="col-span-2 sm:col-span-1"
        />
        <label className="col-span-2 flex items-start gap-2 text-sm">
          <Checkbox checked={st.reduzirS3Vedacao} onCheckedChange={(v) => set("reduzirS3Vedacao", v === true)} className="mt-0.5" />
          Usar 0,92·S3 na vedação (nota da Tabela 4)
        </label>
        <label className="col-span-2 flex items-start gap-2 text-sm">
          <Checkbox checked={st.altaTurbulencia} onCheckedChange={(v) => set("altaTurbulencia", v === true)} className="mt-0.5" />
          Alta turbulência (6.1.3.1)
        </label>
        <div id={idCampo.geral("modoQ")} tabIndex={-1} className="col-span-2 space-y-1 outline-none">
          <p className="text-xs text-muted-foreground">q das paredes</p>
          <Segmentado opcoes={OPCOES_MODO_Q} valor={st.modoQ} onChange={(v) => set("modoQ", v)} rotulo="q das paredes" className="w-full max-w-sm" />
        </div>
        {st.modoQ === "faixas" && (
          <div className="col-span-2 space-y-1">
            <CampoNumero
              id={idCampo.geral("cortes")}
              rotulo="Alturas de corte das faixas (m)"
              valor={st.cortes}
              onChange={(v) => set("cortes", v)}
              dica="Separe com ponto e vírgula, por exemplo 3; 6"
            />
            <p className="text-xs text-muted-foreground">Separe com ponto e vírgula. Corte acima do pé-direito é ignorado.</p>
          </div>
        )}
      </div>
    </Card>
  );
}

function CartaoGeometria({ st, set }: { st: EstadoGalpao; set: Setter }) {
  const ligada = inclinacaoLigada(st);
  const rotuloValor = st.modoInclinacao === "graus" ? "θ (°)" : st.modoInclinacao === "porcento" ? "i (%)" : "c (m)";
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={3} titulo="Geometria" />
      <div className="space-y-3 p-4">
        <div id={idCampo.geral("cobertura")} tabIndex={-1} className="space-y-1 outline-none">
          <p className="text-xs text-muted-foreground">Cobertura</p>
          <Segmentado<Cobertura> opcoes={OPCOES_COBERTURA} valor={st.cobertura} onChange={(v) => set("cobertura", v)} rotulo="Cobertura" className="w-full" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <CampoNumero id={idCampo.geral("a")} rotulo="a (m)" valor={st.a} onChange={(v) => set("a", v)} dica="Comprimento, ao longo da cumeeira (a ≥ b)" />
          <CampoNumero id={idCampo.geral("b")} rotulo="b (m)" valor={st.b} onChange={(v) => set("b", v)} dica="Largura, a menor dimensão" />
          <CampoNumero
            id={idCampo.geral("h")}
            rotulo="h (m)"
            valor={st.h}
            onChange={(v) => set("h", v)}
            dica={st.cobertura === "uma_agua" ? "Pé-direito no beiral baixo" : "Pé-direito no beiral"}
          />
        </div>
        {st.cobertura === "calha_central" && (
          <CampoNumero
            id={idCampo.geral("platibanda")}
            rotulo="h'p — platibanda acima do beiral (m)"
            valor={st.platibanda}
            onChange={(v) => set("platibanda", v)}
            className="max-w-xs"
          />
        )}
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">
            Inclinação {st.cobertura === "calha_central" && "(a calha desce até o meio: θ de −10° a −15°)"}
          </p>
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
      </div>
    </Card>
  );
}

function CartaoEstrutura({ st, set }: { st: EstadoGalpao; set: Setter }) {
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={4} titulo="Estrutura" />
      <div className="grid grid-cols-3 gap-3 p-4">
        <CampoNumero id={idCampo.geral("espacamentoPorticos")} rotulo="Pórticos a cada (m)" valor={st.espacamentoPorticos} onChange={(v) => set("espacamentoPorticos", v)} />
        <CampoNumero
          id={idCampo.geral("tercasCobertura")}
          rotulo="Terças da cobertura (m)"
          valor={st.tercasCobertura}
          onChange={(v) => set("tercasCobertura", v)}
          dica="Distância entre terças, ao longo da água"
        />
        <CampoNumero id={idCampo.geral("tercasFechamento")} rotulo="Terças do fechamento (m)" valor={st.tercasFechamento} onChange={(v) => set("tercasFechamento", v)} />
      </div>
    </Card>
  );
}

function CartaoCpi({ st, setCpi }: { st: EstadoGalpao; setCpi: (p: Partial<EstadoGalpao["cpi"]>) => void }) {
  const c = st.cpi;
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={5} titulo="Pressão interna (cpi)" />
      <div className="space-y-3 p-4">
        <CampoEscolha<TipoCpi>
          id={idCampo.geral("cpi")}
          rotulo="Permeabilidade (6.3.2)"
          valor={c.tipo}
          opcoes={ROTULO_TIPO_CPI}
          onChange={(v) => setCpi({ tipo: v })}
        />
        {c.tipo === "duas_faces" && (
          <CampoEscolha
            id={idCampo.geral("cpi-facesPermeaveis")}
            rotulo="Faces permeáveis"
            valor={c.faces}
            opcoes={ROTULO_FACES}
            onChange={(v) => setCpi({ faces: v })}
          />
        )}
        {c.tipo === "barlavento" && (
          <CampoNumero
            id={idCampo.geral("cpi-proporcao")}
            rotulo="Proporção das áreas (abertura a barlavento ÷ demais)"
            valor={c.proporcao}
            onChange={(v) => setCpi({ proporcao: v })}
            className="max-w-xs"
          />
        )}
        {c.tipo === "informado" && (
          <>
            <CampoNumero
              id={idCampo.geral("cpi-valores")}
              rotulo="Valores do cpi"
              valor={c.valores}
              onChange={(v) => setCpi({ valores: v })}
              dica="Separe com ponto e vírgula, por exemplo −0,5; +0,2"
            />
            <div className="min-w-0 space-y-1">
              <Label htmlFor={idCampo.geral("cpi-justificativa")} className="text-xs text-muted-foreground">
                Justificativa (sai na memória)
              </Label>
              <Input id={idCampo.geral("cpi-justificativa")} value={c.justificativa} onChange={(e) => setCpi({ justificativa: e.target.value })} className="h-8 rounded-sm" />
            </div>
          </>
        )}
        <p className="text-xs text-muted-foreground">Cada valor de cpi é um caso de carga independente, em cada direção.</p>
      </div>
    </Card>
  );
}

/** q e o que vale para todos os casos: envoltória das barras, terças e atrito. */
function CartaoGeral({ r, cobertura }: { r: ResultadoGalpao; cobertura: Cobertura }) {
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
            rotulo="Envoltória por barra (entre todos os casos e pórticos)"
            colunas={["Barra", "Máxima", "Mínima"]}
            linhas={r.envoltoria.map((b) => [rotuloBarra(b.barra, cobertura), fmtKnTf(b.max, 3, "kN/m"), fmtKnTf(b.min, 3, "kN/m")])}
          />
        )}
        {r.tercasCobertura.length > 0 && (
          <Tabela
            rotulo="Terças da cobertura (q da vedação)"
            colunas={["y (m)", "Tipo", "Carga máx.", "Carga mín."]}
            linhas={r.tercasCobertura.map((t) => [fx(t.y, 2), t.tipo, fmtKnTf(t.kNmMax, 3, "kN/m"), fmtKnTf(t.kNmMin, 3, "kN/m")])}
          />
        )}
        {r.tercasFechamento.length > 0 && (
          <Tabela
            rotulo="Terças do fechamento (q da vedação)"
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
        {r.atrito.length > 0 && (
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
function CartaoCaso({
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

function Tabela({ rotulo, colunas, linhas }: { rotulo: string; colunas: string[]; linhas: string[][] }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{rotulo}</h3>
      <div className="overflow-x-auto rounded-sm border">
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
