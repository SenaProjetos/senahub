"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ClipboardPaste, FileText, Loader2, Paperclip, ScanText, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { brl, cn, formatarData } from "@/lib/utils";
import { CAMPOS } from "@/lib/campos";
import type { AnaliseLeitura } from "@/modules/financeiro/leitura/analise";
import type { Confianca, LeituraDocumento } from "@/modules/financeiro/leitura/tipos";
import { ACEITA_ARQUIVO } from "./ler-arquivo";

export type ArquivoNoPainel = {
  id: string;
  file: File;
  estado: "lendo" | "lido" | "falhou";
  etapa?: string;
  fracao?: number | null;
  motivo?: string;
  leitura?: LeituraDocumento;
};

const ROTULO_CONFIANCA: Record<Confianca, string> = { exato: "conferido", texto: "confira", ocr: "confira" };
const EXPLICA_CONFIANCA: Record<Confianca, string> = {
  exato: "Lido de código conferido (dígito verificador ou XML).",
  texto: "Lido do texto do PDF: confira.",
  ocr: "Lido da imagem: confira.",
};

/** Selo ao lado do rótulo do campo que a leitura preencheu. */
export function SeloLido({ c }: { c: Confianca | undefined }) {
  if (!c) return null;
  return (
    <span
      title={EXPLICA_CONFIANCA[c]}
      className={cn(
        "ml-1.5 rounded-sm px-1 py-px text-[10px] font-semibold tracking-wide uppercase",
        c === "exato" ? "bg-success/12 text-success-text" : "bg-warning/15 text-warning-text",
      )}
    >
      <span aria-hidden>{ROTULO_CONFIANCA[c]}</span>
      <span className="sr-only">{EXPLICA_CONFIANCA[c]}</span>
    </span>
  );
}

const tamanho = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
const dataBr = (d: string | null | undefined) => (d ? formatarData(d) : "—");

function LinhaLida({ rotulo, valor, c }: { rotulo: string; valor: string; c: Confianca }) {
  return (
    <>
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd className="min-w-0 [overflow-wrap:anywhere]">
        {valor}
        <SeloLido c={c} />
      </dd>
    </>
  );
}

