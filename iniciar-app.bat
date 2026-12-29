@echo off
title Project Gym - App
cd /d "%~dp0frontend\project-gym"
echo Iniciando o app (Expo). Aperte w para abrir no navegador.
call npx expo start --web
pause
