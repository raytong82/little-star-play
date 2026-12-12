# 言語學習新遊戲實作計劃與進度追蹤：聽指令 · 擺一擺 (Talk & Place) 🗣️

> **目標**：幫助小朋友練習**言語理解（多詞指令 / Information Carrying Words）**與**表達模仿**。透過「第一階段：角色動畫示範 → 第二階段：玩家聽指令觸控完成任務」互動流程，配搭**積木式語音拼接引擎**（一個括號 = 一段獨立語音）與**家長／治療師自訂錄音室**，並採用高度可擴展的資料驅動架構。

---

## 核心設計架構

- **兩階段互動玩法**：
  1. **示範階段（Model Demo）**：播放示範指令，例如 `（小雞）（擺）（蘋果）（去）（你）（碟）（上面）`，動畫展示小雞將蘋果放到玩家的碟上（玩家「你」會顯示自拍頭像或吉祥物）。
  2. **任務階段（Interactive Turn）**：播放任務指令，例如 `（你）（擺）（橙）（去）（小狗）（碟）（上面）`，下方展示候選物件（預設 3 款）、上方展示候選角色及容器（預設 3 位），玩家可透過**手指拖放（Drag & Drop）**或**兩下點選（先點物件 → 再點角色容器）**完成答案。
- **積木式語音拼接 + 自訂真人錄音**：
  - 每個詞彙為獨立語音 Token（共 46 個，按語言各自精選 45 個詞彙：角色包含 `you`/`your` + 12 位動物／童趣角色、24 款物件、4 款容器及 `put`/`to`/`on_top`/`inside` 語法詞彙）。
  - 支援英語所有格與容器自然介詞配對：`plate`/`box` 配 `on`（粵語「上面」），`bowl`/`basket` 配 `in`（粵語「入面」）；英語示範自動用 `(your)`（如 `(Chick) (put) (apple) (on) (your) (plate)` / `(in) (your) (bowl)`），任務則用 `(You)` 作主語。
  - 預設使用模擬人聲 MP3（`zh-HK-HiuMaanNeural` / `en-US-AnaNeural`），並使用 Web Audio API 自動裁剪頭尾靜音及低延遲排程拼接。
  - 可於設定或遊戲內錄音室隨時錄製真人聲覆蓋任何詞彙，儲存在本機 `IndexedDB`（重開保留、永不上傳），未錄製的詞彙自動沿用預設模擬人聲。
- **多元化主題與角色**：
  - **12 位角色 + 「你」**：小雞 🐥、小狗 🐶、小貓 🐱、兔仔 🐰、熊仔 🐻、熊貓 🐼、小鴨 🦆、馬騮仔 🐒、青蛙 🐸、大象 🐘、恐龍 🦕、機械人 🤖。
  - **4 大主題 × 6 款物件（共 24 款）**：生果（蘋果、橙、士多啤梨、香蕉、西瓜、提子）、茶點（蛋糕、曲奇、麵包、雪糕、牛奶、糖果）、玩具（波波、車仔、熊啤啤、積木、氣球、星星）、日常用品（水杯、匙羹、圖書、蠟筆、牙刷、帽仔）。
  - **4 款容器**：碟 🍽️（上面/`on`）、碗 🥣（入面/`in`）、籃 🧺（入面/`in`）、盒 📦（上面/`on`）。
- **新遊戲類別**：於主頁新增 **`🗣️ 言語學習` (`speech`)** 分類分頁。

---

## 分階段進度追蹤 (Progress Tracker)

### Phase 1：可擴展資料模型與句式引擎 (`src/data/speechGameData.ts`)
- [x] 定義 `SpeechToken`、`SpeechCharacter`、`SpeechObject`、`SpeechContainer`、`SpeechSentenceTemplate` 與 `SpeechRound` 介面
- [x] 建立角色（`you`、`your` + 12 位動物／童趣角色）、4 大主題共 24 款物件、4 款容器（連 `on`/`in` 介詞屬性）與語法詞彙（共 46 個語音 Token，粵英各 45 個）
- [x] 建立可擴展句式模板 `DEFAULT_PUT_TEMPLATE` 與 `buildDemoTokens` / `buildTaskTokens`（支援英語 `(your)` 及容器對應介詞 `on`/`in` 與粵語 `上面`/`入面`）
- [x] 實作 `generateSpeechRound`（支援主題篩選、2/3/4 選項難度、確保候選無重複且任務與示範目標錯開）

