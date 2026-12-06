-- CreateTable
CREATE TABLE "teste_conflito" (
    "id" TEXT NOT NULL,
    "projetoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "selecaoA" JSONB NOT NULL,
    "selecaoB" JSONB NOT NULL,
    "toleranciaMm" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "refinarPorMalha" BOOLEAN NOT NULL DEFAULT true,
    "versao" INTEGER NOT NULL DEFAULT 1,
    "modelosExecucao" JSONB,
    "ultimaExecucaoEm" TIMESTAMP(3),
    "ultimaExecucaoPorId" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teste_conflito_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grupo_conflito" (
    "id" TEXT NOT NULL,
    "testeId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "comentario" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grupo_conflito_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conflito_teste" (
    "id" TEXT NOT NULL,
    "testeId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "chave" TEXT NOT NULL,
    "guidA" TEXT NOT NULL,
    "guidB" TEXT NOT NULL,
    "situacao" TEXT NOT NULL DEFAULT 'novo',
    "grupoId" TEXT,
    "disciplinaId" TEXT,
    "comentario" TEXT,
    "uploadIdA" TEXT NOT NULL,
    "uploadIdB" TEXT NOT NULL,
    "nomeA" TEXT,
    "nomeB" TEXT,
    "classeA" TEXT,
    "classeB" TEXT,
    "pavimento" TEXT,
    "profundidade" DOUBLE PRECISION NOT NULL,
    "soPelaCaixa" BOOLEAN NOT NULL DEFAULT false,
    "encontradoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vistoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvidoEm" TIMESTAMP(3),
    "situacaoPorId" TEXT,
    "situacaoEm" TIMESTAMP(3),

    CONSTRAINT "conflito_teste_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conjunto_selecao_coordenacao" (
    "id" TEXT NOT NULL,
    "projetoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "criterios" JSONB NOT NULL,
    "criadoPorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conjunto_selecao_coordenacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "teste_conflito_projetoId_nome_key" ON "teste_conflito"("projetoId", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "grupo_conflito_testeId_nome_key" ON "grupo_conflito"("testeId", "nome");

-- CreateIndex
CREATE INDEX "conflito_teste_grupoId_idx" ON "conflito_teste"("grupoId");

-- CreateIndex
CREATE INDEX "conflito_teste_disciplinaId_idx" ON "conflito_teste"("disciplinaId");

-- CreateIndex
CREATE UNIQUE INDEX "conflito_teste_testeId_chave_key" ON "conflito_teste"("testeId", "chave");

-- CreateIndex
CREATE UNIQUE INDEX "conflito_teste_testeId_numero_key" ON "conflito_teste"("testeId", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "conjunto_selecao_coordenacao_projetoId_nome_key" ON "conjunto_selecao_coordenacao"("projetoId", "nome");

-- AddForeignKey
ALTER TABLE "teste_conflito" ADD CONSTRAINT "teste_conflito_projetoId_fkey" FOREIGN KEY ("projetoId") REFERENCES "projeto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grupo_conflito" ADD CONSTRAINT "grupo_conflito_testeId_fkey" FOREIGN KEY ("testeId") REFERENCES "teste_conflito"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conflito_teste" ADD CONSTRAINT "conflito_teste_testeId_fkey" FOREIGN KEY ("testeId") REFERENCES "teste_conflito"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conflito_teste" ADD CONSTRAINT "conflito_teste_grupoId_fkey" FOREIGN KEY ("grupoId") REFERENCES "grupo_conflito"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conflito_teste" ADD CONSTRAINT "conflito_teste_disciplinaId_fkey" FOREIGN KEY ("disciplinaId") REFERENCES "disciplina"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conjunto_selecao_coordenacao" ADD CONSTRAINT "conjunto_selecao_coordenacao_projetoId_fkey" FOREIGN KEY ("projetoId") REFERENCES "projeto"("id") ON DELETE CASCADE ON UPDATE CASCADE;
