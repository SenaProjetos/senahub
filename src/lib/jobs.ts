import { PgBoss } from "pg-boss";
import { tentarDeNovo } from "@/lib/tentar-de-novo";
import { executarBackup } from "@/lib/backup";
import { executarBackupStorage } from "@/lib/backup-storage";
import { notificarAdmins } from "@/lib/notifications";
import { limparChunksOrfaos } from "@/lib/upload-chunks";
import { FILA_CONVERTER_IFC } from "@/modules/coordenacao/conversao-estado";
import { FILA_FEDERAR_IFC } from "@/modules/coordenacao/federado/regras";
import { FILA_CONVERTER_DWG } from "@/modules/dwg/conversao-estado";
import { FILA_TAMANHO_PAPEL_PDF, processarLeituraTamanhoPapel } from "@/modules/uploads/tamanho-papel-pdf";
import { FILA_MENSAGEM_AGENDADA } from "@/modules/chat/agendamento";
import { FILA_IMPORTAR_CUSTOS } from "@/modules/custos/composicoes/service";
import { FILA_BAIXAR_FOLHA_TERRENO } from "@/modules/estudos/vento/terreno/folhas";
import { verificarIntegridadeCiclo } from "@/modules/uploads/ciclo/integridade-service";
import { avisarEtapasProximas } from "@/modules/planejamento/etapa-proxima-service";
import { limparComprovantesNaoUsados } from "@/modules/portal/aprovacao-entrega/service";
import { limparAnexosOrfaos } from "@/modules/financeiro/lancamentos/anexo-orfaos";
import {
  processarConversaoIfc,
  processarGeracaoFederado,
  processarConversaoDwg,
  limparFragsOrfaos,
  limparDxfOrfaos,
  purgarLixeiraArquivos,
  purgarLixeiraAnotacoes,
  fotoSemanalSaudeCronograma,
  lembreteDataStatus,
  processarMensagemAgendada,
  processarImportacaoCusto,
  processarBaixaFolhaTerreno,
  alertasPrazoApontamento,
  dispararAvisosAgendados,
  resumoDiarioPortal,
} from "@/lib/jobs-handlers";
import {
  alertasPrazoDisciplina,
  alertaInadimplencia,
  alertaCobrancaCliente,
  alertaContasAPagar,
  alertaCertidoes,
  alertaLicitacoes,
  alertaEventosLicitacao,
  alertaCertidoesAntesDaSessao,
  alertaVencimentosContrato,
  alertaLimiteAditivo,
  alertaReajusteContrato,
  alertaPncpNaoPublicado,
  alertaRateioAberto,
  alertaCotacoesCusto,
  alertaPropostasExpiradas,
  snapshotQualidadeMensal,
  snapshotLicitacaoMensal,
  gerarRecorrentesDiario,
  snapshotDashboardDiario,
  lembretePontoNaoBatido,
  resumoSemanal,
  rotinasRhDiarias,
  importarPncpDiario,
  lembreteInputsCliente,
  alertaRiscoProjeto,
  statusReportSemanal,
  fecharBancoHorasMesAnterior,
  alertasPontoTick,
  resumoPontoEmailDiario,
  encerrarJornadasEsquecidas,
  aprovarAjustesPontoVencidos,
  avisoAjustesPontoAguardando,
  automacoesComerciais,
  limpezaPdfsExternos,
  alertaAcessos,
  alertaPendenteParado,
} from "@/lib/jobs-handlers";

/**
 * IMPORTANTE: `server.ts` (tsx) e o código Next-bundled (Server Actions, rotas —
 * webpack) carregam ESTE módulo em instâncias SEPARADAS. Uma `let boss` de módulo
 * seria populada só no contexto tsx (onde `startJobs` roda) e ficaria SEMPRE null
 * ao chamar `getBoss()` de uma Server Action/rota → `enfileirarConversao` viraria
 * no-op silencioso. A ponte entre os dois contextos é o `globalThis` (mesmo
 * processo Node) — mesmo motivo do `io`/presença em lib/socket.ts.
 */
