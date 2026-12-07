"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle, ArrowLeftRight, Check, ChevronDown, ChevronLeft, ChevronRight, Download, FileSpreadsheet, Files,
  Paperclip, Plus, Printer, Receipt, Search, SlidersHorizontal, X,
} from "lucide-react";
import {
  cancelarLancamento, excluirLancamento, baixarEmLote, estornarLancamento, reabrirLancamento,
} from "@/modules/financeiro/lancamentos/actions";
import type { LivroCaixaItem, OpcoesLancamento } from "@/modules/financeiro/lancamentos/queries";
import { formatarCodigo } from "@/modules/projetos/numbering";
import { LancamentoForm } from "./lancamento-form";
import { ConfirmarDialog } from "./confirmar-dialog";
import { LancamentoDetalheDialog } from "./lancamento-detalhe-dialog";
import { LoteDocumentosDialog } from "./leitura/lote-documentos-dialog";
import { CriarRegraDialog, type LancamentoParaRegra } from "@/components/financeiro/regras/criar-regra-dialog";
import { ACAO_CRIAR_REGRA } from "@/modules/financeiro/regras/acoes";
import { CorrigirPagoDialog, type PagoParaCorrigir } from "@/components/financeiro/lancamentos/corrigir-pago-dialog";
import { useTransferencias } from "@/components/financeiro/transferencias/use-transferencias";
import { ACAO_CORRIGIR_PAGAMENTO } from "@/modules/financeiro/lancamentos/acoes-corrigir";
import { ehAcaoDeTransferencia } from "@/modules/financeiro/transferencias/acoes";
import { Button } from "@/components/ui/button";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Input } from "@/components/ui/input";
import { InputMoeda } from "@/components/ui/input-moeda";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { FiltrosGaveta } from "@/components/ui/filtros-gaveta";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { AcaoItem, AcaoItemAcao } from "@/components/ui/acoes";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { BarraSelecao } from "@/components/ui/barra-selecao";
import { BotaoSelecionados } from "@/components/ui/botao-selecionados";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { DicaMenuContexto } from "@/components/ui/dica-menu-contexto";
import { LinhaComMenu } from "@/components/ui/linha-com-menu";
import { useLote } from "@/components/ui/use-lote";
import { useSelecao } from "@/components/ui/use-selecao";
import { copiarTexto } from "@/lib/clipboard";
import {
  ACAO_CANCELAR, ACAO_CONFIRMAR, ACAO_COPIAR_DESCRICAO, ACAO_DETALHES, ACAO_DUPLICAR, ACAO_EDITAR, ACAO_ESTORNAR,
  ACAO_EXCLUIR, ACAO_LOTE_BAIXAR, ACAO_LOTE_CANCELAR, ACAO_LOTE_EXCLUIR, ACAO_RATEAR, ACAO_REABRIR,
  itensDeLancamento, itensDeLoteLancamentos,
} from "@/modules/financeiro/lancamentos/acoes";
import {
  ABAS, ATENCAO, JANELA_COMPROVANTE_DIAS, ORDEM_ATENCAO, SEM_CONTA, agruparPorDia, deslocarReferencia, diaIso, diaNoLivro,
  entraNoSaldoCorrido, gruposDeAtencao, naAba, noPeriodoDaAba, periodoDoModo, realizadoPorConta as calcularRealizado,
  rotuloDoPeriodo, rotuloSituacao, saldoDoPeriodo, semComprovante, situacaoNoLivro, temPasso,
  type Aba, type ContaNoSaldo, type GrupoAtencao, type ItemLivro, type ModoPeriodo, type MovimentoNoSaldo, type Referencia,
  type SituacaoLivro,
} from "@/modules/financeiro/lancamentos/livro-caixa";
import { RateioDialog } from "@/components/financeiro/lancamentos/rateio-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { GerarDocumentoButton } from "@/components/documentos/gerar-documento-button";
import { brl, cn, formatarData, formatarDataHora, formatarDiaMes } from "@/lib/utils";
import { diaDeSaoPaulo } from "@/lib/data";

type Conta = { id: string; nome: string; saldoInicial: number; saldoInicialEm: string | null };

const NONE = "__none";
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const MODOS: readonly { id: ModoPeriodo; rotulo: string }[] = [
  { id: "mes", rotulo: "Mês" },
  { id: "trimestre", rotulo: "Trimestre" },
  { id: "ano", rotulo: "Ano" },
  { id: "todos", rotulo: "Tudo" },
  { id: "custom", rotulo: "Personalizado" },
];

const AGRUPAR: readonly { id: string; rotulo: string }[] = [
  { id: "categoria", rotulo: "Categoria" },
  { id: "conta", rotulo: "Conta" },
  { id: "centro", rotulo: "Centro de custo" },
  { id: "situacao", rotulo: "Situação" },
  { id: "mes", rotulo: "Mês" },
];

/** Cor do texto da situação — sempre ao lado da palavra, nunca sozinha. */
const COR_SITUACAO: Record<SituacaoLivro, string> = {
  vencido: "text-destructive-text",
  hoje: "text-warning-text",
  a_vencer: "text-muted-foreground",
  realizado: "text-success-text",
  conciliado: "text-info-text",
  aguardando: "text-primary",
  cancelado: "text-muted-foreground",
};

const ACAO_LANCAR_DOCUMENTOS = "lancar-documentos";
const ACAO_TRANSFERIR = "transferir";
const ACOES_CABECALHO: AcaoItem[] = [
  { tipo: "acao", id: ACAO_LANCAR_DOCUMENTOS, rotulo: "Lançar vários documentos", icone: Files },
  { tipo: "acao", id: ACAO_TRANSFERIR, rotulo: "Transferir entre contas", icone: ArrowLeftRight },
];

const FMT_DIA = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" });
/** "seg, 07 de dez" (com o ano quando não é o de `anoAtual`). */
const diaLongo = (dia: string, anoAtual: string) =>
  dia ? `${FMT_DIA.format(new Date(`${dia}T00:00:00Z`)).replace(/\./g, "")}${dia.slice(0, 4) === anoAtual ? "" : ` de ${dia.slice(0, 4)}`}` : "Sem data";
const diaCurto = (dia: string | null) => (dia ? formatarDiaMes(dia) : "—");
const diaBr = (dia: string | null) => (dia ? formatarData(dia) : "—");
/** Foco visível dos botões crus (o primitivo Button já tem o seu). */
const FOCO = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1";

function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}
/**
 * ADR-0008: transferência é a NATUREZA da categoria, não o nome dela. O nome só decide em lançamento
 * antigo cuja categoria ainda não foi classificada (natureza ausente no dado carregado).
 */
function ehTransferencia(l: { categoria?: { natureza?: string | null } | null }, topo: string) {
  const n = l.categoria?.natureza;
  return n ? n === "transferencia" : normalize(topo).includes("transferencia");
}
function parcela(desc: string): string | null {
  const m = desc.match(/(\d+)\s*\/\s*(\d+)/);
  return m ? `${m[1]}/${m[2]}` : null;
}
function valorAssinado(l: LivroCaixaItem): number {
  const v = Number(l.valorEfetivo ?? l.valor);
  return l.tipo === "receita" ? v : -v;
}
function paraItem(l: LivroCaixaItem): ItemLivro {
  return {
    id: l.id,
    tipo: l.tipo === "receita" ? "receita" : "despesa",
    status: l.status,
    conciliado: l.conciliado,
    data: l.data,
    vencimento: l.vencimento,
    dataConfirmacao: l.dataConfirmacao,
    contaId: l.contaId,
    transferenciaId: l.transferenciaId,
    acessorioDeId: l.acessorioDeId,
    anexos: l.anexos.length,
  };
}

