import { z } from "zod";

export const converterModeloSchema = z.object({
  // modeloId: uploadId cru (disciplina) ou `d:<documentoVersaoId>` (recebido do cliente).
  modeloId: z.string().min(1),
});

// Tira o modelo da Compatibilização (incluir: false) ou devolve (true). A série é resolvida no servidor.
export const modeloNaCompatibilizacaoSchema = z.object({
  projetoId: z.string().min(1),
  modeloId: z.string().min(1),
  incluir: z.boolean(),
});

// Realinhamento (offset) de um IFC por um vetor (dx,dy,dz) em METROS, espaço IFC (Z-up).
// O alcance é revalidado no núcleo puro (validarVetor); aqui só barra NaN/Infinity cedo.
const componenteVetor = z.number().finite();
export const realinharModeloSchema = z.object({
  uploadId: z.string().min(1),
  dx: componenteVetor,
  dy: componenteVetor,
  dz: componenteVetor,
  // Giro em planta (graus, anti-horário visto de cima) em torno do pivô (x, y) em
  // metros, espaço IFC do arquivo — o centro do modelo na prévia. Sem giro, o pivô
  // não importa. Alcance revalidado no núcleo (validarRotacao).
  rotacaoGraus: z.number().finite().default(0),
  pivoX: componenteVetor.default(0),
  pivoY: componenteVetor.default(0),
});

// Georreferenciamento (#9) — IfcMapConversion, IFC4-only. Alcance revalidado no
// núcleo puro (validarGeorref); aqui só barra NaN/Infinity/tipo cedo.
export const lerGeorrefSchema = z.object({ uploadId: z.string().min(1) });

export const gravarGeorrefSchema = z.object({
  uploadId: z.string().min(1),
  crsName: z.string().trim().min(1, "Informe o CRS de destino.").max(120),
  eastings: z.number().finite(),
  northings: z.number().finite(),
  orthogonalHeight: z.number().finite(),
  rotacaoGraus: z.number().finite(),
  escala: z.number().positive().finite().nullish(),
});

const cameraSchema = z.object({
  position: z.tuple([z.number(), z.number(), z.number()]),
  target: z.tuple([z.number(), z.number(), z.number()]),
});

export const criarApontamentoSchema = z.object({
  projetoId: z.string().min(1),
  // Ausente/nulo quando o apontamento é sobre um IFC recebido do cliente (sem disciplina).
  disciplinaId: z.string().min(1).nullish(),
  uploadId: z.string().min(1),
  titulo: z.string().trim().min(1, "Dê um título ao apontamento.").max(200),
  texto: z.string().trim().min(1, "Descreva o apontamento.").max(1000),
  guids: z.array(z.string()).max(200),
  camera: cameraSchema,
});

// Importação de tópico BCF (#3) — quase igual ao criar apontamento, mas com bcfGuid
// (dedup) e texto/título mais tolerantes (BCF de terceiros nem sempre tem descrição).
export const importarTopicoBcfSchema = z.object({
  projetoId: z.string().min(1),
  disciplinaId: z.string().min(1).nullish(),
  uploadId: z.string().min(1),
  bcfGuid: z.string().min(1),
  titulo: z.string().trim().max(200),
  texto: z.string().trim().max(1000),
  guids: z.array(z.string()).max(500),
  camera: cameraSchema,
  /** Status do tópico no BCF, já traduzido (`statusDeBcf`). Só vale para o apontamento novo. */
  status: z.enum(["aberta", "resolvida", "fechada"]).default("aberta"),
  /** Última alteração do tópico no outro software (ISO). Na reimportação, decide se o status do arquivo entra. */
  alteradoEm: z.string().datetime().nullable().default(null),
  comentarios: z
    .array(
      z.object({
        guid: z.string().trim().min(1).max(100),
        autor: z.string().trim().max(200),
        data: z.string().datetime().nullable(),
        texto: z.string().trim().min(1).max(4000),
      }),
    )
    .max(500)
    .default([]),
});

export const editarApontamentoSchema = z.object({
  id: z.string().min(1),
  titulo: z.string().trim().min(1, "Dê um título ao apontamento.").max(200),
  texto: z.string().trim().min(1, "Descreva o apontamento.").max(1000),
});

export const idApontamentoSchema = z.object({ id: z.string().min(1) });

// Vistas salvas (câmera + modelos visíveis + corte) — espelha CameraApontamento/CorteConfig.
const corteSchema = z.object({
  eixo: z.enum(["x", "y", "z"]),
  posicao: z.number().min(0).max(1),
  invertido: z.boolean(),
});

export const criarVistaSchema = z.object({
  projetoId: z.string().min(1),
  nome: z.string().trim().min(1, "Dê um nome à vista.").max(120),
  // `referencia`: modelo em cujo referencial a câmera foi gravada (`cameraParaGravar`).
  camera: cameraSchema.extend({ referencia: z.string().min(1).max(200).optional() }),
  modelosVisiveis: z.array(z.string().min(1)).max(50),
  corte: corteSchema.nullish(),
});

export const idVistaSchema = z.object({ id: z.string().min(1) });
export const vistaNoPortalSchema = idVistaSchema.extend({ noPortal: z.boolean() });

/** Localização do projeto para a insolação: latitude/longitude em graus decimais, norte em graus (horário). */
export const localizacaoSchema = z.object({
  projetoId: z.string().min(1),
  latitude: z.number().min(-90, "Latitude entre -90 e 90.").max(90, "Latitude entre -90 e 90."),
  longitude: z.number().min(-180, "Longitude entre -180 e 180.").max(180, "Longitude entre -180 e 180."),
  norteGraus: z.number().min(-360, "Ângulo do norte entre -360 e 360.").max(360, "Ângulo do norte entre -360 e 360."),
});

export const renomearVistaSchema = idVistaSchema.extend({
  nome: z.string().trim().min(1, "Dê um nome à vista.").max(120),
});

// Envio dos apontamentos = criação da tarefa (espelha pendencias). Campos opcionais
// vêm da janela de confirmação (TarefaDialog); ausentes caem nos defaults do servidor.
export const enviarApontamentosSchema = z.object({
  projetoId: z.string().min(1),
  titulo: z.string().trim().min(1).max(200).optional(),
  descricao: z.string().max(2000).optional(),
  statusId: z.string().optional(),
  prazo: z.string().optional(),
  prioridade: z.string().optional(),
  responsaveisIds: z.array(z.string()).optional(),
  dependeDeIds: z.array(z.string()).optional(),
});
