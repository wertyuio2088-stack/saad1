@echo off
chcp 65001 >nul
title SAAD NEXUS — Safe Update
color 0B

echo ========================================================
echo   SAAD NEXUS — Updating Studio (preserving data/)
echo ========================================================
echo.

where git >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Git is not installed. Please download the latest ZIP from GitHub instead.
    echo.
    pause
    exit /b 1
)

echo [1/3] Pulling latest changes from GitHub...
git pull --ff-only
if %errorlevel% neq 0 (
    echo [ERROR] git pull failed. Check your internet connection or local edits.
    echo.
    pause
    exit /b 1
)

echo.
echo [2/3] Updating dependencies...
call npm install --include=dev --legacy-peer-deps
if %errorlevel% neq 0 (
    echo [ERROR] npm install failed.
    echo.
    pause
    exit /b 1
)

echo.
echo [3/3] Rebuilding web interface...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] npm run build failed.
    echo.
    pause
    exit /b 1
)

echo.
echo [OK] SAAD NEXUS updated safely. Your data/ folder was preserved.
echo.
pause
