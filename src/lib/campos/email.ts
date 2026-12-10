import type { TipoCampo } from "./tipo";

// Mesma expressão do `z.string().email()` do Zod 4 (`regexes.email`), copiada aqui para o catálogo de campos,
// que entra em muitos formulários, não levar o Zod ao navegador (plano
// docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md, passo 1). O teste confere contra o Zod.
export const FORMATO_EMAIL =
  /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
const limpo = (t: string) => t.trim().toLowerCase();

export const email: TipoCampo = {
  mascarar: (t) => t.replace(/\s/g, "").toLowerCase(),
  normalizar: limpo,
  validar: (t) => limpo(t) === "" || FORMATO_EMAIL.test(limpo(t)),
  // A normalização só apara e põe em minúscula: nunca joga informação fora.
  limpo: () => true,
  essencia: limpo,
  significativo: (c) => !/\s/.test(c),
  mensagem: "E-mail inválido. Use o formato nome@empresa.com.br.",
  inputMode: "email",
  autoComplete: "email",
  placeholder: "nome@empresa.com.br",
};
