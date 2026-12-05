import {
  Home,
  Tags,
  Users,
  FolderKanban,
  Wallet,
  MessageSquare,
  MessageSquareText,
  Clock,
  HeartPulse,
  UserCog,
  Banknote,
  Percent,
  FileText,
  TrendingUp,
  KanbanSquare,
  CalendarDays,
  Scale,
  Gavel,
  Gauge,
  GanttChart,
  LifeBuoy,
  Settings,
  ScrollText,
  Briefcase,
  Calculator,
  Activity,
  Package,
  HardDrive,
  BookOpen,
  IdCard,
  FolderArchive,
  ClipboardCheck,
  ShieldCheck,
  Library,
  BookMarked,
  PlayCircle,
  Notebook,
  Coins,
  HandCoins,
  KeyRound,
  Megaphone,
  type LucideIcon,
  ListTree,
  FileWarning,
  BarChart3,
} from "lucide-react";
import type { Setor } from "@/generated/prisma/enums";

/**
 * Visibilidade de um item de menu. `roles[]` saiu na Onda D, e a substituição **não** é uma
 * permissão para tudo: o `roles[]` antigo codificava TRÊS eixos distintos, e só um era permissão.
 *
 *   - **permissão de verdade** (Clientes, Comercial, Folha, Jurídico, …) → `permissao`;
 *   - **interno × externo** (Início, Tarefas, Agenda, Ponto, RH, …) → `tipo`. Não existe
 *     `recurso:acao` que signifique "é gente de dentro", e inventar 14 pares falsos seria pior:
 *     eles seriam semeados em todo perfil e medidos pelo gate como se fossem acesso a algo;
 *   - **nenhum dos dois** (Ajuda, Suporte) → todo mundo vê.
 *
 * `permissao` aceita LISTA porque `/financeiro` é visto tanto por quem gere o financeiro quanto
 * por quem só enxerga o próprio extrato — campo único esconderia a tela de metade das pessoas.
 *
 * `setorExcluido` existe para um caso só, e é deliberado: o setor de **TI** não vê os itens de
 * projeto/RH de uso geral. É decisão do dono (2026-08-09), mantendo o comportamento de hoje.
 * Note que isto **esconde**, não concede — não contraria §2.1 ("Setor nunca concede permissão"),
 * porque nenhum acesso é liberado por setor; a página em si continua protegida pelo seu próprio
 * gate. Se o item fosse alcançável só pelo menu, isto seria segurança por obscuridade.
 */
export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  /** `"recurso:acao"` — ou lista, satisfeita por QUALQUER uma. Ausente = não exige permissão. */
  permissao?: string | string[];
  /** Exige ser interno (ou externo). Ausente = não exige. */
  tipo?: "interno" | "externo";
  /** Some para estes setores. Ver a nota acima antes de acrescentar outro. */
  setorExcluido?: Setor[];
  /** Aparece na barra inferior do mobile. */
  mobile?: boolean;  /**
   * Fica fora do menu lateral, mas continua valendo para o resto (trilha, busca, gate): Guias e
   * Ajuda moram no "?" da barra do topo; Minha conta e Preferências, no menu da conta (modelo
   * aprovado do menu, 2026-09-24).
   */
  foraDoMenu?: boolean;
};

/**
 * Sinal de "tem coisa te esperando aqui" num item de menu — a bolinha numerada.
 *
 * `critico` separa vermelho de âmbar: vermelho é só para o que JÁ estourou (certidão vencida),
 * âmbar para o que vai estourar (vence em breve). Mesma regra do `painel-atencao` de /acessos.
 * A contagem some no `aria-label` junto com o motivo — a cor nunca é o único portador.
 */
export type AlertaNav = {
  /** Quantos itens pedem ação. `0` = não renderiza nada. */
  total: number;
  /** Ao menos um já venceu/estourou → vermelho em vez de âmbar. */
  critico: boolean;
  /** Vai para o `aria-label` e o `title`. Ex.: "2 vencidas · 1 vence em breve". */
  descricao: string;
};

