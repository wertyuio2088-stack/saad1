@echo off
chcp 65001 >nul
setlocal
set "APP_DIR=%~dp0"
cd /d "%APP_DIR%"
title SAAD NEXUS ULTRA - System Diagnostics

echo ========================================================
echo   SAAD NEXUS ULTRA - SYSTEM DIAGNOSTICS
echo ========================================================
echo Directory: "%APP_DIR%"
echo.

echo [1] Node.js:
where node >nul 2>&1 && node -v || echo MISSING - install from https://nodejs.org

echo [2] npm:
where npm >nul 2>&1 && npm -v || echo MISSING

echo [3] FFmpeg (for MP4 conversion):
where ffmpeg >nul 2>&1 && ffmpeg -version | findstr /i "ffmpeg version" || echo NOT FOUND (optional: winget install Gyan.FFmpeg)

echo [4] Python (optional):
where python >nul 2>&1 && python --version || echo NOT FOUND (optional)

echo [5] node_modules folder:
if exist "node_modules" (echo OK - installed) else (echo MISSING - run install.bat)

echo [6] Ollama local AI (:11434):
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://127.0.0.1:11434/api/tags'; Write-Host 'RUNNING (HTTP' $r.StatusCode ')' } catch { Write-Host 'NOT RUNNING (optional)' }"

echo [7] Studio Backend (:3000):
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://127.0.0.1:3000/api/health'; Write-Host 'ONLINE:' $r.Content } catch { Write-Host 'OFFLINE - run start.bat' }"

echo [8] Data files:
if exist "data\db.json" (echo OK - data\db.json present) else (echo INFO - data\db.json will be created on first launch)
if exist "data\media" (echo OK - data\media folder present) else (echo INFO - data\media will be created on first launch)

echo.
echo Diagnostics complete. Press any key to exit...
pause >nul
