# Little Star Play — Technical Architecture Reference

This document is the deep technical reference for collaborators and AI coding assistants working on **Little Star Play (`小星星樂園`)**. For a quick overview and deployment guide see [../README.md](../README.md); for the full catalog of all 56 games and 65 game components see [GAMES.md](GAMES.md).

---

## 1. High-Level Architecture

Little Star Play is a **100% client-side, static React + TypeScript + Vite SPA** deployed on Vercel HTTPS. There is **no backend server**: all progress, photos, avatars, and custom voice recordings stay strictly inside the user's browser (`localStorage`, `sessionStorage`, and `IndexedDB`), and all camera/microphone ML inference runs on-device.

```text
index.html
  └── src/main.tsx
        └── src/App.tsx (LanguageProvider -> AppShell)
              ├── MultiTouchLayer (global rainbow pointer ripples)
              ├── TopBar (Back, Title, Mode Switcher, Lang Toggle, Fullscreen, Stars, Parent Gate)
              ├── main
              │     ├── HomeScreen (Hero, Shared 20-Star Goal, Quick Picks, Tabs, All Sub-Filters, Favorite Pinning, GameThumbnail Grid)
              │     └── GameErrorBoundary -> React.Suspense -> Lazy-Loaded Game Component (x56 GameIds / 65 views)
              └── Modals & Overlays
                    ├── ExitConfirmModal
                    ├── ParentGateModal (addition gate: 4..9 + 4..9)
                    ├── ParentSettingsModal (5 tabs: General, Games & Stats, Gameplay, Audio & Cards, Data & Info)
                    ├── PhotoBoothModal (lazy) + PhotoAlbumModal
                    ├── AvatarCameraModal (lazy)
                    ├── SpeechVoiceRecorderModal (lazy)
                    └── SingVoiceRecorderModal (lazy)
```

---

## 2. Application Shell & Routing (`src/App.tsx`)

There is no URL router; navigation uses React state (`activeGame: GameId | null`, `gameMode: string`) paired with a browser `history.pushState` / `popstate` guard and `beforeunload` warning so toddlers cannot accidentally swipe out of the app.

Key behaviors in `src/App.tsx`:
- **Lazy Code Splitting**: Every game component and heavy modal (`PhotoBoothModal`, `AvatarCameraModal`, `SpeechVoiceRecorderModal`, `SingVoiceRecorderModal`) is loaded via `React.lazy()` inside `<Suspense>` so the initial homepage bundle stays fast on mobile Wi-Fi without loading `@mediapipe/tasks-vision`.
- **Mode Switcher (`GAME_MODE_OPTIONS`)**: Multi-mode games expose an inline switcher in `TopBar`:
  - `twinstars`: `turns` (default) | `coop`
  - `icecream`: `turns` (default) | `1p`
  - `numbers`, `colors`, `shapes`, `comparison`, `animals`, `memory`, `spotdiff`, `fingertrace`, `twinpuzzle`, `sorttrain`, `tidyup`, `weatherdress`: `1p` (default) | `turns`
  - `butterflyland`: `catch` (default) | `land`
  - `balloonpong`: `pong` (default) | `keepup` | `pass`
  - `catchstars`: `hands` (default) | `tilt`
  - `whack`, `rhythmband`, `facematch`, `feedmascot`, `freezedance`, `airxylophone`, `magicblow`, `flashlight`, `nightflyers`, `frogtongue`, `peeklens`, `airpinch`: `1p` (default) | `2p`
  - `armasks`, `careerplay`, `headboop`: `2p` / `2-4p` (default) | `1p`
  - `decorate`: dynamically built from `progress.enabledDecorateThemes` when >1 theme is enabled.
