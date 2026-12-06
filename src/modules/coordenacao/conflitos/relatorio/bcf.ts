/**
 * BCF 2.1 dos conflitos de um teste (um tópico por conflito), para abrir no Revit, Navisworks, BIMcollab ou Solibri: a
 * câmera da foto, os dois elementos selecionados (A vermelho, B azul) e a foto. Devolve os arquivos do `.bcfzip` (o zip é
 * do chamador). Os GUIDs do tópico e da vista saem do id do conflito — a mesma exportação dá os mesmos GUIDs, o que deixa
 * pronto um retorno futuro das respostas. PURO (usa os geradores de XML de `bcf/writer.ts`).
 */
import { strToU8 } from "fflate";
import { bcfVersionXml, markupXml, viewpointXml, type Vec3 } from "@/modules/coordenacao/bcf/writer";
import type { AjustesRelatorio } from "@/modules/coordenacao/conflitos/relatorio/ajustes";
import { lerElemento } from "@/modules/coordenacao/conflitos/relatorio/elemento";
import { formatarCm, gravidadeDe, ROTULO_GRAVIDADE } from "@/modules/coordenacao/conflitos/relatorio/gravidade";
import { tipoDoPar } from "@/modules/coordenacao/conflitos/relatorio/resumo";
import type { ConflitoDoRelatorio } from "@/modules/coordenacao/conflitos/relatorio/tipos";
import { ROTULO_SITUACAO, type Situacao } from "@/modules/coordenacao/conflitos/situacao";

/** Situação do teste → TopicStatus (valores usuais do Navisworks/BIMcollab). */
const STATUS_BCF: Record<Situacao, string> = {
  novo: "Open",
  ativo: "Open",
  revisado: "Open",
  aprovado: "Closed",
  resolvido: "Resolved",
};

/** As cores das fotos, em ARGB. */
const COR_A = "FFDC2626";
const COR_B = "FF2563EB";

export type TopicoDoConflito = {
  conflito: ConflitoDoRelatorio;
  /** Câmera da foto em espaço IFC; null = sem modelo ligado (o tópico sai sem vista). */
  camera: { position: Vec3; target: Vec3 } | null;
  /** Foto em JPEG; null = sem foto. */
  foto: Uint8Array | null;
};

function fnv1a(texto: string, semente: number): number {
  let h = semente >>> 0;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Um GUID no formato 8-4-4-4-12, sempre o mesmo para o mesmo texto (não é criptográfico — é só um identificador). */
export function guidDoTexto(texto: string): string {
  const hex = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b].map((s) => fnv1a(texto, s).toString(16).padStart(8, "0")).join("");
  const v = hex.split("");
  v[12] = "5"; // versão
  v[16] = "89ab"[parseInt(v[16], 16) % 4]; // variante
  const h = v.join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

function descricao(c: ConflitoDoRelatorio, teste: string): string {
  const a = lerElemento(c.nomeA, c.classeA);
  const b = lerElemento(c.nomeB, c.classeB);
  const lado = (x: typeof a, arquivo: string) => `${x.nome}${x.idRevit ? ` (ID do Revit ${x.idRevit})` : ""} — ${arquivo}`;
  const partes = [
    `Conflito #${c.numero} do teste "${teste}" (${tipoDoPar(c)}).`,
    `A: ${lado(a, c.arquivoA)}`,
    `B: ${lado(b, c.arquivoB)}`,
    `Penetração: ${formatarCm(c.profundidade)}${c.soPelaCaixa ? " (só pela caixa — confira se o conflito existe)" : ""}.`,
    c.pavimento ? `Pavimento: ${c.pavimento}.` : null,
    `Situação no SenaHub: ${ROTULO_SITUACAO[c.situacao]}.`,
    c.link ? `Abrir no SenaHub: ${c.link}` : null,
    c.comentario ? `\nComentário: ${c.comentario}` : null,
  ];
  return partes.filter((p): p is string => p !== null).join("\n");
}

export function arquivosBcfDosConflitos(
  topicos: readonly TopicoDoConflito[],
  meta: { teste: string; autor: string | null; ajustes: Pick<AjustesRelatorio, "leveAteCm" | "mediaAteCm"> },
): Record<string, Uint8Array> {
  const arquivos: Record<string, Uint8Array> = { "bcf.version": strToU8(bcfVersionXml()) };
  for (const { conflito: c, camera, foto } of topicos) {
    const guid = guidDoTexto(`topico:${c.id}`);
    const viewpointGuid = guidDoTexto(`vista:${c.id}`);
    const a = lerElemento(c.nomeA, c.classeA);
    const b = lerElemento(c.nomeB, c.classeB);
    const g = gravidadeDe(c.profundidade, meta.ajustes);
    arquivos[`${guid}/markup.bcf`] = strToU8(
      markupXml({
        guid,
        title: `#${c.numero} ${a.nome} × ${b.nome}`.slice(0, 200),
        description: descricao(c, meta.teste),
        status: c.situacao,
        statusBcf: STATUS_BCF[c.situacao],
        priority: ROTULO_GRAVIDADE[g],
        labels: [tipoDoPar(c), meta.teste],
        assignedTo: c.responsavel ?? undefined,
        creationDate: c.encontradoEm,
        creationAuthor: meta.autor ?? "SenaHub",
        temViewpoint: camera !== null,
        temSnapshot: camera !== null && foto !== null,
        viewpointGuid,
        snapshot: "snapshot.jpg",
      }),
    );
    if (!camera) continue;
    arquivos[`${guid}/viewpoint.bcfv`] = strToU8(
      viewpointXml({
        guid: viewpointGuid,
        guids: [c.guidA, c.guidB],
        camera,
        coloring: [
          { cor: COR_A, guids: [c.guidA] },
          { cor: COR_B, guids: [c.guidB] },
        ],
      }),
    );
    if (foto) arquivos[`${guid}/snapshot.jpg`] = foto;
  }
  return arquivos;
}
