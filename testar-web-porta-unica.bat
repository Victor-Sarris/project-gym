@echo off
title Project Gym - Teste web (porta unica)
cd /d "%~dp0frontend\project-gym"
start "Proxy porta unica" /min node scripts\proxy-porta-unica.js
set EXPO_PUBLIC_API_URL=/api/v1
echo App + API juntos em http://127.0.0.1:8090
call npx expo start --port 8082 --clear
pause
