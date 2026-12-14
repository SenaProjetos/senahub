import "server-only";
import { prisma } from "@/lib/prisma";
import { whereAudiencia } from "@/lib/audiencias";
import { nomeCanal } from "@/modules/chat/nome-canal";
import {
  diferencaDeMembros,
  membrosDesejadosDoProjeto,
  type NovoMembroCanal,
} from "@/modules/chat/membros-canais";

export type { NovoMembroCanal };

/** Tipo + nome exibido do canal, levado no evento ao vivo `mensagem` — o toast diz de onde veio. */
export async function origemDoCanal(canalId: string): Promise<{ tipo: string; nome: string } | null> {
  const c = await prisma.canal.findUnique({
    where: { id: canalId },
    select: {
      tipo: true,
      nome: true,
      projeto: { select: { nome: true } },
      disciplina: { select: { disciplinaTextoLegado: true } },
    },
  });
  return c ? { tipo: c.tipo, nome: nomeCanal(c) } : null;
}

/**
 * RECONCILIA os membros do canal com `desejados`: insere quem falta e **remove** quem não
 * está mais no conjunto. Retorna as duas diferenças para o chamador refletir no socket.
 *
 * Era append-only (`syncMembros`) nos canais de projeto/disciplina: tirar um projetista da
 * disciplina limpava `DisciplinaResponsavel` e `ProjetoMembro`, mas o `CanalMembro` ficava —
 * e é ele que autoriza a leitura (`ehMembro`). A pessoa seguia lendo o chat da disciplina.
 */
async function reconciliarMembros(
  canalId: string,
  desejadosIds: string[],
): Promise<{ adicionados: NovoMembroCanal[]; removidos: NovoMembroCanal[] }> {
  const desejados = new Set(desejadosIds);
  const atuais = await prisma.canalMembro.findMany({
    where: { canalId },
    select: { userId: true },
  });
  const setAtual = new Set(atuais.map((m) => m.userId));
  const aAdicionar = [...desejados].filter((id) => !setAtual.has(id));
  const aRemover = [...setAtual].filter((id) => !desejados.has(id));
  if (aAdicionar.length > 0) {
    await prisma.canalMembro.createMany({
      data: aAdicionar.map((userId) => ({ canalId, userId })),
      skipDuplicates: true,
    });
  }
  if (aRemover.length > 0) {
    await prisma.canalMembro.deleteMany({
      where: { canalId, userId: { in: aRemover } },
    });
  }
  return {
    adicionados: aAdicionar.map((userId) => ({ canalId, userId })),
    removidos: aRemover.map((userId) => ({ canalId, userId })),
  };
}

/**
 * Resultado de uma sincronização de membros que precisa refletir ao vivo:
 * quem entrou (para `entrar-canal-novo`) e quem saiu (para `sair-canal`).
 */
export type SincroniaCanal = {
  canalId: string;
  adicionados: NovoMembroCanal[];
  removidos: NovoMembroCanal[];
};

/**
 * Garante o canal de sistema "Sócios" (tipo `socios`, singleton) e RECONCILIA
 * seus membros com os sócios ativos: adiciona novos sócios e remove quem deixou
 * de ser sócio. Retorna as diferenças para o chamador emitir os eventos de
 * socket (entrar/sair) ao vivo. Diferente do `#geral`, aqui a saída importa.
 */
export async function ensureCanalSocios(): Promise<SincroniaCanal> {
  let canal = await prisma.canal.findFirst({ where: { tipo: "socios" } });
  if (!canal) {
    canal = await prisma.canal.create({ data: { tipo: "socios", nome: "Sócios" } });
  }
  const socios = await prisma.socio.findMany({
    where: { ativo: true },
    select: { userId: true },
  });
  const desejados = new Set(socios.map((s) => s.userId));
  return { canalId: canal.id, ...(await reconciliarMembros(canal.id, [...desejados])) };
}

/**
 * Garante o canal #geral e RECONCILIA os membros com quem tem `chat:geral` — adiciona e
 * **remove** (F3, 2026-09-02).
 *
 * A remoção é a parte que importa. Antes isto usava `syncMembros`, que é append-only, com uma
 * audiência por papel que nunca mudava em runtime. Agora que a entrada no #geral é um checkbox
 * por perfil, append-only faria revogar não ter efeito nenhum: a pessoa continuaria no canal
 * lendo tudo, e o checkbox mentiria. Mesma forma de `ensureCanalSocios`, pelo mesmo motivo.
 */
