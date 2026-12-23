@echo off
title ClinicaScribe AI - Servidor Local
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "C:\Users\drpac\.gemini\antigravity\scratch\clinica-scribe"
echo Iniciando ClinicaScribe AI en http://localhost:3000 ...
echo (Presiona Ctrl+C para detener el servidor)
echo.
call "C:\Program Files\nodejs\npm.cmd" run dev
pause
