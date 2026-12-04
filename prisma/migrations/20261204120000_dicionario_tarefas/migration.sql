-- CreateEnum
CREATE TYPE "StatusSolicitacaoDicionario" AS ENUM ('aberta', 'atendida', 'recusada');

-- AlterTable
ALTER TABLE "eap_tarefa" ADD COLUMN     "tarefaDicionarioId" TEXT;

-- CreateTable
CREATE TABLE "tarefa_dicionario" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "disciplinaCatalogoId" TEXT,
    "tipoAtividadeId" TEXT,
    "sistemaId" TEXT,
    "maeId" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "versao" INTEGER NOT NULL DEFAULT 1,
    "autorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tarefa_dicionario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "solicitacao_tarefa_dicionario" (
    "id" TEXT NOT NULL,
    "solicitanteId" TEXT NOT NULL,
    "projetoId" TEXT,
    "eapTarefaId" TEXT,
    "disciplinaCatalogoId" TEXT,
    "nomeSugerido" TEXT NOT NULL,
    "observacao" TEXT,
    "status" "StatusSolicitacaoDicionario" NOT NULL DEFAULT 'aberta',
    "itemId" TEXT,
    "resposta" TEXT,
    "decididoPorId" TEXT,
    "decididoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "solicitacao_tarefa_dicionario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tarefa_dicionario_codigo_key" ON "tarefa_dicionario"("codigo");

-- CreateIndex
CREATE INDEX "tarefa_dicionario_disciplinaCatalogoId_idx" ON "tarefa_dicionario"("disciplinaCatalogoId");

-- CreateIndex
CREATE INDEX "tarefa_dicionario_maeId_idx" ON "tarefa_dicionario"("maeId");

-- CreateIndex
CREATE INDEX "solicitacao_tarefa_dicionario_status_idx" ON "solicitacao_tarefa_dicionario"("status");

-- CreateIndex
CREATE INDEX "eap_tarefa_tarefaDicionarioId_idx" ON "eap_tarefa"("tarefaDicionarioId");

-- AddForeignKey
ALTER TABLE "tarefa_dicionario" ADD CONSTRAINT "tarefa_dicionario_disciplinaCatalogoId_fkey" FOREIGN KEY ("disciplinaCatalogoId") REFERENCES "disciplina_catalogo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarefa_dicionario" ADD CONSTRAINT "tarefa_dicionario_tipoAtividadeId_fkey" FOREIGN KEY ("tipoAtividadeId") REFERENCES "eap_catalogo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarefa_dicionario" ADD CONSTRAINT "tarefa_dicionario_sistemaId_fkey" FOREIGN KEY ("sistemaId") REFERENCES "eap_catalogo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarefa_dicionario" ADD CONSTRAINT "tarefa_dicionario_maeId_fkey" FOREIGN KEY ("maeId") REFERENCES "tarefa_dicionario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarefa_dicionario" ADD CONSTRAINT "tarefa_dicionario_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacao_tarefa_dicionario" ADD CONSTRAINT "solicitacao_tarefa_dicionario_solicitanteId_fkey" FOREIGN KEY ("solicitanteId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacao_tarefa_dicionario" ADD CONSTRAINT "solicitacao_tarefa_dicionario_projetoId_fkey" FOREIGN KEY ("projetoId") REFERENCES "projeto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacao_tarefa_dicionario" ADD CONSTRAINT "solicitacao_tarefa_dicionario_eapTarefaId_fkey" FOREIGN KEY ("eapTarefaId") REFERENCES "eap_tarefa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacao_tarefa_dicionario" ADD CONSTRAINT "solicitacao_tarefa_dicionario_disciplinaCatalogoId_fkey" FOREIGN KEY ("disciplinaCatalogoId") REFERENCES "disciplina_catalogo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacao_tarefa_dicionario" ADD CONSTRAINT "solicitacao_tarefa_dicionario_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "tarefa_dicionario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitacao_tarefa_dicionario" ADD CONSTRAINT "solicitacao_tarefa_dicionario_decididoPorId_fkey" FOREIGN KEY ("decididoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eap_tarefa" ADD CONSTRAINT "eap_tarefa_tarefaDicionarioId_fkey" FOREIGN KEY ("tarefaDicionarioId") REFERENCES "tarefa_dicionario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- GEN ("Fora do dicionário"): item fixo, id conhecido pelo código (`ID_GEN` em planejamento/dicionario/regras.ts).
-- Nasce aqui, e não na carga, para que toda linha nova da EAP possa recebê-lo mesmo antes da carga rodar.
INSERT INTO "tarefa_dicionario" ("id", "codigo", "nome", "ativo", "ordem", "versao", "createdAt", "updatedAt")
VALUES ('dicionario-gen', 'GEN', 'Fora do dicionário', true, 0, 1, now(), now())
ON CONFLICT ("codigo") DO NOTHING;
