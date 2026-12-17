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
 * Modelos que abrem e o aviso. A sobreposição está no espaço do arquivo ESTRUTURAL e o primeiro modelo aberto vira a
 * base da cena: sem a estrutura convertida nada abre (só as caixas, as setas e a frase do brief), porque a arquitetura
 * sozinha poria a cena noutra origem (UTM × local) e as setas longe do modelo. A arquitetura abre depois da estrutura e
 * só quando o estudo a usou (`usaArquitetura`: lida, com prédio e sem origens diferentes); sem `.frag` ela só avisa.
 */
export function modelosDaVista(
  lidos: { estruturalUploadId: string | null; arquiteturaUploadId: string | null },
  info: Modelos3dDoEstudo,
  usaArquitetura: boolean,
): { abrir: ModeloDaVista[]; aviso: string | null } {
  if (!info.acesso) return { abrir: [], aviso: FRASE_SEM_ACESSO };
  const situacao = (id: string) => info.situacao[id] ?? "nao_convertido";
  const est = lidos.estruturalUploadId;
  if (est === null || situacao(est) !== "pronto") {
    return { abrir: [], aviso: est !== null && situacao(est) === "convertendo" ? FRASE_CONVERTENDO : FRASE_NAO_CONVERTIDO };
  }
  const abrir: ModeloDaVista[] = [{ modeloId: est, url: urlDoFrag(est) }];
  const arq = usaArquitetura ? lidos.arquiteturaUploadId : null;
  if (arq === null) return { abrir, aviso: null };
  if (situacao(arq) !== "pronto") return { abrir, aviso: FRASE_ARQUITETURA_NAO_CONVERTIDA };
  return { abrir: [...abrir, { modeloId: arq, url: urlDoFrag(arq) }], aviso: null };
}
