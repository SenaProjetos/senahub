"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { diaDeSaoPaulo } from "@/lib/data";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { criarLancamento, editarLancamento } from "@/modules/financeiro/lancamentos/actions";
import { criarFornecedor } from "@/modules/financeiro/cadastros/actions";
import { sugerirPreenchimentoAoLancar } from "@/modules/financeiro/regras/actions";
import { analisarLeituraDocumento } from "@/modules/financeiro/leitura/actions";
import { lerTextoColado, mesclarLeituras } from "@/modules/financeiro/leitura/ler";
import { type CampoPreenchivel, type EstadoForm, preencherComLeitura } from "@/modules/financeiro/leitura/preencher";
import type { AnaliseLeitura } from "@/modules/financeiro/leitura/analise";
import type { Confianca, LeituraDocumento } from "@/modules/financeiro/leitura/tipos";
import type { OpcoesLancamento, LancamentoItem } from "@/modules/financeiro/lancamentos/queries";
import { formatarCodigo } from "@/modules/projetos/numbering";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputFormatado } from "@/components/ui/input-formatado";
import { useFieldErrors } from "@/lib/use-field-errors";
import { InputMoeda } from "@/components/ui/input-moeda";
import { Label } from "@/components/ui/label";
import { CollapsibleSection } from "@/components/ui/collapsible";
import { brl, cn, formatarData } from "@/lib/utils";
import { motivoChaveDoTipo, normalizarChaveNfe } from "@/modules/financeiro/lancamentos/baixa";
import {
  IMPOSTOS_RETIDOS,
  MOTIVO_IMPOSTO_SEGUE_NOTA,
  MOTIVO_RETENCAO_JA_REALIZADO,
  MOTIVO_RETENCAO_PAGA,
  MOTIVO_RETENCAO_RECORRENCIA,
  MOTIVO_RETENCAO_VALOR,
  ROTULO_IMPOSTO,
  motivoRetencoesInvalidas,
  normalizarRetencoes,
  totalRetido,
  type ImpostoRetido,
} from "@/modules/financeiro/lancamentos/retencoes";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { lerArquivo } from "./leitura/ler-arquivo";
import { anexarArquivo, cabeComoAnexo, MOTIVO_ANEXO_GRANDE } from "./leitura/anexar-arquivo";
import { type ArquivoNoPainel, PainelDocumento, SeloLido } from "./leitura/painel-documento";

const NONE = "__none";
/** Planejador: "padrão" grava nulo — despesa herda da categoria, receita fica Provável (D1). */
const PADRAO = "__padrao";
const PRIORIDADES = [
  ["p1", "P1 · não pode atrasar"],
  ["p2", "P2 · importante"],
  ["p3", "P3 · pode negociar"],
  ["p4", "P4 · adiável"],
] as const;
const CONFIANCAS = [
  ["confirmada_cliente", "Confirmada pelo cliente"],
  ["provavel", "Provável"],
  ["estimada", "Estimada"],
  ["incerta", "Incerta"],
] as const;
type PrioridadeForm = (typeof PRIORIDADES)[number][0];
type RetencoesForm = Record<ImpostoRetido, number | null>;
const RETENCOES_VAZIAS: RetencoesForm = { iss: null, irrf: null, inss: null, pis: null, cofins: null, csll: null };
const retencoesDoItem = (l: LancamentoItem): RetencoesForm => {
  const r = { ...RETENCOES_VAZIAS };
  for (const x of l.retencoes) r[x.imposto as ImpostoRetido] = x.valor;
  return r;
};

type ConfiancaForm = (typeof CONFIANCAS)[number][0];
type Preenchidos = Partial<Record<CampoPreenchivel, Confianca>>;

const MOTIVO_DUPLICADO = "Este documento parece já lançado: anexe o arquivo no existente ou confirme que é outro.";

function inputDate(d: string | Date | null | undefined): string {
  if (!d) return "";
  return new Date(d).toISOString().slice(0, 10);
}

const semNone = (v: string) => (v === NONE ? "" : v);

/** Sobe os arquivos e liga ao lançamento; devolve "nome (motivo)" dos que falharam. */
async function anexarArquivos(lancamentoId: string, files: File[]): Promise<string[]> {
  const falhas: string[] = [];
  for (const file of files) {
    const motivo = await anexarArquivo(lancamentoId, file);
    if (motivo) falhas.push(`${file.name} (${motivo})`);
  }
  return falhas;
}

let seqArquivo = 0;

