-- CreateTable
CREATE TABLE "visualizacao_treinamento" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "blocos" BYTEA NOT NULL,
    "totalBlocos" INTEGER NOT NULL,
    "blocosVistos" INTEGER NOT NULL,
    "primeiraVezEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimaVezEm" TIMESTAMP(3) NOT NULL,
    "concluidoEm" TIMESTAMP(3),

    CONSTRAINT "visualizacao_treinamento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "visualizacao_treinamento_videoId_idx" ON "visualizacao_treinamento"("videoId");

-- CreateIndex
CREATE UNIQUE INDEX "visualizacao_treinamento_userId_videoId_key" ON "visualizacao_treinamento"("userId", "videoId");

-- AddForeignKey
ALTER TABLE "visualizacao_treinamento" ADD CONSTRAINT "visualizacao_treinamento_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visualizacao_treinamento" ADD CONSTRAINT "visualizacao_treinamento_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "video_treinamento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

