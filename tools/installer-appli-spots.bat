@echo off
chcp 65001 >nul
title Installation de l'appli Tramontane Spots (Amazfit Balance 2)
cd /d "%~dp0..\appli-spots"
set "NODEVER=v22.24.0"
set "NODEDIR=%LOCALAPPDATA%\node22\node-%NODEVER%-win-x64"
set "ZEUS=%APPDATA%\npm\node_modules\@zeppos\zeus-cli\bin\main.js"
echo.
echo  === Installation de l'appli Tramontane Spots sur l'Amazfit Balance 2 ===
echo.
if not exist "%NODEDIR%\node.exe" (
  echo  [1/3] Telechargement de Node.js 22 portable ^(compatible avec l'outil Zepp^)...
  powershell -NoProfile -Command "$ProgressPreference='SilentlyContinue'; New-Item -ItemType Directory -Force '%LOCALAPPDATA%\node22' | Out-Null; Invoke-WebRequest 'https://nodejs.org/dist/%NODEVER%/node-%NODEVER%-win-x64.zip' -OutFile '%LOCALAPPDATA%\node22\node.zip'; Expand-Archive -Force '%LOCALAPPDATA%\node22\node.zip' '%LOCALAPPDATA%\node22'"
) else (
  echo  [1/3] Node.js 22 portable deja present.
)
if not exist "%NODEDIR%\node.exe" (
  echo  Echec du telechargement de Node.js 22. Verifie la connexion internet.
  pause
  exit /b
)
set "PATH=%NODEDIR%;%PATH%"
if not exist "%ZEUS%" (
  echo  [2/3] Installation de l'outil Zepp...
  call "%NODEDIR%\npm.cmd" install -g @zeppos/zeus-cli
) else (
  echo  [2/3] Outil Zepp deja installe.
)
if not exist "node_modules\@zeppos\zml" (
  echo  Installation des bibliotheques de l'appli...
  call "%NODEDIR%\npm.cmd" install
)
echo.
echo  [3/3] Envoi de l'appli : un QR code va s'afficher ci-dessous.
echo        Si la page de connexion Zepp s'ouvre, connecte-toi puis reviens ici.
echo        Telephone : appli Zepp ^> Peripherique ^> Mode developpeur ^> + ^(scanner^).
echo.
"%NODEDIR%\node.exe" "%ZEUS%" preview -t "Amazfit Balance 2" --js2bin false
echo.
echo  Termine. Si le QR code n'apparait pas en entier, agrandis la fenetre.
pause
