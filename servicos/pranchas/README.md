# Motor de pranchas de formas

Recebe o backup do TQS e as escolhas do engenheiro e devolve as pranchas. Desenho em
`docs/superpowers/specs/2026-12-25-gerador-pranchas-formas-design.md`; plano em
`docs/superpowers/plans/2026-12-25-gerador-pranchas-motor.md`.

O site não depende deste pacote: `npm run lint`, `npm test` e `npm run build` rodam sem Python.

## Ambiente

Python 3.13. Na raiz do repositório:

```powershell
py -3.13 -m venv servicos\pranchas\.venv
servicos\pranchas\.venv\Scripts\python.exe -m pip install -r servicos\pranchas\requirements-dev.txt
npm run pranchas:test
```

`requirements.txt` é o que roda; `requirements-dev.txt` acrescenta os testes.

## Modelos reais de teste

Os testes marcados `real` usam cópias de cinco edifícios, fora do repositório (lista no §12 do
desenho). A pasta vem da variável de ambiente `PRANCHAS_MODELOS`; sem ela eles são pulados, e o
pytest diz por quê. Nesta máquina:

```powershell
$env:PRANCHAS_MODELOS = "C:\SENA_ADM\pranchas-modelos-teste"
npm run pranchas:test
```

A pasta tem `2501`, `2579`, `418`, `lote39`, `joao-aldeia`, `418.rar` e `418.TQS`. São sempre
cópias: os originais em `C:\TQS` e `D:\TQS` só são lidos.

## Leitor do TQS

`leitor/ler_e3d.py <arquivo.E3D> <saida.json>` roda no Python em que o pacote `TQS` está instalado, não
no `.venv`, e só usa a biblioteca padrão e o TQS. `PRANCHAS_PYTHON_TQS` guarda o caminho desse
`python.exe`; sem ela vale `py -3.13`. Sem o pacote, os testes do leitor são pulados com o motivo.
O TQS deixa um `NE3DMODEL.DAT` na pasta da saída: use uma pasta temporária, uma por leitura.

## Teste do servidor (sonda)

Antes de o gerador ir para a tela, é preciso saber se o **servidor** lê os modelos do TQS **pela mesma
conta em que o SENAHub roda**. Rodar logado no servidor não prova isso. O programa que testa é o
`leitor/sondar.py`; ele só lê, não muda nada no SENAHub nem precisa parar o serviço.

Todos os comandos são para colar no **PowerShell**, um bloco por vez.

### 1. Nesta máquina: montar a pasta que vai para o servidor

A pasta completa de testes tem cerca de 3,8 GB. A sonda precisa só dos `.E3D` e do `.rar`, cerca de 70 MB:

```powershell
$origem = "C:\SENA_ADM\pranchas-modelos-teste"
$pacote = "C:\SENA_ADM\sonda-pranchas"
New-Item -ItemType Directory -Force "$pacote\leitor", "$pacote\modelos" | Out-Null
Copy-Item C:\SENA_ADM\SENAHUB\SENAHub-remake\servicos\pranchas\leitor\*.py "$pacote\leitor"
Copy-Item "$origem\418.rar" "$pacote\modelos"
foreach ($a in "2501", "2579", "418", "joao-aldeia", "lote39") {
  New-Item -ItemType Directory -Force "$pacote\modelos\$a\ESPACIAL" | Out-Null
  Copy-Item "$origem\$a\ESPACIAL\*.E3D" "$pacote\modelos\$a\ESPACIAL"
}
```

Copie a pasta `C:\SENA_ADM\sonda-pranchas` para o servidor, em `C:\sonda-pranchas` (área de trabalho
remota ou pendrive).

### 2. No servidor: instalar o TQS

**Faça os passos 2 e 3 fora do expediente:** as instalações podem pedir para reiniciar o servidor, o que tira o
SENAHub do ar.

Instale o TQS com a mesma versão dos projetistas e a licença, como numa estação. Abra o TQS uma vez,
veja se abre sem reclamar da licença e **anote a versão** que ele mostra.

