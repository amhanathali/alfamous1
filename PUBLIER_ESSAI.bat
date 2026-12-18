@echo off
REM ======================================================================
REM  Option 1 : mise en ligne sur l essai (alfamous-essai.web.app), en un double-clic.
REM  0. si le dossier est sur main : passe sur la branche de la pull request ouverte (sinon la plus recente)
REM  1. verifie que tout est enregistre dans Git (dossier propre)
REM  2. envoie la branche sur GitHub (git push, jamais de force)
REM  3. ferme les emulateurs locaux, puis lance npm run publier (tests, regles, fonctions, site)
REM  4. ouvre le site d essai ; propose de fusionner la PR dans main (attend les controles GitHub, automatique)
REM  Mode choisi par un menu au lancement (1 rapide par defaut, 2 sans tests, 3 normal, 4 complet) ou donne en argument.
REM  Ensuite : PUBLIER_PROD.bat
REM
REM  ATTENTION : le reglage AutoRun de ce PC envoie chaque sous-commande de cmd (for /f) vers l ancien
REM  dossier Desktop\Alfamous. Ici : aucun git ni gh dans un for /f ; sorties par fichier et git -C.
REM ======================================================================
set "RACINE=%~dp0"
cd /d "%RACINE%" || goto pas_alfamous1
set "RACINE=%CD%"
findstr /c:"\"name\": \"alfamous1\"" package.json >nul || goto pas_alfamous1
title Alfamous1 - publier sur l essai
set "DEPOT=amhanathali/alfamous1"
set "TMPB=%TEMP%\alfa-branche.txt"
set "MODIFS=%TEMP%\alfa-modifs.txt"

REM Ferme les fenetres cmd des emulateurs et du serveur restees ouvertes (titres exacts : rien d autre n est touche).
taskkill /FI "WINDOWTITLE eq Alfamous1 - emulateurs" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Alfamous1 - local" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq Alfamous1 - tests locaux" /T /F >nul 2>&1

REM package-lock.json est regenere par npm (outils) : remis a la version GitHub, comme l ancien ESSAI_LOCAL.
git -C "%RACINE%" checkout -- package-lock.json functions/package-lock.json >nul 2>&1
git -C "%RACINE%" status --porcelain --untracked-files=no > "%MODIFS%" 2>nul
for %%F in ("%MODIFS%") do if %%~zF GTR 0 goto modifs

set "BRANCHE="
git -C "%RACINE%" branch --show-current > "%TMPB%" 2>nul
set /p BRANCHE=<"%TMPB%"
if /i "%BRANCHE%"=="main" call :prendre_pr
set "BRANCHE="
git -C "%RACINE%" branch --show-current > "%TMPB%" 2>nul
set /p BRANCHE=<"%TMPB%"
if "%BRANCHE%"=="" goto pas_branche
if /i "%BRANCHE%"=="main" goto sur_main

echo [1/3] Branche "%BRANCHE%" : envoi sur GitHub...
git -C "%RACINE%" push -u origin "%BRANCHE%"
if errorlevel 1 goto echec

echo [2/3] Fermeture des emulateurs locaux (les tests des regles en ont besoin)...
call npm run fermer:emulateurs >nul 2>&1

REM Mode : donne en argument (PUBLIER_ESSAI.bat --rapide), sinon menu ; sans reponse en 10 s : rapide.
set "MODE=%*"
if not "%MODE%"=="" goto lancer
echo.
echo Mode de mise en ligne :
echo   1 = RAPIDE      sans tests, seulement les fonctions modifiees   (choix par defaut dans 10 s)
echo   2 = SANS TESTS  ce qui a change, sans les tests
echo   3 = NORMAL      ce qui a change, avec tous les tests
echo   4 = COMPLET     tout, avec tous les tests
choice /c 1234 /n /t 10 /d 1 /m "Votre choix (1-4) : "
if errorlevel 4 set "MODE=--complet"
if errorlevel 3 if not errorlevel 4 set "MODE="
if errorlevel 2 if not errorlevel 3 set "MODE=--sans-tests"
if errorlevel 1 if not errorlevel 2 set "MODE=--rapide"