### Phase 2：積木式語音拼接引擎與預設模擬人聲
- [x] 建立 `scripts/generate-speech-tokens.mjs` 並在 `package.json` 加入 `generate-speech-tokens` 指令
- [x] 生成 46 個粵語 + 46 個英語預設語音 MP3（共 92 個）至 `public/audio/speech-tokens/{yue,en}/`
- [x] 建立 `src/storage/speechVoiceDb.ts`（`IndexedDB` 本機儲存自訂錄音 `Blob` 與清除支援）
- [x] 建立 `src/audio/speechTokenPlayer.ts`（頭尾靜音裁剪 `trimSilenceSamples`、Web Audio 低延遲連續排程、正常/慢速語速、`onTokenIndex` 高亮同步及降級播放保障）

### Phase 3：自訂語音錄音室 (`src/components/SpeechVoiceRecorderModal.tsx`)
- [x] 建立獨立錄音室彈窗（支援廣東話／英文切換、按語言顯示對應詞彙分頁）
- [x] 支援每個詞彙即時錄音（`MediaRecorder` 跨瀏覽器格式自動適配、3.5 秒自動停止保護）、試聽及單詞還原預設
- [x] 提供「🔊 試聽組合例句」即時試聽自訂錄音與模擬人聲混搭效果，以及「還原全部預設語音」確認重設

### Phase 4：新遊戲主介面 (`src/games/TalkPlaceGame.tsx`)
- [x] 頂部控制列：主題切換（生果／茶點／玩具／日常／混合）、難度（2/3/4 選 1）、語速（正常／慢速）、詞彙顯示開關與錄音室快捷鍵
- [x] 第一階段（示範階段）：逐詞高亮播放示範指令，觸發角色將物件搬到玩家容器的動畫
- [x] 第二階段（互動階段）：播放任務指令，支援手指拖放（Drag & Drop）與兩下點選（Two-Tap）雙重觸控操作；優化 Level 4（4 選項）響應式排版，確保手機直向／橫向、平板及桌面螢幕皆可同屏完整顯示所有角色容器與物件
- [x] 答錯溫和提示（懸浮不移位）與 2 次失誤引導發光，答對慶祝動畫與 5 題完成獎勵（`RoundCompleteOverlay`）

### Phase 5：新增遊戲類別與主程式整合
- [x] 更新 `src/storage/progressStore.ts`（新增 `'talkplace'` 至 `GameId`）
- [x] 更新 `src/i18n/translations.ts`（新增雙語介面文字及 `talkplace_intro` 語音並生成 MP3）
- [x] 更新 `src/pages/HomeScreen.tsx`（新增 `'speech'` 類別分頁與 `talkplace` 遊戲卡片）
- [x] 更新 `src/components/ParentSettingsModal.tsx` 與 `src/App.tsx`（接入錄音室入口、遊戲路由、離開停播與重設清除）

### Phase 6：生成語音、全面驗證與完成檢查
- [x] 驗證全部 92 個語音 Token MP3（46 粵 + 46 英）及 `talkplace_intro` MP3 完整存在
- [x] 執行 `npm run build` (`tsc -b && vite build`) 通過編譯檢查
- [x] 執行自動化單元測試驗證 `generateSpeechRound`、`getSpeechTokensForLanguage`、`on`/`in` 與 `(your)` 規則及 `trimSilenceSamples`
- [x] 啟動本地伺服器進行多解析度（`1280x720`、`1024x600`、`390x844`）瀏覽器端到端介面與互動測試

---

## 日後擴展指南 (Extensibility Guide)

