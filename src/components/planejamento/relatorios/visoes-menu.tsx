"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bookmark, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import type { AcaoItemAcao } from "@/components/ui/acoes";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { LinhaComMenu } from "@/components/ui/linha-com-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { paraBusca, type ParametrosRelatorio } from "@/modules/planejamento/relatorios/parametros";
import type { Alcance } from "@/modules/planejamento/relatorios/tipos";
import { ACAO_ABRIR, ACAO_ATUALIZAR, ACAO_COMPARTILHAR, ACAO_EXCLUIR, ACAO_RENOMEAR, itensDaVisao, MOTIVO_FORMATO_ANTIGO } from "@/modules/planejamento/relatorios/visoes/acoes";
import { atualizarVisaoAction, compartilharVisaoAction, excluirVisaoAction } from "@/modules/planejamento/relatorios/visoes/actions";
import type { VisaoDTO } from "@/modules/planejamento/relatorios/visoes/queries";
import { AVISO_VISAO_FORA_DO_ALCANCE, visaoForaDoAlcance } from "@/modules/planejamento/relatorios/visoes/regras";
import { SalvarVisaoDialog, type ModoSalvarVisao } from "./salvar-visao-dialog";


/** Visões salvas (spec §5.12): as minhas e as compartilhadas pelos outros, com o menu de ações de cada uma (ADR-0002). */
export function VisoesMenu({
  visoes,
  p,
  hoje,
  alcance,
  projetosVisiveis,
  faixasValidas,
  viewerId,
  contaPrincipal,
}: {
  visoes: { minhas: VisaoDTO[]; compartilhadas: VisaoDTO[] };
  p: ParametrosRelatorio;
  hoje: string;
  alcance: Alcance;
  projetosVisiveis: ReadonlySet<string>;
  /** Faixas de área em vigor: a visão salva com limites antigos avisa ao abrir. */
  faixasValidas: ReadonlySet<string>;
  viewerId: string;
  contaPrincipal: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const confirm = useConfirm();
  const [aberto, setAberto] = useState(false);
  const [dialogo, setDialogo] = useState<ModoSalvarVisao | null>(null);
  const [, start] = useTransition();
  const quem = { id: viewerId, contaPrincipal };

  function abrir(v: VisaoDTO) {
    if (!v.parametros) return toast.error(MOTIVO_FORMATO_ANTIGO);
    if (v.filtrosOcultos || visaoForaDoAlcance(v.parametros, alcance, projetosVisiveis, viewerId, faixasValidas)) toast.info(AVISO_VISAO_FORA_DO_ALCANCE);
    setAberto(false);
    const qs = paraBusca(v.parametros, hoje);
    start(() => router.push(qs ? `${pathname}?${qs}` : pathname));
  }

  async function executar(v: VisaoDTO, a: AcaoItemAcao) {
    if (a.id === ACAO_ABRIR) return abrir(v);
    if (a.id === ACAO_RENOMEAR) {
      setAberto(false);
      return setDialogo({ tipo: "renomear", visao: v });
    }
    if (a.confirmar) {
      const ok = await confirm({ title: a.confirmar.titulo, description: a.confirmar.descricao, confirmLabel: a.confirmar.rotuloConfirmar, variant: "destructive" });
      if (!ok) return;
    }
    start(async () => {
      const alvo = { id: v.id, versao: v.versao };
      const r =
        a.id === ACAO_ATUALIZAR
          ? await atualizarVisaoAction({ ...alvo, parametros: p })
          : a.id === ACAO_COMPARTILHAR
            ? await compartilharVisaoAction({ ...alvo, compartilhada: !v.compartilhada })
            : a.id === ACAO_EXCLUIR
              ? await excluirVisaoAction(alvo)
              : null;
      if (!r) return;
      if (!r.ok) return void toast.error(r.error);
      toast.success(a.id === ACAO_EXCLUIR ? "Visão excluída." : a.id === ACAO_ATUALIZAR ? "Visão atualizada com a tela atual." : "Visão alterada.");
      router.refresh();
    });
  }

  const linha = (v: VisaoDTO) => {
    const itens = itensDaVisao({ ...v, formatoAntigo: v.parametros === null }, quem);
    return (
      <LinhaComMenu key={v.id} itens={itens.length > 1 ? itens : []} onSelect={(a) => void executar(v, a)} render={<li className="group flex items-center gap-1 rounded-sm hover:bg-muted" />}>
        <button type="button" className="min-w-0 flex-1 truncate px-2 py-1.5 text-left text-sm" onClick={() => abrir(v)} title={v.nome}>
          {v.nome}
          {v.donoId !== viewerId && <span className="ml-1 text-xs text-muted-foreground">· {v.autor}</span>}
          {v.donoId === viewerId && v.compartilhada && <Users className="ml-1 inline size-3 text-muted-foreground" aria-label="compartilhada" />}
        </button>
        {itens.length > 1 && <BotaoAcoes itens={itens} onSelect={(a) => void executar(v, a)} rotulo={`Ações da visão ${v.nome}`} />}
      </LinhaComMenu>
    );
  };

  return (
    <>
      <Popover open={aberto} onOpenChange={setAberto}>
        <PopoverTrigger render={<Button size="sm" variant="outline" />}>
          <Bookmark className="size-3.5" aria-hidden /> Visões
        </PopoverTrigger>
        <PopoverContent className="w-80 space-y-3" align="end">
          <Button
            size="sm"
            variant="secondary"
            className="w-full justify-start"
            onClick={() => {
              setAberto(false);
              setDialogo({ tipo: "criar", parametros: p });
            }}
          >
            <Plus className="size-3.5" aria-hidden /> Salvar a tela atual…
          </Button>
          <section aria-labelledby="visoes-minhas">
            <h3 id="visoes-minhas" className="px-2 text-xs font-semibold text-muted-foreground uppercase">
              Minhas visões
            </h3>
            {visoes.minhas.length === 0 ? <p className="px-2 py-1.5 text-sm text-muted-foreground">Nenhuma visão salva.</p> : <ul>{visoes.minhas.map(linha)}</ul>}
          </section>
          {visoes.compartilhadas.length > 0 && (
            <section aria-labelledby="visoes-compartilhadas">
              <h3 id="visoes-compartilhadas" className="px-2 text-xs font-semibold text-muted-foreground uppercase">
                Compartilhadas
              </h3>
              <ul>{visoes.compartilhadas.map(linha)}</ul>
            </section>
          )}
        </PopoverContent>
      </Popover>
      {dialogo && <SalvarVisaoDialog modo={dialogo} onFechar={() => setDialogo(null)} />}
    </>
  );
}
