# Little Star Play (小星星樂園) ⭐

- **Live App (Production HTTPS):** https://little-star-play.vercel.app
- **GitHub Repository:** https://github.com/raytong82/little-star-play
- **GitHub Actions CI/CD:** https://github.com/raytong82/little-star-play/actions
- **Vercel Dashboard:** https://vercel.com/raytong82-2221/little-star-play

A joyful, bilingual (**Cantonese 廣東話 & English**) educational web app built for 3-year-old twin sisters. Works on mobile, tablet, and desktop with pure-touch turn-taking & sharing games, multi-touch play, custom SVG preview thumbnails, original cartoon mascots, natural spoken audio, local camera & mic games, local selfie camera fun, accidental-exit & parent-gate protection, and browser-cached progress.

---

## Documentation Index

| Document | Purpose |
| :--- | :--- |
| **[README.md](README.md)** | Project overview, tech stack, directory layout, local dev, CI/CD & deployment. |
| **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** | Deep dive into app shell, components, camera/vision pipeline, audio/i18n, persistence, and tests. |
| **[docs/GAMES.md](docs/GAMES.md)** | Complete catalog of all **56 games / 65 components** with bilingual names, unique icons, modes, sensors, and settings. |
| **[AGENTS.md](AGENTS.md)** | GitHub commit/push policy, codebase invariants, and AI-assisted development recipes. |

---

## Highlights & Features

- **Instant Bilingual Switching (`廣東話` / `EN`)**: Switch languages anytime—even mid-game—and the active prompt replays immediately.
- **Always-Visible Fullscreen Toggle**: Accessible in `TopBar` both outside (Home) and inside every game (compact icon in-game). On iPhone Safari where Web Fullscreen API is unavailable, tapping shows a quick **"Add to Home Screen"** fullscreen tip.
- **56 Games Across 5 Overlapping Categories** with **unique emojis**, **custom inline SVG preview thumbnails** (`src/components/GameThumbnail.tsx`), **favorite pinning on `All`**, and **quick `All` sub-filter pills** (`Dress-Up & AR`, `Hunt & Peek`, `Creative & Music`):
  - **Take Turns (`輪流分享`)**: `Queue & Slide`, `Share Picnic`, `Twin Star Quest` (`turns` / `coop`), `Decorate Together` (`xmas_tree` default; `birthday_cake` & `lantern` toggleable), `Twin Pizza Chef`, `Twin Ice Cream Shop`, `Tidy-Up Helper`, `Weather Wardrobe`, plus turn-taking mode on all 5 touch quizzes, `Memory Match`, `Spot the Diff`, `Magic Finger Trace`, `Twin Puzzle` (drag & drop, 3 difficulty levels), and `Sorting Train`.
  - **No Camera (`唔使鏡頭`)**: `Count & Learn`, `Color Match`, `Shape Match`, `Big & Small`, `Animal Sounds`, `Coloring Studio` (10 scenes, `✨` Rainbow swatch, Save to Album), `Rainbow Bubbles`, `Memory Match` (`1p` / `turns`), `Whack-a-Mole` (`1p` / `2p` split meadow), `Swat & Buzz` (multi-touch flying cartoon critters), `Frog Tongue Snap` (1P/2P multi-touch twin frogs with speed/rest difficulties), `Spot the Diff` (`1p` / `turns`), `Magic Finger Trace`, `Twin Puzzle`, `Sorting Train`, `Twin Pizza Chef`, `Twin Ice Cream Shop`, `Animal Rhythm Band` (`1p` / `2p` split stage, Free Jam & Follow Glow), `Tidy-Up Helper` (illustrated living room strict drag-and-drop), `Weather Wardrobe` (HK Hot/Cold/Rainy days with layered virtual girl), plus `Listen & Place` and `Sound Cards`.
  - **Speech & Songs (`言語兒歌`)**: `Listen & Place` (Voice Studio), `Sound Cards` (custom photo/audio cards + **single-file JSON export/import** across devices), `Sing Along` (tempo-synced accompaniment + vocal, shortened `"到你唱喇！"` cue, AEC voice barge-in + 1-tap `"即刻唱！"` skip, Voice Studio), `Silly Voice Echo` (tap-the-buddy recording up to `8s`, 6 pitch-shifted animal buddies, local replay/save/WAV download memories), `Blow & Shout` (1P toddler-tuned wind/roar effects / 2P fast-boost rocket with thruster flames & exhaust sparks).
  - **1P & 2P Camera Games (100% On-Device `@mediapipe/tasks-vision`)**: Direct launch with no extra in-app warning modal (uses whole-site browser permission). Includes `Brush & Shine`, `Finger Count`, `Copy the Pose`, `Wave & Pop`, `Color Hunt`, `Silly Faces` (1P/2P), `Silly AR Masks` (1P/2-4P default, 12 masks, Same/Mix, Endless/Mission, quick `📷` photo button), `Little Career Heroes` (1P/2-4P, 14 AR occupation roles with interactive props & spoken role changes), `Head-Boop Party` (1P/2-4P, 5 balloon themes, Endless/Mission + tap fallback), `Freeze Dance` (1P/2P), `Air Music Band` (1P/2P), `Open Wide Chomp` (1P/2P), `Magic Flashlight Hunt` (1P/2P), `Night Flyer Hunt` (1P/2P, moving flying creatures with rest/speed difficulties), `Magic Peek Lens` (1P/2P, X-ray lens revealing hidden/sneaking friends), `Air Pinch & Sort` (1P/2P, quick toddler grab), `Balloon Rally` (pong / keep-up / pass), `Magic High-Five`, `Bubble Wash` (hidden animal fades `0 → 1` as bubbles wash away), `Twin Peekaboo`, `Row the Boat`, `Silly Head Stack`, `Butterfly Garden` (catch / land), `Reach Fireworks`, `Star Catchers` (hands / tilt), `Twin Rainbow Bridge`, and `Twin Umbrella Rescue` (with `TwinShell` Endless toggle on 6 short-round AR games + longer `PassPresent`/`TwinPeekaboo` rounds).
