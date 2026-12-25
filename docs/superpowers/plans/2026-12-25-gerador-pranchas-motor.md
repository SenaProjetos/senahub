# Gerador de pranchas: servidor e motor (plano 1 de 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** um programa de linha de comando que recebe o backup do TQS e um JSON de escolhas e devolve as pranchas de formas, locação, cortes e
quadros em DXF, DWG, PDF e prévia SVG, com as validações, conferido nos cinco edifícios de teste.

**Architecture:** pacote Python em `servicos/pranchas/`. O leitor roda no Python com o pacote do TQS e só grava JSON cru; o resto roda num
ambiente próprio, sem TQS, e trabalha sobre o modelo neutro. Cada prancha é um conjunto de vistas.

**Tech Stack:** Python 3.13, `ezdxf` 1.4.5, `shapely` 2.2.0, `numpy` 2.5.3, `matplotlib` 3.11.2, `reportlab`, `pypdf`, `pytest`; ODA File
Converter; `tar.exe` do Windows.

**Spec:** `docs/superpowers/specs/2026-12-25-gerador-pranchas-formas-design.md` (aprovada em 2026-12-25)

## Por que são dois planos

Este cobre as etapas 0 e 1 da spec (§13). O **plano 2** cobre as etapas 2 a 4: tabelas, aba Pranchas, fila, permissões, aprovação com entrada em
Documentos e biblioteca. Ele é escrito quando este terminar, porque depende de duas respostas que só saem daqui: se o TQS lê no
servidor e se o engenheiro aprova os desenhos. Os formatos JSON deste plano são o contrato que o plano 2 usa.

## Global Constraints

- Originais em `C:\TQS` e `D:\TQS` só são lidos para copiar. Nunca chamar `Save` nem `OpenModel` do TQS.
- Sem IA e sem rede. Mesmos dados, mesmas entidades, na mesma ordem.
- Unidades: desenho em cm, níveis em m no texto, papel em mm.
- Folhas: A1 841×594, A1L 1189×594, A0 1189×841; margem esquerda 25 mm, demais 10 mm.
- Ordem: A1 1:50, A1 1:75, A1L 1:50, A1L 1:75, A0 1:50, A0 1:75, 1:100 na menor folha que couber, trechos.
- Textos de 1,8 a 2,8 mm no papel; títulos de desenho 3,5 mm. CTB `SENA-ESTRUTURAL.ctb`. Marcador `QR-SENAHUB` no carimbo.
- Nenhum valor de obra no código (nome de elemento, coordenada, fck, cobrimento).
- Versões do TQS testadas: 23.4 e 24.1. Outra versão bloqueia.
- Identificadores em inglês ou no português já usado no módulo; mensagens ao usuário em pt-BR. Erro para o usuário é frase nossa; detalhe técnico vai para stderr.
- Commit só com autorização do dono, que vale se ele a der ao escolher a execução. Adicionar arquivos um a um, nunca `git add -A`: há arquivos de outra sessão na árvore.
- `npm run lint`, `npm test` e `npm run build` não podem passar a depender de Python.

## Review Focus

1. Dois elementos de mesmo nome no mesmo pavimento, em lugares diferentes: os dois são desenhados e contados. (Tarefa 4)
2. Pavimento sem laje, sem viga ou só com patamar: gera ou avisa, nunca quebra. (Tarefa 8)
3. Backup com o edifício dentro de outra pasta, ou um edifício dentro de outro, nomes com acento e caminhos longos. (Tarefa 2)
4. Nome de projeto ou endereço maior que o campo do carimbo: o texto encolhe e continua legível para o SENAHub. (Tarefa 6)
5. Listagem com número colado, linha continuada por `-` ou seção ausente: vira "não lido", nunca um valor errado. (Tarefa 3)

## Material de partida

Em `docs/superpowers/plans/anexos/2026-12-25-gerador-pranchas/`:

| Arquivo | O que aproveitar |
| --- | --- |
| `teste-ler.py` | leitura oficial do `.E3D`, com arcos |
| `teste-planta.py` | plantas sem posição digitada: leitura do `.LDF`, cadeias de cotas, rótulos por custo, escolha de escala |
| `prototipo-lib.py` | folha, carimbo, layers, tabelas, estilos de cota |
| `prototipo-plan.py` | convenções da planta, marca de corte, raios |
| `prototipo-secs.py` | corte (`section`, `draw_section`) e leitura das sapatas |
| `prototipo-rn.py`, `prototipo-qa.py` | PDF pelo matplotlib, comparação de vértices |

São scripts de teste: copiar a regra, não a estrutura. Carimbo, layers e CTB estão em `padrao/` dentro de `D:\DOWNLOADS\gerador-formas-tqs.zip`; as
folhas entregues, em `D:\DOWNLOADS\260050-FORMAS`.

