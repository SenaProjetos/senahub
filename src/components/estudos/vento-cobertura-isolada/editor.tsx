"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, FolderInput, Loader2, Save, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { baixarArquivo } from "@/components/ferramentas/baixar-arquivo";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { CollapsibleSection } from "@/components/ui/collapsible";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { limparSeparadores, type AcaoItemAcao } from "@/components/ui/acoes";
import { CabecalhoCartao, Leitura } from "@/components/ferramentas/cartao-calculadora";
import { Segmentado } from "@/components/ferramentas/segmentado";
import { CATEGORIA_CURTA, fx, GRUPO_S3_CURTO, OPCOES_INCLINACAO, ROTULO_CLASSE } from "@/components/ferramentas/vento/galpao-resultado";
import { CoberturaDetalhe, CoberturaResumo } from "@/components/ferramentas/vento/cobertura-resultado";
import { CartaoLeituras, FaixaLeiturasPreliminares } from "@/components/ferramentas/vento/cartao-leituras";
import { focarCampo } from "@/components/ferramentas/vento/lista-pendencias";
import { CampoNumero } from "@/components/estudos/cargas-demanda/campos";
import { chamarAcao } from "@/components/estudos/vento/chamar-acao";
import { BotaoConfirmar, CampoEscolha, idDoAlvo, type PropsEtapa } from "@/components/estudos/vento/comum";
import { EtapaLocal } from "@/components/estudos/vento/etapa-local";
import { EtapaTerreno } from "@/components/estudos/vento/etapa-terreno";
import { cn, formatarDataHora } from "@/lib/utils";
import type { ConteudoCobertura } from "@/modules/estudos/vento-cobertura-isolada/conteudo";
import { TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA } from "@/modules/estudos/vento-cobertura-isolada/constantes";
import { salvarMemoriaVentoCoberturaNosArquivosAction } from "@/modules/estudos/vento-cobertura-isolada/acoes";
import {
  alturaParaOTerreno,
  aprovarLeituras,
  calculoDoEstudo,
  confirmarItem,
  contornoDaCobertura,
  etapaDoAlvo,
  geometriaLigada,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
  valoresConfirmaveis,
  type CalculoDoEstudoCobertura,
  type EtapaCobertura,
} from "@/modules/estudos/vento-cobertura-isolada/entrada-do-estudo";
import { AVISO_EM_VALIDACAO, MOTIVO_ALTERADO_POR_OUTRA_PESSOA, MOTIVO_SEM_EDICAO } from "@/modules/estudos/acesso";
import { ACAO_ESTUDO_DUPLICAR, ACAO_ESTUDO_EXCLUIR, hrefDoEstudo, itensDeEstudo } from "@/modules/estudos/acoes";
import { duplicarEstudoAction, excluirEstudoAction, salvarEstudoAction } from "@/modules/estudos/actions";
import { importarDoProjeto, type LocalizacaoDoProjeto } from "@/modules/estudos/vento/local";
import type { CoberturaIsolada } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/entrada";
import type { ModoInclinacao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada";
import { ROTULO_CATEGORIA, ROTULO_GRUPO_S3 } from "@/modules/ferramentas/calc/vento/tabelas";
import { COBERTURAS_ISOLADAS, ROTULO_COBERTURA_TELA } from "@/modules/ferramentas/vento-cobertura-tela";

// Sem Zod aqui nem no que este arquivo importa em tempo de execução: o documento é conferido pelas regras puras
// (`entrada-do-estudo.ts`) e o esquema (`conteudo.ts`) fica no servidor, que o confere ao salvar.

type Alteracao = { id: string; quando: Date; quem: string; oQue: string };

type Props = {
  projetoId: string;
  estudo: { id: string; nome: string; versao: number; atualizadoPor: string; atualizadoEm: Date };
  conteudoInicial: ConteudoCobertura | null;
  /** Documento de um estudo novo (`conteudoVazio` do servidor): a tela não importa o esquema. */
  vazio: ConteudoCobertura;
  podeEditar: boolean;
  emValidacao: boolean;
  totalEstudos: number;
  alteracoes: Alteracao[];
  /** Nome de quem está editando (vai nas confirmações). */
  quem: string;
  localizacaoProjeto: LocalizacaoDoProjeto;
  enderecoProjeto: string | null;
};

const ETAPAS: { id: EtapaCobertura; rotulo: string; guia: string }[] = [
  { id: "local", rotulo: "Local", guia: "Traga a localização do projeto (ou busque o endereço), confira o norte e confirme o V0 das isopletas." },
  { id: "terreno", rotulo: "Terreno", guia: "Leia o perfil do terreno nas quatro direções da cobertura, ajuste o S1 sugerido e confirme cada direção." },
  {
    id: "geometria",
    rotulo: "Geometria",
    guia: "Informe a cobertura, as dimensões, a inclinação, os pórticos, as terças e as abas, e confirme se pode haver obstrução.",
  },
  { id: "escolhas", rotulo: "Escolhas", guia: "Escolha a categoria, a classe e o S3, e confirme." },
  { id: "resultado", rotulo: "Resultado", guia: "Resolva as pendências, confira o método e as pressões por caso de carga e exporte a memória." },
];

const OPCOES_COBERTURA = COBERTURAS_ISOLADAS.map((c) => ({ valor: c, rotulo: ROTULO_COBERTURA_TELA[c] }));
const AVISO_SEM_PLANTA = "Informe o comprimento a e a largura b na etapa Geometria para ver a cobertura no mapa.";
const MOTIVO_SALVAR_ANTES = "Salve o estudo antes: a memória sai com o que está salvo.";
const FALHA_AO_SALVAR =
  "O estudo não foi salvo: o servidor não respondeu. O que você fez continua na tela; confira a conexão e salve de novo, sem fechar a página.";
const FALHA_GERAL = "O servidor não respondeu. Confira a conexão e tente de novo.";
const FALHA_ARQUIVOS =
  "O servidor não respondeu. Veja em Geral → Memórias de cálculo se a memória já está lá antes de tentar de novo.";

type Estado = { nome: string; conteudo: ConteudoCobertura };
const assinatura = (e: Estado) => JSON.stringify([e.nome, e.conteudo]);

/**
 * Editor do estudo de vento em cobertura isolada (NBR 6123:2023, 7.2): o documento inteiro na tela, uma etapa por vez,
 * salvo de uma vez. Local e Terreno são as etapas do estudo do edifício (a parte comum do documento); Geometria e Escolhas
 * são os campos da calculadora; o Resultado mostra as mesmas peças da calculadora (`cobertura-resultado.tsx`).
 */
export function EstudoVentoCoberturaEditor(props: Props) {
  const { projetoId, estudo, conteudoInicial, vazio, podeEditar, emValidacao, totalEstudos, alteracoes, quem } = props;
  const router = useRouter();
  const confirm = useConfirm();
  // Como no edifício: estudo sem coordenadas abre com a localização da Coordenação, como alteração não salva.
  const [estado, setEstado] = useState<Estado>(() => {
    const base = conteudoInicial ?? vazio;
    const importado = podeEditar ? importarDoProjeto(base, props.localizacaoProjeto) : null;
    return { nome: estudo.nome, conteudo: importado ?? base };
  });
  const [versao, setVersao] = useState(estudo.versao);
  const [salvo, setSalvo] = useState(() => assinatura({ nome: estudo.nome, conteudo: conteudoInicial ?? vazio }));
  const [conflito, setConflito] = useState(false);
  const [etapa, setEtapa] = useState<EtapaCobertura>("local");
  const [pendente, startTransition] = useTransition();

  const doc = estado.conteudo;
  const alterado = useMemo(() => assinatura(estado) !== salvo, [estado, salvo]);
  const erro = estado.nome.trim() === "" ? "Dê um nome ao estudo." : undefined;
  const calc = useMemo(() => calculoDoEstudo(doc), [doc]);
  const valores = useMemo(() => valoresConfirmaveis(doc), [doc]);
  const contorno = useMemo(() => contornoDaCobertura(doc), [doc]);
  const porEtapa = useMemo(() => {
    const n: Record<EtapaCobertura, number> = { local: 0, terreno: 0, geometria: 0, escolhas: 0, resultado: 0 };
    for (const p of calc.pendencias) n[etapaDoAlvo(p.alvo)]++;
    return n;
  }, [calc.pendencias]);

  const atualizar = (f: (c: ConteudoCobertura) => ConteudoCobertura) => setEstado((s) => ({ ...s, conteudo: f(s.conteudo) }));

  const salvarRef = useRef<() => Promise<void>>(async () => {});
  async function salvar() {
    if (!podeEditar || pendente || !alterado || conflito) return;
    if (erro) return void toast.error(erro);
    if (conteudoInicial === null && versao === estudo.versao) {
      const ok = await confirm({
        title: "Substituir o conteúdo ilegível?",
        description: "O conteúdo gravado deste estudo não pôde ser lido. Salvar grava o que está na tela por cima dele (o conteúdo antigo continua na auditoria).",
        confirmLabel: "Substituir e salvar",
        variant: "destructive",
      });
      if (!ok) return;
    }
    const assin = assinatura(estado);
    startTransition(async () => {
      const r = await chamarAcao(() => salvarEstudoAction({ id: estudo.id, versao, nome: estado.nome.trim(), conteudo: doc }), FALHA_AO_SALVAR);
      if (!r.ok) {
        if (r.error === MOTIVO_ALTERADO_POR_OUTRA_PESSOA) setConflito(true);
        toast.error(r.error);
        return;
      }
      setVersao(r.data.versao);
      setSalvo(assin);
      setConflito(false);
      toast.success("Estudo salvo.");
      router.refresh();
    });
  }
  salvarRef.current = salvar;

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void salvarRef.current();
      }
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  useEffect(() => {
    if (!alterado) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [alterado]);

  async function voltar() {
    if (alterado) {
      const ok = await confirm({
        title: "Sair sem salvar?",
        description: "Há alterações que ainda não foram salvas neste estudo.",
        confirmLabel: "Sair sem salvar",
        variant: "destructive",
      });
      if (!ok) return;
    }
    router.push(`/projetos/${projetoId}/estudos`);
  }

  /** "Ir para" de uma pendência: abre a etapa e leva o foco ao elemento do alvo. */
  function irPara(alvo: string) {
    setEtapa(etapaDoAlvo(alvo));
    const ids = [idDoAlvo(alvo), idDoAlvo(alvo.split(":")[0])];
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const id = ids.find((x) => document.getElementById(x));
        if (id) focarCampo(id);
      }),
    );
  }

  const itensEstudo = limparSeparadores(
    itensDeEstudo({ projetoId, estudoId: estudo.id, podeEditar, totalEstudos, alterado, tipo: TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA }).filter(
      (i) => i.id !== "abrir-estudo",
    ),
  );
  async function executarEstudo(item: AcaoItemAcao) {
    if (item.confirmar) {
      const ok = await confirm({
        title: item.confirmar.titulo,
        description: item.confirmar.descricao,
        confirmLabel: item.confirmar.rotuloConfirmar,
        variant: item.variant === "destructive" ? "destructive" : "default",
      });
      if (!ok) return;
    }
    startTransition(async () => {
      if (item.id === ACAO_ESTUDO_DUPLICAR) {
        if (alterado) return void toast.error("Salve as alterações antes de duplicar: a cópia sai da última versão salva.");
        const r = await chamarAcao(() => duplicarEstudoAction({ id: estudo.id }), FALHA_GERAL);
        if (!r.ok) return void toast.error(r.error);
        toast.success("Estudo duplicado.");
        router.push(hrefDoEstudo(projetoId, r.data.id));
      } else if (item.id === ACAO_ESTUDO_EXCLUIR) {
        const r = await chamarAcao(() => excluirEstudoAction({ id: estudo.id }), FALHA_GERAL);
        if (!r.ok) return void toast.error(r.error);
        toast.success("Estudo excluído.");
        setSalvo(assinatura(estado));
        router.push(`/projetos/${projetoId}/estudos`);
      }
    });
  }

  const comum: PropsEtapa<ConteudoCobertura> = { doc, atualizar, podeEditar, valores, quem, confirmar: confirmarItem };
  const atualEtapa = ETAPAS.find((e) => e.id === etapa)!;
  const indice = ETAPAS.indexOf(atualEtapa) + 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => void voltar()}>
          <ArrowLeft aria-hidden className="mr-1.5 size-4" /> Estudos
        </Button>
        <div className="min-w-48 flex-1">
          <Input aria-label="Nome do estudo" value={estado.nome} maxLength={120} disabled={!podeEditar} onChange={(e) => setEstado((s) => ({ ...s, nome: e.target.value }))} className="text-base font-semibold" />
        </div>
        {!podeEditar && <Badge variant="outline">Somente leitura</Badge>}
        {podeEditar && alterado && (
          <Badge variant="outline" className="border-warning/40 text-warning-text">
            Alterações não salvas
          </Badge>
        )}
        {podeEditar && (
          <Button type="button" onClick={() => void salvar()} disabled={!alterado || pendente || !!erro || conflito} title="Salvar (Ctrl+S)" aria-describedby={erro ? "cobertura-erro" : undefined}>
            {pendente ? <Loader2 aria-hidden className="mr-1.5 size-4 animate-spin" /> : <Save aria-hidden className="mr-1.5 size-4" />}
            Salvar
          </Button>
        )}
        <BotaoAcoes itens={itensEstudo} onSelect={(item) => void executarEstudo(item)} rotulo={`Ações do estudo ${estado.nome}`} className="size-8" />
      </div>

      <p className="text-xs text-muted-foreground">
        Vento em cobertura isolada (NBR 6123:2023) · Alterado por {estudo.atualizadoPor} em {formatarDataHora(estudo.atualizadoEm)} · versão {versao}
        {!podeEditar && ` · ${MOTIVO_SEM_EDICAO}`}
      </p>
      {erro && podeEditar && (
        <p id="cobertura-erro" role="alert" className="text-xs text-destructive">
          {erro}
        </p>
      )}
      {emValidacao && (
        <p role="status" className="flex items-start gap-2 rounded-md border border-warning/40 p-3 text-sm text-warning-text">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong className="font-semibold">Motor em validação.</strong> {AVISO_EM_VALIDACAO} Só quem gere as ferramentas vê esta aba por enquanto.
          </span>
        </p>
      )}
      {conteudoInicial === null && (
        <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">
          O conteúdo gravado deste estudo não pôde ser lido e abriu vazio. Se você salvar, o conteúdo antigo será substituído (ele continua na auditoria).
        </p>
      )}
      {conflito && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-destructive/40 p-3 text-sm text-destructive">
          <span className="min-w-0 flex-1">{MOTIVO_ALTERADO_POR_OUTRA_PESSOA}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => window.location.reload()}>
            Recarregar
          </Button>
        </div>
      )}

      <nav aria-label="Etapas do estudo" className="flex flex-wrap items-center gap-2">
        {ETAPAS.map((e, i) => (
          <button
            key={e.id}
            type="button"
            aria-current={etapa === e.id ? "step" : undefined}
            onClick={() => setEtapa(e.id)}
            className="group flex items-center gap-2 rounded-full border bg-card py-1.5 pr-4 pl-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=step]:border-primary aria-[current=step]:bg-primary aria-[current=step]:text-primary-foreground"
          >
            <span aria-hidden className="grid size-6 place-items-center rounded-full bg-muted text-xs text-foreground">
              {i + 1}
            </span>
            {e.rotulo}
            {porEtapa[e.id] > 0 && (
              <span className="rounded-full bg-warning/20 px-1.5 text-xs text-warning-text group-aria-[current=step]:bg-card" title={`${porEtapa[e.id]} pendência(s) nesta etapa`}>
                <span className="sr-only">, pendências: </span>
                {porEtapa[e.id]}
              </span>
            )}
          </button>
        ))}
      </nav>

      <p className="text-sm text-muted-foreground">
        <strong className="font-semibold text-foreground">
          Etapa {indice} de {ETAPAS.length} · {atualEtapa.rotulo}.
        </strong>{" "}
        {atualEtapa.guia}
      </p>

      {etapa === "local" && (
        <EtapaLocal
          {...comum}
          contorno={contorno}
          avisoSemContorno={AVISO_SEM_PLANTA}
          localizacaoProjeto={props.localizacaoProjeto}
          enderecoProjeto={props.enderecoProjeto}
        />
      )}
      {etapa === "terreno" && <EtapaTerreno {...comum} estudoId={estudo.id} altura={alturaParaOTerreno(doc)} />}
      {etapa === "geometria" && <EtapaGeometria {...comum} />}
      {etapa === "escolhas" && <EtapaEscolhas {...comum} />}
      {etapa === "resultado" && <EtapaResultado {...comum} estudoId={estudo.id} calc={calc} alterado={alterado} onIrPara={irPara} />}

      {etapa !== "resultado" && (
        <div className="flex justify-end">
          <Button type="button" variant="outline" size="sm" onClick={() => setEtapa(ETAPAS[indice].id)}>
            Continuar: {ETAPAS[indice].rotulo}
          </Button>
        </div>
      )}

      <CollapsibleSection titulo="Alterações" descricao="Quem salvou este estudo e quando (últimas 20)." resumo={<span className="text-xs text-muted-foreground">{alteracoes.length}</span>}>
        {alteracoes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma alteração registrada ainda.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {alteracoes.map((a) => (
              <li key={a.id} className="flex flex-wrap gap-x-2">
                <span className="font-medium">{a.quem}</span>
                <span>{a.oQue}</span>
                <span className="text-muted-foreground">{formatarDataHora(a.quando)}</span>
              </li>
            ))}
          </ul>
        )}
      </CollapsibleSection>
    </div>
  );
}

