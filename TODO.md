# Little Star Play (小星星樂園) — Project TODO & Progress Tracker

**Project Path:** `C:\dev\workspace\little-star-play`  
**Live URL:** https://little-star-play.vercel.app  
**GitHub Repo:** https://github.com/raytong82/little-star-play  
**CI/CD Workflow:** `.github/workflows/deploy-vercel.yml` (auto-deploys on push to `main`)  
**Target Audience:** 3-year-olds (Mobile / Tablet / Desktop)  
**Languages:** Cantonese (廣東話) & English (instant toggle anytime)

---

## Phase 1: Project Setup & Infrastructure
- [x] Create project directory and `TODO.md` progress tracker
- [x] Ensure Node.js LTS is available in environment (installed v26.14.0)
- [x] Scaffold Vite + React + TypeScript + Tailwind CSS project
- [x] Configure `vercel.json` (SPA routing + audio caching) and `public/manifest.json` (PWA home-screen support)

## Phase 2: Bilingual Audio Pipeline & Original Mascots
- [x] Create bilingual translation & audio key map (`src/i18n/translations.ts`, `src/i18n/LanguageContext.tsx`)
- [x] Create Node script (`scripts/generate-audio.mjs`) and generate 144 Cantonese (`zh-HK`) & English (`en-US`) MP3 clips into `public/audio/yue/` and `public/audio/en/`
- [x] Build `src/audio/audioManager.ts` (MP3 playback, mobile audio unlock, Web Speech API fallback) and `src/audio/sfx.ts` (Web Audio chimes/pops/fanfare)
- [x] Create 3 animated SVG cartoon mascots in `src/components/Mascots.tsx` (Finny baby shark, Mimi pastel bunny, Pip star fox)

## Phase 3: App Shell, Persistence, Multi-Touch & Exit Protection
- [x] Build `src/storage/progressStore.ts` (`localStorage` progress/stars/settings) and `src/storage/photoDb.ts` (`IndexedDB` local photo album)
- [x] Build `src/components/TopBar.tsx` (always-visible `廣東話`/`EN` toggle, voice replay button, star count, guarded Home/Back button)
- [x] Build `src/components/ExitConfirmModal.tsx` + `popstate` / `beforeunload` accidental-exit protection
- [x] Build `src/components/MultiTouchLayer.tsx` (multi-finger sparkle overlay using Pointer Events)
- [x] Build `src/pages/HomeScreen.tsx` (mascot picker, kid avatar badge, big game cards, Photo Album, Parent Settings gate)

## Phase 4: 6 Toddler-Friendly Educational Games
- [x] **Numbers & Counting (1–8)** (`src/games/NumbersGame.tsx`)
- [x] **Colors** (`src/games/ColorsGame.tsx`)
- [x] **Shapes** (`src/games/ShapesGame.tsx`)
- [x] **Comparisons** (`src/games/ComparisonGame.tsx`) — Big/Small, More/Less, Tall/Short, Long/Short
- [x] **Animals & Sounds** (`src/games/AnimalsGame.tsx`) — explore + quiz mode
- [x] **Multi-Touch Rainbow Party** (`src/games/MultiTouchParty.tsx`) — multi-finger bubble pop & rainbow trails

## Phase 5: Camera, Selfie Avatar & Celebration Photo Booth
- [x] Build `src/components/AvatarCameraModal.tsx` (local front-camera selfie avatar + mascot fallback)
- [x] Build `src/components/PhotoBoothModal.tsx` (celebration selfie with mascot frames, stickers, canvas capture, local save & download)
- [x] Build `src/pages/PhotoAlbumModal.tsx` (view, download, and delete locally saved selfies)

## Phase 6: Verification & Free Deployment (Vercel)
- [x] Run TypeScript check and production build (`npm run build`)
- [x] Verify UI responsiveness (mobile/tablet/desktop), live Cantonese/English switching, persistence, multi-touch, and exit confirmation
- [x] Deploy to Vercel free HTTPS tier: https://little-star-play.vercel.app
- [x] Update `TODO.md` and `README.md` with live URL & mobile "Add to Home Screen" guide