- **Direct Whole-Site Camera/Mic Launch**: Camera and mic games launch immediately without an extra in-app `SensorPermissionModal` warning popup, relying on the browser's whole-site permission prompt (with a short tip in **Parent Settings → Data & Info** explaining how to set iOS Safari Camera to **Allow** permanently).
- **Pause Propagation (`isAnyOverlayOpen`)**: True whenever `exitModalOpen`, `photoBoothOpen`, `settingsModalOpen`, `parentGateOpen`, `voiceStudioOpen`, or `singVoiceStudioOpen` is open. Passed as `paused={isAnyOverlayOpen}` into active games so timers, audio loops, and camera/mic streams pause cleanly. Also pauses **active play-time tracking** (`10s` periodic flush, `60s` sleep-spike clamp, `visibilitychange`/`pagehide`/exit flush into `progressStore.gameStats`).
- **Error Isolation (`GameErrorBoundary`)**: Keyed by `${activeGame}-${activeMode}` so a crash inside one game lets the child safely return home.
- **Hooks**:
  - `src/hooks/useWakeLock.ts`: Keeps the screen awake while `activeGame !== null` and exports `useIsCompactLandscape()`.
  - `src/hooks/useFullscreen.ts`: Toggleable Fullscreen API wrapper plus standalone PWA detection (`isStandalonePwa`), powering the always-visible toggle in `TopBar` (with an iPhone Safari Add-to-Home-Screen tip popover when Web Fullscreen API is unavailable).

---

## 3. Shared UI Components & Modals (`src/components/`)

