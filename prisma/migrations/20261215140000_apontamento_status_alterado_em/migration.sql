-- AlterTable
ALTER TABLE "apontamento_coordenacao" ADD COLUMN     "statusAlteradoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Os apontamentos que já existem recebem a última data de status que sobrou gravada (criação, resolução, encerramento).
-- Um apontamento reaberto perdeu a data da reabertura (o reabrir limpava resolvidoEm): fica com a data mais antiga.
UPDATE "apontamento_coordenacao"
SET "statusAlteradoEm" = GREATEST("createdAt", "resolvidoEm", "fechadoEm");
