@echo off
setlocal EnableExtensions
title Project Gym - Publicar (GitHub -^> Vercel)
cd /d "%~dp0"

rem A Vercel publica sozinha cada envio para a branch main do GitHub:
rem   backend\              -> projeto project-gym-api
rem   frontend\project-gym\ -> projeto project-gym-app

where git >nul 2>&1
if errorlevel 1 (
  echo Nao achei o Git instalado neste PC.
  goto :erro
)

echo Mudancas que ainda nao estao no Git:
git status --short
echo.
set "MSG="
set /p "MSG=Mensagem do commit (sem aspas; Enter para so enviar o que ja esta commitado): "
if defined MSG (
  git add -A
  if errorlevel 1 goto :erro
  git commit -q -m "%MSG%"
  if errorlevel 1 goto :erro
)

git push origin main
if errorlevel 1 goto :erro

echo.
echo Enviado! A Vercel comeca a publicar em alguns segundos (vercel.com, aba Deployments).
pause
exit /b 0

:erro
echo.
echo *** Algo deu errado. Copie a mensagem acima e mande para o Claude. ***
pause
exit /b 1
