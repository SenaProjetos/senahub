import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Sparkline } from "@/components/ui/sparkline";
import {
  Building2,
  Upload,
  MessageSquare,
  Clock,
  KanbanSquare,
  PencilRuler,
  Hourglass,
  FileCheck2,
  CalendarClock,
  ShieldAlert,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { CardPontoHoje } from "@/components/ponto/card-ponto-hoje";
import { InstalarApp } from "@/components/pwa/instalar-app";
import { ChatBadge } from "@/components/chat/chat-badge";
import { requireUser } from "@/lib/session";
import { kpisHome } from "@/modules/qualidade/queries";
import { agingReport } from "@/modules/financeiro/aging/queries";
import { projetosRecentes, serieReceita, snapshotsDashboard, carteiraProjetosDashboard, aniversariantesDoMes, humorDeHoje, kpisProjetista } from "@/modules/dashboard/queries";
import { formatarCodigo } from "@/modules/projetos/numbering";
import { escopoProjeto, disciplinasProntasParaAprovar } from "@/modules/projetos/queries";
import { contarPendentesAprovacao } from "@/modules/arquivos/queries";
import { contarCertidoesAtencao } from "@/modules/certidoes/queries";
import { podeVerTodasDisciplinas } from "@/modules/arquivos/acesso";
import { STATUS_CHIP, STATUS_LABEL } from "@/modules/projetos/status";
import { HeroCard } from "@/components/dashboard/hero-card";
import { dadosDoHero } from "@/modules/dashboard/hero/queries";
import { ReceitaChart } from "@/components/dashboard/receita-chart";
import { TrendLine } from "@/components/qualidade/trend-line";
import { CarteiraDashboard } from "@/components/dashboard/carteira-dashboard";
import { brlInteiro as brl } from "@/lib/utils";
import { acessoGlobal } from "@/lib/roles";
import { diaLocal } from "@/modules/ponto/engine";
import { intervaloDoAtalho } from "@/modules/rh/produtividade/periodo";
import { horasProjetistas } from "@/modules/rh/produtividade/queries";
import { can, podeVerFinanceiro } from "@/lib/permissions";

const ACOES_RAPIDAS: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Enviar entrega", href: "/projetos/meu-trabalho", icon: Upload },
  { label: "Abrir chat", href: "/chat", icon: MessageSquare },
  { label: "Registrar ponto", href: "/ponto", icon: Clock },
  { label: "Nova tarefa", href: "/tarefas", icon: KanbanSquare },
];

/** Card de KPI do colaborador com mini-sparkline (série de eventos dos últimos 14 dias). */
function KpiSpark({ label, valor, serie, href }: { label: string; valor: number | string; serie: number[]; href: string }) {
  return (
    <Link href={href}>
      <Card className="h-full transition-colors hover:bg-muted/40">
        <CardHeader className="pb-2">
          <CardDescription className="font-mono text-[10px] uppercase tracking-[0.16em]">{label}</CardDescription>
          <CardTitle className="text-3xl font-extrabold tracking-tight">{valor}</CardTitle>
        </CardHeader>
        <CardContent>
          <Sparkline serie={serie} />
          <p className="mt-1 text-[10px] text-muted-foreground">últimos 14 dias</p>
        </CardContent>
      </Card>
    </Link>
  );
}