const estadoGlobal = globalThis as unknown as { __senahubBoss?: PgBoss | null };

const FILA_BACKUP = "backup-diario";
const FILA_BACKUP_STORAGE = "backup-storage-diario";

/**
 * Inicia o pg-boss (fila + agendamento sobre o próprio PostgreSQL).
 * Substitui Redis-filas, Windows Task Scheduler e as rotas cron/* com CRON_SECRET.
 */
export async function startJobs(): Promise<PgBoss> {
  if (estadoGlobal.__senahubBoss) return estadoGlobal.__senahubBoss;

  // Logo depois do boot do Windows ou de um deploy o PostgreSQL às vezes demora para aceitar
  // conexões (em 22/12/2026 duas partidas caíram por "Connection terminated due to connection
  // timeout" e a porta 3000 ficou fora até o NSSM reiniciar o processo inteiro). Tenta de novo
  // aqui dentro, com uma instância nova a cada vez, antes de desistir.
  const boss = await tentarDeNovo(
    async () => {
      const b = new PgBoss({
        connectionString: process.env.DATABASE_URL,
        schema: "pgboss",
        connectionTimeoutMillis: 30000,
      });
      b.on("error", (err) => console.error("[pg-boss]", err));
      try {
        await b.start();
        return b;
      } catch (err) {
        // Fecha o pool da tentativa que falhou, senão as conexões dela ficam abertas no banco.
        await b.stop({ graceful: false, close: true }).catch(() => {});
        throw err;
      }
    },
    {
      tentativas: 5,
      esperaMs: 10_000,
      aoFalhar: (err, tentativa) =>
        console.error(
          `[pg-boss] partida falhou (tentativa ${tentativa} de 5), tentando de novo em 10 s:`,
          err instanceof Error ? err.message : err,
        ),
    },
  );
  estadoGlobal.__senahubBoss = boss;

  // Backup diário às 03:00 (horário do servidor). Habilite com ENABLE_BACKUP=1.
  await boss.createQueue(FILA_BACKUP);
  await boss.work(FILA_BACKUP, async () => {
    try {
      const { arquivo, bytes, sha256 } = await executarBackup();
      console.log(`[backup] ok: ${arquivo} (${(bytes / 1e6).toFixed(1)} MB, sha256 ${sha256})`);
    } catch (err) {
      console.error("[backup] falhou:", err);
      await notificarAdmins({
        titulo: "Falha no backup diário",
        corpo: err instanceof Error ? err.message : "Erro desconhecido no pg_dump.",
      });
      throw err;
    }
  });

  if (process.env.ENABLE_BACKUP === "1") {
    await boss.schedule(FILA_BACKUP, "0 3 * * *", {}, { tz: "America/Sao_Paulo" });
    console.log("[pg-boss] backup diário agendado (03:00).");
  }

  // Backup dos ARQUIVOS às 03:30 — depois do dump, porque o dump é o crítico e não
  // convém os dois disputarem disco. Espelho aditivo (robocopy), ver lib/backup-storage.ts.
  await boss.createQueue(FILA_BACKUP_STORAGE);
  await boss.work(FILA_BACKUP_STORAGE, async () => {
    try {
      const r = await executarBackupStorage();
      const n = r.resumo.arquivos;
      console.log(
        `[backup-storage] ok: ${r.destino}` +
          (n ? ` (${n.copiados} copiados de ${n.total}, ${n.falhas} falha(s))` : ""),
      );
      if (r.avisoMesmoVolume) {
        console.warn(`[backup-storage] ATENÇÃO: destino no mesmo volume da origem — não protege contra perda de disco.`);
      }
      if (n && n.falhas > 0) {
        await notificarAdmins({
          titulo: "Backup de arquivos com falhas",
          corpo: `${n.falhas} arquivo(s) não puderam ser copiados para ${r.destino}.`,
        });
      }
    } catch (err) {
      console.error("[backup-storage] falhou:", err);
      await notificarAdmins({
        titulo: "Falha no backup de arquivos",
        corpo: err instanceof Error ? err.message : "Erro desconhecido no robocopy.",
      });
      throw err;
    }
  });

  if (process.env.ENABLE_BACKUP === "1" && process.env.STORAGE_BASE_PATH) {
    await boss.schedule(FILA_BACKUP_STORAGE, "30 3 * * *", {}, { tz: "America/Sao_Paulo" });
    console.log("[pg-boss] backup de arquivos agendado (03:30).");
  }

  // ── Coordenação BIM: conversão IFC → Fragments (ON-DEMAND, não agendada) ──
  // Primeira fila enfileirada sob demanda (boss.send em enfileirarConversao).
  // Defaults do pg-boss (batchSize 1, localConcurrency 1) = uma conversão por vez —
  // a conversão é CPU/RAM-bound e roda em child process (não pode competir com o Next).
  await boss.createQueue(FILA_CONVERTER_IFC);
  await boss.work(FILA_CONVERTER_IFC, async ([job]) => {
    const { conversaoId } = job.data as { conversaoId: string };
    await processarConversaoIfc(conversaoId);
  });

  // ── Coordenação BIM: IFC federado (ON-DEMAND) ──
  // Concorrência-1 padrão do pg-boss: uma junção por vez (lê GBs de disco). É outra fila, então pode rodar ao
  // mesmo tempo que UMA conversão IFC — cada uma no seu child process.
  await boss.createQueue(FILA_FEDERAR_IFC);
  await boss.work(FILA_FEDERAR_IFC, async ([job]) => {
    const { geracaoId } = job.data as { geracaoId: string };
    await processarGeracaoFederado(geracaoId);
  });

  // ── Visualizador DWG: conversão DWG → DXF (ON-DEMAND, não agendada) ──────
  // Mesmo raciocínio do converter-ifc: subprocesso externo (ODA File Converter),
  // concorrência-1 padrão do pg-boss serializa as conversões.
  await boss.createQueue(FILA_CONVERTER_DWG);
  await boss.work(FILA_CONVERTER_DWG, async ([job]) => {
    const { conversaoId } = job.data as { conversaoId: string };
    await processarConversaoDwg(conversaoId);
  });

  // ── Motor de nomenclatura: tamanho do papel de PDF enviado (ON-DEMAND) ───
  // Sem side-effect de notificação (é só metadado silencioso), então o handler mora no
  // próprio módulo (`tamanho-papel-pdf.ts`) em vez de `jobs-handlers.ts` — os demais handlers
  // ficam lá porque precisam dos importes de notificação que este não usa.
  await boss.createQueue(FILA_TAMANHO_PAPEL_PDF);
  await boss.work(FILA_TAMANHO_PAPEL_PDF, async ([job]) => {
    const { documentoId, caminho } = job.data as { documentoId: string; caminho: string };
    await processarLeituraTamanhoPapel(documentoId, caminho);
  });

  // ── Chat: envio de mensagem agendada (ON-DEMAND via boss.send startAfter) ──
  await boss.createQueue(FILA_MENSAGEM_AGENDADA);
  await boss.work(FILA_MENSAGEM_AGENDADA, async ([job]) => {
    await processarMensagemAgendada(job.data);
  });

  // ── Engenharia de Custos: import de base de preços SINAPI (ON-DEMAND) ──────
  // ~100 mil linhas numa carga típica — roda serializado (defaults do pg-boss),
  // não pode competir com o Next pelo mesmo processo.
  await boss.createQueue(FILA_IMPORTAR_CUSTOS);
  await boss.work(FILA_IMPORTAR_CUSTOS, async ([job]) => {
    const { importacaoId } = job.data as { importacaoId: string };
    await processarImportacaoCusto(importacaoId);
  });

  // ── Estudo de vento: baixa de uma folha do terreno ANADEM (ON-DEMAND) ──────
  // Reserva do script `terreno:baixar`: a folha inteira (25L = 58 MB, 25M = 133 MB) em stream para o disco.
  // Concorrência-1 padrão do pg-boss: uma folha por vez; `singletonKey` = folha no envio (`pedirFolhas`).
  await boss.createQueue(FILA_BAIXAR_FOLHA_TERRENO);
  await boss.work(FILA_BAIXAR_FOLHA_TERRENO, async ([job]) => {
    const { folha } = job.data as { folha: string };
    await processarBaixaFolhaTerreno(folha);
  });

  // ── Automações (Onda 5g) ───────────────────────────────────
  const TZ = { tz: "America/Sao_Paulo" };
  const automacoes: { fila: string; cron: string; handler: () => Promise<unknown> }[] = [
    {
      fila: "limpeza-pdfs-externos",
      cron: "30 3 * * *", // madrugada: fora do horário de uso, antes dos alertas das 08h
      handler: limpezaPdfsExternos,
    },
    {
      fila: "automacoes-comerciais",
      cron: "20 8 * * *", // diário 08:20 — depois dos alertas gerais, direto ao responsável
      handler: automacoesComerciais,
    },
    {
      fila: "alertas-diarios",
      cron: "0 8 * * *", // 08:00 — prazos de disciplina, inadimplência, certidões, licitações
      handler: async () => {
        const [a, b, c, d, e, f, g, h, i, j, k, l, m, n] = await Promise.all([
          alertasPrazoDisciplina(),
          alertaInadimplencia(),
          alertaCertidoes(),
          alertaLicitacoes(),
          alertaEventosLicitacao(),
          alertaCertidoesAntesDaSessao(),
          alertaVencimentosContrato(),
          alertaLimiteAditivo(),
          alertaReajusteContrato(),
          alertaPncpNaoPublicado(),
          alertaCotacoesCusto(),
          // F5.7 — entra no tick diário que já existe, em vez de uma fila própria: é o mesmo
          // horário e a mesma audiência dos outros alertas, e uma cron a mais custaria uma
          // fila do pg-boss para rodar a 1 segundo de distância das outras onze.
          alertaPropostasExpiradas(),
          // M9 — cobrança ao cliente e contas a pagar vencendo, no mesmo tick (o financeiro avisa uma vez só).
          alertaCobrancaCliente(),
          alertaContasAPagar(),
        ]);
        console.log(`[alertas] prazos=${a} inad=${b} certidões=${c} licitações=${d} eventos=${e} habilitação=${f} contratos=${g} aditivos=${h} reajustes=${i} pncp=${j} cotações=${k} propostas=${l} cobranças=${m} contas-a-pagar=${n}`);
      },
    },
    {
      fila: "lembrete-ponto",
      cron: "15 9 * * 1-5", // dias úteis 09:15
      handler: async () => {
        const n = await lembretePontoNaoBatido();
        if (n > 0) console.log(`[ponto] ${n} lembrete(s).`);
      },
    },
    {
      fila: "snapshot-qualidade",
      cron: "0 2 1 * *", // dia 1º às 02:00 — foto do mês anterior
      handler: async () => {
        await snapshotQualidadeMensal();
        await snapshotLicitacaoMensal();
      },
    },
    {
      fila: "alerta-rateio",
      cron: "0 8 3 * *", // dia 3 às 08:00 — rateio do mês anterior ainda aberto
      handler: async () => {
        const n = await alertaRateioAberto();
        if (n > 0) console.log(`[rateio] mês anterior aberto: ${n} sessão(ões) a ratear.`);
      },
    },
    {
      // Antes dos alertas das 08h: o lançamento do mês já existe quando o financeiro abre a tela.
      fila: "gerar-recorrentes",
      cron: "0 6 * * *", // diário 06:00
      handler: async () => {
        const n = await gerarRecorrentesDiario();
        if (n > 0) console.log(`[recorrentes] ${n} lançamento(s) gerado(s).`);
      },
    },
    {
      fila: "snapshot-dashboard",
      cron: "30 23 * * *", // diário 23:30 — foto dos KPIs do dia
      handler: snapshotDashboardDiario,
    },
    {
      fila: "rotinas-rh",
      cron: "0 1 * * *", // diário 01:00 — propostas vencidas, férias do dia
      handler: async () => {
        const r = await rotinasRhDiarias();
        console.log(`[rh] propostas vencidas=${r.propostas} férias iniciando=${r.ferias} contratos de equipe vencendo=${r.contratosEquipe} vínculos encerrados=${r.vinculosEncerrados} acessos encerrados=${r.acessosEncerrados}`);
      },
    },
    {
      fila: "resumo-semanal",
      cron: "0 7 * * 1", // segunda 07:00
      handler: async () => {
        const [r, s] = await Promise.all([resumoSemanal(), statusReportSemanal()]);
        if (s > 0) console.log(`[projetos] status report enviado para ${s} projeto(s).`);
        return r;
      },
    },
    {
      fila: "lembrete-inputs-cliente",
      cron: "0 9 * * 3", // quarta 09:00 — lembrete semanal de inputs pendentes
      handler: async () => {
        const n = await lembreteInputsCliente();
        if (n > 0) console.log(`[inputs] ${n} lembrete(s) enviado(s) ao(s) cliente(s).`);
      },
    },
    {
      fila: "alerta-risco-projeto",
      cron: "0 8 * * 1", // segunda 08:00 — junto com alertas diários
      handler: async () => {
        const n = await alertaRiscoProjeto();
        if (n > 0) console.log(`[projetos] ${n} alerta(s) de risco enviado(s).`);
      },
    },
    {
      fila: "pncp-import",
      cron: "0 6 * * *", // diário 06:00 — importa editais do PNCP (no-op se modo != "api" ou sem palavras-chave)
      handler: importarPncpDiario,
    },
    {
      fila: "fechar-banco-horas",
      cron: "0 2 1 * *", // dia 1 às 02:00 — fecha banco de horas do mês anterior
      handler: async () => {
        const n = await fecharBancoHorasMesAnterior();
        if (n > 0) console.log(`[banco-horas] fechamento automático: ${n} colaborador(es).`);
      },
    },
    {
      fila: "alertas-ponto",
      cron: "*/5 * * * *", // a cada 5 min (a função já filtra a janela 05h–23h)
      handler: async () => {
        const n = await alertasPontoTick();
        if (n > 0) console.log(`[ponto] ${n} alerta(s) de jornada enviado(s).`);
      },
    },
    {
      fila: "resumo-ponto-email",
      cron: "30 19 * * 1-5", // dias úteis 19:30 — resumo diário p/ quem escolheu esse modo
      handler: async () => {
        const n = await resumoPontoEmailDiario();
        if (n > 0) console.log(`[ponto] resumo diário enviado a ${n} colaborador(es).`);
      },
    },
    {
      fila: "encerrar-jornadas-esquecidas",
      cron: "30 3 * * *", // diário 03:30 — jornadas abertas há >16h
      handler: async () => {
        const n = await encerrarJornadasEsquecidas();
        if (n > 0) console.log(`[ponto] ${n} jornada(s) esquecida(s) encerrada(s).`);
      },
    },
    {
      fila: "aprovar-ajustes-ponto-vencidos",
      cron: "15 3 * * *", // diário 03:15 — pedido de ajuste do próprio ponto sem decisão há mais de 7 dias
      handler: async () => {
        const r = await aprovarAjustesPontoVencidos();
        if (r.aprovados + r.desatualizados + r.falhas > 0) {
          console.log(`[ponto] ajustes vencidos: ${r.aprovados} aprovado(s), ${r.desatualizados} desatualizado(s), ${r.falhas} falha(s).`);
        }
      },
    },
    {
      fila: "aviso-ajustes-ponto",
      cron: "0 8 * * 1-5", // dias úteis 08:00 — RH: ajustes de ponto aguardando validação
      handler: async () => {
        const n = await avisoAjustesPontoAguardando();
        if (n > 0) console.log(`[ponto] aviso de ajustes aguardando enviado a ${n} pessoa(s).`);
      },
    },
    {
      fila: "limpar-chunks-orfaos",
      cron: "0 4 * * *", // diário 04:00 — remove pedaços de uploads abandonados (> 6h)
      handler: async () => {
        const n = await limparChunksOrfaos();
        if (n > 0) console.log(`[uploads] ${n} sessão(ões) de chunks órfã(s) removida(s).`);
      },
    },
    {
      fila: "limpar-frags-orfaos",
      cron: "20 4 * * *", // diário 04:20 — remove .frag sem ConversaoModelo (upload excluído)
      handler: async () => {
        const n = await limparFragsOrfaos();
        if (n > 0) console.log(`[coordenacao] ${n} .frag órfão(s) removido(s).`);
      },
    },
    {
      fila: "limpar-dxf-orfaos",
      cron: "25 4 * * *", // diário 04:25 — remove .dxf sem ConversaoDesenho (upload excluído)
      handler: async () => {
        const n = await limparDxfOrfaos();
        if (n > 0) console.log(`[dwg] ${n} .dxf órfão(s) removido(s).`);
      },
    },
    {
      fila: "limpar-comprovantes-aprovacao",
      cron: "30 4 * * *", // diário 04:30 — comprovante de aprovação enviado e não usado em 24h
      handler: async () => {
        const n = await limparComprovantesNaoUsados();
        if (n > 0) console.log(`[aprovacao-entrega] ${n} comprovante(s) não usado(s) removido(s).`);
      },
    },
    {
      fila: "limpar-anexos-lancamento-orfaos",
      cron: "35 4 * * *", // diário 04:35 — anexo de lançamento enviado e nunca ligado (> 24h)
      handler: async () => {
        const n = await limparAnexosOrfaos();
        if (n > 0) console.log(`[financeiro] ${n} anexo(s) de lançamento órfão(s) removido(s).`);
      },
    },
    {
      fila: "alertas-prazo-apontamento",
      cron: "10 8 * * 1-5", // dias úteis 08:10 — antes do expediente começar de fato
      handler: async () => {
        const n = await alertasPrazoApontamento();
        if (n > 0) console.log(`[apontamentos] ${n} pessoa(s) avisada(s) sobre prazo.`);
      },
    },
    {
      // Varredura (em vez de boss.send com startAfter): o aviso agendado fica
      // visível e cancelável no registro até a hora marcada. Sem worker — ou seja,
      // sob `npm run dev` — o agendamento simplesmente não dispara.
      fila: "avisos-agendados",
      cron: "* * * * *", // a cada minuto: o usuário escolhe hora:minuto, respeite o minuto
      handler: async () => {
        const n = await dispararAvisosAgendados();
        if (n > 0) console.log(`[avisos] ${n} aviso(s) agendado(s) disparado(s).`);
      },
    },
    {
      fila: "alerta-acessos",
      // 07:10 — antes do expediente, depois do backup das 03h. Uma vez ao dia basta: os marcos
      // de vencimento são por DIA, não por hora.
      cron: "10 7 * * *",
      handler: async () => {
        const n = await alertaAcessos();
        if (n > 0) console.log(`[acessos] ${n} alerta(s) de acesso enviado(s).`);
      },
    },
    {
      fila: "alerta-pendente-parado",
      cron: "15 8 * * 1", // segunda 08:15 — junto com os outros lembretes semanais de segunda
      handler: async () => {
        const n = await alertaPendenteParado();
        if (n > 0) console.log(`[folha] ${n} pagamento(s) de produção parado(s) — gestores avisados.`);
      },
    },
    {
      fila: "purgar-lixeira-arquivos",
      cron: "40 4 * * *", // diário 04:40 — purga arquivos na lixeira há >30 dias
      handler: async () => {
        const n = await purgarLixeiraArquivos();
        if (n > 0) console.log(`[lixeira] ${n} arquivo(s) purgado(s) (retenção esgotada).`);
      },
    },
    {
      fila: "foto-saude-cronograma",
      // Segunda 05:10 — a foto da semana sai antes de qualquer um abrir a tela, para o
      // ponto da série ser o estado de início de semana e não o meio de um dia de edição.
      cron: "10 5 * * 1",
      handler: async () => {
        const r = await fotoSemanalSaudeCronograma();
        console.log(`[cronograma] saúde fotografada: ${r.fotos}/${r.projetos} projeto(s).`);
      },
    },
    {
      fila: "lembrete-data-status",
      // Segunda 08:10 — depois da foto e no começo da semana, quando ainda dá tempo de
      // apurar antes de o número virar relatório.
      cron: "10 8 * * 1",
      handler: async () => {
        const n = await lembreteDataStatus();
        if (n > 0) console.log(`[cronograma] ${n} projeto(s) sem apuração avisado(s).`);
      },
    },
    {
      fila: "aviso-etapa-proxima",
      // Diário 07:00 (reunião de 08/10/2026, decisão 4): a etapa que começa em até 2 dias úteis,
      // para quem tem atividade nela e para a coordenação. Uma vez por etapa e data de início.
      cron: "0 7 * * *",
      handler: async () => {
        const r = await avisarEtapasProximas();
        if (r.avisadas > 0) console.log(`[cronograma] ${r.avisadas} etapa(s) por começar avisada(s).`);
      },
    },
    {
      fila: "portal-resumo-diario",
      // Diário 07:00 (spec 2026-11-19-portal-resumo-diario, D2): o que andou ontem em cada projeto, por e-mail e sino
      // às contas do portal do cliente. Dia sem andamento não manda nada; cada dia é avaliado uma vez.
      cron: "0 7 * * *",
      handler: resumoDiarioPortal,
    },
    {
      fila: "ciclo-documental-integridade",
      // Diário 06:20 (A7): revoga liberação indevida (I5) e relata o resto aos admins antes do expediente.
      cron: "20 6 * * *",
      handler: async () => {
        const r = await verificarIntegridadeCiclo();
        if (r.corrigidas + r.relatadas + r.encerradas > 0) {
          console.log(`[ciclo-documental] ${r.violacoes} violação(ões): ${r.corrigidas} corrigida(s), ${r.relatadas} aberta(s), ${r.encerradas} dispensa(s) encerrada(s).`);
        }
      },
    },
    {
      fila: "purgar-lixeira-anotacoes",
      cron: "50 4 * * *", // diário 04:50 — apaga Anotações do chat na lixeira há >30 dias
      handler: async () => {
        const n = await purgarLixeiraAnotacoes();
        if (n > 0) console.log(`[lixeira] ${n} anotação(ões) do chat purgada(s) (retenção esgotada).`);
      },
    },
  ];

  for (const a of automacoes) {
    await boss.createQueue(a.fila);
    await boss.work(a.fila, async () => {
      try {
        await a.handler();
      } catch (err) {
        console.error(`[${a.fila}] falhou:`, err);
        throw err;
      }
    });
    await boss.schedule(a.fila, a.cron, {}, TZ);
  }
  console.log(`[pg-boss] ${automacoes.length} automações agendadas.`);

  console.log("[pg-boss] iniciado.");
  return boss;
}

export async function stopJobs(): Promise<void> {
  if (estadoGlobal.__senahubBoss) {
    await estadoGlobal.__senahubBoss.stop({ graceful: true });
    estadoGlobal.__senahubBoss = null;
  }
}

/**
 * Acessa o pg-boss vivo (globalThis). Retorna null quando os jobs não subiram
 * (ex.: `npm run dev` sem server.ts) — o chamador deve tratar o no-op.
 */
export function getBoss(): PgBoss | null {
  return estadoGlobal.__senahubBoss ?? null;
}
