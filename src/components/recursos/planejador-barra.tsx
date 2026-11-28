"use client";

import Link from "next/link";
import { useState } from "react";
import { diasUteisEntre, type Calendario, type Dia } from "@/lib/calendario-trabalho";
import type { BarraDoPlanejador } from "@/modules/planejamento/planejador-equipe";
import {
  MOTIVO_RETOMADA_ANTES,
  MOTIVO_SEM_PERMISSAO_NO_PROJETO,
  MOTIVO_TAREFA_DE_PARCEIRO,
  aposDiasNoDia,
  comPausa,
  comRetomada,
  motivoDoDiaDaPausa,
  motivoParaNaoMoverData,
  motivoParaNaoPausar,
  motivoParaNaoTrocarPessoa,
  semPausa,
  textoDasSeguintes,
  type EdicaoDoProjeto,
  type SeguintesDaBarra,
} from "@/modules/planejamento/planejador-acoes";
import { motivoPausasInvalidas, textoDaPausa, type Pausa } from "@/modules/planejamento/pausas";
import { dataCurta } from "@/lib/dias-iso";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** A mudança que o arrasto (ou o painel da barra) pediu e a confirmação mostra antes de gravar. */
export type MudancaPendente =
  | { tipo: "data"; barra: BarraDoPlanejador; inicio: Dia }
  | { tipo: "pessoa"; barra: BarraDoPlanejador; de: { userId: string; nome: string } | null; para: { userId: string; nome: string } }
  /** Dividir tarefa: a lista INTEIRA de pausas que vai para `definirPausas`, e a frase do que muda. */
  | { tipo: "pausa"; barra: BarraDoPlanejador; acao: "pausar" | "retomada" | "tirar"; pausas: Pausa[]; resumo: string };

/** Pode mexer nas datas fixadas das seguintes? Só com o plano editável (rascunho ou revisão aberta): a restrição é plano. */
const planoEditavel = (e: EdicaoDoProjeto | undefined) => !!e && !(e.aprovado && !e.emRevisao);

const horasTxt = (h: number) => `${String(Math.round(h * 10) / 10).replace(".", ",")} h`;
const periodo = (b: Pick<BarraDoPlanejador, "inicio" | "fim">) => (b.inicio === b.fim ? dataCurta(b.inicio) : `${dataCurta(b.inicio)} a ${dataCurta(b.fim)}`);

/**
 * O painel que abre ao clicar (ou tocar, ou Enter) numa barra da tela por pessoa: o que é a tarefa, o link para o
 * cronograma e, para quem monta cronograma, mudar o início e trocar a pessoa — o caminho de teclado e de toque do arrasto.
 * O que não pode aparece com o motivo (a mesma frase do arrasto e do servidor).
 */
