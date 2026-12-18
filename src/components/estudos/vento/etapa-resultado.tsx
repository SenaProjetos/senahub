"use client";

import { useMemo, useState, useTransition } from "react";
import { FolderInput, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CabecalhoCartao } from "@/components/ferramentas/cartoes-condicoes";
import { Segmentado } from "@/components/ferramentas/segmentado";
import { fmtTela } from "@/components/ferramentas/tabela-cargas";
import { CartaoTqs } from "@/components/ferramentas/vento/cartao-tqs";
import { CartaoVerificacoes } from "@/components/ferramentas/vento/cartao-verificacoes";
import { ElevacaoForcas } from "@/components/ferramentas/vento/elevacao-forcas";
import { ListaPendencias } from "@/components/ferramentas/vento/lista-pendencias";
import { PainelCa, type LinhaCa } from "@/components/ferramentas/vento/painel-ca";
import { TabelaForcas } from "@/components/ferramentas/vento/tabela-forcas";
import { esforcosAcumulados } from "@/modules/ferramentas/calc/vento/esforcos";
import { blocoTqs, notaDoAtritoNaDirecao } from "@/modules/ferramentas/calc/vento/tqs";
import { DIRECOES, type Direcao } from "@/modules/ferramentas/calc/vento/tipos";
import { geometriaDaSobreposicao } from "@/modules/coordenacao/viewer/vento-sobreposicao";
import { num, verificacoesDoEdificio, type CaManualTela } from "@/modules/ferramentas/vento-tela";
import { salvarMemoriaVentoNosArquivosAction } from "@/modules/estudos/vento/acoes-vento";
import type { ConteudoVento } from "@/modules/estudos/vento/conteudo";
import {
  caManualAtual,
  caVencidos,
  definirCaManual,
  descartarCaManual,
  MOTIVO_PENDENCIAS_NA_MEMORIA,
  reusarCaManual,
  type CalculoDoEstudo,
  type CaVencido,
} from "@/modules/estudos/vento/entrada-do-estudo";
import { modelosDaVista, type Modelos3dDoEstudo } from "@/modules/estudos/vento/vista-3d";

import { chamarAcao } from "./chamar-acao";
import { idDoAlvo, type PropsEtapa } from "./comum";
import { VistaVento3D } from "./vista-3d";

type Props = PropsEtapa & {
  estudoId: string;
  calc: CalculoDoEstudo;
  alterado: boolean;
  onIrPara: (alvo: string) => void;
  modelos3d: Modelos3dDoEstudo;
};

const MOTIVO_SALVAR_ANTES = "Salve o estudo antes: a memória sai com o que está salvo.";
const FALHA_ARQUIVOS =
  "O servidor não respondeu. Veja em Geral → Memórias de cálculo se a memória já está lá antes de tentar de novo.";

const ROTULO_DIRECAO: Record<Direcao, string> = { 0: "0° (+U)", 90: "90° (+V)", 180: "180° (−U)", 270: "270° (−V)" };
const OPCOES_DIRECAO = DIRECOES.map((d) => ({ valor: String(d) as `${Direcao}`, rotulo: ROTULO_DIRECAO[d] }));
type Vista = "elevacao" | "3d";
const OPCOES_VISTA: { valor: Vista; rotulo: string }[] = [
  { valor: "elevacao", rotulo: "Elevação" },
  { valor: "3d", rotulo: "3D" },
];

const textoDoNumero = (n: number) => (n > 0 ? String(n).replace(".", ",") : "");

/** Ca manual do documento como texto dos campos do painel. */
function caManualParaTela(m: ConteudoVento["caManual"]): Record<string, CaManualTela> {
  return Object.fromEntries(Object.entries(m).map(([k, c]) => [k, { valor: textoDoNumero(c.valor), justificativa: c.justificativa }]));
}

/**
 * Etapa 5 — Resultado: pendências (com "Ir para"), o Ca por faixa (com o Ca manual justificado), o bloco do TQS, as
 * verificações, as forças por pavimento e direção, a exportação da memória e "Salvar nos arquivos do projeto".
 */
