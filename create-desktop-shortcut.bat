@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title Create Desktop App Shortcut - Janat Al-Hareth Studio

set "APP_DIR=%~dp0"
if "%APP_DIR:~-1%"=="\" set "APP_DIR=%APP_DIR:~0,-1%"
set "START_BAT=%APP_DIR%\start-janat-alhareth.bat"

if not exist "%START_BAT%" (
  echo [ERROR] Could not find start-janat-alhareth.bat inside:
  echo "%APP_DIR%"
  pause
  exit /b 1
)

echo Creating Desktop shortcut for Janat Al-Hareth Studio...

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$desktop = [Environment]::GetFolderPath('Desktop'); " ^
  "$lnk = $ws.CreateShortcut((Join-Path $desktop 'Janat Al-Hareth Studio.lnk')); " ^
  "$lnk.TargetPath = '%START_BAT%'; " ^
  "$lnk.WorkingDirectory = '%APP_DIR%'; " ^
  "$lnk.Description = 'Janat Al-Hareth Creative Studio (Video, Ads & Quotes)'; " ^
  "$lnk.WindowStyle = 7; " ^
  "$lnk.Save(); " ^
  "Write-Host 'OK: Created shortcut on Desktop -> Janat Al-Hareth Studio.lnk'"

echo.
echo Done! Double-click "Janat Al-Hareth Studio" on your Desktop anytime to launch the app window.
pause