export function PainelDocumento({
  arquivos,
  leitura,
  analise,
  avisos,
  erroColar,
  duplicadoAceito,
  cadastrandoContato,
  tipo,
  onAdicionar,
  onRemover,
  onColar,
  onCadastrarContato,
  onAnexarNoExistente,
  onAceitarDuplicado,
}: {
  arquivos: ArquivoNoPainel[];
  leitura: LeituraDocumento | null;
  analise: AnaliseLeitura | null;
  avisos: string[];
  erroColar: string | null;
  duplicadoAceito: boolean;
  cadastrandoContato: boolean;
  tipo: "receita" | "despesa";
  onAdicionar: (files: File[]) => void;
  onRemover: (id: string) => void;
  onColar: (texto: string) => void;
  onCadastrarContato: () => void;
  onAnexarNoExistente: (lancamentoId: string) => void;
  onAceitarDuplicado: () => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);
  const [colado, setColado] = useState("");

  function soltar(e: React.DragEvent) {
    e.preventDefault();
    setArrastando(false);
    const files = [...e.dataTransfer.files];
    if (files.length) onAdicionar(files);
  }

  return (
    <aside className="flex min-w-0 flex-col gap-3" aria-label="Documento">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={soltar}
        className={cn(
          "flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-5 text-center transition-colors",
          arrastando ? "border-primary bg-primary/5" : "border-border bg-muted/30",
        )}
      >
        <ScanText className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-[13px] font-medium">Arraste o boleto, a nota (XML ou PDF) ou o comprovante</p>
        <p className="text-xs text-muted-foreground">O sistema lê no seu navegador e preenche o que estiver vazio. O arquivo fica anexado.</p>
        <Button type="button" size="sm" variant="outline" onClick={() => entrada.current?.click()}>
          <Paperclip aria-hidden /> Escolher arquivo
        </Button>
        <input
          ref={entrada}
          type="file"
          multiple
          accept={ACEITA_ARQUIVO}
          className="hidden"
          tabIndex={-1}
          aria-hidden
          aria-label="Escolher arquivo do documento"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) onAdicionar(files);
          }}
        />
      </div>

      <form
        className="space-y-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (colado.trim()) onColar(colado);
        }}
      >
        <label htmlFor="ld-colar" className="text-xs font-medium text-muted-foreground">
          Ou cole a linha digitável, a chave da nota ou o PIX copia e cola
        </label>
        <div className="flex gap-2">
          {/* campo-ok: aceita linha digitável, chave ou PIX — o leitor decide o formato. */}
          <Input id="ld-colar" value={colado} onChange={(e) => setColado(e.target.value)} placeholder="Cole aqui" className="font-mono text-xs" autoComplete="off" />
          <Button type="submit" size="sm" variant="secondary" disabled={!colado.trim()}>
            <ClipboardPaste aria-hidden /> Ler
          </Button>
        </div>
        {erroColar && (
          <p role="alert" className="text-xs font-medium text-destructive-text">
            {erroColar}
          </p>
        )}
      </form>

      {arquivos.length > 0 && (
        <ul className="space-y-1.5" aria-label="Arquivos" aria-live="polite">
          {arquivos.map((a) => (
            <li key={a.id} className="flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-xs">
              <FileText className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" title={a.file.name}>
                  {a.file.name}
                </p>
                <p className={cn("text-muted-foreground", a.estado === "falhou" && "text-warning-text")}>
                  {a.estado === "lendo" ? (
                    <span className="inline-flex items-center gap-1">
                      <Loader2 className="size-3 animate-spin" aria-hidden />
                      {a.etapa ?? "Lendo"}
                      {a.fracao != null ? ` · ${Math.round(a.fracao * 100)}%` : "…"}
                    </span>
                  ) : a.estado === "lido" ? (
                    `${a.leitura?.rotulo ?? "Lido"} · ${tamanho(a.file.size)}`
                  ) : (
                    a.motivo
                  )}
                </p>
              </div>
              <Button type="button" size="icon-xs" variant="ghost" aria-label={`Tirar ${a.file.name}`} onClick={() => onRemover(a.id)}>
                <X aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {leitura && <ResumoLeitura leitura={leitura} />}

      {avisos.length > 0 && (
        <ul className="space-y-1 text-xs text-muted-foreground" aria-label="Observações da leitura">
          {avisos.map((n) => (
            <li key={n} className="flex gap-1.5">
              <span aria-hidden>•</span>
              <span>{n}</span>
            </li>
          ))}
        </ul>
      )}

      {analise?.contatoNovo && (
        <div className="rounded-md border px-3 py-2 text-xs">
          <p className="font-medium">
            {tipo === "despesa" ? "Fornecedor" : "Cliente"} fora do cadastro: {analise.contatoNovo.nome ?? "sem nome no documento"}
          </p>
          <p className="font-mono text-muted-foreground">{CAMPOS.cpfCnpj.mascarar(analise.contatoNovo.documento)}</p>
          {tipo === "despesa" ? (
            <Button type="button" size="sm" variant="outline" className="mt-1.5" disabled={cadastrandoContato || !analise.contatoNovo.nome} onClick={onCadastrarContato}>
              {cadastrandoContato ? <Loader2 className="animate-spin" aria-hidden /> : <UserPlus aria-hidden />} Cadastrar e usar este fornecedor
            </Button>
          ) : (
            <p className="mt-1 text-muted-foreground">
              Cadastre o cliente em{" "}
              <Link href="/clientes" target="_blank" className="underline underline-offset-2">
                Clientes
              </Link>{" "}
              e escolha aqui.
            </p>
          )}
        </div>
      )}

      {analise && analise.duplicados.length > 0 && (
        <div role="alert" className="space-y-2 rounded-md border border-warning/40 bg-warning/8 px-3 py-2 text-xs">
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="size-3.5 text-warning-text" aria-hidden />
            Parece que este documento já foi lançado
          </p>
          <ul className="space-y-1.5">
            {analise.duplicados.map((d) => (
              <li key={d.id} className="rounded-sm bg-background/70 px-2 py-1.5">
                <p className="font-medium">{d.descricao}</p>
                <p className="text-muted-foreground">
                  {brl(d.valor)} · vence {dataBr(d.vencimento)} · {d.frase}
                </p>
                <Button type="button" size="xs" variant="outline" className="mt-1" onClick={() => onAnexarNoExistente(d.id)} disabled={!arquivos.some((a) => a.estado !== "lendo")}>
                  <Paperclip aria-hidden /> Anexar o arquivo nele e fechar
                </Button>
                {!arquivos.some((a) => a.estado !== "lendo") && (
                  <p className="mt-0.5 text-muted-foreground">{arquivos.length ? "Aguarde a leitura do arquivo." : "Só com arquivo: o código colado não tem o que anexar."}</p>
                )}
              </li>
            ))}
          </ul>
          {duplicadoAceito ? (
            <p className="flex items-center gap-1 text-muted-foreground">
              <CheckCircle2 className="size-3.5" aria-hidden /> Você escolheu criar outro mesmo assim.
            </p>
          ) : (
            <Button type="button" size="xs" variant="ghost" onClick={onAceitarDuplicado}>
              Não é o mesmo: criar outro mesmo assim
            </Button>
          )}
        </div>
      )}
    </aside>
  );
}

function ResumoLeitura({ leitura: l }: { leitura: LeituraDocumento }) {
  const linhas: { rotulo: string; valor: string; c: Confianca }[] = [];
  if (l.valor) linhas.push({ rotulo: "Valor", valor: brl(l.valor.valor), c: l.valor.confianca });
  if (l.vencimento) linhas.push({ rotulo: "Vencimento", valor: dataBr(l.vencimento.valor), c: l.vencimento.confianca });
  if (l.pagamento) linhas.push({ rotulo: "Pago em", valor: dataBr(l.pagamento.valor), c: l.pagamento.confianca });
  if (l.emissao) linhas.push({ rotulo: "Emissão", valor: dataBr(l.emissao.valor), c: l.emissao.confianca });
  if (l.emitente?.valor.nome || l.emitente?.valor.documento)
    linhas.push({ rotulo: "Emitente", valor: [l.emitente.valor.nome, l.emitente.valor.documento ? CAMPOS.cpfCnpj.mascarar(l.emitente.valor.documento) : null].filter(Boolean).join(" · "), c: l.emitente.confianca });
  if (l.numeroDocumento) linhas.push({ rotulo: "Número", valor: l.numeroDocumento.valor, c: l.numeroDocumento.confianca });
  if (l.retencoes) {
    const total = Object.values(l.retencoes.valor).reduce((s, v) => s + (v ?? 0), 0);
    linhas.push({ rotulo: "Retenções", valor: brl(total), c: l.retencoes.confianca });
  }
  return (
    <section className="rounded-md border bg-muted/20 px-3 py-2" aria-label="O que foi lido">
      <p className="mb-1 text-xs font-semibold">Lido de: {l.rotulo}</p>
      {linhas.length > 0 ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-xs">
          {linhas.map((x) => (
            <LinhaLida key={x.rotulo} {...x} />
          ))}
        </dl>
      ) : (
        <p className="text-xs text-muted-foreground">Nada que preencha o formulário.</p>
      )}
      {l.parcelas && l.parcelas.length > 1 && (
        <p className="mt-1 text-xs text-muted-foreground">
          Duplicatas: {l.parcelas.map((p) => `${dataBr(p.vencimento)} ${brl(p.valor)}`).join(" · ")}
        </p>
      )}
    </section>
  );
}
