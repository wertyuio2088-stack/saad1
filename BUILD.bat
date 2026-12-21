@echo off
chcp 65001 >nul
title SAAD NEXUS — Build Windows EXE Installer
color 0A

echo ========================================================
echo   SAAD NEXUS Desktop Edition v7.0 — EXE Builder
echo   Jannah Al-Harith Creative Intelligence Studio
echo ========================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed!
    echo Please install Node.js LTS (v20 or v22) from https://nodejs.org
    echo.
    pause
    exit /b 1
)

echo [1/4] Installing project dependencies...
call npm install --include=dev --legacy-peer-deps
if %errorlevel% neq 0 (
    echo [ERROR] Root npm install failed.
    echo.
    pause
    exit /b 1
)

echo.
echo [2/4] Building web interface (dist/)...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Web build failed.
    echo.
    pause
    exit /b 1
)

echo.
echo [3/4] Bundling standalone backend server (electron/server-bundle.cjs)...
call npx esbuild server.ts --bundle --platform=node --format=cjs --target=node20 --external:vite --external:lightningcss --external:fsevents --banner:js="var __nexus_meta_url=require('url').pathToFileURL(__filename).href;" --define:import.meta.url=__nexus_meta_url --outfile=electron/server-bundle.cjs
if %errorlevel% neq 0 (
    echo [ERROR] Server bundling failed.
    echo.
    pause
    exit /b 1
)

echo.
echo [4/4] Installing Electron Builder and compiling Windows EXE...
pushd electron
call npm install --legacy-peer-deps
if %errorlevel% neq 0 (
    popd
    echo [ERROR] Electron npm install failed.
    echo.
    pause
    exit /b 1
)

call npm run dist:win
if %errorlevel% neq 0 (
    popd
    echo [ERROR] EXE build failed! See error output above.
    echo.
    pause
    exit /b 1
)
popd

echo.
echo ========================================================
echo   [SUCCESS] Windows Desktop Installers Ready!
echo   - release\SAAD_NEXUS_SETUP.exe
echo   - release\SAAD_NEXUS_PORTABLE.exe
echo ========================================================
echo.
if exist release explorer release
pause
