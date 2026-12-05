-- Visões salvas dos relatórios de horas por tarefa (spec 2026-12-04 §5.12).

-- CreateTable
CREATE TABLE "visao_relatorio_horas" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "donoId" TEXT NOT NULL,
    "compartilhada" BOOLEAN NOT NULL DEFAULT false,
    "parametros" JSONB NOT NULL,
    "versao" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "visao_relatorio_horas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "visao_relatorio_horas_compartilhada_idx" ON "visao_relatorio_horas"("compartilhada");

-- CreateIndex
CREATE UNIQUE INDEX "visao_relatorio_horas_donoId_nome_key" ON "visao_relatorio_horas"("donoId", "nome");

-- AddForeignKey
ALTER TABLE "visao_relatorio_horas" ADD CONSTRAINT "visao_relatorio_horas_donoId_fkey" FOREIGN KEY ("donoId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