| Component | Role |
| :--- | :--- |
| `TopBar.tsx` | Fixed header with Home/Back button, active game title, `modeSelector`, instant `廣東話`/`EN` toggle, always-visible fullscreen toggle (`topbar-fullscreen-btn`, compact icon inside games, iPhone Safari Add-to-Home-Screen tip popover), total stars pill, and Parent Gate settings trigger (`topbar-settings-btn`). |
| `HomeScreen.tsx` | Scrollable home screen with Kid Avatar button, Mascot switcher, Shared 20-Star Goal bar, Quick Picks shelf (`Favorites` / `Recent` / `Today's Picks` + pin-favorite edit mode; strictly excludes disabled games), wrapped category tabs with counts, **quick sub-filter pills on `All`** (`home-subfilter-row`: `subfilter-all`, `subfilter-ar_dressup`, `subfilter-hunt_peek`, `subfilter-creative_music`), **favorite pinning on `All`** with Parent custom `gameOrder` for everything else and all category tabs, empty-category notice (`home-empty-category`), 2–3 column game grid using `GameThumbnail`, and sticky Selfie Booth / Album footer. |
| `GameThumbnail.tsx` | Custom inline SVG preview thumbnails (`viewBox="0 0 160 100"`) for all **56 `GameId`s** plus theme variants for `decorate` (`xmas_tree`, `birthday_cake`, `lantern`, and multi-theme montage). All `<defs>` IDs are strictly prefixed with `gt-${gameId}-` to prevent collisions when all 56 cards render simultaneously. |
| `ParentGateModal.tsx` | Addition gate (`4..9 + 4..9`) with kid-unfriendly numeric keypad protecting Parent Settings and Album deletion. |
| `ParentSettingsModal.tsx` | Fixed-header, scrollable-body, fixed-footer modal organized into **5 tabs**: `general` (Decorate themes & ornament count, AR opacity), `games` (`ParentGamesStatsPanel` — menu ordering, enable/disable toggles, play stats summary & sorting), `gameplay` (Bubble timer, Memory pairs & preview time, Whack-a-Mole show duration, Spot the Diff timer, Twin Puzzle difficulty `easy`/`medium`/`hard`), `audio` (Talk & Place skip-demo toggle & Voice Studio, Sing-Along Voice Studio, embedded `SoundCardManagerPanel` with Export/Import), and `system` (Privacy info, whole-site camera permission tip, build timestamp/commit badge, Reset All Progress). |
| `ParentGamesStatsPanel.tsx` | Combined Games & Stats management panel using `src/utils/gameStatsFormat.ts`: summary totals (time, plays, games played, enabled count, most recent game), sort by Menu Order / Recent / Most Played / Most Time with 1-tap Apply Order to Menu, bilingual search, category/hidden filters, Move Top/Up/Down reordering, per-game enable/disable toggles (enforcing at least 1 effectively enabled game), Enable All, Reset Order, and Clear Stats confirmation dialog. |
| `PhotoBoothModal.tsx` | Live front-camera Selfie Booth with mascot or decorated-creation frame overlays (Left/Right/Hidden), interactive **tap-to-remove** emoji stickers, canvas JPEG export, and local `IndexedDB` saving. Keeps `<video>` mounted under captured preview and auto-restarts ended tracks on Retake. |
| `AvatarCameraModal.tsx` | Circular selfie camera capture (or emoji fallback) for the child's home avatar. Uses the same keep-`<video>`-mounted + live-track restart pattern on Retake. |
| `PhotoAlbumModal.tsx` (`src/pages/`) | Lists saved selfies & coloring artworks (`savePhoto`) from `IndexedDB`, supports download and Parent-Gate-protected delete. |
| `SoundCardStudioModal.tsx` | Standalone modal and embedded `SoundCardManagerPanel` for recording/uploading custom photo + audio sound cards (stored in `IndexedDB`) plus **single-file `.json` Export/Import** (merge mode, duplicate-ID skipping, chunked base64 encoding, and WebM iOS compatibility notice). |
| `SpeechVoiceRecorderModal.tsx` | Parent recorder for custom Cantonese speech tokens used in Talk & Place. |
| `SingVoiceRecorderModal.tsx` | Parent recorder for custom Cantonese nursery rhyme lines used in Sing Along. |
| `RoundCompleteOverlay.tsx` | Celebration screen with confetti, stars, optional auto-replay countdown (`little_star_auto_replay_v1`), Celebration Selfie, Play Again, and Back Home buttons. Landscape-compact adaptive layout. |
| `TurnTakingBar.tsx` | Reusable Pink (`粉紅禧禧`) / Yellow (`黃色悅悅`) active-turn badge, turn counters, waiting-sister Cheer button, and optional starter swapper. |
| `TryAgainBanner.tsx` | Gentle non-punitive `"再試下啦！"` feedback banner for wrong taps. |
| `MultiTouchLayer.tsx` | Fullscreen pointer-ripple layer for joyful multi-touch feedback. |
| `ExitConfirmModal.tsx` | Accidental-exit confirmation dialog triggered by Back button or browser `popstate`. |
| `SensorPermissionModal.tsx` | Unused legacy component retained in repo; games now launch directly using whole-site browser permissions. |
| `ConfirmDialog.tsx` | Reusable destructive action confirmation dialog (used for Reset Progress). |
| `Mascots.tsx` | Original SVG cartoon mascots: Finny (`小鯊魚芬尼`), Mimi (`米米兔`), Pip (`星星狐皮皮`). |
| `DecoratedItemArt.tsx` | Both SVG scene renderer (`DecoratedSceneSvg`) and 2D Canvas renderer (`drawDecoratedItemToCanvas`) for Christmas Tree, Birthday Cake, and Mid-Autumn Lantern themes. |
| `FaceCharacterSvg.tsx`, `FingerHandSvg.tsx`, `PoseCharacterSvg.tsx` | Crisp vector target illustrations for camera match games. |
| `AnimalMotionStage.tsx` | Animated stage used in animal quiz scenes. |

---

## 4. Gameplay Frameworks

1. **`src/components/CameraMatchStage.tsx`** (Split Prompt + Live Camera)
   - Used by 1P matching games (`FingerMatchGame`, `PoseMatchGame`, `FaceMatchGame`, `FeedMascotGame`, `ColorHuntGame`).
   - Runs a throttled ~10 FPS inference loop (`INFERENCE_INTERVAL_MS = 95`) mapping normalized landmarks onto an overlay `<canvas>` via `FrameMapper`.
   - Releases the camera stream and clears `video.srcObject = null` whenever `paused` becomes `true`, then re-acquires on resume.
