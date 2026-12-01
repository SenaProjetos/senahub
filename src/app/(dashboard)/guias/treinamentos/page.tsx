import type { Metadata } from "next";

import { requireInterno } from "@/lib/session";
import { TreinamentosView } from "@/components/treinamentos/treinamentos-view";
import { alcanceDoUsuario, contagemPorSetor, disciplinasComVideo, meuProgresso, podeGerirTreinamentos, videosPublicados } from "@/modules/treinamentos/queries";
import { setorValido } from "@/modules/treinamentos/setor";

export const metadata: Metadata = {
  title: "Treinamentos",
  description: "Vídeos curtos que mostram, na prática, como usar cada parte do SenaHub.",
};

/** Lista dos treinamentos publicados. Gate = colaborador interno, como os Guias (spec D2). */
export default async function TreinamentosPage({
  searchParams,
}: {
  searchParams: Promise<{ setor?: string; disciplina?: string; q?: string }>;
}) {
  const user = await requireInterno();
  const sp = await searchParams;
  const setor = sp.setor && setorValido(sp.setor) ? sp.setor : null;
  const disciplina = sp.disciplina?.trim() || null;
  const q = sp.q?.trim().slice(0, 200) ?? "";

  const videos = await videosPublicados({ setor: setor ?? undefined, disciplinaId: disciplina ?? undefined, q });
  const contagem = await contagemPorSetor();
  const disciplinas = await disciplinasComVideo();
  const podeGerir = await podeGerirTreinamentos(user);

  return (
    <TreinamentosView
      videos={videos}
      setoresComVideo={Object.keys(contagem)}
      disciplinas={disciplinas}
      filtros={{ setor, disciplina, q }}
      podeGerir={podeGerir}
      temAlcance={(await alcanceDoUsuario(user)) !== null}
      progresso={await meuProgresso(user.id)}
      algumPublicado={Object.keys(contagem).length > 0}
    />
  );
}
