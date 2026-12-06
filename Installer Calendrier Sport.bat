@echo off
rem Construit l'application de bureau Calendrier Sport puis lance son installeur.
cd /d "%~dp0"
title Calendrier Sport - installation

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est necessaire. Installe la version LTS puis relance ce fichier.
  start "" https://nodejs.org/fr/download
  pause
  exit /b 1
)

echo [1/3] Installation des dependances...
call npm install
if errorlevel 1 goto :error

echo [2/3] Construction de l'application, quelques minutes...
call npm run dist
if errorlevel 1 goto :error

echo [3/3] Lancement de l'installeur...
for %%f in ("dist\CalendrierSport-Setup-*.exe") do set "SETUP=%%f"
if not defined SETUP goto :error
start "" "%SETUP%"
exit /b 0

:error
echo.
echo Une erreur est survenue. Copie le message ci-dessus pour que Claude puisse t'aider.
pause
exit /b 1