## Estrutura de arquivos

```
servicos/pranchas/
  README.md  requirements.txt  requirements-dev.txt  pytest.ini
  leitor/ler_e3d.py          roda no Python do TQS; só biblioteca padrão + TQS
  leitor/sondar.py           teste do servidor
  pranchas/__main__.py       linha de comando
  pranchas/modelo.py         modelo neutro e JSON
  pranchas/extracao.py       listar e extrair o backup
  pranchas/listagens.py      LDF, LST, GREFOR, S0001, XML
  pranchas/montagem.py       cru + listagens → Modelo
  pranchas/validacao.py      alertas do modelo
  pranchas/geometria.py      funções de shapely compartilhadas
  pranchas/folhas.py         folha, escala, trechos
  pranchas/papel.py          classe Prancha: moldura, carimbo, primitivas
  pranchas/exportar.py       DXF, DWG, PDF com texto, SVG
  pranchas/plano.py          escolhas do engenheiro
  pranchas/composicao.py     que pranchas existem e o que vai em cada uma
  pranchas/conferencia.py    modelo × desenho
  pranchas/vistas/           planta.py cotas.py rotulos.py locacao.py corte.py quadros.py textos.py mapa_chave.py
  padrao/2027-1/             carimbo.dxf layers.dxf SENA-ESTRUTURAL.ctb notas.json
  testes/                    um arquivo por módulo; fabrica.py monta modelos sintéticos
scripts/verificar-pdf-prancha.ts   confere o PDF com os leitores reais do SENAHub
```

---

### Task 1: Pacote, modelo neutro e cópias de teste

**Files:** Create `servicos/pranchas/{README.md,requirements.txt,requirements-dev.txt,pytest.ini}`, `pranchas/modelo.py`, `testes/fabrica.py`, `testes/test_modelo.py`; Modify `package.json`, `.gitignore`

**Interfaces — Produces** (`pranchas/modelo.py`, dataclasses; comprimentos em cm):

```python
FORMATO = 1
Ponto = tuple[float, float]
@dataclass class Pavimento: nome: str; ordem: int; nivel: float; repeticoes: int = 1
@dataclass class Solido: faces: list[list[tuple[float, float, float]]]; extrusao: float | None  # None = sólido por faces
@dataclass class Secao: forma: str; medidas: tuple[float, ...]     # "R" (b, h), "C" (d,), "L"/"U"/"P" (…)
@dataclass class DadosLaje: h: float; nervurada: bool; capa: float | None; angulo: float | None
@dataclass class Elemento:
    id: str; tipo: str; nome: str; pavimento: str
    contorno: list[Ponto]; vazios: list[list[Ponto]]; z0: float; z1: float; solidos: list[Solido]
    secoes: list[Secao]; laje: DadosLaje | None
@dataclass class Material: fck: float | None; cobrimento: float | None; origem: str
@dataclass class Modelo:
    formato: int; edificio: str; versao_tqs: str; processado_em: str
    pavimentos: list[Pavimento]; elementos: list[Elemento]; materiais: dict[str, Material]
def gravar(m: Modelo, caminho: Path) -> str      # devolve o SHA-256 do JSON
def abrir(caminho: Path) -> Modelo               # formato diferente de FORMATO → ErroMostravel
class ErroMostravel(Exception)
```

`tipo` ∈ `pilar viga laje sapata bloco estaca escada rampa outro`. `id` = `tipo:pavimento:nome`, com `#2`, `#3` quando repete, em ordem de centro (x, depois y).

- [ ] **1.** Criar o ambiente em `servicos/pranchas/.venv` (ignorado pelo git) com as versões do cabeçalho; fixar também `reportlab`, `pypdf` e `pytest`. Script npm: `"pranchas:test": "servicos\\pranchas\\.venv\\Scripts\\python.exe -m pytest servicos/pranchas"`.
- [ ] **2.** Copiar os cinco edifícios da tabela do §12 da spec para `C:\SENA_ADM\pranchas-modelos-teste\{2501,2579,418,lote39,joao-aldeia}` e, junto, `418.rar` e `418.TQS`. Conferir o início do MD5 de cada `.E3D` contra a tabela. A pasta é lida da variável `PRANCHAS_MODELOS`; testes marcados `real` são pulados, com aviso, sem ela.
- [ ] **3.** `testes/fabrica.py`: `modelo_minimo() -> Modelo` com 2 pavimentos (0 e 300), 4 pilares 20/40, 4 vigas 15/50, 1 laje h=12 de 500×400, 4 sapatas 120×120×40; e `com(modelo, **mudancas) -> Modelo` para variar.
- [ ] **4.** Teste que falha, depois `modelo.py`:

```python
def test_ida_e_volta(tmp_path):
    m = modelo_minimo(); h = gravar(m, tmp_path / "m.json")
    assert abrir(tmp_path / "m.json") == m
    assert gravar(m, tmp_path / "n.json") == h
def test_formato_desconhecido(tmp_path):
    (tmp_path / "x.json").write_text('{"formato": 99}', "utf-8")
    with pytest.raises(ErroMostravel): abrir(tmp_path / "x.json")
```

- [ ] **5.** `npm run pranchas:test` passa; `npm run lint` e `npm test` seguem iguais. Commit `feat(pranchas): pacote do motor e modelo neutro`.

### Task 2: Abrir o backup

**Files:** Create `pranchas/extracao.py`, `testes/test_extracao.py`

**Interfaces — Produces:**

```python
@dataclass class Edificio: nome: str; pasta: str; e3d: str | None      # caminhos dentro do arquivo
def listar(arquivo: Path) -> list[Edificio]
def extrair(arquivo: Path, edificio: Edificio, destino: Path) -> Path   # pasta do edifício extraído
EXTENSOES = {".e3d", ".ldf", ".lst", ".dat", ".xml", ".pav", ".bde"}
TETO_EXTRAIDO = 6 * 1024**3
```

Usa `C:\Windows\System32\tar.exe` (`-tvf`, `-xf`), sem shell. Edifício = pasta com `EDIFICIO.BDE`; `e3d` = `ESPACIAL\<nome>.E3D`, sem diferenciar maiúsculas. A pasta de um
edifício não inclui a de outro que esteja dentro dela. Destino curto (`<temp>\p-<8 hex>`), por causa do limite de 260 caracteres.

- [ ] **1.** Testes, com arquivos montados pelo próprio teste:

| Teste | Afirma |
| --- | --- |
| `test_zip_com_pasta_a_mais` | acha o edifício em `Projeto/Bloco A/` |
| `test_edificio_dentro_de_outro` | devolve 2; extrair o de fora não traz arquivos do de dentro |
| `test_e3d_de_outro_nome` | com `Guarita.E3D` e `Passarela.E3D` em Passarela, `e3d` é o de Passarela |
| `test_acentos_e_caminho_longo` | `CONDOMÍNIO…/PAV-ÁTICO` com 200 caracteres sai íntegro |
| `test_recusa_fuga` | entradas `../x.LDF`, `C:\x.LDF` e atalho → `ErroMostravel`, nada gravado |
| `test_so_extensoes` | `.exe` e `.dwg` não são extraídos |
| `test_teto` | soma listada acima do teto → `ErroMostravel` antes de extrair |
| `test_senha_ou_corrompido` | `ErroMostravel` com "senha ou danificado" |
| `test_tqs_sem_e3d` | `listar` devolve `e3d=None` |
| `test_418_rar` (`real`) | o `.E3D` extraído tem o MD5 `c30a8ba2…` |

- [ ] **2.** Ver falhar; implementar; ver passar. Commit `feat(pranchas): abrir backup do TQS`.

### Task 3: Ler o 3D e as listagens

**Files:** Create `leitor/ler_e3d.py`, `leitor/sondar.py`, `pranchas/listagens.py`, `testes/test_listagens.py`, `testes/test_leitor.py`

**Interfaces — Produces:**

```python
# leitor/ler_e3d.py <arquivo.E3D> <saida.json>   → {"versao_tqs", "elementos": [{cls, tipo, pavimento, nivel_ordem, titulo, faces, hz}]}
def ler_ldf(texto: str) -> LdfPavimento        # .vigas{nome: [Secao]}, .pilares{nome: Secao}, .lajes{nome: DadosLaje}
def ler_fck(grefor: str) -> float | None
def ler_cobrimentos(pasta: Path) -> dict[str, set[float]]   # por tipo de elemento
def ler_areas(lst: str) -> dict[str, float]
def ler_sapatas(s0001: str) -> dict[str, Sapata]            # A, B, H, h0, px, py
def ler_xml(caminho: Path) -> dict[str, Material]
@dataclass class Listagens: ldf: dict[str, LdfPavimento]; fck: dict[str, float | None]; cobrimentos: dict[str, set[float]]; areas: dict[str, dict[str, float]]; sapatas: dict[str, Sapata]; xml: dict[str, Material] | None; ausentes: list[str]
def ler_listagens(pasta: Path) -> Listagens    # chaves = nome do pavimento; `ausentes` = arquivos obrigatórios que faltam
def listagens_para_json(l: Listagens) -> dict; def listagens_de_json(d: dict) -> Listagens
```

Codificação cp1252. Linha terminada em `-` continua na seguinte. O que não casar com o formato fica de fora do resultado; nunca vira zero.

