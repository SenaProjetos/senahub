import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3 } from "lucide-react";

import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { SeloRestrito } from "@/components/treinamentos/selo-restrito";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FiltrosEngajamento } from "@/components/treinamentos/filtros-engajamento";
import { AvisoDeEquipe } from "@/components/treinamentos/aviso-equipe";
import { requireInterno } from "@/lib/session";
import { formatarData } from "@/lib/utils";
import { periodoDe } from "@/modules/treinamentos/engajamento";
import { chavesDoLeitor } from "@/modules/treinamentos/leitor";
import { alcanceDoUsuario, engajamentoPorPessoa, engajamentoPorVideo } from "@/modules/treinamentos/queries";
import { setorValido, tituloDoSetor } from "@/modules/treinamentos/setor";

export const metadata: Metadata = { title: "Engajamento — Treinamentos" };

function SemDados() {
  return (
    <>
      <span aria-hidden>—</span>
      <span className="sr-only">sem dados</span>
    </>
  );
}

/** Relatório de engajamento (E2): admin e RH veem todos; líder só a equipe (o filtro é do servidor). */
export default async function EngajamentoPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string; periodo?: string; setor?: string }>;
}) {
  const user = await requireInterno();
  const alcance = await alcanceDoUsuario(user);
  if (!alcance) redirect("/sem-permissao");

  const sp = await searchParams;
  const aba = sp.aba === "pessoas" ? "pessoas" : "videos";
  const periodo = periodoDe(sp.periodo);
  const setor = sp.setor && setorValido(sp.setor) ? sp.setor : null;

  const videos = aba === "videos" ? await engajamentoPorVideo(alcance, periodo, await chavesDoLeitor(user), setor ?? undefined) : [];
  const pessoas = aba === "pessoas" ? await engajamentoPorPessoa(alcance, periodo) : [];
  const vazio = aba === "videos" ? videos.every((v) => v.abriram === 0) : pessoas.every((p) => p.abertos === 0);

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Engajamento"
        descricao="Quem assistiu aos treinamentos e quanto."
        trilha={[{ label: "Treinamentos", href: "/guias/treinamentos" }, { label: "Engajamento" }]}
      />
      <AvisoDeEquipe alcance={alcance} />
      <FiltrosEngajamento aba={aba} periodo={periodo} setor={setor} />

      {vazio && (
        <EmptyState
          icon={BarChart3}
          title={periodo === "tudo" ? "Ninguém assistiu ainda." : "Ninguém assistiu no período."}
          description="O registro começa quando alguém toca um vídeo publicado."
        />
      )}

      {aba === "videos" && !vazio && videos.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vídeo</TableHead>
                <TableHead className="text-right">Abriram</TableHead>
                <TableHead className="text-right">Concluíram</TableHead>
                <TableHead className="text-right">Média vista</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {videos.map((v) => (
                <TableRow key={v.videoId}>
                  <TableCell>
                    <Link href={`/guias/treinamentos/engajamento/video/${v.videoId}${periodo === "tudo" ? "" : `?periodo=${periodo}`}`} className="font-medium hover:underline">
                      {v.titulo}
                    </Link>
                    <span className="ml-2 text-xs text-muted-foreground">{tituloDoSetor(v.setor)}</span>
                    <SeloRestrito permissoes={v.restrito} className="ml-2" />
                    {v.arquivado && (
                      <StatusBadge tone="neutral" className="ml-2">
                        Arquivado
                      </StatusBadge>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{v.abriram}</TableCell>
                  <TableCell className="text-right tabular-nums">{v.concluiram}</TableCell>
                  <TableCell className="text-right tabular-nums">{v.mediaVista === null ? <SemDados /> : `${v.mediaVista}%`}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {aba === "pessoas" && (!vazio || periodo !== "tudo") && pessoas.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pessoa</TableHead>
                <TableHead className="text-right">Abriu</TableHead>
                <TableHead className="text-right">Concluiu</TableHead>
                <TableHead className="text-right">Última vez</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pessoas.map((p) => (
                <TableRow key={p.userId} className={p.abertos === 0 ? "text-muted-foreground" : undefined}>
                  <TableCell>
                    <Link href={`/guias/treinamentos/engajamento/pessoa/${p.userId}`} className="font-medium hover:underline">
                      {p.nome}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{p.abertos}</TableCell>
                  <TableCell className="text-right tabular-nums">{p.concluidos}</TableCell>
                  <TableCell className="text-right">{p.ultimaVezEm ? formatarData(p.ultimaVezEm) : "nunca"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