type PropsCobertura = PropsEtapa<ConteudoCobertura>;

/** Número do documento com o rótulo em cima e o id do alvo da pendência. Em branco grava `null` (vira pendência). */
function Medida({
  alvo,
  rotulo,
  valor,
  onChange,
  podeEditar,
  casas = 2,
  className,
}: {
  alvo: string;
  rotulo: string;
  valor: number | null;
  onChange: (v: number | null) => void;
  podeEditar: boolean;
  casas?: number;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <Label htmlFor={idDoAlvo(alvo)} className="text-xs text-muted-foreground">
        {rotulo}
      </Label>
      <CampoNumero id={idDoAlvo(alvo)} rotulo={rotulo} valor={valor} onChange={onChange} casas={casas} desabilitado={!podeEditar} placeholder="digite" />
    </div>
  );
}

function EtapaGeometria(p: PropsCobertura) {
  const { doc, atualizar, podeEditar } = p;
  const g = doc.geometria;
  const setG = (parte: Partial<ConteudoCobertura["geometria"]>) => atualizar((d) => ({ ...d, geometria: { ...d.geometria, ...parte } }));
  const setAba = (lado: "longitudinal" | "transversal", v: number | null) =>
    atualizar((d) => ({ ...d, geometria: { ...d.geometria, abas: { ...d.geometria.abas, [lado]: v ?? 0 } } }));
  const ligada = useMemo(() => geometriaLigada(doc), [doc]);
  const rotuloValor = g.inclinacao.modo === "graus" ? "θ (°)" : g.inclinacao.modo === "porcento" ? "i (%)" : "c (m)";
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card className="min-w-0 gap-0 py-0">
        <CabecalhoCartao n={1} titulo="Cobertura e dimensões" />
        <fieldset disabled={!podeEditar} className="min-w-0 space-y-3 p-4">
          <div id={idDoAlvo("cobertura")} tabIndex={-1} className="space-y-1 outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <p className="text-xs text-muted-foreground">Cobertura</p>
            <Segmentado<CoberturaIsolada> opcoes={OPCOES_COBERTURA} valor={g.cobertura} onChange={(v) => setG({ cobertura: v })} rotulo="Cobertura" className="w-full" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Medida alvo="a" rotulo="a — comprimento (m)" valor={g.a} onChange={(v) => setG({ a: v })} podeEditar={podeEditar} />
            <Medida alvo="b" rotulo="b = ℓ2 — largura (m)" valor={g.b} onChange={(v) => setG({ b: v })} podeEditar={podeEditar} />
            <Medida
              alvo="h"
              rotulo={g.cobertura === "uma_agua" ? "h — altura livre no beiral baixo (m)" : "h — altura livre no beiral (m)"}
              valor={g.h}
              onChange={(v) => setG({ h: v })}
              podeEditar={podeEditar}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            a ao longo da geratriz (eixo X), b perpendicular a ela, com o beiral. 0° = vento no sentido +X, paralelo à geratriz.
            {g.cobertura === "uma_agua" && " Beiral alto em y = 0, h medido no beiral baixo (y = b)."}
          </p>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Inclinação</p>
            <div className="flex flex-wrap items-end gap-3">
              <Segmentado<ModoInclinacao>
                opcoes={OPCOES_INCLINACAO}
                valor={g.inclinacao.modo}
                onChange={(v) => setG({ inclinacao: { ...g.inclinacao, modo: v } })}
                rotulo="Informar a inclinação por"
              />
              <Medida
                alvo="inclinacao"
                rotulo={rotuloValor}
                valor={g.inclinacao.valor}
                onChange={(v) => setG({ inclinacao: { ...g.inclinacao, valor: v } })}
                podeEditar={podeEditar}
                className="w-28"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Leitura rotulo="θ (°)" valor={fx(ligada.theta, 2)} />
            <Leitura rotulo="i (%)" valor={fx(ligada.i, 2)} />
            <Leitura rotulo="c (m)" valor={fx(ligada.c, 3)} />
          </div>
          <p className="text-xs text-muted-foreground">
            Topo H = h + c = {fx(ligada.H, 2)} m: é a altura do q e a que a leitura do terreno usa para sugerir o S1. As Tabelas 24 e
            25 valem com h ≥ 0,5·ℓ2; abaixo disso, a cobertura é calculada como edificação fechada.
          </p>
        </fieldset>
      </Card>

      <div className="min-w-0 space-y-4">
        <Card className="min-w-0 gap-0 py-0">
          <CabecalhoCartao n={2} titulo="Estrutura" />
          <fieldset disabled={!podeEditar} className="grid min-w-0 grid-cols-1 gap-3 p-4 sm:grid-cols-2">
            <Medida alvo="espacamentoPorticos" rotulo="Pórticos a cada (m)" valor={g.espacamentoPorticos} onChange={(v) => setG({ espacamentoPorticos: v })} podeEditar={podeEditar} />
            <Medida alvo="tercas" rotulo="Terças a cada (m, ao longo da água)" valor={g.tercas} onChange={(v) => setG({ tercas: v })} podeEditar={podeEditar} />
          </fieldset>
        </Card>

        <Card id={idDoAlvo("obstrucao")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <CabecalhoCartao n={3} titulo="Obstrução (7.2.1)" />
          <div className="space-y-2 p-4">
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={doc.obstrucao} disabled={!podeEditar} onCheckedChange={(v) => atualizar((d) => ({ ...d, obstrucao: v === true }))} className="mt-0.5" />
              Pode haver obstrução sob ou junto à cobertura (caminhões, depósito, fechamento parcial): calcula como edificação fechada
            </label>
            <p className="text-xs text-muted-foreground">A escolha decide o método do cálculo: confirme mesmo sem marcar.</p>
          </div>
          <div className="border-t px-4 py-3">
            <BotaoConfirmar {...p} item="obstrucao" />
          </div>
        </Card>

        <Card className="min-w-0 gap-0 py-0">
          <CabecalhoCartao n={4} titulo="Abas (7.2.5)" />
          <fieldset disabled={!podeEditar} className="grid min-w-0 grid-cols-1 gap-3 p-4 sm:grid-cols-2">
            <Medida alvo="abas:longitudinal" rotulo="Aba nas bordas ao longo de a (m)" valor={g.abas.longitudinal} onChange={(v) => setAba("longitudinal", v)} podeEditar={podeEditar} />
            <Medida alvo="abas:transversal" rotulo="Aba nas bordas ao longo de b (m)" valor={g.abas.transversal} onChange={(v) => setAba("transversal", v)} podeEditar={podeEditar} />
            <p className="text-xs text-muted-foreground sm:col-span-2">Altura da aba; 0 (ou em branco) = sem aba.</p>
          </fieldset>
        </Card>
      </div>
    </div>
  );
}

