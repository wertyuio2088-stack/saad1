@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title SAAD NEXUS ULTRA - Install Dependencies

set "APP_DIR=%~dp0"
cd /d "%APP_DIR%"

echo ========================================================
echo   SAAD NEXUS ULTRA / Janat Al-Hareth Studio - INSTALL
echo ========================================================
echo Folder: "%APP_DIR%"
echo.

where node >nul 2>&1
if errorlevel 1 (
  if exist "C:\Program Files\nodejs\node.exe" set "PATH=%PATH%;C:\Program Files\nodejs"
)
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is NOT installed.
  echo Please install Node.js LTS (20 or 22) from: https://nodejs.org/
  echo After installation, restart Windows and run install.bat again.
  echo.
  echo Press any key to exit...
  pause >nul
  exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set "NODE_VER=%%v"
echo [OK] Node.js detected: %NODE_VER%

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm was not found in PATH. Reinstall Node.js LTS.
  pause
  exit /b 1
)

where ffmpeg >nul 2>&1
if errorlevel 1 (
  echo [INFO] FFmpeg not found in PATH. MP4 export requires FFmpeg.
  echo        You can install it later via: winget install Gyan.FFmpeg
) else (
  echo [OK] FFmpeg detected.
)

echo.
echo [1/2] Installing project dependencies...
call npm install --include=dev
if errorlevel 1 (
  echo [WARN] Standard install failed. Retrying with --legacy-peer-deps...
  call npm install --include=dev --legacy-peer-deps
  if errorlevel 1 (
    echo.
    echo [ERROR] npm install failed. Check your internet connection or antivirus.
    echo Press any key to exit...
    pause >nul
    exit /b 1
  )
)

echo.
echo [2/2] Checking .env file...
if not exist ".env" (
  if exist ".env.example" (
    copy ".env.example" ".env" >nul
    echo [OK] Created .env from .env.example (optional API keys can be added later).
  )
)

echo.
echo ========================================================
echo   INSTALL COMPLETE! Now run start.bat to launch Studio.
echo ========================================================
pause
