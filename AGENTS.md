---
description: Always verify, commit, and push completed repository changes to GitHub at the end of every task.
---

# GitHub Commit & Push Rule

At the end of every coding or content task in this repository:

1. **Verify First**: Ensure required builds (`npm run build`), unit checks, and UI/browser verifications pass for your latest edits before committing.
2. **Keep the Diff Clean**: Check `git status --short`. Restore incidental build caches (for example `git checkout -- tsconfig.tsbuildinfo` when only modified by type-checking) and never commit temporary scratch scripts, build artifacts, or secrets.
3. **Always Commit & Push**: Stage all intended files, create a clear commit message, and push to `origin main` (or the active working branch if you are working on a feature branch) automatically — **do not** leave verified changes unpushed waiting for separate confirmation unless the user explicitly asks not to push.
4. **Report Clearly**: Verify `git status --short` is clean after pushing, and include the commit hash and pushed branch in your final summary. If `git push` fails with `HTTP 403` on `POST .../git-receive-pack` (no GitHub server headers), it is caused by Antigravity permission mode being set to **"Request Review"** (pushes succeed in **"Turbo"** mode) — leave the commit ready locally, report the exact error, and **prompt the user to switch Antigravity to "Turbo" mode** before retrying. For other push failures (e.g., remote rejection or disconnected GitHub), leave the commit ready locally and report the exact error.

---

# Request Review & Confirmation Rule

Before implementing any user request:

1. **Review Critically First**: Check the request against the current codebase, toddler UX (ages 2–4), and browser/mobile platform constraints (e.g., iOS Safari permission rules, audio codec compatibility, speaker echo).
2. **Flag Unsuitable or Unclear Items**: If anything is ambiguous, conflicts with browser specs, or has notable UX trade-offs, explain the trade-off clearly, propose concrete suggestions, and ask the user to confirm before editing.
3. **Keep Docs in Sync**: Update `README.md`, `docs/ARCHITECTURE.md`, `docs/GAMES.md`, and `AGENTS.md` whenever behavior, permissions, features, or workflows change.

---

# AI-Assisted Development Reference

## Key Entry Docs
- **[README.md](README.md)** — Quick overview, libraries, directory layout, scripts, CI/CD & Vercel deployment.
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — App shell, shared components, camera/vision pipeline, i18n/audio, persistence, and tests.
- **[docs/GAMES.md](docs/GAMES.md)** — Full catalog of all 56 `GameId` entries (65 components), names, emojis, sensors, modes, and settings.

