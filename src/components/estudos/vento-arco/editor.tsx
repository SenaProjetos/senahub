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
import { CATEGORIA_CURTA, CT_CURTO, fx, GRUPO_S3_CURTO, ROTULO_CLASSE } from "@/components/ferramentas/vento/galpao-resultado";
import { ArcoDetalhe, ArcoResumo } from "@/components/ferramentas/vento/arco-resultado";
import { CartaoLeituras, FaixaLeiturasPreliminares } from "@/components/ferramentas/vento/cartao-leituras";
import { focarCampo } from "@/components/ferramentas/vento/lista-pendencias";
import { chamarAcao } from "@/components/estudos/vento/chamar-acao";
import { CartaoCpiDoEstudo, Medida } from "@/components/estudos/vento/campos-estudo";
import { BotaoConfirmar, CampoEscolha, idDoAlvo, type PropsEtapa } from "@/components/estudos/vento/comum";
import { EtapaLocal } from "@/components/estudos/vento/etapa-local";
import { EtapaTerreno } from "@/components/estudos/vento/etapa-terreno";
import { formatarDataHora } from "@/lib/utils";
import type { ConteudoArco } from "@/modules/estudos/vento-arco/conteudo";
import { TIPO_ESTUDO_VENTO_ARCO } from "@/modules/estudos/vento-arco/constantes";
import { salvarMemoriaVentoArcoNosArquivosAction } from "@/modules/estudos/vento-arco/acoes";
import {
  alturaParaOTerreno,
  aprovarLeituras,
  calculoDoEstudo,
  confirmarItem,
  contornoDoArco,
  etapaDoAlvo,
  geometriaLigada,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
  valoresConfirmaveis,
  type CalculoDoEstudoArco,
  type EtapaArco,
} from "@/modules/estudos/vento-arco/entrada-do-estudo";
import { AVISO_EM_VALIDACAO, MOTIVO_ALTERADO_POR_OUTRA_PESSOA, MOTIVO_SEM_EDICAO } from "@/modules/estudos/acesso";
import { ACAO_ESTUDO_DUPLICAR, ACAO_ESTUDO_EXCLUIR, hrefDoEstudo, itensDeEstudo } from "@/modules/estudos/acoes";
import { duplicarEstudoAction, excluirEstudoAction, salvarEstudoAction } from "@/modules/estudos/actions";
import { importarDoProjeto, type LocalizacaoDoProjeto } from "@/modules/estudos/vento/local";
import { ROTULO_CATEGORIA, ROTULO_CT, ROTULO_GRUPO_S3 } from "@/modules/ferramentas/calc/vento/tabelas";
import {
  CONDICOES_ARCO,
  ROTULO_CASO_PARA_BAIXO,
  ROTULO_CONDICAO_TELA,
  type CondicaoArco,
  type TipoCasoParaBaixo,
} from "@/modules/ferramentas/vento-arco-tela";

// Sem Zod aqui nem no que este arquivo importa em tempo de execução: o documento é conferido pelas regras puras
// (`entrada-do-estudo.ts`) e o esquema (`conteudo.ts`) fica no servidor, que o confere ao salvar.

type Alteracao = { id: string; quando: Date; quem: string; oQue: string };

type Props = {
  projetoId: string;
  estudo: { id: string; nome: string; versao: number; atualizadoPor: string; atualizadoEm: Date };
  conteudoInicial: ConteudoArco | null;
  /** Documento de um estudo novo (`conteudoVazio` do servidor): a tela não importa o esquema. */
  vazio: ConteudoArco;
  podeEditar: boolean;
  emValidacao: boolean;
  totalEstudos: number;
  alteracoes: Alteracao[];
  /** Nome de quem está editando (vai nas confirmações e na aprovação das leituras). */
  quem: string;
  localizacaoProjeto: LocalizacaoDoProjeto;
  enderecoProjeto: string | null;
};

