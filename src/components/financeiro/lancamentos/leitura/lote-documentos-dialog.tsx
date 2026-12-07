"use client";

import { useRef, useState } from "react";
import { AlertTriangle, FileText, Loader2, Paperclip, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputMoeda } from "@/components/ui/input-moeda";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLote } from "@/components/ui/use-lote";
import { diaDeSaoPaulo } from "@/lib/data";
import { brl, cn } from "@/lib/utils";
import { CAMPOS } from "@/lib/campos";
import { criarLancamento } from "@/modules/financeiro/lancamentos/actions";
import { criarFornecedor } from "@/modules/financeiro/cadastros/actions";
import { sugerirPreenchimentoAoLancar } from "@/modules/financeiro/regras/actions";
import { analisarLeituraDocumento } from "@/modules/financeiro/leitura/actions";
import { type EstadoForm, preencherComLeitura } from "@/modules/financeiro/leitura/preencher";
import type { AnaliseLeitura } from "@/modules/financeiro/leitura/analise";
import type { LeituraDocumento } from "@/modules/financeiro/leitura/tipos";
import { IMPOSTOS_RETIDOS, MOTIVO_RETENCAO_JA_REALIZADO, normalizarRetencoes, totalRetido, type ImpostoRetido } from "@/modules/financeiro/lancamentos/retencoes";
import type { OpcoesLancamento } from "@/modules/financeiro/lancamentos/queries";
import { ACEITA_ARQUIVO, lerArquivo } from "./ler-arquivo";
import { anexarArquivo, cabeComoAnexo, MOTIVO_ANEXO_GRANDE } from "./anexar-arquivo";

/**
 * "Lançar vários documentos" (spec 2026-12-07): até 20 arquivos, cada um vira uma linha lida e pré-preenchida. Nada
 * entra sem a pessoa marcar "Conferido" na linha; o lote repete `criarLancamento` (mesmas regras do formulário) e
 * anexa o arquivo de cada linha.
 */

const LIMITE = 20;
const NONE = "__none";
type Lado = "receita" | "despesa";

type Linha = {
  id: string;
  file: File;
  estado: "lendo" | "pronto" | "falhou";
  etapa?: string;
  fracao?: number | null;
  motivo?: string;
  leitura?: LeituraDocumento;
  analise?: AnaliseLeitura | null;
  descricao: string;
  valor: number | null;
  vencimento: string;
  data: string;
  confirmado: boolean;
  numeroDocumento: string;
  chaveNfe: string;
  dataCompetencia: string;
  contatoId: string;
  categoriaId: string;
  formaId: string;
  retencoes: Record<ImpostoRetido, number | null>;
  avisos: string[];
  conferido: boolean;
};

const RETENCOES_VAZIAS: Record<ImpostoRetido, number | null> = { iss: null, irrf: null, inss: null, pis: null, cofins: null, csll: null };

let seq = 0;

function linhaVazia(file: File, hoje: string): Linha {
  return {
    id: `l${++seq}`,
    file,
    estado: "lendo",
    descricao: "",
    valor: null,
    vencimento: "",
    data: hoje,
    confirmado: false,
    numeroDocumento: "",
    chaveNfe: "",
    dataCompetencia: "",
    contatoId: "",
    categoriaId: "",
    formaId: "",
    retencoes: RETENCOES_VAZIAS,
    avisos: [],
    conferido: false,
  };
}

function estadoDaLinha(l: Linha, tipo: Lado): EstadoForm {
  return {
    tipo,
    descricao: l.descricao,
    valor: l.valor,
    data: l.data,
    dataTocada: false,
    vencimento: l.vencimento,
    dataCompetencia: l.dataCompetencia,
    numeroDocumento: l.numeroDocumento,
    chaveNfe: l.chaveNfe,
    contatoId: l.contatoId,
    formaId: l.formaId,
    categoriaId: l.categoriaId,
    confirmado: l.confirmado,
    retencoes: l.retencoes,
  };
}

