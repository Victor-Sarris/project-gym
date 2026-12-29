@echo off
setlocal EnableExtensions
title Project Gym - Publicar app web na Vercel
cd /d "%~dp0frontend\project-gym"
set "VC=npx --yes vercel@latest"

echo.
echo App web vai usar a API (definida em vercel.json):
findstr /C:"EXPO_PUBLIC_API_URL" vercel.json
echo.

call %VC% whoami >nul 2>&1
if errorlevel 1 (
  call %VC% login || goto :erro
)

echo === Projeto "project-gym-app" ===
call %VC% link --yes --project project-gym-app || goto :erro

echo === Publicando (leva alguns minutos) ===
call %VC% deploy --prod --yes > "%~dp0deploy-web.log" 2>&1
set "RC=%errorlevel%"
type "%~dp0deploy-web.log"
if not "%RC%"=="0" goto :erro

echo.
echo App web publicado! O endereco aparece acima (linha Aliased ou Production).
pause
exit /b 0

:erro
echo.
echo *** Algo deu errado. Copie a mensagem acima e mande para o Claude. ***
pause
exit /b 1
