"use client";

import { useMemo, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, Download, FileDown, Plus, Save, Trash2, Upload } from "lucide-react";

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
import { calcularEdificio, lerCa, type EntradaEdificio, type ResultadoEdificio } from "@/modules/ferramentas/calc/vento/edificio";
import { entradaFerramentaSchema } from "@/modules/ferramentas/calc/vento/entrada";
import { esforcosAcumulados } from "@/modules/ferramentas/calc/vento/esforcos";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "@/modules/ferramentas/calc/vento/pendencias";
import { calcularPressao, type EntradaPressao, type ResultadoPressao } from "@/modules/ferramentas/calc/vento/pressao";
import { ROTULO_CATEGORIA, ROTULO_CT, ROTULO_GRUPO_S3, ROTULO_SISTEMA } from "@/modules/ferramentas/calc/vento/tabelas";
import { blocoTqs, notaDoAtritoNaDirecao } from "@/modules/ferramentas/calc/vento/tqs";
import { DIRECOES, type Categoria, type Classe, type Direcao, type GrupoS3, type SistemaEstrutural } from "@/modules/ferramentas/calc/vento/tipos";
import { getGuia } from "@/modules/ferramentas/guia-meta";
import { getFerramenta, situacaoValidacao, versaoCalcDe } from "@/modules/ferramentas/registry";
import type { FormatoExport, RecenteCalculo } from "@/modules/ferramentas/types";
import {
  CHAVE_FACE,
  campoDoCaminho,
  entradaDaTela,
  estadoDeEntradas,
  faixasComIndices,
  gerarPavimentos,
  idCampo,
  linhasCaDoEdificio,
  novaChave,
  num,
  pendenciasDoCaManual,
  pendenciasDoMotor,
  tituloSugerido,
  verificacoesDoEdificio,
  type CaManualTela,
  type EstadoVento,
  type FaixaTela,
  type ModoVento,
  type PendenciaTela,
} from "@/modules/ferramentas/vento-tela";
import { AvisoValidacao } from "../aviso-validacao";
import { CabecalhoCartao, Leitura } from "../cartoes-condicoes";
import { GuiaPainel } from "../guia/guia-ferramenta";
import { RecentesList } from "../recentes-list";
import { SalvarDialog } from "../salvar-dialog";
import { useSavefile } from "../savefile-buttons";
import { Segmentado } from "../segmentado";
import { fmtTela } from "../tabela-cargas";
import { CamposS1 } from "./campos-s1";
import { CartaoTqs } from "./cartao-tqs";
import { CartaoVerificacoes } from "./cartao-verificacoes";
import { ElevacaoForcas } from "./elevacao-forcas";
import { focarCampo, ListaPendencias } from "./lista-pendencias";
import { PainelCa, type LinhaCa } from "./painel-ca";
import { TabelaForcas } from "./tabela-forcas";

const FERRAMENTA = "vento-nbr6123-2023";
const MAX_PAVIMENTOS = 200;
const MAX_FAIXAS = 4;
const ACAO_GUIA = "guia";
const MOTIVO_SALVAR_PARA_EXPORTAR = "Salve o cálculo para exportar a memória.";
const MOTIVO_SEM_CALCULO = "Complete os dados para exportar o arquivo.";

const ROTULO_DIRECAO: Record<Direcao, string> = { 0: "0° (+X)", 90: "90° (+Y)", 180: "180° (−X)", 270: "270° (−Y)" };
const LEGENDA_DIRECAO: Record<Direcao, string> = {
  0: "vento no sentido +X do modelo: a face exposta tem a largura em Y",
  90: "vento no sentido +Y do modelo: a face exposta tem a largura em X",
  180: "vento no sentido −X do modelo: a face exposta tem a largura em Y",
  270: "vento no sentido −Y do modelo: a face exposta tem a largura em X",
};
const OPCOES_MODO = [
  { valor: "edificio", rotulo: "Edifício por pavimento" },
  { valor: "pressao", rotulo: "Pressão numa altura" },
] as const;
const OPCOES_TURBULENCIA = [
  { valor: "baixa", rotulo: "Baixa (Figura 4)" },
  { valor: "alta", rotulo: "Alta (Figura 5)" },
] as const;
const OPCOES_DIRECAO = DIRECOES.map((d) => ({ valor: String(d) as `${Direcao}`, rotulo: ROTULO_DIRECAO[d] }));
const ROTULO_CLASSE: Record<Classe, string> = { A: "A (até 20 m)", B: "B (20 a 50 m)", C: "C (acima de 50 m)" };
/** Rótulo curto do grupo do S3 (o da tabela é a definição inteira da norma). */
const GRUPO_S3_CURTO = Object.fromEntries(
  (Object.keys(ROTULO_GRUPO_S3) as GrupoS3[]).map((g) => [g, ROTULO_GRUPO_S3[g].split(" — ")[0]]),
) as Record<GrupoS3, string>;
const CATEGORIA_CURTA = Object.fromEntries(
  (Object.keys(ROTULO_CATEGORIA) as Categoria[]).map((c) => [c, ROTULO_CATEGORIA[c].split(" — ")[0]]),
) as Record<Categoria, string>;

