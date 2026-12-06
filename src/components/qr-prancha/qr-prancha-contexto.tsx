"use client";

import { createContext, useContext } from "react";

/**
 * "QR na prancha está ligado?" para o menu dos documentos ("Baixar com QR"), sem passar a flag por toda a
 * cadeia de componentes da tela de arquivos. Fora do provider = desligado.
 */
const QrPranchaContexto = createContext(false);

export function QrPranchaProvider({ ativo, children }: { ativo: boolean; children: React.ReactNode }) {
  return <QrPranchaContexto.Provider value={ativo}>{children}</QrPranchaContexto.Provider>;
}

export function useQrPranchaAtivo(): boolean {
  return useContext(QrPranchaContexto);
}
