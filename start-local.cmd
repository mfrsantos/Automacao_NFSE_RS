@echo off
setlocal

set PORT=8000
echo Iniciando servidor local em http://localhost:%PORT%
echo Nao feche esta janela enquanto estiver usando o sistema.
echo.

start "" http://localhost:%PORT%

where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server %PORT%
  exit /b %errorlevel%
)

where py >nul 2>nul
if %errorlevel%==0 (
  py -m http.server %PORT%
  exit /b %errorlevel%
)

echo Python nao encontrado. Instale Python 3.x para executar o servidor local.
exit /b 1
