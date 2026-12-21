@echo off
chcp 65001 >nul
title SAAD NEXUS OMEGA TITAN — Restart Server
echo ==================================================
echo   SAAD NEXUS OMEGA TITAN — RESTARTING PORT 3000
echo ==================================================

echo [1/3] Stopping any existing process on port 3000...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000" ^| findstr "LISTENING"') do (
    echo   Terminating PID %%a
    taskkill /F /PID %%a >nul 2>&1
)

timeout /t 2 /nobreak >nul

echo [2/3] Launching start.bat...
if exist "%~dp0start.bat" (
    call "%~dp0start.bat"
) else (
    echo [ERROR] start.bat not found in %~dp0
    pause
    exit /b 1
)

echo [3/3] Done.
