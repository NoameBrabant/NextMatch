@echo off
rem Double-clique sur ce fichier pour lancer Calendrier Sport.
cd /d "%~dp0"
start "" powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0launcher\launcher.ps1"