function EtapaEscolhas(p: PropsCobertura) {
  const { doc, atualizar, podeEditar } = p;
  const set = <K extends keyof ConteudoCobertura>(k: K, v: ConteudoCobertura[K]) => atualizar((d) => ({ ...d, [k]: v }));
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card id={idDoAlvo("escolhas")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <CabecalhoCartao n={1} titulo="Escolhas" />
        <fieldset disabled={!podeEditar} className="grid min-w-0 grid-cols-2 gap-3 p-4">
          <CampoEscolha
            id={idDoAlvo("categoria")}
            rotulo="Categoria de rugosidade"
            valor={doc.categoria}
            opcoes={ROTULO_CATEGORIA}
            curtos={CATEGORIA_CURTA}
            placeholder="Escolha a categoria"
            onChange={(v) => set("categoria", v)}
            desabilitado={!podeEditar}
            className="col-span-2 sm:col-span-1"
          />
          <CampoEscolha
            id={idDoAlvo("classe")}
            rotulo="Classe (maior dimensão)"
            valor={doc.classe}
            opcoes={ROTULO_CLASSE}
            placeholder="Escolha a classe"
            onChange={(v) => set("classe", v)}
            desabilitado={!podeEditar}
            className="col-span-2 sm:col-span-1"
          />
          <CampoEscolha
            id={idDoAlvo("grupoS3")}
            rotulo="Grupo do S3 (Tabela 4)"
            valor={doc.grupoS3}
            opcoes={ROTULO_GRUPO_S3}
            curtos={GRUPO_S3_CURTO}
            onChange={(v) => set("grupoS3", v)}
            desabilitado={!podeEditar}
            className="col-span-2 sm:col-span-1"
          />
          <label className="col-span-2 flex items-start gap-2 text-sm">
            <Checkbox checked={doc.reduzirS3Vedacao} disabled={!podeEditar} onCheckedChange={(v) => set("reduzirS3Vedacao", v === true)} className="mt-0.5" />
            Usar 0,92·S3 na vedação e nas terças (nota da Tabela 4)
          </label>
          <p className="col-span-2 text-xs text-muted-foreground">q sempre no topo da cobertura, z = h + c.</p>
        </fieldset>
        <div className="border-t px-4 py-3">
          <BotaoConfirmar {...p} item="escolhas" />
        </div>
      </Card>

      <Card className="min-w-0 gap-0 py-0">
        <CabecalhoCartao n={2} titulo="Observações" />
        <div className="space-y-1 p-4">
          <Label htmlFor={idDoAlvo("observacoes")} className="text-xs text-muted-foreground">
            Saem no fim da memória de cálculo
          </Label>
          <textarea
            id={idDoAlvo("observacoes")}
            rows={3}
            maxLength={2000}
            disabled={!podeEditar}
            value={doc.observacoes ?? ""}
            onChange={(e) => set("observacoes", e.target.value === "" ? undefined : e.target.value)}
            className="w-full resize-y rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
          />
        </div>
      </Card>
    </div>
  );
}

