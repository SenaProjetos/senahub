import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireInterno } from "@/lib/session";
import { acharGuiaPublicado, rotaGuia } from "@/lib/guias";
import { AssistirVideoView } from "@/components/treinamentos/assistir-video-view";
import { maisDoSetor, meuProgresso, podeGerirTreinamentos, videoParaAssistir } from "@/modules/treinamentos/queries";
import { tituloDoSetor } from "@/modules/treinamentos/setor";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  // Título só de vídeo publicado: o de rascunho não vaza pela aba do navegador de quem não gerencia.
  const v = await videoParaAssistir(id, false);
  return { title: v ? v.titulo : "Treinamento" };
}

export default async function VideoTreinamentoPage({ params, searchParams }: Props) {
  const user = await requireInterno();
  const { id } = await params;
  const { t } = await searchParams;

  const video = await videoParaAssistir(id, await podeGerirTreinamentos(user));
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
      maisDoSetor={await maisDoSetor(video.setor, video.id)}
      progresso={await meuProgresso(user.id)}
    />
  );
}
