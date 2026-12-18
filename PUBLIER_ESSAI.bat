@echo off
REM ======================================================================
REM  Option 1 : mise en ligne sur l essai (alfamous-essai.web.app), en un double-clic.
REM  1. verifie que tout est enregistre dans Git (dossier propre) et que la branche n est pas main
REM  2. envoie la branche sur GitHub (git push, jamais de force)
REM  3. ferme les emulateurs locaux, puis lance npm run publier (tests, regles, fonctions, site)
REM  4. ouvre le site d essai
REM  Ensuite, si tout est bon : PUBLIER_PROD.bat
REM ======================================================================
set "ALFAMOUS1=%~dp0"
cd /d "%ALFAMOUS1%" || goto pas_alfamous1
findstr /c:"\"name\": \"alfamous1\"" package.json >nul || goto pas_alfamous1
title Alfamous1 - publier sur l essai

for /f "delims=" %%b in ('git branch --show-current') do set "BRANCHE=%%b"
if "%BRANCHE%"=="" goto pas_branche
if /i "%BRANCHE%"=="main" goto sur_main
for /f "delims=" %%s in ('git status --porcelain') do goto modifs

echo [1/3] Envoi de la branche "%BRANCHE%" sur GitHub...
git push -u origin "%BRANCHE%"
if errorlevel 1 goto echec

echo [2/3] Fermeture des emulateurs locaux (les tests des regles en ont besoin)...
call npm run fermer:emulateurs >nul 2>&1

echo [3/3] Mise en ligne sur l essai...
call npm run publier
if errorlevel 1 goto echec

start "" https://alfamous-essai.web.app
echo.
echo Termine : version en ligne sur l essai. Testez-la, puis lancez PUBLIER_PROD.bat.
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
echo ARRET : vous etes sur la branche main. Publier depuis la branche de la PR (proposition-simplifiee).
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
