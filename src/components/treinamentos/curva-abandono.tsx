/**
 * "Onde o pessoal para": uma barra horizontal por faixa (capítulo ou décimo do vídeo) com o % de quem abriu que tocou
 * aquela faixa. Uma série só, um tom (magnitude), sem legenda — o título nomeia. O número fica em texto ao lado de cada
 * barra, então a cor nunca é o único sinal e a tabela já está na tela.
 */
export function CurvaAbandono({ curva }: { curva: { rotulo: string; percentual: number }[] }) {
  if (curva.length === 0) {
    return <p className="text-sm text-muted-foreground">A curva aparece quando o vídeo tiver a duração cadastrada.</p>;
  }
  return (
    <figure className="space-y-2">
      <figcaption className="text-sm font-semibold">Onde o pessoal para</figcaption>
      <p className="text-xs text-muted-foreground">% de quem abriu o vídeo que assistiu a cada trecho.</p>
      <ul className="space-y-1.5">
        {curva.map((c, i) => (
          <li
            key={`${i}-${c.rotulo}`}
            className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_3rem] items-center gap-3 text-sm"
            title={`${c.rotulo}: ${c.percentual}%`}
          >
            <span className="truncate text-muted-foreground">{c.rotulo}</span>
            <span className="h-2.5 rounded-sm bg-muted" aria-hidden>
              <span className="block h-full rounded-r-sm bg-primary" style={{ width: `${c.percentual}%` }} />
            </span>
            <span className="text-right tabular-nums">{c.percentual}%</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
