-- Visualizador 3D: vistas no passeio do portal e localização do projeto para a insolação (spec 2026-12-04).

-- AlterTable
ALTER TABLE "vista_coordenacao" ADD COLUMN     "noPortal" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "localizacao_coordenacao" (
    "projetoId" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "norteGraus" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "atualizadoPorId" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "localizacao_coordenacao_pkey" PRIMARY KEY ("projetoId")
);

