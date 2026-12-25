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

Instale o TQS com a mesma versão dos projetistas e a licença, como numa estação. Abra o TQS uma vez,
veja se abre sem reclamar da licença e **anote a versão** que ele mostra.

### 3. No servidor: instalar o Python 3.13 e o pacote do TQS

Abra o PowerShell **como Administrador**. O TQS já traz o instalador do Python e o pacote. A instalação
tem de ser **para todos os usuários**: a conta do serviço não enxerga um Python instalado só para você.

```powershell
Start-Process "C:\TQSW\EXEC\X64\python-3.13.3-amd64.exe" -ArgumentList "/passive InstallAllUsers=1 Include_launcher=1" -Wait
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

No mesmo PowerShell como Administrador. Cria uma tarefa agendada de uso único, roda, espera e mostra o
que saiu:

```powershell
$py = "C:\Program Files\Python313\python.exe"
$d = "C:\sonda-pranchas"
$tarefa = "SenaHub - Sonda pranchas"
$linha = "/c `"`"$py`" `"$d\leitor\sondar.py`" `"$d\modelos`" `"$d\resultado.json`" > `"$d\sonda.log`" 2>&1`""
$acao = New-ScheduledTaskAction -Execute "cmd.exe" -Argument $linha -WorkingDirectory $d
$conta = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
Register-ScheduledTask -TaskName $tarefa -Action $acao -Principal $conta | Out-Null
Start-ScheduledTask -TaskName $tarefa
do { Start-Sleep 10; Write-Host "rodando..." } while ((Get-ScheduledTask -TaskName $tarefa).State -eq "Running")
"Código de saída da tarefa: " + (Get-ScheduledTaskInfo -TaskName $tarefa).LastTaskResult
Get-Content "$d\sonda.log" -Encoding utf8
```

Se o passo 4 mostrou **outra conta**, troque as duas linhas `$conta = ...` e `Register-ScheduledTask ...`
por estas (o Windows pede a senha da conta):

```powershell
$login = Get-Credential -UserName (Get-CimInstance Win32_Service -Filter "Name='SenaHub'").StartName -Message "Senha da conta do serviço"
Register-ScheduledTask -TaskName $tarefa -Action $acao -User $login.UserName -Password $login.GetNetworkCredential().Password -RunLevel Highest | Out-Null
```

Leva alguns minutos. Na tela deve aparecer a conta (`nt authority\system`, ou em português), uma linha
`OK` para `2501`, `2579`, `418`, `joao-aldeia`, `lote39` e `418.rar`, linhas `extra` (só informação) e,
no fim, **`PASSOU`**. `NÃO PASSOU`, `FALHOU` ou uma tela vazia também são resultado: mande assim mesmo.

### 6. O que devolver, e a limpeza

Devolva:

- `C:\sonda-pranchas\resultado.json` e `C:\sonda-pranchas\sonda.log`;
- a versão do TQS anotada no passo 2.

Depois apague a tarefa e a pasta (ela tem modelos de clientes):

```powershell
Unregister-ScheduledTask -TaskName "SenaHub - Sonda pranchas" -Confirm:$false
Remove-Item -Recurse -Force C:\sonda-pranchas
```

## Modelo neutro

`pranchas/modelo.py`: comprimentos em cm. `gravar` devolve o SHA-256 do JSON; o mesmo modelo gera
o mesmo arquivo.
