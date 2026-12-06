import { AlertTriangle, CheckCircle2, Download, ExternalLink, FileText, Info, Box, XCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatarData, rotuloRevisao } from "@/lib/utils";
import type { DadosPaginaQr } from "@/modules/uploads/qr-prancha/pagina-queries";

type Visivel = Exclude<DadosPaginaQr, { tipo: "indisponivel" }>;

/** Selo da situação da folha lida (spec §6.5). Textos exatos da spec. */
function Selo({ d }: { d: Visivel }) {
  if (d.tipo === "nao_liberada") {
    return (
      <Aviso classe="border-status-revisao/40 bg-status-revisao/10" icone={<AlertTriangle className="size-5 text-status-revisao" aria-hidden />}>
        Esta prancha não está liberada para obra no momento. Fale com a coordenação do projeto.
      </Aviso>
    );
  }
  const rev = rotuloRevisao(d.vigente.numero);
  const em = formatarData(d.vigente.liberadaEm);
  if (d.tipo === "vigente") {
    return (
      <Aviso classe="border-status-aprovado/40 bg-status-aprovado/10" icone={<CheckCircle2 className="size-5 text-status-aprovado" aria-hidden />}>
        Esta folha é a revisão vigente para obra ({rev}, liberada em {em})
      </Aviso>
    );
  }
  if (d.tipo === "substituida") {
    return (
      <Aviso classe="border-destructive/40 bg-destructive/10" icone={<XCircle className="size-5 text-destructive" aria-hidden />}>
        Esta folha foi substituída. Vigente: {rev}, liberada em {em}
      </Aviso>
    );
  }
  return (
    <Aviso classe="border-border bg-muted" icone={<Info className="size-5 text-muted-foreground" aria-hidden />}>
      Revisão vigente para obra: {rev} — confira com a sua folha
    </Aviso>
  );
}

function Aviso({ classe, icone, children }: { classe: string; icone: React.ReactNode; children: React.ReactNode }) {
  return (
    <div role="status" className={cn("flex items-start gap-3 rounded-lg border p-4 text-sm font-semibold", classe)}>
      <span className="mt-0.5 shrink-0">{icone}</span>
      <span>{children}</span>
    </div>
  );
}

export function PaginaQr({ codigo, d }: { codigo: string; d: Visivel }) {
  const arquivo = d.tipo !== "nao_liberada" && !d.bloqueada ? `/api/q/${codigo}/arquivo` : null;
  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-8">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {d.projeto.codigo} · {d.projeto.nome}
        </p>
        <h1 className="flex items-start gap-2 text-lg font-extrabold leading-tight break-all">
          <FileText className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          {d.prancha.codigo}
        </h1>
        {d.prancha.titulo && <p className="text-sm text-muted-foreground">{d.prancha.titulo}</p>}
      </header>

      <Selo d={d} />

      {d.tipo !== "nao_liberada" && d.bloqueada && (
        <p className="text-sm text-muted-foreground">Download suspenso. Fale com a coordenação.</p>
      )}

      {arquivo && (
        <div className="flex flex-col gap-2">
          <a href={`${arquivo}?disposition=inline`} className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            <ExternalLink aria-hidden />
            {d.tipo === "substituida" ? "Abrir PDF vigente" : "Abrir PDF"}
          </a>
          <a href={arquivo} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}>
            <Download aria-hidden />
            Baixar
          </a>
        </div>
      )}

      {d.tem3d && d.projetoId && (
        <a href={`/portal/${d.projetoId}/modelo`} className={cn(buttonVariants({ variant: "ghost" }), "self-start")}>
          <Box aria-hidden />
          Ver modelo 3D (entrar no portal)
        </a>
      )}
    </main>
  );
}
