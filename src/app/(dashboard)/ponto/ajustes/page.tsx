import type { Metadata } from "next";
import { requireGestorRh } from "@/lib/session";
import { filaDeAjustes } from "@/modules/ponto/pedido-ajuste/queries";
import { AjustesValidarView } from "@/components/ponto/ajustes-validar-view";
import { PontoSubnav } from "@/components/ponto/ponto-subnav";

export const metadata: Metadata = { title: "Ajustes a validar" };

/**
 * Fila do RH: ajustes que os colaboradores pediram no próprio ponto. Só valem depois de aprovados
 * aqui (ou de 7 dias sem decisão). Spec `docs/superpowers/specs/2026-12-21-ponto-ajuste-validacao-rh-design.md`.
 */
export default async function AjustesValidarPage({
  searchParams,
}: {
  searchParams: Promise<{ ver?: string }>;
}) {
  const user = await requireGestorRh();
  const sp = await searchParams;
  const filtro = sp.ver === "decididos" ? "decididos" : "aguardando";
  const linhas = await filaDeAjustes({ id: user.id, superUsuario: user.superUsuario }, filtro);
  return <AjustesValidarView subnav={<PontoSubnav mostrarAjustes />} linhas={linhas} filtro={filtro} />;
}