### 3. No servidor: instalar o Python 3.13 e o pacote do TQS

Abra o PowerShell **como Administrador**. O TQS já traz o instalador do Python e o pacote. A instalação
tem de ser **para todos os usuários**: a conta do serviço não enxerga um Python instalado só para você.

Veja antes se já existe um Python para todos os usuários:

```powershell
Test-Path "C:\Program Files\Python313\python.exe"
```

Se mostrar `True`, ele já existe: **pule a primeira linha** (`Start-Process`) do bloco abaixo.

```powershell
Start-Process "C:\TQSW\EXEC\X64\python-3.13.3-amd64.exe" -ArgumentList "/passive /norestart InstallAllUsers=1 Include_launcher=1" -Wait
$py = "C:\Program Files\Python313\python.exe"
& $py -m pip install (Get-ChildItem C:\TQSW\EXEC\PYTHON\tqs-*.whl).FullName
& $py -c "from TQS import TQSM3d; print('TQS ok')"
```

A última linha deve mostrar `TQS ok`. (A sonda também anota o que o TQS deixa nos arquivos de versão, mas o
número que vale é o que você anotou na tela.) Se algum arquivo não existir com esse nome (outra versão do TQS),
pare e mande a lista de `dir C:\TQSW\EXEC\PYTHON, C:\TQSW\EXEC\X64\python*`.

### 4. No servidor: descobrir a conta do serviço

```powershell
(Get-CimInstance Win32_Service -Filter "Name='SenaHub'").StartName
```

O esperado é `LocalSystem` (é como o `scripts/instalar-servico.ps1` instala).

### 5. No servidor: rodar a sonda por essa conta

No mesmo PowerShell como Administrador, cole **um** dos dois blocos abaixo, inteiro. Ele cria uma tarefa
agendada de uso único, roda, espera (no máximo 30 minutos), mostra o que saiu e apaga a tarefa, mesmo quando
algo falha. Pode ser colado de novo quantas vezes precisar.

**5A. Se o passo 4 mostrou `LocalSystem`:**

```powershell
& {
  $ErrorActionPreference = "Stop"
  $py = "C:\Program Files\Python313\python.exe"
  $d = "C:\sonda-pranchas"
  $tarefa = "SenaHub - Sonda pranchas"
  $minutos = 30
  # sobras de uma rodada anterior
  Stop-ScheduledTask -TaskName $tarefa -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $tarefa -Confirm:$false -ErrorAction SilentlyContinue
  foreach ($velho in "$d\sonda.log", "$d\resultado.json") { if (Test-Path $velho) { Remove-Item $velho } }
  $linha = "/c `"`"$py`" `"$d\leitor\sondar.py`" `"$d\modelos`" `"$d\resultado.json`" > `"$d\sonda.log`" 2>&1`""
  $acao = New-ScheduledTaskAction -Execute "cmd.exe" -Argument $linha -WorkingDirectory $d
  try {
    $conta = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
    Register-ScheduledTask -TaskName $tarefa -Action $acao -Principal $conta -ErrorAction Stop | Out-Null
    Start-ScheduledTask -TaskName $tarefa -ErrorAction Stop
    $fim = (Get-Date).AddMinutes($minutos)
    do {
      Start-Sleep 10
      Write-Host "rodando..."
      $rodando = (Get-ScheduledTask -TaskName $tarefa -ErrorAction Stop).State -in "Running", "Queued"
    } while ($rodando -and (Get-Date) -lt $fim)
    if ($rodando) { Write-Warning "A sonda passou de $minutos minutos. Ela pode seguir por alguns minutos em segundo plano e termina sozinha. Mande o que aparece abaixo e avise que estourou o tempo." }
    else { "Código de saída da tarefa: " + (Get-ScheduledTaskInfo -TaskName $tarefa).LastTaskResult }
    if (Test-Path "$d\sonda.log") { Get-Content "$d\sonda.log" -Encoding utf8 }
    else { Write-Warning "Não há sonda.log: a sonda nem começou. Mande o que apareceu nesta tela." }
  }
  finally {
    Stop-ScheduledTask -TaskName $tarefa -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $tarefa -Confirm:$false -ErrorAction SilentlyContinue
  }
}
```