const ETAPAS: { id: EtapaArco; rotulo: string; guia: string }[] = [
  { id: "local", rotulo: "Local", guia: "Traga a localização do projeto (ou busque o endereço), confira o norte e confirme o V0 das isopletas." },
  { id: "terreno", rotulo: "Terreno", guia: "Leia o perfil do terreno nas quatro direções do arco, ajuste o S1 sugerido e confirme cada direção." },
  {
    id: "geometria",
    rotulo: "Geometria",
    guia: "Escolha se o arco é fechado ou aberto e informe as dimensões, a flecha, os pórticos, as terças e, no aberto, as abas.",
  },
  {
    id: "escolhas",
    rotulo: "Escolhas",
    guia: "Escolha a categoria, a classe e o S3 e, no fechado, o Ct e a pressão interna; no aberto, o caso para baixo. Confirme.",
  },
  {
    id: "resultado",
    rotulo: "Resultado",
    guia: "Resolva as pendências, aprove as leituras de tabela, confira o método e as pressões por caso de carga e exporte a memória.",
  },
];

const OPCOES_CONDICAO = CONDICOES_ARCO.map((c) => ({ valor: c, rotulo: ROTULO_CONDICAO_TELA[c] }));
const CT_DO_TEXTO = { "0.01": 0.01, "0.02": 0.02, "0.04": 0.04 } as const;
type CtTexto = keyof typeof CT_DO_TEXTO;
const AVISO_SEM_PLANTA = "Informe o comprimento a e o vão b na etapa Geometria para ver o arco no mapa.";
const MOTIVO_SALVAR_ANTES = "Salve o estudo antes: a memória sai com o que está salvo.";
const FALHA_AO_SALVAR =
  "O estudo não foi salvo: o servidor não respondeu. O que você fez continua na tela; confira a conexão e salve de novo, sem fechar a página.";
const FALHA_GERAL = "O servidor não respondeu. Confira a conexão e tente de novo.";
const FALHA_ARQUIVOS =
  "O servidor não respondeu. Veja em Geral → Memórias de cálculo se a memória já está lá antes de tentar de novo.";

type Estado = { nome: string; conteudo: ConteudoArco };
const assinatura = (e: Estado) => JSON.stringify([e.nome, e.conteudo]);

/**
 * Editor do estudo de vento em cobertura em arco (NBR 6123:2023, 6.2.3; aberto pela extensão de 7.2): o documento inteiro
 * na tela, uma etapa por vez, salvo de uma vez. Local e Terreno são as etapas do estudo do edifício (a parte comum do
 * documento); Geometria e Escolhas são os campos da calculadora; o Resultado mostra as mesmas peças da calculadora
 * (`arco-resultado.tsx`) e o cartão de aprovação das leituras de tabela.
 */
