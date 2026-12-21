@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title SAAD NEXUS ULTRA - Start Server

set "APP_DIR=%~dp0"
cd /d "%APP_DIR%"

echo ========================================================
echo   SAAD NEXUS ULTRA / Janat Al-Hareth Studio - START
echo ========================================================

where node >nul 2>&1
if errorlevel 1 (
  if exist "C:\Program Files\nodejs\node.exe" set "PATH=%PATH%;C:\Program Files\nodejs"
)
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is NOT installed. Install LTS from https://nodejs.org/
  echo Press any key to exit...
  pause >nul
  exit /b 1
)

if not exist "node_modules" (
  echo [ERROR] node_modules folder is missing. Run install.bat or setup-and-run.bat first.
  echo Press any key to exit...
  pause >nul
  exit /b 1
)

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://127.0.0.1:3000/api/health'; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if %errorlevel%==0 (
  echo [OK] Server is already running on http://127.0.0.1:3000
  goto :OPEN_APP
)

echo Starting server on http://127.0.0.1:3000 ...
if exist "node_modules\.bin\tsx.cmd" (
  start "SAAD NEXUS ULTRA Server" cmd /k "cd /d ""%APP_DIR%"" && ""%APP_DIR%node_modules\.bin\tsx.cmd"" server.ts"
) else (
  start "SAAD NEXUS ULTRA Server" cmd /k "cd /d ""%APP_DIR%"" && npm run dev"
)

echo Waiting for server to become ready (up to 60s)...
set /a TRIES=0
:WAIT_LOOP
set /a TRIES+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://127.0.0.1:3000/api/health'; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if %errorlevel%==0 goto :OPEN_APP
if %TRIES% GEQ 30 (
  echo.
  echo [ERROR] Server did not respond within 60 seconds.
  echo Check the "SAAD NEXUS ULTRA Server" console window for details.
  echo Press any key to exit...
  pause >nul
  exit /b 1
)
timeout /t 2 /nobreak >nul
goto :WAIT_LOOP

:OPEN_APP
echo [OK] Studio is live at http://127.0.0.1:3000
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=http://127.0.0.1:3000
) else (
  start "" "http://127.0.0.1:3000"
)
exit /b 0
