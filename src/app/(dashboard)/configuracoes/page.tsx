import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import type { Metadata } from "next";
import Link from "next/link";
import {
  Users,
  ShieldCheck,
  KeyRound,
  FileText,
  Percent,
  CalendarDays,
  ClipboardList,
  Gavel,
  Building,
  BookOpen,
  SlidersHorizontal,
  ListChecks,
  Plug,
  Mail,
  Bell,
  Funnel,
  Shapes,
  Building2,
  FileQuestion,
  QrCode,
  Send,
} from "lucide-react";
import { requirePermission } from "@/lib/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Configurações" };

type Item = {
  href: string;
  icon: typeof Users;
  titulo: string;
  descricao: string;
};

type Grupo = {
  titulo: string;
  descricao: string;
  itens: Item[];
};

const GRUPOS: Grupo[] = [
  {
    titulo: "Usuários & Acesso",
    descricao: "Quem entra no sistema e o que cada perfil pode fazer.",
    itens: [
      {
        href: "/configuracoes/usuarios",
        icon: Users,
        titulo: "Usuários",
        descricao: "Cadastrar, editar, desativar e reiniciar senhas.",
      },
      {
        href: "/configuracoes/permissoes",
        icon: ShieldCheck,
        titulo: "Piso de sócio",
        descricao: "O que um sócio ativo alcança além do Perfil de acesso dele.",
      },
      {
        href: "/configuracoes/perfis",
        icon: KeyRound,
        titulo: "Perfis de acesso",
        descricao: "Criar perfis nomeados e sua matriz de permissões (só admin).",
      },
    ],
  },
  {
    titulo: "Financeiro",
    descricao: "Parâmetros que afetam cálculos de folha e encargos.",
    itens: [
      {
        href: "/configuracoes/encargos",
        icon: Percent,
        titulo: "Encargos da folha",
        descricao: "Faixas de INSS e IRRF usadas no holerite.",
      },
    ],
  },
  {
    titulo: "Projetos & Operação",
    descricao: "Modelos e parâmetros do dia a dia de projetos e licitações.",
    itens: [
      {
        href: "/configuracoes/nomenclatura",
        icon: Shapes,
        titulo: "Disciplinas e nomenclatura",
        descricao: "Catálogo do padrão de nome de arquivo, versão por versão: disciplinas, sub-disciplinas, fases, tipos e siglas.",
      },
      {
        href: "/configuracoes/extensoes",
        icon: FileQuestion,
        titulo: "Extensões de arquivo",
        descricao: "O que cada formato significa para o motor de nomenclatura (categoria, software, backup).",
      },
      {
        href: "/configuracoes/documentos",
        icon: FileText,
        titulo: "Documentos padrão",
        descricao: "Modelo do Estúdio usado por padrão em cada fonte.",
      },
      {
        href: "/configuracoes/inputs",
        icon: ClipboardList,
        titulo: "Inputs padrão",
        descricao: "Perguntas padrão por disciplina aplicadas ao link do cliente.",
      },
      {
        href: "/configuracoes/inputs/modelos",
        icon: ClipboardList,
        titulo: "Modelos de formulário",
        descricao: "Formulários de briefing do cliente: tipos de pergunta, ordem e um modelo por perfil de cliente.",
      },
      {
        href: "/configuracoes/portal",
        icon: Send,
        titulo: "Portal do cliente",
        descricao: "Resumo diário por e-mail aos clientes do portal quando um projeto anda.",
      },
      {
        href: "/configuracoes/qr-prancha",
        icon: QrCode,
        titulo: "QR na prancha",
        descricao: "QR no carimbo das pranchas liberadas para obra, com a revisão vigente.",
      },
      {
        href: "/configuracoes/feriados",
        icon: CalendarDays,
        titulo: "Feriados",
        descricao: "Calendário de feriados (ponto, escala, banco de horas).",
      },
      {
        href: "/configuracoes/tipos-empreendimento",
        icon: Building,
        titulo: "Tipos de empreendimento",
        descricao: "Tipos de projeto e as etapas em que a disciplina nasce (Estudo Preliminar, Básico, Executivo…).",
      },
      {
        href: "/configuracoes/dicionario-tarefas",
        icon: BookOpen,
        titulo: "Dicionário de tarefas",
        descricao: "Tarefas padrão com código, escolhidas nas linhas da EAP (base dos relatórios por tarefa).",
      },
      {
        href: "/configuracoes/modalidades",
        icon: Gavel,
        titulo: "Modalidades de licitação",
        descricao: "Lista de modalidades usada no cadastro de licitações.",
      },
      {
        href: "/configuracoes/licitacoes",
        icon: SlidersHorizontal,
        titulo: "Parâmetros de licitação",
        descricao: "Prazos de recurso, limite de aditivo, modo PNCP/reajuste e alertas.",
      },
      {
        href: "/configuracoes/habilitacao",
        icon: ListChecks,
        titulo: "Checklist de habilitação",
        descricao: "Modelos de exigências de habilitação usados nas licitações.",
      },
      {
        href: "/configuracoes/funil-etapas",
        icon: Funnel,
        titulo: "Etapas do funil",
        descricao: "Estágios do pipeline comercial (criar, editar, ativar/desativar).",
      },
    ],
  },
  {
    titulo: "Sistema",
    descricao: "Ajustes que afetam todo o sistema.",
    itens: [
      {
        href: "/configuracoes/empresa",
        icon: Building2,
        titulo: "Empresa",
        descricao: "Razão social, CNPJ, endereço e logo do timbrado dos PDFs (ex.: holerite).",
      },
      {
        href: "/configuracoes/emails",
        icon: Mail,
        titulo: "Modelos de e-mail",
        descricao: "Personalizar assunto e corpo dos e-mails automáticos do sistema.",
      },
    ],
  },
];

