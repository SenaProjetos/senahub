"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Save, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CollapsibleSection } from "@/components/ui/collapsible";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { limparSeparadores, type AcaoItemAcao } from "@/components/ui/acoes";
import { focarCampo } from "@/components/ferramentas/vento/lista-pendencias";
import { formatarDataHora } from "@/lib/utils";
import { idCampo } from "@/modules/ferramentas/vento-tela";
import { AVISO_EM_VALIDACAO, MOTIVO_ALTERADO_POR_OUTRA_PESSOA, MOTIVO_SEM_EDICAO, TIPO_ESTUDO_VENTO } from "@/modules/estudos/acesso";
import { ACAO_ESTUDO_DUPLICAR, ACAO_ESTUDO_EXCLUIR, hrefDoEstudo, itensDeEstudo } from "@/modules/estudos/acoes";
import { duplicarEstudoAction, excluirEstudoAction, salvarEstudoAction } from "@/modules/estudos/actions";
import { validarConteudoDoTipo } from "@/modules/estudos/tipos";
import { conteudoVazio, type ConteudoVento } from "@/modules/estudos/vento/conteudo";
import { alturaDeReferencia, calculoDoEstudo, confirmarItem, contornoDosEixos, etapaDoAlvo, valoresConfirmaveis } from "@/modules/estudos/vento/entrada-do-estudo";
import type { ModeloIfcOpcao } from "@/modules/estudos/vento/modelos-ifc";
import type { Modelos3dDoEstudo } from "@/modules/estudos/vento/vista-3d";

import { chamarAcao } from "./chamar-acao";
import { idDoAlvo } from "./comum";
import { EtapaEscolhas } from "./etapa-escolhas";
import { importarDoProjeto, type LocalizacaoDoProjeto } from "@/modules/estudos/vento/local";

import { EtapaLocal } from "./etapa-local";
import { EtapaModelos } from "./etapa-modelos";
import { EtapaResultado } from "./etapa-resultado";
import { EtapaTerreno } from "./etapa-terreno";

type Etapa = "local" | "modelos" | "terreno" | "escolhas" | "resultado";
type Alteracao = { id: string; quando: Date; quem: string; oQue: string };

type Props = {
  projetoId: string;
  estudo: { id: string; nome: string; versao: number; atualizadoPor: string; atualizadoEm: Date };
  conteudoInicial: ConteudoVento | null;
  podeEditar: boolean;
  emValidacao: boolean;
  totalEstudos: number;
  alteracoes: Alteracao[];
  /** Nome de quem está editando (vai nas confirmações). */
  quem: string;
  localizacaoProjeto: LocalizacaoDoProjeto;
  /** Endereço do cadastro do projeto: abre preenchida a busca por endereço da etapa Local. */
  enderecoProjeto: string | null;
  modelos: ModeloIfcOpcao[];
  vigentes: { estrutural: string | null; arquitetura: string | null };
  /** Acesso ao visualizador e a conversão `.frag` dos IFCs do projeto, para a vista 3D do Resultado. */
  modelos3d: Modelos3dDoEstudo;
};

const ETAPAS: { id: Etapa; rotulo: string; guia: string }[] = [
  { id: "local", rotulo: "Local", guia: "Traga a localização do projeto (ou busque o endereço), confira o norte e confirme o V0 das isopletas." },
  { id: "modelos", rotulo: "Modelos", guia: "Leia os IFCs da estrutura e da arquitetura e confira o pareamento, a planta com os eixos, a cota do terreno e as faixas." },
  { id: "terreno", rotulo: "Terreno", guia: "Leia o perfil do terreno nas quatro direções, ajuste o S1 sugerido e confirme cada direção." },
  { id: "escolhas", rotulo: "Escolhas", guia: "Escolha a categoria de rugosidade, o grupo do S3, a turbulência, a vizinhança, o fv, o Ct e o sistema estrutural." },
  { id: "resultado", rotulo: "Resultado", guia: "Resolva as pendências, confira o Ca e as forças por pavimento e exporte a memória." },
];

const FALHA_AO_SALVAR =
  "O estudo não foi salvo: o servidor não respondeu. O que você fez continua na tela; confira a conexão e salve de novo, sem fechar a página.";
const FALHA_GERAL = "O servidor não respondeu. Confira a conexão e tente de novo.";

type Estado = { nome: string; conteudo: ConteudoVento };
const assinatura = (e: Estado) => JSON.stringify([e.nome, e.conteudo]);

