-- CreateTable
CREATE TABLE "comentario_apontamento_coordenacao" (
    "id" TEXT NOT NULL,
    "apontamentoId" TEXT NOT NULL,
    "bcfGuid" TEXT,
    "autorId" TEXT,
    "autorNome" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comentario_apontamento_coordenacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "comentario_apontamento_coordenacao_apontamentoId_data_idx" ON "comentario_apontamento_coordenacao"("apontamentoId", "data");

-- CreateIndex
CREATE UNIQUE INDEX "comentario_apontamento_coordenacao_apontamentoId_bcfGuid_key" ON "comentario_apontamento_coordenacao"("apontamentoId", "bcfGuid");

-- AddForeignKey
ALTER TABLE "comentario_apontamento_coordenacao" ADD CONSTRAINT "comentario_apontamento_coordenacao_apontamentoId_fkey" FOREIGN KEY ("apontamentoId") REFERENCES "apontamento_coordenacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

