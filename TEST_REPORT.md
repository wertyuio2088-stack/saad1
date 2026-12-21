# TEST_REPORT.md — Honest Live Verification Report

Date: 2026-12-21
Environment: Linux x64, Node v22.24.0, FFmpeg available, Port 3000.

## Passed (Actually Executed & Verified)
- `tsc --noEmit` (`lint_applet`): **0 errors**.
- `vite build` (`compile_applet`): **Build succeeded** with `React.lazy()` code splitting.
- Passwordless Studio & Public Storefront:
  - `GET /` -> HTTP 200 (opens Studio directly, no login gate).
  - `GET /store` -> HTTP 200 (`/admin` link removed).
  - `GET /api/auth/me` -> HTTP 200 (`{"required":false,"authenticated":true}`).
- Core & New Backend APIs:
  - `GET /api/health` -> HTTP 200.
  - `GET /api/state` -> HTTP 200.
  - `GET /api/doctor` -> HTTP 200 (FFmpeg OK, Node OK, internet OK).
  - `GET /api/media/list` -> HTTP 200 (18 real files found initially; 19 after live TTS test).
  - `GET /api/system/metrics` -> HTTP 200 (`ffmpegAvailable: true`, real RAM/heap/CPU reporting).
  - `POST/GET/PUT/DELETE /api/projects` + `snapshot` + `restore`: **Passed** (`initial` -> `modified` -> restored `initial`, then cleaned up).
  - `POST/GET/DELETE /api/workflows`: **Passed** (created and cleaned up).
  - `POST /api/ai/tts` (Google Translate Arabic TTS free): **Passed** (returned real MP3 `/media/tts_google_ar_*.mp3`).
- Windows Script Downloads (all served with HTTP 200):
  - `/api/windows/script/install-bat`
  - `/api/windows/script/start-bat`
  - `/api/windows/script/setup-bat`
  - `/api/windows/script/diagnostics-bat`
  - `/api/windows/script/repair-bat`
  - `/api/windows/script/shortcut-bat`

## Blocked / External Limits (Honestly Reported)
- **LLM7 keyless API**: Updated to live active model IDs (`gpt-oss:20b`, `gpt-oss:120b`, `gemma4:31b`, `mistral-Nemo-Instruct-2407`, `kimi-k2.7-code`). Shared cloud egress IP hit hourly free quota (`HTTP 429`).
- **Pollinations keyless text API**: Fixed baseUrl to `/openai/v1` and removed fake `Bearer unused` header. Upstream Pollinations server currently returns `HTTP 400` (`Invalid model or alias: "openai/gpt-6-luna:classic"`) and `HTTP 402 FREE_LIMIT` (1 reply / 45s per network without a key).
- **Keyed AI Providers** (Gemini, Groq, OpenRouter, OpenAI, SambaNova, Cloudflare, etc.): Ready to configure in server-side UI/env; require user API keys.
- **Social Auto-Publishing** (Facebook Pages, Instagram Professional, TikTok, Telegram notifications): Require official OAuth tokens/bot credentials.

## Not Tested in This Linux Sandbox
- Executing Windows `.bat` scripts on a real Windows desktop (syntax audited, quoted paths & `pause` on error included).
- Physical microphone / `SpeechRecognition` in a real user Chrome/Edge browser window (standard Web Speech API wired with honest unsupported/permission errors).

## Known Limitations
- Persistence currently uses local JSON files (`data/db.json`, `data/projects.json`, `data/workflows.json`) and local `data/media/`. Great for local Windows PC usage; ephemeral cloud hosts should back up or migrate to a persistent DB.
- Optional `.exe` desktop wrapper (Electron/Tauri) is documented rather than bundled to keep startup lightweight and compatible with 8GB RAM laptops.
