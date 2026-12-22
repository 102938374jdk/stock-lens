@echo off
cd /d "%~dp0"
title Stock Lens
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:4321"
node server.mjs
pause
