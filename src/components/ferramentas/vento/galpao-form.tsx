"use client";

import { useMemo, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, Download, FileDown, Save, Upload } from "lucide-react";
import { toast } from "sonner";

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
import type { Cobertura, ModoInclinacao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "@/modules/ferramentas/calc/vento/pendencias";
import { ROTULO_CATEGORIA, ROTULO_CT, ROTULO_GRUPO_S3 } from "@/modules/ferramentas/calc/vento/tabelas";
import { DIRECOES } from "@/modules/ferramentas/calc/vento/tipos";
import { getGuia } from "@/modules/ferramentas/guia-meta";
import { getFerramenta, situacaoValidacao, versaoCalcDe } from "@/modules/ferramentas/registry";
import type { FormatoExport, RecenteCalculo } from "@/modules/ferramentas/types";
import {
  aprovarLeiturasGalpao,
  calcularGalpaoDaTela,
  entradasSalvasGalpao,
  estadoDeEntradasGalpao,
  ID_CARTAO_LEITURAS,
  inclinacaoLigada,
  tituloSugeridoGalpao,
  type CpiTela,
  type EstadoGalpao,
  type TipoCpi,
} from "@/modules/ferramentas/vento-galpao-tela";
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
import {
  CartaoCaso,
  CartaoGeral,
  CATEGORIA_CURTA,
  CT_CURTO,
  fx,
  GRUPO_S3_CURTO,
  OPCOES_COBERTURA,
  OPCOES_INCLINACAO,
  OPCOES_MODO_Q,
  ROTULO_CLASSE,
  ROTULO_DIRECAO,
  ROTULO_FACES,
  ROTULO_TIPO_CPI,
} from "./galpao-resultado";
import { ListaPendencias } from "./lista-pendencias";

// Sem Zod aqui nem no que este arquivo importa: a tela confere pelas regras puras (`problemasDoGalpao`, via
// `calcularGalpaoDaTela`); o esquema fica no servidor.

const FERRAMENTA = "vento-galpao-nbr6123-2023";
const ACAO_GUIA = "guia";
const MOTIVO_SALVAR_PARA_EXPORTAR = "Salve o cálculo para exportar a memória e o DXF.";
const MOTIVO_SEM_CALCULO = "Complete os dados para exportar o arquivo.";
const CAMPO = "h-8 rounded-sm font-mono tabular-nums";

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
  /** Nome do usuário da sessão: é quem aprova as leituras de tabela. */
  usuarioNome: string;
};

export function CampoNumero({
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

export function CampoEscolha<T extends string>({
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
export function GalpaoVentoForm({ initialEntradas, onSalvo, recentes, onAbrir, exportaveis, usuarioNome }: Props) {
  const meta = getFerramenta(FERRAMENTA);
  const guia = getGuia(FERRAMENTA);
  const [st, setSt] = useState<EstadoGalpao>(() => estadoDeEntradasGalpao(initialEntradas, usuarioNome));
  const [casoId, setCasoId] = useState<string | null>(null);
  const [salvo, setSalvo] = useState<{ id: string; json: string } | null>(null);
  const [salvarOpen, setSalvarOpen] = useState(false);
  const [guiaAberto, setGuiaAberto] = useState(false);

  const { entrada, resultado, pendencias, leituras, avisos } = useMemo(() => calcularGalpaoDaTela(st), [st]);
  // A aprovação das leituras vai junto no JSON: aprovar deixa o cálculo "não salvo" até salvar de novo.
  const entradas = useMemo(() => entradasSalvasGalpao(st), [st]);
  const json = useMemo(() => JSON.stringify(entradas), [entradas]);
  const titulo = tituloSugeridoGalpao(st);

  const { exportar, importar, campoArquivo } = useSavefile({
    ferramenta: FERRAMENTA,
    versaoCalc: versaoCalcDe(FERRAMENTA),
    titulo,
    entradas,
    onImport: (n) => setSt(estadoDeEntradasGalpao(n, usuarioNome)),
  });

  const set = <K extends keyof EstadoGalpao>(k: K, v: EstadoGalpao[K]) => setSt((a) => ({ ...a, [k]: v }));
  const setCpi = (parte: Partial<EstadoGalpao["cpi"]>) => setSt((a) => ({ ...a, cpi: { ...a.cpi, ...parte } }));

  /** O RT aprova a lista atual: a mesma regra do servidor; a recusa (justificativa que falta) vira aviso. */
  function aprovarLeituras(justificativa: string) {
    try {
      setSt(aprovarLeiturasGalpao(st, usuarioNome, new Date().toISOString(), justificativa));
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
          <CartaoCpi cpi={st.cpi} setCpi={setCpi} />
        </div>
        <div className="min-w-0 space-y-4">
          <FaixaLeiturasPreliminares leituras={leituras} aprovacao={st.aprovacaoLeituras ?? undefined} />
          <ListaPendencias pendencias={pendencias} avisos={avisos} />
          <CartaoLeituras
            id={ID_CARTAO_LEITURAS}
            leituras={leituras}
            aprovacao={st.aprovacaoLeituras ?? undefined}
            podeEditar
            onAprovar={aprovarLeituras}
          />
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
        <div id={idCampo.geral("modoQ")} tabIndex={-1} className="col-span-2 space-y-1 outline-none focus-visible:ring-2 focus-visible:ring-ring">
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
        <div id={idCampo.geral("cobertura")} tabIndex={-1} className="space-y-1 outline-none focus-visible:ring-2 focus-visible:ring-ring">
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

/** Pressão interna por 6.3.2 (galpão e arco fechado): a permeabilidade e o que cada tipo pede. */
export function CartaoCpi({ cpi: c, setCpi, n = 5 }: { cpi: CpiTela; setCpi: (p: Partial<CpiTela>) => void; n?: number }) {
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={n} titulo="Pressão interna (cpi)" />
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
