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
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "@/modules/ferramentas/calc/vento/pendencias";
import { ROTULO_CATEGORIA, ROTULO_CT, ROTULO_GRUPO_S3 } from "@/modules/ferramentas/calc/vento/tabelas";
import { DIRECOES } from "@/modules/ferramentas/calc/vento/tipos";
import { getGuia } from "@/modules/ferramentas/guia-meta";
import { getFerramenta, situacaoValidacao, versaoCalcDe } from "@/modules/ferramentas/registry";
import type { FormatoExport, RecenteCalculo } from "@/modules/ferramentas/types";
import {
  aprovarLeiturasArco,
  calcularArcoDaTela,
  CONDICOES_ARCO,
  entradasSalvasArco,
  estadoDeEntradasArco,
  geometriaLigadaArco,
  ROTULO_CASO_PARA_BAIXO,
  ROTULO_CONDICAO_TELA,
  tituloSugeridoArco,
  type CondicaoArco,
  type EstadoArco,
} from "@/modules/ferramentas/vento-arco-tela";
import { ID_CARTAO_LEITURAS } from "@/modules/ferramentas/vento-galpao-tela";
import { idCampo } from "@/modules/ferramentas/vento-tela";
import { AvisoValidacao } from "../aviso-validacao";
import { CabecalhoCartao, Leitura } from "../cartao-calculadora";
import { GuiaPainel } from "../guia/guia-ferramenta";
import { RecentesList } from "../recentes-list";
import { SalvarDialog } from "../salvar-dialog";
import { useSavefile } from "../savefile-buttons";
import { Segmentado } from "../segmentado";
import { ArcoDetalhe, ArcoResumo } from "./arco-resultado";
import { CamposS1 } from "./campos-s1";
import { CartaoLeituras, FaixaLeiturasPreliminares } from "./cartao-leituras";
import { CampoEscolha, CampoNumero, CartaoCpi } from "./galpao-form";
import { CATEGORIA_CURTA, CT_CURTO, fx, GRUPO_S3_CURTO, ROTULO_CLASSE, ROTULO_DIRECAO } from "./galpao-resultado";

// Sem Zod aqui nem no que este arquivo importa: a tela confere pelas regras puras (`problemasDoArco`, via
// `calcularArcoDaTela`); o esquema fica no servidor.

const FERRAMENTA = "vento-arco-nbr6123-2023";
const ACAO_GUIA = "guia";
const MOTIVO_SALVAR_PARA_EXPORTAR = "Salve o cálculo para exportar a memória e o DXF.";
const MOTIVO_SEM_CALCULO = "Complete os dados para exportar o arquivo.";

const ROTULO_FORMATO: Record<"pdf" | "docx" | "xlsx" | "dxf", string> = {
  pdf: "Memória em PDF",
  docx: "Memória em Word (.docx)",
  xlsx: "Memória em Excel (.xlsx)",
  dxf: "Panos em DXF",
};

const OPCOES_CONDICAO = CONDICOES_ARCO.map((c) => ({ valor: c, rotulo: ROTULO_CONDICAO_TELA[c] }));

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
 * Calculadora "Vento em cobertura em arco — NBR 6123:2023" em tela larga: entradas à esquerda (vento, escolhas, geometria,
 * estrutura e, conforme a condição, a pressão interna ou o caso para baixo e as abas), pendências, leituras de tabela, o
 * cartão Método e as envoltórias à direita, e o caso de carga com o corte, atrito, abas e terças de fechamento embaixo.
 * Memória e DXF só exportam salvos e sem pendências (a falta da aprovação das leituras é uma delas).
 */