/** Editor do estudo de vento (NBR 6123:2023): o documento inteiro na tela, uma etapa por vez, salvo de uma vez. */
export function EstudoVentoEditor(props: Props) {
  const { projetoId, estudo, conteudoInicial, podeEditar, emValidacao, totalEstudos, alteracoes, quem } = props;
  const router = useRouter();
  const confirm = useConfirm();
  // Estudo sem coordenadas abre com a localização da Coordenação (só para quem edita): a importação fica como alteração
  // não salva, para chegar ao banco no primeiro salvamento. Quem só lê vê o estudo como está gravado.
  const [estado, setEstado] = useState<Estado>(() => {
    const base = conteudoInicial ?? conteudoVazio();
    const importado = podeEditar ? importarDoProjeto(base, props.localizacaoProjeto) : null;
    return { nome: estudo.nome, conteudo: importado ?? base };
  });
  const [versao, setVersao] = useState(estudo.versao);
  const [salvo, setSalvo] = useState(() => assinatura({ nome: estudo.nome, conteudo: conteudoInicial ?? conteudoVazio() }));
  const [conflito, setConflito] = useState(false);
  const [etapa, setEtapa] = useState<Etapa>("local");
  const [pendente, startTransition] = useTransition();

  const doc = estado.conteudo;
  const alterado = useMemo(() => assinatura(estado) !== salvo, [estado, salvo]);
  const validacao = useMemo(() => validarConteudoDoTipo(TIPO_ESTUDO_VENTO, doc), [doc]);
  const erro = estado.nome.trim() === "" ? "Dê um nome ao estudo." : validacao.ok ? undefined : validacao.mensagem;
  const calc = useMemo(() => calculoDoEstudo(doc), [doc]);
  const valores = useMemo(() => valoresConfirmaveis(doc, calc.geometria), [doc, calc.geometria]);
  const contorno = useMemo(() => contornoDosEixos(doc), [doc]);
  const porEtapa = useMemo(() => {
    const n: Record<Etapa, number> = { local: 0, modelos: 0, terreno: 0, escolhas: 0, resultado: 0 };
    for (const p of calc.pendencias) n[etapaDoAlvo(p.alvo)]++;
    return n;
  }, [calc.pendencias]);

  const atualizar = (f: (c: ConteudoVento) => ConteudoVento) => setEstado((s) => ({ ...s, conteudo: f(s.conteudo) }));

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

  /** "Ir para" de uma pendência: abre a etapa e leva o foco ao elemento do alvo (ou ao campo do Ca manual). */
  function irPara(alvo: string) {
    setEtapa(etapaDoAlvo(alvo));
    const chaveCa = /^(?:ca:)?(\d+:(?:0|90))$/.exec(alvo)?.[1];
    const ids = chaveCa ? [idDoAlvo(`ca-vencido-${chaveCa}`), idCampo.caManual(chaveCa, "valor"), idDoAlvo("ca")] : [idDoAlvo(alvo)];
    // Depois de a etapa aparecer na tela.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const id = ids.find((x) => document.getElementById(x));
        if (id) focarCampo(id);
      }),
    );
  }

  const itensEstudo = limparSeparadores(
    itensDeEstudo({ projetoId, estudoId: estudo.id, podeEditar, totalEstudos, alterado, tipo: TIPO_ESTUDO_VENTO }).filter((i) => i.id !== "abrir-estudo"),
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

  const comum = { doc, atualizar, podeEditar, valores, quem, confirmar: confirmarItem };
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
          <Button type="button" onClick={() => void salvar()} disabled={!alterado || pendente || !!erro || conflito} title="Salvar (Ctrl+S)" aria-describedby={erro ? "vento-erro" : undefined}>
            {pendente ? <Loader2 aria-hidden className="mr-1.5 size-4 animate-spin" /> : <Save aria-hidden className="mr-1.5 size-4" />}
            Salvar
          </Button>
        )}
        <BotaoAcoes itens={itensEstudo} onSelect={(item) => void executarEstudo(item)} rotulo={`Ações do estudo ${estado.nome}`} className="size-8" />
      </div>

      <p className="text-xs text-muted-foreground">
        Forças de vento por pavimento (NBR 6123:2023) · Alterado por {estudo.atualizadoPor} em {formatarDataHora(estudo.atualizadoEm)} · versão {versao}
        {!podeEditar && ` · ${MOTIVO_SEM_EDICAO}`}
      </p>
      {erro && podeEditar && (
        <p id="vento-erro" role="alert" className="text-xs text-destructive">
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

      {etapa === "local" && <EtapaLocal {...comum} contorno={contorno} localizacaoProjeto={props.localizacaoProjeto} enderecoProjeto={props.enderecoProjeto} />}
      {etapa === "modelos" && <EtapaModelos {...comum} estudoId={estudo.id} opcoes={props.modelos} vigentes={props.vigentes} geo={calc.geometria} />}
      {etapa === "terreno" && <EtapaTerreno {...comum} estudoId={estudo.id} altura={alturaDeReferencia(doc)} />}
      {etapa === "escolhas" && <EtapaEscolhas {...comum} />}
      {etapa === "resultado" && (
        <EtapaResultado {...comum} estudoId={estudo.id} calc={calc} alterado={alterado} onIrPara={irPara} modelos3d={props.modelos3d} />
      )}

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
