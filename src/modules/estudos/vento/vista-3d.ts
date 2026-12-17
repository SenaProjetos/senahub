/**
 * Vista 3D do estudo de vento (Task 12B) — **puro**: que modelos do estudo abrem no visualizador e a frase quando não
 * abrem. Quem decide o acesso e a situação da conversão é o servidor (`modelos3dDoEstudo` em `leitura.ts`, a mesma
 * regra da rota do `.frag`); aqui só se escolhe o que mostrar.
 */

/** Situação da conversão `.frag` de um upload: `pronto` abre, `convertendo` está na fila ou rodando. */
export type SituacaoModelo3d = "pronto" | "convertendo" | "nao_convertido";

/** O que o servidor diz: sem acesso não há situação (nada do modelo vai para a tela). Chave = uploadId. */
export type Modelos3dDoEstudo = { acesso: boolean; situacao: Record<string, SituacaoModelo3d> };

export const FRASE_NAO_CONVERTIDO = "O modelo ainda não foi convertido para o visualizador.";
export const FRASE_CONVERTENDO = `${FRASE_NAO_CONVERTIDO} A conversão está em andamento: recarregue a página em alguns minutos.`;
export const FRASE_SEM_ACESSO =
  "Seu perfil de acesso não libera o visualizador de modelos (Compatibilização): a vista mostra só as caixas e as setas.";
export const FRASE_ARQUITETURA_NAO_CONVERTIDA = "A arquitetura ainda não foi convertida para o visualizador: a vista mostra só a estrutura.";

export type ModeloDaVista = { modeloId: string; url: string };

/** Rota do `.frag` de um upload (a da Coordenação; ela confere o acesso de novo). */
export const urlDoFrag = (uploadId: string) => `/api/coordenacao/frag/${encodeURIComponent(uploadId)}`;

/**
 * Modelos que abrem (estrutura primeiro, depois a arquitetura, só os convertidos) e o aviso. A frase do brief vale
 * para a estrutura sem `.frag`; a arquitetura sem `.frag` só avisa.
 */
export function modelosDaVista(
  lidos: { estruturalUploadId: string | null; arquiteturaUploadId: string | null },
  info: Modelos3dDoEstudo,
): { abrir: ModeloDaVista[]; aviso: string | null } {
  if (!info.acesso) return { abrir: [], aviso: FRASE_SEM_ACESSO };
  const situacao = (id: string) => info.situacao[id] ?? "nao_convertido";
  const abrir: ModeloDaVista[] = [];
  let aviso: string | null = null;
  const est = lidos.estruturalUploadId;
  if (est === null || situacao(est) !== "pronto") {
    aviso = est !== null && situacao(est) === "convertendo" ? FRASE_CONVERTENDO : FRASE_NAO_CONVERTIDO;
  } else {
    abrir.push({ modeloId: est, url: urlDoFrag(est) });
  }
  const arq = lidos.arquiteturaUploadId;
  if (arq !== null) {
    if (situacao(arq) === "pronto") abrir.push({ modeloId: arq, url: urlDoFrag(arq) });
    else if (aviso === null) aviso = FRASE_ARQUITETURA_NAO_CONVERTIDA;
  }
  return { abrir, aviso };
}