2. **`src/components/FullCameraCanvasStage.tsx`** (Full-Screen AR Camera + 60 FPS Canvas)
   - Used by AR/2P games (`AirBubblesGame`, `AirXylophoneGame`, `FreezeDanceGame`, `BalloonPongGame`, and `TwinShell` games).
   - Separates a 60 FPS render/physics loop (`onRenderFrame`) from a throttled ~10 FPS ML detection loop (`onDetectFrame`).
   - Respects `arOpacityPct` from `arOpacityStore.ts`, supports camera flip (`user` / `environment`), forwards pointer down/move/up events (`setPointerCapture`), and releases the camera stream whenever `paused` becomes `true`. Fullscreen toggling lives solely in `TopBar.tsx` so there is no duplicate in-game button.
3. **`src/games/twin/twinKit.tsx` (`TwinShell`) + `src/components/SeatFitOverlay.tsx`**
   - Shared harness for camera games (`HighFiveGame`, `BubbleWashGame`, `TwinDinosGame`, `PassPresentGame`, `DuetBandGame`, `ShoutRocketGame`, `FaceTwinsGame`, `TwinPeekabooGame`, `WiggleFreezeGame`, `RowBoatGame`, `SillyHatStackGame`, `ButterflyLandingGame`, `ButterflyCatchGame`, `ReachFireworksGame`, `TiltFlyGame`, `CatchStarsGame`, `KeepyUppyGame`, `FlashlightHuntGame`, `NightFlyersGame`, `PeekLensGame`, `AirPinchGame`, `RainbowBridgeGame`, `UmbrellaRescueGame`, `ArMasksGame`, `CareerPlayGame`, `HeadBoopGame`).
   - Provides persistent side-by-side seat calibration (`seatFitStore.ts`), `left`/`right` player splitting (or `singlePlayer` mode with 2-hand limit and hidden split/seat-fit UI), opt-in `maxFaces` (`1`–`4`, default `2`) for group face games, optional `stageOverlay` composition above the canvas, optional `endlessMode` / `onEndlessToggle` toggle (`data-testid="twin-endless-toggle"`), forgiving toddler thumb-index pinch detection (`isHandPinching`), multi-touch pointer fallback (`TwinCtx.pointers`), particle bursts, speed selector (`🐌` / `🐢` / `🐥`), and automatic camera pause when `paused || !!done`.

---

## 5. On-Device Vision & ML (`src/vision/`)

All computer vision runs locally via **`@mediapipe/tasks-vision@^1.3.0`**, loaded dynamically on demand from `src/vision/mediapipeLoader.ts` using **self-hosted same-origin assets** (`public/mediapipe/wasm` and `public/mediapipe/models/*.task`, synced at build time by `scripts/sync-mediapipe-assets.mjs` via `assetUrl()`) with GPU delegate, automatic CPU fallback, and CDN fallback for local dev. Removing runtime Google/jsDelivr dependencies enables camera games both **offline** and in **Mainland China**.

| Module | Exports / Responsibility |
| :--- | :--- |
| `mediapipeLoader.ts` | Lazy loader with cached `FilesetResolver` for `createHandLandmarker(numHands)`, `createPoseLandmarker()`, and `createFaceLandmarker(numFaces)` (lowers confidence slightly to `0.4` when tracking >2 hands or >2 faces). |
| `fingerMatcher.ts` | Counts raised fingers from 21 hand landmarks (`countRaisedFingers`) for Finger Match. |
| `poseMatcher.ts` | Classifies toddler body poses (`armsUp`, `tPose`, `wave`, etc.) from pose landmarks. |
| `faceMatcher.ts` | Detects expressive facial poses (smile, open mouth, eyes wide, silly tongue/puckered shapes) via FaceLandmarker blendshapes/landmarks. |
| `colorMatcher.ts` | Samples average HSV/RGB color inside a target camera reticle for Color Hunt (no ML model needed). |

