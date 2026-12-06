# Vinheta de abertura dos vídeos do SenaHub

Vinheta de 8,8 s em 1920×1080 a 60 fps. Começa no logo da Sena. O "sena" volta para dentro do símbolo. O símbolo vira o do
SenaHub com a mesma animação do carregamento do sistema (`LogoLoader`). Depois o "sena hub" abre ao lado e, se você passar
um título, ele aparece embaixo.

O encerramento (`--encerramento`, 8,4 s, sem título) faz o caminho de volta: começa no logo do SenaHub, o símbolo vira o
da Sena e termina no logo completo da Sena.

Os desenhos vêm de `public/MARCA` e de `src/components/ui/logo-loader.tsx`. Se a marca mudar, rode o script de novo.

## Gerar

Rode na raiz do repositório:

```bash
node docs/videos/intro/gerar-intro.mjs --video                    # saida/intro-claro.mp4
node docs/videos/intro/gerar-intro.mjs --video --tema escuro      # saida/intro-escuro.mp4
node docs/videos/intro/gerar-intro.mjs --video --tema escuro --titulo "Planejamento e cronograma" --subtitulo "Episódio 3"
node docs/videos/intro/gerar-intro.mjs --video --encerramento     # saida/encerramento-claro.mp4
node docs/videos/intro/gerar-intro.mjs --video --encerramento --tema escuro
```

- `--sem-saida`: o logo não esmaece no fim. Use quando a transição for feita no editor de vídeo.
- `--fps 30` deixa a geração mais rápida. Com 60 fps, cada vídeo leva de 3 a 6 minutos.
- Precisa do Chrome (ou defina `CHROME_PATH`) e do ffmpeg no PATH (ou defina `FFMPEG_PATH`).
- Os MP4 ficam em `saida/`, que o git ignora.

## Ver no navegador

Sem `--video`, o script gera só o `intro.html`. Abra esse arquivo no navegador. Clique ou aperte espaço para repetir. Para
testar o tema e o título, use a URL: `intro.html?tema=escuro&titulo=Financeiro&subtitulo=Episódio%202`. Para ver o encerramento, use `intro.html?modo=fim`.

O vídeo não tem som. Coloque a trilha na edição.
