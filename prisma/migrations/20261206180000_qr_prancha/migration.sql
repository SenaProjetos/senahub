-- CreateTable
CREATE TABLE "qr_prancha" (
    "id" TEXT NOT NULL,
    "documentoId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qr_prancha_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "qr_prancha_documentoId_key" ON "qr_prancha"("documentoId");

-- CreateIndex
CREATE UNIQUE INDEX "qr_prancha_codigo_key" ON "qr_prancha"("codigo");

-- AddForeignKey
ALTER TABLE "qr_prancha" ADD CONSTRAINT "qr_prancha_documentoId_fkey" FOREIGN KEY ("documentoId") REFERENCES "documento_disciplina"("id") ON DELETE CASCADE ON UPDATE CASCADE;