## Critical Codebase Invariants
1. **`GameId` & `GAME_CATALOG` Parity**: Every `GameId` in `src/storage/progressStore.ts` must appear exactly once in `GAME_CATALOG` (`src/data/gameCatalog.ts`), `DEFAULT_PROGRESS.starsByGame`, `src/App.tsx`, and `src/components/GameThumbnail.tsx` (currently **56** catalog games).
2. **`touch` Category Purity**: Every game in `categories: ['touch']` must have `sensors: []`.
3. **Unique Emojis & Collision-Free SVG Thumbnails**: Every item in `GAME_CATALOG` must have a unique `emoji`. Every `<defs>` element ID inside `GameThumbnail.tsx` must be prefixed with `gt-${gameId}-` (plus theme suffix for `decorate`) because all 56 SVGs mount simultaneously on the `All` tab.
4. **No Extra In-App Camera/Mic Warning Modal**: Launch camera/mic games directly without an extra app-level confirmation popup (relying on the browser's whole-site permission + Parent Settings → Data & Info tip for iOS Safari).
5. **Single-Camera Pause-Release Contract**: Camera stages/games (`CameraMatchStage`, `FullCameraCanvasStage`, `BrushTeethGame`, `TwinShell`) must stop `MediaStream` tracks and clear `video.srcObject = null` whenever `paused` (or `completed`) is true so `PhotoBoothModal` can acquire the camera immediately afterward. (`TwinShell` supports optional `maxFaces` 1–4, default `2`, `stageOverlay` composition, and `endlessMode`/`onEndlessToggle` without changing existing 2P games.)
6. **Keep `<video>` Mounted on Camera Retake**: In `PhotoBoothModal` and `AvatarCameraModal`, keep `<video>` mounted behind the captured `<img>` preview and re-attach/play (or re-acquire if tracks ended) when returning to framing mode.
7. **Echo-Safe Audio Cues & Barge-In**: In `SingAlongGame`, enable `echoCancellation: true` on the mic stream, use the shortened `"到你唱喇！"` (`sing_your_turn`) cue with a 180ms post-playback cooldown, and allow early singing via sustained AEC-guarded voice barge-in (`shouldTriggerVoiceBargeIn`) or the 1-tap `"即刻唱！"` / `"Sing Now!"` button.
8. **React StrictMode Safety**: Never trigger audio (`playPop`), storage writes, or other side effects inside React `setState` updater callbacks.
9. **100% On-Device Privacy**: Never upload camera frames, microphone audio, photos, or child data to any server. All persistence stays in `localStorage`, `sessionStorage`, or `IndexedDB` (user-initiated single-file JSON export/import for Sound Cards stays strictly local).
10. **Single Accessible Close Button in `ParentSettingsModal`**: Keep only one button named `tUi('close', lang)` (the sticky footer button) so automated tests querying `getByRole('button', { name: '關閉' })` remain unambiguous.
11. **iOS Safari Web Audio Unlock & Shared Playback Context**: Share `getSharedAudioContext()` from `src/audio/sfx.ts` across Web Audio playback modules (`sfx.ts`, `melodyPlayer.ts`, `speechTokenPlayer.ts`), set `navigator.audioSession.type = 'playback'`, handle both `'suspended'` and iOS `'interrupted'` states (`ctx.state !== 'running'`), and schedule SFX via `withRunningCtx` so first-tap and post-interruption sounds are never silently dropped.
12. **Single Always-Visible Fullscreen Toggle**: Keep the fullscreen toggle (`data-testid="topbar-fullscreen-btn"`) in `TopBar.tsx` (compact icon inside games; iPhone Safari Add-to-Home-Screen tip popover when `document.fullscreenEnabled === false`) — do not duplicate it inside `FullCameraCanvasStage.tsx`.

## Common Development Recipes

### Adding a New Game
1. Add the new `GameId` to `GameId`, `VALID_GAME_IDS`, and `DEFAULT_PROGRESS.starsByGame` in `src/storage/progressStore.ts`.
2. Add bilingual title (`yue` / `en`) and voice prompts to `src/i18n/translations.ts`.
3. Add a `GameCardDef` with a **unique emoji** and accurate `sensors`/`categories` in `src/data/gameCatalog.ts`.
4. Add a custom SVG thumbnail case in `src/components/GameThumbnail.tsx` (prefix any `<defs>` IDs with `gt-${gameId}-`).
5. Create the game component in `src/games/` (or `src/games/twin/` using `TwinShell`) and lazy-load it in `src/App.tsx`.
6. Update `src/__tests__/catalogAndStore.test.ts` (count if changed) and `docs/GAMES.md`.

### Adding a Parent Setting
1. Add persisted field, default, and clamp helper in `src/storage/progressStore.ts` (plus reset behavior in `resetProgress()`).
2. Add bilingual UI strings in `src/i18n/translations.ts`.
3. Wire state handler in `src/App.tsx` and pass props into `src/components/ParentSettingsModal.tsx`.
4. Place the control inside the right tab in `ParentSettingsModal.tsx`:
   - `general`: Global display, AR opacity, seasonal/home visibility toggles.
   - `games`: Main menu game ordering, enable/disable toggles, and per-game play statistics (`ParentGamesStatsPanel.tsx`).
   - `gameplay`: Timers, difficulty, pair/duration settings.
   - `audio`: Voice studios, speech toggles, custom sound cards (`active={open && activeTab === 'audio'}`).
   - `system`: Build info, privacy, destructive data actions.

### Adding or Updating Voice Clips
1. Update `VOICE_CLIPS` in `src/i18n/translations.ts` (or `src/data/speechGameData.ts` / `src/data/songs.ts`).
2. Run the relevant generator script (`npm run generate-audio`, `npm run generate-speech-tokens`, or `npm run generate-song-audio`).

## Verification Checklist
1. `npm test` — All Vitest files must pass.
2. `npm run build` — `tsc -b && vite build` must exit 0.
3. Browser UI check — Run against `npm run preview -- --port 4174 --host 127.0.0.1` (compiled JS avoids dev-server module proxy issues in sandboxed browsers).
4. `git checkout -- tsconfig.tsbuildinfo` if modified only by type-checking, then commit and push per the rule above.