**5B. Se o passo 4 mostrou outra conta** (o Windows pede a senha dela):

```powershell
& {
  $ErrorActionPreference = "Stop"
  $py = "C:\Program Files\Python313\python.exe"
  $d = "C:\sonda-pranchas"
  $tarefa = "SenaHub - Sonda pranchas"
  $minutos = 30
  $usuario = (Get-CimInstance Win32_Service -Filter "Name='SenaHub'").StartName
  if ($usuario -like ".\*") { $usuario = "$env:COMPUTERNAME\" + $usuario.Substring(2) }
  $login = Get-Credential -UserName $usuario -Message "Senha da conta do serviço"
  # sobras de uma rodada anterior
  Stop-ScheduledTask -TaskName $tarefa -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $tarefa -Confirm:$false -ErrorAction SilentlyContinue
  foreach ($velho in "$d\sonda.log", "$d\resultado.json") { if (Test-Path $velho) { Remove-Item $velho } }
  $linha = "/c `"`"$py`" `"$d\leitor\sondar.py`" `"$d\modelos`" `"$d\resultado.json`" > `"$d\sonda.log`" 2>&1`""
  $acao = New-ScheduledTaskAction -Execute "cmd.exe" -Argument $linha -WorkingDirectory $d
  try {
    Register-ScheduledTask -TaskName $tarefa -Action $acao -User $login.UserName -Password $login.GetNetworkCredential().Password -RunLevel Highest -ErrorAction Stop | Out-Null
    Start-ScheduledTask -TaskName $tarefa -ErrorAction Stop
    $fim = (Get-Date).AddMinutes($minutos)
    do {
      Start-Sleep 10
      Write-Host "rodando..."
      $rodando = (Get-ScheduledTask -TaskName $tarefa -ErrorAction Stop).State -in "Running", "Queued"
    } while ($rodando -and (Get-Date) -lt $fim)
    if ($rodando) { Write-Warning "A sonda passou de $minutos minutos. Ela pode seguir por alguns minutos em segundo plano e termina sozinha. Mande o que aparece abaixo e avise que estourou o tempo." }
    else { "Código de saída da tarefa: " + (Get-ScheduledTaskInfo -TaskName $tarefa).LastTaskResult }
    if (Test-Path "$d\sonda.log") { Get-Content "$d\sonda.log" -Encoding utf8 }
    else { Write-Warning "Não há sonda.log: a sonda nem começou. Mande o que apareceu nesta tela." }
  }
  finally {
    Stop-ScheduledTask -TaskName $tarefa -ErrorAction SilentlyContinue
    Unregister-ScheduledTask -TaskName $tarefa -Confirm:$false -ErrorAction SilentlyContinue
  }
}
```

Leva alguns minutos. Na tela deve aparecer o **código de saída**, a conta (`nt authority\system`, ou em
português), uma linha `OK` para `2501`, `2579`, `418`, `joao-aldeia`, `lote39` e `418.rar` e, no fim,
**`PASSOU`**.

O código de saída quer dizer: `0`, passou; `1`, não passou (se não existir `resultado.json`, a sonda nem
rodou, e o `sonda.log` diz por quê); **qualquer outro número**, a sonda nem rodou. Um erro em vermelho antes
disso também significa que ela não rodou. Seja qual for o resultado, mande o que apareceu.

### 6. O que devolver, e a limpeza

Devolva:

- `C:\sonda-pranchas\resultado.json` e `C:\sonda-pranchas\sonda.log` (os que existirem);
- o código de saída mostrado na tela;
- a versão do TQS anotada no passo 2.

Depois apague os modelos, que são de clientes. No servidor:

```powershell
Remove-Item -Recurse -Force C:\sonda-pranchas
```

Na máquina de onde a pasta saiu:

```powershell
Remove-Item -Recurse -Force C:\SENA_ADM\sonda-pranchas
```

Se usou pendrive (ou outra pasta de passagem), apague a cópia que ficou nele. O TQS e o Python **ficam
instalados** no servidor.

## Modelo neutro

`pranchas/modelo.py`: comprimentos em cm. `gravar` devolve o SHA-256 do JSON; o mesmo modelo gera
o mesmo arquivo.

## Folha, carimbo e saída

`pranchas/papel.py` monta a folha (moldura, carimbo, janelas e primitivas) e `pranchas/exportar.py` gera DXF, DWG, PDF e SVG.

- **Padrão gráfico:** `padrao/2027-1/`. `carimbo.dxf` tem só o bloco `CARIMBO_SENA`, com os campos vazios e a origem no canto
  inferior direito da moldura; `layers.dxf`, os layers `GER-*`, `EST-*` e `SENA_BASE`; `SENA-ESTRUTURAL.ctb`, as penas. Ao trocar o
  carimbo, mantenha os nomes dos campos, o rótulo `REVISÃO:` (com dois-pontos, senão o SENAHub não lê a revisão) e um único
  `QR-SENAHUB`. As larguras livres dos campos estão em `papel.LARGURAS`.
- **Fonte:** o padrão usa Arial (`arial.ttf`), que vem com o Windows. As caixas dos textos e o encolhimento são medidos nela. Se ela
  faltar no servidor, a geração para com uma frase: com outra letra as medidas sairiam erradas sem aviso.
- **DWG:** precisa do ODA File Converter; o caminho é parâmetro de `exportar.dwg`. Os testes o leem de `PRANCHAS_ODA` e são pulados
  sem ela. Nesta máquina:

  ```powershell
  $env:PRANCHAS_ODA = "$env:LOCALAPPDATA\Programs\ODA\ODAFileConverter 27.1.0\ODAFileConverter.exe"
  ```

- **PDF:** as letras vão como contorno e, por cima, o mesmo texto em Arial invisível, que é o que o SENAHub lê. Para conferir um PDF
  com os leitores reais do SENAHub, na raiz (o último número é o da revisão no banco: 1 = R00):

  ```powershell
  npx tsx --tsconfig tsconfig.server.json scripts/verificar-pdf-prancha.ts folha.pdf 260000-SENA-EST-BAS-003-FOR 1
  ```

- **Mesmos dados, mesmo arquivo:** datas e identificadores do DXF e do PDF são fixos, então duas gerações iguais dão arquivos iguais
  byte a byte. O DWG fica de fora: quem o escreve é o ODA. Compare os DXF.
- **Texto do usuário:** sai como foi escrito. No DXF, `^` é gravado como `^ ` e `%%` como `%%%%%%`, porque lá os dois começam códigos;
  o PDF leva o original. Caractere que a Arial não tem para a geração. Texto do carimbo que encolheu abaixo de 1,8 mm vira frase em
  `Prancha.avisos` e não impede a entrega.
- **O que o AutoCAD lê diferente do ezdxf** (o PDF e a prévia não mostram o defeito): no CTB, a pena com cor própria precisa de
  `color_policy=5` e cor `0xC3rrggbb`, senão a plotagem sai colorida; no DWG, o texto centralizado é desenhado a partir do `insert`,
  que `papel.py` calcula; hachura do carimbo não pode ter contorno de texto, que vira buraco branco. Ao trocar o padrão, plote uma
  folha no AutoCAD.
- **Quadro de revisão:** a linha 01 é a `EMISSÃO INICIAL` (R00), como nas folhas entregues. Se a R00 tiver outra descrição, o número
  impresso passa a ser o da revisão (00, 01…), que é como `quadro-revisao.ts` lê sem essa linha. Com mais de cinco revisões ficam a
  emissão inicial e as quatro últimas.