- [ ] **1.** `ler_e3d.py` a partir de `teste-ler.py`, trocando `assert` por saída `{"ok": false, "erro"}`. Arcos a cada 7,5°. Registrar a versão do arquivo. Encerrar com `os._exit(0)` depois de gravar, como no teste.
- [ ] **2.** `test_leitor.py` (`real`): lê os cinco. Contagens de `TIPOVIGA/TIPOPILAR/TIPOLAJE`: 2501 = 224/123/89; 2579 = 726/308/112; 418 = 726/1353/223; João Aldeia = 341/96/102; Lote 39 = 396/103/121. O MD5 do `.E3D` é o mesmo antes e depois.
- [ ] **3.** Testes de listagem com trechos reais copiados dos cinco para dentro do teste (sem nome de cliente): seção simples e dupla, `NERV CAPA … HN …`, pilar circular, ângulo, linha continuada, número colado, fck 30 e 35, sapata `120.0 120.0 40.0 20.0 20.0`, `COBR.= 2.5 CM`. Implementar.
- [ ] **4.** `test_listagens_reais` (`real`): fck por pavimento = 30 em todos, menos o 418 = 35; todo pavimento com `.LDF` tem ao menos um cobrimento; o Lote 39 confere com o `ESTRUTURAL.XML`.
- [ ] **5.** Commit `feat(pranchas): leitura do 3D e das listagens do TQS`.

### Task 4: Montar o modelo neutro

**Files:** Create `pranchas/montagem.py`, `pranchas/geometria.py`, `testes/test_montagem.py`

**Interfaces — Consumes:** Tarefas 1 e 3. **Produces:** `montar(cru: dict, listagens: Listagens, edificio: str) -> Modelo`; em `geometria.py`: `limpar(g, b=0.35)`, `poligonos(g)`, `linhas(g)`, `eixo(p) -> (graus, comprimento)`, `contorno_pavimento(m, pavimento) -> Polygon | MultiPolygon` (união de lajes, vigas, pilares e rampas do pavimento).

Regras: sólidos de mesmo nome e pavimento que se tocam viram um elemento (laje nervurada = capa + nervuras; viga em vários trechos); os que não se tocam continuam separados.
Escada (`TIPOESCADA`) por faces. `TIPOFUND`: sapata se consta no `S0001.DAT` com dimensões de sapata; senão bloco. `TIPOEST` = estaca. Tipo desconhecido = `outro`, sempre contado.

- [ ] **1.** Testes: `test_laje_nervurada_uma_so`; `test_mesmo_nome_longe_sao_dois` (ids `laje:Térreo:L5` e `#2`); `test_pilar_circular_mantem_area` (área a menos de 1 % de πr²); `test_nenhum_solido_perdido` (soma dos sólidos nos elementos = sólidos lidos, com `outro`); `test_material_divergente_fica_none`.
- [ ] **2.** `real`: P7 do Lote 39 e P10 e P17 de João Aldeia existem e são circulares; os cinco montam sem sólido perdido.
- [ ] **3.** Commit `feat(pranchas): montagem do modelo neutro`.

### Task 5: Validar o modelo

**Files:** Create `pranchas/validacao.py`, `testes/test_validacao.py`

**Interfaces — Produces:**

```python
@dataclass class Alerta: regra: str; nivel: str; alvo: str; frase: str; assinatura: str   # nivel: erro | erro_prancha | aviso
def validar(m: Modelo, listagens: Listagens, *, ignorar: frozenset[str] = frozenset()) -> list[Alerta]
VERSOES_TESTADAS = ("23.4", "24.1")
```

Regras e níveis: tabelas §9.1 e §9.3 da spec. Além delas: elemento de tipo `outro` = `aviso` com o nome (nada some calado). `assinatura` = hash de regra + alvo + valores; muda quando o valor muda. `ignorar` só é usado em teste.

- [ ] **1.** Um teste por linha das duas tabelas sobre `modelo_minimo()` alterado, afirmando `regra`, `nivel` e `alvo`. A área usa 1 % (0,9 % passa, 1,1 % bloqueia).
- [ ] **2.** `test_backup_misturado` (`real`, parametrizado): `{"418": True, "2501": True, "2579": False, "lote39": False, "joao-aldeia": False}`. Ajustar as exceções legítimas (`VT…`, `V80xx`, pilar que nasce acima) só com a causa anotada no código. Se um dos três corretos só passar com exceção sem causa conhecida, parar e mostrar ao dono.
- [ ] **3.** Commit `feat(pranchas): validação do modelo`.

### Task 6: Folha, carimbo e saída

**Files:** Create `pranchas/papel.py`, `pranchas/exportar.py`, `padrao/2027-1/*`, `testes/test_papel.py`, `testes/test_exportar.py`, `scripts/verificar-pdf-prancha.ts`

**Interfaces — Produces:**

