@echo off
setlocal EnableExtensions
title Project Gym - Arrumar o GitHub e o deploy automatico
cd /d "%~dp0"
set "VC=npx --yes vercel@latest"

where git >nul 2>&1
if errorlevel 1 (
  echo Nao achei o Git instalado neste PC.
  goto :erro
)

echo.
echo === [1/4] O app passa a fazer parte do repositorio principal ===
rem A pasta frontend\project-gym tinha um .git proprio, entao o GitHub guardava
rem so um "atalho" vazio para ela (por isso a Vercel nao achou o package-lock.json).
if exist "frontend\project-gym\.git" (
  if exist "_guardado\frontend-git-antigo" (
    echo Ja existe _guardado\frontend-git-antigo. Renomeie ou apague essa pasta e rode de novo.
    goto :erro
  )
  if not exist "_guardado" mkdir "_guardado"
  attrib -h "frontend\project-gym\.git" >nul 2>&1
  move "frontend\project-gym\.git" "_guardado\frontend-git-antigo" >nul
  if errorlevel 1 goto :erro
  echo O .git antigo do app foi guardado em _guardado\frontend-git-antigo
) else (
  echo O app ja nao tem .git proprio.
)

echo.
echo === [2/4] Tirando do Git o que e so do seu PC ===
rem --cached: os arquivos continuam no seu PC, so deixam de ir para o GitHub
git rm -r --cached --quiet --ignore-unmatch frontend/project-gym
if errorlevel 1 goto :erro
git rm -r --cached --quiet --ignore-unmatch -- "*.sqlite3" "*.pyc" backend/media backend/conta-de-teste.txt "deploy-*.log" "Claude outputs"
if errorlevel 1 goto :erro
git add -A
if errorlevel 1 goto :erro
git ls-files --error-unmatch frontend/project-gym/package-lock.json >nul 2>&1
if errorlevel 1 (
  echo O package-lock.json do app nao entrou no Git. Algo esta errado.
  goto :erro
)
git diff --cached --quiet
if errorlevel 1 (
  git commit -q -m "fix: app entra no repositorio e arquivos locais saem do git"
  if errorlevel 1 goto :erro
  echo Commit criado.
) else (
  echo Nada novo para commitar.
)

echo.
echo === [3/4] Dizendo para a Vercel em que pasta fica cada projeto ===
rem Ignore Command: so refaz o deploy do projeto cuja pasta mudou no commit
call %VC% whoami >nul 2>&1
if errorlevel 1 call %VC% login
if errorlevel 1 goto :erro
cd /d "%~dp0backend"
call %VC% project update project-gym-api --root-directory backend --ignore-command "git diff --quiet HEAD~1 HEAD ./"
if errorlevel 1 goto :erro
cd /d "%~dp0frontend\project-gym"
call %VC% project update project-gym-app --root-directory frontend/project-gym --ignore-command "git diff --quiet HEAD~1 HEAD ./"
if errorlevel 1 goto :erro
cd /d "%~dp0"

echo.
echo === [4/4] Enviando para o GitHub ===
echo A Vercel vai publicar o backend e o app sozinha a partir deste envio.
git push origin main
if errorlevel 1 goto :erro

echo.
echo ============================================================
echo  Pronto! Acompanhe os dois deploys em vercel.com
echo  (projetos project-gym-api e project-gym-app, aba Deployments).
echo  Daqui pra frente: commit + push na main = site atualizado.
echo ============================================================
pause
exit /b 0

:erro
echo.
echo *** Algo deu errado nesta etapa. Copie a mensagem acima e mande para o Claude. ***
pause
exit /b 1
