"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, FolderInput, Loader2, Save, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  ROTULO_FACES,
  ROTULO_TIPO_CPI,
} from "@/components/ferramentas/vento/galpao-resultado";
import { CartaoLeituras, FaixaLeiturasPreliminares } from "@/components/ferramentas/vento/cartao-leituras";
import { focarCampo, ListaPendencias } from "@/components/ferramentas/vento/lista-pendencias";
import { CampoNumero } from "@/components/estudos/cargas-demanda/campos";
import { chamarAcao } from "@/components/estudos/vento/chamar-acao";
import { BotaoConfirmar, CampoEscolha, idDoAlvo, type PropsEtapa } from "@/components/estudos/vento/comum";
import { EtapaLocal } from "@/components/estudos/vento/etapa-local";
import { EtapaTerreno } from "@/components/estudos/vento/etapa-terreno";
import { cn, formatarDataHora } from "@/lib/utils";
import type { ConteudoGalpao } from "@/modules/estudos/vento-galpao/conteudo";
import { TIPO_ESTUDO_VENTO_GALPAO } from "@/modules/estudos/vento-galpao/constantes";
import { salvarMemoriaVentoGalpaoNosArquivosAction } from "@/modules/estudos/vento-galpao/acoes";
import {
  alturaParaOTerreno,
  aprovarLeituras,
  calculoDoEstudo,
  confirmarItem,
  contornoDoGalpao,
  etapaDoAlvo,
  montarEntrada,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
  valoresConfirmaveis,
  type CalculoDoEstudoGalpao,
  type EtapaGalpao,
} from "@/modules/estudos/vento-galpao/entrada-do-estudo";
import { lerLista, textoDaLista } from "@/modules/estudos/vento-galpao/lista";
import { AVISO_EM_VALIDACAO, MOTIVO_ALTERADO_POR_OUTRA_PESSOA, MOTIVO_SEM_EDICAO } from "@/modules/estudos/acesso";
import { ACAO_ESTUDO_DUPLICAR, ACAO_ESTUDO_EXCLUIR, hrefDoEstudo, itensDeEstudo } from "@/modules/estudos/acoes";
import { duplicarEstudoAction, excluirEstudoAction, salvarEstudoAction } from "@/modules/estudos/actions";
import { importarDoProjeto, type LocalizacaoDoProjeto } from "@/modules/estudos/vento/local";
import type { Cobertura, ModoInclinacao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada";
import { geometriaGalpao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/geometria";
import { ROTULO_CATEGORIA, ROTULO_CT, ROTULO_GRUPO_S3 } from "@/modules/ferramentas/calc/vento/tabelas";
import type { TipoCpi } from "@/modules/ferramentas/vento-galpao-tela";

// Sem Zod aqui nem no que este arquivo importa em tempo de execução: o documento é conferido pelas regras puras
// (`entrada-do-estudo.ts`) e o esquema (`conteudo.ts`) fica no servidor, que o confere ao salvar.

type Alteracao = { id: string; quando: Date; quem: string; oQue: string };

type Props = {
  projetoId: string;
  estudo: { id: string; nome: string; versao: number; atualizadoPor: string; atualizadoEm: Date };
  conteudoInicial: ConteudoGalpao | null;
  /** Documento de um estudo novo (`conteudoVazio` do servidor): a tela não importa o esquema. */
  vazio: ConteudoGalpao;
  podeEditar: boolean;
  emValidacao: boolean;
  totalEstudos: number;
  alteracoes: Alteracao[];
  /** Nome de quem está editando (vai nas confirmações). */
  quem: string;
  localizacaoProjeto: LocalizacaoDoProjeto;
  enderecoProjeto: string | null;
};

const ETAPAS: { id: EtapaGalpao; rotulo: string; guia: string }[] = [
  { id: "local", rotulo: "Local", guia: "Traga a localização do projeto (ou busque o endereço), confira o norte e confirme o V0 das isopletas." },
  { id: "terreno", rotulo: "Terreno", guia: "Leia o perfil do terreno nas quatro direções do galpão, ajuste o S1 sugerido e confirme cada direção." },
  { id: "geometria", rotulo: "Geometria", guia: "Informe a cobertura, as dimensões, a inclinação e o espaçamento dos pórticos e das terças." },
  { id: "escolhas", rotulo: "Escolhas", guia: "Escolha a categoria, a classe, o S3, o q das paredes, o Ct e a pressão interna, e confirme." },
  { id: "resultado", rotulo: "Resultado", guia: "Resolva as pendências, confira as pressões por caso de carga e exporte a memória." },
];

const AVISO_SEM_PLANTA = "Informe o comprimento a e a largura b na etapa Geometria para ver o galpão no mapa.";
const MOTIVO_SALVAR_ANTES = "Salve o estudo antes: a memória sai com o que está salvo.";
const FALHA_AO_SALVAR =
  "O estudo não foi salvo: o servidor não respondeu. O que você fez continua na tela; confira a conexão e salve de novo, sem fechar a página.";
const FALHA_GERAL = "O servidor não respondeu. Confira a conexão e tente de novo.";
const FALHA_ARQUIVOS =
  "O servidor não respondeu. Veja em Geral → Memórias de cálculo se a memória já está lá antes de tentar de novo.";
const CT_DO_TEXTO = { "0.01": 0.01, "0.02": 0.02, "0.04": 0.04 } as const;
type CtTexto = keyof typeof CT_DO_TEXTO;

type Estado = { nome: string; conteudo: ConteudoGalpao };
const assinatura = (e: Estado) => JSON.stringify([e.nome, e.conteudo]);

/**
 * Editor do estudo de vento em galpão (NBR 6123:2023): o documento inteiro na tela, uma etapa por vez, salvo de uma
 * vez. Local e Terreno são as etapas do estudo do edifício (a parte comum do documento); Geometria e Escolhas são os
 * campos da calculadora; o Resultado mostra as mesmas peças da calculadora.
 */
export function EstudoVentoGalpaoEditor(props: Props) {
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
  const [etapa, setEtapa] = useState<EtapaGalpao>("local");
  const [pendente, startTransition] = useTransition();

  const doc = estado.conteudo;
  const alterado = useMemo(() => assinatura(estado) !== salvo, [estado, salvo]);
  const erro = estado.nome.trim() === "" ? "Dê um nome ao estudo." : undefined;
  const calc = useMemo(() => calculoDoEstudo(doc), [doc]);
  const valores = useMemo(() => valoresConfirmaveis(doc), [doc]);
  const contorno = useMemo(() => contornoDoGalpao(doc), [doc]);
  const porEtapa = useMemo(() => {
    const n: Record<EtapaGalpao, number> = { local: 0, terreno: 0, geometria: 0, escolhas: 0, resultado: 0 };
    for (const p of calc.pendencias) n[etapaDoAlvo(p.alvo)]++;
    return n;
  }, [calc.pendencias]);

  const atualizar = (f: (c: ConteudoGalpao) => ConteudoGalpao) => setEstado((s) => ({ ...s, conteudo: f(s.conteudo) }));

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
    itensDeEstudo({ projetoId, estudoId: estudo.id, podeEditar, totalEstudos, alterado, tipo: TIPO_ESTUDO_VENTO_GALPAO }).filter((i) => i.id !== "abrir-estudo"),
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

  const comum: PropsEtapa<ConteudoGalpao> = { doc, atualizar, podeEditar, valores, quem, confirmar: confirmarItem };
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
          <Button type="button" onClick={() => void salvar()} disabled={!alterado || pendente || !!erro || conflito} title="Salvar (Ctrl+S)" aria-describedby={erro ? "galpao-erro" : undefined}>
            {pendente ? <Loader2 aria-hidden className="mr-1.5 size-4 animate-spin" /> : <Save aria-hidden className="mr-1.5 size-4" />}
            Salvar
          </Button>
        )}
        <BotaoAcoes itens={itensEstudo} onSelect={(item) => void executarEstudo(item)} rotulo={`Ações do estudo ${estado.nome}`} className="size-8" />
      </div>

      <p className="text-xs text-muted-foreground">
        Vento em galpão (NBR 6123:2023) · Alterado por {estudo.atualizadoPor} em {formatarDataHora(estudo.atualizadoEm)} · versão {versao}
        {!podeEditar && ` · ${MOTIVO_SEM_EDICAO}`}
      </p>
      {erro && podeEditar && (
        <p id="galpao-erro" role="alert" className="text-xs text-destructive">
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
            className="flex items-center gap-2 rounded-full border bg-card py-1.5 pr-4 pl-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=step]:border-primary aria-[current=step]:bg-primary aria-[current=step]:text-primary-foreground"
          >
            <span aria-hidden className="grid size-6 place-items-center rounded-full bg-muted text-xs text-foreground">
              {i + 1}
            </span>
            {e.rotulo}
            {porEtapa[e.id] > 0 && (
              <span className="rounded-full bg-warning/20 px-1.5 text-xs text-warning-text" title={`${porEtapa[e.id]} pendência(s) nesta etapa`}>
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

type PropsGalpao = PropsEtapa<ConteudoGalpao>;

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

/**
 * Lista de números numa linha (alturas de corte, cpi informados): guarda o texto enquanto a pessoa digita e só grava
 * quando todos os pedaços são números; refaz-se do documento quando ele muda por fora.
 */
function CampoLista({
  alvo,
  rotulo,
  valor,
  onChange,
  podeEditar,
  dica,
}: {
  alvo: string;
  rotulo: string;
  valor: readonly number[];
  onChange: (v: number[]) => void;
  podeEditar: boolean;
  dica: string;
}) {
  const atual = JSON.stringify(valor);
  const [sinc, setSinc] = useState(atual);
  const [texto, setTexto] = useState(() => textoDaLista(valor));
  if (atual !== sinc) {
    setSinc(atual);
    if (atual !== JSON.stringify(lerLista(texto))) setTexto(textoDaLista(valor));
  }
  const invalido = lerLista(texto) === null;
  return (
    <div className="min-w-0 space-y-1">
      <Label htmlFor={idDoAlvo(alvo)} className="text-xs text-muted-foreground">
        {rotulo}
      </Label>
      <Input
        id={idDoAlvo(alvo)}
        value={texto}
        disabled={!podeEditar}
        aria-invalid={invalido || undefined}
        aria-describedby={`${idDoAlvo(alvo)}-dica`}
        onChange={(e) => {
          setTexto(e.target.value);
          const lidos = lerLista(e.target.value);
          if (lidos !== null) {
            setSinc(JSON.stringify(lidos));
            onChange(lidos);
          }
        }}
        className="h-8 rounded-sm font-mono tabular-nums"
      />
      <p id={`${idDoAlvo(alvo)}-dica`} className={cn("text-xs", invalido ? "text-destructive" : "text-muted-foreground")}>
        {invalido ? "Há um valor que não é número: corrija para gravar a lista." : dica}
      </p>
    </div>
  );
}

function EtapaGeometria({ doc, atualizar, podeEditar }: PropsGalpao) {
  const g = doc.geometria;
  const setG = (parte: Partial<ConteudoGalpao["geometria"]>) => atualizar((d) => ({ ...d, geometria: { ...d.geometria, ...parte } }));
  const ligada = useMemo(() => geometriaGalpao(montarEntrada(doc)), [doc]);
  const rotuloValor = g.inclinacao.modo === "graus" ? "θ (°)" : g.inclinacao.modo === "porcento" ? "i (%)" : "c (m)";
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card className="min-w-0 gap-0 py-0">
        <CabecalhoCartao n={1} titulo="Cobertura e dimensões" />
        <fieldset disabled={!podeEditar} className="min-w-0 space-y-3 p-4">
          <div id={idDoAlvo("cobertura")} tabIndex={-1} className="space-y-1 outline-none">
            <p className="text-xs text-muted-foreground">Cobertura</p>
            <Segmentado<Cobertura> opcoes={OPCOES_COBERTURA} valor={g.cobertura} onChange={(v) => setG({ cobertura: v })} rotulo="Cobertura" className="w-full" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Medida alvo="a" rotulo="a — comprimento (m)" valor={g.a} onChange={(v) => setG({ a: v })} podeEditar={podeEditar} />
            <Medida alvo="b" rotulo="b — largura (m)" valor={g.b} onChange={(v) => setG({ b: v })} podeEditar={podeEditar} />
            <Medida
              alvo="h"
              rotulo={g.cobertura === "uma_agua" ? "h — pé-direito no beiral baixo (m)" : "h — pé-direito no beiral (m)"}
              valor={g.h}
              onChange={(v) => setG({ h: v })}
              podeEditar={podeEditar}
            />
          </div>
          <p className="text-xs text-muted-foreground">a ao longo da cumeeira (a ≥ b). 0° = vento no sentido +X, ao longo de a.</p>
          {g.cobertura === "calha_central" && (
            <div id={idDoAlvo("platibanda")} tabIndex={-1} className="max-w-xs space-y-1 outline-none">
              <Label htmlFor={`${idDoAlvo("platibanda")}-campo`} className="text-xs text-muted-foreground">
                h&apos;p — platibanda acima do beiral (m)
              </Label>
              <CampoNumero
                id={`${idDoAlvo("platibanda")}-campo`}
                rotulo="h'p — platibanda acima do beiral (m)"
                valor={g.platibanda}
                onChange={(v) => setG({ platibanda: v ?? 0 })}
                desabilitado={!podeEditar}
              />
            </div>
          )}
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Inclinação {g.cobertura === "calha_central" && "(a calha desce até o meio: θ de −10° a −15°)"}</p>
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
            Altura total H = {fx(ligada.H, 2)} m: é a altura que a leitura do terreno usa para sugerir o S1.
          </p>
        </fieldset>
      </Card>

      <Card className="min-w-0 gap-0 py-0">
        <CabecalhoCartao n={2} titulo="Estrutura" />
        <fieldset disabled={!podeEditar} className="grid min-w-0 grid-cols-1 gap-3 p-4 sm:grid-cols-3">
          <Medida alvo="espacamentoPorticos" rotulo="Pórticos a cada (m)" valor={g.espacamentoPorticos} onChange={(v) => setG({ espacamentoPorticos: v })} podeEditar={podeEditar} />
          <Medida alvo="tercasCobertura" rotulo="Terças da cobertura (m)" valor={g.tercasCobertura} onChange={(v) => setG({ tercasCobertura: v })} podeEditar={podeEditar} />
          <Medida alvo="tercasFechamento" rotulo="Terças do fechamento (m)" valor={g.tercasFechamento} onChange={(v) => setG({ tercasFechamento: v })} podeEditar={podeEditar} />
        </fieldset>
      </Card>
    </div>
  );
}

/** A condição de cpi nova ao trocar o tipo: os campos do tipo começam como na calculadora. */
function cpiDoTipo(tipo: TipoCpi): ConteudoGalpao["cpi"] {
  switch (tipo) {
    case "duas_faces":
      return { tipo, facesPermeaveis: "empenas" };
    case "barlavento":
      return { tipo, proporcao: null };
    case "informado":
      return { tipo, valores: [], justificativa: "" };
    default:
      return { tipo };
  }
}

function EtapaEscolhas(p: PropsGalpao) {
  const { doc, atualizar, podeEditar } = p;
  const set = <K extends keyof ConteudoGalpao>(k: K, v: ConteudoGalpao[K]) => atualizar((d) => ({ ...d, [k]: v }));
  const c = doc.cpi;
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card id={idDoAlvo("escolhas")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none">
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
          <CampoEscolha<CtTexto>
            id={idDoAlvo("ct")}
            rotulo="Ct — atrito (6.1.5)"
            valor={String(doc.ct) as CtTexto}
            opcoes={ROTULO_CT}
            curtos={CT_CURTO}
            onChange={(v) => set("ct", CT_DO_TEXTO[v])}
            desabilitado={!podeEditar}
            className="col-span-2 sm:col-span-1"
          />
          <label className="col-span-2 flex items-start gap-2 text-sm">
            <Checkbox checked={doc.reduzirS3Vedacao} disabled={!podeEditar} onCheckedChange={(v) => set("reduzirS3Vedacao", v === true)} className="mt-0.5" />
            Usar 0,92·S3 na vedação (nota da Tabela 4)
          </label>
          <label className="col-span-2 flex items-start gap-2 text-sm">
            <Checkbox checked={doc.altaTurbulencia} disabled={!podeEditar} onCheckedChange={(v) => set("altaTurbulencia", v === true)} className="mt-0.5" />
            Alta turbulência (6.1.3.1)
          </label>
          <div id={idDoAlvo("modoQ")} tabIndex={-1} className="col-span-2 space-y-1 outline-none">
            <p className="text-xs text-muted-foreground">q das paredes</p>
            <Segmentado opcoes={OPCOES_MODO_Q} valor={doc.modoQ} onChange={(v) => set("modoQ", v)} rotulo="q das paredes" className="w-full max-w-sm" />
          </div>
          {doc.modoQ === "faixas" && (
            <div className="col-span-2">
              <CampoLista
                alvo="cortes"
                rotulo="Alturas de corte das faixas (m)"
                valor={doc.cortes}
                onChange={(v) => set("cortes", v)}
                podeEditar={podeEditar}
                dica="Separe com ponto e vírgula, por exemplo 3; 6. Corte acima do pé-direito é ignorado."
              />
            </div>
          )}
        </fieldset>
        <div className="border-t px-4 py-3">
          <BotaoConfirmar {...p} item="escolhas" />
        </div>
      </Card>

      <div className="min-w-0 space-y-4">
        <Card id={idDoAlvo("cpi")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none">
          <CabecalhoCartao n={2} titulo="Pressão interna (cpi)" />
          <fieldset disabled={!podeEditar} className="min-w-0 space-y-3 p-4">
            <CampoEscolha<TipoCpi>
              id={idDoAlvo("cpi:tipo")}
              rotulo="Permeabilidade (6.3.2)"
              valor={c.tipo}
              opcoes={ROTULO_TIPO_CPI}
              onChange={(v) => v !== c.tipo && set("cpi", cpiDoTipo(v))}
              desabilitado={!podeEditar}
            />
            {c.tipo === "duas_faces" && (
              <CampoEscolha
                id={idDoAlvo("cpi:facesPermeaveis")}
                rotulo="Faces permeáveis"
                valor={c.facesPermeaveis}
                opcoes={ROTULO_FACES}
                onChange={(v) => set("cpi", { ...c, facesPermeaveis: v })}
                desabilitado={!podeEditar}
              />
            )}
            {c.tipo === "barlavento" && (
              <Medida
                alvo="cpi:proporcao"
                rotulo="Proporção das áreas (abertura a barlavento ÷ demais)"
                valor={c.proporcao}
                onChange={(v) => set("cpi", { ...c, proporcao: v })}
                podeEditar={podeEditar}
                className="max-w-xs"
              />
            )}
            {c.tipo === "informado" && (
              <>
                <CampoLista
                  alvo="cpi:valores"
                  rotulo="Valores do cpi"
                  valor={c.valores}
                  onChange={(v) => set("cpi", { ...c, valores: v })}
                  podeEditar={podeEditar}
                  dica="Separe com ponto e vírgula, por exemplo −0,5; +0,2."
                />
                <div className="min-w-0 space-y-1">
                  <Label htmlFor={idDoAlvo("cpi:justificativa")} className="text-xs text-muted-foreground">
                    Justificativa (sai na memória)
                  </Label>
                  <Input
                    id={idDoAlvo("cpi:justificativa")}
                    value={c.justificativa}
                    maxLength={500}
                    onChange={(e) => set("cpi", { ...c, justificativa: e.target.value })}
                    className="h-8 rounded-sm"
                  />
                </div>
              </>
            )}
            <p className="text-xs text-muted-foreground">Cada valor de cpi é um caso de carga independente, em cada direção.</p>
          </fieldset>
          <div className="border-t px-4 py-3">
            <BotaoConfirmar {...p} item="cpi" />
          </div>
        </Card>

        <Card className="min-w-0 gap-0 py-0">
          <CabecalhoCartao n={3} titulo="Observações" />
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
}: PropsGalpao & { estudoId: string; calc: CalculoDoEstudoGalpao; alterado: boolean; onIrPara: (alvo: string) => void }) {
  const { entrada, resultado } = calc;
  const pendencias = calc.pendencias.map((x) => ({ texto: x.mensagem, campo: x.alvo }));
  const [casoId, setCasoId] = useState<string | null>(null);
  const [salvando, startSalvar] = useTransition();
  const caso = resultado?.casos.find((c) => c.id === casoId) ?? resultado?.casos[0] ?? null;
  const motivoExportar = pendencias.length > 0 ? MOTIVO_PENDENCIAS_NA_MEMORIA : alterado ? MOTIVO_SALVAR_ANTES : undefined;
  const motivoArquivos = motivoExportar ?? (!podeEditar ? "Somente leitura." : undefined);

  function salvarNosArquivos() {
    startSalvar(async () => {
      const r = await chamarAcao(() => salvarMemoriaVentoGalpaoNosArquivosAction({ estudoId }), FALHA_ARQUIVOS);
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
          <ListaPendencias pendencias={pendencias} avisos={calc.avisos} onIrPara={onIrPara} />
          <CartaoLeituras
            id={idDoAlvo("leituras_tabela")}
            leituras={calc.leituras}
            aprovacao={doc.confirmacoes.leituras_tabela}
            podeEditar={podeEditar}
            onAprovar={aprovar}
          />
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
                    render={motivoExportar ? undefined : <a href={`/api/estudos/${estudoId}/memoria?formato=${f}`} download />}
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
        <div className="min-w-0 space-y-4">
          {resultado && entrada && resultado.casos.length > 0 ? (
            <CartaoGeral r={resultado} cobertura={entrada.cobertura} />
          ) : (
            <p className="rounded-md border p-4 text-sm text-muted-foreground">O resultado aparece quando as pendências que impedem a conta estiverem resolvidas.</p>
          )}
        </div>
      </div>
      {resultado && entrada && caso && (
        <CartaoCaso r={resultado} caso={caso} cobertura={entrada.cobertura} espacamento={entrada.espacamentoPorticos} onCaso={setCasoId} />
      )}
    </div>
  );
}
