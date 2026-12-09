@echo off
setlocal
set "ROOT=%~dp0"
set "DEST=%LOCALAPPDATA%\ChartreuseDesktop"
echo Chartreuse Desktop - installation portable
echo Destination: %DEST%
if not exist "%DEST%" mkdir "%DEST%"
echo Extraction du runtime Electron...
powershell -NoProfile -Command "Expand-Archive -Force -Path '%ROOT%electron-runtime-win32-x64.zip' -DestinationPath '%DEST%'"
if errorlevel 1 (
  echo Echec extraction. Verifie electron-runtime-win32-x64.zip
  pause
  exit /b 1
)
echo Injection de l'app Chartreuse...
if not exist "%DEST%\resources\app" mkdir "%DEST%\resources\app"
copy /Y "%ROOT%app-overlay\*" "%DEST%\resources\app\" >nul
if exist "%DEST%\resources\default_app.asar" del /f /q "%DEST%\resources\default_app.asar"
if exist "%DEST%\electron.exe" (
  if not exist "%DEST%\Chartreuse.exe" copy /Y "%DEST%\electron.exe" "%DEST%\Chartreuse.exe" >nul
)
echo.
echo OK. Lancement...
start "" "%DEST%\Chartreuse.exe"
echo Raccourci: %DEST%\Chartreuse.exe
echo Fermer la fenetre = reste en barre des taches.
pause