- **5-Tab Parent Settings (`ParentGateModal` protected)**:
  - **General (`綜合顯示`)**: Seasonal Decorating themes & ornament choices (`2–8`, default `4`), AR Object Visibility / Opacity (`20%–100%`).
  - **Games & Stats (`遊戲統計`)**: Play summary (total time, total plays, games played, enabled count, most recent game), sort by Menu Order / Recent / Most Played / Most Time (with 1-tap Apply Order to Menu), bilingual search, category & hidden filters, Move Top/Up/Down reordering, per-game enable/disable toggles (keeps at least 1 enabled), Enable All, Reset Order, and Clear Stats.
  - **Gameplay (`遊戲難度`)**: Rainbow Bubbles timer, Memory pairs & initial preview time, Whack-a-Mole show duration, Spot the Diff countdown, Twin Puzzle difficulty (`Easy 2×2` / `Med 3×2` / `Hard 3×3`).
  - **Audio & Cards (`聲音卡片`)**: Listen & Place skip-demo toggle + Speech Voice Studio, Sing-Along Voice Studio, Custom Sound Card manager (**with single-file JSON export/import**).
  - **Data & Info (`資料管理`)**: Privacy summary, whole-site camera/mic permission tip (especially for iOS Safari), incremental Offline Pack download/update, build timestamp & commit badge, and Reset All Progress (with confirmation dialog).
- **Local Selfie Booth & Album**: Live front-camera frames (plus exact decorated tree/cake/lantern overlay), **tap-to-remove** emoji stickers, safe retake (video element stays mounted & restarts dead tracks), and 100% local `IndexedDB` storage.
- **Pre-Generated Voice Audio**: **786 bundled MP3 clips** (`310` Cantonese, `310` English, `9` animal MP3s, `92` speech tokens, `65` nursery-rhyme phrases) with Web Audio SFX and Web Speech API fallback.
- **3 Original Cartoon Mascots**: Finny (`小鯊魚芬尼`), Mimi (`米米兔`), and Pip (`星星狐皮皮`).

---

## High-Level Architecture

