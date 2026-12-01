"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SETORES_GUIA } from "@/lib/guias";
import { useFieldErrors } from "@/lib/use-field-errors";
import { criarVideoAction, editarVideoAction, previaVideoYoutubeAction } from "@/modules/treinamentos/actions";
import { capitulosParaTexto, formatarTempo, lerCapitulos } from "@/modules/treinamentos/capitulos";
import type { LinhaGestao } from "@/modules/treinamentos/queries";
import { MOTIVO_LINK_COM_VISUALIZACAO } from "@/modules/treinamentos/acoes";
import { linkConfere, tituloDepoisDaPrevia } from "@/modules/treinamentos/formulario";
import { extrairIdDoYoutube, linkNoYoutube, MOTIVO_LINK_INVALIDO } from "@/modules/treinamentos/youtube";

import { PlayerYoutube } from "./player-youtube";

const IDS = {
  link: "video-link",
  titulo: "video-titulo",
  descricao: "video-descricao",
  setor: "video-setor",
  disciplinaCatalogoId: "video-disciplina",
  capitulosTexto: "video-capitulos",
} as const;

const SEM_DISCIPLINA = "__nenhuma";
const SEM_CONSULTA = "Não foi possível consultar o YouTube. Tente de novo.";
const SEM_CONEXAO = "Não foi possível salvar. Confira a conexão e tente de novo.";
const classeTexto =
  "w-full rounded-md border bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive";