**Offline PWA (`public/sw.js`, `scripts/generate-offline-manifest.mjs`, `src/utils/offlineCache.ts`, `src/components/OfflinePackPanel.tsx`)**: Subpath-safe Service Worker (supports `/` on Vercel and `/little-star-play/` on GitHub Pages) using **SHA-256 per-file hashes** in `offline-manifest.json` and a shared `little-star-meta-v1` hash registry so app updates and newly added games only download changed/new files (skipping unchanged JS/audio/AI assets and pruning removed ones), with iOS Safari HTTP `Range` (`206 Partial Content`) support and a Parent Settings → Data & Info incremental Offline Pack UI.

**Single-Camera Contract**: Mobile browsers (especially iOS Safari) often deny concurrent camera streams. Every camera game/stage MUST release its `MediaStream` tracks and set `video.srcObject = null` when `paused` or `completed` is true so `PhotoBoothModal` can open the camera immediately afterward.

---

## 6. Bilingual i18n & Audio Pipeline (`src/i18n/`, `src/audio/`, `scripts/`)

- **Instant Switching (`LanguageContext.tsx`)**: Holds `lang: 'yue' | 'en'`, `muted`, and `currentPrompt`. Switching languages updates UI text immediately and replays the active prompt in the newly selected language.
- **Dictionaries (`translations.ts`)**: Typed `UI_TEXT` (`UiTextKey`) and `VOICE_CLIPS` (`VoiceClipId`) maps with helpers `tUi(key, lang)` and `tVoice(key, lang)`.
- **Bundled Audio Assets (`public/audio/`) — 786 MP3 files**:
  - `public/audio/yue/`: 310 Cantonese clips (`zh-HK-HiuMaanNeural`)
  - `public/audio/en/`: 310 English clips (`en-US-AnaNeural`)
  - `public/audio/animals/`: 9 real animal sound MP3s (8 normalized clips for `AnimalsGame` — Cat, Dog, Duck, Cow, Lion, Pig, Sheep, Chick — plus `elephant.mp3` for `BubbleWashGame`)
  - `public/audio/speech-tokens/`: 92 composable Cantonese/English speech-token clips for Talk & Place
  - `public/audio/songs/`: 65 Cantonese nursery-rhyme phrase clips for Sing Along
- **Generation Scripts (`scripts/`, powered by `node-edge-tts`)**:
  - `npm run generate-audio` (`scripts/generate-audio.mjs`)
  - `npm run generate-speech-tokens` (`scripts/generate-speech-tokens.mjs`)
  - `npm run generate-song-audio` (`scripts/generate-song-audio.mjs`)
- **Runtime Audio Engines (`src/audio/`)**:
  - `audioManager.ts`: Plays bundled MP3s with build-commit cache-busting (`?v=<commit>`), sequential playback (`playVoiceSequence`), token cancellation to prevent overlapping clips, and Web Speech API fallback.
  - `sfx.ts`: Pure Web Audio synthesized chimes, pops, cartoon swatter slap (`playSwatSlap`), shutter click, balloon boing, and fanfare (no external files). Owns the shared singleton playback `AudioContext` (`getSharedAudioContext()`), sets `navigator.audioSession.type = 'playback'` (iOS 17+ silent-switch bypass) with a 1-shot silent WAV fallback for older iOS/`WKWebView`, resumes from both `'suspended'` and iOS `'interrupted'` states via `installGlobalAudioUnlock()` (wired in `App.tsx`), and gates SFX scheduling behind `ctx.resume()`.
  - `melodyPlayer.ts`: Synthesizes nursery-rhyme backing melodies and tempo-synced playback (`computeSyncedPlayback`) for Sing Along using the shared `AudioContext`.
  - `singingVerifier.ts`: Lightweight client-side mic energy / pitch activity verifier for Sing Along (no audio uploaded).
  - `speechTokenPlayer.ts`: Composes Talk & Place sentences from cached MP3 tokens or custom parent recordings in `speechVoiceDb.ts` using the shared `AudioContext`.

