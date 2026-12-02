"use client";

import { Download, ExternalLink, Eye, Upload, FileX, UserPlus } from "lucide-react";
import { cn, formatarData } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { AcaoItem, AcaoItemAcao } from "@/components/ui/acoes";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { LinhaComMenu } from "@/components/ui/linha-com-menu";
import type { Selecao } from "@/components/ui/use-selecao";
import { statusCertidao, textoValidade, type StatusCertidao } from "@/modules/certidoes/service";
import { dominioDoLink } from "@/modules/certidoes/link-renovacao";
import type { Certidao } from "@/components/certidoes/tipos";

/** Tom e rótulo por situação — vermelho só para o que já estourou (linguagem de /acessos). */
const SITUACAO_TONE: Record<StatusCertidao, "success" | "warning" | "danger"> = {
  vencida: "danger",
  vence_em_breve: "warning",
  ok: "success",
};
const SITUACAO_LABEL: Record<StatusCertidao, string> = {
  vencida: "Vencida",
  vence_em_breve: "Vence em breve",
  ok: "OK",
};

/**
 * Colunas que somem em tela estreita, em ordem de dispensabilidade (§19).
 *
 * Certidão, Validade, Situação e a ação principal NUNCA somem — são o que responde "o que é, como
 * está e o que faço". Responsável e Documento saem primeiro porque o drawer tem os dois.
 */
const SO_TABLET = "hidden md:table-cell";
const SO_LARGO = "hidden lg:table-cell";

const TOM_TEXTO = {
  danger: "text-destructive",
  warning: "text-warning",
  neutral: "text-muted-foreground",
} as const;

/**
 * Tabela principal (§7).
 *
 * Cada linha tem UMA ação primária contextual + menu "⋮" para o resto (§7): antes eram até seis
 * ícones competindo por atenção na mesma linha, e o que o usuário precisa fazer numa certidão
 * vencida é sempre a mesma coisa — atualizar.
 */
