$ErrorActionPreference = 'Stop'

$port = 8000

Write-Host "Iniciando servidor local em http://localhost:$port" -ForegroundColor Green
Write-Host "Pressione Ctrl+C para encerrar." -ForegroundColor Yellow

if (Get-Command python -ErrorAction SilentlyContinue) {
    python -m http.server $port
    exit $LASTEXITCODE
}

if (Get-Command py -ErrorAction SilentlyContinue) {
    py -m http.server $port
    exit $LASTEXITCODE
}

Write-Host "Python não encontrado. Instale Python 3.x para usar este script." -ForegroundColor Red
exit 1
