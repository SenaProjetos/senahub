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

## Modelo neutro

`pranchas/modelo.py`: comprimentos em cm. `gravar` devolve o SHA-256 do JSON; o mesmo modelo gera
o mesmo arquivo.