export function LancamentosView({
  itens,
  contas,
  opcoes,
  exigeSenhaExclusao = false,
  modelosDoc = [],
  defaultProjetoId,
  defaultCentroId,
  defaultFormOpen = false,
  defaultDetalheId,
  defaultMes,
  subnav,
}: {
  itens: LivroCaixaItem[];
  contas: Conta[];
  opcoes: OpcoesLancamento;
  exigeSenhaExclusao?: boolean;
  modelosDoc?: { id: string; nome: string }[];
  defaultProjetoId?: string;
  defaultCentroId?: string;
  defaultFormOpen?: boolean;
  /** `?lancamento=<id>` — abre o detalhe desse lançamento (link vindo da tela Produção). */
  defaultDetalheId?: string;
  /** `?mes=AAAA-MM` — abre já no mês (link "Ver lançamentos do mês" de Indicadores). */
  defaultMes?: string;
  /** Subnavegação do Financeiro, renderizada logo APÓS o cabeçalho. */
  subnav?: React.ReactNode;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const hoje = diaDeSaoPaulo();

  // Período: abre no mês corrente. Link de projeto/centro (margem, rentabilidade) quer o histórico inteiro.
  const mesInicial = defaultMes && /^\d{4}-\d{2}$/.test(defaultMes) ? defaultMes.split("-").map(Number) : null;
  const [modo, setModo] = useState<ModoPeriodo>(mesInicial ? "mes" : defaultProjetoId || defaultCentroId ? "todos" : "mes");
  const referenciaDeHoje = (): Referencia => ({ ano: Number(hoje.slice(0, 4)), mes0: Number(hoje.slice(5, 7)) - 1 });
  const [ref, setRef] = useState<Referencia>(() => (mesInicial ? { ano: mesInicial[0], mes0: mesInicial[1] - 1 } : referenciaDeHoje()));
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [busca, setBusca] = useState("");
  const [aba, setAba] = useState<Aba>("todos");
  const [foco, setFoco] = useState<GrupoAtencao | null>(null);
  const [contasSel, setContasSel] = useState<Set<string>>(() => new Set([...contas.map((c) => c.id), SEM_CONTA]));
  const [tag, setTag] = useState(NONE);
  const [categoriaId, setCategoriaId] = useState(NONE);
  const [centroId, setCentroId] = useState(defaultCentroId ?? NONE);
  const [formaId, setFormaId] = useState(NONE);
  const [projetoId, setProjetoId] = useState(defaultProjetoId ?? NONE);
  const [valorMin, setValorMin] = useState<number | null>(null);
  const [valorMax, setValorMax] = useState<number | null>(null);
  const [agruparPor, setAgruparPor] = useState("");
  // No computador os filtros ficam recolhidos atrás de um botão (a lista é o que importa); no celular, a gaveta.
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);

  // Seleção compartilhada (ADR-0002, regra 3): o menu de contexto age sobre ela.
  const selecao = useSelecao();
  const lote = useLote();
  const confirm = useConfirm();
  const [formOpen, setFormOpen] = useState(defaultFormOpen);
  const [editar, setEditar] = useState<LivroCaixaItem | null>(null);
  const [duplicar, setDuplicar] = useState<LivroCaixaItem | null>(null);
  const [ratearDe, setRatearDe] = useState<LivroCaixaItem | null>(null);
  const [confirmar, setConfirmar] = useState<LivroCaixaItem | null>(null);
  const [regraDe, setRegraDe] = useState<LancamentoParaRegra | null>(null);
  const [corrigir, setCorrigir] = useState<PagoParaCorrigir | null>(null);
  const [documentosOpen, setDocumentosOpen] = useState(false);
  const transferencias = useTransferencias(opcoes.contas);
  const [detalhe, setDetalhe] = useState<LivroCaixaItem | null>(() =>
    defaultDetalheId ? (itens.find((l) => l.id === defaultDetalheId) ?? null) : null,
  );
  const [loteOpen, setLoteOpen] = useState(false);

  const topoDe = useMemo(() => {
    const byCodigo = new Map(opcoes.categorias.map((c) => [c.codigo, c.nome]));
    return (l: LivroCaixaItem) => {
      const cod = l.categoria?.codigo ?? "";
      return byCodigo.get(cod.split(".")[0]) ?? l.categoria?.nome ?? "Sem categoria";
    };
  }, [opcoes.categorias]);

  // Parcela "i/n" derivada do grupo de recorrência (independe do texto da descrição).
  const parcelaPorId = useMemo(() => {
    const grupos = new Map<string, LivroCaixaItem[]>();
    for (const l of itens) {
      if (!l.recorrenciaGrupo) continue;
      const arr = grupos.get(l.recorrenciaGrupo) ?? [];
      arr.push(l);
      grupos.set(l.recorrenciaGrupo, arr);
    }
    const info = new Map<string, string>();
    for (const arr of grupos.values()) {
      if (arr.length < 2) continue;
      const ordenado = [...arr].sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());
      ordenado.forEach((l, i) => info.set(l.id, `${i + 1}/${ordenado.length}`));
    }
    return info;
  }, [itens]);

  // Dados derivados uma vez por lançamento: dia no livro, situação e a forma pura que as regras leem.
  const meta = useMemo(() => {
    const m = new Map<string, { item: ItemLivro; dia: string; sit: SituacaoLivro; atencao: GrupoAtencao[] }>();
    for (const l of itens) {
      const item = paraItem(l);
      m.set(l.id, { item, dia: diaNoLivro(item), sit: situacaoNoLivro(item, hoje), atencao: gruposDeAtencao(item, hoje) });
    }
    return m;
  }, [itens, hoje]);
  const metaDe = (l: LivroCaixaItem) => meta.get(l.id)!;
  const porDia = (a: LivroCaixaItem, b: LivroCaixaItem) => metaDe(a).dia.localeCompare(metaDe(b).dia);

  const { inicio, fim } = periodoDoModo(modo, ref, de, ate);

  // Saldo em centavos pelas regras puras (livro-caixa.ts): M8, conta marcada, pago sem conta fora.
  const contasNoSaldo = useMemo<ContaNoSaldo[]>(
    () => contas.map((c) => ({ id: c.id, saldoInicialCentavos: Math.round(c.saldoInicial * 100), saldoInicialEm: c.saldoInicialEm })),
    [contas],
  );
  const movimentos = useMemo<MovimentoNoSaldo[]>(
    () =>
      itens.map((l) => ({
        status: l.status,
        contaId: l.contaId,
        dia: metaDe(l).dia,
        centavos: Math.round(valorAssinado(l) * 100),
        pagoEm: diaIso(l.dataConfirmacao),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [itens, meta],
  );

  /** Filtros da gaveta e a busca — sem período, aba, foco ou conta. */
  function passaFiltros(l: LivroCaixaItem): boolean {
    if (categoriaId !== NONE && l.categoria?.codigo.split(".")[0] !== categoriaId) return false;
    if (centroId !== NONE && l.centroId !== centroId) return false;
    if (formaId !== NONE && l.formaId !== formaId) return false;
    if (projetoId !== NONE && l.projetoId !== projetoId) return false;
    const v = Math.abs(Number(l.valorEfetivo ?? l.valor));
    if (valorMin !== null && v < valorMin) return false;
    if (valorMax !== null && v > valorMax) return false;
    if (tag !== NONE && !l.tags.includes(tag)) return false;
    if (busca.trim()) {
      const q = normalize(busca);
      const alvo = normalize(`${l.descricao} ${l.fornecedor?.nome ?? ""} ${l.cliente?.nome ?? ""} ${l.documentoFinanceiro?.numero ?? ""} ${l.numeroDocumento ?? ""}`);
      if (!alvo.includes(q)) return false;
    }
    return true;
  }
  // Sem conta só aparece com a própria caixa marcada: um extrato de conta não mostra o que não é dela.
  const naContaSel = (l: LivroCaixaItem) => contasSel.has(l.contaId ?? SEM_CONTA);

  /** Base das abas: filtros + conta. */
  const base = useMemo(
    () => itens.filter((l) => passaFiltros(l) && naContaSel(l)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [itens, busca, categoriaId, centroId, formaId, projetoId, valorMin, valorMax, tag, contasSel],
  );

  const contagemAbas = useMemo(() => {
    const c = Object.fromEntries(ABAS.map((a) => [a.id, 0])) as Record<Aba, number>;
    for (const l of base) {
      const { dia, sit } = metaDe(l);
      for (const a of ABAS) if (naAba(sit, a.id) && noPeriodoDaAba(dia, a.id, inicio, fim)) c[a.id]++;
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, inicio, fim, meta]);

  // O foco ("Precisa de atenção") olha o histórico inteiro: vencido de três meses atrás continua vencido.
  const lista = useMemo(() => {
    const r = foco
      ? base.filter((l) => metaDe(l).atencao.includes(foco))
      : base.filter((l) => {
          const { dia, sit } = metaDe(l);
          return naAba(sit, aba) && noPeriodoDaAba(dia, aba, inicio, fim);
        });
    return r.sort(porDia);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, foco, aba, inicio, fim, meta]);

  // "Selecionados (N)": ignora período e filtros e mostra só os marcados (a seleção atravessa os filtros).
  const exibidas = useMemo(() => {
    if (!selecao.soSelecionados) return lista;
    return itens.filter((l) => selecao.ids.has(l.id)).sort(porDia);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lista, itens, selecao.soSelecionados, selecao.ids, meta]);

  /** Vencidos em aberto de antes do período, que a aba "Tudo" não mostra. */
  const vencidosAntes = useMemo(() => {
    if (!inicio || foco || aba !== "todos") return 0;
    return base.filter((l) => metaDe(l).sit === "vencido" && metaDe(l).dia < inicio).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, inicio, foco, aba, meta]);

  // Faixa "Precisa de atenção": tudo, sem filtro nenhum — é o que a pessoa tem para resolver.
  const atencao = useMemo(() => {
    const r = Object.fromEntries(ORDEM_ATENCAO.map((g) => [g, { n: 0, total: 0 }])) as Record<GrupoAtencao, { n: number; total: number }>;
    for (const l of itens) {
      for (const g of metaDe(l).atencao) {
        r[g].n++;
        r[g].total += Math.abs(Number(l.valorEfetivo ?? l.valor));
      }
    }
    return ORDEM_ATENCAO.filter((g) => r[g].n > 0).map((g) => ({ grupo: g, ...r[g] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itens, meta]);

  // Saldo das contas marcadas: no início do período, movimento do período e no fim (previsto). Centavos.
  const saldo = useMemo(
    () => saldoDoPeriodo(movimentos, contasNoSaldo, contasSel, inicio, fim),
    [movimentos, contasNoSaldo, contasSel, inicio, fim],
  );

  /** Resultado econômico do período (sem transferência e sem o que está fora do resultado, ADR-0008). */
  const resultado = useMemo(() => {
    let r = 0;
    for (const l of itens) {
      if (!entraNoSaldoCorrido(l, contasSel)) continue;
      const { dia } = metaDe(l);
      if ((inicio && dia < inicio) || (fim && dia > fim)) continue;
      if (ehTransferencia(l, topoDe(l)) || l.categoria?.natureza === "fora_do_resultado") continue;
      r += valorAssinado(l);
    }
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itens, contasSel, inicio, fim, meta, topoDe]);

  /** Saldo realizado de cada conta hoje (centavos). */
  const realizadoPorConta = useMemo(() => calcularRealizado(movimentos, contasNoSaldo), [movimentos, contasNoSaldo]);
  const semContaN = useMemo(() => itens.filter((l) => !l.contaId && l.status !== "cancelado").length, [itens]);

  // O saldo corrido só significa algo sobre a lista inteira do período: com filtro, aba, foco ou agrupamento ele some.
  const temFiltroDeLista =
    !!busca.trim() || categoriaId !== NONE || centroId !== NONE || formaId !== NONE || projetoId !== NONE ||
    valorMin !== null || valorMax !== null || tag !== NONE;
  const mostraSaldo = !foco && aba === "todos" && !temFiltroDeLista && !agruparPor && !selecao.soSelecionados;

  const gruposDia = useMemo(() => agruparPorDia(exibidas, (l) => metaDe(l).dia), [exibidas, meta]); // eslint-disable-line react-hooks/exhaustive-deps

  const gruposOutros = useMemo(() => {
    if (!agruparPor) return null;
    const chave = (l: LivroCaixaItem): string => {
      if (agruparPor === "categoria") return topoDe(l);
      if (agruparPor === "conta") return l.conta?.nome ?? "Sem conta";
      if (agruparPor === "centro") return l.centro?.nome ?? "Sem centro";
      if (agruparPor === "situacao") return rotuloSituacao(metaDe(l).sit, l.tipo === "receita" ? "receita" : "despesa");
      if (agruparPor === "mes") {
        const d = metaDe(l).dia;
        return d ? `${MESES[Number(d.slice(5, 7)) - 1]}/${d.slice(2, 4)}` : "Sem data";
      }
      return "";
    };
    const m = new Map<string, LivroCaixaItem[]>();
    for (const l of exibidas) {
      const k = chave(l);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(l);
    }
    return [...m.entries()].map(([nome, items]) => ({ nome, items, total: items.reduce((s, l) => s + valorAssinado(l), 0) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exibidas, agruparPor, meta, topoDe]);

  function toggleConta(id: string) {
    setContasSel((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  const todasContas = contasSel.size === contas.length + 1;

  /** Lançamentos marcados que ainda existem na lista (a fila muda quando algo é cancelado/excluído). */
  const alvosSelecao = useMemo(() => itens.filter((i) => selecao.marcado(i.id)), [itens, selecao]);
  const itensDoLote: AcaoItem[] = itensDeLoteLancamentos(alvosSelecao);

  /** Senha de exclusão, quando a empresa exige — pedida UMA vez, valendo para todo o lote. */
  function pedirSenhaExclusao(): string | null | undefined {
    if (!exigeSenhaExclusao) return undefined;
    return window.prompt("Senha para excluir o(s) lançamento(s):");
  }

  async function executarLote(item: AcaoItemAcao) {
    if (alvosSelecao.length === 0) return;
    if (item.id === ACAO_LOTE_BAIXAR) {
      setLoteOpen(true);
      return;
    }
    const nomes = new Map(alvosSelecao.map((a) => [a.id, a.descricao]));
    // Cancelado não tem o que cancelar nem excluir: sai do lote em vez de virar falha.
    const ativos = alvosSelecao.filter((a) => a.status !== "cancelado").map((a) => a.id);

    if (item.id === ACAO_LOTE_CANCELAR) {
      await lote.executar({
        ids: ativos,
        acao: (id) => cancelarLancamento({ id }),
        substantivo: ["lançamento", "lançamentos"],
        verbo: ["cancelado", "cancelados"],
        rotulo: (id) => nomes.get(id) ?? id,
        confirmar: {
          titulo: (n) => `Cancelar ${n} ${n === 1 ? "lançamento" : "lançamentos"}?`,
          descricao: item.confirmar?.descricao,
          rotuloConfirmar: item.confirmar?.rotuloConfirmar,
        },
        aoConcluir: selecao.limpar,
      });
      return;
    }

    if (item.id === ACAO_LOTE_EXCLUIR) {
      // Confirma ANTES de pedir a senha, para não pedir senha de algo que será cancelado.
      const ok = await confirm({
        title: `Excluir ${ativos.length} ${ativos.length === 1 ? "lançamento" : "lançamentos"}?`,
        description: item.confirmar?.descricao,
        confirmLabel: item.confirmar?.rotuloConfirmar,
        variant: "destructive",
      });
      if (!ok) return;
      const senha = pedirSenhaExclusao();
      if (senha === null) return; // prompt cancelado
      await lote.executar({
        ids: ativos,
        acao: (id) => excluirLancamento({ id, senha }),
        substantivo: ["lançamento", "lançamentos"],
        verbo: ["excluído", "excluídos"],
        rotulo: (id) => nomes.get(id) ?? id,
        aoConcluir: selecao.limpar,
      });
    }
  }

  /** Ação de UM lançamento. A confirmação vem antes de qualquer transição (React 19). */
  async function aoSelecionarNaLinha(l: LivroCaixaItem, item: AcaoItemAcao) {
    if (item.id.startsWith("lote-")) {
      void executarLote(item);
      return;
    }
    if (item.confirmar) {
      const ok = await confirm({
        title: item.confirmar.titulo,
        description: item.confirmar.descricao,
        confirmLabel: item.confirmar.rotuloConfirmar,
        variant: item.variant === "destructive" ? "destructive" : "default",
      });
      if (!ok) return;
    }
    if (item.id === ACAO_DETALHES) setDetalhe(l);
    else if (ehAcaoDeTransferencia(item.id)) transferencias.tratar(item, l.transferenciaId);
    else if (item.id === ACAO_CORRIGIR_PAGAMENTO) setCorrigir({ id: l.id, descricao: l.descricao, valor: l.valorEfetivo ?? l.valor, contaId: l.contaId, formaId: l.formaId, dataConfirmacao: String(l.dataConfirmacao ?? l.data).slice(0, 10), conciliado: l.conciliado });
    else if (item.id === ACAO_CRIAR_REGRA) setRegraDe({ id: l.id, descricao: l.descricao, categoria: l.categoria ? `${l.categoria.codigo} ${l.categoria.nome}` : null, temCentroOuProjeto: l.centro != null || l.projeto != null });
    else if (item.id === ACAO_EDITAR) setEditar(l);
    else if (item.id === ACAO_DUPLICAR) setDuplicar(l);
    else if (item.id === ACAO_RATEAR) setRatearDe(l);
    else if (item.id === ACAO_CONFIRMAR) setConfirmar(l);
    else if (item.id === ACAO_CANCELAR) cancelar(l.id);
    else if (item.id === ACAO_ESTORNAR) estornar(l.id);
    else if (item.id === ACAO_REABRIR) reabrir(l.id);
    else if (item.id === ACAO_EXCLUIR) excluir(l.id);
    else if (item.id === ACAO_COPIAR_DESCRICAO) {
      if (await copiarTexto(l.descricao)) toast.success("Descrição copiada.");
      else toast.error("Não foi possível copiar a descrição.");
    }
  }

  function cancelar(id: string) {
    start(async () => {
      const r = await cancelarLancamento({ id });
      if (r.ok) {
        toast.success("Cancelado.");
        router.refresh();
      } else toast.error(r.error);
    });
  }
  function estornar(id: string) {
    start(async () => {
      const r = await estornarLancamento({ id });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      const extras = [
        r.data.restantesExcluidos > 0 ? "o saldo restante em aberto saiu junto" : null,
        r.data.distribuicaoDesfeita ? "a distribuição entre caixinhas foi desfeita" : null,
      ].filter(Boolean);
      toast.success(extras.length > 0 ? `Estornado: ${extras.join(" e ")}.` : "Estornado: voltou a ficar em aberto.");
      if (r.data.aviso) toast.warning(r.data.aviso);
      router.refresh();
    });
  }
  function reabrir(id: string) {
    start(async () => {
      const r = await reabrirLancamento({ id });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(r.data.status === "aguardando_aprovacao" ? "Reaberto: voltou para a aprovação." : "Reaberto: voltou a ficar em aberto.");
      router.refresh();
    });
  }
  function excluir(id: string) {
    let senha: string | undefined;
    if (exigeSenhaExclusao) {
      const s = window.prompt("Senha para excluir o lançamento:");
      if (s == null) return;
      senha = s;
    }
    start(async () => {
      const r = await excluirLancamento({ id, senha });
      if (r.ok) {
        toast.success("Excluído.");
        router.refresh();
      } else toast.error(r.error);
    });
  }

  function exportar(formato: "xlsx" | "csv") {
    start(async () => {
      let res: Response;
      try {
        res = await fetch("/api/financeiro/contas/export", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ formato, tipo: "livro_caixa", ids: exibidas.map((l) => l.id) }),
        });
      } catch {
        toast.error("Não foi possível gerar o arquivo (conexão). Tente de novo.");
        return;
      }
      if (!res.ok) {
        const corpo = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(corpo?.error ?? "Não foi possível gerar o arquivo. Tente de novo.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lancamentos-de-caixa.${formato}`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  function imprimir() {
    const win = window.open("", "_blank", "width=1000,height=720");
    if (!win) {
      toast.error("O navegador bloqueou a janela de impressão. Libere pop-ups para este site.");
      return;
    }
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const fimDoDia = mostraSaldo ? saldo.saldoNoFimDoDia() : null;
    const linhasHtml = exibidas
      .map((l) => {
        const { dia } = metaDe(l);
        const s = fimDoDia ? brl(fimDoDia(dia) / 100) : "";
        return `<tr><td>${diaBr(dia)}</td><td>${esc(l.descricao)}</td><td>${esc(l.conta?.nome ?? "")}</td>
          <td style="text-align:right">${brl(valorAssinado(l))}</td><td style="text-align:right">${s}</td></tr>`;
      })
      .join("");
    const periodo = inicio || fim ? `${diaBr(inicio)} a ${diaBr(fim)}` : "todo o período";
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Lançamentos de caixa</title>
      <style>body{font-family:system-ui,sans-serif;padding:24px;color:#111}h1{font-size:18px}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:12px}th,td{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left}th{background:#f3f3f3}</style>
      </head><body><h1>Lançamentos de caixa</h1>
      <p>${exibidas.length} lançamentos · ${periodo}${mostraSaldo ? ` · saldo no início ${brl(saldo.inicial / 100)} · no fim ${brl(saldo.final / 100)}` : ""} · gerado em ${formatarDataHora(new Date())}</p>
      <table><thead><tr><th>Dia</th><th>Descrição</th><th>Conta</th><th style="text-align:right">Valor</th><th style="text-align:right">Saldo no dia</th></tr></thead>
      <tbody>${linhasHtml}</tbody></table></body></html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  // tags em uso, para o filtro (ordenadas, sem repetir)
  const tagsEmUso = useMemo(() => [...new Set(itens.flatMap((l) => l.tags))].sort((a, b) => a.localeCompare(b, "pt-BR")), [itens]);
  const categoriasTopo = useMemo(
    () => opcoes.categorias.filter((c) => !c.codigo.includes(".")).map((c) => ({ id: c.codigo, nome: `${c.codigo} ${c.nome}` })),
    [opcoes.categorias],
  );
  const projetosOpcoes = useMemo(() => opcoes.projetos.map((p) => ({ id: p.id, nome: `${formatarCodigo(p.codigo)} ${p.nome}` })), [opcoes.projetos]);

  // Chips do que está filtrado, cada um com o seu ×.
  const nomeDe = (lista: { id: string; nome: string }[], id: string) => lista.find((o) => o.id === id)?.nome ?? id;
  const chips: { id: string; rotulo: string; limpar: () => void }[] = [];
  if (categoriaId !== NONE) chips.push({ id: "cat", rotulo: `Categoria: ${nomeDe(categoriasTopo, categoriaId)}`, limpar: () => setCategoriaId(NONE) });
  if (centroId !== NONE) chips.push({ id: "cen", rotulo: `Centro: ${nomeDe(opcoes.centros, centroId)}`, limpar: () => setCentroId(NONE) });
  if (formaId !== NONE) chips.push({ id: "for", rotulo: `Forma: ${nomeDe(opcoes.formas, formaId)}`, limpar: () => setFormaId(NONE) });
  if (projetoId !== NONE) chips.push({ id: "pro", rotulo: `Projeto: ${nomeDe(projetosOpcoes, projetoId)}`, limpar: () => setProjetoId(NONE) });
  if (tag !== NONE) chips.push({ id: "tag", rotulo: `Tag: ${tag}`, limpar: () => setTag(NONE) });
  if (valorMin !== null) chips.push({ id: "min", rotulo: `Valor ≥ ${brl(valorMin)}`, limpar: () => setValorMin(null) });
  if (valorMax !== null) chips.push({ id: "max", rotulo: `Valor ≤ ${brl(valorMax)}`, limpar: () => setValorMax(null) });
  if (agruparPor) chips.push({ id: "agr", rotulo: `Agrupado por ${AGRUPAR.find((a) => a.id === agruparPor)?.rotulo.toLowerCase()}`, limpar: () => setAgruparPor("") });

  function limparFiltros() {
    setBusca("");
    setCategoriaId(NONE);
    setCentroId(NONE);
    setFormaId(NONE);
    setProjetoId(NONE);
    setValorMin(null);
    setValorMax(null);
    setTag(NONE);
    setAgruparPor("");
    setFoco(null);
  }

  function irParaHoje() {
    setFoco(null);
    if (modo === "todos" || modo === "custom") setModo("mes");
    setRef(referenciaDeHoje());
  }

  const filtros = (
    <>
      <DimSelect label="Categoria" value={categoriaId} onChange={setCategoriaId} options={categoriasTopo} />
      <DimSelect label="Centro" value={centroId} onChange={setCentroId} options={opcoes.centros} />
      <DimSelect label="Forma" value={formaId} onChange={setFormaId} options={opcoes.formas} />
      {tagsEmUso.length > 0 && <DimSelect label="Tag" value={tag} onChange={setTag} options={tagsEmUso.map((t) => ({ id: t, nome: t }))} />}
      <DimSelect label="Projeto" value={projetoId} onChange={setProjetoId} options={projetosOpcoes} />
      <InputMoeda semPrefixo value={valorMin} onChange={setValorMin} placeholder="Valor mín" className="h-8 w-24" aria-label="Valor mínimo" />
      <InputMoeda semPrefixo value={valorMax} onChange={setValorMax} placeholder="Valor máx" className="h-8 w-24" aria-label="Valor máximo" />
      <Select value={agruparPor || NONE} onValueChange={(v) => setAgruparPor(v === NONE || !v ? "" : v)}>
        <SelectTrigger size="sm" className="h-8 w-44" aria-label="Agrupar por">
          <SelectValue placeholder="Agrupar por" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Por dia (padrão)</SelectItem>
          {AGRUPAR.map((a) => (
            <SelectItem key={a.id} value={a.id}>
              Agrupar por {a.rotulo.toLowerCase()}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Lançamentos de caixa"
        descricao="Tudo o que entrou e saiu, dia a dia, com o saldo das contas."
        acoes={
          <>
            <Button size="sm" onClick={() => setFormOpen(true)}>
              <Plus className="size-4" aria-hidden /> Novo lançamento
            </Button>
            <BotaoAcoes
              itens={ACOES_CABECALHO}
              rotulo="Mais ações de lançamentos"
              className="size-8 border"
              onSelect={(item) => {
                if (item.id === ACAO_LANCAR_DOCUMENTOS) setDocumentosOpen(true);
                else if (item.id === ACAO_TRANSFERIR) transferencias.nova();
              }}
            />
          </>
        }
      />
      {subnav}

      {/* período */}
      <div className="flex flex-wrap items-center gap-2">
        {temPasso(modo) && (
          <div className="flex items-center gap-1">
            <Button size="icon-sm" variant="outline" aria-label="Período anterior" onClick={() => setRef((r) => deslocarReferencia(modo, r, -1))}>
              <ChevronLeft aria-hidden />
            </Button>
            <span aria-live="polite" className="min-w-40 text-center text-base font-semibold first-letter:uppercase">{rotuloDoPeriodo(modo, ref)}</span>
            <Button size="icon-sm" variant="outline" aria-label="Próximo período" onClick={() => setRef((r) => deslocarReferencia(modo, r, 1))}>
              <ChevronRight aria-hidden />
            </Button>
          </div>
        )}
        {modo === "todos" && <span className="text-base font-semibold">Todo o período</span>}
        {modo === "custom" && (
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <Label htmlFor="lc-de" className="text-xs text-muted-foreground">De</Label>
            <Input id="lc-de" type="date" value={de} onChange={(e) => setDe(e.target.value)} className="h-8 w-38" />
            <Label htmlFor="lc-ate" className="text-xs text-muted-foreground">até</Label>
            <Input id="lc-ate" type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="h-8 w-38" />
          </div>
        )}
        <div role="group" aria-label="Tamanho do período" className="flex rounded-md border p-0.5">
          {MODOS.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={modo === m.id}
              onClick={() => setModo(m.id)}
              className={cn(
                FOCO,
                "rounded-sm px-2.5 py-1 text-xs font-medium transition-colors pointer-coarse:py-2",
                modo === m.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m.rotulo}
            </button>
          ))}
        </div>
        <Button size="sm" variant="ghost" onClick={irParaHoje}>
          Hoje
        </Button>
      </div>

      {/* contas */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Contas no saldo">
        <button
          type="button"
          aria-pressed={todasContas}
          onClick={() => setContasSel(new Set([...contas.map((c) => c.id), SEM_CONTA]))}
          className={cn(FOCO, "rounded-full border px-3 py-1 text-xs font-medium pointer-coarse:py-2", todasContas ? "border-primary bg-primary/10 text-foreground" : "text-muted-foreground")}
        >
          Todas as contas
        </button>
        {contas.map((c) => {
          const v = (realizadoPorConta.get(c.id) ?? 0) / 100;
          const on = contasSel.has(c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggleConta(c.id)}
              aria-describedby="lc-contas-dica"
              className={cn(
                FOCO,
                "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs pointer-coarse:py-2",
                on ? "border-primary/60 bg-primary/5" : "border-dashed text-muted-foreground",
              )}
            >
              {on && <Check className="size-3" aria-hidden />}
              <span className="font-medium">{c.nome}</span>
              <span className={cn("font-mono tabular-nums", v < 0 && "text-destructive-text")}>{brl(v)}</span>
            </button>
          );
        })}
        {semContaN > 0 && (
          <button
            type="button"
            aria-pressed={contasSel.has(SEM_CONTA)}
            onClick={() => toggleConta(SEM_CONTA)}
            className={cn(
              FOCO,
              "flex items-center gap-1.5 rounded-full border border-dashed px-3 py-1 text-xs pointer-coarse:py-2",
              contasSel.has(SEM_CONTA) ? "border-primary/60 bg-primary/5" : "text-muted-foreground",
            )}
          >
            {contasSel.has(SEM_CONTA) && <Check className="size-3" aria-hidden />}
            Sem conta · {semContaN}
          </button>
        )}
        <span id="lc-contas-dica" className="sr-only">
          O valor é o saldo realizado hoje. Clique para tirar ou pôr a conta no saldo do período.
        </span>
      </div>

      {/* saldo do período */}
      <section aria-label="Saldo do período" className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
        <Kpi rotulo={inicio ? `Saldo em ${diaBr(inicio)}` : "Saldo inicial"} valor={saldo.inicial / 100} />
        <Kpi rotulo="Entradas" valor={saldo.entradas / 100} sinal="+" cor="text-success-text" />
        <Kpi rotulo="Saídas" valor={saldo.saidas / 100} sinal="−" cor="text-destructive-text" />
        <Kpi rotulo={fim ? `Saldo previsto em ${diaBr(fim)}` : "Saldo previsto"} valor={saldo.final / 100} destaque nota={`Resultado ${brl(resultado)} · sem transferências`} />
      </section>

      {/* precisa de atenção */}
      {atencao.length > 0 && (
        <section aria-label="Precisa de atenção" className="space-y-1.5">
          <h2 className="text-sm font-semibold">Precisa de atenção</h2>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {atencao.map((a) => {
              const def = ATENCAO[a.grupo];
              const ativo = foco === a.grupo;
              return (
                <button
                  key={a.grupo}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => setFoco(ativo ? null : a.grupo)}
                  className={cn(
                    FOCO,
                    "flex min-w-44 shrink-0 flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors hover:bg-muted/40",
                    def.grave && "border-destructive/40",
                    ativo && "ring-2 ring-primary",
                  )}
                >
                  <span className="flex items-center gap-1.5 text-xs font-medium">
                    {def.grave && <AlertTriangle className="size-3.5 text-destructive-text" aria-hidden />}
                    {def.titulo}
                  </span>
                  <span className="mt-0.5 text-lg font-semibold tabular-nums">
                    {a.n} <span className="text-xs font-normal text-muted-foreground">· {brl(a.total)}</span>
                  </span>
                  <span className="text-[11px] text-muted-foreground">{def.dica}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* busca, filtros e exportação */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-44 flex-1">
          <Search className="absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar descrição, contato, nº doc…" className="pl-8" aria-label="Buscar lançamentos" />
        </div>
        {/* celular: gaveta (a linha dela fica sempre escondida; no computador o botão abaixo abre a linha própria) */}
        <FiltrosGaveta ativos={chips.length} className="md:hidden">
          {filtros}
        </FiltrosGaveta>
        <Button
          variant={filtrosAbertos ? "secondary" : "outline"}
          size="sm"
          className="hidden md:inline-flex"
          aria-expanded={filtrosAbertos}
          onClick={() => setFiltrosAbertos((v) => !v)}
        >
          <SlidersHorizontal aria-hidden /> Filtros{chips.length > 0 ? ` · ${chips.length}` : ""}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
            <Download className="size-4" aria-hidden /> Exportar <ChevronDown className="size-3.5" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => exportar("xlsx")}>
              <FileSpreadsheet aria-hidden /> Planilha (XLSX)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportar("csv")}>
              <Download aria-hidden /> CSV
            </DropdownMenuItem>
            <DropdownMenuItem onClick={imprimir}>
              <Printer aria-hidden /> Imprimir ou salvar em PDF
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <GerarDocumentoButton modelos={modelosDoc} paramId="mes" valor={`${ref.ano}-${String(ref.mes0 + 1).padStart(2, "0")}`} />
        <BotaoSelecionados total={selecao.total} ativo={selecao.soSelecionados} onChange={selecao.verSelecionados} />
      </div>

      {filtrosAbertos && (
        <div id="lc-filtros" className="hidden flex-wrap items-center gap-2 md:flex">
          {filtros}
        </div>
      )}

      {(chips.length > 0 || foco) && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {foco && <Chip rotulo={`Mostrando: ${ATENCAO[foco].titulo.toLowerCase()} (todas as datas)`} onLimpar={() => setFoco(null)} destaque />}
          {chips.map((c) => (
            <Chip key={c.id} rotulo={c.rotulo} onLimpar={c.limpar} />
          ))}
          <Button size="xs" variant="ghost" onClick={limparFiltros}>
            Limpar tudo
          </Button>
        </div>
      )}

      {/* abas */}
      {!foco && (
        <div role="group" aria-label="Situação" className="flex gap-1 overflow-x-auto border-b">
          {ABAS.map((a) => {
            const n = contagemAbas[a.id];
            const ativa = aba === a.id;
            return (
              <button
                key={a.id}
                type="button"
                aria-pressed={ativa}
                onClick={() => setAba(a.id)}
                className={cn(
                  FOCO,
                  "-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                  ativa ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {a.rotulo}
                <span
                  className={cn(
                    "rounded-full px-1.5 text-[11px] tabular-nums",
                    a.alerta && n > 0 ? "bg-destructive/12 font-semibold text-destructive-text" : "bg-muted text-muted-foreground",
                  )}
                >
                  {n}
                  {a.alerta && n > 0 && <span className="sr-only"> para resolver</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {vencidosAntes > 0 && inicio && (
        <p className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
          <AlertTriangle className="size-4 text-destructive-text" aria-hidden />
          {vencidosAntes} {vencidosAntes === 1 ? "lançamento vencido" : "lançamentos vencidos"} de antes de {diaBr(inicio)} ainda em aberto.
          <Button size="xs" variant="outline" onClick={() => setAba("vencido")}>
            Ver vencidos
          </Button>
        </p>
      )}

      <DicaMenuContexto />

      {/* lista */}
      <div className="overflow-hidden rounded-lg border">
        {exibidas.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={
              selecao.soSelecionados
                ? "Os lançamentos selecionados não estão mais disponíveis."
                : foco
                  ? "Nada nesse grupo com os filtros de agora."
                  : "Nenhum lançamento aqui."
            }
            description={selecao.soSelecionados ? undefined : foco ? undefined : "Troque o período, a aba ou os filtros — ou lance um novo."}
            action={
              selecao.soSelecionados ? undefined : foco ? (
                <Button size="sm" variant="outline" onClick={() => setFoco(null)}>
                  Voltar à lista
                </Button>
              ) : (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="sm" onClick={() => setFormOpen(true)}>
                    <Plus aria-hidden /> Novo lançamento
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setDocumentosOpen(true)}>
                    <Files aria-hidden /> Lançar vários documentos
                  </Button>
                </div>
              )
            }
          />
        ) : gruposOutros ? (
          gruposOutros.map((g) => (
            <div key={g.nome}>
              <CabecalhoGrupo titulo={g.nome} total={g.total} />
              {g.items.map((l) => renderLinha(l))}
            </div>
          ))
        ) : (
          renderPorDia()
        )}
      </div>
      <p className="text-right text-sm text-muted-foreground">
        {exibidas.length} {exibidas.length === 1 ? "lançamento" : "lançamentos"}
        {selecao.soSelecionados ? " selecionados, de todos os filtros" : ""}
        {!mostraSaldo && exibidas.length > 0 ? " · o saldo do dia aparece só na aba Tudo, sem filtros" : ""}
      </p>

      <LancamentoForm
        open={formOpen || !!editar || !!duplicar}
        editar={editar}
        duplicarDe={duplicar}
        opcoes={opcoes}
        onOpenChange={(o) => {
          if (!o) {
            setFormOpen(false);
            setEditar(null);
            setDuplicar(null);
          }
        }}
      />
      <LoteDocumentosDialog open={documentosOpen} onOpenChange={setDocumentosOpen} opcoes={opcoes} />
      <RateioDialog lancamento={ratearDe} opcoes={opcoes} onClose={() => setRatearDe(null)} />
      <ConfirmarDialog lancamento={confirmar} onClose={() => setConfirmar(null)} contas={opcoes.contas} formas={opcoes.formas} diasRetencao={opcoes.diasRetencao} />
      <LancamentoDetalheDialog lancamento={detalhe} podeGerir onClose={() => setDetalhe(null)} />
      <CriarRegraDialog lancamento={regraDe} onClose={() => setRegraDe(null)} />
      {transferencias.dialogo}
      <CorrigirPagoDialog
        pago={corrigir}
        contas={opcoes.contas}
        formas={opcoes.formas}
        onClose={(salvou) => {
          setCorrigir(null);
          if (salvou) router.refresh();
        }}
      />
      <BarraSelecao
        total={alvosSelecao.length}
        itens={itensDoLote}
        onSelect={(item) => void executarLote(item)}
        onLimpar={selecao.limpar}
        substantivo={["lançamento", "lançamentos"]}
        progresso={lote.progresso}
      />
      {lote.portal}
      <LoteDialog
        open={loteOpen}
        onClose={() => setLoteOpen(false)}
        ids={alvosSelecao.map((a) => a.id)}
        contas={opcoes.contas}
        formas={opcoes.formas}
        onDone={() => {
          selecao.limpar();
          router.refresh();
        }}
      />
    </div>
  );

  function renderPorDia() {
    const fimDoDia = mostraSaldo ? saldo.saldoNoFimDoDia() : null;
    const out: React.ReactNode[] = [];
    let marcouHoje = false;
    for (const g of gruposDia) {
      if (!marcouHoje && g.dia >= hoje) {
        marcouHoje = true;
        if (g.dia !== hoje && out.length > 0) out.push(<MarcaHoje key="hoje" />);
      }
      const total = g.itens.reduce((s, l) => s + valorAssinado(l), 0);
      out.push(
        <div key={g.dia || "sem-data"}>
          <CabecalhoGrupo titulo={g.dia === hoje ? `Hoje · ${diaLongo(g.dia, hoje.slice(0, 4))}` : diaLongo(g.dia, hoje.slice(0, 4))} total={total} saldo={fimDoDia ? fimDoDia(g.dia) / 100 : undefined} hoje={g.dia === hoje} />
          {g.itens.map((l) => renderLinha(l))}
        </div>,
      );
    }
    return out;
  }

  // Função de renderização, NÃO componente: um componente definido aqui dentro vira um TIPO NOVO
  // a cada render do pai, e o React remonta todas as linhas — o que fecharia o menu de contexto
  // no instante em que a regra da seleção (estado do pai) roda ao abri-lo.
  function renderLinha(l: LivroCaixaItem) {
    const { item, sit } = metaDe(l);
    const tipo = item.tipo;
    const par = parcela(l.descricao) ?? parcelaPorId.get(l.id) ?? null;
    const transf = ehTransferencia(l, topoDe(l));
    const s = valorAssinado(l);
    const semArquivo = semComprovante(item, hoje);
    const menuProprio = itensDeLancamento({
      status: l.status,
      anexos: l.anexos.length,
      conciliado: l.conciliado,
      temCategoria: l.categoria != null,
      deTransferencia: l.transferenciaId != null,
      deAcessorio: l.acessorioDeId != null,
      temRateio: l.rateios.length > 0,
    });
    // Com a linha DENTRO de uma seleção de vários, o menu age sobre a seleção (regra 3 da ADR-0002).
    const menuItens = alvosSelecao.length > 1 && selecao.marcado(l.id) ? itensDoLote : menuProprio;
    // Botão rápido só quando o próprio menu oferece a baixa e ela não está desabilitada.
    const baixa = menuProprio.find((i): i is AcaoItemAcao => i.tipo === "acao" && i.id === ACAO_CONFIRMAR && !i.desabilitado);
    const contato = l.fornecedor?.nome ?? l.cliente?.nome ?? null;
    const quando =
      sit === "realizado" || sit === "conciliado"
        ? `${tipo === "receita" ? "Recebido" : "Pago"} ${diaCurto(diaIso(l.dataConfirmacao))}`
        : sit === "cancelado"
          ? null
          : l.vencimento
            ? `Vence ${diaCurto(diaIso(l.vencimento))}`
            : null;
    return (
      <LinhaComMenu
        key={l.id}
        itens={menuItens}
        onSelect={(i) => void aoSelecionarNaLinha(l, i)}
        aoAbrir={(aberto) => {
          if (aberto) selecao.aoAbrirMenu(l.id);
        }}
        render={
          <div
            className={cn(
              "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t px-3 py-2 text-sm hover:bg-muted/20 data-[popup-open]:bg-muted/30 md:grid-cols-[auto_minmax(0,1fr)_10rem_9rem_auto]",
              l.status === "cancelado" && "opacity-55",
            )}
          />
        }
      >
        <input
          type="checkbox"
          checked={selecao.marcado(l.id)}
          onChange={() => selecao.alternar(l.id)}
          className="size-4 pointer-coarse:size-5"
          aria-label={`Selecionar ${l.descricao}`}
        />
        <div className="min-w-0">
          <p className="flex min-w-0 items-center gap-1.5 font-medium">
            {transf && (
              <>
                <ArrowLeftRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="sr-only">Transferência:</span>
              </>
            )}
            <span className="truncate">{l.descricao}</span>
            {par && (
              <Badge variant="outline" className="shrink-0 px-1 py-0 text-[10px]">
                {par}
              </Badge>
            )}
            {l.anexos.length > 0 && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-xs text-muted-foreground" title={`${l.anexos.length} arquivo(s) anexado(s)`}>
                <Paperclip className="size-3" aria-hidden />
                <span className="sr-only">Anexos:</span>
                {l.anexos.length}
              </span>
            )}
            {semArquivo && (
              <span className="shrink-0 rounded-sm bg-warning/15 px-1 text-[10px] font-semibold text-warning-text" title={`Pago nos últimos ${JANELA_COMPROVANTE_DIAS} dias sem comprovante anexado`}>
                sem comprovante
              </span>
            )}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {[contato, topoDe(l), l.conta?.nome ?? (l.status === "confirmado" && !transf ? "sem conta" : null), l.projeto ? `${formatarCodigo(l.projeto.codigo)} ${l.projeto.nome}` : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {/* no celular a situação vem aqui; a partir de md ela tem coluna própria */}
          <p className={cn("text-xs md:hidden", COR_SITUACAO[sit])}>
            {rotuloSituacao(sit, tipo)}
            {quando && <span className="text-muted-foreground"> · {quando}</span>}
          </p>
          {l.tags.length > 0 && (
            <span className="flex flex-wrap gap-1 pt-0.5">
              {l.tags.slice(0, 4).map((t) => (
                <Badge key={t} variant="outline" className="px-1 py-0 text-[10px] text-muted-foreground">
                  {t}
                </Badge>
              ))}
            </span>
          )}
        </div>
        <div className="hidden text-xs md:block">
          <p className={cn("font-medium", COR_SITUACAO[sit])}>{rotuloSituacao(sit, tipo)}</p>
          {quando && <p className="text-muted-foreground">{quando}</p>}
        </div>
        <div className="col-start-3 row-start-1 flex items-center justify-end gap-1 md:col-start-auto md:row-start-auto">
          <span className={cn("font-mono tabular-nums", tipo === "receita" ? "text-success-text" : "")}>
            {s >= 0 ? "+" : "−"}
            {brl(Math.abs(s))}
          </span>
        </div>
        <div className="col-start-3 flex items-center justify-end gap-1 md:col-start-auto">
          {baixa && (
            <Button size="xs" variant="outline" onClick={() => setConfirmar(l)} aria-label={`${tipo === "receita" ? "Receber" : "Pagar"} ${l.descricao}`}>
              <Check aria-hidden /> {tipo === "receita" ? "Receber" : "Pagar"}
            </Button>
          )}
          <BotaoAcoes itens={menuItens} onSelect={(i) => void aoSelecionarNaLinha(l, i)} rotulo={`Ações de ${l.descricao}`} />
        </div>
      </LinhaComMenu>
    );
  }
}

function Kpi({ rotulo, valor, sinal, cor, destaque, nota }: { rotulo: string; valor: number; sinal?: string; cor?: string; destaque?: boolean; nota?: string }) {
  return (
    <div className={cn("bg-card px-4 py-3", destaque && "bg-muted/40")}>
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className={cn("font-mono text-lg font-semibold tabular-nums", cor, !cor && valor < 0 && "text-destructive-text")}>
        {sinal ? `${sinal} ` : ""}
        {brl(valor)}
      </p>
      {nota && <p className="text-[11px] text-muted-foreground">{nota}</p>}
    </div>
  );
}

function CabecalhoGrupo({ titulo, total, saldo, hoje }: { titulo: string; total: number; saldo?: number; hoje?: boolean }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-4 border-t bg-muted/30 px-3 py-1.5 text-xs first:border-t-0", hoje && "bg-primary/8")}>
      <span className="font-semibold first-letter:uppercase">{titulo}</span>
      <span className="flex gap-4 font-mono tabular-nums text-muted-foreground">
        <span>
          no dia <span className={total < 0 ? "text-destructive-text" : "text-success-text"}>{brl(total)}</span>
        </span>
        {saldo !== undefined && (
          <span>
            saldo <span className={cn("font-semibold", saldo < 0 ? "text-destructive-text" : "text-foreground")}>{brl(saldo)}</span>
          </span>
        )}
      </span>
    </div>
  );
}

function MarcaHoje() {
  return (
    <div className="flex items-center gap-2 border-t px-3 py-1 text-[11px] font-semibold text-primary" role="separator" aria-label="Hoje">
      <span className="h-px flex-1 bg-primary/50" />
      Hoje
      <span className="h-px flex-1 bg-primary/50" />
    </div>
  );
}

function Chip({ rotulo, onLimpar, destaque }: { rotulo: string; onLimpar: () => void; destaque?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border py-0.5 pr-0.5 pl-2.5", destaque ? "border-primary bg-primary/10" : "bg-muted/40")}>
      {rotulo}
      <button type="button" onClick={onLimpar} aria-label={`Tirar filtro ${rotulo}`} className={cn(FOCO, "grid size-6 place-items-center rounded-full hover:bg-muted pointer-coarse:size-8")}>
        <X className="size-3" aria-hidden />
      </button>
    </span>
  );
}

function DimSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { id: string; nome: string }[] }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v ?? NONE)}>
      <SelectTrigger size="sm" className="h-8 w-40" aria-label={label}>
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>{label}: todos</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.nome}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function LoteDialog({
  open, onClose, ids, contas, formas, onDone,
}: {
  open: boolean; onClose: () => void; ids: string[];
  contas: { id: string; nome: string }[]; formas: { id: string; nome: string }[]; onDone: () => void;
}) {
  const [pending, start] = useTransition();
  const hoje = diaDeSaoPaulo();
  const [contaId, setContaId] = useState(NONE);
  const [formaId, setFormaId] = useState(NONE);
  const [dataConf, setDataConf] = useState(hoje);

  function baixar() {
    start(async () => {
      const r = await baixarEmLote({
        ids,
        contaId: contaId === NONE ? "" : contaId,
        formaId: formaId === NONE ? "" : formaId,
        dataConfirmacao: dataConf,
      });
      if (r.ok) {
        toast.success(`${r.data.confirmados} confirmado(s)${r.data.ignorados ? `, ${r.data.ignorados} ignorado(s)` : ""}.`);
        onClose();
        onDone();
      } else toast.error(r.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Baixar {ids.length} lançamento(s)</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Conta bancária</Label>
              <Select value={contaId} onValueChange={(v) => setContaId(v ?? NONE)}>
                <SelectTrigger>
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>—</SelectItem>
                  {contas.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Forma</Label>
              <Select value={formaId} onValueChange={(v) => setFormaId(v ?? NONE)}>
                <SelectTrigger>
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>—</SelectItem>
                  {formas.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Data</Label>
            <Input type="date" value={dataConf} onChange={(e) => setDataConf(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={baixar} disabled={pending}>
            {pending ? "Processando…" : "Confirmar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
