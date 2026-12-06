"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, Search } from "lucide-react";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { ConfigQrPrancha } from "@/modules/uploads/qr-prancha/config";
import { buscarPranchasParaTesteQr, salvarConfigQrPrancha, testarQrPrancha } from "@/modules/uploads/qr-prancha/actions";

type Prancha = { id: string; nome: string; projeto: string; revisao: string | null };
type ResultadoQr = "carimbado" | "sem_marcador" | "fora" | "erro";
type Teste = { id: string; qr: ResultadoQr } | { id: string; falha: string };

const RESULTADO: Record<ResultadoQr, string> = {
  carimbado: "Marcador encontrado: a cópia saiu com o QR.",
  sem_marcador: "Marcador não encontrado: a prancha sai sem QR. Confira o texto e a fonte do carimbo.",
  fora: "Este arquivo não leva QR: não é PDF, passa de 50 MB ou não é revisão de um documento (fora do ciclo de revisões).",
  erro: "Não foi possível carimbar este PDF (arquivo ilegível, protegido por senha ou lento demais). Ele sai sem QR.",
};

/** Configurações → QR na prancha: ligar, marcador, tamanho e teste com uma prancha real. */
export function QrPranchaView({ config }: { config: ConfigQrPrancha }) {
  const router = useRouter();
  const [ativo, setAtivo] = useState(config.ativo);
  const [marcador, setMarcador] = useState(config.marcador);
  const [tamanho, setTamanho] = useState(String(config.tamanhoMm));
  const [erros, setErros] = useState<Record<string, string[]>>({});
  const [salvando, startSalvar] = useTransition();

  const [busca, setBusca] = useState("");
  const [pranchas, setPranchas] = useState<Prancha[] | null>(null);
  const [teste, setTeste] = useState<Teste | null>(null);
  const [erroBusca, setErroBusca] = useState<string | null>(null);
  const [testando, startTestar] = useTransition();

  function salvar() {
    startSalvar(async () => {
      const r = await salvarConfigQrPrancha({ ativo, marcador, tamanhoMm: Number(tamanho) });
      if (r.ok) {
        setErros({});
        toast.success("Configuração salva.");
        router.refresh();
      } else {
        setErros(r.fieldErrors ?? {});
        toast.error(r.error);
      }
    });
  }

  function buscar() {
    setTeste(null);
    setErroBusca(null);
    startTestar(async () => {
      const r = await buscarPranchasParaTesteQr({ q: busca });
      if (r.ok) setPranchas(r.data);
      else {
        setPranchas(null);
        setErroBusca(r.error);
      }
    });
  }

  function testar(id: string) {
    startTestar(async () => {
      const r = await testarQrPrancha({ uploadId: id });
      setTeste(r.ok ? { id, qr: r.data.qr } : { id, falha: r.error });
    });
  }

  return (
    <div className="space-y-6">
      <CabecalhoPagina titulo="QR na prancha" descricao="QR no carimbo das pranchas liberadas para obra, com a revisão vigente." />

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">Funcionamento</CardTitle>
          <CardDescription>
            Ligado, toda prancha PDF liberada para obra que sai pelo portal, pelo link de arquivos ou pela página do QR
            leva o QR no lugar do marcador. O QR abre, sem login, a situação da folha e o PDF vigente. Desligado, nenhuma
            prancha sai com QR e os QRs já impressos param de abrir.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Switch id="qr-ativo" checked={ativo} disabled={salvando} onCheckedChange={(v: boolean) => setAtivo(v)} />
            <Label htmlFor="qr-ativo">{ativo ? "Ligado" : "Desligado"}</Label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="qr-marcador">Texto do marcador</Label>
              {/* campo-ok: marcador do carimbo, texto livre */}
              <Input
                id="qr-marcador"
                value={marcador}
                onChange={(e) => setMarcador(e.target.value)}
                aria-invalid={!!erros.marcador}
                aria-describedby={erros.marcador ? "qr-marcador-erro" : undefined}
              />
              {erros.marcador && (
                <p id="qr-marcador-erro" className="text-sm text-destructive">
                  {erros.marcador[0]}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qr-tamanho">Lado do QR (mm, de 15 a 40)</Label>
              {/* campo-ok: número inteiro de milímetros */}
              <Input
                id="qr-tamanho"
                type="number"
                min={15}
                max={40}
                step={1}
                value={tamanho}
                onChange={(e) => setTamanho(e.target.value)}
                aria-invalid={!!erros.tamanhoMm}
                aria-describedby={erros.tamanhoMm ? "qr-tamanho-erro" : undefined}
              />
              {erros.tamanhoMm && (
                <p id="qr-tamanho-erro" className="text-sm text-destructive">
                  {erros.tamanhoMm[0]}
                </p>
              )}
            </div>
          </div>
          <Button onClick={salvar} loading={salvando}>
            Salvar
          </Button>
        </CardContent>
      </Card>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">Como preparar o carimbo</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>Desenhe no carimbo um quadrado vazio de {tamanho || config.tamanhoMm} mm de lado.</li>
            <li>
              Escreva dentro dele, centrado e numa linha só, o texto <strong className="text-foreground">{marcador || config.marcador}</strong>.
            </li>
            <li>
              Use fonte TrueType, como Arial — <strong className="text-foreground">nunca SHX</strong>. Texto em SHX vira traço na
              plotagem e o sistema não acha o marcador.
            </li>
            <li>Sem o marcador, a prancha sai sem QR. Nada é desenhado na margem.</li>
          </ul>
        </CardContent>
      </Card>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">Testar com uma prancha</CardTitle>
          <CardDescription>Funciona com a função desligada. Usa a configuração salva.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              buscar();
            }}
          >
            {/* campo-ok: busca por nome de arquivo */}
            <Input className="min-w-0 flex-1" placeholder="Nome do PDF (ex.: 260029-EST)" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar prancha" />
            <Button type="submit" variant="outline" loading={testando}>
              <Search aria-hidden />
              Buscar
            </Button>
          </form>
          <div aria-live="polite" className="text-sm">
            {pranchas === null && !erroBusca && <p className="text-muted-foreground">Digite parte do nome do PDF e clique em Buscar.</p>}
            {erroBusca && <p className="text-destructive">{erroBusca}</p>}
            {pranchas?.length === 0 && (
              <p className="text-muted-foreground">Nenhum PDF com esse nome. Confira o código da prancha; a busca olha todos os PDFs enviados.</p>
            )}
          </div>
          {pranchas && pranchas.length > 0 && (
            <ul className="divide-y rounded-md border">
              {pranchas.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-2 p-2 text-sm">
                  <span className="min-w-0 flex-1 break-all">
                    <span className="text-muted-foreground">{p.projeto}</span> · {p.nome}
                    {p.revisao && <span className="text-muted-foreground"> · {p.revisao}</span>}
                  </span>
                  <Button size="sm" variant="outline" disabled={testando} onClick={() => testar(p.id)} aria-label={`Testar ${p.nome}`}>
                    Testar
                  </Button>
                  {teste?.id === p.id && (
                    <div className="basis-full space-y-1">
                      <p role="status" className={cn("text-sm", "falha" in teste && "text-destructive")}>
                        {"falha" in teste ? teste.falha : RESULTADO[teste.qr]}
                      </p>
                      {"qr" in teste && teste.qr === "carimbado" && (
                        <a
                          href={`/api/uploads/${p.id}/download?qr=1&teste=1&disposition=inline`}
                          target="_blank"
                          rel="noreferrer"
                          className={cn(buttonVariants({ variant: "link", size: "sm" }), "px-0")}
                        >
                          <ExternalLink aria-hidden />
                          Abrir cópia de teste <span className="sr-only">(abre em nova aba)</span>
                        </a>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