export function PainelDaBarra({
  barra,
  pessoa,
  parceiro,
  edicao,
  pessoas,
  diaClicado,
  calendario,
  onMudar,
}: {
  barra: BarraDoPlanejador;
  /** Dono da faixa (`null` = faixa "sem ninguém" ou de parceiro). */
  pessoa: { userId: string; nome: string } | null;
  /** Nome do parceiro externo, na faixa dele (parte 6): a pessoa não se troca aqui. */
  parceiro?: string;
  /** `undefined` = quem olha não monta cronograma (só leitura). */
  edicao: EdicaoDoProjeto | undefined;
  pessoas: readonly { userId: string; nome: string }[];
  /** O dia em que a barra foi clicada: começa a pausa nele. Aberto pelo teclado (ou sem dia) = o campo vem vazio. */
  diaClicado?: Dia;
  /** O calendário do motor (dias úteis e feriados): conta os dias de trabalho antes da pausa. */
  calendario: Calendario;
  onMudar: (m: MudancaPendente) => void;
}) {
  const [inicio, setInicio] = useState(barra.inicio);
  const [para, setPara] = useState<string | null>(null);
  const motivoData = edicao ? motivoParaNaoMoverData(edicao, barra) : null;
  const opcoes = pessoas.filter((p) => !barra.pessoasDaLinha.includes(p.userId));
  const idBase = `barra-${barra.chave.replace(/[^a-zA-Z0-9-]/g, "")}`;

  return (
    <div className="space-y-3 p-3 text-sm">
      <div className="space-y-0.5">
        <p className="font-semibold">
          {barra.marco && "◆ "}
          {barra.codigoProjeto} · {barra.nome}
        </p>
        <p className="text-xs text-muted-foreground">
          {barra.rascunho ? "Rascunho" : "Aprovado"} · {periodo(barra)}
          {pessoa && barra.horas > 0 ? ` · ${horasTxt(barra.horas)} de ${pessoa.nome}` : ""}
          {parceiro ? ` · Externo: ${parceiro}` : ""}
          {barra.disciplina ? ` · ${barra.disciplina}` : ""}
        </p>
        <Link
          href={`/planejamento/${barra.projetoId}`}
          aria-label={`Abrir o cronograma do ${barra.codigoProjeto}`}
          className="text-xs text-primary underline underline-offset-[3px]"
        >
          Abrir o cronograma
        </Link>
      </div>

      {edicao && !edicao.editavel && <p className="text-xs text-muted-foreground">{MOTIVO_SEM_PERMISSAO_NO_PROJETO}</p>}

      {edicao?.editavel && (
        <>
          <div className="space-y-1.5 border-t pt-3">
            <Label htmlFor={`${idBase}-inicio`}>Início</Label>
            {motivoData ? (
              <p className="text-xs text-muted-foreground">{motivoData}</p>
            ) : (
              <div className="flex gap-2">
                <Input
                  id={`${idBase}-inicio`}
                  type="date"
                  className="w-40"
                  value={inicio}
                  aria-describedby={`${idBase}-dica`}
                  onChange={(e) => setInicio(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`Mover o início de ${barra.nome}`}
                  disabled={!inicio || inicio === barra.inicio}
                  onClick={() => onMudar({ tipo: "data", barra, inicio })}
                >
                  Mover
                </Button>
              </div>
            )}
          </div>
          {parceiro ? (
            <p className="border-t pt-3 text-xs text-muted-foreground">{MOTIVO_TAREFA_DE_PARCEIRO}</p>
          ) : (
          <div className="space-y-1.5 border-t pt-3">
            <Label htmlFor={`${idBase}-pessoa`}>{pessoa ? `Trocar ${pessoa.nome} por` : "Atribuir a"}</Label>
            {opcoes.length === 0 ? (
              <p className="text-xs text-muted-foreground">Ninguém mais para escolher.</p>
            ) : (
              <div className="flex gap-2">
                <Select value={para} onValueChange={setPara}>
                  <SelectTrigger id={`${idBase}-pessoa`} className="h-8 w-48" aria-describedby={`${idBase}-dica`}>
                    <SelectValue placeholder="Escolha a pessoa">{opcoes.find((p) => p.userId === para)?.nome}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {opcoes.map((p) => (
                      <SelectItem key={p.userId} value={p.userId}>
                        {p.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={pessoa ? `Trocar a pessoa de ${barra.nome}` : `Atribuir ${barra.nome}`}
                  disabled={!para || motivoParaNaoTrocarPessoa(edicao, barra.pessoasDaLinha, para) != null}
                  onClick={() => {
                    const alvo = opcoes.find((p) => p.userId === para);
                    if (alvo) onMudar({ tipo: "pessoa", barra, de: pessoa, para: alvo });
                  }}
                >
                  {pessoa ? "Trocar" : "Atribuir"}
                </Button>
              </div>
            )}
          </div>
          )}
          <SecaoPausas barra={barra} edicao={edicao} diaClicado={diaClicado} calendario={calendario} idBase={idBase} onMudar={onMudar} />
          <p id={`${idBase}-dica`} className="text-xs text-muted-foreground pointer-coarse:hidden">
            {parceiro
              ? "Com o mouse, também dá para arrastar a barra para o lado: muda o início."
              : "Com o mouse, também dá para arrastar a barra: para o lado muda o início; para a faixa de outra pessoa, troca a pessoa."}
            {barra.pausas.length > 0 && " Arrastar um pedaço depois de uma pausa muda a retomada dela."}
          </p>
        </>
      )}
    </div>
  );
}

/**
 * Pausas da barra (dividir tarefa): "Pausar a partir de [dia]" com "Continua em", e a lista com "Mudar retomada" e "Tirar".
 * Livre também no aprovado (é acompanhamento); o que não pode aparece com a frase do servidor. Toda mudança manda a lista
 * INTEIRA para a confirmação (e dali para `definirPausas`).
 */
function SecaoPausas({
  barra,
  edicao,
  diaClicado,
  calendario,
  idBase,
  onMudar,
}: {
  barra: BarraDoPlanejador;
  edicao: EdicaoDoProjeto;
  diaClicado?: Dia;
  calendario: Calendario;
  idBase: string;
  onMudar: (m: MudancaPendente) => void;
}) {
  const [dia, setDia] = useState<string>(diaClicado ?? "");
  const [retomaEm, setRetomaEm] = useState("");
  const [retomadas, setRetomadas] = useState<Record<number, string>>({});
  const motivo = motivoParaNaoPausar(edicao, barra);

  const ocupados = barra.trechos.reduce((s, t) => s + diasUteisEntre(t.inicio, t.fim, calendario), 0);
  const validar = (pausas: Pausa[]) => motivoPausasInvalidas(pausas, { duracaoDias: ocupados, feitos: 0, antes: barra.pausas });
  const aposDias = dia ? aposDiasNoDia(barra.trechos, dia, calendario) : null;
  const nova = aposDias != null && aposDias > 0 && retomaEm ? { aposDias, retomaEm } : null;
  const motivoNova = !dia
    ? null
    : (motivoDoDiaDaPausa(barra.trechos, dia, calendario) ?? (retomaEm && retomaEm <= dia ? MOTIVO_RETOMADA_ANTES : nova ? validar(comPausa(barra.pausas, nova)) : null));
  const curto = (p: Pausa) => textoDaPausa(p).toLowerCase();

  return (
    <div className="space-y-1.5 border-t pt-3">
      <p className="text-sm font-medium" id={`${idBase}-pausas`}>
        Pausas
      </p>
      {motivo ? (
        <p className="text-xs text-muted-foreground">{motivo}</p>
      ) : (
        <>
          {barra.pausas.length > 0 && (
            <ul className="space-y-2" aria-labelledby={`${idBase}-pausas`}>
              {barra.pausas.map((p) => {
                const novaRetomada = retomadas[p.aposDias] ?? p.retomaEm;
                const lista = comRetomada(barra.pausas, p.aposDias, novaRetomada);
                const motivoMudar = novaRetomada === p.retomaEm ? null : validar(lista);
                return (
                  <li key={p.aposDias} className="space-y-1 rounded-sm border p-2">
                    <p className="text-xs">{textoDaPausa(p)}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Label htmlFor={`${idBase}-retomada-${p.aposDias}`} className="sr-only">
                        Nova retomada da pausa ({curto(p)})
                      </Label>
                      <Input
                        id={`${idBase}-retomada-${p.aposDias}`}
                        type="date"
                        className="w-40"
                        value={novaRetomada}
                        onChange={(e) => setRetomadas((r) => ({ ...r, [p.aposDias]: e.target.value }))}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!novaRetomada || novaRetomada === p.retomaEm || motivoMudar != null}
                        // Começa pelo texto visível (WCAG 2.5.3).
                        aria-label={`Mudar retomada da pausa (${curto(p)})`}
                        aria-describedby={motivoMudar ? `${idBase}-retomada-${p.aposDias}-motivo` : undefined}
                        onClick={() =>
                          onMudar({
                            tipo: "pausa",
                            barra,
                            acao: "retomada",
                            pausas: lista,
                            resumo: `continua em ${dataCurta(novaRetomada)} (hoje continua em ${dataCurta(p.retomaEm)})`,
                          })
                        }
                      >
                        Mudar retomada
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Tirar a pausa (${curto(p)})`}
                        onClick={() =>
                          onMudar({ tipo: "pausa", barra, acao: "tirar", pausas: semPausa(barra.pausas, p.aposDias), resumo: `a pausa (${curto(p)}) sai` })
                        }
                      >
                        Tirar
                      </Button>
                    </div>
                    {motivoMudar && (
                      <p id={`${idBase}-retomada-${p.aposDias}-motivo`} className="text-xs text-destructive-text">
                        {motivoMudar}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor={`${idBase}-pausa-de`}>Pausar a partir de</Label>
              <Input id={`${idBase}-pausa-de`} type="date" value={dia} onChange={(e) => setDia(e.target.value)} aria-describedby={`${idBase}-pausa-motivo`} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${idBase}-pausa-ate`}>Continua em</Label>
              <Input id={`${idBase}-pausa-ate`} type="date" value={retomaEm} onChange={(e) => setRetomaEm(e.target.value)} aria-describedby={`${idBase}-pausa-motivo`} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              aria-label={`Pausar ${barra.nome}`}
              aria-describedby={`${idBase}-pausa-motivo`}
              disabled={!nova || motivoNova != null}
              onClick={() => {
                if (!nova) return;
                onMudar({
                  tipo: "pausa",
                  barra,
                  acao: "pausar",
                  pausas: comPausa(barra.pausas, nova),
                  resumo: `para em ${dataCurta(dia)} e continua em ${dataCurta(nova.retomaEm)}`,
                });
              }}
            >
              Pausar
            </Button>
            <p id={`${idBase}-pausa-motivo`} className={cn("text-xs", motivoNova ? "text-destructive-text" : "text-muted-foreground")} aria-live="polite">
              {motivoNova ?? (dia ? "" : "Escolha o dia em que a pausa começa (um dia de trabalho da tarefa).")}
            </p>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * A confirmação de toda mudança pelo arrasto (decisão H): o que muda, as seguintes ("Mover também as seguintes?" quando
 * alguma tem data fixada), a revisão aberta e o aviso à coordenação de quem não coordena o projeto (decisão 4).
 */
export function ConfirmarMudancaDialog({
  mudanca,
  edicao,
  seguintes,
  pendente,
  onConfirmar,
  onCancelar,
}: {
  mudanca: MudancaPendente | null;
  edicao: EdicaoDoProjeto | undefined;
  seguintes: SeguintesDaBarra | undefined;
  pendente: boolean;
  onConfirmar: (moverSeguintes: boolean) => void;
  onCancelar: () => void;
}) {
  const b = mudanca?.barra;
  const tarefa = b ? `"${b.codigoProjeto} · ${b.nome}"` : "";
  const avisaCoordenacao = edicao ? !edicao.souCoordenador : false;
  // A pausa só leva as datas fixadas das seguintes com o plano editável; no aprovado fechado elas ficam (aviso depois).
  const fixadas =
    mudanca?.tipo === "data" || (mudanca?.tipo === "pausa" && planoEditavel(edicao)) ? (seguintes?.fixadas ?? 0) : 0;
  const botaoPausa = { pausar: "Pausar", retomada: "Mudar retomada", tirar: "Tirar a pausa" } as const;

  let titulo = "";
  let descricao = "";
  const itens: string[] = [];
  if (mudanca?.tipo === "data" && b) {
    titulo = fixadas > 0 && seguintes ? `Mover também ${textoDasSeguintes(seguintes)}?` : "Mover a tarefa?";
    descricao = `${tarefa} passa a começar em ${dataCurta(mudanca.inicio)} (hoje começa em ${dataCurta(b.inicio)}).`;
    if (seguintes && seguintes.total > 0) {
      itens.push(`${textoDasSeguintes(seguintes)} ${seguintes.total === 1 ? "depende dela e anda" : "dependem dela e andam"} junto pelo vínculo.`);
    }
    if (fixadas > 0) {
      itens.push(
        `${fixadas === 1 ? "Uma das seguintes tem" : `${fixadas} das seguintes têm`} data fixada: "Mover também as seguintes" leva ${fixadas === 1 ? "essa data" : "essas datas"} os mesmos dias úteis; "Só esta tarefa" ${fixadas === 1 ? "deixa a data" : "deixa as datas"} onde está.`,
      );
    }
    itens.push("As predecessoras são respeitadas: se uma delas termina depois, a tarefa começa quando ela terminar.");
    if (edicao?.emRevisao) itens.push("O cronograma está em revisão: a mudança entra na nova linha de base, com o motivo.");
  } else if (mudanca?.tipo === "pessoa" && b) {
    titulo = mudanca.de ? "Trocar a pessoa?" : "Atribuir a tarefa?";
    descricao = mudanca.de
      ? `${mudanca.de.nome} sai e ${mudanca.para.nome} entra em ${tarefa}.`
      : `${mudanca.para.nome} passa a fazer ${tarefa}.`;
    itens.push(
      mudanca.de
        ? "As horas automáticas são recalculadas pela jornada e pela dedicação de quem entra; horas digitadas vão junto."
        : "As horas são preenchidas pela duração, como ao atribuir na EAP.",
    );
    if (!b.rascunho) itens.push("Trocar a pessoa não precisa de revisão e não muda a linha de base.");
  } else if (mudanca?.tipo === "pausa" && b) {
    titulo =
      fixadas > 0 && seguintes
        ? `Mover também ${textoDasSeguintes(seguintes)}?`
        : { pausar: "Pausar a tarefa?", retomada: "Mudar a retomada?", tirar: "Tirar a pausa?" }[mudanca.acao];
    descricao = `${tarefa}: ${mudanca.resumo}. As horas não mudam; só o calendário da barra.`;
    if (seguintes && seguintes.total > 0) {
      itens.push(`${textoDasSeguintes(seguintes)} ${seguintes.total === 1 ? "depende dela e anda" : "dependem dela e andam"} junto pelo vínculo.`);
    }
    if (fixadas > 0) {
      itens.push(
        `${fixadas === 1 ? "Uma das seguintes tem" : `${fixadas} das seguintes têm`} data fixada: "Mover também as seguintes" leva ${fixadas === 1 ? "essa data" : "essas datas"} o que o término andar; "Só esta tarefa" ${fixadas === 1 ? "deixa a data" : "deixa as datas"} onde está.`,
      );
    } else if ((seguintes?.fixadas ?? 0) > 0) {
      itens.push(
        "O cronograma está aprovado: as datas fixadas das seguintes não mudam (são plano). A de \"não iniciar antes de\" anda pelo vínculo mesmo assim; a de data presa (\"iniciar em\", \"não iniciar depois de\") fica nela.",
      );
    }
    if (!b.rascunho) itens.push("A pausa é acompanhamento: vale também no aprovado, sem revisão e sem mudar a linha de base.");
  }
  if (avisaCoordenacao) itens.push("Você não coordena este projeto: a coordenação dele vai ser avisada.");

  return (
    <Dialog open={mudanca != null} onOpenChange={(o) => !o && !pendente && onCancelar()}>
      <DialogContent className="sm:max-w-md" aria-busy={pendente}>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>
        {itens.length > 0 && (
          <DialogBody>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {itens.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </DialogBody>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onCancelar} disabled={pendente}>
            Cancelar
          </Button>
          {fixadas > 0 ? (
            <>
              <Button variant="outline" onClick={() => onConfirmar(false)} disabled={pendente}>
                Só esta tarefa
              </Button>
              <Button onClick={() => onConfirmar(true)} disabled={pendente}>
                Mover também as seguintes
              </Button>
            </>
          ) : (
            <Button onClick={() => onConfirmar(false)} disabled={pendente}>
              {pendente
                ? "Gravando…"
                : mudanca?.tipo === "pessoa"
                  ? mudanca.de
                    ? "Trocar"
                    : "Atribuir"
                  : mudanca?.tipo === "pausa"
                    ? botaoPausa[mudanca.acao]
                    : "Mover"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