export function ArcoVentoForm({ initialEntradas, onSalvo, recentes, onAbrir, exportaveis, usuarioNome }: Props) {
  const meta = getFerramenta(FERRAMENTA);
  const guia = getGuia(FERRAMENTA);
  const [st, setSt] = useState<EstadoArco>(() => estadoDeEntradasArco(initialEntradas, usuarioNome));
  const [salvo, setSalvo] = useState<{ id: string; json: string } | null>(null);
  const [salvarOpen, setSalvarOpen] = useState(false);
  const [guiaAberto, setGuiaAberto] = useState(false);

  const { entrada, resultado, pendencias, leituras, avisos } = useMemo(() => calcularArcoDaTela(st), [st]);
  // A aprovação das leituras vai junto no JSON: aprovar deixa o cálculo "não salvo" até salvar de novo.
  const entradas = useMemo(() => entradasSalvasArco(st), [st]);
  const json = useMemo(() => JSON.stringify(entradas), [entradas]);
  const titulo = tituloSugeridoArco(st);

  const { exportar, importar, campoArquivo } = useSavefile({
    ferramenta: FERRAMENTA,
    versaoCalc: versaoCalcDe(FERRAMENTA),
    titulo,
    entradas,
    onImport: (n) => setSt(estadoDeEntradasArco(n, usuarioNome)),
  });

  const set = <K extends keyof EstadoArco>(k: K, v: EstadoArco[K]) => setSt((a) => ({ ...a, [k]: v }));
  const setCpi = (p: Partial<EstadoArco["cpi"]>) => setSt((a) => ({ ...a, cpi: { ...a.cpi, ...p } }));

  /** O RT aprova a lista atual: a mesma regra do servidor; a recusa (justificativa que falta) vira aviso. */
  function aprovarLeituras(justificativa: string) {
    try {
      setSt(aprovarLeiturasArco(st, usuarioNome, new Date().toISOString(), justificativa));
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
        descricao="Panos, cargas nos pórticos, nós, terças, telhas, atrito e abas de uma cobertura em arco, por caso de carga."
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
          {st.condicao === "fechado" ? <CartaoCpi cpi={st.cpi} setCpi={setCpi} /> : <CartaoAberto st={st} set={set} />}
        </div>
        <div className="min-w-0 space-y-4">
          <FaixaLeiturasPreliminares leituras={leituras} aprovacao={st.aprovacaoLeituras ?? undefined} />
          <ArcoResumo
            r={resultado}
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
          {!resultado?.q && (
            <p className="rounded-md border p-4 text-sm text-muted-foreground">O resultado aparece quando as pendências que impedem a conta estiverem resolvidas.</p>
          )}
        </div>
      </div>

      {entrada && <ArcoDetalhe r={resultado} entrada={entrada} />}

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

type Setter = <K extends keyof EstadoArco>(k: K, v: EstadoArco[K]) => void;

function CartaoVento({ st, set, setSt }: { st: EstadoArco; set: Setter; setSt: (f: (a: EstadoArco) => EstadoArco) => void }) {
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
        S1 pelo terreno de onde o vento vem (5.2). 0° = vento no sentido +X, paralelo à geratriz; 90° = +Y, perpendicular a ela.
      </p>
    </Card>
  );
}

function CartaoEscolhas({ st, set }: { st: EstadoArco; set: Setter }) {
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
        {st.condicao === "fechado" && (
          <CampoEscolha
            id={idCampo.geral("ct")}
            rotulo="Ct — atrito (6.1.5)"
            valor={st.ct}
            opcoes={ROTULO_CT}
            curtos={CT_CURTO}
            onChange={(v) => set("ct", v)}
            className="col-span-2 sm:col-span-1"
          />
        )}
        <label className="col-span-2 flex items-start gap-2 text-sm">
          <Checkbox checked={st.reduzirS3Vedacao} onCheckedChange={(v) => set("reduzirS3Vedacao", v === true)} className="mt-0.5" />
          Usar 0,92·S3 nas telhas e nas terças (nota da Tabela 4)
        </label>
        <p className="col-span-2 text-xs text-muted-foreground">
          q sempre no topo do arco, z = h + f: a estrutura com a classe escolhida, telhas e terças com a classe A.
        </p>
      </div>
    </Card>
  );
}

function CartaoGeometria({ st, set }: { st: EstadoArco; set: Setter }) {
  const g = geometriaLigadaArco(st);
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={3} titulo="Geometria" />
      <div className="space-y-3 p-4">
        <div id={idCampo.geral("condicao")} tabIndex={-1} className="space-y-1 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <p className="text-xs text-muted-foreground">Condição</p>
          <Segmentado<CondicaoArco> opcoes={OPCOES_CONDICAO} valor={st.condicao} onChange={(v) => set("condicao", v)} rotulo="Condição" className="w-full" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <CampoNumero id={idCampo.geral("a")} rotulo="a (m)" valor={st.a} onChange={(v) => set("a", v)} dica="Comprimento, ao longo da geratriz (eixo X)" />
          <CampoNumero id={idCampo.geral("b")} rotulo="b = ℓ2 (m)" valor={st.b} onChange={(v) => set("b", v)} dica="Vão do arco (eixo Y)" />
          <CampoNumero
            id={idCampo.geral("h")}
            rotulo="h (m)"
            valor={st.h}
            onChange={(v) => set("h", v)}
            dica={st.condicao === "fechado" ? "Altura das paredes até o arranque do arco" : "Altura dos pilares até o arranque do arco"}
          />
          <CampoNumero id={idCampo.geral("f")} rotulo="f (m)" valor={st.f} onChange={(v) => set("f", v)} dica="Flecha do arco, 0 < f ≤ b/2" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Leitura rotulo="R (m)" valor={fx(g.R, 3)} />
          <Leitura rotulo="Arco (m)" valor={fx(g.comprimento, 3)} />
          <Leitura rotulo="f/b" valor={fx(g.fb, 3)} />
          <Leitura rotulo="h/b" valor={fx(g.hb, 3)} />
        </div>
        <p className="text-xs text-muted-foreground">
          Arco circular em seis partes iguais em ângulo (6.2.3), contadas de y = 0. h = 0 é aceito.
          {st.condicao === "aberto" && " Sem fechamento lateral: cpi +0,8 e −0,3 como casos independentes (extensão de 7.2)."}
        </p>
      </div>
    </Card>
  );
}

