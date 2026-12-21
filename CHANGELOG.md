# CHANGELOG

## 2026-12-21 — SAAD NEXUS OMEGA TITAN v30.0 (Global Professional Edition)
- **Omega Backend (`serverOmega.ts`)**: Added real endpoints for Mobile/Desktop LAN Bridge (`/api/omega/bridge/*`), Multi-Source Live Research (`/api/omega/research` via Wikipedia, DuckDuckGo, ArXiv), Local AI Discovery (`/api/omega/local-ai/status`), FFmpeg Capabilities & Safe Transcoder (`/api/omega/ffmpeg/capabilities`, `/api/omega/export/convert`), Custom Templates persistence (`/api/omega/templates`), and Honest Audit snapshot (`/api/omega/audit`).
- **5 New Lazy-Loaded Studios**:
  - `AgentsCenterStudio.tsx`: 9 specialized creative/technical AI agents with persistent histories and Markdown export.
  - `ResearchCenterStudio.tsx`: Verified multi-source live search with real URLs, timestamps, and AI synthesis into report/script/ad.
  - `TemplateMarketplaceStudio.tsx`: 8 built-in Janat Al-Harith templates + server-saved custom templates.
  - `UniversalApiCenterStudio.tsx`: Real LAN URLs, CSPRNG pairing PIN/token rotation, paired devices, and Mobile Drop Inbox.
  - `LocalAiCenterStudio.tsx`: Honest localhost probing for Ollama, LM Studio, and ComfyUI with 8GB RAM recommendations.
- **FFmpeg Transcoder in `ExportStudio.tsx`**: Added live encoder detection and real conversion to `mp4/webm/mov/mkv/gif/mp3/wav` with resolution and FPS controls.
- **Windows & Audit Docs**: Added `RESTART.bat`, `PROJECT_AUDIT_AR.md`, and `IMPLEMENTATION_STATUS.md`.

## 2026-12-21 — SAAD NEXUS ULTRA / Janat Al-Hareth Creative Studio Upgrade
- **No Password / No Admin Gate**: Root `/` opens the studio directly; `/api/auth/me` returns `{ required: false, authenticated: true }`; removed leftover `/admin` link from `/store`.
- **NEXUS AI Core Voice & Tool Calling**: Added `src/components/NexusVoiceCore.tsx` integrated into `AIAssistantTab.tsx` with Web Speech API recognition (`ar-IQ`, `ar-SA`, `en-US`), hands-free toggle, TTS voice/speed/volume controls, waveform status, and deterministic real tool calling navigating and opening real studio sections.
- **NEXUS Flow Builder (Real Visual Automation)**: Added `src/components/FlowBuilderTab.tsx` backed by `/api/workflows` (`data/workflows.json`) executing real `/api/ai/chat`, `/api/ai/image`, `/api/ai/tts`, and `/api/posts` calls with abort support and live logs.
- **NEXUS Project Manager (Persistent + Snapshots)**: Added `src/components/ProjectManagerTab.tsx` backed by `/api/projects` (`data/projects.json`) with templates, favorites, tags, archive, snapshots, and restore.
- **Creative Asset Library**: Added `src/components/AssetLibraryTab.tsx` backed by `GET /api/media/list` and safe `DELETE /api/media/:filename` showing real files in `data/media/` and catalog media.
- **Customer Quotes Upgraded**: Added one-click templates (farm/well, fire system, wholesale), status tracking (`draft`/`sent`/`accepted`), search/filter, duplicate quote, and live USD↔IQD conversion preview.
- **AI Providers Super Center Upgraded**: Updated LLM7 model IDs to active live models, fixed Pollinations OpenAI baseUrl (`/v1`), removed fake `Bearer unused` header, and added a real batch keyless speed tester in `ProviderKeysPanel.tsx`.
- **Performance (8GB RAM Friendly)**: Added `React.lazy()` + `<Suspense>` code splitting for 12 heavy tabs in `src/App.tsx` and added `GET /api/system/metrics`.
- **Windows Suite & Arabic Docs**: Added `install.bat`, `start.bat`, `setup-and-run.bat`, `diagnostics.bat`, `repair.bat`, `create-desktop-shortcut.bat`, and 10 Arabic/engineering markdown docs.
