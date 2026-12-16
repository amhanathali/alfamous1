@echo off
REM Mise en ligne d Alfamous1 en un double-clic : 1 = essai, 2 = PROD.
REM Ce qui part (site, regles et index Firestore, regles Storage, fonctions) est calcule
REM automatiquement d apres ce qui a change depuis la derniere mise en ligne : scripts\publier.mjs.
REM Il faut que tout soit enregistre dans Git (dossier propre), sinon rien n est mis en ligne.
set "ALFAMOUS1=%~dp0"
cd /d "%ALFAMOUS1%" || goto pas_alfamous1
findstr /c:"\"name\": \"alfamous1\"" package.json >nul || goto pas_alfamous1
title Alfamous1 - mise en ligne

REM Ferme les emulateurs locaux (TESTS_LOCAUX.bat) : les tests des regles en ont besoin, sinon les ports sont pris.
call npm run fermer:emulateurs >nul 2>&1

echo.
echo   1. Essai  (alfamous-essai.web.app)
echo   2. PROD   (alfamous-atelier.web.app)
echo.
set "CHOIX="
set /p CHOIX=Votre choix (1 ou 2) :
if "%CHOIX%"=="1" goto essai
if "%CHOIX%"=="2" goto prod
echo Annule.
pause
exit /b 1

:essai
call npm run publier
goto fin

:prod
echo.
set "REPONSE="
set /p REPONSE=Tapez PROD pour confirmer la mise en production :
if not "%REPONSE%"=="PROD" goto annule
call npm run publier -- prod
goto fin

:annule
echo Annule.
pause
exit /b 1

:fin
if errorlevel 1 (
  echo.
  echo ECHEC : lire les messages ci-dessus. Rien n a ete mis en ligne si le message indique ARRET.
) else (
  echo.
  echo Termine. Recharger la page avec Ctrl+F5.
)
pause
exit /b 0

:pas_alfamous1
echo.
echo ARRET : dossier Alfamous1 introuvable ^(dossier actuel : %CD%^).
pause
exit /b 1
