param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectId,

    [Parameter(Mandatory = $true)]
    [string]$InputFile
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path $InputFile)) {
    throw "Arquivo nao encontrado: $InputFile"
}

Write-Host "ATENCAO: este comando sobrescreve /contas no projeto $ProjectId." -ForegroundColor Yellow
$confirm = Read-Host "Digite CONFIRMAR para continuar"
if ($confirm -ne 'CONFIRMAR') {
    Write-Host "Operacao cancelada." -ForegroundColor Yellow
    exit 0
}

$json = Get-Content -Raw -Encoding UTF8 $InputFile
if ([string]::IsNullOrWhiteSpace($json)) {
    throw "Arquivo de entrada vazio."
}

Write-Host "Importando dados para /contas no projeto $ProjectId..." -ForegroundColor Cyan

$env:NODE_TLS_REJECT_UNAUTHORIZED = '0'
try {
    firebase database:set /contas --project $ProjectId --json "$json"
} finally {
    Remove-Item Env:NODE_TLS_REJECT_UNAUTHORIZED -ErrorAction SilentlyContinue
}

Write-Host "Importacao concluida." -ForegroundColor Green
