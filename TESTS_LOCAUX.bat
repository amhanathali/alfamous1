@echo off
REM Tests en local, en un double-clic : emulateurs Firebase (fenetre a part) + serveur du site sur http://localhost:5050.
REM Le site s ouvre dans le navigateur ; le lexique et les comptes d essai marchent grace aux emulateurs.
REM Pour arreter : fermer les deux fenetres (ou Ctrl+C dans la fenetre du serveur).
REM Les comptes et donnees d essai sont crees automatiquement (scripts\peupler-emulateurs.mjs).
set "ALFAMOUS1=%~dp0"
if not exist "%ALFAMOUS1%package.json" set "ALFAMOUS1=%USERPROFILE%\Desktop\Alfamous1\"
cd /d "%ALFAMOUS1%" || goto pas_alfamous1
findstr /c:"\"name\": \"alfamous1\"" package.json >nul || goto pas_alfamous1
title Alfamous1 - tests locaux

if not exist node_modules\firebase-tools (
  echo Premiere fois : installation des outils, npm install...
  call npm install || goto echec
)
if not exist functions\node_modules (
  call npm ci --prefix functions --no-audit --no-fund || goto echec
)

REM Libere les ports des emulateurs et du serveur s ils sont deja pris (ancienne session).
call npm run fermer:emulateurs >nul 2>&1

echo Demarrage des emulateurs (fenetre "Alfamous1 - emulateurs")...
start "Alfamous1 - emulateurs" cmd /k "cd /d "%ALFAMOUS1%" && npm run emulateurs"
echo Attente des emulateurs (20 secondes)...
timeout /t 20 /nobreak >nul

echo Comptes et donnees d essai...
call npm run emulateurs:peupler
if errorlevel 1 (
  echo Donnees d essai non creees : attendre que la fenetre des emulateurs affiche "All emulators ready", puis relancer ce fichier.
  pause
)
start "" http://localhost:5050

echo.
echo Serveur du site : http://localhost:5050  (F5 pour voir une modification)
echo Console des emulateurs : http://localhost:4000
echo.
call npm run servir
pause
exit /b 0

:echec
echo.
echo ECHEC de l installation. Lire les messages ci-dessus.
pause
exit /b 1

:pas_alfamous1
echo.
echo ARRET : dossier Alfamous1 introuvable (dossier actuel : %CD%).
pause
exit /b 1