```python
FOLHAS = {"A1": (841, 594), "A1L": (1189, 594), "A0": (1189, 841)}
@dataclass class Revisao: numero: int; descricao: str; autor: str; data: str
@dataclass class Carimbo: codigo; assunto; escala; projeto; cliente; endereco; fase; area; data; folha: str
                          rt; validado; desenhado: tuple[str, str]   # nome, registro
                          revisoes: list[Revisao]                    # a última é a impressa em REVISÃO
class Prancha:
    def __init__(self, folha: str, carimbo: Carimbo, padrao: Path): ...
    def texto(self, id, t, p, h, al, giro=0, layer="GER-TEXTO", papel=False)
    def linha(...); def poligono(...); def hachura(...); def cota(self, id, a, b, afastamento, escala); def tabela(...)
    def janela(self, retangulo, centro, escala)
    itens: list[Item]   # id, tipo, caixa em mm de papel: usado pela conferência e pelo SVG
def dxf(p: Prancha, caminho); def dwg(dxf: Path, saida: Path, oda: Path); def pdf(p, dxf: Path, saida: Path); def svg(p, saida: Path)
```

Partir de `prototipo-lib.py`, com medidas lidas de `FOLHAS`. O carimbo fica sempre no canto inferior direito. Estilos de cota para 1:100, 1:75, 1:50, 1:25 e 1:10.

**PDF:** o desenho do ezdxf vira contorno, sem texto. Sobrepor, com `reportlab` + `pypdf`, texto invisível (modo 3) na posição, altura e giro de cada texto do papel e
das janelas. Quadro de revisão com cabeçalho `REV · DESCRIÇÃO · AUTOR · DATA`, o formato A que `quadro-revisao.ts` já lê.

- [ ] **1.** Testes: moldura e tamanho de página nas três folhas; atributos do carimbo; CTB no layout; nome de 120 caracteres cabe na largura do campo e continua inteiro no texto do PDF; `dwg()` falha com frase clara sem ODA; depois do DWG, voltar para DXF pelo ODA mantém contagem por tipo de entidade, textos, atributos e cotas.
- [ ] **2.** `scripts/verificar-pdf-prancha.ts <pdf> <codigo> <numeroInterno>` usa `itensTextoDoPdf`, `lerCarimbo`, `conferirCarimbo`, `textoDaRevisao` e `marcadoresNoPdf` reais; sai com 1 se houver problema. Rodar com `npx tsx --tsconfig tsconfig.server.json`. Casos: R00 e R02 com três descrições; exatamente um marcador; título que tenha hífens não é lido como código.
- [ ] **3.** Uma folha vazia de cada tamanho em DWG vai para o dono abrir e plotar no AutoCAD: abre sem recuperação e sai com o CTB. Pode rodar em paralelo com a Tarefa 7.
- [ ] **4.** Commit `feat(pranchas): folha, carimbo e exportação`.

### Task 7: Escolher folha, escala e trechos

**Files:** Create `pranchas/folhas.py`, `testes/test_folhas.py`

**Interfaces — Produces:**

```python
@dataclass class Encaixe: folha: str; escala: int; janela: tuple[float, float, float, float]; centro: Ponto
@dataclass class Trecho: numero: int; total: int; recorte: Polygon; encaixe: Encaixe
ORDEM = [("A1",50),("A1",75),("A1L",50),("A1L",75),("A0",50),("A0",75),("A1",100),("A1L",100),("A0",100)]
def encaixar(contorno: Polygon, folha: str, escala: int, *, reservas: Reservas) -> Encaixe | None
def escolher(contorno, *, reservas, preferida: tuple[str, int] | None = None) -> tuple[Encaixe | list[Trecho], str | None]  # str = aviso
```

`Reservas` traz as áreas do carimbo, notas e legenda em mm. A faixa das cotas externas entra no contorno. Área útil em L em volta do carimbo, como em `teste-planta.py`.
Trechos: primeira opção de 1 a 6 com até 4 trechos; se nenhuma, a de menos trechos. Divisa reta que não corre dentro de viga ou pilar. Sobreposição: cada elemento cai inteiro em ao menos um trecho; os que passam da folha inteira (viga longa) saem rotulados em cada trecho.

- [ ] **1.** Testes com retângulos calculados a partir das reservas, um para cada uma das nove posições de `ORDEM`; `test_l_em_volta_do_carimbo`; `test_preferida_que_nao_cabe_avisa`; `test_divide_ate_4`; `test_divisa_fora_de_viga`; `test_todo_elemento_em_algum_trecho`.
- [ ] **2.** `real`: imprimir a escolha dos pavimentos dos cinco e conferir o 418 1PAV, que pela conta de medidas deve dar A1L 1:75.
- [ ] **3.** Commit `feat(pranchas): escolha de folha e escala`.

### Task 8: Planta de formas

**Files:** Create `pranchas/vistas/{planta,cotas,rotulos}.py`, `pranchas/conferencia.py`, `testes/test_planta.py`, `testes/test_conferencia.py`

