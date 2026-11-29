// Regra da sincronização EAP → card (puro: sem Prisma, server-only ou Next).
// Dada a EAP e os cards, diz que datas do card mudam e o que merece aviso. Não escreve nada.

import type { Dia } from "@/lib/calendario-trabalho";
import { chaveDoPar, efetivasDaArvore, type LinhaArvore } from "./arvore";
import { emExecucao, type StatusAlvo } from "./trava";

export type LinhaComDatas = LinhaArvore & { inicio: Dia; fim: Dia; pessoas: string[] }; // pessoas = userIds não nulos das atribuições
export type EtapaDoCard = { id: string; etapaId: string; sigla: string; status: StatusAlvo; inicio: Dia | null; prazo: Dia | null };
export type DisciplinaDoCard = { id: string; nome: string; status: StatusAlvo; prazo: Dia | null; responsaveis: string[]; etapas: EtapaDoCard[] };
export type MudancaDoCard =
  | { alvo: "etapa"; id: string; disciplinaId: string; rotulo: string; antes: { inicio: Dia | null; prazo: Dia | null }; depois: { inicio: Dia; prazo: Dia } }
  | { alvo: "disciplina"; id: string; disciplinaId: string; rotulo: string; antes: { prazo: Dia | null }; depois: { prazo: Dia } };
export type TipoAvisoCard = "responsavel_diferente" | "fase_fora_do_card" | "linha_sem_fase" | "fase_sem_linha" | "passa_prazo_projeto";
export type AvisoDoCard = { tipo: TipoAvisoCard; texto: string };
export type PlanoDatasDosCards = { mudancas: MudancaDoCard[]; avisos: AvisoDoCard[] };

// "2026-12-20" → "20/12/2026" (fatia o texto: sem Date, sem fuso)
const dataBr = (d: Dia): string => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

type Faixa = { inicio: Dia; fim: Dia };

function juntar(faixa: Faixa | undefined, l: { inicio: Dia; fim: Dia }): Faixa {
  if (!faixa) return { inicio: l.inicio, fim: l.fim };
  return {
    inicio: l.inicio < faixa.inicio ? l.inicio : faixa.inicio,
    fim: l.fim > faixa.fim ? l.fim : faixa.fim,
  };
}

export function planejarDatasDosCards(e: {
  linhas: readonly LinhaComDatas[];
  disciplinas: readonly DisciplinaDoCard[];
  prazoPlanejado: Dia | null;
  nomeDaPessoa: ReadonlyMap<string, string>;
  siglaDaFase: ReadonlyMap<string, string>; // etapaId → sigla, para fase que o card não tem
}): PlanoDatasDosCards {
  const efetivas = efetivasDaArvore(e.linhas);
  // Linha com filhas é resumo (ex.: a raiz `disc` de cada disciplina no formato "Por disciplina (modelos)"): a fase
  // fica nas filhas, então ela não conta como "linha sem fase".
  const comFilhas = new Set(e.linhas.flatMap((l) => (l.parentId ? [l.parentId] : [])));

  // Agrupa as linhas pela disciplina e fase EFETIVAS.
  type Grupo = {
    tudo?: Faixa; // todas as linhas da disciplina
    porFase: Map<string, Faixa>; // etapaId → faixa
    semFase: boolean;
    pessoas: Set<string>;
  };
  const grupos = new Map<string, Grupo>();
  for (const l of e.linhas) {
    const ef = efetivas.get(l.id);
    if (!ef || ef.disciplinaId === null) continue;
    let g = grupos.get(ef.disciplinaId);
    if (!g) {
      g = { porFase: new Map(), semFase: false, pessoas: new Set() };
      grupos.set(ef.disciplinaId, g);
    }
    g.tudo = juntar(g.tudo, l);
    if (ef.etapaId === null) {
      if (!comFilhas.has(l.id)) g.semFase = true;
    }
    else g.porFase.set(ef.etapaId, juntar(g.porFase.get(ef.etapaId), l));
    for (const p of l.pessoas) g.pessoas.add(p);
  }

  const mudancas: MudancaDoCard[] = [];
  const avisos: AvisoDoCard[] = [];

  for (const d of e.disciplinas) {
    const g = grupos.get(d.id);
    if (!g) {
      // sem nenhuma linha: só as etapas em execução avisam
      for (const et of d.etapas) {
        if (emExecucao(et.status)) {
          avisos.push({
            tipo: "fase_sem_linha",
            texto: `${d.nome} · ${et.sigla}: sem linha na EAP, continua com a data do card.`,
          });
        }
      }
      continue;
    }

    // Responsáveis: pessoa da EAP (com userId) que o card não tem.
    for (const p of g.pessoas) {
      if (d.responsaveis.includes(p)) continue;
      avisos.push({
        tipo: "responsavel_diferente",
        texto: `${d.nome}: ${e.nomeDaPessoa.get(p) ?? p} está na EAP e não é responsável no card.`,
      });
    }

    if (d.etapas.length === 0) {
      // Disciplina sem etapa: só o prazo, pelo maior término.
      if (g.tudo && emExecucao(d.status) && d.prazo !== g.tudo.fim) {
        mudancas.push({
          alvo: "disciplina",
          id: d.id,
          disciplinaId: d.id,
          rotulo: d.nome,
          antes: { prazo: d.prazo },
          depois: { prazo: g.tudo.fim },
        });
      }
      continue;
    }

    const doCard = new Set(d.etapas.map((et) => chaveDoPar(d.id, et.etapaId)));

    for (const et of d.etapas) {
      if (!emExecucao(et.status)) continue;
      const faixa = g.porFase.get(et.etapaId);
      if (!faixa) {
        avisos.push({
          tipo: "fase_sem_linha",
          texto: `${d.nome} · ${et.sigla}: sem linha na EAP, continua com a data do card.`,
        });
        continue;
      }
      if (et.inicio !== faixa.inicio || et.prazo !== faixa.fim) {
        mudancas.push({
          alvo: "etapa",
          id: et.id,
          disciplinaId: d.id,
          rotulo: `${d.nome} · ${et.sigla}`,
          antes: { inicio: et.inicio, prazo: et.prazo },
          depois: { inicio: faixa.inicio, prazo: faixa.fim },
        });
      }
    }

    for (const etapaId of g.porFase.keys()) {
      if (doCard.has(chaveDoPar(d.id, etapaId))) continue;
      const sigla = e.siglaDaFase.get(etapaId) ?? etapaId;
      avisos.push({
        tipo: "fase_fora_do_card",
        texto: `${d.nome}: a EAP tem a fase ${sigla}, que o card não tem.`,
      });
    }

    if (g.semFase) {
      avisos.push({ tipo: "linha_sem_fase", texto: `${d.nome}: há linha na EAP sem fase.` });
    }
  }

  // Prazo do projeto: a mudança que termina depois dele.
  if (e.prazoPlanejado !== null) {
    for (const m of mudancas) {
      if (m.depois.prazo > e.prazoPlanejado) {
        avisos.push({
          tipo: "passa_prazo_projeto",
          texto: `${m.rotulo}: termina em ${dataBr(m.depois.prazo)}, depois do prazo planejado do projeto (${dataBr(e.prazoPlanejado)}).`,
        });
      }
    }
  }

  mudancas.sort((a, b) => comparar(a.rotulo, b.rotulo));
  avisos.sort((a, b) => comparar(a.texto, b.texto));
  return { mudancas, avisos };
}
