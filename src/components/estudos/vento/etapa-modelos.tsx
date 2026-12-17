"use client";

import { useMemo, useState, useTransition } from "react";
import { Box, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CampoNumero } from "@/components/estudos/cargas-demanda/campos";
import { CabecalhoCartao } from "@/components/ferramentas/cartoes-condicoes";
import { fmtTela } from "@/components/ferramentas/tabela-cargas";
import { formatarDataHora } from "@/lib/utils";
import { svgPlanta } from "@/modules/ferramentas/memoria/diagramas/vento-planta";
import { lerModelosVentoAction } from "@/modules/estudos/vento/acoes-vento";
import { MAX_FAIXAS, type ConteudoVento } from "@/modules/estudos/vento/conteudo";
import {
  aplicarLeituraDosModelos,
  avisoDasLarguras,
  avisoDoTerrenoNasFaixas,
  contornoDosEixos,
  escolherPredio,
  inserirFaixaEmbaixo,
  modeloMudou,
  mudarCotaTerreno,
  mudarFaixa,
  remedirLarguras,
  removerFaixa,
  reproporFaixas,
  sugestaoDosModelos,
  type GeometriaDoDocumento,
} from "@/modules/estudos/vento/entrada-do-estudo";
import { MOTIVO_MESMO_MODELO, preSelecao, vigentesNaTela, type ModeloIfcOpcao } from "@/modules/estudos/vento/modelos-ifc";

import { chamarAcao } from "./chamar-acao";
import { Aviso, BotaoConfirmar, idDoAlvo, RotuloCampo, type PropsEtapa } from "./comum";

const SEM_ARQUITETURA = "__sem__";
const FALHA_LEITURA =
  "A leitura dos modelos não terminou: o servidor não respondeu a tempo. O que está na tela continua aqui; espere um pouco e leia de novo.";

type Props = PropsEtapa & {
  estudoId: string;
  opcoes: ModeloIfcOpcao[];
  vigentes: { estrutural: string | null; arquitetura: string | null };
  geo: GeometriaDoDocumento;
};

const rotuloModelo = (o: ModeloIfcOpcao) => `${o.disciplinaNome} · ${o.nomeArquivo} (v${o.versao})`;

/** Escolha inicial dos selects: o que o estudo leu (ou o vigente da série dele), senão a pré-seleção pela disciplina. */
function escolhaInicial(doc: ConteudoVento, opcoes: ModeloIfcOpcao[], vigentes: Props["vigentes"]) {
  const existe = (id: string | null) => (id !== null && opcoes.some((o) => o.uploadId === id) ? id : null);
  const pre = preSelecao(opcoes);
  const lido = doc.modelos.estruturalUploadId !== null;
  return {
    estrutural: existe(doc.modelos.estruturalUploadId) ?? existe(vigentes.estrutural) ?? pre.estrutural,
    arquitetura: lido ? (existe(doc.modelos.arquiteturaUploadId) ?? existe(vigentes.arquitetura)) : pre.arquitetura,
  };
}

/** Nome da faixa: o documento guarda sem espaço nas pontas, e o campo mantém o espaço que a pessoa está digitando. */
function CampoNomeDaFaixa({ rotulo, nome, desabilitado, onChange }: { rotulo: string; nome: string; desabilitado: boolean; onChange: (nome: string) => void }) {
  const [texto, setTexto] = useState(nome);
  return (
    <Input
      aria-label={rotulo}
      value={texto.trim() === nome ? texto : nome}
      maxLength={60}
      disabled={desabilitado}
      onChange={(e) => {
        setTexto(e.target.value);
        onChange(e.target.value);
      }}
      className="h-8 min-w-28 rounded-sm"
    />
  );
}

/**
 * Etapa 2 — Modelos: os IFCs da estrutura e da arquitetura (lidos no servidor, só desta lista), o prédio, o pareamento
 * dos pavimentos pela cota, a planta com os eixos U/V, a cota do terreno e as faixas — cada um para confirmar.
 */
