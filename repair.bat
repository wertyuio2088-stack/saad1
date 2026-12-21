@echo off
chcp 65001 >nul
setlocal
set "APP_DIR=%~dp0"
cd /d "%APP_DIR%"
title SAAD NEXUS ULTRA - Repair Tool

echo ========================================================
echo   SAAD NEXUS ULTRA - REPAIR TOOL
echo ========================================================
echo This script safely checks and repairs dependencies without deleting data\db.json or data\media\.
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is missing. Install Node.js LTS from https://nodejs.org/
  pause
  exit /b 1
)

echo [1/3] Cleaning npm cache...
call npm cache verify

echo [2/3] Reinstalling dependencies (with --legacy-peer-deps)...
call npm install --include=dev --legacy-peer-deps
if errorlevel 1 (
  echo [ERROR] Dependency repair failed.
  echo Check internet connectivity and press any key to exit...
  pause >nul
  exit /b 1
)

echo [3/3] Ensuring data directories exist...
if not exist "data" mkdir "data"
if not exist "data\media" mkdir "data\media"

echo.
echo [OK] Repair completed successfully! Run start.bat now.
pause
