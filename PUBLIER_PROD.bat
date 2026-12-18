@echo off
REM ======================================================================
REM  Option 2 : mise en production (alfamous-atelier.web.app), en un double-clic.
REM  1. verifie que tout est enregistre et que la branche n est pas main
REM  2. envoie la branche sur GitHub (git push, jamais de force)
REM  3. demande de taper PROD pour confirmer
REM  4. npm run publier -- prod : refuse si la version n a pas ete essayee sur l essai
REM  5. si la mise en production reussit : fusionne la PR dans main (gh pr merge), sans cliquer sur GitHub
REM  6. ouvre le site de production
REM ======================================================================
set "ALFAMOUS1=%~dp0"
cd /d "%ALFAMOUS1%" || goto pas_alfamous1
findstr /c:"\"name\": \"alfamous1\"" package.json >nul || goto pas_alfamous1
title Alfamous1 - mise en production

for /f "delims=" %%b in ('git branch --show-current') do set "BRANCHE=%%b"
if "%BRANCHE%"=="" goto pas_branche
if /i "%BRANCHE%"=="main" goto sur_main
for /f "delims=" %%s in ('git status --porcelain') do goto modifs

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

:modifs
echo.
echo ARRET : des fichiers sont modifies et non enregistres. Rien n a ete envoye.
git status --short
pause
exit /b 1

:sur_main
echo.
echo ARRET : vous etes sur la branche main. Lancer depuis la branche de la PR.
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