:lancer
echo [3/3] Mise en ligne sur l essai (mode : %MODE%)...
call npm run publier -- %MODE%
if errorlevel 1 goto echec

start "" https://alfamous-essai.web.app
echo.
echo Fusionner la PR dans main des que les controles GitHub reussissent ?
choice /c ON /n /t 15 /d N /m "O = oui, fusionner / N = non, plus tard (defaut dans 15 s) : "
if errorlevel 2 goto fin_essai
call :fusionner
:fin_essai
echo.
echo Termine : version en ligne sur l essai. Testez-la, puis lancez PUBLIER_PROD.bat.
pause
exit /b 0

REM ---------- Sous-programmes ----------

REM Fusionne la PR de la branche dans main : attend la fin des controles GitHub (sans intervention), fusionne s ils reussissent.
:fusionner
set "PR="
gh pr view "%BRANCHE%" -R %DEPOT% --json number --jq .number > "%TMPB%" 2>nul
set /p PR=<"%TMPB%"
if not defined PR (
  echo Aucune pull request ouverte pour "%BRANCHE%" : rien a fusionner.
  exit /b 0
)
echo PR %PR% : attente des controles GitHub...
gh pr checks %PR% -R %DEPOT% --watch --fail-fast
if errorlevel 1 (
  echo ATTENTION : un controle GitHub a echoue ou est introuvable : la PR %PR% n est PAS fusionnee.
  exit /b 1
)
gh pr merge %PR% -R %DEPOT% --merge
if errorlevel 1 (
  echo ATTENTION : la fusion de la PR %PR% a echoue. Voir les messages ci-dessus.
  exit /b 1
)
echo PR %PR% fusionnee dans main.
exit /b 0

REM Sur main : prend la branche de la pull request ouverte vers main (la plus recemment mise a jour) ;
REM sans reponse de gh, la branche distante la plus recemment modifiee (hors main).
:prendre_pr
echo Dossier sur main : recherche de la branche a publier...
set "PRBR="
gh pr list -R %DEPOT% --base main --state open --json headRefName,updatedAt --jq "sort_by(.updatedAt) | reverse | .[0].headRefName" > "%TMPB%" 2>nul
set /p PRBR=<"%TMPB%"
if defined PRBR goto prbr_ok
git -C "%RACINE%" fetch origin >nul 2>&1
git -C "%RACINE%" for-each-ref --sort=-committerdate --count=8 --format=%%(refname:short) refs/remotes/origin/ > "%TMPB%" 2>nul
findstr /v /x /c:"origin" /c:"origin/main" /c:"origin/HEAD" "%TMPB%" > "%MODIFS%"
set /p PRBR=<"%MODIFS%"
if defined PRBR set "PRBR=%PRBR:origin/=%"
:prbr_ok
if not defined PRBR exit /b 0
echo Branche retenue : %PRBR%
git -C "%RACINE%" fetch origin "%PRBR%" >nul 2>&1
git -C "%RACINE%" switch "%PRBR%"
exit /b 0

:modifs
echo.
echo ARRET : des fichiers suivis sont modifies et non enregistres. Rien n a ete envoye.
type "%MODIFS%"
pause
exit /b 1

:sur_main
echo.
echo ARRET : aucune branche a publier (dossier sur main, aucune autre branche trouvee).
pause
exit /b 1

:pas_branche
echo.
echo ARRET : aucune branche courante (HEAD detache ?).
pause
exit /b 1

:echec
echo.
echo ECHEC : lire les messages ci-dessus. Rien n a ete mis en ligne si le message indique ARRET.
pause
exit /b 1

:pas_alfamous1
echo.
echo ARRET : dossier Alfamous1 introuvable (dossier actuel : %CD%).
pause
exit /b 1
