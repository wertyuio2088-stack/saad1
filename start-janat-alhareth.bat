@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
cd /d "%~dp0"
if not exist "package.json" (
  if exist "JanatAlHareth-App\package.json" cd /d "%~dp0JanatAlHareth-App"
)
title شركة جنة الحارث — استوديو التصميم والنشر التلقائي
echo ======================================================
echo   تشغيل منظومة شركة جنة الحارث المحلية على ويندوز
echo   بغداد - شارع سيد سلطان علي | 07713213240
echo ======================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
  if exist "%LocalAppData%\Programs\nodejs\node.exe" set "PATH=%LocalAppData%\Programs\nodejs;%PATH%"
)

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [تنبيه] برنامج Node.js غير مثبت على جهازك او لم يتم اعادة تشغيل الويندوز بعد تثبيته.
  echo يرجى تثبيت Node.js الاصدار 20 او احدث من https://nodejs.org
  pause
  exit /b 1
)

if not exist "package.json" (
  echo [خطا] ملف package.json غير موجود في هذا المجلد!
  echo تاكد من فك ضغط ملف JanatAlHareth-Complete-App.zip كاملا ثم تشغيل الملف من داخل المجلد.
  pause
  exit /b 1
)

if exist "dist\index.html" (
  set "NODE_ENV=production"
) else (
  set "NODE_ENV=development"
)

if not exist "node_modules\tsx" (
  echo [1/3] جاري تثبيت المكتبات والحزم لاول مرة...
  call npm install --include=dev --no-audit --no-fund
  if %errorlevel% neq 0 (
    echo [تنبيه] اعادة محاولة التثبيت بتوافق الحزم...
    call npm install --include=dev --legacy-peer-deps --no-audit --no-fund
  )
)

where ollama >nul 2>nul
if %errorlevel% equ 0 (
  echo [2/3] تشغيل خادم Ollama المحلي في الخلفية...
  start "" /min ollama serve 2>nul
)

echo [3/3] تشغيل السيرفر المحلي على المنفذ 3000...
start "JanatAlHareth Server" cmd /k "npx tsx server.ts"

echo بانتظار جاهزية السيرفر المحلي على http://127.0.0.1:3000 ...
node -e "const start=Date.now();const wait=()=>fetch('http://127.0.0.1:3000/api/state').then(r=>{if(r.ok)process.exit(0);retry()}).catch(()=>retry());const retry=()=>{if(Date.now()-start>45000)process.exit(1);setTimeout(wait,800)};wait();"
if %errorlevel% neq 0 (
  echo [تنبيه] تاخر السيرفر في الاستجابة - راجع نافذة JanatAlHareth Server لمعرفة التفاصيل.
  pause
  exit /b 1
)

echo فتح البرنامج في المتصفح...
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=http://127.0.0.1:3000
) else (
  start "" "http://127.0.0.1:3000"
)
echo تم التشغيل بنجاح! لا تغلق نافذة JanatAlHareth Server اثناء العمل.
pause
