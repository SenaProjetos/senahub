-- Vídeo de treinamento restrito por permissão (spec 2026-12-01-treinamentos-restricao-design.md).
-- Vazio = todo interno vê; nenhum vídeo existente muda.
ALTER TABLE "video_treinamento" ADD COLUMN     "permissoes" TEXT[] DEFAULT ARRAY[]::TEXT[];
