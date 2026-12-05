-- Relatórios de horas por tarefa (spec 2026-12-04, §5.1): a permissão nova `planejamento:relatorios` sai de saída só
-- para sócios ativos (decisão do dono, 2026-12-04) — override por pessoa, sem entrar em PERMISSOES_BASE. Superusuário
-- já passa pelo bypass. Só dados; nenhuma mudança de schema.
INSERT INTO "permissao_usuario" ("id", "userId", "recurso", "acao", "permitido", "motivo", "criadoEm")
SELECT gen_random_uuid()::text, s."userId", 'planejamento', 'relatorios', true,
       'Sócio ativo: relatórios de horas por tarefa (decisão do dono, 2026-12-04)', CURRENT_TIMESTAMP
  FROM "socio" s
 WHERE s."ativo" = true
    ON CONFLICT ("userId", "recurso", "acao") DO NOTHING;
