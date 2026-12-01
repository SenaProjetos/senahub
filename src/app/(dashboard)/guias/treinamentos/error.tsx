"use client";

import { ErrorBoundaryCard } from "@/components/shell/error-boundary-card";

/** Treinamentos e Engajamento: falha de leitura mostra o cartão com "Tentar de novo" em vez de derrubar a página. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorBoundaryCard error={error} reset={reset} />;
}
