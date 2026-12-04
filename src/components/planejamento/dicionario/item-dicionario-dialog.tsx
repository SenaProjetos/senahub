"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/with-action";
import { criarItemDicionario, editarItemDicionario } from "@/modules/planejamento/dicionario/actions";
import type { ItemDaLista, SistemaDaLista } from "@/modules/planejamento/dicionario/queries";
import type { NovoItem } from "@/modules/planejamento/dicionario/schemas";
import { sugerirCodigo, validarCodigo } from "@/modules/planejamento/dicionario/regras";

export type CatalogosDoFormulario = {
  disciplinas: { id: string; nome: string; sigla: string }[];
  tipos: { id: string; sigla: string; nome: string }[];
  sistemas: SistemaDaLista[];
};

const SEM = "__sem__";

/**
 * Criar ou editar uma tarefa do dicionário. Na criação o código é sugerido pela disciplina, tipo e sistema (R34) e pode ser
 * ajustado; depois de criado, nunca muda (R8). `salvarComo` troca a gravação — o atendimento de um pedido usa o mesmo
 * formulário e grava pelo pedido.
 */
export function ItemDicionarioDialog({
  item,
  inicial,
  itens,
  catalogos,
  salvarComo,
  tituloCriar = "Nova tarefa do dicionário",
  onFechar,
  onSalvo,
}: {
  /** Presente = edição. */
  item?: ItemDaLista;
  inicial?: { nome?: string; disciplinaCatalogoId?: string | null };
  itens: ItemDaLista[];
  catalogos: CatalogosDoFormulario;
  salvarComo?: (i: NovoItem) => Promise<ActionResult<unknown>>;
  tituloCriar?: string;
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const [pending, start] = useTransition();
  const [nome, setNome] = useState(item?.nome ?? inicial?.nome ?? "");
  const [disciplina, setDisciplina] = useState<string | null>(item ? item.disciplinaCatalogoId : (inicial?.disciplinaCatalogoId ?? null));
  const [tipo, setTipo] = useState<string | null>(item?.tipoAtividadeId ?? null);
  const [sistema, setSistema] = useState<string | null>(item?.sistemaId ?? null);
  const [mae, setMae] = useState<string | null>(item?.maeId ?? null);
  const [codigoDigitado, setCodigoDigitado] = useState<string | null>(null);

  const existentes = useMemo(() => new Set(itens.map((i) => i.codigo)), [itens]);
  const sugerido = useMemo(() => {
    const t = catalogos.tipos.find((x) => x.id === tipo);
    if (!t) return "";
    const d = catalogos.disciplinas.find((x) => x.id === disciplina);
    const s = catalogos.sistemas.find((x) => x.id === sistema);
    return sugerirCodigo({ siglaDisciplina: d?.sigla ?? null, siglaTipo: t.sigla, siglaSistema: s?.sigla ?? null }, existentes);
  }, [catalogos, tipo, disciplina, sistema, existentes]);
  const codigo = item ? item.codigo : (codigoDigitado ?? sugerido);
  const motivoCodigo = !item && codigo ? validarCodigo(codigo) : null;

  const maes = itens.filter(
    (i) => i.ativo && !i.maeId && i.codigo !== "GEN" && i.id !== item?.id && (i.disciplinaCatalogoId ?? null) === (disciplina ?? null),
  );
  // O servidor grava o nome em maiúsculas (`nomeDoItem`); o campo já mostra assim (CSS, sem mexer no cursor).
  const nomeGravado = nome.trim().toLocaleUpperCase("pt-BR");
  const linhasRenomeadas = item && nomeGravado !== item.nome ? item.linhas : 0;
  const pronto = nome.trim().length >= 3 && !!tipo && !!codigo && !motivoCodigo;

  function salvar() {
    if (!tipo) return;
    start(async () => {
      const r = item
        ? await editarItemDicionario({ id: item.id, versao: item.versao, nome: nome.trim(), tipoAtividadeId: tipo, sistemaId: sistema, maeId: mae })
        : await (salvarComo ?? criarItemDicionario)({
            codigo,
            nome: nome.trim(),
            disciplinaCatalogoId: disciplina,
            tipoAtividadeId: tipo,
            sistemaId: sistema,
            maeId: mae,
          });
      if (r.ok) {
        toast.success(item ? "Tarefa atualizada." : "Tarefa criada.");
        onSalvo();
      } else toast.error(r.error);
    });
  }

  const sel = (v: string | null) => v ?? SEM;
  const des = (v: string | null) => (v === SEM ? null : v);

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? `Editar ${item.codigo}` : tituloCriar}</DialogTitle>
          <DialogDescription>
            {item ? "O código não muda. Mudar o nome muda também o nome das linhas da EAP que usam esta tarefa." : "O código é sugerido e não muda depois de criado."}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="dic-nome">Nome padrão</Label>
            <Input id="dic-nome" className="uppercase" value={nome} autoFocus onChange={(e) => setNome(e.target.value)} maxLength={150} />
            {linhasRenomeadas > 0 && (
              <p role="status" className="text-xs text-muted-foreground">
                {linhasRenomeadas} linha(s) da EAP passam a se chamar “{nomeGravado}”.
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label id="dic-disciplina">Disciplina</Label>
              <Select value={sel(disciplina)} disabled={!!item} onValueChange={(v) => { setDisciplina(des(v)); setMae(null); }}>
                <SelectTrigger className="w-full" aria-labelledby="dic-disciplina"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM}>Sem disciplina (Geral)</SelectItem>
                  {catalogos.disciplinas.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.sigla} — {d.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label id="dic-tipo">Tipo de atividade</Label>
              <Select value={tipo ?? ""} onValueChange={(v) => setTipo(v || null)}>
                <SelectTrigger className="w-full" aria-labelledby="dic-tipo"><SelectValue placeholder="Escolha o tipo" /></SelectTrigger>
                <SelectContent>
                  {catalogos.tipos.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label id="dic-sistema">Sistema</Label>
              <Select value={sel(sistema)} onValueChange={(v) => setSistema(des(v))}>
                <SelectTrigger className="w-full" aria-labelledby="dic-sistema"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM}>Sem sistema</SelectItem>
                  {catalogos.sistemas.filter((s) => s.ativo || s.id === sistema).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.nome} ({s.sigla})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label id="dic-mae">Tarefa-mãe</Label>
              <Select value={sel(mae)} onValueChange={(v) => setMae(des(v))}>
                <SelectTrigger className="w-full" aria-labelledby="dic-mae"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM}>Nenhuma (primeiro nível)</SelectItem>
                  {maes.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{m.codigo} — {m.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dic-codigo">Código</Label>
            <Input
              id="dic-codigo"
              value={codigo}
              disabled={!!item}
              className="font-mono uppercase"
              aria-invalid={!!motivoCodigo || undefined}
              onChange={(e) => setCodigoDigitado(e.target.value.toUpperCase())}
              placeholder="Escolha o tipo para sugerir"
            />
            {motivoCodigo && <p className="text-xs text-destructive">{motivoCodigo}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={pending}>Cancelar</Button>
          <Button onClick={salvar} disabled={pending || !pronto}>{pending ? "Salvando…" : item ? "Salvar" : "Criar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