const CAMPO = "h-8 rounded-sm font-mono tabular-nums";

type RecenteSerializado = Omit<RecenteCalculo, "createdAt"> & { createdAt: string };

type Props = {
  initialEntradas?: Record<string, unknown>;
  onSalvo: (id: string) => void;
  recentes: RecenteSerializado[];
  onAbrir: (id: string) => void;
  exportaveis: FormatoExport[];
};

type Calculo =
  | { modo: "edificio"; e: EntradaEdificio; r: ResultadoEdificio }
  | { modo: "pressao"; e: EntradaPressao; r: ResultadoPressao };

/** Campo numérico com rótulo em cima (o id é o que as pendências usam para levar o foco). */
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

/** Select com rótulo em cima. */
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
  /** Vazio = nada escolhido (campo âmbar com o `placeholder`, e a pendência da validação). */
  valor: T | "";
  opcoes: Record<T, string>;
  /** Texto do campo fechado (a lista mostra o rótulo inteiro). */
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

/** A entrada do motor é a validada sem o `modo`. */
function semModo<T extends { modo: unknown }>(v: T): Omit<T, "modo"> {
  const copia: Partial<T> = { ...v };
  delete copia.modo;
  return copia as Omit<T, "modo">;
}

/** Calcula com a entrada já validada; sem validação, nada (as mensagens viram pendências). */
function calcularDaTela(st: EstadoVento): { calculo: Calculo | null; pendencias: PendenciaTela[] } {
  const validacao = entradaFerramentaSchema.safeParse(entradaDaTela(st));
  const pendenciasTela = pendenciasDoCaManual(st);
  if (!validacao.success) {
    const vistas = new Set<string>();
    const daValidacao: PendenciaTela[] = [];
    for (const issue of validacao.error.issues) {
      if (vistas.has(issue.message)) continue;
      vistas.add(issue.message);
      daValidacao.push({ texto: issue.message, campo: campoDoCaminho(st, issue.path) });
    }
    return { calculo: null, pendencias: [...daValidacao, ...pendenciasTela] };
  }
  const v = validacao.data;
  if (v.modo === "edificio") {
    const e = semModo(v);
    const r = calcularEdificio(e);
    return { calculo: { modo: "edificio", e, r }, pendencias: [...pendenciasTela, ...pendenciasDoMotor(st, r.pendencias)] };
  }
  const e = semModo(v);
  const r = calcularPressao(e);
  return { calculo: { modo: "pressao", e, r }, pendencias: [...pendenciasTela, ...pendenciasDoMotor(st, r.pendencias)] };
}

/**
 * Calculadora "Ação do Vento — NBR 6123:2023" em tela larga: pressão numa altura ou forças por pavimento de um
 * edifício (torre e embasamento). Entradas à esquerda; pendências, Ca, TQS e verificações à direita; forças por
 * pavimento com a elevação embaixo. A memória só exporta salva e sem pendências.
 */