function CartaoEstrutura({ st, set }: { st: EstadoArco; set: Setter }) {
  const fechado = st.condicao === "fechado";
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={4} titulo="Estrutura" />
      <div className={fechado ? "grid grid-cols-2 gap-3 p-4 sm:grid-cols-3" : "grid grid-cols-2 gap-3 p-4"}>
        <CampoNumero id={idCampo.geral("espacamentoPorticos")} rotulo="Pórticos a cada (m)" valor={st.espacamentoPorticos} onChange={(v) => set("espacamentoPorticos", v)} />
        <CampoNumero
          id={idCampo.geral("tercasCobertura")}
          rotulo="Terças da cobertura (m)"
          valor={st.tercasCobertura}
          onChange={(v) => set("tercasCobertura", v)}
          dica="Distância entre terças, ao longo do arco a partir do arranque"
        />
        {fechado && (
          <CampoNumero
            id={idCampo.geral("tercasFechamento")}
            rotulo="Terças do fechamento (m)"
            valor={st.tercasFechamento}
            onChange={(v) => set("tercasFechamento", v)}
          />
        )}
      </div>
    </Card>
  );
}

/** Só no aberto: o caso para baixo (critério do RT, §5.2 do spec) e as abas de 7.2.5. */
function CartaoAberto({ st, set }: { st: EstadoArco; set: Setter }) {
  return (
    <Card className="gap-0 py-0">
      <CabecalhoCartao n={5} titulo="Caso para baixo e abas" />
      <div className="grid grid-cols-2 gap-3 p-4">
        <CampoEscolha
          id={idCampo.geral("casoParaBaixo")}
          rotulo="Caso para baixo"
          valor={st.casoParaBaixo}
          opcoes={ROTULO_CASO_PARA_BAIXO}
          onChange={(v) => set("casoParaBaixo", v)}
          className="col-span-2"
        />
        {st.casoParaBaixo === "informado" && (
          <>
            <CampoNumero
              id={idCampo.geral("casoParaBaixo-partes1a3")}
              rotulo="Coeficiente, partes 1 a 3"
              valor={st.baixoPartes1a3}
              onChange={(v) => set("baixoPartes1a3", v)}
              dica="De 0 a 3,0; positivo comprime a cobertura"
            />
            <CampoNumero
              id={idCampo.geral("casoParaBaixo-partes4a6")}
              rotulo="Coeficiente, partes 4 a 6"
              valor={st.baixoPartes4a6}
              onChange={(v) => set("baixoPartes4a6", v)}
              dica="De 0 a 3,0; positivo comprime a cobertura"
            />
          </>
        )}
        <p className="col-span-2 text-xs text-muted-foreground">
          {st.casoParaBaixo === "tab25" && "Tabela 25, carregamento 1, numa cobertura de duas águas equivalente (tgθeq = 2f/b). "}
          {st.casoParaBaixo === "informado" && "Partes contadas a partir do barlavento; diga de onde vieram os valores na justificativa das leituras. "}
          {st.casoParaBaixo === "nenhum" && "Sem caso para baixo, por decisão do RT. "}
          Toda opção pede a aprovação do RT nas leituras de tabela.
        </p>
        <CampoNumero
          id={idCampo.geral("abas-longitudinal")}
          rotulo="Aba nas bordas ao longo de a (m)"
          valor={st.abaLongitudinal}
          onChange={(v) => set("abaLongitudinal", v)}
          dica="Altura da aba em y = 0 e y = b; 0 = sem aba"
        />
        <CampoNumero
          id={idCampo.geral("abas-transversal")}
          rotulo="Aba nos oitões (m)"
          valor={st.abaTransversal}
          onChange={(v) => set("abaTransversal", v)}
          dica="Altura da aba (tímpano parcial) em x = 0 e x = a; 0 = sem aba"
        />
        <p className="col-span-2 text-xs text-muted-foreground">Abas (7.2.5): 0 = sem aba.</p>
      </div>
    </Card>
  );
}
