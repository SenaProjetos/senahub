"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Ruler, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem, RadioGroupMarca } from "@/components/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { LinhaComMenu } from "@/components/ui/linha-com-menu";
import type { AcaoItemAcao } from "@/components/ui/acoes";
import { formatarDataHora } from "@/lib/utils";
import { AVISO_EM_VALIDACAO, MOTIVO_SEM_EDICAO, TIPO_ESTUDO_CARGAS, TIPO_ESTUDO_CARGAS_DEMANDA, type TipoDeEstudo } from "@/modules/estudos/acesso";
import { ACAO_ESTUDO_DUPLICAR, ACAO_ESTUDO_EXCLUIR, MOTIVO_LIMITE_ESTUDOS, hrefDoEstudo, itensDeEstudo } from "@/modules/estudos/acoes";
import { ABA_DO_TIPO, abasDoNovoEstudo, type AbaDoNovoEstudo } from "@/modules/estudos/abas-novo-estudo";
import { MAX_ESTUDOS_POR_PROJETO } from "@/modules/estudos/conteudo";
import { criarEstudoAction, duplicarEstudoAction, excluirEstudoAction } from "@/modules/estudos/actions";
import { fmtNum } from "@/modules/ferramentas/memoria";
import type { EstudoResumo } from "@/modules/estudos/queries";
import { TIPO_ESTUDO_DESCRICAO, TIPO_ESTUDO_ROTULO } from "@/modules/estudos/tipos";

type Props = {
  projetoId: string;
  estudos: EstudoResumo[];
  podeEditar: boolean;
  emValidacao: boolean;
  tiposLiberados: TipoDeEstudo[];
  /** Siglas das disciplinas de que a pessoa é responsável no projeto: o "Novo estudo" abre na aba delas. */
  codigosDaPessoa?: string[];
  /** Vem da galeria de Ferramentas (`?novo=`): abre o "Novo estudo" já com este tipo marcado. */
  abrirNovoDoTipo?: TipoDeEstudo | null;
};

