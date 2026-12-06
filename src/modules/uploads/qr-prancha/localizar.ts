import type { ItemTextoPdf } from "@/lib/ler-texto-pdf";

/**
 * Onde está o marcador do QR no carimbo (spec §6.3). PURO.
 * Os itens vêm de `itensTextoDoPdf`: `x`/`y` = origem da linha de base no espaço de usuário do PDF (o mesmo
 * em que o `pdf-lib` desenha), `w` na direção do texto e `h` perpendicular a ela, girados por `giro`.
 */
export type Marcador = { pagina: number; centro: { x: number; y: number } };

export function normalizarMarcador(s: string): string {
  return s.replace(/\s+/g, "").toUpperCase();
}

export function marcadoresNoPdf(itens: readonly ItemTextoPdf[], marcador: string): Marcador[] {
  const alvo = normalizarMarcador(marcador);
  if (!alvo) return [];
  return itens
    .filter((it) => normalizarMarcador(it.str) === alvo)
    .map((it) => {
      const rad = ((it.giro ?? 0) * Math.PI) / 180;
      const dx = it.w / 2;
      const dy = it.h / 2;
      return {
        pagina: it.pagina,
        centro: { x: it.x + dx * Math.cos(rad) - dy * Math.sin(rad), y: it.y + dx * Math.sin(rad) + dy * Math.cos(rad) },
      };
    });
}
