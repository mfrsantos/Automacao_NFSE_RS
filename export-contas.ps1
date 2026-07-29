param(
    [string]$ProjectId = 'erp-green-tech',
    [string]$OutputDir = 'backups'
)

$ErrorActionPreference = 'Stop'

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$outFile = Join-Path $OutputDir "contas-$stamp.json"

Write-Host "Exportando /contas do projeto $ProjectId..." -ForegroundColor Cyan

$env:NODE_TLS_REJECT_UNAUTHORIZED = '0'
try {
    firebase database:get /contas --project $ProjectId --json 2>$null | Out-File -FilePath $outFile -Encoding utf8
} finally {
    Remove-Item Env:NODE_TLS_REJECT_UNAUTHORIZED -ErrorAction SilentlyContinue
}

if (-not (Test-Path $outFile)) {
    throw "Falha ao gerar backup."
}

$item = Get-Item $outFile
if ($item.Length -lt 2) {
    throw "Backup gerado vazio. Verifique acesso ao Firebase e dados na base."
}

Write-Host "Backup criado com sucesso:" -ForegroundColor Green
Write-Host $item.FullName
Write-Host "Tamanho: $($item.Length) bytes"