所有詞彙與句式皆集中在 [`src/data/speechGameData.ts`](file:///home/antigravity/raytong82/little-star-play/src/data/speechGameData.ts) 與 `scripts/generate-speech-tokens.mjs`，擴展新玩法只需按以下步驟進行：

1. **新增角色／物件／主題／容器**：
   - 在 `SPEECH_CHARACTERS`、`SPEECH_OBJECTS` 或 `SPEECH_CONTAINERS` 陣列加入新項目，再執行 `npm run generate-speech-tokens` 即可自動生成對應粵英 MP3，錄音室亦會自動出現該詞彙。
2. **新增動詞或方位詞（如 `俾`、`餵`、`入面`、`下面`、`隔離`）**：
   - 在 `GRAMMAR_TOKENS` 加入新 Token，並於 `SpeechSentenceTemplate` 註冊新句式（例如 `[actorId, 'feed', objectId, 'to', recipientId]`）。
3. **進階多關鍵詞指令（顏色／大小修飾）**：
   - 新增修飾詞 Token（如 `big` / `small` / `red` / `blue`），於 `SpeechObject` 擴充可選屬性並更新 `buildTokens` 回傳 `['you', 'put', 'big', 'apple', ...]`。
4. **多步驟連續指令 & 角色互換表達練習**：
   - 將 `round.task` 擴充為 `steps[]` 序列即可支援兩步指令；加入「玩家做小老師講指令」模式時可復用現有 `MediaRecorder` 與 `SpeechRecognition` 模組。

---

## 驗證記錄 (Verification Log)

- **語音檔完整性檢查（`npm run generate-speech-tokens` + Node.js）**：已確認 `public/audio/speech-tokens/yue/`（46 個 `.mp3`）與 `public/audio/speech-tokens/en/`（46 個 `.mp3`，含新生成的 `your.mp3`、`inside.mp3` 及重新生成的 `on_top.mp3`、`to.mp3`）全部存在且檔案大於 500 bytes（`small: []`）；`public/audio/yue/talkplace_intro.mp3` 與 `public/audio/en/talkplace_intro.mp3` 亦完整存在。
- **編譯與打包檢查（`npm run build`）**：執行 `tsc -b && vite build` 通過，退出碼 `0`（轉換 1,716 個模組，產出 `dist/assets/index-Bz8_naNN.js`，耗時 14.58 秒）。
- **自動化單元測試（`scratch/verify_speech_game.mjs`）**：退出碼 `0`，驗證全部 46 個 `ALL_SPEECH_TOKENS`（粵語 45 個／英語 45 個）及 92+2 個 MP3、跨 5 種主題、2/3/4 選項數及 4 種容器（`plate`/`box` 配 `on_top`；`bowl`/`basket` 配 `inside`）的 60 回合測試（含 EN Demo 用 `(your)`、Task 用 `(You)`、粵語用 `（你）`）、`trimSilenceSamples` 邊界處理，以及 [`computeTalkPlaceStageLayout`](file:///home/antigravity/raytong82/little-star-play/src/games/talkPlaceLayout.ts) 於 7 種解析度（`1920x1080` 到 `375x667` / `844x390`）零溢出計算全部通過。
- **瀏覽器端到端多解析度與拖放測試（`vite preview` 於 `http://127.0.0.1:4173`）**：
  - **動態螢幕自適應實測（Level 4）**：
    - `1280x720`（`4×1`）：角色容器卡片 `303.75 × 236px`、物件卡片 `303.75 × 179px`，`overlaps=0`、`overflows=0`。
    - `1024x600`（`4×1`）：角色容器卡片 `242 × 171px`、物件卡片 `242 × 130px`，`overlaps=0`、`overflows=0`。
    - `768x1024`（`2×2` 直向平板）：角色容器卡片 `359 × 182px`、物件卡片 `359 × 137px`，`overlaps=0`、`overflows=0`。
    - `390x844`（`2×2` 直向手機）：角色容器卡片 `182.5 × 133px`、物件卡片 `182.5 × 101px`，`overlaps=0`、`overflows=0`。
  - **真實拖放操作（Drag & Drop）**：於 `1280x720` 實測拖曳 `橙` 至 `恐龍` 容器，成功觸發慶祝橫幅（`好叻呀！擺得啱晒！🎉`）並進入第 2 回合；全程 `0` 個未捕獲 JS / React 執行時錯誤及 `0` 失敗請求。
  - **英語所有格、容器介詞與錄音室驗證**：Round 1 Demo 顯示 `(Dino)(put)(watermelon)(on)(your)(plate)`、Task 顯示 `(You)(put)(banana)(on)(Robot)(plate)`；Round 2 顯示 `(Bear)(put)(orange)(on)(your)(box)`；Round 4 顯示 `(Elephant)(put)(strawberry)(in)(your)(basket)` 與 `(You)(put)(watermelon)(in)(Chick)(basket)`；錄音室粵英雙語均正確過濾至 `45` 個詞彙。



