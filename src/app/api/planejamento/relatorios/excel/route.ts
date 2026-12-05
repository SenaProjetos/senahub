import { NextResponse } from "next/server";
import { logAudit } from "@/lib/audit";
import { diaDeSaoPaulo } from "@/lib/data";
import { can } from "@/lib/permissions";
import { getSession } from "@/lib/session";
import { podeAbrirRelatorios } from "@/modules/planejamento/relatorios/acesso";
import { planilhaDoRelatorio } from "@/modules/planejamento/relatorios/excel";
import { criterioEfetivo, lerParametros } from "@/modules/planejamento/relatorios/parametros";
import { relatorioDaTela } from "@/modules/planejamento/relatorios/queries";

/**
 * Excel dos relatórios por tarefa (spec §5.11). Lê os parâmetros do endereço, refaz a leitura com o alcance de quem
 * pede e roda o mesmo motor da tela — nunca recebe números do navegador.
 */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const user = session.user;
  // Mesmo portão da página: interno, senha em dia e planejamento:relatorios (o piso de sócio não cobre esta permissão).
  if (!podeAbrirRelatorios(user, await can(user, "planejamento", "relatorios"))) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }

  const busca: Record<string, string | string[]> = {};
  for (const [k, v] of new URL(req.url).searchParams) {
    const atual = busca[k];
    busca[k] = atual === undefined ? v : Array.isArray(atual) ? [...atual, v] : [atual, v];
  }
  const p = lerParametros(busca, diaDeSaoPaulo());
  const r = await relatorioDaTela(user, p);
  const buffer = await planilhaDoRelatorio(r, p);
  // A planilha leva horas (e custo, para quem vê) de pessoas: a saída fica na trilha, com os filtros usados.
  await logAudit({
    userId: user.id,
    modulo: "planejamento",
    acao: "exportar-relatorio-horas",
    entidade: "RelatorioHoras",
    detalhe: { criterio: criterioEfetivo(p), de: p.de, ate: p.ate, agrupar: p.agrupar, filtros: p.filtros, custo: r.alcance.custo },
  });

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="relatorio-horas-${p.de}-${p.ate}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
