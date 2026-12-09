import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireInterno } from "@/lib/session";
import { acharGuiaPublicado, rotaGuia } from "@/lib/guias";
import { AssistirVideoView } from "@/components/treinamentos/assistir-video-view";
import { chavesDoLeitor } from "@/modules/treinamentos/leitor";
import { maisDoSetor, meuProgresso, videoParaAssistir } from "@/modules/treinamentos/queries";
import { tituloDoSetor } from "@/modules/treinamentos/setor";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const user = await requireInterno();
  const { id } = await params;
  // Título só de vídeo que a pessoa pode abrir: o de rascunho ou restrito não vaza pela aba do navegador.
  const v = await videoParaAssistir(id, await chavesDoLeitor(user));
  return { title: v ? v.titulo : "Treinamento" };
}

export default async function VideoTreinamentoPage({ params, searchParams }: Props) {
  const user = await requireInterno();
  const { id } = await params;
  const { t } = await searchParams;

  const leitor = await chavesDoLeitor(user);
  const video = await videoParaAssistir(id, leitor);
  if (!video) notFound();

  const inicio = Number.parseInt(t ?? "", 10);
  const inicioSeg = Number.isFinite(inicio) && inicio > 0 ? inicio : 0;
  const guia = acharGuiaPublicado(video.setor);

  return (
    <AssistirVideoView
      video={video}
      tituloSetor={tituloDoSetor(video.setor)}
      guiaDoSetor={guia ? rotaGuia(guia.chave) : null}
      inicioSeg={inicioSeg}
      maisDoSetor={await maisDoSetor(video.setor, video.id, leitor)}
      progresso={await meuProgresso(user.id)}
    />
  );
}
