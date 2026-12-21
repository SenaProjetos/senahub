"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Camera, Sun, Moon, Monitor } from "lucide-react";
import { salvarPreferencia, atualizarMeuPerfil } from "@/modules/usuarios/preferencias/actions";
import { PushDispositivoCard } from "@/components/notificacoes/push-ativar";
import { AvatarCropper } from "@/components/configuracoes/avatar-cropper";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { InputFormatado } from "@/components/ui/input-formatado";
import { useFieldErrors } from "@/lib/use-field-errors";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Perfil = {
  name: string;
  email: string;
  image: string | null;
  telefone: string;
  cargo: string | null;
  departamento: string | null;
  dataAdmissao: string | null;
  papel: string;
};

type PontoEmailModo = "todos" | "resumo_diario" | "nenhum";

export function PreferenciasView({
  perfil,
  somChat: somChatInicial,
  mostrarRecibos: recibosInicial,
  notifPrazoDisciplina: notifPrazoDisciplinaInicial,
  notifInadimplencia: notifInadimplenciaInicial,
  notifCertidao: notifCertidaoInicial,
  notifLicitacao: notifLicitacaoInicial,
  notifDigestSemanal: notifDigestSemanalInicial,
  notifRiscoProjeto: notifRiscoProjetoInicial,
  notifLembretePonto: notifLembretePontoInicial,
  notifCoordenacao: notifCoordenacaoInicial,
  notifApontamento: notifApontamentoInicial,
  notifAprovacaoArquivo: notifAprovacaoArquivoInicial,
  notifAprovacaoDisciplina: notifAprovacaoDisciplinaInicial,
  notifInputCliente: notifInputClienteInicial,
  notifComercial: notifComercialInicial,
  notifProposta: notifPropostaInicial,
  notifPagamento: notifPagamentoInicial,
  notifDespesa: notifDespesaInicial,
  notifContaAPagar: notifContaAPagarInicial,
  notifAjustePonto: notifAjustePontoInicial,
  notifCustos: notifCustosInicial,
  notifFaturamento: notifFaturamentoInicial,
  notifAcessos: notifAcessosInicial,
  notifImpactoAusencia: notifImpactoAusenciaInicial,
  notifLifecycleRh: notifLifecycleRhInicial,
  notifDesenvolvimento: notifDesenvolvimentoInicial,
  notifDocumentoValidade: notifDocumentoValidadeInicial,
  notifCicloDocumental: notifCicloDocumentalInicial,
  notifEtapaProxima: notifEtapaProximaInicial,
  notifAtividadeConcluida: notifAtividadeConcluidaInicial,
  notifConflitoRecurso: notifConflitoRecursoInicial,
  notifAlteracaoCronograma: notifAlteracaoCronogramaInicial,
  notifDicionarioTarefa: notifDicionarioTarefaInicial,
  notifPedidoRevisaoCliente: notifPedidoRevisaoClienteInicial,
  notifMensagemCliente: notifMensagemClienteInicial,
  notifAprovacaoEntrega: notifAprovacaoEntregaInicial,
  notifAtaReuniao: notifAtaReuniaoInicial,
  pontoEmailModo: pontoEmailModoInicial,
  mostrarAlertasPonto,
}: {
  perfil: Perfil;
  somChat: boolean;
  mostrarRecibos: boolean;
  notifPrazoDisciplina: boolean;
  notifInadimplencia: boolean;
  notifCertidao: boolean;
  notifLicitacao: boolean;
  notifDigestSemanal: boolean;
  notifRiscoProjeto: boolean;
  notifLembretePonto: boolean;
  notifCoordenacao: boolean;
  notifApontamento: boolean;
  notifAprovacaoArquivo: boolean;
  notifAprovacaoDisciplina: boolean;
  notifInputCliente: boolean;
  notifComercial: boolean;
  notifProposta: boolean;
  notifPagamento: boolean;
  notifDespesa: boolean;
  notifContaAPagar: boolean;
  notifAjustePonto: boolean;
  notifCustos: boolean;
  notifFaturamento: boolean;
  notifAcessos: boolean;
  notifImpactoAusencia: boolean;
  notifLifecycleRh: boolean;
  notifDesenvolvimento: boolean;
  notifDocumentoValidade: boolean;
  notifCicloDocumental: boolean;
  notifEtapaProxima: boolean;
  notifAtividadeConcluida: boolean;
  notifConflitoRecurso: boolean;
  notifAlteracaoCronograma: boolean;
  notifDicionarioTarefa: boolean;
  notifPedidoRevisaoCliente: boolean;
  notifMensagemCliente: boolean;
  notifAprovacaoEntrega: boolean;
  notifAtaReuniao: boolean;
  pontoEmailModo: PontoEmailModo;
  /** Alertas de jornada por horário são só p/ CLT/estagiário — controla a seção de e-mail. */
  mostrarAlertasPonto: boolean;
}) {
  const [aba, setAba] = useState<"perfil" | "avisos">("perfil");
  const [somChat, setSomChat] = useState(somChatInicial);
  const [mostrarRecibos, setMostrarRecibos] = useState(recibosInicial);
  const [notifPrazoDisciplina, setNotifPrazoDisciplina] = useState(notifPrazoDisciplinaInicial);
  const [notifInadimplencia, setNotifInadimplencia] = useState(notifInadimplenciaInicial);
  const [notifCertidao, setNotifCertidao] = useState(notifCertidaoInicial);
  const [notifLicitacao, setNotifLicitacao] = useState(notifLicitacaoInicial);
  const [notifDigestSemanal, setNotifDigestSemanal] = useState(notifDigestSemanalInicial);
  const [notifRiscoProjeto, setNotifRiscoProjeto] = useState(notifRiscoProjetoInicial);
  const [notifLembretePonto, setNotifLembretePonto] = useState(notifLembretePontoInicial);
  const [notifCoordenacao, setNotifCoordenacao] = useState(notifCoordenacaoInicial);
  const [notifApontamento, setNotifApontamento] = useState(notifApontamentoInicial);
  const [notifAprovacaoArquivo, setNotifAprovacaoArquivo] = useState(notifAprovacaoArquivoInicial);
  const [notifAprovacaoDisciplina, setNotifAprovacaoDisciplina] = useState(notifAprovacaoDisciplinaInicial);
  const [notifInputCliente, setNotifInputCliente] = useState(notifInputClienteInicial);
  const [notifComercial, setNotifComercial] = useState(notifComercialInicial);
  const [notifProposta, setNotifProposta] = useState(notifPropostaInicial);
  const [notifPagamento, setNotifPagamento] = useState(notifPagamentoInicial);
  const [notifDespesa, setNotifDespesa] = useState(notifDespesaInicial);
  const [notifContaAPagar, setNotifContaAPagar] = useState(notifContaAPagarInicial);
  const [notifAjustePonto, setNotifAjustePonto] = useState(notifAjustePontoInicial);
  const [notifCustos, setNotifCustos] = useState(notifCustosInicial);
  const [notifFaturamento, setNotifFaturamento] = useState(notifFaturamentoInicial);
  const [notifAcessos, setNotifAcessos] = useState(notifAcessosInicial);
  const [notifImpactoAusencia, setNotifImpactoAusencia] = useState(notifImpactoAusenciaInicial);
  const [notifLifecycleRh, setNotifLifecycleRh] = useState(notifLifecycleRhInicial);
  const [notifDesenvolvimento, setNotifDesenvolvimento] = useState(notifDesenvolvimentoInicial);
  const [notifDocumentoValidade, setNotifDocumentoValidade] = useState(notifDocumentoValidadeInicial);
  const [notifCicloDocumental, setNotifCicloDocumental] = useState(notifCicloDocumentalInicial);
  const [notifEtapaProxima, setNotifEtapaProxima] = useState(notifEtapaProximaInicial);
  const [notifAtividadeConcluida, setNotifAtividadeConcluida] = useState(notifAtividadeConcluidaInicial);
  const [notifConflitoRecurso, setNotifConflitoRecurso] = useState(notifConflitoRecursoInicial);
  const [notifAlteracaoCronograma, setNotifAlteracaoCronograma] = useState(notifAlteracaoCronogramaInicial);
  const [notifDicionarioTarefa, setNotifDicionarioTarefa] = useState(notifDicionarioTarefaInicial);
  const [notifPedidoRevisaoCliente, setNotifPedidoRevisaoCliente] = useState(notifPedidoRevisaoClienteInicial);
  const [notifMensagemCliente, setNotifMensagemCliente] = useState(notifMensagemClienteInicial);
  const [notifAprovacaoEntrega, setNotifAprovacaoEntrega] = useState(notifAprovacaoEntregaInicial);
  const [notifAtaReuniao, setNotifAtaReuniao] = useState(notifAtaReuniaoInicial);
  const [pontoEmailModo, setPontoEmailModo] = useState<PontoEmailModo>(pontoEmailModoInicial);
  const [, start] = useTransition();

  function salvar(chave: string, valor: boolean | string) {
    start(async () => {
      const r = await salvarPreferencia({ chave, valor });
      if (r.ok) toast.success("Preferência salva.");
      else toast.error(r.error);
    });
  }

  const opcoesChatItems = [
    {
      chave: "somChat",
      titulo: "Som de notificação do chat",
      descricao: "Tocar um som ao receber novas mensagens.",
      valor: somChat,
      set: setSomChat,
    },
    {
      chave: "mostrarRecibos",
      titulo: "Mostrar recibos de leitura",
      descricao: "Exibir ✓✓ quando suas mensagens forem lidas.",
      valor: mostrarRecibos,
      set: setMostrarRecibos,
    },
  ];

  const opcoesNotifItems = [
    {
      chave: "notif_prazo_disciplina",
      titulo: "Prazos de disciplina",
      descricao: "Alertas D-7/D-3/D-1 para entregas de disciplinas.",
      valor: notifPrazoDisciplina,
      set: setNotifPrazoDisciplina,
    },
    {
      chave: "notif_inadimplencia",
      titulo: "Inadimplência",
      descricao: "Recebíveis vencidos no dia seguinte.",
      valor: notifInadimplencia,
      set: setNotifInadimplencia,
    },
    {
      chave: "notif_certidao",
      titulo: "Certidões vencendo",
      descricao: "Alertas 30/15/7 dias antes do vencimento.",
      valor: notifCertidao,
      set: setNotifCertidao,
    },
    {
      chave: "notif_licitacao",
      titulo: "Prazos de licitação",
      descricao: "Alertas de prazo de proposta 15/7/1 dias.",
      valor: notifLicitacao,
      set: setNotifLicitacao,
    },
    {
      chave: "notif_digest_semanal",
      titulo: "Resumo semanal",
      descricao: "Notificação e e-mail toda segunda com entregas (a receber e a pagar só para quem acessa o financeiro).",
      valor: notifDigestSemanal,
      set: setNotifDigestSemanal,
    },
    {
      chave: "notif_risco_projeto",
      titulo: "Projetos em atraso",
      descricao: "Alertas semanais sobre projetos com prazo vencido.",
      valor: notifRiscoProjeto,
      set: setNotifRiscoProjeto,
    },
    {
      chave: "notif_lembrete_ponto",
      titulo: "Lembrete de ponto não batido",
      descricao: "Aviso às 09:15 (dias úteis) se você ainda não iniciou a jornada.",
      valor: notifLembretePonto,
      set: setNotifLembretePonto,
    },
    {
      chave: "notif_ajuste_ponto",
      titulo: "Ajustes de ponto a validar",
      descricao: "Aviso diário dos ajustes de ponto aguardando validação do RH e a resposta ao seu pedido de ajuste.",
      valor: notifAjustePonto,
      set: setNotifAjustePonto,
    },
    {
      chave: "notif_coordenacao",
      titulo: "Coordenação BIM",
      descricao: "Conversão de modelos IFC e apontamentos de compatibilização.",
      valor: notifCoordenacao,
      set: setNotifCoordenacao,
    },
    {
      chave: "notif_apontamento",
      titulo: "Apontamentos em pranchas",
      descricao: "Quando alguém responde num apontamento seu, ou menciona você (@) em um.",
      valor: notifApontamento,
      set: setNotifApontamento,
    },
    {
      chave: "notif_aprovacao_arquivo",
      titulo: "Arquivos para validação",
      descricao: "Aviso quando um novo entregável é enviado e aguarda sua aprovação.",
      valor: notifAprovacaoArquivo,
      set: setNotifAprovacaoArquivo,
    },
    {
      chave: "notif_aprovacao_disciplina",
      titulo: "Aprovação de disciplina (projetos aprovação/laudo)",
      descricao: "Solicitação de aprovação de disciplina, e confirmação/recusa por um superior.",
      valor: notifAprovacaoDisciplina,
      set: setNotifAprovacaoDisciplina,
    },
    {
      chave: "notif_input_cliente",
      titulo: "Formulário preenchido pelo cliente",
      descricao: "Quando o cliente responde o briefing ou as perguntas do link público do projeto.",
      valor: notifInputCliente,
      set: setNotifInputCliente,
    },
    {
      chave: "notif_comercial",
      titulo: "Automações comerciais",
      descricao: "Lembretes de follow-up, propostas, negociações e clientes que precisam de atenção.",
      valor: notifComercial,
      set: setNotifComercial,
    },
    {
      chave: "notif_proposta",
      titulo: "Propostas aceitas",
      descricao: "Quando uma proposta é aceita e vira projeto (para a equipe comercial/gestão).",
      valor: notifProposta,
      set: setNotifProposta,
    },
    {
      chave: "notif_pagamento",
      titulo: "Pagamentos e entregas validadas",
      descricao: "Quando sua entrega é validada e quando um pagamento a você é liberado ou efetivado.",
      valor: notifPagamento,
      set: setNotifPagamento,
    },
    {
      chave: "notif_despesa",
      titulo: "Aprovação de despesas",
      descricao: "Quando uma despesa que você lançou é aprovada ou rejeitada.",
      valor: notifDespesa,
      set: setNotifDespesa,
    },
    {
      chave: "notif_conta_a_pagar",
      titulo: "Contas a pagar vencendo",
      descricao: "Aviso 3 dias e 1 dia antes do vencimento das contas que você lançou (uma notificação por dia).",
      valor: notifContaAPagar,
      set: setNotifContaAPagar,
    },
    {
      chave: "notif_custos",
      titulo: "Cotações (suprimentos)",
      descricao: "Prazo de resposta de RFQ perto do fim, ou fornecedor convidado sem retorno.",
      valor: notifCustos,
      set: setNotifCustos,
    },
    {
      chave: "notif_faturamento",
      titulo: "Parcelas a faturar",
      descricao: "Quando um marco do cronograma é concluído e libera parcela de contrato cobrado por entrega.",
      valor: notifFaturamento,
      set: setNotifFaturamento,
    },
    {
      chave: "notif_acessos",
      titulo: "Acessos e credenciais",
      descricao: "Licença perto do vencimento ou credencial sem revisão há muito tempo.",
      valor: notifAcessos,
      set: setNotifAcessos,
    },
    {
      chave: "notif_impacto_ausencia",
      titulo: "Ausência que afeta alocação",
      descricao: "Férias ou ausência aprovada num período em que a pessoa está alocada em projeto.",
      valor: notifImpactoAusencia,
      set: setNotifImpactoAusencia,
    },
    {
      chave: "notif_lifecycle_rh",
      titulo: "Entrada e saída de pessoas",
      descricao: "Itens atrasados das listas de admissão e desligamento que são seus.",
      valor: notifLifecycleRh,
      set: setNotifLifecycleRh,
    },
    {
      chave: "notif_desenvolvimento",
      titulo: "1:1 atrasado",
      descricao: "Para quem lidera: o encontro 1:1 com alguém da equipe passou do prazo.",
      valor: notifDesenvolvimento,
      set: setNotifDesenvolvimento,
    },
    {
      chave: "notif_documento_validade",
      titulo: "Documento vencendo",
      descricao: "ASO, CREA/CAU, NR-10, NR-35 e certificações: 60, 30 e 7 dias antes e no vencimento.",
      valor: notifDocumentoValidade,
      set: setNotifDocumentoValidade,
    },
    {
      chave: "notif_ciclo_documental",
      titulo: "Ciclo dos documentos",
      descricao: "Revisão enviada para análise, devolvida, publicada, liberada para obra ou com a liberação revogada.",
      valor: notifCicloDocumental,
      set: setNotifCicloDocumental,
    },
    {
      chave: "notif_etapa_proxima",
      titulo: "Próxima etapa do cronograma",
      descricao: "Uma etapa em que você tem atividade (ou que você coordena) começa em até 2 dias úteis.",
      valor: notifEtapaProxima,
      set: setNotifEtapaProxima,
    },
    {
      chave: "notif_atividade_concluida",
      titulo: "Atividade concluída",
      descricao: "Para quem valida o cronograma: um responsável marcou uma atividade da EAP como concluída e falta você validar o percentual.",
      valor: notifAtividadeConcluida,
      set: setNotifAtividadeConcluida,
    },
    {
      chave: "notif_conflito_recurso",
      titulo: "Conflito de recurso no cronograma",
      descricao: "Para a coordenação: uma data real ou a Data de Status de outro projeto pôs alguém do seu cronograma aprovado acima da jornada.",
      valor: notifConflitoRecurso,
      set: setNotifConflitoRecurso,
    },
    {
      chave: "notif_alteracao_cronograma",
      titulo: "Mudança no cronograma por outra pessoa",
      descricao: "Para a coordenação: alguém que não coordena o projeto mudou o início de uma tarefa ou trocou a pessoa na tela por pessoa de Recursos.",
      valor: notifAlteracaoCronograma,
      set: setNotifAlteracaoCronograma,
    },
    {
      chave: "notif_dicionario_tarefa",
      titulo: "Dicionário de tarefas",
      descricao: "Pedidos de tarefa nova no dicionário (para as contas principais) e a resposta ao seu pedido.",
      valor: notifDicionarioTarefa,
      set: setNotifDicionarioTarefa,
    },
    {
      chave: "notif_pedido_revisao_cliente",
      titulo: "Pedidos de revisão do cliente",
      descricao: "Um cliente pediu, pelo portal, revisão de uma prancha de projeto que você coordena.",
      valor: notifPedidoRevisaoCliente,
      set: setNotifPedidoRevisaoCliente,
    },
    {
      chave: "notif_mensagem_cliente",
      titulo: "Mensagens de clientes no portal",
      descricao: "Um cliente escreveu para a coordenação, pelo portal, num projeto cuja conversa você acompanha (sino e e-mail).",
      valor: notifMensagemCliente,
      set: setNotifMensagemCliente,
    },
    {
      chave: "notif_aprovacao_entrega",
      titulo: "Aprovações de entrega do cliente",
      descricao: "O cliente respondeu a um pedido de aprovação de entrega de um projeto que você coordena, ou um aceite ligado a parcela de contrato foi registrado ou anulado.",
      valor: notifAprovacaoEntrega,
      set: setNotifAprovacaoEntrega,
    },
    {
      chave: "notif_ata_reuniao",
      titulo: "Atas de reunião do cliente",
      descricao: "O cliente respondeu a uma ata de reunião ou marcou como feita uma pendência de um projeto que você coordena.",
      valor: notifAtaReuniao,
      set: setNotifAtaReuniao,
    },
  ];

  function renderOpcoes(opcoes: typeof opcoesChatItems) {
    return opcoes.map((o) => (
      <div key={o.chave} className="flex items-center justify-between gap-4 py-3">
        <div className="min-w-0">
          <Label htmlFor={`pref-${o.chave}`} className="text-sm font-medium">
            {o.titulo}
          </Label>
          <p id={`pref-${o.chave}-dica`} className="text-xs text-muted-foreground">
            {o.descricao}
          </p>
        </div>
        <Switch
          id={`pref-${o.chave}`}
          aria-describedby={`pref-${o.chave}-dica`}
          checked={o.valor}
          onCheckedChange={(v: boolean) => {
            o.set(v);
            salvar(o.chave, v);
          }}
        />
      </div>
    ));
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">Preferências</h2>
        <p className="text-sm text-muted-foreground">Ajustes pessoais — salvos na sua conta.</p>
      </div>

      {/* Celular: duas abas em vez de uma pilha de cartões. No computador tudo continua junto — os
          passos do tour de boas-vindas apontam para cartões das duas metades. */}
      <Tabs value={aba} onValueChange={(v) => setAba(v as "perfil" | "avisos")} className="md:hidden">
        <TabsList variant="line" className="w-full">
          <TabsTrigger value="perfil">Perfil e aparência</TabsTrigger>
          <TabsTrigger value="avisos">Notificações</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className={cn("space-y-5", aba !== "perfil" && "hidden md:block")}>
        <MeuPerfilCard perfil={perfil} />
        <AparenciaCard />
      </div>

      <div className={cn("space-y-5", aba !== "avisos" && "hidden md:block")}>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Chat</CardTitle>
          <CardDescription>Notificações e recibos de leitura.</CardDescription>
        </CardHeader>
        <CardContent className="divide-y">{renderOpcoes(opcoesChatItems)}</CardContent>
      </Card>

      <Card data-tour="notificacoes-pref">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Notificações automáticas</CardTitle>
          <CardDescription>
            Controle quais alertas do sistema você quer receber. Desativar remove do sino e do
            Push — não afeta outros usuários.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y">{renderOpcoes(opcoesNotifItems)}</CardContent>
      </Card>

      <PushDispositivoCard />

      {mostrarAlertasPonto && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Lembretes de ponto</CardTitle>
            <CardDescription>
              Avisos de entrada, descanso, saída e jornada cumprida aparecem sempre no sino e no
              Push. Escolha só o que recebe também por e-mail.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4 py-1">
              <div className="min-w-0">
                <Label className="text-sm font-medium">E-mail dos alertas de jornada</Label>
                <p className="text-xs text-muted-foreground">
                  Sino e Push continuam ativos independente desta escolha. &quot;Horário passou&quot;
                  manda um e-mail na hora só quando você atrasa (não nos avisos de &quot;está
                  chegando a hora&quot; nem na jornada cumprida).
                </p>
              </div>
              <Select
                value={pontoEmailModo}
                onValueChange={(v) => {
                  if (!v) return;
                  const modo = v as PontoEmailModo;
                  setPontoEmailModo(modo);
                  salvar("ponto_email_modo", modo);
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="resumo_diario">Resumo diário</SelectItem>
                  <SelectItem value="todos">Horário passou (tempo real)</SelectItem>
                  <SelectItem value="nenhum">Nenhum e-mail</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}
      </div>
    </div>
  );
}

function iniciais(nome: string): string {
  return nome.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

/** Meu Perfil (porte da versão antiga): foto + nome/telefone editáveis, e-mail bloqueado, ficha RH read-only. */
function MeuPerfilCard({ perfil }: { perfil: Perfil }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [nome, setNome] = useState(perfil.name);
  const [telefone, setTelefone] = useState(perfil.telefone);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  // Arquivo escolhido aguardando ajuste no cropper (null = cropper fechado).
  const [fotoParaAjustar, setFotoParaAjustar] = useState<File | null>(null);
  const [pending, start] = useTransition();
  const fe = useFieldErrors({ telefone: "perfil-tel" });
  const sujo = nome.trim() !== perfil.name || (telefone ?? "") !== (perfil.telefone ?? "");

  // Só abre o cropper; o upload acontece após o ajuste (onConfirmar).
  function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.error("Envie uma imagem.");
    setFotoParaAjustar(f);
  }

  async function enviarFoto(recortada: File) {
    setFotoParaAjustar(null);
    setEnviandoFoto(true);
    try {
      const fd = new FormData();
      fd.append("file", recortada);
      const res = await fetch("/api/avatar", { method: "POST", body: fd });
      const j = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success("Foto atualizada.");
        router.refresh();
      } else toast.error(j.error ?? "Falha ao enviar a foto.");
    } finally {
      setEnviandoFoto(false);
    }
  }

  function salvar() {
    start(async () => {
      const r = await atualizarMeuPerfil({ name: nome.trim(), telefone });
      if (r.ok) {
        toast.success("Perfil atualizado.");
        router.refresh();
      } else if (!fe.registrar(r)) toast.error(r.error);
    });
  }

  const fichaRh: { label: string; valor: string | null }[] = [
    { label: "Contratação", valor: perfil.papel },
    { label: "Cargo", valor: perfil.cargo },
    { label: "Departamento", valor: perfil.departamento },
    { label: "Admissão", valor: perfil.dataAdmissao },
  ];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Meu perfil</CardTitle>
        <CardDescription>Foto, nome e contato. E-mail e dados de RH são geridos pela administração.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div data-tour="perfil-foto" className="flex items-center gap-4">
          <Avatar className="size-16">
            {perfil.image && <AvatarImage src={perfil.image} alt={perfil.name} />}
            <AvatarFallback>{iniciais(perfil.name)}</AvatarFallback>
          </Avatar>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={escolherFoto} />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={enviandoFoto}>
            <Camera className="size-4" /> {enviandoFoto ? "Enviando…" : "Alterar foto"}
          </Button>
          {fotoParaAjustar && (
            <AvatarCropper
              file={fotoParaAjustar}
              onConfirmar={(recortada) => void enviarFoto(recortada)}
              onFechar={() => setFotoParaAjustar(null)}
            />
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="perfil-nome">Nome</Label>
            <Input id="perfil-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="perfil-tel">Telefone</Label>
            <InputFormatado
              id="perfil-tel"
              tipo="telefone"
              value={telefone}
              erro={fe.erros.telefone}
              onChange={(v) => {
                fe.limpar("telefone");
                setTelefone(v);
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="perfil-email">E-mail</Label>
            {/* campo-ok: e-mail de login (better-auth) */}
            <Input id="perfil-email" value={perfil.email} disabled readOnly />
          </div>
        </div>

        <div className="rounded-sm border bg-muted/30 p-3">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Ficha RH (somente leitura)</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-4">
            {fichaRh.map((f) => (
              <div key={f.label}>
                <dt className="text-xs text-muted-foreground">{f.label}</dt>
                <dd className="font-medium">{f.valor ?? "—"}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex justify-end">
          <Button onClick={salvar} disabled={pending || !sujo || !nome.trim()}>
            {pending ? "Salvando…" : "Salvar perfil"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** Aparência: tema claro/escuro/sistema (porte da versão antiga). */
function AparenciaCard() {
  const { theme, setTheme } = useTheme();
  const opcoes = [
    { v: "light", label: "Claro", icon: Sun },
    { v: "dark", label: "Escuro", icon: Moon },
    { v: "system", label: "Sistema", icon: Monitor },
  ];
  return (
    <Card data-tour="aparencia">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Aparência</CardTitle>
        <CardDescription>Tema da interface — salvo neste dispositivo.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {opcoes.map((o) => {
            const ativo = (theme ?? "system") === o.v;
            return (
              <Button
                key={o.v}
                type="button"
                variant={ativo ? "secondary" : "outline"}
                size="sm"
                aria-pressed={ativo}
                onClick={() => setTheme(o.v)}
              >
                <o.icon className="size-4" /> {o.label}
              </Button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
