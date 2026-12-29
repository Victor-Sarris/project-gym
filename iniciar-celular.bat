@echo off
title Project Gym - Celular (Expo Go)
cd /d "%~dp0"

rem Descobre o IP do PC na rede Wi-Fi/cabo (a placa que tem gateway)
set IP=
for /f "delims=" %%i in ('powershell -NoProfile -Command "(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1).IPv4Address.IPAddress"') do set IP=%%i

if "%IP%"=="" (
  echo Nao consegui descobrir o IP do computador na rede.
  echo Coloque o IP manualmente no arquivo frontend\project-gym\.env
  pause
  exit /b 1
)

echo IP do computador na rede: %IP%
echo O celular precisa estar no mesmo Wi-Fi.
echo Se o Windows perguntar sobre o Firewall para o Python, permita em "Redes privadas".
echo.

rem Backend aceitando conexoes da rede (feche a janela "iniciar-backend" antes, se estiver aberta)
start "Project Gym - Backend (rede)" cmd /k cd /d "%~dp0backend" ^&^& .venv\Scripts\python.exe manage.py migrate ^&^& .venv\Scripts\python.exe manage.py carregar_biblioteca ^&^& .venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000

rem App apontando para o backend pelo IP da rede
cd /d "%~dp0frontend\project-gym"
set EXPO_PUBLIC_API_URL=http://%IP%:8000/api/v1
echo Escaneie o QR code abaixo com o app Expo Go.
call npx expo start --clear
pause
