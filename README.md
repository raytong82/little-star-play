# Little Star Play (小星星樂園) ⭐

- **Live App (Production HTTPS):** https://little-star-play.vercel.app
- **GitHub Repository:** https://github.com/raytong82/little-star-play
- **GitHub Actions CI/CD:** https://github.com/raytong82/little-star-play/actions
- **Vercel Dashboard:** https://vercel.com/raytong82-2221/little-star-play

A joyful, bilingual (**Cantonese 廣東話 & English**) educational web app built for 3-year-old twin sisters. Works on mobile, tablet, and desktop with pure-touch turn-taking & sharing games, multi-touch play, original cartoon mascots, natural spoken audio, local camera & mic games, local selfie camera fun, accidental-exit & parent-gate protection, and browser-cached progress.

---

## Features
- **Instant Bilingual Switching (`廣東話` / `EN`)**: Switch languages at any moment—even mid-game—and the active prompt immediately replays in the selected language.
- **Pre-Generated Friendly Voice Audio**: **609 bundled MP3 clips** (222 Cantonese `zh-HK-HiuMaanNeural`, 222 English `en-US-AnaNeural`, 8 real animal recordings, 92 speech-token clips, and 65 Cantonese nursery-rhyme phrase clips) plus Web Audio sound effects and automatic Web Speech API fallback.
- **3 Original Cartoon Mascots**: Finny (小鯊魚芬尼), Mimi (米米兔), and Pip (星星狐皮皮).
- **36 Educational & Twin-Friendly Games** across 5 overlapping categories (`輪流分享 Take Turns`, `唔使鏡頭 No Camera`, `雙人玩 2 Players`, `單人鏡頭 1P Camera`, `言語兒歌 Speech & Songs`):
  - **2-Girl Turn-Taking, Sharing & Queue Suite (No Camera)**:
    1. **Queue & Slide (排隊滑梯樂園)** — rotating 1st/2nd queue badges across Slide, Ice Cream Truck, and Carousel with a Cheer button for the waiting sister.
    2. **Share Picnic (齊齊分點心)** — take turns sharing treats fairly onto Pink's (`粉紅禧禧`) and Yellow's (`黃色悅悅`) plates.
    3. **Twin Star Quest (齊齊搵星星)** — collect 10 shared stars together in either **Turn-Taking** (`輪流`) or **Side-by-Side Co-op** (`一齊玩`) portrait-friendly split-screen mode.
    4. **Decorate Together (輪流裝飾樂園)** — **Christmas Tree (`裝飾聖誕樹`)** is enabled by default; extra extendable themes (**Birthday Cake `裝飾生日蛋糕`**, **Mid-Autumn Lantern `裝飾中秋燈籠`**) are disabled by default and toggleable under Parent Settings. Pink (`粉紅禧禧`) and Yellow (`黃色悅悅`) take turns **dragging and dropping** 7 ornaments (configurable **2–8 choices, default 4** under Parent Settings) + 1 crown topper, then snap a **Selfie Booth** photo with their exact decorated creation composited into the frame.
  - **Core Touch Learning Games** (all 5 quizzes support **1P** and **2-Girl Turn-Taking `👭 輪流`** modes, plus visible `"再試下啦！"` banners): **Numbers (數數字)** with tap-to-count & ±2 distractors, **Colors (認顏色)** avoiding confusable early pairs, **Shapes (認形狀)**, **Compare (比一比)**, **Animals (動物朋友)** with sound & muted visual clues, **Coloring Studio (開心填色)**, **Touch Party (彩虹派對)**, **Memory (記憶配對)**, **Whack-a-Mole (打地鼠)**, and **Spot Diff (搵唔同)**.
  - **Speech & Song Games**: **Talk & Place (聽指令擺一擺)** with custom Voice Studio, **Sound Cards (聲音卡片)** with local photo/voice recording, **Sing Along (齊齊唱兒歌)** (mic + tap fallback), and **Magic Blow & Shout (吹風大叫魔法)** (1P mic / 2P rocket).
  - **1P & 2P Camera Games (`@mediapipe/tasks-vision`, 100% On-Device)**: Brush Teeth, Finger Match, Pose Match, Air Bubbles, Color Hunt, Silly Faces (1P/2P), Freeze Dance (1P/2P), Air Music Band (1P/2P), Yummy Chomp (1P/2P), Balloon Rally / Keep-Up / Pass Present, Magic High-Five, Bubble Wash, Twin Peekaboo, Row the Boat, Silly Hat Stack, Butterfly Meadow, Reach Fireworks, and Star Catchers.
- **Toddler-Safe Navigation & Parent UX**:
  - **Quick Picks Shelf**: 1-tap access to pinned **Favorites (`最愛`)**, **Recent (`最近玩過`)**, and daily-rotating **Today's Picks (`今日推介`)**, plus a **Shared 20-Star Twin Goal** celebration bar.
  - **Clear Sensor Badges & Pre-Screen**: Standard `👆` / `📷` / `🎤` / `👥` / `👭` legend and an on-device privacy pre-screen before camera/mic games (with one-tap fallback to No-Camera games).
  - **Parent Gate**: Addition check (`4..9 + 4..9`) guarding Parent Settings (in the fixed top bar) and Album photo deletion.
  - **Lazy-Loaded Route Chunks**: Game modules and MediaPipe vision bundles load on demand so the homepage stays fast on mobile Wi-Fi.
- **Local Camera, Voice Studios & Persistence (100% Private)**: Selfies, album photos, avatar, and custom voice recordings stay locally in `IndexedDB` and `localStorage` (never uploaded).

---

## Local Development

```powershell
cd C:\dev\workspace\little-star-play
npm install
npm run dev
```

To run the Vitest smoke & unit test suite:

```powershell
npm test
```

To run a production type-check & build locally:

```powershell
npm run build
npm run preview
```

To regenerate Cantonese & English MP3 audio clips after editing `src/i18n/translations.ts`:

```powershell
npm run generate-audio
```

> **Windows Compatibility Note:** `package.json` uses npm `overrides` for `@rollup/wasm-node` and `esbuild-wasm` alongside pure-JS Tailwind CSS v3 so local builds work even on Windows machines with Application Control (WDAC) policies that block native `.node`/`.exe` binaries.

---

## CI / CD & Auto-Deployment (GitHub Actions → Vercel)

Every push to the `main` branch automatically triggers [`.github/workflows/deploy-vercel.yml`](.github/workflows/deploy-vercel.yml), which:
1. Checks out the repository and sets up Node.js 22.
2. Runs `npm ci` and `npm run build` (`tsc -b && vite build`).
3. Pulls Vercel production project settings (`vercel pull --yes --environment=production`).
4. Builds prebuilt artifacts (`vercel build --prod`) and deploys directly to **https://little-star-play.vercel.app** (`vercel deploy --prebuilt --prod`).

You can also trigger a manual redeploy anytime from **GitHub Actions → Deploy to Vercel Production → Run workflow**.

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

```powershell
gh secret set VERCEL_TOKEN --repo raytong82/little-star-play
gh secret list --repo raytong82/little-star-play
```

### Manual Vercel Deployment (Fallback)

```powershell
cd C:\dev\workspace\little-star-play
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
