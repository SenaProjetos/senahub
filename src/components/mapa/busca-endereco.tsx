"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buscarEnderecoAction } from "@/modules/coordenacao/busca-endereco/actions";
import type { PrecisaoEndereco, ResultadoEndereco } from "@/modules/coordenacao/busca-endereco/regras";

const TEXTO_PRECISAO: Record<PrecisaoEndereco, string> = {
  numero: "no número",
  rua: "na rua",
  bairro: "no bairro",
  cidade: "na cidade",
  aproximada: "aproximado",
};

/**
 * Busca por endereço ou CEP no OpenStreetMap (pelo servidor). Só busca no Enter ou no botão — o serviço proíbe
 * autocompletar. Escolher um resultado só entrega o ponto a quem chamou (que preenche os campos); nada é gravado aqui.
 */
export function BuscaEndereco({
  enderecoInicial,
  desabilitado,
  dicaAoEscolher,
  onEscolher,
}: {
  enderecoInicial?: string | null;
  desabilitado?: boolean;
  /** O que a pessoa deve fazer depois de escolher (ex.: "arraste o prédio para o lugar certo"). */
  dicaAoEscolher: string;
  onEscolher: (r: ResultadoEndereco) => void;
}) {
  const id = useId();
  const [texto, setTexto] = useState(enderecoInicial?.trim() ?? "");
  const [resultados, setResultados] = useState<ResultadoEndereco[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [escolhido, setEscolhido] = useState<ResultadoEndereco | null>(null);
  const [pending, start] = useTransition();
  // Escolher fecha a lista (o botão focado some): o foco vai para a mensagem do ponto escolhido.
  const mensagem = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (escolhido) mensagem.current?.focus();
  }, [escolhido]);

  const buscar = () =>
    start(async () => {
      setErro(null);
      setEscolhido(null);
      const r = await buscarEnderecoAction({ texto });
      if (!r.ok) {
        setResultados(null);
        setErro(r.error);
        return;
      }
      setResultados(r.data);
      if (r.data.length === 0) setErro("Nenhum endereço encontrado. Tente só a rua e a cidade, ou o CEP.");
    });

  const escolher = (r: ResultadoEndereco) => {
    setEscolhido(r);
    setResultados(null);
    onEscolher(r);
  };

  return (
    <div className="space-y-2">
      <form
        className="flex gap-2"
        aria-busy={pending}
        onSubmit={(e) => {
          e.preventDefault();
          if (!desabilitado && !pending) buscar();
        }}
      >
        <label htmlFor={id} className="sr-only">
          Endereço ou CEP da obra
        </label>
        <Input
          id={id}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Endereço ou CEP da obra"
          disabled={desabilitado}
          autoComplete="off"
          aria-describedby={`${id}-dica`}
          className="min-w-0 flex-1"
        />
        <Button type="submit" size="sm" variant="outline" disabled={desabilitado || pending || texto.trim().length < 3}>
          <Search aria-hidden className="mr-1.5 size-4" />
          {pending ? "Buscando…" : "Buscar"}
        </Button>
      </form>

      <p id={`${id}-dica`} className="sr-only">
        Digite pelo menos 3 letras e tecle Enter. A busca não completa enquanto digita.
      </p>
      <div aria-live="polite" className="space-y-2">
        {pending && <p className="sr-only">Buscando endereço…</p>}
        {erro && <p className="text-xs text-muted-foreground">{erro}</p>}
        {resultados && resultados.length > 0 && (
          <ul className="divide-y rounded-md border" aria-label="Endereços encontrados">
            {resultados.map((r) => (
              <li key={`${r.latitude},${r.longitude}`}>
                <button
                  type="button"
                  onClick={() => escolher(r)}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span className="block">{r.rotulo}</span>
                  <span className="block text-xs text-muted-foreground">Ponto {TEXTO_PRECISAO[r.precisao]}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {escolhido && (
          <p ref={mensagem} tabIndex={-1} className="text-xs text-muted-foreground outline-none">
            {escolhido.precisao === "numero"
              ? `Ponto no número do endereço. Confira no mapa: ${dicaAoEscolher}`
              : `Ponto aproximado (${TEXTO_PRECISAO[escolhido.precisao]}). Confira no mapa: ${dicaAoEscolher}`}
          </p>
        )}
        {(resultados || escolhido) && (
          <p className="text-xs text-muted-foreground">Busca: © colaboradores do OpenStreetMap (Nominatim).</p>
        )}
      </div>
    </div>
  );
}