export function VentoForm({ initialEntradas, onSalvo, recentes, onAbrir, exportaveis }: Props) {
  const meta = getFerramenta(FERRAMENTA);
  const guia = getGuia(FERRAMENTA);
  const [st, setSt] = useState<EstadoVento>(() => estadoDeEntradas(initialEntradas));
  const [direcao, setDirecao] = useState<Direcao>(0);
  const [destacar, setDestacar] = useState<number | null>(null);
  const [salvo, setSalvo] = useState<{ id: string; json: string } | null>(null);
  const [salvarOpen, setSalvarOpen] = useState(false);
  const [guiaAberto, setGuiaAberto] = useState(false);
  const [editarPavimentos, setEditarPavimentos] = useState(() => st.pavimentos.length === 0);
  const [gerador, setGerador] = useState({ n: "10", peDireito: "3", cotaInicial: "0" });

  const { calculo, pendencias } = useMemo(() => calcularDaTela(st), [st]);
  const entrada = useMemo(() => entradaDaTela(st), [st]);
  const json = useMemo(() => JSON.stringify(entrada), [entrada]);
  const titulo = tituloSugerido(st);

  const { exportar, importar, campoArquivo } = useSavefile({
    ferramenta: FERRAMENTA,
    versaoCalc: versaoCalcDe(FERRAMENTA),
    titulo,
    entradas: entrada,
    onImport: (n) => setSt(estadoDeEntradas(n)),
  });

  const set = <K extends keyof EstadoVento>(k: K, v: EstadoVento[K]) => setSt((a) => ({ ...a, [k]: v }));
  const setCaManual = (chave: string, v: CaManualTela) =>
    setSt((a) => (chave === CHAVE_FACE ? { ...a, caManualFace: v } : { ...a, caManual: { ...a.caManual, [chave]: v } }));
  const setFaixa = (chave: number, k: keyof FaixaTela, v: FaixaTela[keyof FaixaTela]) =>
    setSt((a) => ({ ...a, faixas: a.faixas.map((f) => (f.chave === chave ? { ...f, [k]: v } : f)) }));

  /** Vai ao campo; os do editor de pavimentos só existem com ele aberto. */
  function irPara(campo: string) {
    if (campo.includes("-pav-") || campo.endsWith("gerar-n")) {
      setEditarPavimentos(true);
      requestAnimationFrame(() => focarCampo(campo));
    } else {
      focarCampo(campo);
    }
  }

  function gerar() {
    const g = gerarPavimentos(Number(gerador.n), num(gerador.peDireito), num(gerador.cotaInicial));
    if (!g) return;
    setSt((a) => ({ ...a, pavimentos: g.pavimentos, topo: g.topo, faixas: a.faixas.map((f) => ({ ...f, ate: null })) }));
  }

  function adicionarFaixa() {
    const chave = novaChave();
    setSt((a) => {
      if (a.faixas.length >= MAX_FAIXAS) return a;
      // A faixa nova entra embaixo (embasamento) e vai até a metade dos pavimentos.
      const meio = a.pavimentos[Math.max(0, Math.floor(a.pavimentos.length / 2) - 1)];
      const nova: FaixaTela = { chave, nome: a.faixas.length === 1 ? "Embasamento" : `Faixa ${a.faixas.length + 1}`, ate: meio?.chave ?? null, larguraU: "", larguraV: "" };
      return { ...a, faixas: [nova, ...a.faixas] };
    });
  }

  if (!meta || !guia) return null;
  const emValidacao = situacaoValidacao(meta) === "em_validacao";
  const salvoAtual = salvo !== null && salvo.json === json;
  const motivoExportar = pendencias.length > 0 ? MOTIVO_EXPORTAR_COM_PENDENCIAS : !salvoAtual ? MOTIVO_SALVAR_PARA_EXPORTAR : null;
  const formatos = (["pdf", "docx", "xlsx"] as const).filter((f) => exportaveis.includes(f));
  const ROTULO_FORMATO: Record<(typeof formatos)[number], string> = { pdf: "PDF", docx: "Word (.docx)", xlsx: "Excel (.xlsx)" };
  const itensMais: AcaoItem[] = [
    { tipo: "acao", id: ACAO_GUIA, rotulo: "Como preencher", icone: BookOpen },
    { tipo: "separador", id: "sep-arquivo" },
    {
      tipo: "acao",
      id: ACAO_ARQUIVO_EXPORTAR,
      rotulo: "Exportar arquivo (.shcalc.json)",
      icone: Download,
      desabilitado: calculo ? undefined : MOTIVO_SEM_CALCULO,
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
        descricao="Forças de vento por pavimento para lançar no TQS ou no CYPE 3D, com memória de cálculo."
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
                    Exportar memória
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
            <Button type="button" size="sm" disabled={!calculo} onClick={() => setSalvarOpen(true)}>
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

      <Segmentado<ModoVento>
        opcoes={OPCOES_MODO}
        valor={st.modo}
        onChange={(m) => set("modo", m)}
        rotulo="Modo de cálculo"
        className="w-full max-w-md"
      />

      {st.modo === "edificio" ? (
        <ModoEdificio
          st={st}
          set={set}
          setSt={setSt}
          setFaixa={setFaixa}
          setCaManual={setCaManual}
          calculo={calculo?.modo === "edificio" ? calculo : null}
          pendencias={pendencias}
          irPara={irPara}
          editarPavimentos={editarPavimentos}
          setEditarPavimentos={setEditarPavimentos}
          gerador={gerador}
          setGerador={setGerador}
          gerar={gerar}
          adicionarFaixa={adicionarFaixa}
          direcao={direcao}
          setDirecao={(d) => {
            setDirecao(d);
            setDestacar(null);
          }}
          destacar={destacar}
          setDestacar={setDestacar}
        />
      ) : (
        <ModoPressao
          st={st}
          set={set}
          setCaManual={setCaManual}
          calculo={calculo?.modo === "pressao" ? calculo : null}
          pendencias={pendencias}
          irPara={irPara}
        />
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
        comPendencias={pendencias.length > 0}
        tituloSugerido={titulo}
        entradas={entrada}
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

type PropsEdificio = {
  st: EstadoVento;
  set: <K extends keyof EstadoVento>(k: K, v: EstadoVento[K]) => void;
  setSt: (f: (a: EstadoVento) => EstadoVento) => void;
  setFaixa: (chave: number, k: keyof FaixaTela, v: FaixaTela[keyof FaixaTela]) => void;
  setCaManual: (chave: string, v: CaManualTela) => void;
  calculo: { e: EntradaEdificio; r: ResultadoEdificio } | null;
  pendencias: PendenciaTela[];
  irPara: (campo: string) => void;
  editarPavimentos: boolean;
  setEditarPavimentos: (v: boolean) => void;
  gerador: { n: string; peDireito: string; cotaInicial: string };
  setGerador: (g: { n: string; peDireito: string; cotaInicial: string }) => void;
  gerar: () => void;
  adicionarFaixa: () => void;
  direcao: Direcao;
  setDirecao: (d: Direcao) => void;
  destacar: number | null;
  setDestacar: (i: number | null) => void;
};

function ModoEdificio(p: PropsEdificio) {
  const { st, set, setSt, setFaixa, calculo } = p;
  const indices = faixasComIndices(st);
  const nPav = st.pavimentos.length;
  const resumoFaixas = indices
    .map(({ faixa, primeiro, ultimo }) => `${Math.max(0, ultimo - primeiro + 1)} em ${faixa.nome || "faixa sem nome"}`)
    .join(", ");
  const itensPavimento = Object.fromEntries(st.pavimentos.map((pv) => [String(pv.chave), `${pv.nome || "sem nome"} (${pv.cota || "?"} m)`]));

  // S1 por direção: do pavimento mais baixo ao mais alto (talude e morro mudam com a altura).
  const s1Da = (d: Direcao) => {
    const linhas = calculo?.r.porDirecao[d];
    if (!linhas || linhas.length === 0) return "—";
    const ordenadas = [...linhas].sort((a, b) => a.cota - b.cota);
    const ini = ordenadas[0].s1;
    const fim = ordenadas[ordenadas.length - 1].s1;
    return Math.abs(ini - fim) < 1e-9 ? fmtTela(ini, 2) : `${fmtTela(ini, 2)} → ${fmtTela(fim, 2)}`;
  };

  const linhasCa: LinhaCa[] = calculo
    ? linhasCaDoEdificio(st, calculo.r.ca).map((l) => ({
        chave: l.chave,
        faixa: l.faixa,
        vento: l.eixo === 0 ? "0° e 180°" : "90° e 270°",
        hSobreL1: l.ca.hSobreL1,
        l1SobreL2: l.ca.l1SobreL2,
        abaco: l.ca.abaco,
        ca: l.ca.ca,
      }))
    : [];
  const linhasDir = calculo?.r.porDirecao[p.direcao] ?? null;
  const base = linhasDir ? esforcosAcumulados(linhasDir).at(-1) : undefined;

  return (
    <>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <Card className="gap-0 py-0">
            <CabecalhoCartao n={1} titulo="Vento e terreno" />
            <div className="grid grid-cols-2 gap-3 p-4">
              <CampoNumero id={idCampo.geral("v0")} rotulo="V0 (m/s)" valor={st.v0} onChange={(v) => set("v0", v)} dica="Velocidade básica do mapa de isopletas" />
              <CampoNumero id={idCampo.geral("fv")} rotulo="fv — vizinhança" valor={st.fv} onChange={(v) => set("fv", v)} />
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
                id={idCampo.geral("grupoS3")}
                rotulo="Grupo do S3 (Tabela 4)"
                valor={st.grupoS3}
                opcoes={ROTULO_GRUPO_S3}
                curtos={GRUPO_S3_CURTO}
                onChange={(v) => set("grupoS3", v)}
                className="col-span-2 sm:col-span-1"
              />
              <div id={idCampo.geral("turbulencia")} tabIndex={-1} className="col-span-2 space-y-1 outline-none">
                <p className="text-xs text-muted-foreground">Turbulência</p>
                <Segmentado opcoes={OPCOES_TURBULENCIA} valor={st.turbulencia} onChange={(v) => set("turbulencia", v)} rotulo="Turbulência" />
                <p className="text-xs text-muted-foreground">Alta só quando as condições de 6.1.3.1 se cumprem.</p>
              </div>
              <label className="col-span-2 flex items-start gap-2 text-sm">
                <Checkbox checked={st.vizinhanca} onCheckedChange={(v) => set("vizinhanca", v === true)} className="mt-0.5" />
                Há efeitos de vizinhança (excentricidade 15%)
              </label>
              <CampoEscolha
                id={idCampo.geral("ct")}
                rotulo="Ct — atrito (6.1.5)"
                valor={st.ct}
                opcoes={ROTULO_CT}
                onChange={(v) => set("ct", v)}
                className="col-span-2"
              />
            </div>
          </Card>

          <Card className="gap-0 py-0">
            <CabecalhoCartao n={2} titulo="Geometria" />
            <div className="space-y-3 p-4">
              <div className="grid grid-cols-2 gap-3">
                <CampoNumero id={idCampo.geral("cotaTerreno")} rotulo="Cota do terreno (m)" valor={st.cotaTerreno} onChange={(v) => set("cotaTerreno", v)} />
                <CampoNumero id={idCampo.geral("topo")} rotulo="Cota do topo (m)" valor={st.topo} onChange={(v) => set("topo", v)} />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                    <tr>
                      <th className="py-1 pr-2">Faixa</th>
                      <th className="px-1 py-1">Em X (m)</th>
                      <th className="px-1 py-1">Em Y (m)</th>
                      <th className="px-1 py-1">Até o pavimento</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {[...st.faixas].reverse().map((f) => {
                      const ehTopo = f.chave === st.faixas[st.faixas.length - 1].chave;
                      return (
                        <tr key={f.chave}>
                          <td className="py-1 pr-2">
                            <Input
                              id={idCampo.faixa(f.chave, "nome")}
                              aria-label="Nome da faixa"
                              value={f.nome}
                              onChange={(e) => setFaixa(f.chave, "nome", e.target.value)}
                              className="h-8 min-w-24 rounded-sm"
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              id={idCampo.faixa(f.chave, "larguraU")}
                              aria-label={`Largura em X da faixa ${f.nome}`}
                              inputMode="decimal"
                              value={f.larguraU}
                              onChange={(e) => setFaixa(f.chave, "larguraU", e.target.value)}
                              className={cn(CAMPO, "w-20")}
                            />
                          </td>
                          <td className="px-1 py-1">
                            <Input
                              id={idCampo.faixa(f.chave, "larguraV")}
                              aria-label={`Largura em Y da faixa ${f.nome}`}
                              inputMode="decimal"
                              value={f.larguraV}
                              onChange={(e) => setFaixa(f.chave, "larguraV", e.target.value)}
                              className={cn(CAMPO, "w-20")}
                            />
                          </td>
                          <td className="px-1 py-1">
                            {ehTopo ? (
                              <span id={idCampo.faixa(f.chave, "ate")} tabIndex={-1} className="text-xs text-muted-foreground outline-none">
                                até o topo
                              </span>
                            ) : (
                              <Select
                                items={itensPavimento}
                                value={f.ate === null ? null : String(f.ate)}
                                onValueChange={(v) => setFaixa(f.chave, "ate", v === null ? null : Number(v))}
                              >
                                <SelectTrigger id={idCampo.faixa(f.chave, "ate")} className="h-8 w-full min-w-32 rounded-sm" aria-label={`Último pavimento da faixa ${f.nome}`}>
                                  <SelectValue placeholder="Escolha" />
                                </SelectTrigger>
                                <SelectContent>
                                  {st.pavimentos.map((pv) => (
                                    <SelectItem key={pv.chave} value={String(pv.chave)}>
                                      {itensPavimento[String(pv.chave)]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          </td>
                          <td className="py-1">
                            {st.faixas.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-7"
                                aria-label={`Remover a faixa ${f.nome}`}
                                onClick={() => setSt((a) => ({ ...a, faixas: a.faixas.filter((x) => x.chave !== f.chave) }))}
                              >
                                <Trash2 aria-hidden />
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" disabled={st.faixas.length >= MAX_FAIXAS} onClick={p.adicionarFaixa}>
                  <Plus aria-hidden />
                  Faixa embaixo
                </Button>
                <span className="text-xs text-muted-foreground">De cima para baixo. Uma faixa por mudança de planta (torre, embasamento).</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm bg-muted/40 px-3 py-2 text-sm">
                <span>
                  {nPav} pavimento{nPav === 1 ? "" : "s"}
                  {nPav > 0 && st.faixas.length > 1 && <span className="text-muted-foreground"> · {resumoFaixas}</span>}
                </span>
                <Button type="button" variant="outline" size="sm" aria-expanded={p.editarPavimentos} onClick={() => p.setEditarPavimentos(!p.editarPavimentos)}>
                  {p.editarPavimentos ? "Fechar pavimentos" : "Editar pavimentos"}
                </Button>
              </div>
              {p.editarPavimentos && <EditorPavimentos {...p} />}

              <CampoEscolha<SistemaEstrutural>
                id={idCampo.geral("sistema")}
                rotulo="Sistema estrutural (T1, Tabela 31)"
                valor={st.sistema}
                opcoes={ROTULO_SISTEMA}
                onChange={(v) => set("sistema", v)}
              />
            </div>
          </Card>

          <Card className="gap-0 py-0">
            <CabecalhoCartao n={3} titulo="S1 — fator do terreno" />
            <ul className="divide-y">
              {DIRECOES.map((d) => (
                <li key={d} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-start gap-3 px-4 py-2.5">
                  <span className="pt-1.5 text-sm font-semibold">{ROTULO_DIRECAO[d]}</span>
                  <CamposS1 valor={st.s1[d]} onChange={(s) => setSt((a) => ({ ...a, s1: { ...a.s1, [d]: s } }))} alvo={d} rotulo={`vento a ${d}°`} />
                  <span className="pt-1.5 font-mono text-sm tabular-nums" title="S1 no pavimento mais baixo → no mais alto">
                    {s1Da(d)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
              Talude e morro: o S1 muda com a altura e é calculado por pavimento (5.2).
            </p>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <ListaPendencias pendencias={p.pendencias} avisos={calculo?.r.avisos ?? []} onIrPara={p.irPara} />
          {calculo && (
            <>
              <PainelCa linhas={linhasCa} manual={st.caManual} onChange={p.setCaManual} turbulencia={calculo.e.turbulencia} numero={4} />
              <CartaoTqs bloco={blocoTqs(calculo.e, calculo.r)} />
              <CartaoVerificacoes verificacoes={verificacoesDoEdificio(calculo.e, calculo.r)} />
            </>
          )}
        </div>
      </div>

      {calculo && (
        <Card className="gap-0 py-0">
          <CabecalhoCartao titulo="Forças por pavimento">
            <span className="text-xs text-muted-foreground">{LEGENDA_DIRECAO[p.direcao]}</span>
          </CabecalhoCartao>
          <div className="border-b px-4 py-2.5">
            <Segmentado
              opcoes={OPCOES_DIRECAO}
              valor={String(p.direcao) as `${Direcao}`}
              onChange={(v) => p.setDirecao(Number(v) as Direcao)}
              rotulo="Direção do vento"
              className="w-full max-w-lg"
            />
          </div>
          {linhasDir ? (
            <div className="grid items-start gap-4 p-4 2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <ElevacaoForcas entrada={calculo.e} resultado={calculo.r} direcao={p.direcao} destacar={p.destacar} onDestacar={p.setDestacar} />
              <div className="min-w-0 space-y-2">
                <TabelaForcas
                  entrada={calculo.e}
                  linhas={linhasDir}
                  destacar={p.destacar}
                  onDestacar={p.setDestacar}
                  notaAtrito={notaDoAtritoNaDirecao(calculo.e, calculo.r, p.direcao)}
                />
                {base && (
                  <p className="text-sm">
                    Na base: cortante <strong className="font-mono tabular-nums">{fmtTela(base.cortante, 2)} kN</strong> e momento{" "}
                    <strong className="font-mono tabular-nums">{fmtTela(base.momento, 2)} kN·m</strong>.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">
              Sem a tabela desta direção: falta o Ca de alguma faixa. Informe o Ca manual com a justificativa.
            </p>
          )}
          <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
            F = q · Ca · Ae · fv. Ae = largura perpendicular ao vento × altura de influência (metade do vão abaixo e metade do de
            cima). No pavimento de transição, cada parte usa o Ca da sua faixa. Mt = F · e, com e = {st.vizinhanca ? "15%" : "7,5%"} da
            largura da face. Clique numa seta ou no nome do pavimento para achar a linha.
          </p>
        </Card>
      )}
    </>
  );
}

function EditorPavimentos(p: PropsEdificio) {
  const { st, setSt } = p;
  const setPav = (chave: number, k: "nome" | "cota", v: string) =>
    setSt((a) => ({ ...a, pavimentos: a.pavimentos.map((pv) => (pv.chave === chave ? { ...pv, [k]: v } : pv)) }));
  function adicionar() {
    const chave = novaChave();
    setSt((a) => {
      if (a.pavimentos.length >= MAX_PAVIMENTOS) return a;
      const ultima = a.pavimentos.at(-1);
      const passo = a.pavimentos.length >= 2 ? num(ultima!.cota) - num(a.pavimentos.at(-2)!.cota) : 3;
      const cota = ultima && Number.isFinite(num(ultima.cota) + passo) ? String(Math.round((num(ultima.cota) + passo) * 1000) / 1000).replace(".", ",") : "0";
      return { ...a, pavimentos: [...a.pavimentos, { chave, nome: `Pavimento ${a.pavimentos.length}`, cota }] };
    });
  }
  return (
    <div className="space-y-3 rounded-sm border p-3">
      <div className="flex flex-wrap items-end gap-2">
        <CampoNumero id={idCampo.geral("gerar-n")} rotulo="Pavimentos" valor={p.gerador.n} onChange={(v) => p.setGerador({ ...p.gerador, n: v })} className="w-20" />
        <span className="pb-1.5 text-sm text-muted-foreground">×</span>
        <CampoNumero id={idCampo.geral("gerar-pe")} rotulo="Pé-direito (m)" valor={p.gerador.peDireito} onChange={(v) => p.setGerador({ ...p.gerador, peDireito: v })} className="w-24" />
        <CampoNumero id={idCampo.geral("gerar-cota")} rotulo="1ª laje (m)" valor={p.gerador.cotaInicial} onChange={(v) => p.setGerador({ ...p.gerador, cotaInicial: v })} className="w-24" />
        <Button type="button" variant="outline" size="sm" onClick={p.gerar}>
          Gerar
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Gerar troca a lista e põe o topo um pé-direito acima da última laje. Depois ajuste nomes e cotas à mão.
      </p>
      {st.pavimentos.length > 0 && (
        <ol className="max-h-80 space-y-1 overflow-y-auto pr-1" aria-label="Pavimentos, de baixo para cima">
          {st.pavimentos.map((pv, i) => (
            <li key={pv.chave} className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-2">
              <Input
                id={idCampo.pavimento(pv.chave, "nome")}
                aria-label={`Nome do pavimento ${i + 1}`}
                value={pv.nome}
                onChange={(e) => setPav(pv.chave, "nome", e.target.value)}
                className="h-8 rounded-sm"
              />
              <Input
                id={idCampo.pavimento(pv.chave, "cota")}
                aria-label={`Cota do pavimento ${pv.nome || i + 1} (m)`}
                inputMode="decimal"
                value={pv.cota}
                onChange={(e) => setPav(pv.chave, "cota", e.target.value)}
                className={CAMPO}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={`Remover o pavimento ${pv.nome || i + 1}`}
                onClick={() =>
                  setSt((a) => ({
                    ...a,
                    pavimentos: a.pavimentos.filter((x) => x.chave !== pv.chave),
                    faixas: a.faixas.map((f) => (f.ate === pv.chave ? { ...f, ate: null } : f)),
                  }))
                }
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ol>
      )}
      <Button type="button" variant="outline" size="sm" disabled={st.pavimentos.length >= MAX_PAVIMENTOS} onClick={adicionar}>
        <Plus aria-hidden />
        Pavimento em cima
      </Button>
    </div>
  );
}

function ModoPressao({
  st,
  set,
  setCaManual,
  calculo,
  pendencias,
  irPara,
}: {
  st: EstadoVento;
  set: <K extends keyof EstadoVento>(k: K, v: EstadoVento[K]) => void;
  setCaManual: (chave: string, v: CaManualTela) => void;
  calculo: { e: EntradaPressao; r: ResultadoPressao } | null;
  pendencias: PendenciaTela[];
  irPara: (campo: string) => void;
}) {
  const r = calculo?.r ?? null;
  const l1 = num(st.l1);
  const l2 = num(st.l2);
  const h = num(st.h);
  const face =
    st.comForca && l1 > 0 && l2 > 0 && h > 0 ? lerCa(0, 0, l1, l2, h, st.turbulencia, null).ca : null;
  const linhasCa: LinhaCa[] = face
    ? [
        {
          chave: CHAVE_FACE,
          faixa: "Face",
          vento: "perpendicular",
          hSobreL1: face.hSobreL1,
          l1SobreL2: face.l1SobreL2,
          abaco: face.abaco,
          ca: r?.forca?.ca.ca ?? face.abaco,
        },
      ]
    : [];
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
      <Card className="gap-0 py-0">
        <CabecalhoCartao n={1} titulo="Pressão numa altura" />
        <div className="grid grid-cols-2 gap-3 p-4">
          <CampoNumero id={idCampo.geral("v0")} rotulo="V0 (m/s)" valor={st.v0} onChange={(v) => set("v0", v)} />
          <CampoNumero id={idCampo.geral("z")} rotulo="Altura z (m)" valor={st.z} onChange={(v) => set("z", v)} dica="Altura acima do terreno" />
          <CampoEscolha
            id={idCampo.geral("categoria")}
            rotulo="Categoria"
            valor={st.categoria}
            opcoes={ROTULO_CATEGORIA}
            curtos={CATEGORIA_CURTA}
            placeholder="Escolha a categoria"
            onChange={(v) => set("categoria", v)}
          />
          <CampoEscolha
            id={idCampo.geral("classe")}
            rotulo="Classe"
            valor={st.classe}
            opcoes={ROTULO_CLASSE}
            placeholder="Escolha a classe"
            onChange={(v) => set("classe", v)}
          />
          <CampoEscolha
            id={idCampo.geral("grupoS3")}
            rotulo="Grupo do S3 (Tabela 4)"
            valor={st.grupoS3}
            opcoes={ROTULO_GRUPO_S3}
            curtos={GRUPO_S3_CURTO}
            onChange={(v) => set("grupoS3", v)}
            className="col-span-2"
          />
          <div className="col-span-2 space-y-1">
            <p className="text-xs text-muted-foreground">S1 — fator do terreno</p>
            <CamposS1 valor={st.s1Pressao} onChange={(s) => set("s1Pressao", s)} alvo="pressao" rotulo="pressão numa altura" />
          </div>
          <label className="col-span-2 flex items-start gap-2 text-sm">
            <Checkbox checked={st.comForca} onCheckedChange={(v) => set("comForca", v === true)} className="mt-0.5" />
            <span>
              Calcular a força numa face
              <span className="block text-xs text-muted-foreground">Face de largura ℓ1 e altura h; o Ca vem do ábaco.</span>
            </span>
          </label>
          {st.comForca && (
            <>
              <CampoNumero id={idCampo.geral("l1")} rotulo="ℓ1 — largura da face (m)" valor={st.l1} onChange={(v) => set("l1", v)} />
              <CampoNumero id={idCampo.geral("l2")} rotulo="ℓ2 — profundidade (m)" valor={st.l2} onChange={(v) => set("l2", v)} />
              <CampoNumero id={idCampo.geral("h")} rotulo="h — altura (m)" valor={st.h} onChange={(v) => set("h", v)} />
              <div id={idCampo.geral("turbulencia")} tabIndex={-1} className="col-span-2 space-y-1 outline-none">
                <p className="text-xs text-muted-foreground">Turbulência</p>
                <Segmentado opcoes={OPCOES_TURBULENCIA} valor={st.turbulencia} onChange={(v) => set("turbulencia", v)} rotulo="Turbulência" />
              </div>
            </>
          )}
        </div>
      </Card>
      <div className="min-w-0 space-y-4">
        <ListaPendencias pendencias={pendencias} onIrPara={irPara} />
        <Card className="gap-0 py-0">
          <CabecalhoCartao titulo="Resultado" />
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
            <Leitura rotulo="S1" valor={fmtTela(r?.s1, 3)} />
            <Leitura rotulo="S2(z)" valor={fmtTela(r?.s2, 3)} />
            <Leitura rotulo="S3" valor={fmtTela(r?.s3, 2)} />
            <Leitura rotulo="Vk (m/s)" valor={fmtTela(r?.vk, 2)} />
            <Leitura rotulo="q (N/m²)" valor={fmtTela(r?.q, 1)} />
            {st.comForca && <Leitura rotulo="F na face (kN)" valor={fmtTela(r?.forca?.f, 2)} />}
          </div>
          <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
            Vk = V0 · S1 · S2 · S3 e q = 0,613 · Vk². {st.comForca && "F = Ca · q · ℓ1 · h."}
          </p>
        </Card>
        {st.comForca && linhasCa.length > 0 && (
          <PainelCa linhas={linhasCa} manual={{ [CHAVE_FACE]: st.caManualFace }} onChange={setCaManual} turbulencia={st.turbulencia} />
        )}
      </div>
    </div>
  );
}