export function EtapaModelos(p: Props) {
  const { doc, atualizar, podeEditar, estudoId, opcoes, geo } = p;
  const vigentes = vigentesNaTela(doc.modelos, opcoes, p.vigentes);
  const [escolha, setEscolha] = useState(() => escolhaInicial(doc, opcoes, vigentes));
  const [lendo, startLeitura] = useTransition();
  const mudou = modeloMudou(doc, vigentes);

  const mesmo = escolha.estrutural !== null && escolha.estrutural === escolha.arquitetura;
  const motivoLer = !podeEditar ? "Somente leitura." : escolha.estrutural === null ? "Escolha o modelo estrutural." : mesmo ? MOTIVO_MESMO_MODELO : undefined;

  function ler(ids = escolha) {
    if (!ids.estrutural) return;
    const estruturalUploadId = ids.estrutural;
    startLeitura(async () => {
      const r = await chamarAcao(() => lerModelosVentoAction({ estudoId, estruturalUploadId, arquiteturaUploadId: ids.arquitetura }), FALHA_LEITURA);
      if (!r.ok) return void toast.error(r.error);
      const lidoEm = new Date().toISOString();
      atualizar((d) => aplicarLeituraDosModelos(d, { geometrias: r.data.geometrias, estruturalUploadId, arquiteturaUploadId: ids.arquitetura, lidoEm }));
      const predios = r.data.geometrias.find((g) => g.uploadId === estruturalUploadId)?.predios.length ?? 0;
      toast.success(
        predios > 1
          ? `Modelos lidos. O modelo estrutural tem ${predios} prédios: confira o prédio do estudo.`
          : "Modelos lidos. Confira o pareamento, a planta e as faixas, e salve o estudo.",
      );
    });
  }

  function lerDeNovo() {
    const ids = {
      estrutural: vigentes.estrutural ?? escolha.estrutural,
      arquitetura: doc.modelos.arquiteturaUploadId === null ? null : (vigentes.arquitetura ?? escolha.arquitetura),
    };
    setEscolha(ids);
    ler(ids);
  }

  const leitura = doc.modelos.geometria.find((g) => g.uploadId === doc.modelos.estruturalUploadId);

  return (
    <div className="space-y-4">
      <Card id={idDoAlvo("modelos")} tabIndex={-1} className="gap-0 py-0 outline-none">
        <CabecalhoCartao n={1} titulo="Modelos IFC do projeto" />
        {opcoes.length === 0 ? (
          <EmptyState
            icon={Box}
            title="Nenhum modelo IFC neste projeto"
            description="Envie os IFCs da estrutura e da arquitetura nos arquivos das disciplinas do projeto. Eles aparecem aqui na versão vigente."
          />
        ) : (
          <div className="space-y-3 p-4">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="min-w-0 space-y-1">
                <RotuloCampo htmlFor="vento-ifc-estrutural">Estrutura (cota das lajes)</RotuloCampo>
                <Select value={escolha.estrutural} disabled={!podeEditar || lendo} onValueChange={(v) => setEscolha((e) => ({ ...e, estrutural: v }))}>
                  <SelectTrigger id="vento-ifc-estrutural" className="h-8 w-full min-w-0 rounded-sm">
                    <SelectValue placeholder="Escolha o IFC estrutural" />
                  </SelectTrigger>
                  <SelectContent>
                    {opcoes.map((o) => (
                      <SelectItem key={o.uploadId} value={o.uploadId}>
                        {rotuloModelo(o)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-1">
                <RotuloCampo htmlFor="vento-ifc-arquitetura">Arquitetura (fachada e topo)</RotuloCampo>
                <Select
                  value={escolha.arquitetura ?? SEM_ARQUITETURA}
                  disabled={!podeEditar || lendo}
                  onValueChange={(v) => setEscolha((e) => ({ ...e, arquitetura: v && v !== SEM_ARQUITETURA ? v : null }))}
                >
                  <SelectTrigger id="vento-ifc-arquitetura" className="h-8 w-full min-w-0 rounded-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SEM_ARQUITETURA}>Sem arquitetura (só a estrutura)</SelectItem>
                    {opcoes.map((o) => (
                      <SelectItem key={o.uploadId} value={o.uploadId}>
                        {rotuloModelo(o)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" disabled={!!motivoLer || lendo} title={motivoLer} onClick={() => ler()}>
                {lendo ? <Loader2 aria-hidden className="mr-1.5 size-4 animate-spin" /> : <Box aria-hidden className="mr-1.5 size-4" />}
                {doc.modelos.lidoEm ? "Ler de novo os escolhidos" : "Ler os modelos"}
              </Button>
              <span className="text-xs text-muted-foreground">
                {lendo
                  ? "Lendo os modelos no servidor — pode levar alguns minutos em arquivos grandes."
                  : doc.modelos.lidoEm
                    ? `Lidos em ${formatarDataHora(doc.modelos.lidoEm)}.`
                    : "A leitura não grava nada: confira o resultado e salve o estudo."}
              </span>
            </div>
            {mesmo && <p className="text-xs text-destructive">{MOTIVO_MESMO_MODELO}</p>}
            {mudou && (
              <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-warning/40 p-3 text-sm text-warning-text">
                <span className="min-w-0 flex-1">O modelo mudou desde a leitura: há uma versão nova (ou o arquivo saiu do projeto).</span>
                <Button type="button" size="sm" variant="outline" disabled={!podeEditar || lendo || vigentes.estrutural === null} onClick={lerDeNovo}>
                  <RefreshCw aria-hidden className="mr-1.5 size-4" /> Ler de novo
                </Button>
              </div>
            )}
            {leitura && leitura.predios.length > 1 && (
              <div className="max-w-md min-w-0 space-y-1">
                <RotuloCampo htmlFor="vento-predio">Prédio do estudo (o modelo tem {leitura.predios.length})</RotuloCampo>
                <Select value={doc.modelos.predioGlobalId} disabled={!podeEditar} onValueChange={(v) => v && atualizar((d) => escolherPredio(d, v))}>
                  <SelectTrigger id="vento-predio" className="h-8 w-full rounded-sm">
                    <SelectValue placeholder="Escolha o prédio" />
                  </SelectTrigger>
                  <SelectContent>
                    {leitura.predios.map((b) => (
                      <SelectItem key={b.globalId} value={b.globalId}>
                        {b.nome || "Prédio sem nome"} · {b.pavimentos.length} pavimento(s)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {!geo.ok && doc.modelos.lidoEm && <Aviso>{geo.motivo}</Aviso>}
          </div>
        )}
      </Card>

      {geo.ok && <ModelosLidos {...p} geo={geo} />}
    </div>
  );
}

type GeoOk = Extract<GeometriaDoDocumento, { ok: true }>;

function ModelosLidos(p: Props & { geo: GeoOk }) {
  const { doc, atualizar, podeEditar, geo } = p;
  const n = geo.pavimentos.length;
  const primeiroAcima = geo.pavimentos.findIndex((pv) => pv.cota >= doc.cotaTerreno);
  const sugestao = useMemo(() => sugestaoDosModelos(geo.pavimentos), [geo.pavimentos]);
  const planta = useMemo(() => svgPlanta(contornoDosEixos(doc), doc.eixos.anguloGraus, doc.local.norteGraus), [doc]);
  const nomePav = (i: number) => (geo.pavimentos[i] ? `${geo.pavimentos[i].nome} (${fmtTela(geo.pavimentos[i].cota, 2)} m)` : "—");

  const setFaixa = (k: number, patch: Parameters<typeof mudarFaixa>[2]) => atualizar((d) => mudarFaixa(d, k, patch));
  // Campo apagado não é zero: fica o valor de antes (o campo o mostra de novo ao sair).
  const setLargura = (k: number, eixo: "larguraU" | "larguraV", v: number | null) => v !== null && setFaixa(k, { [eixo]: v });
  const setCota = (v: number | null) => v !== null && atualizar((d) => mudarCotaTerreno(d, v));
  const larguras = avisoDasLarguras(doc);
  const terrenoDasFaixas = avisoDoTerrenoNasFaixas(doc);

  const linhas = [...(geo.pareamento ?? geo.estrutural.pavimentos.map((_, i) => ({ estrutural: i, arquitetura: null, diferenca: null })))].reverse();

  return (
    <>
      {geo.origensDiferentes && <Aviso>As cotas da arquitetura e da estrutura não batem: os modelos parecem estar em origens diferentes. Alinhe-os na Coordenação (realinhamento) e leia de novo.</Aviso>}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card id={idDoAlvo("pareamento")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none">
          <CabecalhoCartao n={2} titulo={geo.arquitetura ? "Pareamento dos pavimentos" : "Pavimentos do modelo estrutural"} />
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card text-left text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-1.5">Estrutura</th>
                  <th className="px-2 py-1.5 text-right">Cota (m)</th>
                  {geo.arquitetura && (
                    <>
                      <th className="px-2 py-1.5">Arquitetura</th>
                      <th className="px-2 py-1.5 text-right">Δ (m)</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => {
                  const e = geo.estrutural.pavimentos[l.estrutural];
                  const a = l.arquitetura === null ? null : geo.arquitetura?.pavimentos[l.arquitetura];
                  return (
                    <tr key={l.estrutural} className="border-t">
                      <td className="px-4 py-1.5 break-words">{e.nome}</td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{fmtTela(e.cota, 2)}</td>
                      {geo.arquitetura && (
                        <>
                          <td className="px-2 py-1.5 break-words">{a ? a.nome : <span className="text-warning-text">sem par</span>}</td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums">{l.diferenca === null ? "—" : fmtTela(l.diferenca, 2)}</td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 border-t px-4 py-3">
            <p className="text-xs text-muted-foreground">
              Topo do prédio: <strong className="font-mono tabular-nums">{fmtTela(geo.topo, 2)} m</strong> (o mais alto dos modelos usados). A força é aplicada na cota da laje da estrutura.
            </p>
            {geo.arquitetura && <BotaoConfirmar {...p} item="pareamento" />}
          </div>
        </Card>

        <Card id={idDoAlvo("eixos")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none">
          <CabecalhoCartao n={3} titulo="Planta, eixos U/V e norte" />
          <div className="space-y-3 p-4">
            <div className="mx-auto max-w-md [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: planta }} />
            <p className="text-xs text-muted-foreground">
              O contorno é a borda externa dos elementos do pavimento usado para os eixos (vãos de até 0,6 m são fechados). Um elemento fino longe do prédio — muro, poste, mastro — puxa o contorno e aumenta as larguras: confira o desenho e, se for o caso, corrija as larguras das faixas.
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-36 space-y-1">
                <RotuloCampo htmlFor="vento-eixos">Giro do eixo U (°)</RotuloCampo>
                <CampoNumero id="vento-eixos" rotulo="Giro do eixo U em graus, anti-horário a partir do +X" valor={doc.eixos.anguloGraus} casas={0} maximoCasas={2} desabilitado={!podeEditar} onChange={(v) => v !== null && atualizar((d) => ({ ...d, eixos: { anguloGraus: v } }))} />
              </div>
              {doc.eixos.anguloGraus !== sugestao.anguloGraus && (
                <Button type="button" size="sm" variant="outline" disabled={!podeEditar} onClick={() => atualizar((d) => ({ ...d, eixos: { anguloGraus: sugestao.anguloGraus } }))}>
                  Usar o sugerido ({fmtTela(sugestao.anguloGraus, 1)}°)
                </Button>
              )}
            </div>
            {larguras && (
              <p className="text-xs text-warning-text">
                As larguras das faixas ainda são as medidas a {fmtTela(larguras.medidas, 1)}°: veja o cartão 5 antes de confirmar.
              </p>
            )}
            <BotaoConfirmar {...p} item="eixos" />
          </div>
        </Card>
      </div>

      {geo.avisos.length > 0 && (
        <Card className="gap-0 py-0">
          <CabecalhoCartao titulo={`Avisos da leitura (${geo.avisos.length})`} />
          <ul className="max-h-60 list-disc space-y-1 overflow-auto py-3 pr-4 pl-8 text-sm text-warning-text">
            {geo.avisos.map((a, i) => (
              <li key={i} className="break-words">
                {a}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="space-y-4">
        <Card id={idDoAlvo("cota_terreno")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none">
          <CabecalhoCartao n={4} titulo="Cota do terreno (z = 0)" />
          <div className="space-y-3 p-4">
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-32 space-y-1">
                <RotuloCampo htmlFor="vento-cota-terreno">Cota (m)</RotuloCampo>
                <CampoNumero id="vento-cota-terreno" rotulo="Cota do terreno em metros" valor={doc.cotaTerreno} casas={2} maximoCasas={3} desabilitado={!podeEditar} onChange={setCota} />
              </div>
              {doc.cotaTerreno !== sugestao.cotaTerreno && (
                <Button type="button" size="sm" variant="outline" disabled={!podeEditar} onClick={() => setCota(sugestao.cotaTerreno)}>
                  Usar a sugerida ({fmtTela(sugestao.cotaTerreno, 2)} m)
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Sugerida pelo pavimento térreo (ou o mais perto do zero do modelo). Os pavimentos abaixo dela não recebem vento.</p>
            {terrenoDasFaixas && (
              <p className="text-xs text-warning-text">
                As faixas ainda são as do terreno na cota {fmtTela(terrenoDasFaixas.medidas, 2)} m: veja o cartão 5.
              </p>
            )}
            <BotaoConfirmar {...p} item="cota_terreno" />
          </div>
        </Card>

        <Card id={idDoAlvo("faixas")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none">
          <CabecalhoCartao n={5} titulo="Faixas (embasamento e torre)" />
          {terrenoDasFaixas && (
            <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning-text">
              <span className="min-w-0 flex-1">
                As faixas abaixo são do terreno na cota {fmtTela(terrenoDasFaixas.medidas, 2)} m e agora ele está em {fmtTela(terrenoDasFaixas.agora, 2)} m. Um pavimento que estava no chão pode ter passado a receber vento, com a largura dele. Proponha as faixas de novo (troca nomes, limites e larguras digitados) ou corrija à mão e confirme.
              </span>
              <Button type="button" size="sm" variant="outline" disabled={!podeEditar} onClick={() => atualizar(reproporFaixas)}>
                <RefreshCw aria-hidden className="mr-1.5 size-4" /> Propor as faixas de novo
              </Button>
            </div>
          )}
          {larguras && (
            <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning-text">
              <span className="min-w-0 flex-1">
                As larguras abaixo foram medidas com os eixos a {fmtTela(larguras.medidas, 1)}° e agora eles estão a {fmtTela(larguras.agora, 1)}°. Meça de novo pelo modelo (troca o que foi digitado nas larguras; nomes e limites ficam) ou corrija à mão e confirme.
              </span>
              <Button type="button" size="sm" variant="outline" disabled={!podeEditar} onClick={() => atualizar(remedirLarguras)}>
                <RefreshCw aria-hidden className="mr-1.5 size-4" /> Medir as larguras de novo
              </Button>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-1.5">Faixa</th>
                  <th className="px-2 py-1.5">De</th>
                  <th className="px-2 py-1.5">Até</th>
                  <th className="px-2 py-1.5">U (m)</th>
                  <th className="px-2 py-1.5">V (m)</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {doc.faixas
                  .map((f, k) => ({ f, k }))
                  .reverse()
                  .map(({ f, k }) => {
                    const ehTopo = k === doc.faixas.length - 1;
                    return (
                      <tr key={k} className="border-t">
                        <td className="px-4 py-1.5">
                          <CampoNomeDaFaixa rotulo={`Nome da faixa ${k + 1}`} nome={f.nome} desabilitado={!podeEditar} onChange={(nome) => setFaixa(k, { nome })} />
                        </td>
                        <td className="min-w-32 px-2 py-1.5 text-xs break-words text-muted-foreground">{nomePav(f.primeiro)}</td>
                        <td className="px-2 py-1.5">
                          {ehTopo ? (
                            <span className="text-xs whitespace-nowrap text-muted-foreground">até o topo</span>
                          ) : (
                            <Select value={String(f.ultimo)} disabled={!podeEditar} onValueChange={(v) => v && setFaixa(k, { ultimo: Number(v) })}>
                              <SelectTrigger className="h-8 w-56 rounded-sm" aria-label={`Último pavimento da faixa ${f.nome}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {geo.pavimentos.map((_, i) =>
                                  i >= f.primeiro && i < n - (doc.faixas.length - 1 - k) ? (
                                    <SelectItem key={i} value={String(i)}>
                                      {nomePav(i)}
                                    </SelectItem>
                                  ) : null,
                                )}
                              </SelectContent>
                            </Select>
                          )}
                        </td>
                        <td className="px-2 py-1.5">
                          <CampoNumero rotulo={`Largura em U da faixa ${f.nome}`} valor={f.larguraU} casas={2} desabilitado={!podeEditar} className="w-24" onChange={(v) => setLargura(k, "larguraU", v)} />
                        </td>
                        <td className="px-2 py-1.5">
                          <CampoNumero rotulo={`Largura em V da faixa ${f.nome}`} valor={f.larguraV} casas={2} desabilitado={!podeEditar} className="w-24" onChange={(v) => setLargura(k, "larguraV", v)} />
                        </td>
                        <td className="py-1.5 pr-2">
                          {doc.faixas.length > 1 && (
                            <Button type="button" variant="ghost" size="icon" className="size-7" disabled={!podeEditar} aria-label={`Remover a faixa ${f.nome}`} onClick={() => atualizar((d) => removerFaixa(d, k))}>
                              <Trash2 aria-hidden />
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <div className="space-y-2 border-t px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!podeEditar || doc.faixas.length >= MAX_FAIXAS || primeiroAcima < 0 || doc.faixas.length >= n - Math.max(primeiroAcima, 0)}
                onClick={() => atualizar(inserirFaixaEmbaixo)}
              >
                <Plus aria-hidden className="mr-1.5 size-4" /> Faixa embaixo
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={!podeEditar} onClick={() => atualizar(reproporFaixas)}>
                <RefreshCw aria-hidden className="mr-1.5 size-4" /> Propor de novo pelo modelo
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              De cima para baixo; uma faixa por mudança de planta, com as larguras medidas nos eixos U/V. A laje na cota do terreno entra na faixa de cima sem dar largura. Mudar uma faixa tira da conta o Ca manual dela, e o texto fica guardado na etapa Resultado.
              {doc.faixas.length >= MAX_FAIXAS && ` O estudo aceita até ${MAX_FAIXAS} faixas: as de plantas mais parecidas foram juntadas, com a maior largura.`}
            </p>
            <BotaoConfirmar {...p} item="faixas" />
          </div>
        </Card>
      </div>
    </>
  );
}
