@echo off
chcp 65001 >nul
cd /d "%~dp0"
title تحميل موديلات Ollama لشركة جنة الحارث
echo ======================================================
echo   تثبيت افضل موديلات الذكاء الاصطناعي المحلية على ويندوز
echo ======================================================
where ollama >nul 2>nul
if %errorlevel% neq 0 (
  echo يرجى تحميل Ollama للويندوز اولا من: https://ollama.com/download/windows
  pause
  exit /b
)
echo [1/4] تحميل موديل العربية والاعلانات (Aya Expanse 8B)...
ollama pull aya-expanse:8b
echo [2/4] تحميل موديل قراءة صور المضخات والليبل (Qwen 2.5 VL 7B)...
ollama pull qwen2.5-vl:7b
echo [3/4] تحميل موديل التحليل السريع (Gemma 3 4B)...
ollama pull gemma3:4b
echo [4/4] تحميل موديل التخطيط الهندسي (DeepSeek R1 8B)...
ollama pull deepseek-r1:8b
echo.
echo تم تحميل الموديلات الأساسية بنجاح!
pause