export function EtapaResultado(p: Props) {
  const { doc, atualizar, podeEditar, estudoId, calc, alterado, onIrPara, modelos3d } = p;
  const [direcao, setDirecao] = useState<Direcao>(0);
  const [vista, setVista] = useState<Vista>("elevacao");
  const [destacar, setDestacar] = useState<number | null>(null);
  const [salvando, startSalvar] = useTransition();

  // Texto do Ca manual enquanto a pessoa digita; refeito do documento quando ele muda por fora (reusar, descartar).
  const valendo = caManualAtual(doc, calc.geometria);
  const vencidos = caVencidos(doc, calc.geometria);
  const atual = JSON.stringify(valendo);
  const [sinc, setSinc] = useState(atual);
  const [manual, setManual] = useState(() => caManualParaTela(valendo));
  if (atual !== sinc) {
    setSinc(atual);
    setManual(caManualParaTela(valendo));
  }
  function setCaManual(chave: string, v: CaManualTela) {
    setManual((m) => ({ ...m, [chave]: v }));
    const valor = num(v.valor);
    const proximo = definirCaManual(doc, chave, { valor: Number.isFinite(valor) && valor > 0 ? valor : 0, justificativa: v.justificativa });
    setSinc(JSON.stringify(caManualAtual(proximo)));
    atualizar(() => proximo);
  }

  const { entrada, resultado } = calc;
  const pendencias = calc.pendencias.map((x) => ({ texto: x.mensagem, campo: x.alvo }));
  const linhasCa: LinhaCa[] = resultado
    ? resultado.ca.map((c) => ({
        chave: `${c.faixa}:${c.direcao}`,
        faixa: doc.faixas[c.faixa]?.nome.trim() || `Faixa ${c.faixa + 1}`,
        vento: c.direcao === 0 ? "0° e 180°" : "90° e 270°",
        hSobreL1: c.hSobreL1,
        l1SobreL2: c.l1SobreL2,
        abaco: c.abaco,
        ca: c.ca,
      }))
    : [];
  const linhasDir = resultado?.porDirecao[direcao] ?? null;
  // Centro do prédio e das faixas pelos contornos lidos, nos eixos do estudo (a vista 3D põe as caixas e as setas ali).
  const pavimentosGeo = calc.geometria.ok ? calc.geometria.pavimentos : null;
  const geometria3d = useMemo(
    () => geometriaDaSobreposicao(pavimentosGeo ?? [], doc.faixas, doc.cotaTerreno, doc.eixos.anguloGraus, doc.local.norteGraus),
    [pavimentosGeo, doc.faixas, doc.cotaTerreno, doc.eixos.anguloGraus, doc.local.norteGraus],
  );
  // A arquitetura só abre se o estudo a usou: com origens diferentes a geometria ignora a arquitetura (outro referencial).
  const usaArquitetura = calc.geometria.ok && calc.geometria.arquitetura !== null && !calc.geometria.origensDiferentes;
  const vista3d = modelosDaVista(doc.modelos, modelos3d, usaArquitetura);
  const base = linhasDir ? esforcosAcumulados(linhasDir).at(-1) : undefined;
  const linhaDaBase = base && (
    <p className="text-sm">
      Na base: cortante <strong className="font-mono tabular-nums">{fmtTela(base.cortante, 2)} kN</strong> e momento{" "}
      <strong className="font-mono tabular-nums">{fmtTela(base.momento, 2)} kN·m</strong>.
    </p>
  );

  const motivoExportar = pendencias.length > 0 ? MOTIVO_PENDENCIAS_NA_MEMORIA : alterado ? MOTIVO_SALVAR_ANTES : undefined;
  const motivoArquivos = motivoExportar ?? (!podeEditar ? "Somente leitura." : undefined);

  function salvarNosArquivos() {
    startSalvar(async () => {
      const r = await chamarAcao(() => salvarMemoriaVentoNosArquivosAction({ estudoId }), FALHA_ARQUIVOS);
      if (!r.ok) return void toast.error(r.error);
      toast.success("Memória salva nos arquivos do projeto (Geral → Memórias de cálculo).");
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <ListaPendencias pendencias={pendencias} avisos={calc.avisos} onIrPara={onIrPara} />
          <Card className="gap-0 py-0">
            <CabecalhoCartao titulo="Memória de cálculo" />
            <div className="space-y-2 p-4">
              <div className="flex flex-wrap gap-2">
                {(["pdf", "docx", "xlsx"] as const).map((f) => (
                  <Button
                    key={f}
                    type="button"
                    size="sm"
                    variant={f === "pdf" ? "default" : "outline"}
                    disabled={!!motivoExportar}
                    title={motivoExportar}
                    render={motivoExportar ? undefined : <a href={`/api/estudos/${estudoId}/memoria?formato=${f}`} download />}
                  >
                    {f === "pdf" ? "Baixar PDF" : f === "docx" ? "Baixar Word" : "Baixar Excel"}
                  </Button>
                ))}
                <Button type="button" size="sm" variant="outline" disabled={!!motivoArquivos || salvando} title={motivoArquivos} onClick={salvarNosArquivos}>
                  {salvando ? <Loader2 aria-hidden className="mr-1.5 size-4 animate-spin" /> : <FolderInput aria-hidden className="mr-1.5 size-4" />}
                  Salvar nos arquivos do projeto
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {motivoExportar ?? "A memória sai com o que está salvo. O Excel traz as forças por pavimento prontas para o TQS/CYPE."}
              </p>
            </div>
          </Card>
          {entrada && resultado && <CartaoTqs bloco={blocoTqs(entrada, resultado, doc.eixos.anguloGraus)} />}
        </div>
        <div className="min-w-0 space-y-4">
          {resultado && (
            <div id={idDoAlvo("ca")} tabIndex={-1} className="outline-none">
              <PainelCa linhas={linhasCa} manual={manual} onChange={(chave, v) => podeEditar && setCaManual(chave, v)} turbulencia={doc.turbulencia} />
            </div>
          )}
          {vencidos.length > 0 && <CaVencidos vencidos={vencidos} podeEditar={podeEditar} atualizar={atualizar} />}
          {entrada && resultado && <CartaoVerificacoes verificacoes={verificacoesDoEdificio(entrada, resultado)} />}
          {!resultado && <p className="rounded-md border p-4 text-sm text-muted-foreground">O resultado aparece quando as pendências que impedem a conta estiverem resolvidas.</p>}
        </div>
      </div>

      {entrada && resultado && (
        <Card className="gap-0 py-0">
          <CabecalhoCartao titulo="Forças por pavimento" />
          <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
            <Segmentado
              opcoes={OPCOES_DIRECAO}
              valor={String(direcao) as `${Direcao}`}
              onChange={(v) => setDirecao(Number(v) as Direcao)}
              rotulo="Direção do vento"
              className="w-full max-w-lg"
            />
            <Segmentado opcoes={OPCOES_VISTA} valor={vista} onChange={setVista} rotulo="Vista" className="w-40" />
          </div>
          {vista === "3d" ? (
            <div className="space-y-4 p-4">
              <VistaVento3D
                entrada={entrada}
                resultado={resultado}
                direcao={direcao}
                geometria={geometria3d}
                modelos={vista3d.abrir}
                aviso={vista3d.aviso}
              />
              {linhasDir ? (
                <div className="min-w-0 space-y-2">
                  <TabelaForcas
                  entrada={entrada}
                  linhas={linhasDir}
                  destacar={destacar}
                  onDestacar={setDestacar}
                  notaAtrito={notaDoAtritoNaDirecao(entrada, resultado, direcao)}
                />
                  {linhaDaBase}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Sem a tabela desta direção: falta o Ca de alguma faixa. Informe o Ca manual com a justificativa.</p>
              )}
            </div>
          ) : linhasDir ? (
            <div className="grid items-start gap-4 p-4 2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <ElevacaoForcas entrada={entrada} resultado={resultado} direcao={direcao} destacar={destacar} onDestacar={setDestacar} />
              <div className="min-w-0 space-y-2">
                <TabelaForcas
                  entrada={entrada}
                  linhas={linhasDir}
                  destacar={destacar}
                  onDestacar={setDestacar}
                  notaAtrito={notaDoAtritoNaDirecao(entrada, resultado, direcao)}
                />
                {linhaDaBase}
              </div>
            </div>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">Sem a tabela desta direção: falta o Ca de alguma faixa. Informe o Ca manual com a justificativa.</p>
          )}
        </Card>
      )}
    </div>
  );
}

/**
 * Ca manual digitado para outra geometria: fora da conta, com o valor e a justificativa à vista. Enquanto a faixa dele
 * existe é pendência: usar de novo (a pessoa reviu) ou descartar.
 */
function CaVencidos({ vencidos, podeEditar, atualizar }: { vencidos: CaVencido[] } & Pick<PropsEtapa, "podeEditar" | "atualizar">) {
  return (
    <Card className="gap-0 border-warning/40 py-0">
      <CabecalhoCartao titulo={`Ca manual fora da conta (${vencidos.length})`} />
      <p className="border-b px-4 py-2 text-xs text-muted-foreground">
        {vencidos.every((c) => c.antigo)
          ? "Estes valores foram digitados antes desta versão do estudo e precisam de conferência."
          : "A faixa, os eixos, a cota do terreno ou a turbulência mudaram depois que estes valores foram justificados."}{" "}
        O cálculo voltou ao ábaco.
      </p>
      <ul>
        {vencidos.map((c) => (
          <li key={c.chave} id={idDoAlvo(`ca-vencido-${c.chave}`)} tabIndex={-1} className="space-y-2 border-t px-4 py-3 text-sm outline-none first:border-t-0">
            <p className="font-medium break-words">
              {c.rotulo}: Ca <span className="font-mono tabular-nums">{c.valor > 0 ? fmtTela(c.valor, 2) : "—"}</span>
            </p>
            <p className="text-xs break-words text-muted-foreground">{c.justificativa.trim() || "Sem justificativa."}</p>
            <div className="flex flex-wrap items-center gap-2">
              {c.podeUsar && (
                <Button type="button" size="sm" variant="outline" disabled={!podeEditar} onClick={() => atualizar((d) => reusarCaManual(d, c.chave))}>
                  Revi: usar de novo
                </Button>
              )}
              <Button type="button" size="sm" variant="ghost" disabled={!podeEditar} onClick={() => atualizar((d) => descartarCaManual(d, c.chave))}>
                Descartar
              </Button>
              {!c.podeUsar && (
                <span className="text-xs text-muted-foreground">
                  {c.guardado
                    ? "Guardado só para consulta: copie o texto, se ainda servir."
                    : c.antigo
                      ? "Digitado antes desta versão do estudo. Se ainda servir, digite o valor de novo no painel acima e descarte este."
                      : "As faixas ou os eixos de agora são outros. Se ainda servir, digite o valor na faixa certa, no painel acima, e descarte este."}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
