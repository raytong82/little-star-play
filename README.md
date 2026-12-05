# Little Star Play (小星星樂園) ⭐

**Live App (HTTPS):** https://little-star-play.vercel.app

A joyful, bilingual (**Cantonese 廣東話 & English**) educational web app built for 3-year-olds. Works on mobile, tablet, and desktop with multi-touch play, original cartoon mascots, natural spoken audio, local selfie camera fun, accidental-exit protection, and browser-cached progress.

## Features
- **Instant Bilingual Switching (`廣東話` / `EN`)**: Switch languages at any moment—even mid-game—and the active prompt immediately replays in the selected language.
- **Pre-Generated Friendly Voice Audio**: 144 bundled MP3 clips (`zh-HK-HiuMaanNeural` for Cantonese + `en-US-AnaNeural` for English) plus Web Audio sound effects and automatic Web Speech API fallback.
- **3 Original Cartoon Mascots**: Finny (小鯊魚芬尼), Mimi (米米兔), and Pip (星星狐皮皮).
- **6 Toddler-Friendly Modules**:
  1. **Numbers (數數字)** — tap to count 1–8 aloud and pick the matching number.
  2. **Colors (認顏色)** — pop glossy balloons matching the spoken color.
  3. **Shapes (認形狀)** — match circle, square, triangle, star, and heart silhouettes.
  4. **Comparison (比一比)** — big/small, more/less, tall/short, long/short.
  5. **Animals (動物朋友)** — explore mode (names + sounds) and quiz mode.
  6. **Multi-Touch Rainbow Party (彩虹派對)** — pop bubbles and draw rainbow trails with multiple fingers simultaneously.
- **Local Camera & Selfie Fun (100% Private)**: Take a selfie profile avatar and snap celebration photos with mascot frames & stickers saved locally in browser `IndexedDB` (never uploaded).
- **Accidental Quit / Back Protection**: In-app Home/Back button, browser Back (`popstate`), and tab close (`beforeunload`) always ask for confirmation.
- **Browser Cache Persistence**: Stars, language, mascot, avatar, and selfie album persist automatically across reloads.

## Local Development

```powershell
cd C:\dev\workspace\little-star-play
npm install
npm run dev
```

To regenerate Cantonese & English MP3 audio clips after editing `src/i18n/translations.ts`:

```powershell
npm run generate-audio
```

## Deploy to Vercel (Free HTTPS)

HTTPS is required for mobile/tablet camera access. Deploy directly with Vercel CLI:

```powershell
cd C:\dev\workspace\little-star-play
npx vercel login
npx vercel --prod
```

## Add to Home Screen (iPad / iPhone / Android)
1. Open the live `https://*.vercel.app` link in **Safari** (iOS/iPadOS) or **Chrome** (Android).
2. Tap **Share → Add to Home Screen** (iOS) or **Menu → Add to Home screen / Install app** (Android).
3. Launch from the home screen for a full-screen, distraction-free toddler experience!
