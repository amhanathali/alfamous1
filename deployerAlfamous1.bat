@echo off
REM Deploiement d Alfamous1 (CLAUDE.md, deroulement d un chantier) :
REM   deployerAlfamous1.bat                    -> menu : ou (essai, production) et quoi mettre en ligne
REM   deployerAlfamous1.bat essai [quoi]       -> site d essai (https://alfamous-essai.web.app) :
REM                                               la branche modifiee le plus recemment sur GitHub (ou main)
REM   deployerAlfamous1.bat <branche> [quoi]   -> site d essai, cette branche
REM   deployerAlfamous1.bat prod [quoi]        -> production (alfamous-atelier) : TOUJOURS main, confirmation "PROD"
REM Quoi (sans ce mot : complet) :
REM   site         le site seulement (Hosting) : le plus rapide
REM   site-regles  le site, les regles et index Firestore, les regles Storage
REM   regles       les regles et index seulement
REM   fonctions    les Cloud Functions seulement
REM   complet      tout
REM Etapes (seulement celles qui servent au choix) :
REM   0. code a jour : git fetch, puis la branche choisie (essai) ou main (prod) ; jamais de fusion ; npm install
REM      (functions/ : seulement avec les Cloud Functions, ou si ses modules manquent)
REM   1. npm test, toujours ; tests des regles (npm run test:regles) seulement si les regles sont mises en ligne
REM      (les emulateurs et les autres fenetres cmd sont fermes d abord, automatiquement)
REM   2. avec le site : construction de dist/ et des pages publiques des articles (npm run construire -- --articles) :
REM      lecture des articles publies avec la cle de service HORS du depot :
REM        essai : %USERPROFILE%\cles\alfamous-essai.json     prod : %USERPROFILE%\cles\alfamous-atelier.json
REM      cle absente : on demande s il faut continuer sans ces pages
REM   3. mise en ligne de ce qui a ete choisi
REM --- Dossier Alfamous1 : celui de ce fichier ; en secours %USERPROFILE%\Desktop\Alfamous1.
REM     Jamais le dossier par defaut de cmd (reglage AutoRun du PC vers Desktop\Alfamous).
set "ALFAMOUS1=%~dp0"
if not exist "%ALFAMOUS1%package.json" set "ALFAMOUS1=%USERPROFILE%\Desktop\Alfamous1\"
cd /d "%ALFAMOUS1%" || goto pas_alfamous1
findstr /c:"\"name\": \"alfamous1\"" package.json >nul || goto pas_alfamous1
if "%~1"=="suite" goto suite
title Alfamous1 - deploiement
set "DEMANDE=%~1"
set "QUOI=%~2"
if not "%DEMANDE%"=="" goto quoi_choisi

echo.
echo   Ou mettre en ligne ?
echo     1. Site d essai  (Entree)
echo     2. PRODUCTION    (branche main)
echo     0. Quitter
set "CHOIX="
set /p CHOIX=Votre choix : 
if not defined CHOIX set "CHOIX=1"
if "%CHOIX%"=="0" exit /b 0
if "%CHOIX%"=="1" set "DEMANDE=essai"
if "%CHOIX%"=="2" set "DEMANDE=prod"
if "%DEMANDE%"=="" goto choix_inconnu

echo.
echo   Quoi mettre en ligne ?
echo     1. Site seulement           le plus rapide : pages, styles, textes  (Entree)
echo     2. Site + regles            si firestore.rules, firestore.indexes.json ou storage.rules ont change
echo     3. Complet                  si functions/ a change aussi, ou en cas de doute
echo     4. Regles seulement
echo     5. Cloud Functions seulement
echo     0. Quitter
set "CHOIX="
set /p CHOIX=Votre choix : 
if not defined CHOIX set "CHOIX=1"
if "%CHOIX%"=="0" exit /b 0
if "%CHOIX%"=="1" set "QUOI=site"
if "%CHOIX%"=="2" set "QUOI=site-regles"
if "%CHOIX%"=="3" set "QUOI=complet"
if "%CHOIX%"=="4" set "QUOI=regles"
if "%CHOIX%"=="5" set "QUOI=fonctions"
if "%QUOI%"=="" goto choix_inconnu

:quoi_choisi
if "%QUOI%"=="" set "QUOI=complet"
call :lire_quoi
if "%PARTIES%"=="" goto choix_inconnu
REM Modules des Cloud Functions : utiles a leur mise en ligne, et npm test en a besoin.
set "INSTALLER_FONCTIONS=%AVEC_FONCTIONS%"
if not exist "functions\node_modules\" set "INSTALLER_FONCTIONS=1"
echo.
echo [0/3] Mise a jour du code...
REM package-lock.json (regeneres par npm) : remis a leur version GitHub.
git checkout -- package-lock.json functions/package-lock.json
git fetch --prune origin || goto echec_git
if /i "%DEMANDE%"=="prod" goto version_prod
REM Site d essai : branche demandee, sinon la plus recemment modifiee sur GitHub (comme l ancien ESSAI_LOCAL.bat).
REM Aucune commande git dans une sous-invite (for /f) : le reglage AutoRun du PC la renverrait vers Desktop\Alfamous.
set "BRANCHE=%DEMANDE%"
if /i "%BRANCHE%"=="essai" set "BRANCHE="
if not "%BRANCHE%"=="" goto branche_choisie
git for-each-ref --sort=-committerdate --count=3 --format="%%(refname)" refs/remotes/origin > "%TEMP%\deployer-alfamous1-branches.txt"
findstr /v /x /c:"refs/remotes/origin/HEAD" "%TEMP%\deployer-alfamous1-branches.txt" > "%TEMP%\deployer-alfamous1-branche.txt"
set "REF="
set /p REF=< "%TEMP%\deployer-alfamous1-branche.txt"
if not defined REF set "REF=refs/remotes/origin/main"
set "BRANCHE=%REF:refs/remotes/origin/=%"
:branche_choisie
git rev-parse --verify --quiet "origin/%BRANCHE%" >nul 2>&1 || goto branche_inconnue
REM Bloc lu en entier avant execution : changer de branche peut modifier ce fichier sans risque,
REM puis la version de la branche est relancee pour la suite.
(
  if /i "%BRANCHE%"=="main" (
    git checkout main
    if not errorlevel 1 git merge --ff-only origin/main
  ) else (
    git checkout -B "%BRANCHE%" "origin/%BRANCHE%"
  )
  if errorlevel 1 goto echec_git
  call npm install --no-audit --no-fund
  if "%INSTALLER_FONCTIONS%"=="1" call npm ci --prefix functions --no-audit --no-fund
  call "%~f0" suite essai "%BRANCHE%" %QUOI%
  exit /b
)

:version_prod
(
  git checkout main || goto echec_git
  git merge --ff-only origin/main || goto echec_git
  call npm install --no-audit --no-fund
  if "%INSTALLER_FONCTIONS%"=="1" call npm ci --prefix functions --no-audit --no-fund
  call "%~f0" suite prod main %QUOI%
  exit /b
)

:suite
REM Sans 4e mot (ancienne version de ce fichier qui relance celle-ci) : complet.
set "QUOI=%~4"
if "%QUOI%"=="" set "QUOI=complet"
call :lire_quoi
if "%PARTIES%"=="" goto choix_inconnu
REM Fermeture ici (et non avant la mise a jour) : elle sert aussi au premier lancement apres une mise a jour du fichier.
echo Fermeture des emulateurs, du serveur local et des autres fenetres cmd...
REM --- Fermeture de ce qui peut bloquer : processus qui ecoutent sur les ports %FERMER_PORTS% ;
REM     node/java d Alfamous1 ou de Firebase ; autres fenetres cmd (celle-ci et ses parents sont gardees).
set "FERMER_PORTS=4000,4400,4500,5001,5005,8085,9099,9150,9199,5050"
set "FERMER_TOUT=1"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$garder = @(); $p = (Get-CimInstance Win32_Process -Filter ('ProcessId=' + $PID)).ParentProcessId; while ($p) { $garder += $p; $q = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $p); if (-not $q) { break }; $p = $q.ParentProcessId; if ($garder -contains $p) { break } }; $ports = $env:FERMER_PORTS -split ','; Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { ($ports -contains [string]$_.LocalPort) -and ($garder -notcontains $_.OwningProcess) -and ($_.OwningProcess -gt 4) } | ForEach-Object { 'port ' + $_.LocalPort + ' : ferme ' + $_.OwningProcess; Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }; if ($env:FERMER_TOUT -eq '1') { Get-CimInstance Win32_Process | Where-Object { ($_.Name -in 'node.exe','java.exe') -and ($_.CommandLine -match 'Alfamous1|firebase|emulat') -and ($garder -notcontains $_.ProcessId) } | ForEach-Object { 'ferme ' + $_.Name + ' ' + $_.ProcessId; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Get-Process cmd -ErrorAction SilentlyContinue | Where-Object { $garder -notcontains $_.Id } | ForEach-Object { 'ferme cmd ' + $_.Id; Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue } }"
timeout /t 2 /nobreak >nul
set CIBLE=essai
set SITE=https://alfamous-essai.web.app
set CLE=%USERPROFILE%\cles\alfamous-essai.json
echo.
echo   ==================================================================
echo     Version mise en ligne : %~3
echo     Mise en ligne de : %QUOI% ^(%PARTIES%^)
git log -1 --date=format:"%%d/%%m/%%Y %%H:%%M" --format="    Dernier changement : %%cd - %%h %%s"
echo   ==================================================================
if /i "%~2"=="prod" (
  set CIBLE=prod
  set SITE=https://alfamous-atelier.web.app
  set CLE=%USERPROFILE%\cles\alfamous-atelier.json
)
if "%CIBLE%"=="prod" (
  echo.
  echo ATTENTION : mise en ligne en PRODUCTION ^(alfamous-atelier^).
  set /p REPONSE=Tapez PROD pour confirmer : 
)
if "%CIBLE%"=="prod" if not "%REPONSE%"=="PROD" (
  echo Annule.
  pause
  exit /b 1
)

echo.
echo [1/3] Tests...
call npm test || goto echec
if "%AVEC_REGLES%"=="1" call npm run test:regles || goto echec_regles

if not "%AVEC_SITE%"=="1" goto construit
echo.
echo [2/3] Construction de dist/ (application et pages publiques des articles)...
if exist "%CLE%" goto avec_articles
echo.
echo Cle de service introuvable : %CLE%
echo Sans elle, les pages publiques des articles (/articles/...) ne sont pas construites
echo et celles deja en ligne disparaissent a ce deploiement.
set /p SANS=Continuer sans les pages des articles ? (O/N) : 
if /i not "%SANS%"=="O" goto echec
call npm run construire || goto echec
goto construit
:avec_articles
set GOOGLE_APPLICATION_CREDENTIALS=%CLE%
call npm run construire -- --articles --projet %CIBLE% || goto echec
:construit

echo.
echo [3/3] Mise en ligne sur %CIBLE% : %PARTIES%...
call npx firebase deploy --only %PARTIES% --project %CIBLE% || goto echec_deploiement

echo.
echo Deploiement termine : %SITE%
echo Penser a recharger la page avec Ctrl+F5.
pause
exit /b 0

REM Traduit %QUOI% : PARTIES (pour firebase --only) et AVEC_SITE, AVEC_REGLES, AVEC_FONCTIONS ; inconnu : PARTIES vide.
:lire_quoi
set "PARTIES="
set "AVEC_SITE="
set "AVEC_REGLES="
set "AVEC_FONCTIONS="
if /i "%QUOI%"=="site" set "PARTIES=hosting"
if /i "%QUOI%"=="site-regles" set "PARTIES=hosting,firestore,storage"
if /i "%QUOI%"=="regles" set "PARTIES=firestore,storage"
if /i "%QUOI%"=="fonctions" set "PARTIES=functions"
if /i "%QUOI%"=="complet" set "PARTIES=hosting,firestore,functions,storage"
if /i "%QUOI%"=="site" set "AVEC_SITE=1"
if /i "%QUOI%"=="site-regles" set "AVEC_SITE=1"
if /i "%QUOI%"=="complet" set "AVEC_SITE=1"
if /i "%QUOI%"=="site-regles" set "AVEC_REGLES=1"
if /i "%QUOI%"=="regles" set "AVEC_REGLES=1"
if /i "%QUOI%"=="complet" set "AVEC_REGLES=1"
if /i "%QUOI%"=="fonctions" set "AVEC_FONCTIONS=1"
if /i "%QUOI%"=="complet" set "AVEC_FONCTIONS=1"
exit /b 0

:choix_inconnu
echo.
echo Choix inconnu. Mots possibles : site, site-regles, regles, fonctions, complet.
echo Rien n a ete mis en ligne.
pause
exit /b 1

:echec_git
echo.
echo Mise a jour du code impossible : fichiers modifies dans le dossier ? (git status pour voir^)
echo Rien n a ete mis en ligne.
pause
exit /b 1

:branche_inconnue
echo.
echo Branche introuvable sur GitHub : %BRANCHE%
echo Rien n a ete mis en ligne.
pause
exit /b 1

:echec_regles
echo.
echo Les tests des regles n ont pas pu se lancer ou ont echoue.
echo Lire les messages ci-dessus (un port encore occupe ? relancer ce fichier, il ferme les emulateurs).
echo Rien n a ete mis en ligne.
pause
exit /b 1

:echec_deploiement
echo.
echo La mise en ligne a echoue. Si Firebase demande une connexion : npx firebase login, puis relancer.
pause
exit /b 1

:echec
echo.
echo Echec : rien n a ete mis en ligne. Lire les messages ci-dessus.
pause
exit /b 1

:pas_alfamous1
echo.
echo ARRET : dossier Alfamous1 introuvable (dossier actuel : %CD%).
echo Le fichier .bat doit etre dans Desktop\Alfamous1.
pause
exit /b 1
