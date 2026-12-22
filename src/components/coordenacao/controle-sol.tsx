"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Sun } from "lucide-react";
import { toast } from "sonner";
import type { ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import type { LocalizacaoDoProjeto } from "@/modules/coordenacao/queries";
import {
  diasDeReferencia,
  direcaoDoSol,
  forcaDoSol,
  instanteDe,
  posicaoDoSol,
  rotuloDaHora,
} from "@/modules/coordenacao/viewer/sol";
import { salvarLocalizacaoProjeto } from "@/modules/coordenacao/actions";
import { MapaLocalizacao } from "@/components/coordenacao/mapa-localizacao";
import { BuscaEndereco } from "@/components/mapa/busca-endereco";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";

/** Hoje (AAAA-MM-DD) e a hora de agora (quarto de hora, entre 5h e 19h), no horário de Brasília — o da tela. */
function agora(): { dia: string; hora: number } {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  const hora = Number(partes.hour) + Math.round(Number(partes.minute) / 15) / 4;
  return { dia: `${partes.year}-${partes.month}-${partes.day}`, hora: Math.min(Math.max(hora, 5), 19) };
}

/**
 * Insolação do visualizador 3D: o sol na posição real do projeto, num dia e hora (horário de Brasília). Sem localização
 * gravada, quem gerencia a coordenação informa (ou usa a do IFC); o cliente vê o aviso.
 */
export function ControleSol({
  engine,
  localizacao,
  editar,
  variante = "icone",
}: {
  engine: ViewerEngine | null;
  localizacao: LocalizacaoDoProjeto | null;
  /** Só na Compatibilização, para quem gerencia: grava a localização do projeto. */
  editar?: { projetoId: string; onSalva: (l: LocalizacaoDoProjeto) => void; endereco?: string | null };
  /** "icone" = botão quadrado da barra da Compatibilização; "texto" = botão do portal. */
  variante?: "icone" | "texto";
}) {
  const [ativo, setAtivo] = useState(false);
  const [{ dia, hora }, setMomento] = useState(agora);
  const [editando, setEditando] = useState(false);

  const posicao = useMemo(() => {
    const instante = instanteDe(dia, hora);
    return localizacao && instante ? posicaoDoSol(instante, localizacao.latitude, localizacao.longitude) : null;
  }, [dia, hora, localizacao]);

  useEffect(() => {
    if (!engine) return;
    if (!ativo || !posicao || !localizacao) {
      engine.definirSol(null);
      return;
    }
    engine.definirSol(direcaoDoSol(posicao, localizacao.norteGraus), forcaDoSol(posicao.elevacao));
    // O controle saiu da tela (ou vai mudar): o sol não fica preso numa hora sem ninguém para desligar.
    return () => engine.definirSol(null);
  }, [engine, ativo, posicao, localizacao]);

  const referencias = diasDeReferencia(Number(dia.slice(0, 4)) || new Date().getFullYear());
  // O nome contém o texto visível do botão do portal ("Sol").
  const rotulo = ativo ? "Sol: insolação ligada" : "Sol: insolação";

  return (
    <Popover>
      <PopoverTrigger
        render={
          variante === "icone" ? (
            <Button variant={ativo ? "default" : "secondary"} size="icon" aria-label={rotulo} title={rotulo} />
          ) : (
            <Button size="sm" variant={ativo ? "default" : "outline"} aria-label={rotulo} />
          )
        }
      >
        <Sun className="size-4" />
        {variante === "texto" && <span className="hidden sm:inline">Sol</span>}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-3">
        <p className="text-sm font-medium">Insolação</p>
        {!localizacao || editando ? (
          editar ? (
            <FormLocalizacao
              engine={engine}
              inicial={localizacao}
              projetoId={editar.projetoId}
              endereco={editar.endereco}
              onSalva={(l) => {
                editar.onSalva(l);
                setEditando(false);
                setAtivo(true);
              }}
              onCancelar={localizacao ? () => setEditando(false) : undefined}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Ainda não informaram onde fica o projeto, então o sol não pode ficar na posição real.
            </p>
          )
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="sol-real">Sol na posição real</Label>
              <Switch id="sol-real" checked={ativo} onCheckedChange={setAtivo} />
            </div>
            {!ativo && (
              <p id="sol-desligado" className="text-xs text-muted-foreground">
                Ligue a insolação para ajustar o dia e a hora.
              </p>
            )}
            <div className="space-y-1">
              <Label htmlFor="sol-dia">Dia</Label>
              <Input
                id="sol-dia"
                type="date"
                value={dia}
                onChange={(e) => e.target.value && setMomento((m) => ({ ...m, dia: e.target.value }))}
                disabled={!ativo}
                aria-describedby={ativo ? undefined : "sol-desligado"}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sol-hora">
                Hora: {rotuloDaHora(hora)} <span className="font-normal text-muted-foreground">(horário de Brasília)</span>
              </Label>
              <input
                id="sol-hora"
                type="range"
                min={5}
                max={19}
                step={0.25}
                value={hora}
                onChange={(e) => setMomento((m) => ({ ...m, hora: Number(e.target.value) }))}
                className="w-full accent-primary"
                disabled={!ativo}
                aria-valuetext={rotuloDaHora(hora)}
                aria-describedby={ativo ? undefined : "sol-desligado"}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" disabled={!ativo} onClick={() => setMomento({ dia: referencias.verao, hora: 12 })}>
                Verão (21/12)
              </Button>
              <Button size="sm" variant="outline" disabled={!ativo} onClick={() => setMomento({ dia: referencias.inverno, hora: 12 })}>
                Inverno (21/06)
              </Button>
              <Button size="sm" variant="outline" disabled={!ativo} onClick={() => setMomento(agora())}>
                Agora
              </Button>
            </div>
            {ativo && posicao && (
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {posicao.elevacao > 0
                  ? `Sol a ${Math.round(posicao.elevacao)}° de altura, vindo de ${Math.round(posicao.azimute)}° (a partir do norte).`
                  : "Sol abaixo do horizonte neste horário."}
              </p>
            )}
            {editar && (
              <Button size="sm" variant="link" className="h-auto px-0" onClick={() => setEditando(true)}>
                Corrigir a localização do projeto
              </Button>
            )}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

function FormLocalizacao({
  engine,
  inicial,
  projetoId,
  endereco,
  onSalva,
  onCancelar,
}: {
  engine: ViewerEngine | null;
  inicial: LocalizacaoDoProjeto | null;
  projetoId: string;
  endereco?: string | null;
  onSalva: (l: LocalizacaoDoProjeto) => void;
  onCancelar?: () => void;
}) {
  const [latitude, setLatitude] = useState(inicial ? String(inicial.latitude) : "");
  const [longitude, setLongitude] = useState(inicial ? String(inicial.longitude) : "");
  const [norte, setNorte] = useState(inicial ? String(inicial.norteGraus) : "0");
  const [pending, start] = useTransition();
  const [buscandoIfc, setBuscandoIfc] = useState(false);
  // Muda quando a posição vem de fora do mapa (IFC): o mapa volta a se centrar nela.
  const [versaoMapa, setVersaoMapa] = useState(0);

  const numero = (texto: string) => Number(texto.replace(",", "."));
  const noMapa = (texto: string) => (texto.trim() && Number.isFinite(numero(texto)) ? numero(texto) : null);

  async function usarDoIfc() {
    if (!engine) return;
    setBuscandoIfc(true);
    try {
      const l = await engine.localizacaoDoIfc();
      if (!l) {
        toast.info("Os modelos abertos não trazem a localização (IfcSite) — informe à mão.");
        return;
      }
      setLatitude(l.latitude.toFixed(6));
      setLongitude(l.longitude.toFixed(6));
      setVersaoMapa((v) => v + 1);
    } finally {
      setBuscandoIfc(false);
    }
  }

  function salvar() {
    const dados = { projetoId, latitude: numero(latitude), longitude: numero(longitude), norteGraus: numero(norte) };
    if (![dados.latitude, dados.longitude, dados.norteGraus].every(Number.isFinite) || !latitude.trim() || !longitude.trim()) {
      toast.error("Informe latitude, longitude e o ângulo do norte em números (ex.: -23.55).");
      return;
    }
    start(async () => {
      const r = await salvarLocalizacaoProjeto(dados);
      if (r.ok) {
        toast.success("Localização do projeto salva.");
        onSalva(r.data);
      } else {
        toast.error(r.error);
      }
    });
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Onde fica o projeto, em graus decimais (São Paulo: −23,55 e −46,63). O norte é o ângulo, no sentido horário, do
        eixo Y do modelo até o norte verdadeiro (o &quot;norte verdadeiro&quot; do Revit); 0 se o modelo já aponta para o
        norte. Ou clique no lote no mapa.
      </p>
      <BuscaEndereco
        enderecoInicial={endereco}
        dicaAoEscolher="clique no lote para acertar o ponto."
        onEscolher={(r) => {
          setLatitude(r.latitude.toFixed(6));
          setLongitude(r.longitude.toFixed(6));
          setVersaoMapa((v) => v + 1);
        }}
      />
      <MapaLocalizacao
        key={versaoMapa}
        latitude={noMapa(latitude)}
        longitude={noMapa(longitude)}
        onEscolher={(lat, lon) => {
          setLatitude(String(lat));
          setLongitude(String(lon));
        }}
      />
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor="loc-lat">Latitude</Label>
          <Input id="loc-lat" inputMode="decimal" value={latitude} onChange={(e) => setLatitude(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="loc-lon">Longitude</Label>
          <Input id="loc-lon" inputMode="decimal" value={longitude} onChange={(e) => setLongitude(e.target.value)} />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="loc-norte">Ângulo do norte (graus)</Label>
        <Input id="loc-norte" inputMode="decimal" value={norte} onChange={(e) => setNorte(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" onClick={salvar} disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => void usarDoIfc()} disabled={!engine || buscandoIfc}>
          {buscandoIfc ? "Procurando…" : "Usar a do IFC"}
        </Button>
        {onCancelar && (
          <Button size="sm" variant="ghost" onClick={onCancelar} disabled={pending}>
            Cancelar
          </Button>
        )}
      </div>
    </div>
  );
}