```text
App.tsx (LanguageProvider -> AppShell)
  ├── MultiTouchLayer + TopBar (Back, Title, Mode Switcher, Lang, Fullscreen, Stars, Parent Gate)
  ├── HomeScreen (Hero, 20-Star Goal, Quick Picks, Tabs, Sub-Filters, GameThumbnail Grid, Selfie Footer)
  ├── GameErrorBoundary -> React.Suspense -> Lazy Game Component (56 GameIds / 65 views)
  │     ├── CameraMatchStage       (1P split prompt + ~10 FPS on-device ML)
  │     ├── FullCameraCanvasStage  (60 FPS AR canvas + ~10 FPS on-device ML + pointer drag)
  │     └── TwinShell (twinKit)    (1P–4P hand, pinch, face & motion games + SeatFitOverlay + Endless toggle)
  └── Shared Systems: i18n/Audio (786 MP3s + Web Audio), Vision (MediaPipe), Local Storage (localStorage + IndexedDB)
```

---

## Tech Stack & Libraries

| Package | Version | Role |
| :--- | :--- | :--- |
| `react` / `react-dom` | `^19.1.0` | UI rendering & lazy code splitting |
| `typescript` | `~5.8.3` | Strict static typing |
| `vite` / `@vitejs/plugin-react` | `^6.3.5` / `^4.5.0` | Dev server, bundling, build-time metadata defines |
| `tailwindcss` | `^3.4.17` | Pure-JS utility styling (WDAC compatible) |
| `@mediapipe/tasks-vision` | `^1.3.0` | On-device hand, pose, and face landmark detection |
| `canvas-confetti` | `^1.9.3` | Celebration particle bursts |
| `lucide-react` | `^0.511.0` | Crisp UI icons |
| `vitest` / `@testing-library/react` / `jsdom` | `^5.1.2` / `^16.3.3` / `^31.3.0` | Unit & integration test suite |
| `node-edge-tts` | `^1.2.10` | Offline script generation of Cantonese & English MP3 clips |

> **Windows Compatibility Note:** `package.json` uses npm `overrides` for `@rollup/wasm-node` and `esbuild-wasm` alongside pure-JS Tailwind CSS v3 so local builds work even on Windows machines with Application Control (WDAC) policies that block native `.node`/`.exe` binaries.

---

## Repository Structure

```text
little-star-play/
├── .github/workflows/deploy-vercel.yml   # Push-to-main CI/CD -> Vercel production
├── docs/
│   ├── ARCHITECTURE.md                   # Detailed architecture & module reference
│   └── GAMES.md                          # Complete catalog of all 56 games
├── public/
│   ├── audio/                            # 786 pre-generated MP3s (yue, en, animals, speech-tokens, songs)
│   ├── favicon.svg
│   └── manifest.json
├── scripts/
│   ├── generate-audio.mjs                # Generates public/audio/{yue,en}/*.mp3
│   ├── generate-song-audio.mjs           # Generates public/audio/songs/*.mp3
│   └── generate-speech-tokens.mjs        # Generates public/audio/speech-tokens/*.mp3
├── src/
│   ├── audio/                            # audioManager, sfx, melodyPlayer, singingVerifier, speechTokenPlayer
│   ├── components/                       # Shared UI, modals, GameThumbnail, CameraMatchStage, FullCameraCanvasStage
│   ├── data/                             # gameCatalog, decorateThemes, songs, speechGameData
│   ├── games/                            # Core & 1P/2P games (+ games/twin/ suite)
│   ├── hooks/                            # useFullscreen, useWakeLock
│   ├── i18n/                             # LanguageContext, translations (UI_TEXT & VOICE_CLIPS)
│   ├── pages/                            # HomeScreen, PhotoAlbumModal
│   ├── storage/                          # localStorage & IndexedDB stores
│   ├── vision/                           # MediaPipe loader & hand/pose/face/color matchers
│   ├── __tests__/                        # Vitest test suites & jsdom setup
│   ├── App.tsx                           # Application shell & lazy game switcher
│   └── main.tsx                          # Entry point
├── AGENTS.md                             # Repo rules & AI-assisted dev guide
├── README.md
├── package.json
├── vite.config.ts
└── vitest.config.ts
```

---

## Local Development

```bash
npm install
npm run dev            # Local Vite dev server
npm test               # Run Vitest suite
npm run sync-mediapipe # Copy MediaPipe WASM + download Hand/Pose/Face .task models to public/mediapipe/
npm run build          # Sync MediaPipe + tsc -b + Vite build + offline-manifest.json
npm run preview        # Preview production dist/ bundle locally
```

