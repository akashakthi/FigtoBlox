@echo off
title FigtoBlox Local Bridge (localhost:8790)
cd /d "%~dp0bridge-local"
node server.mjs
pause