---

## 7. Client-Side Persistence (`src/storage/`)

| Store / File | Backend | Key / DB Name | What It Stores |
| :--- | :--- | :--- | :--- |
| `progressStore.ts` | `localStorage` | `little_star_play_progress_v1` | Stars (`starsByGame`, `totalStars`), chosen `mascot`, `avatarDataUrl`, `favoriteGames`, `recentGames`, `gameOrder`, `disabledGames`, `gameStats` (`playCount`, `totalPlaySeconds`, `lastPlayedAt`), `sharedGoalCelebratedLevel`, `enabledDecorateThemes`, `decorateThemesConfigured`, `decorateOrnamentCount`, `bubbleDurationSeconds`, `memoryPairs`, `memoryPreviewSeconds`, `whackShowSeconds`, `spotDiffSeconds`, `puzzleDifficulty`, `talkPlaceSkipDemo`, per-game prefs. |
| `arOpacityStore.ts` | `localStorage` | `little_star_ar_opacity_pct_v1` | AR overlay opacity (20%–100%) broadcast via custom window event `little-star-ar-opacity-change`. |
| `seatFitStore.ts` | `localStorage` | `little_star_seat_fit_v1` | Dual-seat calibration offsets for 2P high-chair camera games. |
| `HomeScreen.tsx` / `RoundCompleteOverlay.tsx` | `localStorage` | `little_star_home_tab_v1`, `little_star_auto_replay_v1` | Last selected home category tab and auto-replay preference. |
| `App.tsx` | `sessionStorage` | `little_star_sensor_ack_v1` | Camera/mic pre-screen acknowledgements for the current session. |
| `photoDb.ts` | `IndexedDB` | `little_star_play_photos_v1` | Saved Selfie Booth JPEGs & Coloring Studio artworks (data URL, frame ID, timestamp). |
| `voiceEchoDb.ts` | `IndexedDB` | `little_star_play_voice_echo_v1` | Saved Silly Voice Echo audio memories (raw `ArrayBuffer`, animal/rate metadata) + 16-bit PCM `.wav` encoder (`encodeAudioBufferToWav`, `renderPitchShiftedWav`). Cleared during Reset All Progress. |
| `sessionSoundCards.ts` | `IndexedDB` | `little_star_sound_cards_v1` | Custom photo + audio sound cards created by parents. |
| `speechVoiceDb.ts` | `IndexedDB` | `little_star_speech_voices_v1` | Custom parent voice recordings for Talk & Place tokens. |
| `songVoiceDb.ts` | `IndexedDB` | `little_star_song_voices_v1` | Custom parent voice recordings for Sing Along phrases. |

---

## 8. Build, Defines & Testing

