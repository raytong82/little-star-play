# Little Star Play (小星星樂園) ⭐

- **Live App (Production HTTPS):** https://little-star-play.vercel.app
- **GitHub Repository:** https://github.com/raytong82/little-star-play
- **GitHub Actions CI/CD:** https://github.com/raytong82/little-star-play/actions
- **Vercel Dashboard:** https://vercel.com/raytong82-2221/little-star-play

A joyful, bilingual (**Cantonese 廣東話 & English**) educational web app built for 3-year-olds. Works on mobile, tablet, and desktop with multi-touch play, original cartoon mascots, natural spoken audio, local selfie camera fun, accidental-exit protection, and browser-cached progress.

---

## Features
- **Instant Bilingual Switching (`廣東話` / `EN`)**: Switch languages at any moment—even mid-game—and the active prompt immediately replays in the selected language.
- **Pre-Generated Friendly Voice Audio**: 164 bundled MP3 clips (`zh-HK-HiuMaanNeural` for Cantonese + `en-US-AnaNeural` for English) plus Web Audio sound effects and automatic Web Speech API fallback.
- **3 Original Cartoon Mascots**: Finny (小鯊魚芬尼), Mimi (米米兔), and Pip (星星狐皮皮).
- **7 Toddler-Friendly Modules**:
  1. **Numbers (數數字)** — tap to count 1–8 aloud, pick the matching number, and count 1-by-1 with audio at the end of each round.
  2. **Colors (認顏色)** — pop glossy balloons matching the spoken color (wrong taps speak the chosen color aloud).
  3. **Shapes (認形狀)** — match circle, square, triangle, star, and heart silhouettes.
  4. **Comparison (比一比)** — big/small, more/less, tall/short, long/short.
  5. **Animals (動物朋友)** — explore mode (names + sounds) and quiz mode.
  6. **Butterfly Coloring (蝴蝶填色)** — pick colors, tap or swipe to paint the butterfly's wings, then tap **Done! Fly!** to watch it flap and fly away.
  7. **Multi-Touch Rainbow Party (彩虹派對)** — pop bubbles and draw rainbow trails with multiple fingers simultaneously.
- **Local Camera & Selfie Fun (100% Private)**: Take a selfie profile avatar and snap celebration photos with mascot frames & stickers saved locally in browser `IndexedDB` (never uploaded).
- **Accidental Quit / Back Protection**: In-app Home/Back button, browser Back (`popstate`), and tab close (`beforeunload`) always ask for confirmation.
- **Browser Cache Persistence**: Stars, language, mascot, avatar, and selfie album persist automatically across reloads.

---

## Local Development

```powershell
cd C:\dev\workspace\little-star-play
npm install
npm run dev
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
