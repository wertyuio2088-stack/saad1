@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title شركة جنة الحارث — استوديو الفيديو والإعلانات وعروض الأسعار

cd /d "%~dp0"
if not exist "package.json" (
  if exist "JanatAlHareth-App\package.json" cd /d "%~dp0JanatAlHareth-App"
)

echo ====================================================================
echo   استوديو شركة جنة الحارث — إنتاج الفيديو والإعلانات وعروض الأسعار
echo   بغداد - شارع سيد سلطان علي ^| 07713213240
echo ====================================================================
echo.

REM البحث عن Node.js حتى لو لم يُضاف بعد إلى PATH
where node >nul 2>nul
if %errorlevel% neq 0 (
  if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
  if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "PATH=%ProgramFiles(x86)%\nodejs;%PATH%"
  if exist "%LocalAppData%\Programs\nodejs\node.exe" set "PATH=%LocalAppData%\Programs\nodejs;%PATH%"
)

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [خطأ] برنامج Node.js غير مثبت على جهازك.
  echo ثبّت نسخة LTS من الموقع الرسمي ثم أعد تشغيل هذا الملف:
  echo   https://nodejs.org/
  echo.
  start "" "https://nodejs.org/"
  pause
  exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set "NODE_VER=%%v"
echo [OK] تم العثور على Node.js: !NODE_VER!

if not exist "package.json" (
  echo [خطأ] ملف package.json غير موجود داخل هذا المجلد!
  echo فك ضغط المشروع كاملاً بالزر الأيمن ثم Extract All ولا تشغّله من داخل ملف ZIP.
  pause
  exit /b 1
)

REM إذا كان الخادم يعمل بالفعل على المنفذ 3000 افتح المتصفح مباشرة
node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >nul 2>nul
if %errorlevel% equ 0 (
  echo [OK] الاستوديو يعمل بالفعل! جاري فتح الواجهة...
  goto :OPEN_BROWSER
)

REM تثبيت الحزم فقط إذا لم تكن مثبتة أو إذا كانت tsx مفقودة
if not exist "node_modules\.bin\tsx.cmd" (
  echo [1/3] جاري تثبيت المكتبات المطلوبة لأول مرة (قد يستغرق دقيقة - دقيقتين)...
  call npm install --include=dev --no-audit --no-fund
  if %errorlevel% neq 0 (
    echo [تنبيه] إعادة المحاولة باستخدام --legacy-peer-deps ...
    call npm install --include=dev --legacy-peer-deps --no-audit --no-fund
    if %errorlevel% neq 0 (
      echo [خطأ] فشل تثبيت المكتبات. تأكد من اتصال الإنترنت وحاول مرة أخرى.
      pause
      exit /b 1
    )
  )
)

REM تشغيل Ollama اختيارياً إذا كان مثبتاً
where ollama >nul 2>nul
if %errorlevel% equ 0 (
  echo [2/3] تشغيل Ollama المحلي في الخلفية...
  start "" /min ollama serve >nul 2>nul
) else (
  echo [2/3] Ollama غير مثبت (اختياري) — سيعمل الاستوديو بالذكاء السحابي المجاني بدون مفتاح.
)

set "APP_DIR=%CD%"
set "TSX_BIN=%APP_DIR%\node_modules\.bin\tsx.cmd"
set "NODE_ENV=development"

echo [3/3] تشغيل السيرفر المحلي على http://127.0.0.1:3000 ...
if exist "%TSX_BIN%" (
  start "JanatAlHareth Server" cmd /k "cd /d ""%APP_DIR%"" && ""%TSX_BIN%"" server.ts"
) else (
  start "JanatAlHareth Server" cmd /k "cd /d ""%APP_DIR%"" && npx tsx server.ts"
)

echo بانتظار جاهزية الاستوديو...
node -e "const start=Date.now();const wait=()=>fetch('http://127.0.0.1:3000/api/health').then(r=>{if(r.ok)process.exit(0);retry()}).catch(()=>retry());const retry=()=>{if(Date.now()-start>60000)process.exit(1);setTimeout(wait,800)};wait();"
if %errorlevel% neq 0 (
  echo [تنبيه] تأخر السيرفر في التشغيل أو المنفذ 3000 مشغول.
  echo افحص نافذة "JanatAlHareth Server" لقراءة سبب المشكلة.
  pause
  exit /b 1
)

:OPEN_BROWSER
echo.
echo [نجاح] الاستوديو جاهز على: http://127.0.0.1:3000
echo         معرض الزبائن على: http://127.0.0.1:3000/store
echo.
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=http://127.0.0.1:3000
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=http://127.0.0.1:3000
) else (
  start "" "http://127.0.0.1:3000"
)
echo لا تغلق نافذة "JanatAlHareth Server" أثناء العمل.
pause