/** O que o menu precisa saber sobre quem está olhando. Calculado no servidor, passado como prop. */
export type ContextoNav = {
  /** `["recurso:acao", …]` — de `permissoesEfetivas()`. */
  permitidas: string[];
  tipo: "interno" | "externo" | null;
  setor: Setor | null;
  /**
   * Badges por `href` do item — ex.: `{ "/certidoes": { total: 3, … } }`.
   *
   * Vive no contexto (dado), e NÃO em `NavItem` (configuração estática): `NAV_GROUPS` é um módulo
   * compartilhado, e escrever contagem de um usuário nele vazaria entre requests. Fica aqui também
   * porque `Shell`/`Header`/`BottomNav`/`SidebarNav` já recebem `nav` — um prop novo custaria
   * quatro assinaturas para o mesmo dado.
   *
   * O Chat não entra aqui: o badge dele é do socket (tempo real), não do servidor por request.
   */
  alertas?: Record<string, AlertaNav>;
  /**
   * Atalhos que a pessoa fixou no topo do menu (`href`s, na ordem em que fixou). É dado da conta,
   * guardado em `UserPreference` (`menu_fixados`) — mesmo motivo de `alertas` para viver aqui e
   * não em `NavItem`.
   */
  fixados?: string[];
  /**
   * Seções do menu aberto que ficaram abertas (título da seção). Também da conta
   * (`UserPreference.menu_secoes_abertas`): o menu lembra o que ficou aberto ao minimizar, trocar de
   * página e recarregar.
   */
  secoesAbertas?: string[];
};

/**
 * `href` do item da página atual: o MAIS ESPECÍFICO que casa, por segmento. Com `startsWith` puro,
 * `/planejamento/modelos/x` acendia "Planejamento" e "Modelos de EAP" juntos, e `/rhx` casaria com
 * `/rh`. Pura: serve o menu, o título da barra e a barra de baixo.
 */
export function hrefAtivo(pathname: string, items: readonly { href: string }[]): string | null {
  let melhor: string | null = null;
  for (const { href } of items) {
    const casa = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
    if (casa && (melhor === null || href.length > melhor.length)) melhor = href;
  }
  return melhor;
}

export type NavGroup = {
  title?: string;
  items: NavItem[];
};

