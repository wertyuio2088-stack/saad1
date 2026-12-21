@echo off
chcp 65001 >nul
title SAAD NEXUS — Stop Server
color 0E

echo ========================================================
echo   SAAD NEXUS — Stopping local server on port 3000
echo ========================================================
echo.

set FOUND=0
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000" ^| findstr "LISTENING"') do (
    set FOUND=1
    echo Stopping process PID %%a ...
    taskkill /PID %%a /T /F >nul 2>&1
)

if "%FOUND%"=="0" (
    echo No server is currently listening on port 3000.
) else (
    echo.
    echo [OK] Server stopped safely.
)

echo.
pause
