-- AlterTable
ALTER TABLE "diario_entrada" ADD COLUMN     "eapTarefaId" TEXT,
ADD COLUMN     "eapTarefaRotulo" TEXT;

-- AlterTable
ALTER TABLE "eap_tarefa" ADD COLUMN     "anotacao" TEXT;

-- CreateIndex
CREATE INDEX "diario_entrada_eapTarefaId_idx" ON "diario_entrada"("eapTarefaId");

-- AddForeignKey
ALTER TABLE "diario_entrada" ADD CONSTRAINT "diario_entrada_eapTarefaId_fkey" FOREIGN KEY ("eapTarefaId") REFERENCES "eap_tarefa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

