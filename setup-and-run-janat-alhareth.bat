@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title الإعداد والتشغيل الشامل — استوديو جنة الحارث

cd /d "%~dp0"
if not exist "package.json" (
  if exist "JanatAlHareth-App\package.json" cd /d "%~dp0JanatAlHareth-App"
)

echo ====================================================================
echo   الإعداد والتشغيل الشامل لاستوديو جنة الحارث على ويندوز 10 / 11
echo   بغداد - شارع سيد سلطان علي ^| هاتف: 07713213240
echo ====================================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
  if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "PATH=%ProgramFiles(x86)%\nodejs;%PATH%"
  if exist "%LocalAppData%\Programs\nodejs\node.exe" set "PATH=%LocalAppData%\Programs\nodejs;%PATH%"
)

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [خطوة 1 مطلوبة] برنامج Node.js غير مثبت على جهازك.
  echo جاري فتح موقع Node.js الرسمي. ثبّت نسخة LTS ثم أعد تشغيل ويندوز وشغّل هذا الملف.
  start "" "https://nodejs.org/"
  pause
  exit /b 1
)

echo [1/4] تم العثور على Node.js:
node -v

if not exist "package.json" (
  echo [تنبيه] لم يتم العثور على ملف package.json!
  echo تأكد أنك فككت ضغط ملف المشروع كاملاً بالزر الأيمن ثم Extract All.
  pause
  exit /b 1
)

echo [2/4] تثبيت الحزم والمكتبات (مع إعادة محاولة تلقائية)...
call npm install --include=dev --no-audit --no-fund
if %errorlevel% neq 0 (
  echo [تنبيه] إعادة المحاولة باستخدام --legacy-peer-deps ...
  call npm install --include=dev --legacy-peer-deps --no-audit --no-fund
  if %errorlevel% neq 0 (
    echo [خطأ] فشل تثبيت المكتبات! تأكد من الإنترنت أو جرّب تشغيل نافذة أوامر كمسؤول.
    pause
    exit /b 1
  )
)

echo [3/4] التحقق من Ollama المحلي (اختياري)...
where ollama >nul 2>nul
if %errorlevel% equ 0 (
  start "" /min ollama serve >nul 2>nul
  timeout /t 2 >nul
  echo [OK] تم تشغيل Ollama في الخلفية.
) else (
  echo [OK] سيعمل الاستوديو بالذكاء السحابي المجاني بدون مفتاح (LLM7 وPollinations).
)

REM إذا كان الخادم يعمل بالفعل افتح المتصفح مباشرة
node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >nul 2>nul
if %errorlevel% equ 0 (
  echo [4/4] السيرفر يعمل بالفعل على http://127.0.0.1:3000
  goto :LAUNCH
)

set "APP_DIR=%CD%"
set "TSX_BIN=%APP_DIR%\node_modules\.bin\tsx.cmd"
set "NODE_ENV=development"

echo [4/4] تشغيل السيرفر المحلي...
if exist "%TSX_BIN%" (
  start "JanatAlHareth Server" cmd /k "cd /d ""%APP_DIR%"" && ""%TSX_BIN%"" server.ts"
) else (
  start "JanatAlHareth Server" cmd /k "cd /d ""%APP_DIR%"" && npx tsx server.ts"
)

node -e "const start=Date.now();const wait=()=>fetch('http://127.0.0.1:3000/api/health').then(r=>{if(r.ok)process.exit(0);retry()}).catch(()=>retry());const retry=()=>{if(Date.now()-start>60000)process.exit(1);setTimeout(wait,800)};wait();"
if %errorlevel% neq 0 (
  echo [خطأ] لم يستجب السيرفر خلال دقيقة. افحص نافذة "JanatAlHareth Server" لمعرفة الخطأ.
  pause
  exit /b 1
)

:LAUNCH
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=http://127.0.0.1:3000
) else (
  start "" "http://127.0.0.1:3000"
)
echo.
echo تم الإعداد والتشغيل بنجاح!
echo   الاستوديو:    http://127.0.0.1:3000
echo   معرض الزبائن: http://127.0.0.1:3000/store
echo.
pause
