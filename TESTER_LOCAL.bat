@echo off
REM Tests en local, en un double-clic : emulateurs Firebase (fenetre a part) + serveur du site sur http://localhost:5050.
REM Le site s ouvre dans le navigateur ; le lexique et les comptes d essai marchent grace aux emulateurs.
REM Pour arreter : fermer les deux fenetres (ou Ctrl+C dans la fenetre du serveur).
REM Les comptes et donnees d essai sont crees automatiquement (scripts\peupler-emulateurs.mjs).
REM
REM Deroulement : 1) fermer les anciennes fenetres ; 2) liberer les ports (verifie qu ils sont libres) ;
REM 3) demarrer les emulateurs et attendre que Auth (9099) et Firestore (8085) ecoutent ;
REM 4) peupler les comptes d essai, en reessayant tant que les emulateurs tournent ; 5) ouvrir le site.
REM Si la fenetre des emulateurs disparait ou si un port reste pris, le fichier dit pourquoi et s arrete.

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

REM 1) Fenetres d une session precedente (titres exacts, rien d autre n est touche).
echo [1/5] Fermeture des fenetres d une session precedente...
taskkill /FI "WINDOWTITLE eq Alfamous1 - emulateurs" /T /F >nul 2>&1

REM 2) Ports : ferme les processus Alfamous1 qui les tiennent, puis verifie qu ils sont libres.
echo [2/5] Liberation des ports...
call npm run fermer:emulateurs >nul 2>&1
call :port_libre 9099 Auth || goto arret_port
call :port_libre 8085 Firestore || goto arret_port
call :port_libre 5050 "serveur du site" || goto arret_port

REM 3) Emulateurs, puis attente reelle (pas un delai fixe) : Auth et Firestore doivent ecouter.
echo [3/5] Demarrage des emulateurs (fenetre "Alfamous1 - emulateurs")...
start "Alfamous1 - emulateurs" cmd /k "cd /d "%ALFAMOUS1%" && npm run emulateurs"
set /a attente=0
:attendre
call :ecoute 9099 && call :ecoute 8085 && goto emulateurs_prets
set /a attente+=1
if %attente% geq 60 goto emul_lent
tasklist /v /fi "WINDOWTITLE eq Alfamous1 - emulateurs" 2>nul | findstr /i "Alfamous1" >nul || goto emul_mort
timeout /t 2 /nobreak >nul
goto attendre

:emulateurs_prets
echo       Emulateurs prets.

REM 4) Comptes d essai : on reessaie tant que la fenetre des emulateurs tourne (jusqu a 2 minutes).
echo [4/5] Comptes et donnees d essai...
set /a essais=0
:peupler
call npm run emulateurs:peupler >nul 2>&1
if not errorlevel 1 goto peuple_ok
set /a essais+=1
if %essais% geq 24 goto peuple_echec
tasklist /v /fi "WINDOWTITLE eq Alfamous1 - emulateurs" 2>nul | findstr /i "Alfamous1" >nul || goto emul_mort
timeout /t 5 /nobreak >nul
goto peupler

:peuple_ok
echo       Comptes prets : membre@essai.local, modo@essai.local, admin@essai.local (mot de passe essai123).

REM 5) Site.
echo [5/5] Ouverture du site : http://localhost:5050
start "" http://localhost:5050
echo.
echo Serveur du site : http://localhost:5050  (F5 pour voir une modification)
echo Console des emulateurs : http://localhost:4000
echo.
call npm run servir
pause
exit /b 0

REM ---------- Sous-programmes ----------

REM :port_libre PORT NOM : OK si personne n ecoute sur PORT, sinon explique et renvoie une erreur.
:port_libre
call :ecoute %1 && (echo ARRET : le port %1 ^(%~2^) est pris par un autre programme. & call :qui %1 & exit /b 1)
exit /b 0

REM :ecoute PORT : renvoie 0 si un processus ecoute sur PORT.
:ecoute
netstat -ano | findstr /r /c:":%1 .*LISTENING" >nul 2>&1
exit /b %errorlevel%

REM :qui PORT : affiche le processus qui tient le port (nom et PID).
:qui
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":%1 .*LISTENING"') do (
  echo   Processus : PID %%p
  tasklist /fi "PID eq %%p" | findstr /v "===" | findstr /v "Nom"
)
echo   Fermez cette fenetre ou ce programme, puis relancez ce fichier.
exit /b 0

:emul_lent
echo.
echo ECHEC : les emulateurs ne demarrent pas en 2 minutes. Lire la fenetre "Alfamous1 - emulateurs".
pause
exit /b 1

:emul_mort
echo.
echo ECHEC : la fenetre "Alfamous1 - emulateurs" s est fermee ou a plante. Lire ses messages, puis relancer ce fichier.
pause
exit /b 1

:peuple_echec
echo.
echo Donnees d essai non creees apres 2 minutes. Lire la fenetre "Alfamous1 - emulateurs", puis relancer ce fichier.
pause
exit /b 1

:arret_port
pause
exit /b 1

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