export async function ensureCanalGeral(): Promise<SincroniaCanal> {
  let canal = await prisma.canal.findFirst({ where: { tipo: "geral" } });
  if (!canal) {
    canal = await prisma.canal.create({ data: { tipo: "geral", nome: "#geral" } });
  }
  const elegiveis = await prisma.user.findMany({
    where: whereAudiencia("chat_participante"),
    select: { id: true },
  });
  const desejados = new Set(elegiveis.map((u) => u.id));
  return { canalId: canal.id, ...(await reconciliarMembros(canal.id, [...desejados])) };
}

/** Diferenças de membresia de um lote de canais — entradas e saídas, para o socket. */
export type SincroniaCanais = { adicionados: NovoMembroCanal[]; removidos: NovoMembroCanal[] };

/**
 * Garante o canal do projeto + um canal por disciplina e RECONCILIA os membros:
 * - projeto = membros do projeto + responsáveis de qualquer disciplina + perfis globais;
 * - disciplina = responsáveis daquela disciplina + perfis globais.
 * Quem sai do conjunto perde o canal (quem continua em outra disciplina segue no do projeto).
 * O chamador reflete as diferenças ao vivo com `refletirSincroniaCanais` (lib/socket).
 */
export async function ensureCanaisProjeto(projetoId: string): Promise<SincroniaCanais> {
  const projeto = await prisma.projeto.findUnique({
    where: { id: projetoId },
    include: {
      membros: { select: { userId: true } },
      disciplinas: { include: { responsaveis: { select: { userId: true } } } },
    },
  });
  if (!projeto) return { adicionados: [], removidos: [] };

  const globais = (
    await prisma.user.findMany({ where: whereAudiencia("chat_global"), select: { id: true } })
  ).map((u) => u.id);

  const sincronia: SincroniaCanais = { adicionados: [], removidos: [] };
  const acumular = (r: SincroniaCanais) => {
    sincronia.adicionados.push(...r.adicionados);
    sincronia.removidos.push(...r.removidos);
  };

  // Canal do projeto
  let canalProjeto = await prisma.canal.findFirst({ where: { tipo: "projeto", projetoId } });
  if (!canalProjeto) {
    canalProjeto = await prisma.canal.create({
      // `nome` aqui é só fallback: quem exibe resolve pelo projeto (`nome-canal.ts`).
      data: { tipo: "projeto", projetoId, nome: projeto.nome },
    });
  }
  const desejados = membrosDesejadosDoProjeto(
    {
      membros: projeto.membros.map((m) => m.userId),
      disciplinas: projeto.disciplinas.map((d) => ({ id: d.id, responsaveis: d.responsaveis.map((r) => r.userId) })),
    },
    globais,
  );
  acumular(await reconciliarMembros(canalProjeto.id, [...desejados.projeto]));

  // Canal por disciplina
  for (const d of projeto.disciplinas) {
    let canalDisc = await prisma.canal.findFirst({ where: { tipo: "disciplina", disciplinaId: d.id } });
    if (!canalDisc) {
      canalDisc = await prisma.canal.create({
        // Idem: fallback; o nome exibido acompanha `Disciplina.disciplinaTextoLegado`.
        data: { tipo: "disciplina", disciplinaId: d.id, projetoId, nome: d.disciplinaTextoLegado },
      });
    }
    acumular(await reconciliarMembros(canalDisc.id, [...(desejados.disciplinas.get(d.id) ?? [])]));
  }

  return sincronia;
}

/** Acha ou cria um canal DM entre dois usuários. */
export async function getOrCreateDM(userA: string, userB: string) {
  const existentes = await prisma.canal.findMany({
    where: { tipo: "dm", membros: { some: { userId: userA } } },
    include: { membros: { select: { userId: true } } },
  });
  const achado = existentes.find(
    (c) => c.membros.length === 2 && c.membros.some((m) => m.userId === userB),
  );
  if (achado) return achado;

  return prisma.canal.create({
    data: {
      tipo: "dm",
      membros: { create: [{ userId: userA }, { userId: userB }] },
    },
    include: { membros: { select: { userId: true } } },
  });
}

/**
 * Sincroniza todos os canais relevantes ao usuário (lazy, idempotente).
 *
 * Devolve as saídas (#geral, Sócios e canais de projeto/disciplina) para o chamador refletir
 * no socket: quem perdeu o acesso precisa ver o canal sumir sem recarregar a página, senão
 * continua com a lista aberta na tela até o próximo F5. As entradas seguem pelo bootstrap.
 */