- **`vite.config.ts`**: Injects `__APP_BUILD_TIME__` (ISO timestamp) and `__APP_BUILD_COMMIT__` (short git SHA) displayed inside Parent Settings → **Data & Info** and used for MP3 cache-busting.
- **Windows WDAC Compatibility**: `package.json` uses `overrides` for `rollup` (`npm:@rollup/wasm-node`) and `esbuild` (`npm:esbuild-wasm`) plus pure-JS Tailwind v3 so builds succeed without native executables.
- **Testing (`vitest.config.ts`, `src/__tests__/setup.ts`)**:
  - `src/__tests__/catalogAndStore.test.ts`: Validates `GAME_CATALOG` parity (56 games), sensor purity of `touch` tab, unique emojis, bilingual titles, daily picks determinism, quiz difficulty rules, updated `memory`/`spotdiff`/`whack` and 6 new game tags, `progressStore` persistence (including `gameOrder`, `disabledGames` last-game safeguard, `gameStats`), and `gameStatsFormat.ts` helpers.
  - `src/__tests__/photoBooth.test.tsx`: Validates `PhotoBoothModal` retake & tap-to-remove stickers, `AvatarCameraModal` retake, and `CameraMatchStage` / `FullCameraCanvasStage` camera release on pause.
  - `src/__tests__/parentSettingsAndThumbnails.test.tsx`: Validates `ParentSettingsModal` 5-tab switching (incl. `games` and `puzzleDifficulty`), reset-on-close, `ParentGamesStatsPanel` (summary totals, reorder, sort/apply, bilingual search, clear stats confirm, last-game lock), and verifies all 56 `GameThumbnail` SVGs (+ 3 `decorate` themes) render with zero duplicate SVG element IDs.
  - `src/__tests__/fullscreenAndNewGames.test.tsx`: Validates `TopBar` fullscreen toggle outside & inside games, iPhone Safari Add-to-Home-Screen tip fallback, forgiving `isHandPinching` & `AirPinchGame` thresholds, and smoke flows for `FingerTraceGame`, `TwinPuzzleGame`, `PizzaChefGame`, `SortTrainGame`, and `BugSwatGame`.
  - `src/__tests__/nightFlyersGame.test.tsx`: Validates `NightFlyersGame` pack generation, flight/rest difficulty transitions, beam slowdown, dwell catch/decay, and `TwinShell` controls.
  - `src/__tests__/arMasksGame.test.tsx`: Validates `ArMasksGame` 12 mask packs, `cycleMaskId`, `assignMixMasks`, 4-face slot matching, difficulty thresholds & cooldowns, Endless/Mission & Same/Mix controls, quick photo button, and `createFaceLandmarker(4)` vs `(1)`.
  - `src/__tests__/careerPlayGame.test.tsx`: Validates `CareerPlayGame` 14 occupation packs, valid voice clip IDs, trigger cooldown/hysteresis, 4 perimeter props, 4-face slot matching (`same`/`mix`), Endless/Mission modes, photo trigger, and bilingual role announcements.
  - `src/__tests__/frogTongueGame.test.tsx`: Validates `FrogTongueGame` 6 target packs, lily-pad resting transitions, non-stop Hard mode, 1P/2P twin-frog routing, and tap catching.
  - `src/__tests__/peekLensGame.test.tsx`: Validates `PeekLensGame` 4 X-ray themes, collision-free container spots, Still/Sneaks/Super Sneaky behaviors, hold-while-scanning politeness, dwell reveal, and `TwinShell` controls.
  - `src/__tests__/newTouchAndSpeechGames.test.tsx`: Validates `VoiceEchoGame` (tap-the-buddy recording, 8s cap, WAV encoder, Memories modal), `IceCreamShopGame`, `RhythmBandGame`, `TidyUpGame` (living room scene + strict drag-and-drop), `WeatherWardrobeGame` (3 HK weathers + 4 sequential steps on `VirtualGirlSvg`), `ButterflyColorGame` (4 new scenes, rainbow swatch, Save to Album), `MemoryGame` (`turnMode`), `SpotDiffGame` (`turnMode`), and `WhackAMoleGame` (`2p` split meadow).
  - `src/__tests__/headBoopGame.test.tsx`: Validates `HeadBoopGame` 5 themes, speeds, floor re-float, forehead collision, `createFaceLandmarker(4)` vs `(1)`, controls, and `TwinShell` `twin-endless-toggle` on `SillyHatStackGame`.
  - `src/__tests__/appSmoke.test.tsx`: End-to-end jsdom integration tests for homepage counts (`56`), `HomeScreen` sub-filters & favorite pinning, Parent Gate, **Parent Settings game ordering/hiding & Quick Picks exclusion**, **deterministic fake-timer active play-time tracking**, Turn-Taking flows, Decorate Together → Selfie Booth, and lazy-launched games including all 6 new additions.
