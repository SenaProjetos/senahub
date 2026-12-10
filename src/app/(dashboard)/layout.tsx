import { redirect } from "next/navigation";
import { Shell } from "@/components/shell/shell";
import { requireUser } from "@/lib/session";
import { permissoesEfetivas } from "@/lib/permissao-efetiva";
import type { ContextoNav } from "@/lib/nav-config";
import { precisaAceitarTermo } from "@/modules/legal/queries";
import { pendenciaDeAssinaturaHolerite } from "@/modules/rh/folha/queries";
import { contarCertidoesAtencao } from "@/modules/certidoes/queries";
import { contarPedidosAguardando } from "@/modules/portal/pedido-revisao/queries";
import { PushManager } from "@/components/notificacoes/push-manager";
import { AvisoProvider } from "@/components/notificacoes/aviso-provider";
import { AcessoTracker } from "@/components/uso/acesso-tracker";
import { FloatingChat } from "@/components/chat/floating-chat";
import { ChatPresenceProvider } from "@/components/chat/chat-presence-provider";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { OnboardingProvider } from "@/components/onboarding/onboarding-provider";
import { getPreferencias } from "@/modules/usuarios/preferencias/queries";
import { DisciplinasIconeProvider } from "@/components/projetos/disciplina-icone";
import { mapaIconesDisciplina } from "@/modules/projetos/queries";
import { faixaDoUsuario } from "@/modules/rh/cadastro/pedido-service";
import { FaixaPedidoDados } from "@/components/shell/faixa-pedido-dados";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  // Tudo o que depende só da sessão sai numa leva: este layout roda em toda carga completa, em todo
  // `router.refresh()` e em toda action com `revalidatePath`, e cada `await` em fila era uma ida ao
  // banco a mais. O gate do termo sai junto, mas é decidido ANTES de esperar o resto: com termo
  // pendente o redirect acontece mesmo que outra leitura falhe (as demais são descartadas).
  // Gate do Termo de Uso: bloqueia o sistema até o aceite da versão vigente. requireUser já tratou
  // a troca de senha pendente. A tela /termo vive no grupo (auth), fora deste layout — sem loop.
  const termoPendente = precisaAceitarTermo(user);
  const leituras = Promise.all([
    mapaIconesDisciplina(),
    getPreferencias(user.id),
    // "Atualize seus dados": um findFirst indexado por navegação; a situação só é calculada
    // quando há pedido aberto. Cliente nunca recebe pedido.
    user.tipo === "externo" ? Promise.resolve(null) : faixaDoUsuario(user.id),
    // Assinatura do holerite NÃO trava o sistema: vira uma tarja na barra superior que leva à tela
    // /assinar-holerite (grupo (auth), fora deste layout). Quando o RH reabre e fecha a folha, o
    // funcionário vê o aviso, não um bloqueio a cada navegação.
    pendenciaDeAssinaturaHolerite(user),
    // Contexto do menu, calculado UMA vez por request e descido como prop: `nav-config` é
    // importado por componentes client, então o filtro precisa ser puro — e checar item a item
    // seriam 41 consultas por render (Onda D, §15.16). Os eixos vêm da sessão, que já os leu de
    // `User` neste request (`getSession`) — uma segunda leitura da mesma linha era só custo.
    permissoesEfetivas({
      id: user.id,
      ativo: user.ativo,
      superUsuario: user.superUsuario,
      perfilId: user.perfilId,
      tipo: user.tipo,
    }),
  ]);
  // Se o termo redirecionar, `leituras` nunca é esperada: sem este `catch` uma falha nela viraria
  // rejeição não tratada. Quando ela é esperada abaixo, o erro continua subindo normalmente.
  leituras.catch(() => {});
  if (await termoPendente) redirect("/termo");
  const [iconesDisciplina, prefs, faixaDados, pendenciaHolerite, permitidas] = await leituras;

  // Chaves `tour_visto:*` já concluídas — evita reabrir guias que o usuário já viu.
  const toursVistos = Object.entries(prefs)
    .filter(([k, v]) => k.startsWith("tour_visto:") && v === true)
    .map(([k]) => k);

  const nav: ContextoNav = {
    permitidas,
    // Mesmo campo de `requireInterno()`, de propósito: menu e gate divergirem produz "vê o link
    // e toma 404".
    tipo: user.tipo,
    setor: user.setor,
    fixados: Array.isArray(prefs.menu_fixados)
      ? prefs.menu_fixados.filter((h): h is string => typeof h === "string")
      : [],
    secoesAbertas: Array.isArray(prefs.menu_secoes_abertas)
      ? prefs.menu_secoes_abertas.filter((h): h is string => typeof h === "string")
      : [],
  };

  // Bolinha numerada de Certidões. Derivada de `nav.permitidas` (já pago acima) e não de um
  // `can()`, pelo mesmo motivo do `participaDoChat` abaixo: este layout embrulha toda rota do
  // dashboard, e uma consulta a mais por navegação para quem nem vê o item é desperdício.
  // São dois `count` sobre o índice de `validade` — ver `contarCertidoesAtencao`.
  // Bolinha de "Pedidos do cliente": pedidos de revisão aguardando nos projetos que a pessoa enxerga. Mesma economia
  // das certidões: só quem vê o item paga o `count`. As duas contagens saem juntas, não uma depois da outra.
  const [certidoesAtencao, pedidosAguardando] = await Promise.all([
    nav.permitidas.includes("certidoes:ver") ? contarCertidoesAtencao() : null,
    nav.tipo === "interno" && nav.permitidas.includes("arquivos:alterar_status") ? contarPedidosAguardando(user) : 0,
  ]);
  if (certidoesAtencao) {
    const { vencidas, venceEmBreve } = certidoesAtencao;
    const total = vencidas + venceEmBreve;
    if (total > 0) {
      nav.alertas = {
        "/certidoes": {
          total,
          // Vermelho só para o que JÁ venceu; "vence em breve" sozinho é âmbar.
          critico: vencidas > 0,
          descricao: [
            vencidas > 0 ? `${vencidas} vencida${vencidas > 1 ? "s" : ""}` : null,
            venceEmBreve > 0 ? `${venceEmBreve} vence${venceEmBreve > 1 ? "m" : ""} em breve` : null,
          ]
            .filter(Boolean)
            .join(" · "),
        },
      };
    }
  }

  if (pedidosAguardando > 0) {
    nav.alertas = {
      ...nav.alertas,
      "/arquivos/pedidos-cliente": {
        total: pedidosAguardando,
        critico: false,
        descricao: `${pedidosAguardando} pedido${pedidosAguardando > 1 ? "s" : ""} aguardando`,
      },
    };
  }

  // Mesmo eixo do gate de `/chat` e das rotas de API — ver o comentário em `chat/page.tsx`.
  // Derivado de `nav.permitidas` e NÃO de um `can()` próprio: este layout embrulha toda rota do
  // dashboard, e `can()` faz uma consulta não-cacheada por chamada (override não é cacheado, de
  // propósito). `permissoesEfetivas` já pagou essa leitura uma vez acima — um `can()` aqui seria
  // um round-trip extra em CADA navegação, para responder o que já está na mão.
  const participaDoChat = nav.permitidas.includes("chat:usar");

  const conteudo = (
    <ConfirmProvider>
     <OnboardingProvider vistosIniciais={toursVistos}>
     <DisciplinasIconeProvider mapa={iconesDisciplina}>
      <Shell
        nav={nav}
        user={user}
        faixa={faixaDados ? <FaixaPedidoDados {...faixaDados} /> : undefined}
        pendenciaHolerite={pendenciaHolerite}
      >
        <PushManager />
        <AvisoProvider />
        <AcessoTracker />
        {children}
        {/* Chat flutuante: dados carregados sob demanda (ao abrir) — não pesa a navegação. */}
        {participaDoChat && <FloatingChat />}
      </Shell>
     </DisciplinasIconeProvider>
     </OnboardingProvider>
    </ConfirmProvider>
  );

  // Provider global do chat (socket único + badge de não lidas) só para perfis de chat.
  return participaDoChat ? <ChatPresenceProvider>{conteudo}</ChatPresenceProvider> : conteudo;
}
