"use client";

import { Component, type ReactNode } from "react";

/**
 * Limite de erro para um pedaço carregado sob demanda (`next/dynamic`) que mora no layout. Se o
 * pedaço de código não chega (aba aberta antes de um deploy, rede caída), o erro sobe no render;
 * sem este limite ele passaria dos `error.tsx` das páginas e trocaria a tela inteira pelo erro.
 * Aqui só o pedaço some (ou vira `fallback`), e `onErro` avisa a pessoa.
 */
type Props = { children: ReactNode; fallback?: ReactNode; onErro?: () => void };

export class LimiteCarga extends Component<Props, { erro: boolean }> {
  state = { erro: false };

  static getDerivedStateFromError() {
    return { erro: true };
  }

  componentDidCatch(error: unknown) {
    console.error("[limite-carga]", error);
    this.props.onErro?.();
  }

  render() {
    return this.state.erro ? (this.props.fallback ?? null) : this.props.children;
  }
}