export async function sincronizarCanaisDoUsuario(): Promise<{ removidos: NovoMembroCanal[] }> {
  const geral = await ensureCanalGeral();
  const socios = await ensureCanalSocios();
  const removidos = [...geral.removidos, ...socios.removidos];
  removidos.push(...(await sincronizarCanaisDosProjetos()).removidos);
  return { removidos };
}

/**
 * O mesmo que `ensureCanaisProjeto` para CADA projeto do sistema, sem pagar ~15 consultas por
 * projeto: lê projetos, canais e membros de uma vez e só CONFERE em memória. Escrever continua
 * com `ensureCanaisProjeto`, e só para o projeto que tem diferença (ou canal faltando).
 *
 * A conferência em lote não grava de propósito: entre a leitura dos projetos e a dos membros, uma
 * ação pode tirar ou pôr alguém; gravar pela foto em lote devolveria um acesso recém-revogado.
 * `ensureCanaisProjeto` relê tudo do projeto na hora, como sempre fez. Diferença que some até lá
 * não muda nada; diferença que aparece depois fica para a próxima abertura do chat (como antes).
 */
export async function sincronizarCanaisDosProjetos(): Promise<SincroniaCanais> {
  const globais = (
    await prisma.user.findMany({ where: whereAudiencia("chat_global"), select: { id: true } })
  ).map((u) => u.id);
  const projetos = await prisma.projeto.findMany({
    select: {
      id: true,
      membros: { select: { userId: true } },
      disciplinas: { select: { id: true, responsaveis: { select: { userId: true } } } },
    },
  });
  const canais = await prisma.canal.findMany({
    where: { tipo: { in: ["projeto", "disciplina"] } },
    select: { id: true, tipo: true, projetoId: true, disciplinaId: true },
  });
  const atuais = await prisma.canalMembro.findMany({
    where: { canal: { tipo: { in: ["projeto", "disciplina"] } } },
    select: { canalId: true, userId: true },
  });

  // Todos os canais de cada dono (não só o primeiro): se houver duplicado, qualquer um que
  // destoe manda o projeto para a conferência fina.
  const canaisDoProjeto = new Map<string, string[]>();
  const canaisDaDisciplina = new Map<string, string[]>();
  for (const c of canais) {
    const [mapa, dono] = c.tipo === "projeto" ? [canaisDoProjeto, c.projetoId] : [canaisDaDisciplina, c.disciplinaId];
    if (!dono) continue;
    const lista = mapa.get(dono);
    if (lista) lista.push(c.id);
    else mapa.set(dono, [c.id]);
  }
  const membrosPorCanal = new Map<string, { canalId: string; userId: string }[]>();
  for (const m of atuais) {
    const lista = membrosPorCanal.get(m.canalId);
    if (lista) lista.push(m);
    else membrosPorCanal.set(m.canalId, [m]);
  }

  const sincronia: SincroniaCanais = { adicionados: [], removidos: [] };
  for (const p of projetos) {
    const quer = membrosDesejadosDoProjeto(
      {
        membros: p.membros.map((m) => m.userId),
        disciplinas: p.disciplinas.map((d) => ({ id: d.id, responsaveis: d.responsaveis.map((r) => r.userId) })),
      },
      globais,
    );
    const desejados = new Map<string, Set<string>>();
    let faltaCanal = false;
    const doProjeto = canaisDoProjeto.get(p.id) ?? [];
    if (doProjeto.length === 0) faltaCanal = true;
    for (const id of doProjeto) desejados.set(id, quer.projeto);
    for (const d of p.disciplinas) {
      const daDisciplina = canaisDaDisciplina.get(d.id) ?? [];
      if (daDisciplina.length === 0) faltaCanal = true;
      for (const id of daDisciplina) desejados.set(id, quer.disciplinas.get(d.id) ?? new Set());
    }
    if (!faltaCanal) {
      const membros = [...desejados.keys()].flatMap((id) => membrosPorCanal.get(id) ?? []);
      const diff = diferencaDeMembros(desejados, membros);
      if (diff.adicionados.length === 0 && diff.removidos.length === 0) continue;
    }
    const r = await ensureCanaisProjeto(p.id);
    sincronia.adicionados.push(...r.adicionados);
    sincronia.removidos.push(...r.removidos);
  }
  return sincronia;
}
