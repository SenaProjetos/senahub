-- CreateEnum
CREATE TYPE "StatusPedidoAjustePonto" AS ENUM ('aguardando', 'aprovado', 'aprovado_automatico', 'recusado', 'substituido', 'desatualizado');

-- CreateTable
CREATE TABLE "pedido_ajuste_ponto" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dia" DATE NOT NULL,
    "justificativa" TEXT NOT NULL,
    "itens" JSONB NOT NULL,
    "fotoAntes" JSONB NOT NULL,
    "resumoDepois" JSONB NOT NULL,
    "status" "StatusPedidoAjustePonto" NOT NULL DEFAULT 'aguardando',
    "decididoPorId" TEXT,
    "decididoEm" TIMESTAMP(3),
    "motivoRecusa" TEXT,
    "ajusteId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pedido_ajuste_ponto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pedido_ajuste_ponto_userId_dia_idx" ON "pedido_ajuste_ponto"("userId", "dia");

-- CreateIndex
CREATE INDEX "pedido_ajuste_ponto_status_createdAt_idx" ON "pedido_ajuste_ponto"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "pedido_ajuste_ponto" ADD CONSTRAINT "pedido_ajuste_ponto_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedido_ajuste_ponto" ADD CONSTRAINT "pedido_ajuste_ponto_decididoPorId_fkey" FOREIGN KEY ("decididoPorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Um pedido aguardando por pessoa e dia (índice parcial, fora do schema.prisma).
CREATE UNIQUE INDEX "pedido_ajuste_ponto_um_aguardando" ON "pedido_ajuste_ponto"("userId", "dia") WHERE "status" = 'aguardando';
