import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireInterno, requirePermission } from "@/lib/session";
import { projetoVisivel } from "@/modules/planejamento/queries";
import {
  alteracoesDoEstudo,
  contarEstudosDoProjeto,
  estudoDoProjeto,
  liberacaoDosEstudos,
  podeEditarEstudosDoProjeto,
} from "@/modules/estudos/queries";
import { EstudoEditor } from "@/components/estudos/estudo-editor";
import { EstudoCargasDemandaEditor } from "@/components/estudos/cargas-demanda/editor";
import { EstudoVentoEditor } from "@/components/estudos/vento/editor";
import { localizacaoDoProjeto } from "@/modules/coordenacao/queries";
import { conteudoVazio as conteudoVazioVento } from "@/modules/estudos/vento/conteudo";
import { modelosParaVento, vigentesDosModelos } from "@/modules/estudos/vento/leitura";

export const metadata: Metadata = { title: "Estudo — projeto" };

export default async function EstudoPage({ params }: { params: Promise<{ id: string; estudoId: string }> }) {
  const user = await requireInterno();
  await requirePermission("ferramentas", "usar");
  const { id, estudoId } = await params;
  // `estudoDoProjeto` recorta por projeto: um id de outro projeto não abre por esta rota.
  const [projeto, estudo] = await Promise.all([projetoVisivel(user, id), estudoDoProjeto(id, estudoId)]);
  if (!projeto || !estudo) notFound();
  // A liberação é a do motor DESTE tipo de estudo (cada um tem a sua validação).
  const liberacao = await liberacaoDosEstudos(user, estudo.tipo);
  if (!liberacao.liberado) notFound();

  const [podeEditar, alteracoes, totalEstudos] = await Promise.all([
    podeEditarEstudosDoProjeto(user, id),
    alteracoesDoEstudo(estudoId),
    contarEstudosDoProjeto(id),
  ]);
  const resumo = { id: estudo.id, nome: estudo.nome, versao: estudo.versao, atualizadoPor: estudo.atualizadoPor, atualizadoEm: estudo.atualizadoEm };

  if (estudo.tipo === "vento") {
    // Localização do projeto (Coordenação) e os IFCs vigentes: lidos aqui, no servidor; a tela só escolhe entre eles.
    const [localizacao, modelos] = await Promise.all([localizacaoDoProjeto(id), modelosParaVento(id)]);
    const vigentes = await vigentesDosModelos(id, estudo.conteudo ?? conteudoVazioVento(), modelos);
    return (
      <EstudoVentoEditor
        projetoId={id}
        estudo={resumo}
        conteudoInicial={estudo.conteudo}
        podeEditar={podeEditar}
        emValidacao={liberacao.emValidacao}
        totalEstudos={totalEstudos}
        alteracoes={alteracoes}
        quem={user.name}
        localizacaoProjeto={localizacao}
        modelos={modelos}
        vigentes={vigentes}
      />
    );
  }

  if (estudo.tipo === "cargas_demanda") {
    return (
      <EstudoCargasDemandaEditor
        projetoId={id}
        estudo={resumo}
        conteudoInicial={estudo.conteudo}
        podeEditar={podeEditar}
        emValidacao={liberacao.emValidacao}
        totalEstudos={totalEstudos}
        alteracoes={alteracoes}
      />
    );
  }

  return (
    <EstudoEditor
      projetoId={id}
      estudo={resumo}
      conteudoInicial={estudo.conteudo}
      podeEditar={podeEditar}
      emValidacao={liberacao.emValidacao}
      totalEstudos={totalEstudos}
      alteracoes={alteracoes}
    />
  );
}
