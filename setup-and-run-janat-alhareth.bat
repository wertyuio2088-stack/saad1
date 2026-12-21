@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
if not exist "package.json" (
  if exist "JanatAlHareth-App\package.json" cd /d "%~dp0JanatAlHareth-App"
)
title الاعداد والتشغيل الشامل — شركة جنة الحارث
echo ====================================================================
echo   الإعداد التلقائي الكامل لمنظومة شركة جنة الحارث على ويندوز 10/11
echo   بغداد - شارع سيد سلطان علي | هاتف: 07713213240
echo ====================================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
  if exist "%LocalAppData%\Programs\nodejs\node.exe" set "PATH=%LocalAppData%\Programs\nodejs;%PATH%"
)

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [خطوة مطلوبة] برنامج Node.js غير مثبت على جهازك.
  echo جاري فتح موقع التحميل الرسمي... ثبت الاصدار LTS ثم اعد فتح هذا الملف.
  start "" "https://nodejs.org/"
  pause
  exit /b 1
)
echo [1/4] تم العثور على Node.js بنجاح!
node -v

if not exist "package.json" (
  echo [تنبيه] لم يتم العثور على ملف package.json في هذا المجلد!
  echo يرجى فك ضغط ملف JanatAlHareth-Complete-App.zip اولا بالزر الايمن ثم اختيار Extract All
  echo وبعدها تشغيل setup-and-run-janat-alhareth.bat من داخل المجلد المستخرج.
  pause
  exit /b 1
)

if exist "dist\index.html" (
  set "NODE_ENV=production"
) else (
  set "NODE_ENV=development"
)
echo [2/4] تثبيت الحزم والمكتبات (قد يستغرق دقيقة لاول مرة)...
call npm install --include=dev --no-audit --no-fund
if %errorlevel% neq 0 (
  echo [تنبيه] اعادة المحاولة بخيار --legacy-peer-deps ...
  call npm install --include=dev --legacy-peer-deps --no-audit --no-fund
  if %errorlevel% neq 0 (
    echo [خطا] فشل تثبيت المكتبات! تاكد من توفر الانترنت ثم اعد المحاولة.
    pause
    exit /b 1
  )
)

where ollama >nul 2>nul
if %errorlevel% equ 0 (
  echo [3/4] تشغيل Ollama المحلي في الخلفية...
  start "" /min ollama serve 2>nul
  timeout /t 2 >nul
) else (
  echo [3/4] برنامج Ollama غير مثبت اختياريا - سيعمل النظام بالذكاء السحابي المجاني.
)

echo [4/4] تشغيل السيرفر المحلي والانتظار حتى يجهز...
start "JanatAlHareth Server" cmd /k "npx tsx server.ts"

node -e "const start=Date.now();const wait=()=>fetch('http://127.0.0.1:3000/api/state').then(r=>{if(r.ok)process.exit(0);retry()}).catch(()=>retry());const retry=()=>{if(Date.now()-start>45000)process.exit(1);setTimeout(wait,800)};wait();"
if %errorlevel% neq 0 (
  echo [تنبيه] السيرفر استغرق وقتا اطول او يوجد خطا - تفقد نافذة JanatAlHareth Server المفتوحة.
  pause
  exit /b 1
)

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=http://127.0.0.1:3000
) else (
  start "" "http://127.0.0.1:3000"
)
echo تم التشغيل بنجاح على http://127.0.0.1:3000 !
pause
