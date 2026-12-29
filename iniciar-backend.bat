@echo off
title Project Gym - Backend
cd /d "%~dp0backend"
echo Aplicando migracoes do banco...
".venv\Scripts\python.exe" manage.py migrate
echo Atualizando a biblioteca de exercicios...
".venv\Scripts\python.exe" manage.py carregar_biblioteca
echo.
echo Backend em http://127.0.0.1:8000  (feche esta janela para parar)
".venv\Scripts\python.exe" manage.py runserver 127.0.0.1:8000
pause
