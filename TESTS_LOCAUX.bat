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

REM Ferme les fenetres cmd d une session precedente (titres exacts, rien d autre n est touche).
taskkill /FI "WINDOWTITLE eq Alfamous1 - emulateurs" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Alfamous1 - tests locaux" /T /F >nul 2>&1

REM Libere les ports des emulateurs et du serveur s ils sont deja pris (ancienne session).
call npm run fermer:emulateurs >nul 2>&1

echo Demarrage des emulateurs (fenetre "Alfamous1 - emulateurs")...
start "Alfamous1 - emulateurs" cmd /k "cd /d "%ALFAMOUS1%" && npm run emulateurs"
echo Attente des emulateurs (25 secondes)...
timeout /t 25 /nobreak >nul

echo Comptes et donnees d essai (nouvelle tentative toutes les 5 secondes, jusqu a 2 minutes)...
set /a essais=0
:peupler
call npm run emulateurs:peupler >nul 2>&1
if not errorlevel 1 goto peuple_ok
set /a essais+=1
if %essais% geq 24 goto peuple_echec
timeout /t 5 /nobreak >nul
goto peupler

:peuple_echec
echo Donnees d essai non creees apres 2 minutes. Lire la fenetre "Alfamous1 - emulateurs", puis relancer ce fichier.
pause
exit /b 1

:peuple_ok
echo Comptes d essai prets : membre@essai.local, modo@essai.local, admin@essai.local (mot de passe essai123).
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