function EtapaResultado({
  doc,
  atualizar,
  quem,
  podeEditar,
  estudoId,
  calc,
  alterado,
  onIrPara,
}: PropsCobertura & { estudoId: string; calc: CalculoDoEstudoCobertura; alterado: boolean; onIrPara: (alvo: string) => void }) {
  const { entrada, resultado } = calc;
  const pendencias = calc.pendencias.map((x) => ({ texto: x.mensagem, campo: x.alvo }));
  const [salvando, startSalvar] = useTransition();
  const motivoExportar = pendencias.length > 0 ? MOTIVO_PENDENCIAS_NA_MEMORIA : alterado ? MOTIVO_SALVAR_ANTES : undefined;
  const motivoArquivos = motivoExportar ?? (!podeEditar ? "Somente leitura." : undefined);

  function salvarNosArquivos() {
    startSalvar(async () => {
      const r = await chamarAcao(() => salvarMemoriaVentoCoberturaNosArquivosAction({ estudoId }), FALHA_ARQUIVOS);
      if (!r.ok) return void toast.error(r.error);
      toast.success("Memória salva nos arquivos do projeto (Geral → Memórias de cálculo).");
    });
  }

  /** O RT aprova a lista atual: a mesma regra do servidor; a recusa (justificativa que falta) vira aviso. */
  function aprovar(justificativa: string) {
    try {
      const novo = aprovarLeituras(doc, quem, new Date().toISOString(), justificativa);
      atualizar(() => novo);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível aprovar as leituras.");
    }
  }

  return (
    <div className="space-y-4">
      <FaixaLeiturasPreliminares leituras={calc.leituras} aprovacao={doc.confirmacoes.leituras_tabela} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <CoberturaResumo
            r={resultado}
            cobertura={entrada?.cobertura ?? "duas_aguas"}
            pendencias={pendencias}
            avisos={calc.avisos}
            onIrPara={onIrPara}
          />
          <CartaoLeituras
            id={idDoAlvo("leituras_tabela")}
            leituras={calc.leituras}
            aprovacao={doc.confirmacoes.leituras_tabela}
            podeEditar={podeEditar}
            onAprovar={aprovar}
          />
          {!resultado?.q && (
            <p className="rounded-md border p-4 text-sm text-muted-foreground">O resultado aparece quando as pendências que impedem a conta estiverem resolvidas.</p>
          )}
        </div>
        <div className="min-w-0 space-y-4">
          <Card className="gap-0 py-0">
            <CabecalhoCartao titulo="Memória de cálculo" />
            <div className="space-y-2 p-4">
              <div className="flex flex-wrap gap-2">
                {(["pdf", "docx", "xlsx"] as const).map((f) => (
                  <Button
                    key={f}
                    type="button"
                    size="sm"
                    variant={f === "pdf" ? "default" : "outline"}
                    disabled={!!motivoExportar}
                    title={motivoExportar}
                    onClick={() => void baixarArquivo(`/api/estudos/${estudoId}/memoria?formato=${f}`, `memoria.${f}`)}
                  >
                    {f === "pdf" ? "Baixar PDF" : f === "docx" ? "Baixar Word" : "Baixar Excel"}
                  </Button>
                ))}
                <Button type="button" size="sm" variant="outline" disabled={!!motivoArquivos || salvando} title={motivoArquivos} onClick={salvarNosArquivos}>
                  {salvando ? <Loader2 aria-hidden className="mr-1.5 size-4 animate-spin" /> : <FolderInput aria-hidden className="mr-1.5 size-4" />}
                  Salvar nos arquivos do projeto
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{motivoExportar ?? "A memória sai com o que está salvo."}</p>
            </div>
          </Card>
        </div>
      </div>
      {entrada && <CoberturaDetalhe r={resultado} cobertura={entrada.cobertura} espacamento={entrada.espacamentoPorticos} />}
    </div>
  );
}
