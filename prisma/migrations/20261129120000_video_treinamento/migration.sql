-- CreateTable
CREATE TABLE "video_treinamento" (
    "id" TEXT NOT NULL,
    "youtubeId" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT,
    "setor" TEXT NOT NULL,
    "disciplinaCatalogoId" TEXT,
    "duracaoSeg" INTEGER,
    "capitulos" JSONB,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "publicado" BOOLEAN NOT NULL DEFAULT false,
    "publicadoEm" TIMESTAMP(3),
    "arquivadoEm" TIMESTAMP(3),
    "versao" INTEGER NOT NULL DEFAULT 1,
    "criadoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "video_treinamento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "video_treinamento_youtubeId_key" ON "video_treinamento"("youtubeId");

-- CreateIndex
CREATE INDEX "video_treinamento_setor_publicado_ordem_idx" ON "video_treinamento"("setor", "publicado", "ordem");

-- CreateIndex
CREATE INDEX "video_treinamento_disciplinaCatalogoId_idx" ON "video_treinamento"("disciplinaCatalogoId");

-- AddForeignKey
ALTER TABLE "video_treinamento" ADD CONSTRAINT "video_treinamento_disciplinaCatalogoId_fkey" FOREIGN KEY ("disciplinaCatalogoId") REFERENCES "disciplina_catalogo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