/** Cadastro e edição de um vídeo: cola o link, confere na prévia do player, escolhe setor/disciplina e capítulos. */
export function VideoDialog({
  video,
  disciplinas,
  onFechar,
  onEditarExistente,
}: {
  video: LinhaGestao | null;
  disciplinas: { id: string; nome: string }[];
  onFechar(): void;
  onEditarExistente(id: string): void;
}) {
  const [link, setLink] = useState(video ? linkNoYoutube(video.youtubeId) : "");
  const [youtubeId, setYoutubeId] = useState<string | null>(video?.youtubeId ?? null);
  const [titulo, setTitulo] = useState(video?.titulo ?? "");
  const [descricao, setDescricao] = useState(video?.descricao ?? "");
  const [setor, setSetor] = useState(video?.setor ?? "");
  const [disciplinaId, setDisciplinaId] = useState<string | null>(video?.disciplinaCatalogoId ?? null);
  const [duracaoSeg, setDuracaoSeg] = useState<number | null>(video?.duracaoSeg ?? null);
  const [capitulosTexto, setCapitulosTexto] = useState(video ? capitulosParaTexto(video.capitulos) : "");
  const [publicar, setPublicar] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erroPlayer, setErroPlayer] = useState<string | null>(null);
  const [existenteId, setExistenteId] = useState<string | null>(null);
  const [consultando, startConsulta] = useTransition();
  const [salvando, startSalvar] = useTransition();
  const fe = useFieldErrors(IDS);
  // Resposta de um link que já não é o do campo é descartada; o título preenchido sozinho pode ser trocado.
  const ultimoPedido = useRef<string | null>(null);
  const tituloAutomatico = useRef<string | null>(null);
  // A disciplina arquivada que o vídeo já tem continua na lista, senão o campo abriria vazio.
  const opcoes = video?.disciplina && !disciplinas.some((d) => d.id === video.disciplina!.id) ? [...disciplinas, video.disciplina] : disciplinas;

  const capitulos = useMemo(() => lerCapitulos(capitulosTexto, duracaoSeg), [capitulosTexto, duracaoSeg]);
  const bloqueado = salvando || consultando || existenteId !== null;

  function conferirLink() {
    const id = extrairIdDoYoutube(link);
    if (!id) {
      if (link.trim()) fe.marcar("link", MOTIVO_LINK_INVALIDO);
      return;
    }
    fe.marcar("link");
    if (id === youtubeId && (aviso !== null || titulo)) return;
    setYoutubeId(id);
    setErroPlayer(null);
    setDuracaoSeg(id === video?.youtubeId ? video.duracaoSeg : null);
    ultimoPedido.current = id;
    startConsulta(async () => {
      const r = await previaVideoYoutubeAction({ link }).catch(() => null);
      if (ultimoPedido.current !== id) return;
      if (!r) {
        setYoutubeId(null); // sem resposta: sair do campo de novo repete a consulta
        fe.marcar("link", SEM_CONSULTA);
        return;
      }
      if (!r.ok) {
        fe.marcar("link", r.error);
        return;
      }
      const outro = r.data.existenteId && r.data.existenteId !== video?.id ? r.data.existenteId : null;
      setExistenteId(outro);
      // O próprio vídeo em edição não é "já no catálogo".
      setAviso(outro ? r.data.aviso : r.data.existenteId ? null : r.data.aviso);
      const anterior = tituloAutomatico.current;
      tituloAutomatico.current = r.data.titulo;
      setTitulo((atual) => tituloDepoisDaPrevia(atual, r.data.titulo, anterior));
    });
  }

  function salvar() {
    if (!youtubeId || !linkConfere(link, youtubeId)) return fe.definir("link", MOTIVO_LINK_INVALIDO);
    if (!capitulos.ok) return fe.definir("capitulosTexto", capitulos.erro);
    const campos = {
      youtubeId,
      titulo,
      descricao: descricao || null,
      setor,
      disciplinaCatalogoId: disciplinaId,
      duracaoSeg,
      capitulosTexto,
    };
    startSalvar(async () => {
      const r = await (video
        ? editarVideoAction({ ...campos, id: video.id, versao: video.versao })
        : criarVideoAction({ ...campos, publicar })
      ).catch(() => null);
      if (!r) {
        toast.error(SEM_CONEXAO);
        return;
      }
      if (r.ok) {
        toast.success(video ? "Vídeo salvo." : publicar ? "Vídeo cadastrado e publicado." : "Vídeo cadastrado como rascunho.");
        onFechar();
      } else if (!fe.registrar(r)) toast.error(r.error);
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !salvando && onFechar()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{video ? "Editar vídeo" : "Novo vídeo"}</DialogTitle>
          <DialogDescription>Vídeo não listado do YouTube, com “Permitir incorporação” ativado.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={IDS.link}>Link do YouTube</Label>
            <Input
              {...fe.campo("link")}
              value={link}
              onChange={(e) => {
                setLink(e.target.value);
                setExistenteId(null);
              }}
              onBlur={conferirLink}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), conferirLink())}
              placeholder="https://youtu.be/…"
              autoComplete="off"
              disabled={video?.temVisualizacao}
            />
            {video?.temVisualizacao && <p className="text-xs text-muted-foreground">{MOTIVO_LINK_COM_VISUALIZACAO}</p>}
            <FieldError campo={IDS.link} mensagem={fe.erros.link} />
            {consultando && (
              <p role="status" className="text-xs text-muted-foreground">
                Consultando o YouTube…
              </p>
            )}
            {existenteId ? (
              <p role="status" className="flex flex-wrap items-center gap-2 text-xs text-warning-text">
                <AlertTriangle className="size-3.5" aria-hidden /> {aviso}
                <Button type="button" size="sm" variant="link" className="h-auto p-0 text-xs" onClick={() => onEditarExistente(existenteId)}>
                  Editar o vídeo cadastrado
                </Button>
              </p>
            ) : aviso ? (
              <p role="status" className="flex items-start gap-1.5 text-xs text-warning-text">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {aviso}
              </p>
            ) : null}
          </div>

          {youtubeId && (
            <div className="space-y-1.5">
              <PlayerYoutube
                key={youtubeId}
                youtubeId={youtubeId}
                titulo={titulo || "prévia"}
                autoCarregar
                onDuracao={setDuracaoSeg}
                onErro={setErroPlayer}
              />
              {erroPlayer ? (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {erroPlayer}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Prévia do player.{duracaoSeg ? ` Duração: ${formatarTempo(duracaoSeg)}.` : " A duração aparece quando o player carrega."}
                </p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={IDS.setor}>Setor</Label>
              <Select value={setor || null} onValueChange={(v) => setSetor(v ?? "")}>
                <SelectTrigger
                  id={IDS.setor}
                  className="w-full"
                  aria-invalid={!!fe.erros.setor || undefined}
                  aria-describedby={fe.erros.setor ? `${IDS.setor}-erro` : undefined}
                >
                  <SelectValue placeholder="Escolha o setor" />
                </SelectTrigger>
                <SelectContent>
                  {SETORES_GUIA.map((s) => (
                    <SelectItem key={s.chave} value={s.chave}>
                      {s.titulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError campo={IDS.setor} mensagem={fe.erros.setor} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={IDS.disciplinaCatalogoId}>Disciplina (opcional)</Label>
              <Select value={disciplinaId ?? SEM_DISCIPLINA} onValueChange={(v) => setDisciplinaId(!v || v === SEM_DISCIPLINA ? null : v)}>
                <SelectTrigger id={IDS.disciplinaCatalogoId} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_DISCIPLINA}>Nenhuma</SelectItem>
                  {opcoes.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError campo={IDS.disciplinaCatalogoId} mensagem={fe.erros.disciplinaCatalogoId} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={IDS.titulo}>Título</Label>
            <Input {...fe.campo("titulo")} value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={150} />
            <FieldError campo={IDS.titulo} mensagem={fe.erros.titulo} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={IDS.descricao}>Descrição (opcional)</Label>
            <textarea {...fe.campo("descricao")} value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={3} maxLength={2000} className={classeTexto} />
            <FieldError campo={IDS.descricao} mensagem={fe.erros.descricao} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={IDS.capitulosTexto}>Capítulos (opcional)</Label>
            <textarea
              {...fe.campo("capitulosTexto")}
              aria-invalid={!capitulos.ok || !!fe.erros.capitulosTexto || undefined}
              aria-describedby={!capitulos.ok ? "video-capitulos-ao-vivo" : fe.campo("capitulosTexto")["aria-describedby"]}
              value={capitulosTexto}
              onChange={(e) => {
                setCapitulosTexto(e.target.value);
                fe.limpar("capitulosTexto");
              }}
              rows={5}
              placeholder={"0:00 Abertura\n1:20 Onde fica\n3:45 Como preencher"}
              className={`${classeTexto} font-mono`}
            />
            {capitulos.ok ? (
              <p className="text-xs text-muted-foreground">
                Um por linha, como na descrição do YouTube (pode colar a descrição inteira).
                {capitulos.capitulos.length > 0 && ` ${capitulos.capitulos.length} ${capitulos.capitulos.length === 1 ? "capítulo" : "capítulos"}.`}
              </p>
            ) : (
              <p id="video-capitulos-ao-vivo" role="alert" className="text-xs text-destructive">
                {capitulos.erro}
              </p>
            )}
            <FieldError campo={IDS.capitulosTexto} mensagem={capitulos.ok ? fe.erros.capitulosTexto : undefined} />
          </div>

          {!video && (
            <label className="flex items-center gap-3 text-sm">
              <Switch checked={publicar} onCheckedChange={setPublicar} />
              Publicar agora (sem isso, o vídeo fica como rascunho e só quem gerencia vê)
            </label>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={bloqueado}>
            {salvando ? "Salvando…" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
