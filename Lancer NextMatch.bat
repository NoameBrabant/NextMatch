@echo off
rem Double-clique sur ce fichier pour lancer NextMatch (une fenêtre te demande la version : complète ou démo).
cd /d "%~dp0"
title NextMatch

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est necessaire. Installe la version LTS puis relance ce fichier.
  start "" https://nodejs.org/fr/download
  pause
  exit /b 1
)

node scripts\launch.mjs
if errorlevel 1 (
  echo.
  echo Une erreur est survenue. Copie le message ci-dessus pour obtenir de l'aide.
  pause
  exit /b 1
)