export function LancamentoForm({
  open,
  onOpenChange,
  opcoes,
  tipoInicial = "despesa",
  editar = null,
  duplicarDe = null,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  opcoes: OpcoesLancamento;
  tipoInicial?: "receita" | "despesa";
  editar?: LancamentoItem | null;
  /** M10: pré-preenche como um lançamento NOVO (nunca edita o original) — data, nº documento e chave NF ficam em branco. */
  duplicarDe?: LancamentoItem | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const hoje = diaDeSaoPaulo();
  const modoEdicao = !!editar;

  const [tipo, setTipo] = useState<"receita" | "despesa">(tipoInicial);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState<number | null>(null);
  const [dataMov, setDataMov] = useState(hoje);
  const [dataTocada, setDataTocada] = useState(false);
  const [vencimento, setVencimento] = useState("");
  const [dataCompetencia, setDataCompetencia] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [centroId, setCentroId] = useState(NONE);
  const [projetoId, setProjetoId] = useState(NONE);
  const [fornecedorId, setFornecedorId] = useState(NONE);
  const [clienteId, setClienteId] = useState(NONE);
  const [observacao, setObservacao] = useState("");
  // M7: número do documento e chave da NF.
  const [numeroDocumento, setNumeroDocumento] = useState("");
  const [chaveNfe, setChaveNfe] = useState("");
  const fe = useFieldErrors({ chaveNfe: "lc-chave" });
  const [confirmado, setConfirmado] = useState(false);
  const [ocorrencias, setOcorrencias] = useState("1");
  const [prioridade, setPrioridade] = useState<string>(PADRAO);
  const [confianca, setConfianca] = useState<string>(PADRAO);
  const [caixinhaId, setCaixinhaId] = useState<string>(NONE);
  // Forma de pagamento (a regra M2 e a leitura também preenchem) e conta de quem já nasce pago.
  const [formaId, setFormaId] = useState(NONE);
  const [contaId, setContaId] = useState(NONE);
  // C4: retenções na nota, em reais, copiadas da nota.
  const [retencoes, setRetencoes] = useState<RetencoesForm>(RETENCOES_VAZIAS);

  // Leitura do documento (spec 2026-12-07): arquivos, o que foi lido e o que o cadastro disse.
  const [arquivos, setArquivos] = useState<ArquivoNoPainel[]>([]);
  const [leitura, setLeitura] = useState<LeituraDocumento | null>(null);
  const [analise, setAnalise] = useState<AnaliseLeitura | null>(null);
  const [avisosLeitura, setAvisosLeitura] = useState<string[]>([]);
  const [preenchidos, setPreenchidos] = useState<Preenchidos>({});
  const [erroColar, setErroColar] = useState<string | null>(null);
  const [duplicadoAceito, setDuplicadoAceito] = useState(false);
  const [cadastrandoContato, setCadastrandoContato] = useState(false);
  const [fornecedoresNovos, setFornecedoresNovos] = useState<{ id: string; nome: string }[]>([]);
  const leituras = useRef(new Map<string, LeituraDocumento>());
  /** Cada leitura nova invalida a anterior em voo (dois arquivos lidos ao mesmo tempo). */
  const rodada = useRef(0);
  /** Muda ao limpar o painel (fechou, salvou): leitura que termina depois disso não entra. */
  const sessao = useRef(0);
  const removidos = useRef(new Set<string>());

  const estado: EstadoForm = {
    tipo,
    descricao,
    valor,
    data: dataMov,
    dataTocada,
    vencimento,
    dataCompetencia,
    numeroDocumento,
    chaveNfe,
    contatoId: semNone(tipo === "despesa" ? fornecedorId : clienteId),
    formaId: semNone(formaId),
    categoriaId,
    confirmado,
    retencoes,
  };
  const estadoRef = useRef(estado);
  useEffect(() => {
    estadoRef.current = estado;
  });

  // Sincroniza o formulário quando abre para um novo alvo (edição carrega valores; criação reseta).
  const alvoKey = open ? (editar?.id ?? (duplicarDe ? `dup:${duplicarDe.id}` : "novo")) : "fechado";
  const [prevKey, setPrevKey] = useState(alvoKey);
  if (prevKey !== alvoKey) {
    setPrevKey(alvoKey);
    fe.limpar();
    limparLeitura();
    if (editar) {
      setTipo(editar.tipo);
      setDescricao(editar.descricao);
      setValor(Number(editar.valor));
      setDataMov(inputDate(editar.data) || hoje);
      setDataTocada(true);
      setVencimento(inputDate(editar.vencimento));
      setDataCompetencia(inputDate(editar.dataCompetencia));
      setCategoriaId(editar.categoriaId);
      setCentroId(editar.centroId ?? NONE);
      setProjetoId(editar.projetoId ?? NONE);
      setFornecedorId(editar.fornecedorId ?? NONE);
      setClienteId(editar.clienteId ?? NONE);
      setObservacao(editar.observacao ?? "");
      setNumeroDocumento(editar.numeroDocumento ?? "");
      setChaveNfe(editar.chaveNfe ?? "");
      setConfirmado(false);
      setOcorrencias("1");
      setPrioridade(editar.prioridade ?? PADRAO);
      setConfianca(editar.confianca ?? PADRAO);
      setCaixinhaId(editar.caixinhaId ?? NONE);
      setFormaId(NONE);
      setContaId(NONE);
      setRetencoes(retencoesDoItem(editar));
    } else if (duplicarDe) {
      // Mesma categoria/dimensões/valor do original; data vira hoje e nº documento/chave NF ficam em
      // branco (identificam UM documento — duplicar não deveria carregar a NF do original).
      setTipo(duplicarDe.tipo);
      setDescricao(duplicarDe.descricao);
      setValor(Number(duplicarDe.valor));
      setDataMov(hoje);
      setDataTocada(false);
      setVencimento("");
      setDataCompetencia("");
      setCategoriaId(duplicarDe.categoriaId);
      setCentroId(duplicarDe.centroId ?? NONE);
      setProjetoId(duplicarDe.projetoId ?? NONE);
      setFornecedorId(duplicarDe.fornecedorId ?? NONE);
      setClienteId(duplicarDe.clienteId ?? NONE);
      setObservacao(duplicarDe.observacao ?? "");
      setNumeroDocumento("");
      setChaveNfe("");
      setConfirmado(false);
      setOcorrencias("1");
      setPrioridade(duplicarDe.prioridade ?? PADRAO);
      setConfianca(duplicarDe.confianca ?? PADRAO);
      setCaixinhaId(duplicarDe.caixinhaId ?? NONE);
      setFormaId(NONE);
      setContaId(NONE);
      // A retenção é de UMA nota: o duplicado nasce sem (a nota nova traz a dela).
      setRetencoes(RETENCOES_VAZIAS);
    } else if (open) {
      reset();
      setTipo(tipoInicial);
    }
  }

  const categoriasFiltradas = opcoes.categorias.filter((c) => c.tipo === tipo);
  const fornecedores = [...opcoes.fornecedores, ...fornecedoresNovos.filter((n) => !opcoes.fornecedores.some((f) => f.id === n.id))];

  function limparLeitura() {
    leituras.current = new Map();
    removidos.current = new Set();
    rodada.current++;
    sessao.current++;
    setArquivos([]);
    setLeitura(null);
    setAnalise(null);
    setAvisosLeitura([]);
    setPreenchidos({});
    setErroColar(null);
    setDuplicadoAceito(false);
    setCadastrandoContato(false);
  }

  function reset() {
    setDescricao("");
    setValor(null);
    setDataMov(diaDeSaoPaulo());
    setDataTocada(false);
    setVencimento("");
    setDataCompetencia("");
    setCategoriaId("");
    setCentroId(NONE);
    setProjetoId(NONE);
    setFornecedorId(NONE);
    setClienteId(NONE);
    setObservacao("");
    setNumeroDocumento("");
    setChaveNfe("");
    setConfirmado(false);
    setOcorrencias("1");
    setPrioridade(PADRAO);
    setConfianca(PADRAO);
    setCaixinhaId(NONE);
    setFormaId(NONE);
    setContaId(NONE);
    setRetencoes(RETENCOES_VAZIAS);
    limparLeitura();
  }

  // C4: onde a seção aparece e se dá para mexer. A conta do imposto, produção e transferência não levam retenção.
  const ehImpostoRetido = !!editar?.retencaoDeId;
  const mostraRetencoes = !ehImpostoRetido && !editar?.pagamentoProjetistaId && !editar?.transferenciaId && !editar?.cartaoId;
  const retencoesTravadas = editar?.status === "confirmado" ? MOTIVO_RETENCAO_PAGA : null;
  const listaRetencoes = normalizarRetencoes(IMPOSTOS_RETIDOS.map((imposto) => ({ imposto, valor: retencoes[imposto] ?? 0 })));
  const retidoCentavos = totalRetido(listaRetencoes);
  const valorCentavos = Math.round((valor ?? 0) * 100);
  const erroRetencoes =
    !mostraRetencoes || retencoesTravadas
      ? null
      : retidoCentavos > 0 && !modoEdicao && Number(ocorrencias) > 1
        ? MOTIVO_RETENCAO_RECORRENCIA
        : valor != null
          ? motivoRetencoesInvalidas(valorCentavos, listaRetencoes)
          : null;

  // Só o que ainda vai acontecer tem prioridade/confiança: realizado e cancelado não mexem nelas.
  const mostraPlanejador = !confirmado && (!editar || (editar.status !== "confirmado" && editar.status !== "cancelado"));
  const planejador = mostraPlanejador
    ? {
        prioridade: tipo === "despesa" && prioridade !== PADRAO ? (prioridade as PrioridadeForm) : null,
        confianca: tipo === "receita" && confianca !== PADRAO ? (confianca as ConfiancaForm) : null,
        caixinhaId: tipo === "despesa" && caixinhaId !== NONE ? caixinhaId : null,
      }
    : {};
  const mostraPainel = !modoEdicao;
  const jaRealizado = confirmado && retidoCentavos === 0;
  const duplicadoPendente = !!analise?.duplicados.length && !duplicadoAceito;

  /**
   * M2: ao sair da descrição de um lançamento NOVO, a primeira regra que casa preenche o que ainda está
   * vazio (nunca troca o que a pessoa escolheu) e o formulário avisa o que foi preenchido.
   */
  async function sugerirPelaDescricao(e: EstadoForm) {
    if (modoEdicao || e.descricao.trim().length < 2) return;
    const r = await sugerirPreenchimentoAoLancar({
      descricao: e.descricao,
      tipo: e.tipo,
      valor: e.valor ?? 0,
      categoriaId: e.categoriaId,
      centroId: semNone(centroId),
      projetoId: semNone(projetoId),
      fornecedorId: e.tipo === "despesa" ? e.contatoId : "",
      clienteId: e.tipo === "receita" ? e.contatoId : "",
      formaId: e.formaId,
      tags: [],
    });
    if (!r.ok || !r.data.sugestao) return;
    const { preenche, rotulo } = r.data.sugestao;
    // A categoria só vale se for do tipo escolhido (regra de entrada serve a receita e vice-versa).
    const categoriaOk = preenche.categoriaId && opcoes.categorias.some((c) => c.id === preenche.categoriaId && c.tipo === e.tipo);
    let preencheu = false;
    if (categoriaOk && preenche.categoriaId) { setCategoriaId(preenche.categoriaId); preencheu = true; }
    if (preenche.centroId) { setCentroId(preenche.centroId); preencheu = true; }
    if (preenche.projetoId) { setProjetoId(preenche.projetoId); preencheu = true; }
    if (preenche.fornecedorId) { setFornecedorId(preenche.fornecedorId); preencheu = true; }
    if (preenche.clienteId) { setClienteId(preenche.clienteId); preencheu = true; }
    if (preenche.formaId) { setFormaId(preenche.formaId); preencheu = true; }
    if (preencheu) toast.info(`Uma regra preencheu ${rotulo}. Você pode trocar.`);
  }

  // ---------------------------------------------------------------- leitura do documento

  function aplicar(patch: Partial<EstadoForm>) {
    const tipoFinal = patch.tipo ?? estadoRef.current.tipo;
    if (patch.tipo) {
      setTipo(patch.tipo);
      setCategoriaId("");
    }
    if (patch.valor !== undefined) setValor(patch.valor);
    if (patch.descricao !== undefined) setDescricao(patch.descricao);
    if (patch.data !== undefined) setDataMov(patch.data);
    if (patch.vencimento !== undefined) setVencimento(patch.vencimento);
    if (patch.dataCompetencia !== undefined) setDataCompetencia(patch.dataCompetencia);
    if (patch.numeroDocumento !== undefined) setNumeroDocumento(patch.numeroDocumento);
    if (patch.chaveNfe !== undefined) setChaveNfe(patch.chaveNfe);
    if (patch.contatoId) (tipoFinal === "despesa" ? setFornecedorId : setClienteId)(patch.contatoId);
    if (patch.formaId) setFormaId(patch.formaId);
    if (patch.confirmado !== undefined) setConfirmado(patch.confirmado);
    if (patch.retencoes) setRetencoes(patch.retencoes);
  }

  /** Junta tudo o que foi lido, pergunta ao cadastro e preenche o que está vazio. */
  async function reprocessar() {
    const minha = ++rodada.current;
    const junta = mesclarLeituras([...leituras.current.values()]);
    setLeitura(junta);
    if (!junta) {
      setAnalise(null);
      setAvisosLeitura([]);
      return;
    }
    const e = estadoRef.current;
    const r = await analisarLeituraDocumento({
      tipo: e.tipo,
      valor: junta.valor?.valor ?? null,
      vencimento: junta.vencimento?.valor ?? null,
      numeroDocumento: junta.numeroDocumento?.valor ?? null,
      chaveNfe: junta.chaveNfe?.valor ?? null,
      emitente: junta.emitente?.valor ?? null,
      destinatario: junta.destinatario?.valor ?? null,
      documentosVistos: (junta.documentosVistos ?? []).slice(0, 20),
      forma: junta.forma?.valor ?? null,
    }).catch(() => ({ ok: false as const, error: "" }));
    if (minha !== rodada.current) return;
    const a = r.ok ? r.data : null;
    // Sem a análise não há aviso de duplicado nem fornecedor achado: fica escrito no painel, não num toast que some.
    const semChecagem = r.ok ? [] : ["Não consegui checar se já foi lançado nem o cadastro. Confira antes de salvar."];
    setAnalise(a);
    const atual = estadoRef.current;
    const p = preencherComLeitura(atual, junta, a, diaDeSaoPaulo());
    aplicar(p.patch);
    setPreenchidos((antes) => ({ ...antes, ...p.preenchidos }));
    setAvisosLeitura([...new Set([...semChecagem, ...junta.notas, ...p.avisos])]);
    // A descrição nova (ou o contato achado) pode casar com uma regra de preenchimento (M2).
    if (p.patch.descricao || p.patch.contatoId) void sugerirPelaDescricao({ ...atual, ...p.patch });
  }

  function adicionarArquivos(todos: File[]) {
    const grandes = todos.filter((f) => !cabeComoAnexo(f));
    if (grandes.length) toast.error(`${MOTIVO_ANEXO_GRANDE} Ficou de fora: ${grandes.map((f) => f.name).join(", ")}.`);
    const files = todos.filter(cabeComoAnexo);
    if (!files.length) return;
    const novos: ArquivoNoPainel[] = files.map((file) => ({ id: `a${++seqArquivo}`, file, estado: "lendo" }));
    setArquivos((a) => [...a, ...novos]);
    const minhaSessao = sessao.current;
    // Um de cada vez: o OCR usa um worker só, e a ordem de chegada é a ordem da lista.
    void (async () => {
      for (const n of novos) {
        const res = await lerArquivo(n.file, hoje, (etapa, fracao) =>
          setArquivos((lista) => lista.map((x) => (x.id === n.id ? { ...x, etapa, fracao } : x))),
        );
        if (minhaSessao !== sessao.current) return;
        setArquivos((lista) =>
          lista.map((x) => (x.id === n.id ? (res.ok ? { ...x, estado: "lido", leitura: res.leitura } : { ...x, estado: "falhou", motivo: res.motivo }) : x)),
        );
        // Tirado da lista enquanto lia: não entra.
        if (res.ok && !removidos.current.has(n.id)) {
          leituras.current.set(n.id, res.leitura);
          await reprocessar();
        }
      }
    })();
  }

  function removerArquivo(id: string) {
    setArquivos((a) => a.filter((x) => x.id !== id));
    removidos.current.add(id);
    if (leituras.current.delete(id)) void reprocessar();
  }

  function colar(texto: string) {
    const r = lerTextoColado(texto, hoje);
    if (!r.ok) {
      setErroColar(r.motivo);
      return;
    }
    setErroColar(null);
    leituras.current.set(`colado:${leituras.current.size}:${Date.now()}`, r.leitura);
    void reprocessar();
  }

  async function cadastrarContato() {
    const novo = analise?.contatoNovo;
    if (!novo?.nome) return;
    setCadastrandoContato(true);
    const r = await criarFornecedor({
      tipo: novo.documento.length === 11 ? "PF" : "PJ",
      nome: novo.nome,
      documento: novo.documento,
      email: "",
      telefone: "",
    });
    setCadastrandoContato(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setFornecedoresNovos((l) => [...l, { id: r.data.id, nome: novo.nome! }]);
    setFornecedorId(r.data.id);
    setPreenchidos((p) => ({ ...p, contato: "exato" }));
    setAnalise((a) => (a ? { ...a, contatoNovo: null, contato: { tipo: "fornecedor", id: r.data.id, nome: novo.nome! } } : a));
    toast.success(`Fornecedor ${novo.nome} cadastrado.`);
  }

  function anexarNoExistente(lancamentoId: string) {
    const files = arquivos.map((a) => a.file);
    start(async () => {
      const falhas = await anexarArquivos(lancamentoId, files);
      if (falhas.length) {
        // Fica aberto, com o que foi lido, para tentar de novo ou criar à mão.
        toast.error(`Não foi possível anexar: ${falhas.join(", ")}.`);
        return;
      }
      toast.success(files.length > 1 ? "Arquivos anexados ao lançamento existente." : "Arquivo anexado ao lançamento existente.");
      reset();
      onOpenChange(false);
      router.refresh();
    });
  }

  // ---------------------------------------------------------------- salvar

  function salvar(eOutro = false) {
    if (!descricao || valor === null || !categoriaId) {
      toast.error("Preencha descrição, valor e categoria.");
      return;
    }
    if (erroRetencoes) {
      toast.error(erroRetencoes);
      return;
    }
    if (!modoEdicao && duplicadoPendente) {
      toast.error(MOTIVO_DUPLICADO);
      return;
    }
    // Mesma regra do servidor: conta a receber leva a chave da NFS-e (a chave já gravada e não mexida passa).
    const chaveMexida = !editar || normalizarChaveNfe(chaveNfe) !== (editar.chaveNfe ?? "");
    const chaveRuim = chaveMexida ? motivoChaveDoTipo(tipo, chaveNfe) : null;
    if (chaveRuim) {
      fe.definir("chaveNfe", chaveRuim);
      return;
    }
    // Ausente = não mexe: conta paga não manda (o servidor recusaria), e quem não leva retenção também não.
    const retencoesEnviadas =
      mostraRetencoes && !retencoesTravadas ? listaRetencoes.map((r) => ({ imposto: r.imposto, valor: r.valorCentavos / 100 })) : undefined;
    start(async () => {
      if (modoEdicao && editar) {
        const r = await editarLancamento({
          id: editar.id,
          descricao,
          valor,
          data: dataMov,
          vencimento: vencimento || "",
          dataCompetencia: dataCompetencia || "",
          categoriaId,
          centroId: semNone(centroId),
          projetoId: semNone(projetoId),
          fornecedorId: semNone(fornecedorId),
          clienteId: semNone(clienteId),
          observacao,
          numeroDocumento,
          chaveNfe,
          retencoes: retencoesEnviadas,
          ...planejador,
        });
        if (r.ok) {
          toast.success(r.data.aguardandoAprovacao ? "Lançamento atualizado: o novo valor foi para aprovação." : "Lançamento atualizado.");
          onOpenChange(false);
          router.refresh();
        } else if (!fe.registrar(r)) toast.error(r.error);
        return;
      }
      const r = await criarLancamento({
        tipo,
        descricao,
        valor,
        data: dataMov,
        vencimento: vencimento || "",
        dataCompetencia: dataCompetencia || "",
        categoriaId,
        centroId: semNone(centroId),
        projetoId: semNone(projetoId),
        fornecedorId: tipo === "despesa" ? semNone(fornecedorId) : "",
        clienteId: tipo === "receita" ? semNone(clienteId) : "",
        observacao,
        numeroDocumento,
        chaveNfe,
        retencoes: retencoesEnviadas,
        confirmado: jaRealizado,
        contaId: jaRealizado ? semNone(contaId) : "",
        formaId: semNone(formaId),
        ocorrencias: Number(ocorrencias) || 1,
        ...planejador,
      });
      if (!r.ok) {
        if (!fe.registrar(r)) toast.error(r.error);
        return;
      }
      toast.success(r.data.ocorrencias > 1 ? `${r.data.ocorrencias} lançamentos criados.` : "Lançamento criado.");
      // O arquivo de onde os dados vieram vira anexo (na 1ª ocorrência, se repetiu).
      const files = arquivos.map((a) => a.file);
      if (files.length && r.data.id) {
        const falhas = await anexarArquivos(r.data.id, files);
        if (falhas.length) toast.warning(`O lançamento foi criado, mas não foi possível anexar: ${falhas.join("; ")}. Anexe pelo detalhe.`, { duration: 12000 });
      }
      // Decisão #12: a cobrança assumiu a parcela do contrato por entrega, e a previsão saiu do caixa.
      if (r.data.previsaoCasada) {
        toast.info(`Casado com a previsão do cronograma: ${r.data.previsaoCasada}. A previsão saiu do caixa para não contar duas vezes.`);
      } else if (r.data.avisoPrevisao) {
        // Duplicidade possível: melhor dizer agora, com a tela aberta, que deixar duas linhas somando.
        toast.warning(r.data.avisoPrevisao, { duration: 12000 });
      }
      const tipoAtual = tipo;
      reset();
      router.refresh();
      if (eOutro) setTipo(tipoAtual);
      else onOpenChange(false);
    });
  }

  const contatoNome =
    tipo === "despesa"
      ? fornecedores.find((f) => f.id === fornecedorId)?.nome
      : opcoes.clientes.find((c) => c.id === clienteId)?.nome;
  const resumo = [
    tipo === "despesa" ? "Despesa" : "Receita",
    valor != null ? brl(valor) : null,
    jaRealizado ? `pago em ${formatarData(dataMov)}` : vencimento ? `vence ${formatarData(vencimento)}` : null,
    contatoNome ?? null,
    Number(ocorrencias) > 1 && !modoEdicao ? `${ocorrencias}× por mês` : null,
  ].filter(Boolean);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(mostraPainel ? "sm:max-w-3xl lg:max-w-[min(1240px,calc(100%-2rem))]" : "sm:max-w-3xl")}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !pending) {
            e.preventDefault();
            salvar(false);
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{modoEdicao ? "Editar lançamento" : duplicarDe ? "Duplicar lançamento" : "Novo lançamento"}</DialogTitle>
          <DialogDescription>
            {modoEdicao
              ? "Altere os dados do lançamento."
              : "Leia um boleto, nota ou comprovante para preencher, ou digite. Confira antes de salvar."}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className={cn("grid gap-5 pb-1", mostraPainel && "lg:grid-cols-[320px_minmax(0,1fr)]")}>
            {mostraPainel && (
              <PainelDocumento
                arquivos={arquivos}
                leitura={leitura}
                analise={analise}
                avisos={avisosLeitura}
                erroColar={erroColar}
                duplicadoAceito={duplicadoAceito}
                cadastrandoContato={cadastrandoContato}
                tipo={tipo}
                onAdicionar={adicionarArquivos}
                onRemover={removerArquivo}
                onColar={colar}
                onCadastrarContato={() => void cadastrarContato()}
                onAnexarNoExistente={anexarNoExistente}
                onAceitarDuplicado={() => setDuplicadoAceito(true)}
              />
            )}

            <div className="min-w-0 space-y-4">
              <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-[repeat(4,minmax(0,1fr))]">
                <div className="space-y-1.5">
                  <Label id="lf-tipo-rotulo">
                    Tipo
                    <SeloLido c={preenchidos.tipo} />
                  </Label>
                  <div role="group" aria-labelledby="lf-tipo-rotulo" className="grid grid-cols-2 gap-1 rounded-md border p-0.5">
                    {(["despesa", "receita"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        disabled={modoEdicao}
                        aria-pressed={tipo === t}
                        onClick={() => {
                          if (tipo === t) return;
                          setTipo(t);
                          setCategoriaId("");
                        }}
                        className={cn(
                          "h-7 rounded-sm text-[13px] font-medium transition-colors pointer-coarse:h-9 disabled:cursor-not-allowed disabled:opacity-60",
                          tipo === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                        )}
                      >
                        {t === "despesa" ? "Despesa" : "Receita"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lf-valor">
                    {retidoCentavos > 0 ? "Valor da nota (R$)" : "Valor (R$)"}
                    <SeloLido c={preenchidos.valor} />
                  </Label>
                  <InputMoeda
                    id="lf-valor"
                    value={valor}
                    onChange={setValor}
                    disabled={ehImpostoRetido}
                    title={ehImpostoRetido ? MOTIVO_RETENCAO_VALOR : undefined}
                    aria-describedby={ehImpostoRetido ? "lf-valor-motivo" : undefined}
                  />
                  {ehImpostoRetido && (
                    <p id="lf-valor-motivo" className="text-xs text-muted-foreground">
                      {MOTIVO_RETENCAO_VALOR}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lf-vencimento">
                    Vencimento
                    <SeloLido c={preenchidos.vencimento} />
                  </Label>
                  <Input id="lf-vencimento" type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lf-data">
                    {jaRealizado ? "Pago em" : "Data"}
                    <SeloLido c={preenchidos.data} />
                  </Label>
                  <Input
                    id="lf-data"
                    type="date"
                    value={dataMov}
                    disabled={ehImpostoRetido}
                    title={ehImpostoRetido ? MOTIVO_IMPOSTO_SEGUE_NOTA : undefined}
                    onChange={(e) => {
                      setDataMov(e.target.value);
                      setDataTocada(true);
                    }}
                  />
                </div>
              </div>
              {ehImpostoRetido && (
                <p className="rounded-sm border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">{MOTIVO_IMPOSTO_SEGUE_NOTA}</p>
              )}

              <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-[repeat(4,minmax(0,1fr))]">
                <div className="space-y-1.5 sm:col-span-2 xl:col-span-3">
                  <Label htmlFor="lf-descricao">
                    Descrição
                    <SeloLido c={preenchidos.descricao} />
                  </Label>
                  <Input id="lf-descricao" value={descricao} onChange={(e) => setDescricao(e.target.value)} onBlur={() => void sugerirPelaDescricao(estado)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lc-numdoc">
                    Nº do documento
                    <SeloLido c={preenchidos.numeroDocumento} />
                  </Label>
                  <Input id="lc-numdoc" value={numeroDocumento} maxLength={60} placeholder="Boleto, NF, recibo" onChange={(e) => setNumeroDocumento(e.target.value)} />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="lf-contato">
                    {tipo === "despesa" ? "Fornecedor" : "Cliente"}
                    <SeloLido c={preenchidos.contato} />
                  </Label>
                  {tipo === "despesa" ? (
                    <Select value={fornecedorId} onValueChange={(v) => setFornecedorId(v ?? NONE)}>
                      <SelectTrigger id="lf-contato" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>—</SelectItem>
                        {fornecedores.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Select value={clienteId} onValueChange={(v) => setClienteId(v ?? NONE)}>
                      <SelectTrigger id="lf-contato" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>—</SelectItem>
                        {opcoes.clientes.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="lf-categoria">Categoria</Label>
                  <Select value={categoriaId} disabled={ehImpostoRetido} onValueChange={(v) => setCategoriaId(v ?? "")}>
                    <SelectTrigger id="lf-categoria" className="w-full">
                      <SelectValue placeholder="Selecione…" />
                    </SelectTrigger>
                    <SelectContent>
                      {categoriasFiltradas.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.codigo} · {c.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="lf-centro">Centro de custo</Label>
                  <Select value={centroId} onValueChange={(v) => setCentroId(v ?? NONE)}>
                    <SelectTrigger id="lf-centro" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>—</SelectItem>
                      {opcoes.centros.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lf-projeto">Projeto</Label>
                  <Select value={projetoId} onValueChange={(v) => setProjetoId(v ?? NONE)}>
                    <SelectTrigger id="lf-projeto" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>—</SelectItem>
                      {opcoes.projetos.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {formatarCodigo(p.codigo)} · {p.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {!modoEdicao && (
                  <div className="space-y-1.5">
                    <Label htmlFor="lf-forma">
                      Forma de pagamento
                      <SeloLido c={preenchidos.forma} />
                    </Label>
                    <Select value={formaId} onValueChange={(v) => setFormaId(v ?? NONE)}>
                      <SelectTrigger id="lf-forma" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>—</SelectItem>
                        {opcoes.formas.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="lf-competencia">
                    Competência
                    <SeloLido c={preenchidos.dataCompetencia} />
                  </Label>
                  {/* Issue #4 do plano de Guias de uso: este campo só é lido pelo comparativo de
                      Relatórios (seletor Caixa/Competência) — todo o resto do Financeiro (painel, fluxo
                      de caixa, DFC, balanço, série mensal, rentabilidade) usa a data de confirmação. */}
                  <Input
                    id="lf-competencia"
                    type="date"
                    value={dataCompetencia}
                    disabled={ehImpostoRetido}
                    title={ehImpostoRetido ? MOTIVO_IMPOSTO_SEGUE_NOTA : "Opcional. Usada só no comparativo Caixa/Competência em Relatórios."}
                    aria-describedby="lf-competencia-dica"
                    onChange={(e) => setDataCompetencia(e.target.value)}
                  />
                  <p id="lf-competencia-dica" className="text-[11px] text-muted-foreground">
                    Opcional · só o comparativo Caixa/Competência usa.
                  </p>
                </div>
              </div>

              {!modoEdicao && (
                <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-[repeat(4,minmax(0,1fr))]">
                  <div className="space-y-1.5">
                    <Label htmlFor="lf-repetir">Repetir (meses)</Label>
                    <Input id="lf-repetir" type="number" min={1} max={60} value={ocorrencias} onChange={(e) => setOcorrencias(e.target.value)} />
                  </div>
                  <div className="space-y-1 pt-0 sm:pt-6">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={jaRealizado}
                        disabled={retidoCentavos > 0}
                        aria-describedby={retidoCentavos > 0 ? "lf-realizado-motivo" : undefined}
                        onChange={(e) => setConfirmado(e.target.checked)}
                      />
                      {tipo === "despesa" ? "Já pago" : "Já recebido"}
                      <SeloLido c={preenchidos.confirmado} />
                    </label>
                    {retidoCentavos > 0 && (
                      <p id="lf-realizado-motivo" className="text-xs text-muted-foreground">
                        {MOTIVO_RETENCAO_JA_REALIZADO}
                      </p>
                    )}
                  </div>
                  {jaRealizado && (
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="lf-conta">Conta</Label>
                      <Select value={contaId} onValueChange={(v) => setContaId(v ?? NONE)}>
                        <SelectTrigger id="lf-conta" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>Sem conta (fora do saldo das contas)</SelectItem>
                          {opcoes.contas.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.nome}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
                <div className="space-y-1.5">
                  <Label htmlFor="lc-chave">
                    Chave de acesso da nota (opcional)
                    <SeloLido c={preenchidos.chaveNfe} />
                  </Label>
                  <InputFormatado
                    id="lc-chave"
                    tipo="chaveNfe"
                    value={chaveNfe}
                    erro={fe.erros.chaveNfe}
                    onChange={(v) => {
                      fe.limpar("chaveNfe");
                      setChaveNfe(v);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lf-obs">Observação</Label>
                  <Input id="lf-obs" value={observacao} onChange={(e) => setObservacao(e.target.value)} />
                </div>
              </div>

              {mostraPlanejador && renderPlanejador()}
              {mostraRetencoes && renderRetencoes()}
              {erroRetencoes && (
                <p role="alert" className="text-[13px] font-medium text-destructive-text">
                  {erroRetencoes}
                </p>
              )}
            </div>
          </div>
        </DialogBody>

        <DialogFooter className="sm:items-center">
          <p className="mr-auto hidden min-w-0 truncate text-xs text-muted-foreground sm:block" aria-live="polite">
            {resumo.join(" · ")}
          </p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          {!modoEdicao && (
            <Button variant="secondary" onClick={() => salvar(true)} disabled={pending || !!erroRetencoes}>
              Salvar e criar outro
            </Button>
          )}
          <Button onClick={() => salvar(false)} disabled={pending || !!erroRetencoes} title="Ctrl+Enter">
            {pending ? "Salvando…" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  function renderPlanejador() {
    const despesa = tipo === "despesa";
    const escolhido = despesa
      ? [prioridade !== PADRAO ? PRIORIDADES.find(([v]) => v === prioridade)?.[1] : null, caixinhaId !== NONE ? opcoes.caixinhas.find((c) => c.id === caixinhaId)?.nome : null]
      : [confianca !== PADRAO ? CONFIANCAS.find(([v]) => v === confianca)?.[1] : null];
    const texto = escolhido.filter(Boolean).join(" · ");
    return (
      <CollapsibleSection titulo="Planejamento de caixa" defaultOpen={!!texto} resumo={texto ? <span className="text-xs">{texto}</span> : undefined}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 p-3 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
          {despesa ? (
            <div className="space-y-1.5">
              <Label htmlFor="lf-prioridade">Prioridade no planejador</Label>
              <Select value={prioridade} onValueChange={(v) => setPrioridade(v ?? PADRAO)}>
                <SelectTrigger id="lf-prioridade" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={PADRAO}>A da categoria</SelectItem>
                  {PRIORIDADES.map(([v, r]) => (
                    <SelectItem key={v} value={v}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="lf-confianca">Confiança no recebimento</Label>
              <Select value={confianca} onValueChange={(v) => setConfianca(v ?? PADRAO)}>
                <SelectTrigger id="lf-confianca" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={PADRAO}>Padrão (provável)</SelectItem>
                  {CONFIANCAS.map(([v, r]) => (
                    <SelectItem key={v} value={v}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Confirmada pelo cliente não quer dizer recebida: o recebimento é a baixa.</p>
            </div>
          )}
          {despesa && opcoes.caixinhas.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="lf-caixinha">Paga pela caixinha</Label>
              <Select value={caixinhaId} onValueChange={(v) => setCaixinhaId(v ?? NONE)}>
                <SelectTrigger id="lf-caixinha" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Nenhuma</SelectItem>
                  {opcoes.caixinhas.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Ao pagar, o valor sai do reservado da caixinha, não do dinheiro livre.</p>
            </div>
          )}
        </div>
      </CollapsibleSection>
    );
  }

  /** Mock C4 "Conta a pagar com retenção": recolhida por padrão, abre sozinha quando a conta já tem retenção. */
  function renderRetencoes() {
    const despesa = tipo === "despesa";
    return (
      <CollapsibleSection
        key={preenchidos.retencoes ? "ret-lida" : "ret"}
        titulo="Retenções na nota"
        defaultOpen={retidoCentavos > 0}
        resumo={
          retidoCentavos > 0 ? (
            <span className="font-mono text-xs">
              {brl(retidoCentavos / 100)} retidos
              <SeloLido c={preenchidos.retencoes} />
            </span>
          ) : undefined
        }
      >
        <div className="space-y-3 p-3">
          <p className="text-xs text-muted-foreground">
            Copie os valores que a nota traz, em reais.{" "}
            {despesa
              ? "Quem paga a nota retém o imposto e recolhe ao governo: o fornecedor recebe o líquido."
              : "O cliente retém o imposto e recolhe: a empresa recebe o líquido, e o contador compensa o retido no DAS."}
          </p>
          {retencoesTravadas && <p className="text-xs font-medium text-muted-foreground">{retencoesTravadas}</p>}
          <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))] xl:grid-cols-[repeat(6,minmax(0,1fr))]">
            {IMPOSTOS_RETIDOS.map((imposto) => (
              <div key={imposto} className="space-y-1.5">
                <Label htmlFor={`lf-ret-${imposto}`}>{ROTULO_IMPOSTO[imposto]}</Label>
                <InputMoeda
                  id={`lf-ret-${imposto}`}
                  value={retencoes[imposto]}
                  disabled={!!retencoesTravadas}
                  onChange={(v) => setRetencoes((r) => ({ ...r, [imposto]: v }))}
                />
              </div>
            ))}
          </div>
          {retidoCentavos > 0 && valor != null && (
            <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 rounded-sm border bg-muted/30 px-3 py-2 text-[13px]" aria-live="polite">
              <dt>Valor da nota</dt>
              <dd className="text-right font-mono tabular-nums">{brl(valor)}</dd>
              <dt className="text-muted-foreground">− retido</dt>
              <dd className="text-right font-mono tabular-nums text-muted-foreground">{brl(retidoCentavos / 100)}</dd>
              <dt className="border-t pt-0.5 font-semibold">{despesa ? "Pago ao fornecedor" : "Recebido do cliente"}</dt>
              <dd className="border-t pt-0.5 text-right font-mono font-semibold tabular-nums">{brl((valorCentavos - retidoCentavos) / 100)}</dd>
            </dl>
          )}
        </div>
      </CollapsibleSection>
    );
  }
}