export function EstudoVentoArcoEditor(props: Props) {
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
  const [etapa, setEtapa] = useState<EtapaArco>("local");
  const [pendente, startTransition] = useTransition();

  const doc = estado.conteudo;
  const alterado = useMemo(() => assinatura(estado) !== salvo, [estado, salvo]);
  const erro = estado.nome.trim() === "" ? "Dê um nome ao estudo." : undefined;
  const calc = useMemo(() => calculoDoEstudo(doc), [doc]);
  const valores = useMemo(() => valoresConfirmaveis(doc), [doc]);
  const contorno = useMemo(() => contornoDoArco(doc), [doc]);
  const porEtapa = useMemo(() => {
    const n: Record<EtapaArco, number> = { local: 0, terreno: 0, geometria: 0, escolhas: 0, resultado: 0 };
    for (const p of calc.pendencias) n[etapaDoAlvo(p.alvo)]++;
    return n;
  }, [calc.pendencias]);

  const atualizar = (f: (c: ConteudoArco) => ConteudoArco) => setEstado((s) => ({ ...s, conteudo: f(s.conteudo) }));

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
    itensDeEstudo({ projetoId, estudoId: estudo.id, podeEditar, totalEstudos, alterado, tipo: TIPO_ESTUDO_VENTO_ARCO }).filter(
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

  const comum: PropsEtapa<ConteudoArco> = { doc, atualizar, podeEditar, valores, quem, confirmar: confirmarItem };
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
          <Button type="button" onClick={() => void salvar()} disabled={!alterado || pendente || !!erro || conflito} title="Salvar (Ctrl+S)" aria-describedby={erro ? "arco-erro" : undefined}>
            {pendente ? <Loader2 aria-hidden className="mr-1.5 size-4 animate-spin" /> : <Save aria-hidden className="mr-1.5 size-4" />}
            Salvar
          </Button>
        )}
        <BotaoAcoes itens={itensEstudo} onSelect={(item) => void executarEstudo(item)} rotulo={`Ações do estudo ${estado.nome}`} className="size-8" />
      </div>

      <p className="text-xs text-muted-foreground">
        Vento em cobertura em arco (NBR 6123:2023) · Alterado por {estudo.atualizadoPor} em {formatarDataHora(estudo.atualizadoEm)} · versão {versao}
        {!podeEditar && ` · ${MOTIVO_SEM_EDICAO}`}
      </p>
      {erro && podeEditar && (
        <p id="arco-erro" role="alert" className="text-xs text-destructive">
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

type PropsArco = PropsEtapa<ConteudoArco>;

function EtapaGeometria({ doc, atualizar, podeEditar }: PropsArco) {
  const g = doc.geometria;
  const fechado = doc.condicao === "fechado";
  const setG = (parte: Partial<ConteudoArco["geometria"]>) => atualizar((d) => ({ ...d, geometria: { ...d.geometria, ...parte } }));
  const setAba = (lado: "longitudinal" | "transversal", v: number | null) =>
    atualizar((d) => ({ ...d, geometria: { ...d.geometria, abas: { ...d.geometria.abas, [lado]: v ?? 0 } } }));
  const ligada = useMemo(() => geometriaLigada(doc), [doc]);
  const topo = alturaParaOTerreno(doc);
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card className="min-w-0 gap-0 py-0">
        <CabecalhoCartao n={1} titulo="Condição e dimensões" />
        <fieldset disabled={!podeEditar} className="min-w-0 space-y-3 p-4">
          <div id={idDoAlvo("condicao")} tabIndex={-1} className="space-y-1 outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <p className="text-xs text-muted-foreground">Condição (confirmada nas Escolhas)</p>
            <Segmentado<CondicaoArco>
              opcoes={OPCOES_CONDICAO}
              valor={doc.condicao}
              onChange={(v) => atualizar((d) => ({ ...d, condicao: v }))}
              rotulo="Condição"
              className="w-full"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Medida alvo="a" rotulo="a — comprimento, ao longo da geratriz (m)" valor={g.a} onChange={(v) => setG({ a: v })} podeEditar={podeEditar} />
            <Medida alvo="b" rotulo="b = ℓ2 — vão do arco (m)" valor={g.b} onChange={(v) => setG({ b: v })} podeEditar={podeEditar} />
            <Medida
              alvo="h"
              rotulo={fechado ? "h — altura das paredes até o arranque (m)" : "h — altura dos pilares até o arranque (m)"}
              valor={g.h}
              onChange={(v) => setG({ h: v })}
              podeEditar={podeEditar}
            />
            <Medida alvo="f" rotulo="f — flecha do arco (m), 0 < f ≤ b/2" valor={g.f} onChange={(v) => setG({ f: v })} podeEditar={podeEditar} />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Leitura rotulo="R (m)" valor={fx(ligada.R, 3)} />
            <Leitura rotulo="Arco (m)" valor={fx(ligada.comprimento, 3)} />
            <Leitura rotulo="f/b" valor={fx(ligada.fb, 3)} />
            <Leitura rotulo="h/b" valor={fx(ligada.hb, 3)} />
          </div>
          <p className="text-xs text-muted-foreground">
            Arco circular em seis partes iguais em ângulo (6.2.3), contadas de y = 0; h = 0 é aceito. 0° = vento no sentido +X,
            paralelo à geratriz. Topo h + f = {fx(topo ?? Number.NaN, 2)} m: é a altura do q e a que a leitura do terreno usa para
            sugerir o S1.
            {!fechado && " Sem fechamento lateral: cpi +0,8 e −0,3 como casos independentes (extensão de 7.2)."}
          </p>
        </fieldset>
      </Card>

      <div className="min-w-0 space-y-4">
        <Card className="min-w-0 gap-0 py-0">
          <CabecalhoCartao n={2} titulo="Estrutura" />
          <fieldset disabled={!podeEditar} className="grid min-w-0 grid-cols-1 gap-3 p-4 sm:grid-cols-2">
            <Medida alvo="espacamentoPorticos" rotulo="Pórticos a cada (m)" valor={g.espacamentoPorticos} onChange={(v) => setG({ espacamentoPorticos: v })} podeEditar={podeEditar} />
            <Medida
              alvo="tercasCobertura"
              rotulo="Terças da cobertura (m, ao longo do arco)"
              valor={g.tercasCobertura}
              onChange={(v) => setG({ tercasCobertura: v })}
              podeEditar={podeEditar}
            />
            {fechado && (
              <Medida alvo="tercasFechamento" rotulo="Terças do fechamento (m)" valor={g.tercasFechamento} onChange={(v) => setG({ tercasFechamento: v })} podeEditar={podeEditar} />
            )}
          </fieldset>
        </Card>

        {!fechado && (
          <Card className="min-w-0 gap-0 py-0">
            <CabecalhoCartao n={3} titulo="Abas (7.2.5)" />
            <fieldset disabled={!podeEditar} className="grid min-w-0 grid-cols-1 gap-3 p-4 sm:grid-cols-2">
              <Medida alvo="abas:longitudinal" rotulo="Aba nas bordas ao longo de a (m)" valor={g.abas.longitudinal} onChange={(v) => setAba("longitudinal", v)} podeEditar={podeEditar} />
              <Medida alvo="abas:transversal" rotulo="Aba nos oitões (m)" valor={g.abas.transversal} onChange={(v) => setAba("transversal", v)} podeEditar={podeEditar} />
              <p className="text-xs text-muted-foreground sm:col-span-2">Altura da aba (nos oitões, o tímpano parcial); 0 (ou em branco) = sem aba.</p>
            </fieldset>
          </Card>
        )}
      </div>
    </div>
  );
}

/** O caso para baixo novo ao trocar a opção: os coeficientes informados começam em branco. */
function casoParaBaixoDoTipo(tipo: TipoCasoParaBaixo): ConteudoArco["casoParaBaixo"] {
  return tipo === "informado" ? { tipo, partes1a3: null, partes4a6: null } : { tipo };
}

function EtapaEscolhas(p: PropsArco) {
  const { doc, atualizar, podeEditar } = p;
  const set = <K extends keyof ConteudoArco>(k: K, v: ConteudoArco[K]) => atualizar((d) => ({ ...d, [k]: v }));
  const fechado = doc.condicao === "fechado";
  const baixo = doc.casoParaBaixo;
  const setCoeficiente = (parte: "partes1a3" | "partes4a6", v: number | null) =>
    atualizar((d) => (d.casoParaBaixo.tipo === "informado" ? { ...d, casoParaBaixo: { ...d.casoParaBaixo, [parte]: v } } : d));
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card id={idDoAlvo("escolhas")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <CabecalhoCartao n={1} titulo="Escolhas" />
        <fieldset disabled={!podeEditar} className="grid min-w-0 grid-cols-2 gap-3 p-4">
          <div className="col-span-2">
            <Leitura rotulo="Condição (etapa Geometria)" valor={ROTULO_CONDICAO_TELA[doc.condicao]} />
          </div>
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
          {fechado && (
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
          )}
          <label className="col-span-2 flex items-start gap-2 text-sm">
            <Checkbox checked={doc.reduzirS3Vedacao} disabled={!podeEditar} onCheckedChange={(v) => set("reduzirS3Vedacao", v === true)} className="mt-0.5" />
            Usar 0,92·S3 nas telhas e nas terças (nota da Tabela 4)
          </label>
          <p className="col-span-2 text-xs text-muted-foreground">
            q sempre no topo do arco, z = h + f: a estrutura com a classe escolhida, telhas e terças com a classe A.
          </p>
          {!fechado && (
            <div id={idDoAlvo("casoParaBaixo")} tabIndex={-1} className="col-span-2 grid grid-cols-2 gap-3 border-t pt-3 outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <CampoEscolha<TipoCasoParaBaixo>
                id={idDoAlvo("casoParaBaixo:tipo")}
                rotulo="Caso para baixo"
                valor={baixo.tipo}
                opcoes={ROTULO_CASO_PARA_BAIXO}
                onChange={(v) => v !== baixo.tipo && set("casoParaBaixo", casoParaBaixoDoTipo(v))}
                desabilitado={!podeEditar}
                className="col-span-2"
              />
              {baixo.tipo === "informado" && (
                <>
                  <Medida
                    alvo="casoParaBaixo:partes1a3"
                    rotulo="Coeficiente, partes 1 a 3 (0 a 3,0)"
                    valor={baixo.partes1a3}
                    onChange={(v) => setCoeficiente("partes1a3", v)}
                    podeEditar={podeEditar}
                  />
                  <Medida
                    alvo="casoParaBaixo:partes4a6"
                    rotulo="Coeficiente, partes 4 a 6 (0 a 3,0)"
                    valor={baixo.partes4a6}
                    onChange={(v) => setCoeficiente("partes4a6", v)}
                    podeEditar={podeEditar}
                  />
                </>
              )}
              <p className="col-span-2 text-xs text-muted-foreground">
                {baixo.tipo === "tab25" && "Tabela 25, carregamento 1, numa cobertura de duas águas equivalente (tgθeq = 2f/b). "}
                {baixo.tipo === "informado" &&
                  "Positivo comprime a cobertura; partes contadas a partir do barlavento. Diga de onde vieram os valores na justificativa das leituras. "}
                {baixo.tipo === "nenhum" && "Sem caso para baixo, por decisão do RT. "}
                Toda opção pede a aprovação do RT nas leituras de tabela.
              </p>
            </div>
          )}
        </fieldset>
        <div className="border-t px-4 py-3">
          <BotaoConfirmar {...p} item="escolhas" />
        </div>
      </Card>

      <div className="min-w-0 space-y-4">
        {fechado && <CartaoCpiDoEstudo {...p} n={2} />}

        <Card className="min-w-0 gap-0 py-0">
          <CabecalhoCartao n={fechado ? 3 : 2} titulo="Observações" />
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
}: PropsArco & { estudoId: string; calc: CalculoDoEstudoArco; alterado: boolean; onIrPara: (alvo: string) => void }) {
  const { entrada, resultado } = calc;
  const pendencias = calc.pendencias.map((x) => ({ texto: x.mensagem, campo: x.alvo }));
  const [salvando, startSalvar] = useTransition();
  const motivoExportar = pendencias.length > 0 ? MOTIVO_PENDENCIAS_NA_MEMORIA : alterado ? MOTIVO_SALVAR_ANTES : undefined;
  const motivoArquivos = motivoExportar ?? (!podeEditar ? "Somente leitura." : undefined);

  function salvarNosArquivos() {
    startSalvar(async () => {
      const r = await chamarAcao(() => salvarMemoriaVentoArcoNosArquivosAction({ estudoId }), FALHA_ARQUIVOS);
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
          <ArcoResumo
            r={resultado}
            pendencias={pendencias}
            avisos={calc.avisos}
            onIrPara={onIrPara}
            depoisDasPendencias={
              <CartaoLeituras
                id={idDoAlvo("leituras_tabela")}
                leituras={calc.leituras}
                aprovacao={doc.confirmacoes.leituras_tabela}
                podeEditar={podeEditar}
                onAprovar={aprovar}
              />
            }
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
      {entrada && <ArcoDetalhe r={resultado} entrada={entrada} />}
    </div>
  );
}
