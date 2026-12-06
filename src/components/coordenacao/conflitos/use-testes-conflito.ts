"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { lerConflitosDoTeste } from "@/modules/coordenacao/conflitos/actions";
import type { ConflitoTesteView, GrupoConflitoView, TesteView } from "@/modules/coordenacao/conflitos/queries";
import { CHAVE_EXIBICAO, EXIBICAO_PADRAO, lerExibicao, type PreferenciasExibicao } from "@/modules/coordenacao/conflitos/exibicao";

export type ResultadosDoTeste = { testeId: string; conflitos: ConflitoTesteView[]; grupos: GrupoConflitoView[] };

/**
 * Estado dos testes de conflito na tela do 3D. Fica acima do painel (o painel some ao trocar de aba do trilho e a lista
 * do teste aberto não pode se perder). Os resultados do teste escolhido são lidos quando o painel está à vista.
 */
export function useTestesConflito(testesIniciais: TesteView[], ativo: boolean, testeInicialId?: string) {
  const [testes, setTestes] = useState<TesteView[]>(testesIniciais);
  const [testeId, setTesteId] = useState<string | null>(
    testesIniciais.find((t) => t.id === testeInicialId)?.id ?? testesIniciais[0]?.id ?? null,
  );
  const [resultados, setResultados] = useState<ResultadosDoTeste | null>(null);
  const [lendo, setLendo] = useState(false);
  /** Falha ao ler os conflitos de um teste: some a espera e a tela oferece "Tentar de novo". */
  const [erro, setErro] = useState<{ testeId: string; mensagem: string } | null>(null);
  const [exibicao, setExibicaoEstado] = useState<PreferenciasExibicao>(EXIBICAO_PADRAO);

  useEffect(() => {
    try {
      setExibicaoEstado(lerExibicao(window.localStorage.getItem(CHAVE_EXIBICAO)));
    } catch {
      // Sem localStorage: o padrão.
    }
  }, []);

  const setExibicao = useCallback((p: PreferenciasExibicao) => {
    setExibicaoEstado(p);
    try {
      window.localStorage.setItem(CHAVE_EXIBICAO, JSON.stringify(p));
    } catch {
      // Vale só nesta visita.
    }
  }, []);

  // Teste apagado (por outra pessoa ou aqui): cai no primeiro que sobrou.
  useEffect(() => {
    if (testeId && testes.some((t) => t.id === testeId)) return;
    setTesteId(testes[0]?.id ?? null);
  }, [testes, testeId]);

  const ler = useCallback(async (id: string) => {
    setLendo(true);
    setErro(null);
    try {
      const r = await lerConflitosDoTeste({ testeId: id });
      if (r.ok) setResultados({ testeId: id, ...r.data });
      else {
        setErro({ testeId: id, mensagem: r.error });
        toast.error(r.error);
      }
    } catch {
      setErro({ testeId: id, mensagem: "Não foi possível ler os conflitos do teste. Confira a conexão." });
    } finally {
      setLendo(false);
    }
  }, []);

  useEffect(() => {
    if (!ativo || !testeId || resultados?.testeId === testeId || erro?.testeId === testeId) return;
    void ler(testeId);
  }, [ativo, testeId, resultados?.testeId, erro?.testeId, ler]);

  /** Troca o que uma action devolveu (lista de testes e, se veio, os conflitos do teste). */
  const aplicar = useCallback(
    (d: { testes?: TesteView[]; conflitos?: ConflitoTesteView[]; grupos?: GrupoConflitoView[] }, id?: string) => {
      if (d.testes) setTestes(d.testes);
      if (d.conflitos && d.grupos && id) setResultados({ testeId: id, conflitos: d.conflitos, grupos: d.grupos });
    },
    [],
  );

  const doTeste = resultados && resultados.testeId === testeId ? resultados : null;
  const erroDoTeste = erro && erro.testeId === testeId ? erro.mensagem : null;

  return {
    testes,
    testeId,
    setTesteId,
    teste: testes.find((t) => t.id === testeId) ?? null,
    conflitos: doTeste?.conflitos ?? [],
    grupos: doTeste?.grupos ?? [],
    lendo: lendo || (!!testeId && !doTeste && ativo && !erroDoTeste),
    erro: erroDoTeste,
    aplicar,
    setResultados,
    recarregar: () => (testeId ? ler(testeId) : Promise.resolve()),
    exibicao,
    setExibicao,
  };
}

export type EstadoTestes = ReturnType<typeof useTestesConflito>;
