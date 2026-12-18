@echo off
REM ======================================================================
REM  Option 2 : mise en production (alfamous-atelier.web.app), en un double-clic.
REM  0. si le dossier est sur main : passe toute seule sur la branche de la pull request ouverte vers main
REM  1. verifie que tout est enregistre dans Git (dossier propre), envoie la branche sur GitHub
REM  2. demande de taper PROD pour confirmer
REM  3. npm run publier -- prod : refuse si la version n a pas ete essayee sur l essai
REM  4. si la mise en production reussit : fusionne la PR dans main (gh pr merge)
REM  5. ouvre le site de production
REM ======================================================================
set "ALFAMOUS1=%~dp0"
cd /d "%ALFAMOUS1%" || goto pas_alfamous1
findstr /c:"\"name\": \"alfamous1\"" package.json >nul || goto pas_alfamous1
title Alfamous1 - mise en production
REM Ferme les fenetres cmd des emulateurs et du serveur restees ouvertes (titres exacts : rien d autre n est touche).
taskkill /FI "WINDOWTITLE eq Alfamous1 - emulateurs" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Alfamous1 - local" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Alfamous1 - tests locaux" /T /F >nul 2>&1

REM package-lock.json est régénéré par npm (outils) : remis à la version GitHub, comme l ancien ESSAI_LOCAL.
git checkout -- package-lock.json functions/package-lock.json >nul 2>&1
set "MODIFS=%TEMP%\alfa-modifs.txt"
git status --porcelain --untracked-files=no > "%MODIFS%" 2>nul
for %%F in ("%MODIFS%") do if %%~zF GTR 0 goto modifs
for /f "delims=" %%b in ('git branch --show-current') do set "BRANCHE=%%b"
if /i "%BRANCHE%"=="main" call :prendre_pr
for /f "delims=" %%b in ('git branch --show-current') do set "BRANCHE=%%b"
if "%BRANCHE%"=="" goto pas_branche
if /i "%BRANCHE%"=="main" goto sur_main

echo [1/4] Envoi de la branche "%BRANCHE%" sur GitHub...
git push -u origin "%BRANCHE%"
if errorlevel 1 goto echec

set "REPONSE="
set /p REPONSE=Tapez PROD pour confirmer la mise en production :
if not "%REPONSE%"=="PROD" goto annule

echo [2/4] Fermeture des emulateurs locaux...
call npm run fermer:emulateurs >nul 2>&1

echo [3/4] Mise en production (refusee si la version n a pas ete essayee sur l essai)...
call npm run publier -- prod
if errorlevel 1 goto echec

echo [4/4] Fusion de la PR dans main...
set "PR="
for /f "delims=" %%n in ('gh pr view "%BRANCHE%" --json number --jq .number 2^>nul') do set "PR=%%n"
if not defined PR (
  echo Aucune pull request ouverte pour "%BRANCHE%" : rien a fusionner.
) else (
  gh pr merge %PR% --merge
  if errorlevel 1 (
    echo ATTENTION : la mise en production a reussi, mais la fusion de la PR %PR% a echoue. Voir les messages ci-dessus.
  ) else (
    echo PR %PR% fusionnee dans main.
  )
)

start "" https://alfamous-atelier.web.app
echo.
echo Termine : version en production.
pause
exit /b 0

REM ---------- Sous-programmes ----------

REM Sur main : prend la branche de la pull request ouverte vers main (la plus recente). Sans PR, reste sur main.
:prendre_pr
echo Dossier sur main : recherche de la pull request ouverte vers main...
set "PRBR="
for /f "delims=" %%h in ('gh pr list --base main --state open --json headRefName,updatedAt --jq "sort_by(.updatedAt) ^| reverse ^| .[0].headRefName" 2^>nul') do set "PRBR=%%h"
if defined PRBR goto prbr_ok
REM Repli sans GitHub CLI : la branche distante la plus recemment modifiee (hors main).
git fetch origin >nul 2>&1
set "TMPF=%TEMP%\alfa-branches.txt"
git for-each-ref --sort=-committerdate --count=8 --format=%%(refname:short) refs/remotes/origin/ > "%TMPF%" 2>nul
for /f "usebackq delims=" %%r in (`findstr /v /x /c:"origin" /c:"origin/main" /c:"origin/HEAD" "%TMPF%"`) do if not defined PRBR set "PRBR=%%r"
if defined PRBR set "PRBR=%PRBR:origin/=%"
echo Branche retenue : %PRBR%
:prbr_ok
if not defined PRBR exit /b 0
echo Passage sur la branche "%PRBR%".
git fetch origin "%PRBR%" >nul 2>&1
git switch "%PRBR%"
exit /b 0

:modifs
echo.
echo ARRET : des fichiers sont modifies et non enregistres. Rien n a ete envoye.
type "%MODIFS%"
pause
exit /b 1

:sur_main
echo.
echo ARRET : aucune pull request ouverte vers main. Rien a mettre en production.
pause
exit /b 1

:pas_branche
echo.
echo ARRET : aucune branche courante (HEAD detache ?).
pause
exit /b 1

:annule
echo Annule. Rien n a ete mis en production.
pause
exit /b 1

:echec
echo.
echo ECHEC : lire les messages ci-dessus. Rien n a ete mis en production si le message indique ARRET.
pause
exit /b 1

:pas_alfamous1
echo.
echo ARRET : dossier Alfamous1 introuvable (dossier actuel : %CD%).
pause
exit /b 1