## Phase 7: GitHub Repository & CI Auto-Deploy
- [x] Create `.gitignore` and `.github/workflows/deploy-vercel.yml`
- [x] Create GitHub repo: https://github.com/raytong82/little-star-play
- [x] Push initial commit (`3075261`) to `main` branch
- [x] Set `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` GitHub Actions secrets
- [x] Add `VERCEL_TOKEN` secret in GitHub Actions and verify auto-deploy run (Run #47548208983 passed in 45s)

## Phase 8: Mobile Polish, Audio Feedback & Butterfly Coloring Game
- [x] Make `TopBar` compact & responsive for narrow mobile screens (fits down to 320px)
- [x] Fix HomeScreen scroll vs tap (`onClick` + pointer movement guard + `touch-pan-y`) so scrolling never accidentally launches a game
- [x] Add **Butterfly Coloring & Flying Game** (`src/games/ButterflyColorGame.tsx`) with color palette, finger painting, and "Done! Fly!" animation
- [x] Speak wrong answer aloud before "try again" across all quiz games (Numbers, Colors, Shapes, Comparisons, Animals)
- [x] Add 1-by-1 animated count-aloud review at the end of every Numbers round
- [x] Generate 20 new Cantonese & English MP3 clips (164 total) and push to `main`
- [x] Expand Butterfly Coloring game to 24 paintable parts + 7.2s looping flight animation with mid-flight confetti
- [x] Speed up 1-by-1 counting review in Numbers game (~2x faster with `1.45x` playback rate)
- [x] Upgrade wrong-answer spoken feedback to "唔係XXX呀！" / "Not XXX!" across all 5 quiz games (236 total MP3 clips)
- [x] Fix accidental game launch when returning to Home (`onClick` in `ExitConfirmModal` + 450ms mount tap guard on `HomeScreen`)
- [x] Bundle 8 authentic real animal recordings (`public/audio/animals/`) and redesign `AnimalsGame` to default to Listen & Find (4 choices) + animated end-of-round motion showcase (`AnimalMotionStage.tsx`)
- [x] Upgrade animal sound recordings to crystal-clear Mixkit studio MP3s for easier toddler recognition
- [x] Upgrade Coloring Studio (`ButterflyColorGame.tsx`) with 6 paintable templates (Butterfly, Hot Air Balloon, Rocket, Finny Shark, Mimi Bunny, Pip Star Fox — removed Bird), extra-large tablet SVG canvas (`max-w-[740px]`, `md:h-[62dvh]`), and oversized color-picker pots (`w-14` to `w-20` with checkmark)

## Phase 9: Speech, Singing, Twin Camera Suite & Local Customization
- [x] Add on-device camera & microphone games (Finger Match, Pose Match, Brush Teeth Mirror, Air Bubbles, Color Hunt, Silly Faces, Freeze Dance, Air Music Band, Yummy Chomp, Magic Blow & Shout)
- [x] Add 2-player High-Chair camera twin suite (`src/games/twin/` + Seat-Fit calibration + AR opacity settings)
- [x] Add **Sing Along (齊齊唱兒歌)** with melody player, pitch/tempo controls, and custom Sing-Along Voice Studio (`IndexedDB`)
- [x] Add **Talk & Place (聽指令擺一擺)** speech game with composable token audio and custom Voice Studio (`IndexedDB`)
- [x] Persist custom Sound Cards (`IndexedDB`) and all parent/game preferences across refreshes

## Phase 10: Detailed Review Polish & 2-Girl Turn-Taking, Sharing & Queue Games
- [x] Extract shared `src/data/gameCatalog.ts` (`35` games) with wrapped category tabs, 1-line sensor legend, standardized `👆`/`📷`/`🎤`/`👥`/`👭` badges, and accurate `唔使鏡頭` / `言語兒歌` tagging
- [x] Add Quick Picks shelf (`最愛` / `最近玩過` / `今日推介`) + pin-favorites mode + Shared 20-Star Twin Goal bar on `HomeScreen`
- [x] Add `ParentGateModal` (addition check) on fixed TopBar Settings button and Photo Album deletion, plus `SensorPermissionModal` pre-screen before camera/mic games
- [x] Upgrade all 5 quiz games with 1600ms visible `TryAgainBanner` (`再試下啦！`), ±2 Numbers distractors + tap-to-count hint, non-confusable early Colors rounds, larger Animals artwork + muted visual clues, and `👭 輪流` turn-taking mode
- [x] Build 3 pure-touch 2-girl turn-taking & sharing games: **Queue & Slide (`排隊滑梯樂園`)**, **Share Picnic (`齊齊分點心`)**, and **Twin Star Quest (`齊齊搵星星`)** (Turns & Split-Screen Co-op modes) + 28 new bilingual MP3 clips (595 total)
- [x] Switch turn-taking & sharing identity from Pink/Blue to **Pink (`粉紅禧禧`) & Yellow (`黃色悅悅`)** with regenerated voice clips and expanded **portrait** layouts across Home and all touch/turn games
- [x] Lazy-load all game components & heavy modals via `React.lazy`, add Vitest smoke/unit tests (`npm test`), and wire tests into `.github/workflows/deploy-vercel.yml`

## Phase 11: Extensible Turn-Taking Decorating Game & Selfie Overlay
- [x] Create extensible theme registry (`src/data/decorateThemes.ts`) with **Christmas Tree (`裝飾聖誕樹`)**, **Birthday Cake (`裝飾生日蛋糕`)**, and **Mid-Autumn Lantern (`裝飾中秋燈籠`)** themes + pure SVG & Canvas 2D renderers (`src/components/DecoratedItemArt.tsx`)
- [x] Enable **Christmas Tree (`裝飾聖誕樹`)** by default while keeping extra extendable themes (**Birthday Cake**, **Mid-Autumn Lantern**) disabled by default under **Parent Settings** (`decorateThemesConfigured` flag preserves explicit parent off-state), with dynamic Home/category filtering and TopBar theme switcher when multiple themes are enabled
- [x] Build `DecorateTurnGame` (Pink `粉紅禧禧` & Yellow `黃色悅悅` alternating **drag-and-drop** for 7 ornaments + 1 unlocked topper, configurable **2–8 ornament choices defaulting to 4** under Parent Settings) + 14 new bilingual MP3 clips (`609` total) + **PhotoBoothModal** live overlay, Left/Right/Hide toggle, and Canvas 2D selfie compositing
- [x] Add build-version `?v=<commit>` cache-busting in `src/audio/audioManager.ts` and relax `/audio/*` `Cache-Control` in `vercel.json` so updated Cantonese clips (`粉紅禧禧` / `黃色悅悅` & drag prompts) always replace stale cached audio