export function EstudosView({ projetoId, estudos, podeEditar, emValidacao, tiposLiberados, codigosDaPessoa = [], abrirNovoDoTipo = null }: Props) {
  const router = useRouter();
  const confirm = useConfirm();
  const [, startTransition] = useTransition();
  const noLimite = estudos.length >= MAX_ESTUDOS_POR_PROJETO;
  const [novoAberto, setNovoAberto] = useState(abrirNovoDoTipo !== null && podeEditar && !noLimite);
  // O `?novo=` só serve para abrir o diálogo uma vez: ao fechar, sai da URL (senão um F5 abriria de novo).
  function aoMudarNovo(v: boolean) {
    setNovoAberto(v);
    if (!v && abrirNovoDoTipo) router.replace(`/projetos/${projetoId}/estudos`);
  }

  async function executar(estudo: EstudoResumo, item: AcaoItemAcao) {
    if (item.confirmar) {
      const ok = await confirm({
        title: item.confirmar.titulo,
        description: item.confirmar.descricao,
        confirmLabel: item.confirmar.rotuloConfirmar,
        variant: item.variant === "destructive" ? "destructive" : "default",
      });
      if (!ok) return;
    }
    startTransition(async () => {
      if (item.id === ACAO_ESTUDO_DUPLICAR) {
        const r = await duplicarEstudoAction({ id: estudo.id });
        if (!r.ok) return void toast.error(r.error);
        toast.success("Estudo duplicado.");
        router.push(hrefDoEstudo(projetoId, r.data.id));
      } else if (item.id === ACAO_ESTUDO_EXCLUIR) {
        const r = await excluirEstudoAction({ id: estudo.id });
        if (!r.ok) return void toast.error(r.error);
        toast.success("Estudo excluído.");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight">Estudos</h2>
          <p className="text-sm text-muted-foreground">
            Estudos de engenharia do projeto: cargas elétricas (por ambiente ou demanda pelo método da concessionária), forças de vento nas torres e vento em galpão, cobertura isolada e cobertura em arco.
          </p>
        </div>
        {podeEditar && (
          <Button type="button" size="sm" disabled={noLimite} title={noLimite ? MOTIVO_LIMITE_ESTUDOS : undefined} onClick={() => setNovoAberto(true)}>
            <Plus aria-hidden className="mr-1.5 size-4" /> Novo estudo
          </Button>
        )}
      </div>
      {podeEditar && noLimite && <p className="text-xs text-muted-foreground">{MOTIVO_LIMITE_ESTUDOS}</p>}

      {emValidacao && (
        <p role="status" className="flex items-start gap-2 rounded-md border border-warning/40 p-3 text-sm text-warning-text">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong className="font-semibold">Motor em validação.</strong> {AVISO_EM_VALIDACAO} Só quem gere as ferramentas vê esta aba por enquanto.
          </span>
        </p>
      )}
      {!podeEditar && estudos.length > 0 && <p className="text-xs text-muted-foreground">{MOTIVO_SEM_EDICAO}</p>}

      {estudos.length === 0 ? (
        <EmptyState
          icon={Ruler}
          title="Nenhum estudo neste projeto"
          description={podeEditar ? "Crie o primeiro: cargas elétricas, vento nas torres ou vento em galpão, cobertura isolada ou cobertura em arco." : MOTIVO_SEM_EDICAO}
          action={
            podeEditar ? (
              <Button type="button" size="sm" onClick={() => setNovoAberto(true)}>
                <Plus aria-hidden className="mr-1.5 size-4" /> Novo estudo
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-2" aria-label="Estudos do projeto">
          {estudos.map((e) => (
            <LinhaEstudo key={e.id} projetoId={projetoId} estudo={e} podeEditar={podeEditar} total={estudos.length} tipos={tiposLiberados} onExecutar={(item) => void executar(e, item)} />
          ))}
        </ul>
      )}

      <NovoEstudoDialog projetoId={projetoId} aberto={novoAberto} onOpenChange={aoMudarNovo} tipos={tiposLiberados} codigosDaPessoa={codigosDaPessoa} tipoInicial={abrirNovoDoTipo} />
    </div>
  );
}

function resumoDoEstudo(e: EstudoResumo): string {
  const geometrico = e.galpao ?? e.cobertura ?? e.arco;
  if (geometrico) {
    if (!geometrico.legivel) return "Conteúdo ilegível — abra para ver";
    return geometrico.resumo ?? "Geometria ainda não informada";
  }
  if (e.vento) {
    if (!e.vento.legivel) return "Conteúdo ilegível — abra para ver";
    if (e.vento.pavimentos == null) return "Modelos IFC ainda não lidos";
    return `${e.vento.pavimentos} pavimento(s) lido(s) do IFC`;
  }
  if (e.cargas == null) return "Conteúdo ilegível — abra para ver";
  if (e.tipo === TIPO_ESTUDO_CARGAS_DEMANDA) return `${e.levantamentos} levantamento(s) · ${e.calculos} cálculo(s) de demanda`;
  return `${e.ambientes} ambiente(s) · ${e.cargas} carga(s)${e.demandaKw != null ? ` · demanda ${fmtNum(e.demandaKw, 2)} kW` : ""}`;
}

function LinhaEstudo({
  projetoId,
  estudo,
  podeEditar,
  total,
  tipos,
  onExecutar,
}: {
  projetoId: string;
  estudo: EstudoResumo;
  podeEditar: boolean;
  total: number;
  tipos: TipoDeEstudo[];
  onExecutar: (item: AcaoItemAcao) => void;
}) {
  const itens = itensDeEstudo({ projetoId, estudoId: estudo.id, podeEditar, totalEstudos: total, tipo: estudo.tipo });
  return (
    <LinhaComMenu itens={itens} onSelect={onExecutar} render={<li className="group flex items-center gap-2 rounded-lg border bg-card p-3" />}>
      <Link href={hrefDoEstudo(projetoId, estudo.id)} className="min-w-0 flex-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="block truncate text-sm font-medium">
          {estudo.nome}
          {tipos.length > 1 && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">{TIPO_ESTUDO_ROTULO[estudo.tipo]}</span>}
        </span>
        <span className="block text-xs text-muted-foreground">{resumoDoEstudo(estudo)}</span>
        <span className="block text-xs text-muted-foreground">
          Alterado por {estudo.atualizadoPor} em {formatarDataHora(estudo.atualizadoEm)}
        </span>
      </Link>
      <BotaoAcoes itens={itens} onSelect={onExecutar} rotulo={`Ações do estudo ${estudo.nome}`} className="size-8" />
    </LinhaComMenu>
  );
}

function NovoEstudoDialog({
  projetoId,
  aberto,
  onOpenChange,
  tipos,
  codigosDaPessoa,
  tipoInicial,
}: {
  projetoId: string;
  aberto: boolean;
  onOpenChange: (v: boolean) => void;
  tipos: TipoDeEstudo[];
  codigosDaPessoa: string[];
  tipoInicial: TipoDeEstudo | null;
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [nome, setNome] = useState("");
  const { abas, abaInicial } = useMemo(() => abasDoNovoEstudo(tipos, codigosDaPessoa, tipoInicial), [tipos, codigosDaPessoa, tipoInicial]);
  // O estudo por concessionária (passo a passo) é o padrão da aba Elétrica quando liberado; o por ambiente continua à escolha.
  const padraoDaAba = (a: AbaDoNovoEstudo | undefined): TipoDeEstudo | undefined => {
    const todos = a?.grupos.flatMap((g) => g.tipos) ?? [];
    return todos.includes(TIPO_ESTUDO_CARGAS_DEMANDA) ? TIPO_ESTUDO_CARGAS_DEMANDA : todos[0];
  };
  const [abaEscolhida, setAbaEscolhida] = useState(abaInicial);
  const [tipoEscolhido, setTipoEscolhido] = useState<TipoDeEstudo | null>(tipoInicial);
  // A aba e o tipo sempre existem entre os liberados (quem não gere as ferramentas vê só os já validados), e o tipo
  // é sempre da aba aberta: o que ficou marcado noutra aba não é criado por engano.
  const aba = abas.find((a) => a.nome === abaEscolhida) ?? abas[0];
  const tiposDaAba = aba?.grupos.flatMap((g) => g.tipos) ?? [];
  const tipoEfetivo = tipoEscolhido && tiposDaAba.includes(tipoEscolhido) ? tipoEscolhido : (padraoDaAba(aba) ?? TIPO_ESTUDO_CARGAS);
  const escolheTipo = tipos.length > 1;

  function criar(ev: React.FormEvent) {
    ev.preventDefault();
    startTransition(async () => {
      const r = await criarEstudoAction({ projetoId, nome, tipo: tipoEfetivo });
      if (!r.ok) return void toast.error(r.error);
      onOpenChange(false);
      setNome("");
      router.push(hrefDoEstudo(projetoId, r.data.id));
    });
  }

  function opcoesDaAba(a: AbaDoNovoEstudo) {
    return (
      <RadioGroup<TipoDeEstudo> aria-label={`Tipo de estudo — ${a.nome}`} value={tipoEfetivo} onValueChange={(v) => setTipoEscolhido(v)} className="gap-3">
        {a.grupos.map((g) => (
          <div key={g.assunto ?? "sem-assunto"} role="group" aria-label={g.assunto ?? undefined} className="grid gap-1.5">
            {g.assunto && <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.assunto}</p>}
            {g.tipos.map((t) => (
              <RadioGroupItem
                key={t}
                value={t}
                className="flex items-start gap-2.5 rounded-md border p-2.5 text-left data-checked:border-primary data-checked:bg-muted"
              >
                <RadioGroupMarca className="mt-0.5" />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-semibold">{ABA_DO_TIPO[t].rotuloNoGrupo ?? TIPO_ESTUDO_ROTULO[t]}</span>
                  <span className="text-xs text-muted-foreground">{TIPO_ESTUDO_DESCRICAO[t]}</span>
                </span>
              </RadioGroupItem>
            ))}
          </div>
        ))}
      </RadioGroup>
    );
  }

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={criar} className="flex min-h-0 flex-1 flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Novo estudo</DialogTitle>
            <DialogDescription>Dê um nome ao estudo (ex.: Edificação principal, Casa de apoio). O conteúdo entra na próxima tela.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            {escolheTipo && aba && (
              <Tabs
                value={aba.nome}
                onValueChange={(v) => {
                  setAbaEscolhida(String(v));
                  setTipoEscolhido(null);
                }}
              >
                {abas.length > 1 && (
                  <TabsList variant="line" activateOnFocus aria-label="Disciplina do estudo" className="w-full justify-start">
                    {abas.map((a) => (
                      <TabsTrigger key={a.nome} value={a.nome} className="flex-none px-3">
                        {a.nome}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                )}
                {abas.map((a) => (
                  <TabsContent key={a.nome} value={a.nome} tabIndex={-1} className="pt-1">
                    {opcoesDaAba(a)}
                  </TabsContent>
                ))}
              </Tabs>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="novo-estudo-nome">Nome do estudo</Label>
              <Input id="novo-estudo-nome" value={nome} maxLength={120} autoFocus onChange={(e) => setNome(e.target.value)} />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pendente || nome.trim() === ""}>
              Criar estudo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
