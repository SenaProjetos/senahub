-- Perguntas do briefing ajustadas por projeto (formulário próprio). Nulo = o projeto segue o modelo.
ALTER TABLE "briefing_projeto" ADD COLUMN "esquemaProprio" JSONB;
ALTER TABLE "briefing_projeto" ADD COLUMN "esquemaProprioVersao" INTEGER NOT NULL DEFAULT 0;