To regenerate Cantonese & English MP3 audio clips after editing `src/i18n/translations.ts`, `src/data/speechGameData.ts`, or `src/data/songs.ts`:

```bash
npm run generate-audio
npm run generate-speech-tokens
npm run generate-song-audio
```

---

## Offline Mode (PWA) & Mainland China Compatibility

- **100% Offline PWA with Incremental Updates (`public/sw.js` + `offline-manifest.json`)**: Every file in `offline-manifest.json` carries a SHA-256 content hash, so adding new games or updating clips **only downloads new or changed files** (skipping all unchanged JS/audio/AI files and pruning obsolete ones). Includes iOS Safari HTTP `Range` (`206`) support and a 1-tap **"下載離線包 / 只下載更新部份"** button in **Parent Settings → Data & Info (`資料管理`)**.
- **Self-Hosted MediaPipe AI (`public/mediapipe/`)**: Camera AI games load WASM and Hand/Pose/Face `.task` models from the app's own origin (synced automatically at build time via `scripts/sync-mediapipe-assets.mjs`), removing dependencies on `storage.googleapis.com` and `cdn.jsdelivr.net` so camera games work both offline and in Mainland China.
- **iPhone / iPad Tip**: After downloading the Offline Pack, use Safari **Share → Add to Home Screen** for persistent offline storage.

---

## CI / CD & Auto-Deployment (Vercel + GitHub Pages Mirror)

Every push to `main` triggers two workflows:
1. **[`.github/workflows/deploy-vercel.yml`](.github/workflows/deploy-vercel.yml)** — Runs `npm test`, `npm run build`, and deploys to **https://little-star-play.vercel.app**.
2. **[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)** — Builds with `VITE_BASE_PATH=/little-star-play/` and deploys a secondary mirror to **https://raytong82.github.io/little-star-play/** (useful when `*.vercel.app` is unreachable, e.g. in Mainland China; ensure **Settings → Pages → Source: GitHub Actions** is enabled once on GitHub).

Manual redeploys can also be triggered from **GitHub Actions → Run workflow**.

---

## Secrets, Tokens & Deployment Reference

> **Security Note:** Never commit raw tokens or `.vercel/` to Git. All secrets are stored encrypted in GitHub Actions Secrets:  
> https://github.com/raytong82/little-star-play/settings/secrets/actions

| Secret Name | Purpose | Where to Find / Rotate |
| :--- | :--- | :--- |
| `VERCEL_TOKEN` | Authenticates GitHub Actions with Vercel CLI | Create or rotate at https://vercel.com/account/tokens |
| `VERCEL_ORG_ID` | Vercel Team / Account ID (`team_hKPV9aEpAmj6TKXDz9sng5ji`) | Found in local `.vercel/project.json` (`orgId`) or Vercel Team Settings |
| `VERCEL_PROJECT_ID` | Vercel Project ID (`prj_0SzrK9Zd1IvthGRBSMdgPeEfszuO`) | Found in local `.vercel/project.json` (`projectId`) or Vercel Project Settings |

### Updating / Rotating Secrets via GitHub CLI (`gh`)

```bash
gh secret set VERCEL_TOKEN --repo raytong82/little-star-play
gh secret list --repo raytong82/little-star-play
```

### Manual Vercel Deployment (Fallback)

```bash
npx vercel login
npx vercel --prod
```

### Public Access / Deployment Protection
- HTTPS is automatically provided by Vercel (required by mobile/tablet browsers for front-camera selfie access).
- If opening https://little-star-play.vercel.app on a phone or iPad prompts for a Vercel login, disable **Deployment Protection** in Vercel:  
  https://vercel.com/raytong82-2221/little-star-play/settings/deployment-protection

---

## Add to Home Screen (iPad / iPhone / Android)
1. Open **https://little-star-play.vercel.app** in **Safari** (iOS/iPadOS) or **Chrome** (Android).
2. Tap **Share → Add to Home Screen** (iOS) or **Menu → Add to Home screen / Install app** (Android).
3. Launch from the home screen for a full-screen, distraction-free toddler experience!
