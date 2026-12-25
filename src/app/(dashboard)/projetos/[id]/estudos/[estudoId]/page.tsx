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
import { EstudoVentoGalpaoEditor } from "@/components/estudos/vento-galpao/editor";
import { EstudoVentoCoberturaEditor } from "@/components/estudos/vento-cobertura-isolada/editor";
import { EstudoVentoArcoEditor } from "@/components/estudos/vento-arco/editor";
import { enderecoDoProjeto, localizacaoDoProjeto } from "@/modules/coordenacao/queries";
import { conteudoVazio as conteudoVazioVento } from "@/modules/estudos/vento/conteudo";
import { conteudoVazio as conteudoVazioGalpao } from "@/modules/estudos/vento-galpao/conteudo";
import { conteudoVazio as conteudoVazioCobertura } from "@/modules/estudos/vento-cobertura-isolada/conteudo";
import { conteudoVazio as conteudoVazioArco } from "@/modules/estudos/vento-arco/conteudo";
import { modelos3dDoEstudo, modelosParaVento, vigentesDosModelos } from "@/modules/estudos/vento/leitura";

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
    const [localizacao, enderecoProjeto, modelos] = await Promise.all([localizacaoDoProjeto(id), enderecoDoProjeto(id), modelosParaVento(id)]);
    const doc = estudo.conteudo ?? conteudoVazioVento();
    const vigentes = await vigentesDosModelos(id, doc, modelos);
    // Vista 3D: a conversão de todo IFC que o estudo pode ler (uma leitura nova na tela também acha a sua).
    const idsDaVista = [...modelos.map((m) => m.uploadId), doc.modelos.estruturalUploadId, doc.modelos.arquiteturaUploadId];
    const modelos3d = await modelos3dDoEstudo(user, id, idsDaVista.filter((x): x is string => x !== null));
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
        enderecoProjeto={enderecoProjeto}
        modelos={modelos}
        vigentes={vigentes}
        modelos3d={modelos3d}
      />
    );
  }

  if (estudo.tipo === "vento_galpao") {
    // Mesmas etapas Local e Terreno do edifício; sem modelos IFC (a geometria do galpão é digitada).
    const [localizacao, enderecoProjeto] = await Promise.all([localizacaoDoProjeto(id), enderecoDoProjeto(id)]);
    return (
      <EstudoVentoGalpaoEditor
        projetoId={id}
        estudo={resumo}
        conteudoInicial={estudo.conteudo}
        vazio={conteudoVazioGalpao()}
        podeEditar={podeEditar}
        emValidacao={liberacao.emValidacao}
        totalEstudos={totalEstudos}
        alteracoes={alteracoes}
        quem={user.name}
        localizacaoProjeto={localizacao}
        enderecoProjeto={enderecoProjeto}
      />
    );
  }

  if (estudo.tipo === "vento_cobertura_isolada") {
    // Como o galpão: etapas Local e Terreno do edifício, geometria digitada.
    const [localizacao, enderecoProjeto] = await Promise.all([localizacaoDoProjeto(id), enderecoDoProjeto(id)]);
    return (
      <EstudoVentoCoberturaEditor
        projetoId={id}
        estudo={resumo}
        conteudoInicial={estudo.conteudo}
        vazio={conteudoVazioCobertura()}
        podeEditar={podeEditar}
        emValidacao={liberacao.emValidacao}
        totalEstudos={totalEstudos}
        alteracoes={alteracoes}
        quem={user.name}
        localizacaoProjeto={localizacao}
        enderecoProjeto={enderecoProjeto}
      />
    );
  }

  if (estudo.tipo === "vento_arco") {
    // Como o galpão: etapas Local e Terreno do edifício, geometria digitada.
    const [localizacao, enderecoProjeto] = await Promise.all([localizacaoDoProjeto(id), enderecoDoProjeto(id)]);
    return (
      <EstudoVentoArcoEditor
        projetoId={id}
        estudo={resumo}
        conteudoInicial={estudo.conteudo}
        vazio={conteudoVazioArco()}
        podeEditar={podeEditar}
        emValidacao={liberacao.emValidacao}
        totalEstudos={totalEstudos}
        alteracoes={alteracoes}
        quem={user.name}
        localizacaoProjeto={localizacao}
        enderecoProjeto={enderecoProjeto}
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
