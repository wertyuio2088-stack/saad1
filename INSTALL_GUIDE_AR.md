# دليل التثبيت (Windows)

1. استخرج ملف المشروع بالكامل إلى مجلد عادي (مثال: `C:\Apps\JanatAlHareth`). لا تشغّله من داخل ملف ZIP.
2. ثبّت **Node.js LTS (20 أو 22)** من الموقع الرسمي: https://nodejs.org/ ثم أعد تشغيل Windows مرة واحدة.
3. (اختياري ومهم لتصدير MP4) ثبّت **FFmpeg** بالأمر التالي في PowerShell:
   ```powershell
   winget install Gyan.FFmpeg
   ```
4. اضغط مرتين على `install.bat` وانتظر حتى تظهر رسالة `INSTALL COMPLETE`.
5. (اختياري) أنشئ أيقونة سطح مكتب بالضغط على `create-desktop-shortcut.bat`.

## التحويل الاختياري إلى ملف `.exe`
المشروع مصمم كـ Web + Node.js خفيف ومستقر حتى يعمل بسرعة على أجهزة 8GB RAM. إذا أردت تغليفه كملف `.exe` على جهاز Windows، يمكنك استخدام Electron أو Tauri وتوجيه النافذة إلى `http://127.0.0.1:3000`.