export default async function HomePage() {
  const user = await requireUser();
  if (user.tipo === "externo") redirect("/portal");
  const isGlobal = acessoGlobal(user);
  // As quatro perguntas de permissão são independentes: saem juntas, não uma depois da outra.
  const [podeAprovar, verFin, veTodasDisc, verCertidoes] = await Promise.all([
    // Aprovações = validação (escrita). Mesmo gate de `/aprovacoes` e do menu (`uploads:validar`) —
    // era o papel (`GLOBAL_ROLES`), e o card sumia para a coordenadora de papel CLT. `can()` sem piso
    // de sócio: sócio lê, não valida.
    can(user, "uploads", "validar"),
    // Item 5: só busca/expõe dado financeiro a quem pode ver (financeiro:ver ou sócio ativo).
    podeVerFinanceiro(user),
    // Muralha por disciplina (mesma do Diretório de arquivos) para a fila de conclusão.
    podeVerTodasDisciplinas(user),
    // Certidões: mesmo gate do item de menu. `can()` (e não `nav.permitidas`) porque aqui não há
    // o contexto de navegação em mãos — é uma página, não o layout.
    can(user, "certidoes", "ver"),
  ]);
  // Card "Minhas horas" (2026-10-07): atalho para Ponto → Minhas horas, só para quem é membro de projeto
  // — setor Engenharia desde a Onda F (era `PROJETO_MEMBRO_ROLES`).
  const mostraMinhasHoras = user.tipo === "interno" && user.setor === "engenharia";
  const [kpis, projetos, snapshots, receita, agingReceita, carteira, aniversarios, humorHoje, kpisMeu, pendentesAprov, prontasParaAprovar, certidoes, minhasHoras, diaDoHero] = await Promise.all([
    // Perfis sem acesso global veem os KPIs restritos aos SEUS projetos (bug beta #9).
    kpisHome(isGlobal ? {} : escopoProjeto(user)),
    projetosRecentes(user, 15),
    snapshotsDashboard(30),
    verFin ? serieReceita() : Promise.resolve([]),
    verFin ? agingReport("receita") : Promise.resolve(null),
    isGlobal && verFin ? carteiraProjetosDashboard() : Promise.resolve([]),
    aniversariantesDoMes(),
    humorDeHoje(user.id),
    kpisProjetista(user.id),
    podeAprovar ? contarPendentesAprovacao() : Promise.resolve(0),
    // Disciplinas que só esperam o botão de aprovar. Varre a carteira inteira (sem
    // `projetoIds`), então roda só para quem pode agir — mesmo gate do card de aprovações.
    // Os demais perfis recebem o mesmo sinal no badge da lista e no card da disciplina.
    podeAprovar ? disciplinasProntasParaAprovar(user, veTodasDisc) : Promise.resolve([]),
    verCertidoes ? contarCertidoesAtencao() : Promise.resolve({ vencidas: 0, venceEmBreve: 0, diasEmBreve: 0 }),
    mostraMinhasHoras
      ? horasProjetistas(intervaloDoAtalho("14d", diaLocal(new Date())), { userIds: [user.id] })
      : Promise.resolve(null),
    // Faixa do dia do herocard: feriado/férias perto, tempo de casa, reunião ou atividade de hoje e expediente.
    dadosDoHero({ id: user.id, tipo: user.tipo, contratacao: user.contratacao }),
  ]);

  const cards = [
    {
      label: "Projetos ativos",
      value: String(kpis.projetosAtivos),
      delta: "em andamento",
      href: "/projetos?situacao=em_andamento",
    },
    // Cards financeiros: apenas quando há permissão.
    ...(verFin
      ? [
          {
            label: "Receita prevista",
            value: brl(kpis.receitaPrevista),
            delta: "contas a receber em aberto",
            href: "/financeiro",
          },
        ]
      : []),
    {
      label: "Entregas pendentes",
      value: String(kpis.entregasPendentes),
      delta: "disciplinas com prazo em 7 dias ou vencido",
      href: "/projetos",
    },
    // Fila de validação de arquivos (admin/supervisor).
    ...(podeAprovar
      ? [
          {
            label: "Aprovações pendentes",
            value: String(pendentesAprov),
            delta: "arquivos aguardando validação",
            href: "/aprovacoes",
          },
        ]
      : []),
    // Disciplinas que já passaram por tudo e só esperam o botão — `aprovado` não está no
    // seletor de status, então sem este card ninguém descobre que a entrega parou aqui.
    ...(prontasParaAprovar.length > 0
      ? [
          {
            label: "Prontas para aprovar",
            value: String(prontasParaAprovar.length),
            delta: "disciplinas aguardando só a aprovação",
            href: "/aprovacoes",
          },
        ]
      : []),
    ...(verFin && agingReceita
      ? [
          {
            label: "Contas vencidas",
            value: brl(agingReceita.totalVencido),
            delta: "receitas a receber em atraso",
            href: "/financeiro#aging",
          },
        ]
      : []),
    // Compliance: só aparece quando há o que renovar — mesma regra de "Prontas para aprovar".
    // Certidão em dia não vira card (a grade não tem tratamento de "tudo certo", e um zero
    // permanente aqui só competiria com o que precisa de ação).
    ...(certidoes.vencidas + certidoes.venceEmBreve > 0
      ? [
          {
            label: "Certidões a renovar",
            value: String(certidoes.vencidas + certidoes.venceEmBreve),
            delta:
              certidoes.vencidas > 0
                ? `${certidoes.vencidas} vencida(s) · ${certidoes.venceEmBreve} vence(m) em ${certidoes.diasEmBreve} dias`
                : `${certidoes.venceEmBreve} vence(m) nos próximos ${certidoes.diasEmBreve} dias`,
            href: "/certidoes",
          },
        ]
      : []),
  ];

  // "Para você hoje" do celular — só contagens que esta página já busca, em linhas de toque.
  const paraHoje: { label: string; valor: number; href: string; icon: LucideIcon }[] = [
    { label: "Minhas disciplinas em revisão", valor: kpisMeu.emRevisao, href: "/projetos/meu-trabalho", icon: PencilRuler },
    { label: "Minhas entregas aguardando validação", valor: kpisMeu.validacoesPendentes, href: "/projetos/meu-trabalho", icon: Hourglass },
    ...(podeAprovar ? [{ label: "Arquivos para aprovar", valor: pendentesAprov, href: "/aprovacoes", icon: FileCheck2 }] : []),
    { label: "Entregas em até 7 dias", valor: kpis.entregasPendentes, href: "/projetos", icon: CalendarClock },
    ...(certidoes.vencidas + certidoes.venceEmBreve > 0
      ? [{ label: "Certidões a renovar", valor: certidoes.vencidas + certidoes.venceEmBreve, href: "/certidoes", icon: ShieldAlert }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Celular (plano 2026-09-25, 1.2): o ponto primeiro e o que pede atenção hoje em linhas
          grandes. No computador essas duas coisas já estão no header e nos cartões abaixo. */}
      <div className="space-y-3 md:hidden">
        <CardPontoHoje />
        <InstalarApp />
        <section aria-labelledby="para-voce-hoje" className="rounded-md border bg-card">
          <h2 id="para-voce-hoje" className="px-4 pb-1 pt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Para você hoje
          </h2>
          <ul className="divide-y">
            {paraHoje.map((l) => (
              <li key={l.label}>
                <Link href={l.href} className="flex min-h-14 items-center gap-3 px-4 hover:bg-muted/40">
                  <l.icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1 text-[15px]">{l.label}</span>
                  <span className={`font-mono text-base font-semibold tabular-nums ${l.valor === 0 ? "text-muted-foreground" : ""}`}>{l.valor}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
            <li>
              <Link href="/chat" className="flex min-h-14 items-center gap-3 px-4 hover:bg-muted/40">
                <MessageSquare className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 text-[15px]">Mensagens</span>
                <ChatBadge className="h-5 min-w-5 px-1.5 text-xs" />
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          </ul>
        </section>
      </div>

      <HeroCard nome={user.name} aniversariantes={aniversarios} humorAtual={humorHoje} dia={diaDoHero} />

      {/* Ações rápidas (porte da versão antiga) */}
      <div className="flex flex-wrap gap-2">
        {ACOES_RAPIDAS.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className="inline-flex items-center gap-2 rounded-sm border bg-card px-3 py-2 text-sm font-medium shadow-sm transition-colors hover:border-primary hover:text-primary"
          >
            <a.icon className="size-4" aria-hidden /> {a.label}
          </Link>
        ))}
      </div>

      {/* KPIs do colaborador + sparkline (Mód 1) */}
      {/* No celular, as contagens já estão em "Para você hoje"; o card de horas fica (é atalho). */}
      <div className={minhasHoras ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-4" : "hidden gap-4 sm:grid sm:grid-cols-3"}>
        {minhasHoras && (
          <KpiSpark
            label="Minhas horas"
            valor={`${(minhasHoras.pessoas[0]?.totalHoras ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}h`}
            serie={minhasHoras.pessoas[0]?.porDia ?? []}
            href="/ponto/horas"
          />
        )}
        <div className="hidden sm:contents">
          <KpiSpark label="Projetos em revisão" valor={kpisMeu.emRevisao} serie={kpisMeu.serieEmRevisao} href="/projetos/meu-trabalho" />
          <KpiSpark label="Aprovados no mês" valor={kpisMeu.aprovadosMes} serie={kpisMeu.serieAprovados} href="/projetos/meu-trabalho" />
          <KpiSpark label="Validações pendentes" valor={kpisMeu.validacoesPendentes} serie={kpisMeu.serieValidacoes} href="/projetos/meu-trabalho" />
        </div>
      </div>

      {/* Celular: grade 2 × 2 com o número e o rótulo; a explicação do número fica para telas maiores. */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map((kpi) => (
          <Link key={kpi.label} href={kpi.href}>
            <Card className="h-full transition-colors hover:bg-muted/40">
              <CardHeader className="pb-2">
                <CardDescription className="font-mono text-[10px] uppercase tracking-[0.16em]">
                  {kpi.label}
                </CardDescription>
                <CardTitle className="text-xl font-extrabold tracking-tight sm:text-3xl">{kpi.value}</CardTitle>
              </CardHeader>
              <CardContent className="hidden sm:block">
                <p className="text-xs text-muted-foreground">{kpi.delta}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className={verFin ? "grid gap-4 lg:grid-cols-[1fr_1.4fr]" : "grid gap-4"}>
        {verFin && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Receita — 6 meses</CardTitle>
              <CardDescription>Realizado (caixa) × previsto (a receber).</CardDescription>
            </CardHeader>
            <CardContent>
              <ReceitaChart dados={receita} />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Projetos recentes</CardTitle>
            <CardDescription>Em andamento, por atualização.</CardDescription>
          </CardHeader>
          <CardContent>
            {projetos.length === 0 ? (
              <EmptyState icon={Building2} title="Nenhum projeto ativo." />
            ) : (
              // Item 20 (beta): lista rolável — mais projetos sem esticar o card.
              <div className="max-h-80 overflow-y-auto overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      <th className="py-2 pr-3">Código</th>
                      <th className="py-2 pr-3">Projeto</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Progresso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {projetos.map((p) => (
                      <tr key={p.id} className="hover:bg-muted/40">
                        <td className="py-2 pr-3">
                          <Link href={`/projetos/${p.id}`} className="font-mono text-xs text-primary hover:underline">
                            {formatarCodigo(p.codigo)}
                          </Link>
                        </td>
                        <td className="max-w-[180px] truncate py-2 pr-3" title={p.nome}>
                          {p.nome}
                        </td>
                        <td className="py-2 pr-3">
                          <Badge variant="outline" className={STATUS_CHIP[p.status]}>
                            {STATUS_LABEL[p.status]}
                          </Badge>
                        </td>
                        <td className="py-2">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-sm bg-muted">
                              <div
                                className="h-full bg-gradient-to-r from-[var(--ring)] to-[var(--chart-1)]"
                                style={{ width: `${p.progresso}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs text-muted-foreground">{p.progresso}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {isGlobal && carteira.length > 0 && (
        <CarteiraDashboard projetos={carteira} />
      )}

      {snapshots.length >= 2 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Evolução — projetos ativos</CardTitle>
            <CardDescription>Série histórica (snapshot diário dos KPIs).</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendLine
              descricao="Evolução de projetos ativos por dia"
              pontos={snapshots.map((s) => ({
                rotulo: s.dia.slice(8, 10) + "/" + s.dia.slice(5, 7),
                tooltip: s.dia.slice(8, 10) + "/" + s.dia.slice(5, 7) + "/" + s.dia.slice(0, 4),
                valor: s.projetosAtivos,
              }))}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