export default async function ConfiguracoesPage() {
  // F4 (2026-09-02): era `requireRole("admin","supervisor","administrativo")`. O par
  // `configuracoes:gerir` só está semeado em `administrativo`, então **o Coordenador perde
  // o acesso** — redução deliberada, decidida pelo dono em 2026-09-02. Para devolver,
  // basta marcar o par no perfil Coordenador (a tela agora resolve isso sem deploy).
  await requirePermission("configuracoes", "gerir");

  // Status das integrações on-prem (lido das variáveis de ambiente no servidor).
  // Apenas booleanos — nenhum segredo é exposto ao cliente.
  const smtpConfigurado = !!process.env.SMTP_HOST;
  const pushConfigurado = !!process.env.VAPID_PUBLIC_KEY && !!process.env.VAPID_PRIVATE_KEY;

  return (
    <div className="space-y-8">
      <CabecalhoPagina titulo="Configurações" descricao="Administração do sistema." />

      {GRUPOS.map((grupo) => (
        <section key={grupo.titulo} className="space-y-3">
          <div>
            <h3 className="text-sm font-bold tracking-tight text-foreground/80 uppercase">
              {grupo.titulo}
            </h3>
            <p className="text-xs text-muted-foreground">{grupo.descricao}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {grupo.itens.map((item) => (
              <Link key={item.href} href={item.href}>
                <Card className="h-full transition-colors hover:border-primary/50">
                  <CardHeader>
                    <item.icon className="mb-1 size-6 text-primary" />
                    <CardTitle className="text-base">{item.titulo}</CardTitle>
                    <CardDescription>{item.descricao}</CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}

      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-bold tracking-tight text-foreground/80 uppercase">
            Integrações
          </h3>
          <p className="text-xs text-muted-foreground">
            Serviços on-premise configurados via variáveis de ambiente (somente leitura).
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="h-full">
            <CardHeader>
              <Mail className="mb-1 size-6 text-primary" />
              <CardTitle className="flex items-center gap-2 text-base">
                E-mail (SMTP)
                <StatusBadge ativo={smtpConfigurado} />
              </CardTitle>
              <CardDescription>
                Envio de e-mails transacionais (propostas, notificações).
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-xs text-muted-foreground">
                {smtpConfigurado
                  ? "Servidor SMTP definido. Para alterar host, porta ou credenciais, ajuste as variáveis SMTP_* no ambiente."
                  : "Defina SMTP_HOST (e SMTP_USER/SMTP_PASS, se aplicável) no ambiente para habilitar o envio de e-mails."}
              </p>
            </CardContent>
          </Card>

          <Card className="h-full">
            <CardHeader>
              <Bell className="mb-1 size-6 text-primary" />
              <CardTitle className="flex items-center gap-2 text-base">
                Web Push
                <StatusBadge ativo={pushConfigurado} />
              </CardTitle>
              <CardDescription>Notificações push no navegador (avisos e alertas).</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-xs text-muted-foreground">
                {pushConfigurado
                  ? "Chaves VAPID definidas. Para rotacionar, ajuste VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY no ambiente."
                  : "Defina VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY no ambiente para habilitar o push."}
              </p>
            </CardContent>
          </Card>

          <Card className="h-full border-dashed">
            <CardHeader>
              <Plug className="mb-1 size-6 text-muted-foreground" />
              <CardTitle className="text-base text-muted-foreground">On-premise</CardTitle>
              <CardDescription>
                O sistema não usa integrações SaaS externas. Todos os serviços rodam no próprio
                servidor e são configurados por variáveis de ambiente.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>
    </div>
  );
}

function StatusBadge({ ativo }: { ativo: boolean }) {
  return (
    <Badge variant={ativo ? "default" : "outline"} className="font-normal">
      {ativo ? "Configurado" : "Não configurado"}
    </Badge>
  );
}