/**
 * Navegação por onda de entrega — novos módulos entram aqui conforme
 * as ondas avançam (projetos, financeiro, RH, chat...).
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      {
        title: "Início",
        href: "/",
        icon: Home,
        tipo: "interno",
        setorExcluido: ["ti"],
        mobile: true,
      },
      { title: "Meus projetos", href: "/portal", icon: FolderKanban, tipo: "externo", mobile: true },
    ],
  },
  {
    title: "Trabalho",
    items: [
      {
        title: "Projetos",
        href: "/projetos",
        icon: FolderKanban,
        permissao: "projetos:ver",
        tipo: "interno",
        mobile: true,
      },
      {
        title: "Meu trabalho",
        href: "/projetos/meu-trabalho",
        icon: Briefcase,
        tipo: "interno",
        setorExcluido: ["ti"],
        mobile: true,
      },
      {
        title: "Arquivos",
        href: "/arquivos",
        icon: FolderArchive,
        permissao: "arquivos:ver",
      },
      {
        title: "Aprovações",
        href: "/aprovacoes",
        icon: ClipboardCheck,
        permissao: "uploads:validar",
      },
      {
        title: "Pendências",
        href: "/arquivos/pendencias",
        icon: FileWarning,
        permissao: "notificacoes:gestao",
        tipo: "interno",
      },
      {
        title: "Pedidos do cliente",
        href: "/arquivos/pedidos-cliente",
        icon: MessageSquareText,
        permissao: "arquivos:alterar_status",
        tipo: "interno",
      },
      {
        title: "Tarefas",
        href: "/tarefas",
        icon: KanbanSquare,
        tipo: "interno",
        setorExcluido: ["ti"],
        mobile: true,
      },
      {
        title: "Agenda",
        href: "/agenda",
        icon: CalendarDays,
        tipo: "interno",
        setorExcluido: ["ti"],
      },
    ],
  },
  {
    title: "Comercial",
    items: [
      {
        title: "Clientes",
        href: "/clientes",
        icon: Users,
        permissao: "clientes:ver",
      },
      {
        title: "Comercial",
        href: "/comercial",
        icon: TrendingUp,
        permissao: "comercial:ver",
      },
    ],
  },
  {
    items: [
      {
        title: "Chat",
        href: "/chat",
        icon: MessageSquare,
        permissao: "chat:usar",
        mobile: true,
      },
    ],
  },
  {
    title: "RH",
    items: [
      {
        title: "Ponto",
        href: "/ponto",
        icon: Clock,
        tipo: "interno",
        setorExcluido: ["ti"],
        mobile: true,
      },
      {
        title: "Minha conta",
        href: "/minha-ficha",
        icon: IdCard,
        tipo: "interno",
        foraDoMenu: true,
      },
      {
        // Só faz sentido para quem lidera alguém (dado, não perfil): fica fora do menu e aparece
        // como atalho no /rh e em Minha conta → Desenvolvimento.
        title: "Minha equipe",
        href: "/rh/minha-equipe",
        icon: Users,
        tipo: "interno",
        foraDoMenu: true,
      },
      {
        title: "RH",
        href: "/rh",
        icon: HeartPulse,
        tipo: "interno",
        setorExcluido: ["ti"],
      },
      {
        title: "Pessoas",
        href: "/rh/pessoas",
        icon: Users,
        permissao: "rh:cadastro",
      },
      {
        // F6: RH, sócios e coordenação (decisão do dono). A página também deixa entrar o sócio.
        title: "Gestão de pessoas",
        href: "/rh/gestao",
        icon: Activity,
        permissao: ["rh:cadastro", "recursos:gerir"],
      },
      {
        title: "Cargos e departamentos",
        href: "/rh/catalogos",
        icon: Tags,
        permissao: "rh:catalogos",
      },
      {
        title: "RH — admin",
        href: "/rh/admin",
        icon: UserCog,
        permissao: "rh:cadastro",
      },
      {
        title: "Produtividade",
        href: "/rh/produtividade",
        icon: TrendingUp,
        permissao: "rh:produtividade",
      },
      {
        title: "Pessoas Jurídicas",
        href: "/rh/pessoas-juridicas",
        icon: Briefcase,
        permissao: "rh:cadastro",
      },
      {
        title: "Escalas",
        href: "/rh/escalas",
        icon: Clock,
        permissao: "ponto:gerir_escalas",
      },
      {
        // Fechamento do custo das horas por mês (R3). Ver = `ponto:rateio`; fechar/reabrir = `rh:gerir`.
        title: "Rateio de horas",
        href: "/rh/rateio",
        icon: Scale,
        permissao: "ponto:rateio",
      },
    ],
  },
  {
    title: "Financeiro",
    items: [
      {
        title: "Financeiro",
        href: "/financeiro",
        icon: Wallet,
        permissao: ["financeiro:ver", "financeiro:extrato"],
      },
      {
        title: "Planejador de caixa",
        href: "/financeiro/planejador",
        icon: TrendingUp,
        permissao: "financeiro:ver",
      },
      {
        title: "Produção",
        href: "/financeiro/folha-projetistas",
        icon: HandCoins,
        permissao: "financeiro:folha_pj",
      },
      {
        title: "Folha CLT",
        href: "/rh/folha",
        icon: Banknote,
        permissao: "rh:folha",
      },
      {
        title: "Encargos da empresa",
        href: "/rh/encargos-empresa",
        icon: Percent,
        permissao: "rh:gerir",
      },
      {
        title: "Doc Studio",
        href: "/documentos",
        icon: FileText,
        permissao: "documentos:ver",
      },
    ],
  },
  {
    title: "Engenharia",
    items: [
      {
        title: "Ferramentas",
        href: "/ferramentas",
        icon: Calculator,
        permissao: "ferramentas:usar",
        mobile: true,
      },
      {
        title: "Padrões Técnicos",
        href: "/engenharia/padroes",
        icon: Library,
        permissao: "biblioteca_tecnica:ver",
      },
      {
        title: "Normas Técnicas",
        href: "/engenharia/normas",
        icon: BookMarked,
        permissao: "biblioteca_tecnica:ver",
      },
      {
        title: "Referências Técnicas",
        href: "/engenharia/referencias",
        icon: Notebook,
        permissao: "biblioteca_tecnica:ver",
      },
      {
        title: "Engenharia de Custos",
        href: "/custos",
        icon: Coins,
        permissao: "custos:ver",
      },
    ],
  },
  {
    title: "Gestão",
    items: [
      {
        title: "Planejamento",
        href: "/planejamento",
        icon: GanttChart,
        permissao: "planejamento:ver",
      },
      {
        title: "Modelos de EAP",
        href: "/planejamento/modelos",
        icon: ListTree,
        permissao: "planejamento:ver",
      },
      {
        title: "Relatórios",
        href: "/planejamento/relatorios",
        icon: BarChart3,
        permissao: "planejamento:relatorios",
        tipo: "interno",
      },
      {
        title: "Recursos",
        href: "/recursos",
        icon: Users,
        permissao: "recursos:ver",
      },
      {
        title: "Apontamentos",
        href: "/pendencias",
        icon: ClipboardCheck,
        permissao: "projetos:ver",
        tipo: "interno",
      },
      {
        title: "Jurídico",
        href: "/juridico",
        icon: Scale,
        permissao: "juridico:ver",
      },
      {
        title: "Certidões",
        href: "/certidoes",
        icon: ShieldCheck,
        permissao: "certidoes:ver",
      },
      {
        // Cofre de contas, portais e licenças. Fica em Gestão, ao lado de Certidões: as duas
        // tratam de vínculo com órgão e de coisa que vence.
        title: "Acessos",
        href: "/acessos",
        icon: KeyRound,
        permissao: "acessos:ver",
        tipo: "interno",
      },
      {
        title: "Licitações",
        href: "/licitacoes",
        icon: Gavel,
        permissao: "licitacoes:ver",
      },
      {
        title: "Qualidade",
        href: "/qualidade",
        icon: Gauge,
        permissao: "qualidade:ver",
      },
      {
        title: "Patrimônio",
        href: "/patrimonio",
        icon: Package,
        permissao: "patrimonio:ver",
      },
      {
        title: "TI",
        href: "/patrimonio/ti",
        icon: HardDrive,
        permissao: "patrimonio:ti",
      },
      {
        title: "Suporte",
        href: "/suporte",
        icon: LifeBuoy,
      },
      // Sem gate: todo perfil (cliente incluído) relê os avisos que recebeu; quem tem
      // `avisos:enviar` vê, na mesma tela, as abas de envio (antes em Configurações).
      {
        title: "Avisos",
        href: "/avisos",
        icon: Megaphone,
      },
    ],
  },
  {
    title: "Sistema",
    items: [
      {
        title: "Preferências",
        href: "/preferencias",
        icon: UserCog,
        tipo: "interno",
        setorExcluido: ["ti"],
        foraDoMenu: true,
      },
      {
        title: "Configurações",
        href: "/configuracoes",
        icon: Settings,
        permissao: "configuracoes:gerir",
        mobile: true,
      },
      {
        title: "Auditoria",
        href: "/auditoria",
        icon: ScrollText,
        permissao: "auditoria:ver",
      },
      {
        title: "Uso por seção",
        href: "/auditoria/uso",
        icon: Activity,
        permissao: "auditoria:ver",
      },
    ],
  },
  // Fora do menu lateral: Guias e Ajuda ficam no "?" da barra do topo (e no menu da conta).
  {
    items: [
      // Guias de uso — formação por setor. `tipo: "interno"` e NÃO uma permissão de módulo: é
      // material de treinamento, e ler sobre o Financeiro sem ter `financeiro:ver` é o caso de uso
      // (quem ainda não trabalha no setor é o público). Fica colado na Ajuda: formação e
      // referência são o par, e o guia linka para o manual o tempo todo.
      { title: "Guias de uso", href: "/guias", icon: BookMarked, tipo: "interno", foraDoMenu: true },
      { title: "Treinamentos", href: "/guias/treinamentos", icon: PlayCircle, tipo: "interno", foraDoMenu: true },
      // Ajuda/Manual — sem `roles`: visível a todos os perfis (inclusive cliente).
      { title: "Ajuda", href: "/ajuda", icon: BookOpen, mobile: true, foraDoMenu: true },
    ],
  },
];

/**
 * Itens visíveis para um usuário. PURA de propósito: `nav-config.ts` é importado por componentes
 * client (`sidebar-nav`, `bottom-nav`, `header`), então nada aqui pode tocar Prisma. O contexto é
 * calculado uma vez no servidor (`(dashboard)/layout.tsx`) e desce como prop — o que também evita
 * as 41 consultas por render que uma checagem item a item custaria.
 */
export function navItemsPara(ctx: ContextoNav): NavGroup[] {
  const permitidas = new Set(ctx.permitidas);
  const temPermissao = (p: NavItem["permissao"]) =>
    p === undefined || (Array.isArray(p) ? p.some((k) => permitidas.has(k)) : permitidas.has(p));

  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        temPermissao(item.permissao) &&
        (item.tipo === undefined || item.tipo === ctx.tipo) &&
        !(ctx.setor !== null && item.setorExcluido?.includes(ctx.setor)),
    ),
  })).filter((group) => group.items.length > 0);
}
