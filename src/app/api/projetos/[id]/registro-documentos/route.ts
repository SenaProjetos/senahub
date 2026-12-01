import { NextResponse } from "next/server";
import { createRequire } from "node:module";
import { getSession } from "@/lib/session";
import { can, canRole } from "@/lib/permissions";
import { projetoVisivel } from "@/modules/planejamento/queries";
import { carregarRegistroDocumentos } from "@/modules/projetos/registro-documentos/service";
import { nomeArquivoRegistro, preencherPlanilhaRegistro } from "@/modules/projetos/registro-documentos/planilha";

const require = createRequire(import.meta.url);
const ExcelJS = require("exceljs") as typeof import("exceljs");

/**
 * Registro de documentos do projeto (`.xlsx`): situação de cada documento no ciclo, com datas, cliente,
 * obra e aprovação. Só a equipe (decisão do dono, 2026-12-01) — mesmo gate e mesma muralha por disciplina
 * da aba Arquivos. Só lê. `/api` fica fora do middleware: a sessão é conferida aqui.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const user = session.user;
  if (user.mustChangePassword || !user.ativo || user.tipo !== "interno") {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }
  // As duas telas que mostram o item: aba Arquivos do projeto (`projetos:ver`) e diretório geral
  // (`arquivos:ver`). Mesmo piso de sócio de `requirePermission` (só leitura) — sem ele, o sócio que abre a
  // tela pelo piso receberia 403 aqui.
  const podeLer = async (recurso: string, acao: string) =>
    (await can(user, recurso, acao)) || (user.ehSocio && (await canRole("supervisor", recurso, acao)));
  if (!(await podeLer("projetos", "ver")) && !(await podeLer("arquivos", "ver"))) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }

  const { id } = await params;
  const projeto = await projetoVisivel(user, id);
  if (!projeto) return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });

  const { linhas, foraDoTeto } = await carregarRegistroDocumentos(user, projeto.id);
  const geradoEm = new Date();
  const wb = new ExcelJS.Workbook();
  preencherPlanilhaRegistro(
    wb,
    { projetoCodigo: projeto.codigo, projetoNome: projeto.nome, geradoEm, geradoPor: user.name ?? null, foraDoTeto },
    linhas,
  );
  const buffer = Buffer.from(await wb.xlsx.writeBuffer());
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nomeArquivoRegistro(projeto.codigo, geradoEm)}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