**Interfaces — Produces:**

```python
def desenhar_planta(p: Prancha, m: Modelo, pavimento: str, encaixe: Encaixe, plano: PlanoPrancha, recorte: Polygon | None = None) -> ResultadoVista
@dataclass class ResultadoVista: desenhados: set[str]; rotulados: set[str]; vertices: dict[str, list[Ponto]]; avisos: list[Alerta]
def conferir(m: Modelo, esperados: set[str], r: list[ResultadoVista]) -> list[Alerta]
```

Ids dos itens: `rotulo:<elemento>`, `cadeia:<pavimento>:<direção>:<elementos cotados>`. Convenções: "Convenções da planta" da especificação original, mais a mudança de seção do pilar com o contorno de cima tracejado.
Até a Tarefa 12, `PlanoPrancha` é uma dataclass vazia em `plano.py`.

Partir de `teste-planta.py` e corrigir os defeitos do §6.3 da spec:

- [ ] **1.** Testes sobre modelos sintéticos, cada um com sua afirmação:

| Teste | Afirma |
| --- | --- |
| `test_viga_inclinada` | cota de viga de 20 a 30° mede 20, não 23,1 |
| `test_laje_estreita` | o rótulo sai por linha de chamada, sem tocar a cota |
| `test_pilar_de_outro_pavimento` | pilar que nasce fora do contorno do pavimento não entra |
| `test_laje_sem_viga` | cadeia vai até a face do apoio ou da borda da laje, sem atravessar o edifício |
| `test_viga_rampa` | rótulo com as duas alturas |
| `test_segue_morre_nasce` | preenchido, hachurado, X; decidido pelo nível |
| `test_muda_secao` | `15/40 (15/30 acima)` |
| `test_sem_laje`, `test_sem_viga`, `test_so_patamar` | não quebra; o que existe sai rotulado |
| `test_repetido` | título com os níveis de todas as repetições |
| `test_girado_37` | edifício girado tem as mesmas cotas do reto |

- [ ] **2.** `conferencia.py`: elemento esperado fora de `desenhados` ou `rotulados` = `erro_prancha` com o nome; vértice a mais de 1 cm = `erro_prancha`; sobreposição de textos acima de 12 % da menor caixa = `aviso` com os nomes. Testar retirando um elemento de propósito.
- [ ] **3.** `real`: todas as plantas dos cinco (418 e 2501 com `ignorar`), em até 4 processos. Aceite: 0 erro de DXF, 0 `erro_prancha`, toda laje acima de 0,9 m² cotada nas duas direções. Sobreposições: no máximo as 34 medidas no teste nas mesmas 10 plantas, com a contagem impressa por planta.
- [ ] **4.** Olhar os PNGs dos cinco antes de seguir. Commit `feat(pranchas): planta de formas`.

### Task 9: Locação

**Files:** Create `pranchas/vistas/locacao.py`, `testes/test_locacao.py`

**Interfaces — Produces:** `desenhar_locacao(p, m, encaixe, plano, recorte=None) -> ResultadoVista`; `coordenadas(m, origem: Origem) -> list[LinhaLocacao]` (pilar, x, y, ângulo, seção, sapata); `Origem(tipo: "canto_pilar" | "ponto", elemento: str | None, canto: int | None, ponto: Ponto, giro: float)` em `plano.py`.

X e Y = centro da seção do pilar, em relação à origem, em cm com uma casa. A origem sai marcada na planta e descrita em nota.

- [ ] **1.** Testes: origem no canto do P1 → P1 20/40 em (10,0; 20,0); sem origem → `erro_prancha`; pilar de origem sumido ou movido mais de 1 cm → `erro_prancha`; pilar do primeiro lance sem fundação → `erro_prancha`; sapata excêntrica em nota; bloco e estaca com contorno, sem linha no quadro de sapatas, com aviso.
- [ ] **2.** `real`: Lote 39 com origem no canto inferior esquerdo do P23 dá as coordenadas da folha `002-FUN` entregue, a menos de 0,1 cm; 2501 (estacas) e 418 (sem `S0001.DAT`) geram com aviso.
- [ ] **3.** Commit `feat(pranchas): locação e sapatas`.

### Task 10: Cortes

**Files:** Create `pranchas/vistas/corte.py`, `testes/test_corte.py`

**Interfaces — Produces:** `LinhaCorte(nome: str, a: Ponto, b: Ponto, sentido: 1 | -1, profundidade: float | None)` em `plano.py`; `cortar(m, linha) -> Corte(cortados, vistos)`; `desenhar_corte(p, m, linha, encaixe) -> ResultadoVista`; `marcar_corte(p, linha, escala)` na planta.