export function CertidoesTabela({
  certidoes,
  diasEmBreve,
  podeGerir,
  selecao,
  menuDe,
  aoSelecionar,
  onAbrirDetalhe,
  onAtualizar,
  onEditar,
  onVisualizar,
}: {
  certidoes: Certidao[];
  /** Janela de "Vence em breve" configurada (`prazos.ts`). */
  diasEmBreve: number;
  podeGerir: boolean;
  /** Seleção compartilhada (ADR-0002, regra 3) — o menu de contexto age sobre ela. */
  selecao: Selecao;
  /** Ações da linha: as de UMA certidão, ou as do lote quando ela está numa seleção de várias. */
  menuDe: (c: Certidao) => AcaoItem[];
  aoSelecionar: (c: Certidao, item: AcaoItemAcao) => void;
  onAbrirDetalhe: (c: Certidao) => void;
  /** Abre o fluxo de nova versão (§15) — o mesmo de sempre, só promovido a ação primária. */
  onAtualizar: (c: Certidao) => void;
  onEditar: (c: Certidao) => void;
  /** Abre o PDF atual no visualizador da tela (o mesmo do item "Visualizar documento"). */
  onVisualizar: (c: Certidao) => void;
}) {
  const idsVisiveis = certidoes.map((c) => c.id);
  const todasMarcadas = certidoes.length > 0 && selecao.estadoDaPagina(idsVisiveis) === "todos";

  return (
    <div className="overflow-x-auto rounded-sm border">
      <Table>
        <TableHeader>
          <TableRow>
            {podeGerir && (
              <TableHead className="w-8 pr-0">
                <Checkbox
                  checked={todasMarcadas}
                  onCheckedChange={() => selecao.alternarPagina(idsVisiveis)}
                  aria-label={todasMarcadas ? "Desmarcar todas as certidões" : "Selecionar todas as certidões"}
                  title={todasMarcadas ? "Desmarcar todas" : "Selecionar todas"}
                />
              </TableHead>
            )}
            <TableHead>Certidão</TableHead>
            <TableHead>Validade</TableHead>
            <TableHead>Situação</TableHead>
            <TableHead className={SO_TABLET}>Responsável</TableHead>
            <TableHead className={SO_LARGO}>Documento</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {certidoes.map((c) => {
            const situacao = statusCertidao(c.validade, diasEmBreve);
            const validade = textoValidade(c.validade, diasEmBreve);
            const temArquivo = !!c.arquivoNome;
            const ehPdf = temArquivo && c.arquivoNome!.toLowerCase().endsWith(".pdf");
            const precisaAcao = situacao !== "ok";
            // §14 — falta de responsável só é PENDÊNCIA quando a certidão é obrigatória e já
            // precisa de ação; numa certidão opcional e regular é só um campo em branco.
            const responsavelPendente = !c.responsavelNome && c.obrigatoria && precisaAcao;

            const menuItens = menuDe(c);

            return (
              <LinhaComMenu
                key={c.id}
                itens={menuItens}
                onSelect={(item) => aoSelecionar(c, item)}
                aoAbrir={(aberto) => {
                  if (aberto && podeGerir) selecao.aoAbrirMenu(c.id);
                }}
                render={
                  <TableRow
                    data-marcada={selecao.marcado(c.id)}
                    className="data-[marcada=true]:bg-accent/40 data-[popup-open]:bg-muted/50"
                  />
                }
              >
                {podeGerir && (
                  <TableCell className="pr-0">
                    <Checkbox
                      checked={selecao.marcado(c.id)}
                      onCheckedChange={() => selecao.alternar(c.id)}
                      aria-label={`Selecionar ${c.tipo}`}
                    />
                  </TableCell>
                )}

                {/* §7 — nome + "Obrigatória" + descrição. O nome abre o drawer (§11). */}
                <TableCell className="max-w-72">
                  <button
                    type="button"
                    onClick={() => onAbrirDetalhe(c)}
                    className="block w-full min-w-0 text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="block truncate font-medium" title={c.tipo}>
                      {c.tipo}
                    </span>
                  </button>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    {c.obrigatoria && (
                      <Badge variant="outline" className="font-normal">
                        Obrigatória
                      </Badge>
                    )}
                    {c.descricao && (
                      <span className="truncate text-xs text-muted-foreground" title={c.descricao}>
                        {c.descricao}
                      </span>
                    )}
                  </span>
                </TableCell>

                {/* §6 — relativo em destaque, data absoluta abaixo. */}
                <TableCell className="whitespace-nowrap">
                  <span className={cn("block text-sm font-medium", TOM_TEXTO[validade.tom])}>
                    {validade.texto}
                  </span>
                  <span className="block font-mono text-[11px] tabular-nums text-muted-foreground">
                    {formatarData(c.validade)}
                  </span>
                </TableCell>

                <TableCell>
                  <StatusBadge tone={SITUACAO_TONE[situacao]}>{SITUACAO_LABEL[situacao]}</StatusBadge>
                </TableCell>

                {/* §14 — ausência de responsável vira pendência acionável quando pesa. */}
                <TableCell className={cn(SO_TABLET, "max-w-40")}>
                  {c.responsavelNome ? (
                    <span className="block truncate text-sm">{c.responsavelNome}</span>
                  ) : responsavelPendente && podeGerir ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1 px-1.5 text-xs text-warning"
                      onClick={() => onEditar(c)}
                    >
                      <UserPlus className="size-3.5" aria-hidden />
                      Atribuir
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">Sem responsável</span>
                  )}
                </TableCell>

                {/* §5 — documento é dimensão própria, com rótulo textual (§20, não só cor). Com
                    arquivo, a própria célula já visualiza e baixa (antes só dizia "PDF disponível"
                    e as duas ações ficavam escondidas no "⋮"). */}
                <TableCell className={SO_LARGO}>
                  {temArquivo ? (
                    <span className="flex items-center gap-0.5 whitespace-nowrap">
                      {ehPdf && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-1.5 text-xs"
                          onClick={() => onVisualizar(c)}
                          aria-label={`Visualizar documento de ${c.tipo}`}
                        >
                          <Eye className="size-3.5" aria-hidden />
                          Visualizar
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 px-1.5 text-xs"
                        aria-label={`Baixar documento de ${c.tipo}`}
                        render={<a href={`/api/certidoes/${c.id}/download`} rel="noopener" />}
                      >
                        <Download className="size-3.5" aria-hidden />
                        Baixar
                      </Button>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-warning">
                      <FileX className="size-3.5" aria-hidden />
                      Sem documento
                    </span>
                  )}
                </TableCell>

                {/* §7 — uma ação primária + "⋮" com o resto. */}
                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    {c.linkRenovacao && (
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        title={`Emitir no site do órgão (${dominioDoLink(c.linkRenovacao)})`}
                        aria-label={`Emitir ${c.tipo} no site do órgão (abre em nova aba)`}
                        render={<a href={c.linkRenovacao} target="_blank" rel="noopener noreferrer" />}
                      >
                        <ExternalLink className="size-3.5" aria-hidden />
                      </Button>
                    )}
                    {podeGerir && precisaAcao && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 whitespace-nowrap px-2 text-xs"
                        onClick={() => onAtualizar(c)}
                      >
                        <Upload className="size-3.5" aria-hidden />
                        Atualizar
                      </Button>
                    )}
                    <BotaoAcoes
                      itens={menuItens}
                      onSelect={(item) => aoSelecionar(c, item)}
                      rotulo={`Mais ações para ${c.tipo}`}
                    />
                  </div>
                </TableCell>
              </LinhaComMenu>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