/** O que falta para a linha poder ser conferida; `null` = pode. */
function faltaNaLinha(l: Linha): string | null {
  if (l.estado === "lendo") return "Ainda lendo o arquivo.";
  if (!l.descricao.trim()) return "Preencha a descrição.";
  if (l.valor == null || l.valor <= 0) return "Preencha o valor.";
  if (!l.categoriaId) return "Escolha a categoria.";
  return null;
}

export function LoteDocumentosDialog({ open, onOpenChange, opcoes }: { open: boolean; onOpenChange: (o: boolean) => void; opcoes: OpcoesLancamento }) {
  const hoje = diaDeSaoPaulo();
  const lote = useLote();
  const [tipo, setTipo] = useState<Lado>("despesa");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [categoriaTodas, setCategoriaTodas] = useState("");
  // Conta dos que já vieram pagos (comprovante): sem ela, entrariam como "pagos sem conta".
  const [contaPagos, setContaPagos] = useState("");
  const [fornecedoresNovos, setFornecedoresNovos] = useState<{ id: string; nome: string }[]>([]);
  const entrada = useRef<HTMLInputElement>(null);
  const linhasRef = useRef<Linha[]>([]);
  linhasRef.current = linhas;
  const sessao = useRef(0);

  const categorias = opcoes.categorias.filter((c) => c.tipo === tipo);
  const fornecedores = [...opcoes.fornecedores, ...fornecedoresNovos.filter((n) => !opcoes.fornecedores.some((f) => f.id === n.id))];
  const contatos = tipo === "despesa" ? fornecedores : opcoes.clientes;
  const conferidas = linhas.filter((l) => l.conferido && !faltaNaLinha(l));

  const mudar = (id: string, patch: Partial<Linha>) => setLinhas((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  function fechar(o: boolean) {
    // Fechar no meio do lançamento esconderia o que ainda está sendo criado.
    if (!o && lote.pendente) return;
    if (!o) {
      sessao.current++;
      setLinhas([]);
      setCategoriaTodas("");
      setContaPagos("");
    }
    onOpenChange(o);
  }

  function trocarTipo(t: Lado) {
    if (t === tipo) return;
    setTipo(t);
    // Categoria e contato são de um lado só: trocar o tipo limpa os dois e desmarca o conferido.
    setLinhas((ls) => ls.map((l) => ({ ...l, categoriaId: "", contatoId: "", conferido: false })));
    setCategoriaTodas("");
  }

  async function lerLinha(id: string, minhaSessao: number) {
    const inicial = linhasRef.current.find((l) => l.id === id);
    if (!inicial) return;
    const res = await lerArquivo(inicial.file, hoje, (etapa, fracao) => mudar(id, { etapa, fracao }));
    if (minhaSessao !== sessao.current) return;
    if (!res.ok) {
      mudar(id, { estado: "falhou", motivo: res.motivo });
      return;
    }
    const l = res.leitura;
    const r = await analisarLeituraDocumento({
      tipo,
      valor: l.valor?.valor ?? null,
      vencimento: l.vencimento?.valor ?? null,
      numeroDocumento: l.numeroDocumento?.valor ?? null,
      chaveNfe: l.chaveNfe?.valor ?? null,
      emitente: l.emitente?.valor ?? null,
      destinatario: l.destinatario?.valor ?? null,
      documentosVistos: (l.documentosVistos ?? []).slice(0, 20),
      forma: l.forma?.valor ?? null,
    }).catch(() => ({ ok: false as const, error: "" }));
    if (minhaSessao !== sessao.current) return;
    const analise = r.ok ? r.data : null;
    const semChecagem = r.ok ? [] : ["Não consegui checar se já foi lançado nem o cadastro: confira antes de marcar."];
    const atual = linhasRef.current.find((x) => x.id === id);
    if (!atual) return;
    // No lote o tipo é do lote inteiro: o documento do outro lado vira aviso, nunca troca a linha.
    const p = preencherComLeitura(estadoDaLinha(atual, tipo), l, analise ? { ...analise, tipo: null } : null, hoje);
    const avisos = [...new Set([...semChecagem, ...(analise?.avisos ?? []), ...l.notas, ...p.avisos])];
    if (analise?.tipo && analise.tipo !== tipo) avisos.unshift(`Este documento parece ${analise.tipo === "receita" ? "uma receita" : "uma despesa"}: lance-o à parte.`);
    const { tipo: _t, dataTocada: _d, ...patch } = p.patch;
    void _t;
    void _d;
    const preenchida: Linha = { ...atual, ...patch, estado: "pronto", leitura: l, analise, avisos };
    // Regras de preenchimento (M2) sugerem a categoria pela descrição.
    if (!preenchida.categoriaId && preenchida.descricao) {
      const s = await sugerirPreenchimentoAoLancar({
        descricao: preenchida.descricao,
        tipo,
        valor: preenchida.valor ?? 0,
        categoriaId: "",
        centroId: "",
        projetoId: "",
        fornecedorId: tipo === "despesa" ? preenchida.contatoId : "",
        clienteId: tipo === "receita" ? preenchida.contatoId : "",
        formaId: preenchida.formaId,
        tags: [],
      });
      const cat = s.ok ? s.data.sugestao?.preenche.categoriaId : null;
      if (cat && opcoes.categorias.some((c) => c.id === cat && c.tipo === tipo)) preenchida.categoriaId = cat;
    }
    if (minhaSessao !== sessao.current) return;
    setLinhas((ls) => ls.map((x) => (x.id === id ? preenchida : x)));
  }

  function adicionar(todos: File[]) {
    const grandes = todos.filter((f) => !cabeComoAnexo(f));
    if (grandes.length) toast.error(`${MOTIVO_ANEXO_GRANDE} Ficou de fora: ${grandes.map((f) => f.name).join(", ")}.`);
    const files = todos.filter(cabeComoAnexo);
    const vagas = LIMITE - linhasRef.current.length;
    if (files.length > vagas) toast.error(`Até ${LIMITE} documentos por vez: ${files.length - Math.max(0, vagas)} ficaram de fora.`);
    const novas = files.slice(0, Math.max(0, vagas)).map((f) => linhaVazia(f, hoje));
    if (!novas.length) return;
    setLinhas((ls) => [...ls, ...novas]);
    linhasRef.current = [...linhasRef.current, ...novas];
    const minhaSessao = sessao.current;
    void (async () => {
      // Uma falha (rede, por exemplo) marca só aquela linha; a fila segue.
      for (const n of novas) {
        try {
          await lerLinha(n.id, minhaSessao);
        } catch {
          if (minhaSessao === sessao.current) mudar(n.id, { estado: "falhou", motivo: "Não foi possível terminar a leitura. Preencha à mão — o arquivo fica anexado." });
        }
      }
    })();
  }

  async function cadastrarContato(linha: Linha) {
    const novo = linha.analise?.contatoNovo;
    if (!novo?.nome) return;
    const r = await criarFornecedor({ tipo: novo.documento.length === 11 ? "PF" : "PJ", nome: novo.nome, documento: novo.documento, email: "", telefone: "" });
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setFornecedoresNovos((l) => [...l, { id: r.data.id, nome: novo.nome! }]);
    // O mesmo fornecedor pode estar em outras linhas do lote.
    setLinhas((ls) =>
      ls.map((l) =>
        l.analise?.contatoNovo?.documento === novo.documento ? { ...l, contatoId: l.contatoId || r.data.id, analise: { ...l.analise, contatoNovo: null } } : l,
      ),
    );
    toast.success(`Fornecedor ${novo.nome} cadastrado.`);
  }

  function aplicarCategoriaATodas(id: string) {
    setCategoriaTodas(id);
    setLinhas((ls) => ls.map((l) => (l.categoriaId ? l : { ...l, categoriaId: id })));
  }

  async function lancar() {
    const alvo = conferidas;
    const semArquivo: string[] = [];
    const porId = new Map(alvo.map((l) => [l.id, l]));
    const r = await lote.executar({
      ids: alvo.map((l) => l.id),
      substantivo: ["lançamento", "lançamentos"],
      verbo: ["criado", "criados"],
      rotulo: (id) => porId.get(id)?.file.name ?? id,
      acao: async (id) => {
        const l = porId.get(id)!;
        const retencoes = normalizarRetencoes(IMPOSTOS_RETIDOS.map((imposto) => ({ imposto, valor: l.retencoes[imposto] ?? 0 })));
        const retido = totalRetido(retencoes) > 0;
        const c = await criarLancamento({
          tipo,
          descricao: l.descricao,
          valor: l.valor!,
          data: l.data,
          vencimento: l.vencimento,
          dataCompetencia: l.dataCompetencia,
          categoriaId: l.categoriaId,
          centroId: "",
          projetoId: "",
          contaId: l.confirmado && !retido ? contaPagos : "",
          formaId: l.formaId,
          fornecedorId: tipo === "despesa" ? l.contatoId : "",
          clienteId: tipo === "receita" ? l.contatoId : "",
          observacao: "",
          numeroDocumento: l.numeroDocumento,
          chaveNfe: l.chaveNfe,
          retencoes: retencoes.map((x) => ({ imposto: x.imposto, valor: x.valorCentavos / 100 })),
          confirmado: l.confirmado && !retido,
          ocorrencias: 1,
        });
        if (!c.ok) return { ok: false, error: c.error };
        // O lançamento já existe: falha só no anexo conta como criado (repetir criaria outro) e vira aviso.
        const falhaAnexo = c.data.id ? await anexarArquivo(c.data.id, l.file) : null;
        if (falhaAnexo) semArquivo.push(`${l.file.name} (${falhaAnexo})`);
        return { ok: true };
      },
      aoConcluir: (rel) => {
        const falharam = new Set(rel.falhas.map((f) => f.id));
        setLinhas((ls) => ls.filter((l) => !porId.has(l.id) || falharam.has(l.id)));
      },
    });
    if (semArquivo.length) toast.warning(`Criados sem o arquivo anexado — anexe pelo detalhe: ${semArquivo.join("; ")}`, { duration: 15_000 });
    if (r && r.falhas.length === 0 && linhasRef.current.length === alvo.length) fechar(false);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={fechar}>
        <DialogContent className="sm:max-w-4xl lg:max-w-[min(1240px,calc(100%-2rem))]">
          <DialogHeader>
            <DialogTitle>Lançar vários documentos</DialogTitle>
            <DialogDescription>Até {LIMITE} boletos, notas ou comprovantes. Cada um vira um lançamento; só entram as linhas marcadas como conferidas.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label id="lt-tipo">Tipo do lote</Label>
                <div role="group" aria-labelledby="lt-tipo" className="grid grid-cols-2 gap-1 rounded-md border p-0.5">
                  {(["despesa", "receita"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={tipo === t}
                      onClick={() => trocarTipo(t)}
                      className={cn("h-7 rounded-sm px-3 text-[13px] font-medium pointer-coarse:h-9", tipo === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
                    >
                      {t === "despesa" ? "Despesas" : "Receitas"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="min-w-56 flex-1 space-y-1.5 sm:max-w-sm">
                <Label htmlFor="lt-cat-todas">Categoria para as linhas sem categoria</Label>
                <Select value={categoriaTodas || NONE} onValueChange={(v) => v && v !== NONE && aplicarCategoriaATodas(v)}>
                  <SelectTrigger id="lt-cat-todas" className="w-full">
                    <SelectValue placeholder="Escolha…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Escolha…</SelectItem>
                    {categorias.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.codigo} · {c.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {linhas.some((l) => l.confirmado) && (
                <div className="min-w-48 space-y-1.5 sm:max-w-xs">
                  <Label htmlFor="lt-conta-pagos">Conta dos já pagos</Label>
                  <Select value={contaPagos || NONE} onValueChange={(v) => setContaPagos(!v || v === NONE ? "" : v)}>
                    <SelectTrigger id="lt-conta-pagos" className="w-full">
                      <SelectValue placeholder="Sem conta" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Sem conta</SelectItem>
                      {opcoes.contas.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button type="button" variant="outline" onClick={() => entrada.current?.click()} disabled={linhas.length >= LIMITE}>
                <Paperclip aria-hidden /> Adicionar arquivos
              </Button>
              <input
                ref={entrada}
                type="file"
                multiple
                accept={ACEITA_ARQUIVO}
                className="hidden"
                tabIndex={-1}
                aria-hidden
                aria-label="Escolher os arquivos do lote"
                onChange={(e) => {
                  const fs = [...(e.target.files ?? [])];
                  e.target.value = "";
                  if (fs.length) adicionar(fs);
                }}
              />
            </div>

            {linhas.length === 0 ? (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  adicionar([...e.dataTransfer.files]);
                }}
                className="flex flex-col items-center gap-2 rounded-lg border border-dashed bg-muted/30 px-4 py-10 text-center"
              >
                <FileText className="size-6 text-muted-foreground" aria-hidden />
                <p className="text-sm font-medium">Arraste os arquivos aqui</p>
                <p className="text-xs text-muted-foreground">PDF, XML da nota, PNG ou JPG. A leitura acontece no seu navegador.</p>
              </div>
            ) : (
              <ul
                className="space-y-2"
                aria-label="Documentos do lote"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  adicionar([...e.dataTransfer.files]);
                }}
              >
                {linhas.map((l) => renderLinha(l))}
              </ul>
            )}
          </DialogBody>
          <DialogFooter className="sm:items-center">
            <p className="mr-auto text-xs text-muted-foreground" aria-live="polite">
              {lote.progresso
                ? `Lançando ${lote.progresso.feitos} de ${lote.progresso.total}…`
                : `${conferidas.length} de ${linhas.length} conferidos · ${brl(conferidas.reduce((s, l) => s + (l.valor ?? 0), 0))}`}
            </p>
            <Button variant="outline" onClick={() => fechar(false)} disabled={lote.pendente}>
              Cancelar
            </Button>
            <Button onClick={() => void lancar()} disabled={lote.pendente || conferidas.length === 0}>
              {lote.pendente ? "Lançando…" : `Lançar ${conferidas.length} ${conferidas.length === 1 ? "conferido" : "conferidos"}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {lote.portal}
    </>
  );

  function renderLinha(l: Linha) {
    const falta = faltaNaLinha(l);
    const duplicado = !!l.analise?.duplicados.length;
    const retido = totalRetido(normalizarRetencoes(IMPOSTOS_RETIDOS.map((i) => ({ imposto: i, valor: l.retencoes[i] ?? 0 })))) > 0;
    const pre = `lt-${l.id}`;
    return (
      <li key={l.id} className={cn("rounded-md border p-2.5", l.conferido && !falta && "border-primary/50 bg-primary/3")}>
        <div className="flex items-start gap-2">
          <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium" title={l.file.name}>
              {l.file.name}
            </p>
            <p aria-live="polite" className={cn("text-xs text-muted-foreground", l.estado === "falhou" && "text-warning-text")}>
              {l.estado === "lendo" ? (
                <span className="inline-flex items-center gap-1">
                  <Loader2 className="size-3 animate-spin" aria-hidden /> {l.etapa ?? "Na fila"}
                  {l.fracao != null ? ` · ${Math.round(l.fracao * 100)}%` : "…"}
                </span>
              ) : l.estado === "falhou" ? (
                l.motivo
              ) : (
                (l.leitura?.rotulo ?? "Lido")
              )}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end">
            <label className="flex items-center gap-1.5 text-xs font-medium">
              <input
                type="checkbox"
                checked={l.conferido && !falta}
                disabled={!!falta}
                aria-describedby={falta && l.estado !== "lendo" ? `${pre}-falta` : undefined}
                onChange={(e) => mudar(l.id, { conferido: e.target.checked })}
              />
              Conferido
            </label>
            {falta && l.estado !== "lendo" && (
              <span id={`${pre}-falta`} className="text-[11px] text-muted-foreground">
                {falta}
              </span>
            )}
          </div>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label={`Tirar ${l.file.name} do lote`}
            onClick={() => setLinhas((ls) => ls.filter((x) => x.id !== l.id))}
            disabled={lote.pendente}
          >
            <X aria-hidden />
          </Button>
        </div>

        <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)]">
          <div className="space-y-1">
            <Label htmlFor={`${pre}-desc`} className="text-xs">
              Descrição
            </Label>
            <Input id={`${pre}-desc`} value={l.descricao} onChange={(e) => mudar(l.id, { descricao: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${pre}-contato`} className="text-xs">
              {tipo === "despesa" ? "Fornecedor" : "Cliente"}
            </Label>
            <Select value={l.contatoId || NONE} onValueChange={(v) => mudar(l.id, { contatoId: !v || v === NONE ? "" : v })}>
              <SelectTrigger id={`${pre}-contato`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>—</SelectItem>
                {contatos.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${pre}-cat`} className="text-xs">
              Categoria
            </Label>
            <Select value={l.categoriaId || NONE} onValueChange={(v) => mudar(l.id, { categoriaId: !v || v === NONE ? "" : v })}>
              <SelectTrigger id={`${pre}-cat`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Escolha…</SelectItem>
                {categorias.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.codigo} · {c.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${pre}-valor`} className="text-xs">
              Valor
            </Label>
            <InputMoeda id={`${pre}-valor`} value={l.valor} onChange={(v) => mudar(l.id, { valor: v })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${pre}-venc`} className="text-xs">
              {l.confirmado && !retido ? "Pago em" : "Vencimento"}
            </Label>
            {l.confirmado && !retido ? (
              <Input id={`${pre}-venc`} type="date" value={l.data} onChange={(e) => mudar(l.id, { data: e.target.value })} />
            ) : (
              <Input id={`${pre}-venc`} type="date" value={l.vencimento} onChange={(e) => mudar(l.id, { vencimento: e.target.value })} />
            )}
          </div>
        </div>

        {(duplicado || l.avisos.length > 0 || l.analise?.contatoNovo || retido) && (
          <div className="mt-2 space-y-1 text-xs">
            {duplicado && (
              <p className="flex items-start gap-1.5 font-medium text-warning-text">
                <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
                Parece já lançado: {l.analise!.duplicados.map((d) => `${d.descricao} (${brl(d.valor)}, ${d.frase.toLowerCase()})`).join("; ")}.
              </p>
            )}
            {retido && <p className="text-muted-foreground">Com retenções da nota ({brl(totalRetido(normalizarRetencoes(IMPOSTOS_RETIDOS.map((i) => ({ imposto: i, valor: l.retencoes[i] ?? 0 })))) / 100)}).{l.confirmado ? ` ${MOTIVO_RETENCAO_JA_REALIZADO}` : ""}</p>}
            {l.analise?.contatoNovo && (
              <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                {tipo === "despesa" ? "Fornecedor" : "Cliente"} fora do cadastro: {l.analise.contatoNovo.nome ?? "sem nome"} ({CAMPOS.cpfCnpj.mascarar(l.analise.contatoNovo.documento)})
                {tipo === "despesa" && l.analise.contatoNovo.nome && (
                  <Button type="button" size="xs" variant="outline" onClick={() => void cadastrarContato(l)} aria-label={`Cadastrar o fornecedor ${l.analise.contatoNovo.nome}`}>
                    <UserPlus aria-hidden /> Cadastrar
                  </Button>
                )}
              </p>
            )}
            {l.avisos.map((a) => (
              <p key={a} className="text-muted-foreground">
                {a}
              </p>
            ))}
          </div>
        )}
      </li>
    );
  }
}