Partir de `section` e `draw_section`, lendo só o `Modelo`. Sólido por faces (escada) é cortado de verdade, sem envoltória convexa, que fecharia o vão sob os degraus. `profundidade=None` = até o apoio seguinte.

- [ ] **1.** Testes: pórtico simples (seções cortadas com as medidas do modelo); laje nervurada mostra capa e nervura; escada em L não ganha área além do sólido; `sentido=-1` espelha; linha que não corta nada → `ErroMostravel`; cotas de nível, altura de viga e laje e vãos presentes.
- [ ] **2.** `real`: os três cortes do Lote 39, com as linhas `CA`, `CB` e `CC` de `main.py` (no zip), comparados com `006-COR`: mesmos elementos cortados e níveis iguais. Um corte por outro edifício, para o engenheiro ver.
- [ ] **3.** Commit `feat(pranchas): cortes`.

### Task 11: Quadros, notas, legenda e mapa-chave

**Files:** Create `pranchas/vistas/{quadros,textos,mapa_chave}.py`, `padrao/2027-1/notas.json`, `testes/test_quadros.py`, `testes/test_textos.py`

**Interfaces — Produces:** `quadro_pilares(m)`, `quadro_vigas(m)`, `quadro_lajes(m)`, `quadro_sapatas(m)`, `quadro_quantitativos(m, listagens)` → `Quadro(titulo, colunas, linhas)`; `resolver_nota(texto: str, m: Modelo, informados: dict[str, float]) -> str`; `desenhar_mapa_chave(p, contorno, trechos, atual)`.

`notas.json`: `[{chave, versao, texto, vistas}]`, com as sete notas gerais do Lote 39, sem número fixo: `{fck}`, `{cobrimento_vigas}`, `{cobrimento_pilares}`, `{cobrimento_lajes}`, `{cobrimento_sapatas}`, `{nivel_zero}`.

- [ ] **1.** Testes: todo pilar, viga, laje e sapata aparece no quadro (também os repetidos `#2`); pilar por lance; campo sem valor → `erro`; valor informado aparece com a origem no resultado; campo desconhecido `{abc}` → `erro`; quadro maior que a folha continua em outra coluna sem perder linha; mapa-chave destaca um só trecho.
- [ ] **2.** Áreas e formas do quantitativo vêm do `.LST`; o volume também, sem recálculo. `real`: soma por pavimento igual à da listagem.
- [ ] **3.** Commit `feat(pranchas): quadros, notas e mapa-chave`.

### Task 12: Escolhas do engenheiro

**Files:** Modify `pranchas/plano.py`, `vistas/{planta,cotas,rotulos}.py`; Create `testes/test_plano.py`

**Interfaces — Produces** (JSON, `formato: 1`):

```python
@dataclass class Referencia: elemento: str; centro: Ponto                # posição quando a escolha foi feita
@dataclass class RotuloMovido: ref: Referencia; dx: float; dy: float      # mm de papel
@dataclass class CadeiaMovida: item: str; refs: list[Referencia]; afastamento: float | None; removida: bool
@dataclass class CadeiaNova: refs: list[Referencia]; direcao: float; afastamento: float
@dataclass class PlanoPrancha:
    papel: str; codigo: str; assunto: str; folha: str | None; escala: int | None; vistas: list[VistaPlano]
    rotulos: list[RotuloMovido]; cadeias: list[CadeiaMovida]; novas: list[CadeiaNova]; notas: list[NotaUsada]
@dataclass class Plano: pranchas: list[PlanoPrancha]; origem: Origem | None; cortes: list[LinhaCorte]; informados: dict[str, float]; carimbo: dict
def reaplicar(plano: Plano, m: Modelo) -> tuple[Plano, list[Alerta]]      # não altera o plano recebido
```

`papel` = chave de papel do §6.3: `formas:<pavimento>`, `locacao`, `cortes`, `quadros`, com `/t2` no trecho 2. Junção de folhas = uma prancha com duas vistas.
Uma referência se perde quando o elemento sumiu ou o centro andou mais de 30 cm.

- [ ] **1.** Testes: rótulo movido 5 mm sai 5 mm deslocado em 1:50 e em 1:75; viga sumida → escolha fora e alerta com o nome; mesmo nome a 2 m → alerta, não reaplica; mesma viga 10 cm mais longa → reaplica; cadeia removida não volta; cadeia nova mede entre as faces dos elementos; duas plantas na mesma folha; folha preferida que deixou de caber → aviso.
- [ ] **2.** Commit `feat(pranchas): escolhas do engenheiro`.

### Task 13: Compor o conjunto e a linha de comando

**Files:** Create `pranchas/composicao.py`, `pranchas/__main__.py`, `testes/test_composicao.py`, `testes/test_cli.py`

**Interfaces — Produces:**

