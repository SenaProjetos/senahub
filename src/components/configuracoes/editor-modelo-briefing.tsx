"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileQuestion, Save } from "lucide-react";
import { salvarModeloBriefing } from "@/modules/inputs/modelo-actions";
import { SEM_OCULTOS, aplicarOcultos, type CampoTipo, type SecaoBriefing } from "@/modules/inputs/briefing-schema";
import { comOrigens, esquemaParaGravar, renomeiosDoRascunho } from "@/modules/inputs/modelo-editor";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { BriefingForm } from "@/components/inputs/briefing-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { EditorDeSecoes } from "./editor-secoes";

type Modelo = {
  id: string;
  nome: string;
  descricao: string | null;
  padrao: boolean;
  ativo: boolean;
  versao: number;
  esquemaValido: boolean;
  secoes: SecaoBriefing[];
};

function tiposDe(secoes: readonly SecaoBriefing[]): Map<string, CampoTipo> {
  return new Map(secoes.flatMap((s) => s.campos).map((c) => [c.chave, c.tipo]));
}

const instantaneo = (nome: string, descricao: string, secoes: readonly SecaoBriefing[]) => JSON.stringify({ nome, descricao, secoes });

/** Editor de um modelo de formulário: seções e perguntas em cartões, arrastar para ordenar, pré-visualização. */
export function EditorModeloBriefing({ modelo, catalogo }: { modelo: Modelo; catalogo: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [nome, setNome] = useState(modelo.nome);
  const [descricao, setDescricao] = useState(modelo.descricao ?? "");
  // Cada opção salva guarda de onde veio (`opcoesOrigem`): é o que permite migrar as respostas ao renomear.
  const [secoes, setSecoes] = useState<SecaoBriefing[]>(() => comOrigens(modelo.secoes));
  const [versao, setVersao] = useState(modelo.versao);
  const [salvo, setSalvo] = useState(() => ({
    foto: instantaneo(modelo.nome, modelo.descricao ?? "", comOrigens(modelo.secoes)),
    tipos: tiposDe(modelo.secoes),
  }));
  const [aba, setAba] = useState<"editar" | "previa">("editar");

  const sujo = instantaneo(nome, descricao, secoes) !== salvo.foto;

  // Fechar a aba com alteração pendente: o navegador pergunta.
  useEffect(() => {
    if (!sujo) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [sujo]);

  function salvar() {
    const esquema = esquemaParaGravar(secoes);
    const renomeios = renomeiosDoRascunho(secoes);
    start(async () => {
      try {
        // A validação usa o Zod: só carrega ao salvar, para não ir no carregamento da tela.
        const { validarEsquema } = await import("@/modules/inputs/modelo-schema");
        const v = validarEsquema(esquema);
        if (!v.ok) {
          toast.error(v.erro);
          return;
        }
        const r = await salvarModeloBriefing({ id: modelo.id, versao, nome, descricao, esquema, renomeios });
        if (r.ok) {
          setVersao(r.data.versao);
          // O que acabou de ser salvo vira a nova origem de cada opção.
          const novas = comOrigens(esquema);
          setSecoes(novas);
          setSalvo({ foto: instantaneo(nome, descricao, novas), tipos: tiposDe(novas) });
          toast.success(
            r.data.migradas > 0
              ? `Modelo salvo. ${r.data.migradas} resposta${r.data.migradas > 1 ? "s" : ""} já dada${r.data.migradas > 1 ? "s" : ""} acompanhou${r.data.migradas > 1 ? "ram" : ""} o novo texto das opções.`
              : "Modelo salvo.",
          );
          router.refresh();
        } else toast.error(r.error);
      } catch {
        toast.error("Não foi possível salvar. Verifique a conexão e tente de novo.");
      }
    });
  }

  const previa = useMemo(() => aplicarOcultos(secoes, SEM_OCULTOS), [secoes]);

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Editar modelo de formulário"
        descricao="Monte as perguntas do briefing do cliente, arraste para reordenar e salve."
        trilha={[
          { href: "/configuracoes", label: "Configurações" },
          { href: "/configuracoes/inputs/modelos", label: "Modelos de formulário" },
          { label: modelo.nome },
        ]}
        acoes={
          <Button size="sm" onClick={salvar} disabled={pending || !sujo}>
            <Save className="size-3.5" /> {pending ? "Salvando…" : "Salvar"}
          </Button>
        }
      />

      {!modelo.esquemaValido && (
        <p role="alert" className="rounded-sm border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          O formulário salvo neste modelo não pôde ser lido; os projetos que o usam mostram o formulário padrão do sistema. Monte as
          seções de novo e salve.
        </p>
      )}

      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="modelo-nome" className="text-xs">
              Nome do modelo
            </Label>
            <Input id="modelo-nome" value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="modelo-descricao" className="text-xs">
              Descrição (opcional)
            </Label>
            <Input id="modelo-descricao" value={descricao} maxLength={400} onChange={(e) => setDescricao(e.target.value)} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground sm:col-span-2">
            {modelo.padrao && <Badge>Padrão</Badge>}
            {!modelo.ativo && <Badge variant="outline">Arquivado</Badge>}
            <span>Versão {versao}</span>
            {sujo && <span className="font-medium text-warning-text">Alterações não salvas</span>}
          </div>
        </CardContent>
      </Card>

      <Tabs value={aba} onValueChange={(v) => setAba(v as "editar" | "previa")}>
        <TabsList aria-label="Modo do editor" activateOnFocus>
          <TabsTrigger value="editar">Editar</TabsTrigger>
          <TabsTrigger value="previa">Pré-visualizar</TabsTrigger>
        </TabsList>
        <TabsContent value="previa" className="mt-3 text-base">
        {previa.length === 0 ? (
          <EmptyState
            icon={FileQuestion}
            title={modelo.esquemaValido ? "Nenhuma pergunta ainda" : "Formulário ilegível"}
            description={
              modelo.esquemaValido
                ? "Adicione perguntas na aba Editar para ver como o cliente as enxerga."
                : "O formulário salvo não pôde ser lido. Monte as seções de novo na aba Editar e salve."
            }
            action={
              <Button size="sm" variant="outline" onClick={() => setAba("editar")}>
                Ir para o editor
              </Button>
            }
          />
        ) : (
          <Card>
            <CardContent className="pt-5">
            <p className="mb-4 rounded-sm bg-muted px-3 py-2 text-xs text-foreground">
              Pré-visualização: é assim que o cliente vê o formulário. Nada do que for digitado aqui é gravado. As seções
              condicionadas a uma disciplina aparecem todas; no projeto, só as das disciplinas dele.
            </p>
            <BriefingForm key={JSON.stringify(previa)} respostasIniciais={{}} secoes={previa} previa onSalvar={async () => ({ ok: true })} />
            </CardContent>
          </Card>
        )}
        </TabsContent>
        {/* Montado mesmo escondido: a pergunta aberta continua aberta ao voltar da pré-visualização. */}
        <TabsContent value="editar" className="mt-3 text-base" keepMounted>
        {/* Enquanto salva, o rascunho não muda: o que fosse editado agora seria sobrescrito pela versão salva. */}
        <fieldset disabled={pending} className="m-0 min-w-0 space-y-3 border-0 p-0">
          <EditorDeSecoes secoes={secoes} setSecoes={setSecoes} tiposSalvos={salvo.tipos} catalogo={catalogo} />
        </fieldset>
        </TabsContent>
      </Tabs>
    </div>
  );
}
