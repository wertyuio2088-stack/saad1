@echo off
chcp 65001 >nul
setlocal
set "APP_DIR=%~dp0"
cd /d "%APP_DIR%"

call "%APP_DIR%install.bat"
if errorlevel 1 (
  echo [ERROR] Setup stopped because installation failed.
  pause
  exit /b 1
)

call "%APP_DIR%start.bat"
if errorlevel 1 (
  echo [ERROR] Failed to start the studio server.
  pause
  exit /b 1
)