```
python -m pranchas <listar|ler|gerar> <manifesto.json>
listar  {arquivo}                                          → {ok, edificios: [{nome, pasta, geravel, motivo}]}
ler     {arquivo, edificio, saida, python_tqs}             → {ok, modelo, sha256, resumo, alertas, informar: [campos]}
gerar   {modelo, listagens, plano, padrao, saida, oda, papeis?}
        → {ok, alertas, perdidas, pranchas: [{papel, codigo, folha, escala, dxf, dwg, pdf, svg, impressao, notas: [{chave, versao}]}]}
```

`def compor(m: Modelo, plano: Plano) -> list[PlanoPrancha]` cria o conjunto padrão do §6.3 para os papéis que faltarem, sem código (o SENAHub sugere os códigos).
Última linha do stdout = resposta JSON. `ErroMostravel` → `{ok: false, erro}`; outra exceção → frase genérica e rastro no stderr. `ler` grava as listagens normalizadas ao lado do modelo.
Com `erro`, nada é gerado; com `erro_prancha`, só aquela folha fica de fora. `impressao` = hash das entidades sem carimbo.
SVG: um grupo por item, com `data-id` e `data-tipo`; coordenadas em mm de papel.

- [ ] **1.** Testes: conjunto padrão de `modelo_minimo()` = locação, 1 forma por pavimento com vigas ou lajes, quadros; duas gerações com a mesma lista de entidades (tipo, layer, geometria, texto); `impressao` não muda com data ou revisão e muda com uma cota movida; todo `rotulo:` e `cadeia:` da prancha existe no SVG; falha no meio não deixa arquivo parcial; `papeis` gera só os pedidos.
- [ ] **2.** `real`: `418.rar` do `listar` ao `gerar`, com bloqueio por backup misturado; `418.TQS` com `geravel: false` e o motivo.
- [ ] **3.** Commit `feat(pranchas): composição e linha de comando`.

### Task 14: Servidor

Precisa do dono; executar logo depois da Tarefa 3, para o dono testar o servidor em paralelo. O passo 3 não bloqueia as tarefas 4 a 13.

**Files:** Modify `leitor/sondar.py`, `servicos/pranchas/README.md`, `docs/DEPLOY.md`

- [ ] **1.** `sondar.py <pasta> <saida.json>`: informa conta do Windows, versão do TQS e do `tar.exe`, lê todos os `.E3D` da pasta e extrai o `.rar`, comparando MD5 e contagens com as da Tarefa 3. Testar nesta máquina.
- [ ] **2.** Escrever no README o passo a passo do dono: instalar o TQS e o Python 3.13 no servidor, copiar a pasta de testes, rodar a sonda **pela mesma conta do serviço do SENAHub** (tarefa agendada de uso único, porque rodar logado não prova isso) e devolver o JSON.
- [ ] **3.** Pedir ao dono que rode. Passa se os cinco conferem. Se a leitura falhar, parar e escrever o desenho do caminho B antes do plano 2. Se só o `.rar` falhar, trocar `tar.exe` por UnRAR em `extracao.py`.

### Task 15: Aceite do motor

**Files:** Create `testes/test_aceite.py`; Modify `CLAUDE.md`, `docs/superpowers/specs/2026-12-25-gerador-pranchas-formas-design.md` (§13, resultados)

- [ ] **1.** `test_aceite.py` (`real`): os três edifícios corretos geram todas as pranchas; os dois misturados bloqueiam e geram com `ignorar`; cada PDF passa em `verificar-pdf-prancha.ts`; vértices a no máximo 1 cm das formas do TQS nas plantas cuja forma o ODA converte; uma planta forçada (contorno do 418 em escala 2) sai em trechos sem elemento de fora.
- [ ] **2.** Rodar os testes por edifício em paralelo (até 4). Medir o tempo do conjunto maior e registrar; alvo de até 2 min por edifício.
- [ ] **3.** Entregar ao dono os PDFs dos cinco e os DWGs do Lote 39, com um `LEIAME.md` em `prints-auditoria/<data>_gerador-pranchas/`, dizendo o que conferir em cada um. **A avaliação dele é o critério para abrir o plano 2.**
- [ ] **4.** Rodar `docs/PROTOCOLO_AUDITORIA_FINAL.md`. Commit `test(pranchas): aceite do motor nos cinco edifícios`.

## O que fica para o plano 2

Tabelas, permissões `pranchas:gerar|aprovar|padrao`, aba e prévia com arraste, fila e processo filho, envio do backup pela tela, código e número livres, extração de
`persistir` da rota de envio, aprovação na revisão em andamento, ciência dos avisos, padrão e notas versionados em Configurações, folha A1L no catálogo e em
`tamanho-papel.ts`, limpeza de rascunhos de 90 dias, manual e smokes. As versões dos dados e o conteúdo do `gerar` já saem prontos daqui para isso.
