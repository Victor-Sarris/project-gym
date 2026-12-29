@echo off
setlocal EnableExtensions
title Project Gym - Publicar backend na Vercel
cd /d "%~dp0backend"
set "VC=npx --yes vercel@latest"
set "ENVLIST=%TEMP%\project-gym-env.txt"

echo.
echo === [1/6] Login na Vercel ===
call %VC% whoami >nul 2>&1
if errorlevel 1 (
  echo Vai abrir o navegador para voce entrar na sua conta da Vercel.
  call %VC% login || goto :erro
)

echo.
echo === [2/6] Projeto "project-gym-api" ===
call %VC% link --yes --project project-gym-api || goto :erro
call %VC% env list --environment production > "%ENVLIST%" 2>&1

echo.
echo === [3/6] Chave secreta do Django ===
rem Sem parenteses aqui: dentro de ( ) o %errorlevel% seria lido antes do comando rodar
findstr /C:"DJANGO_SECRET_KEY" "%ENVLIST%" >nul && goto :segredo_existe
".venv\Scripts\python.exe" -c "import secrets; print(secrets.token_urlsafe(50))" > "%TEMP%\pg-secret.txt" || goto :erro
call %VC% env add DJANGO_SECRET_KEY --environment production --sensitive < "%TEMP%\pg-secret.txt"
set "RC=%errorlevel%"
del "%TEMP%\pg-secret.txt"
if not "%RC%"=="0" goto :erro
goto :segredo_fim
:segredo_existe
echo Ja existe.
:segredo_fim

echo.
echo === [4/6] Banco de dados Postgres (Neon, plano gratis) ===
findstr /C:"DATABASE_URL" "%ENVLIST%" >nul
if errorlevel 1 (
  echo Responda as perguntas que aparecerem: leia e aceite os termos do Neon.
  call %VC% integration add neon --name project-gym-db --billing-plan free --no-env-pull || goto :erro
) else (
  echo Banco ja conectado.
)

echo.
echo === [5/6] Armazenamento das fotos (Vercel Blob) ===
findstr /C:"BLOB_" "%ENVLIST%" >nul
if errorlevel 1 (
  call %VC% blob create-store project-gym-fotos --access public --yes || goto :erro
) else (
  echo Armazenamento ja conectado.
)

echo.
echo === [6/6] Copiando seus dados e publicando ===
rem Exporta o banco local; o build da Vercel importa so se o banco de la estiver vazio
".venv\Scripts\python.exe" manage.py exportar_dados dados-iniciais.json || goto :erro
echo Publicando (leva alguns minutos)...
call %VC% deploy --prod --yes > "%~dp0deploy-backend.log" 2>&1
set "RC=%errorlevel%"
if exist dados-iniciais.json del dados-iniciais.json
type "%~dp0deploy-backend.log"
if not "%RC%"=="0" goto :erro

echo.
echo ============================================================
echo  Backend publicado! O endereco aparece acima (linha Aliased
echo  ou Production). Teste: ENDERECO/api/v1/planning/library/
echo ============================================================
pause
exit /b 0

:erro
echo.
echo *** Algo deu errado nesta etapa. Copie a mensagem acima e mande para o Claude. ***
pause
exit /b 1
