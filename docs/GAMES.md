# Little Star Play — Complete Games Reference (56 Catalog Games / 65 Components)

This guide documents every game in **Little Star Play (`小星星樂園`)**, including its updated bilingual names, unique emoji badge, custom SVG preview thumbnail (`src/components/GameThumbnail.tsx`), sensors, modes, gameplay mechanics, configurable Parent Settings, and source files.

For overall architecture see [ARCHITECTURE.md](ARCHITECTURE.md).

---

## 1. Flagship 2-Girl Turn-Taking & Sharing Suite (`輪流分享 · No Camera`)

| `GameId` | Icon | Cantonese (`yue`) | English (`en`) | Modes | Sensors | Mechanics & Settings | Source |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `queueslide` | 🛝 | 排隊滑梯樂園 | Queue & Slide | 2P Turns | None (Touch) | Rotating 1st/2nd queue across Slide, Ice Cream Truck, and Carousel with a Cheer button for the waiting sister (`粉紅禧禧` / `黃色悅悅`). | `src/games/twin/QueueSlideGame.tsx` |
| `sharepicnic` | 🧺 | 齊齊分點心 | Share Picnic | 2P Turns | None (Touch) | Drag/tap treats fairly onto Pink's and Yellow's plates and celebrate together. | `src/games/twin/SharePicnicGame.tsx` |
| `twinstars` | 🌟 | 齊齊搵星星 | Twin Star Quest | `turns` (default) / `coop` | None (Touch) | Collect 10 shared stars across animal, shape, and color mini-challenges either taking turns or side-by-side co-op. | `src/games/twin/TwinStarsGame.tsx` |
| `decorate` | 🎄 | 輪流裝飾樂園 | Decorate Together | Themes enabled in settings | None (Touch) | Drag & drop 7 ornaments + 1 crown topper taking turns between Pink and Yellow, then open Selfie Booth with the exact decorated creation. **Settings (General tab):** Toggle themes (`xmas_tree` ON by default; `birthday_cake` & `lantern` OFF by default) and ornament choices (`2–8`, default `4`). | `src/games/twin/DecorateTurnGame.tsx`, `src/data/decorateThemes.ts`, `src/components/DecoratedItemArt.tsx` |
| `pizzachef` | 🍕 | 齊齊整薄餅 | Twin Pizza Chef | 2P Turns | None (Touch) | 4-stage cooperative pizza making: Pink spreads sauce, Yellow sprinkles cheese, alternate 6 toppings, bake in the oven, and share 2 slices each! | `src/games/twin/PizzaChefGame.tsx` |
| `icecream` | 🍨 | 齊齊整雪糕 | Twin Ice Cream Shop | `turns` (default) / `1p` | None (Touch) | 5-step cooperative dessert builder (`cone → scoop1 → scoop2 → topping → serve`, 3 cones per round) with live SVG cone stack, 3 cones/cups, 6 flavors, 5 toppings, and Pink/Yellow turn alternation. | `src/games/twin/IceCreamShopGame.tsx` |

---

## 2. Core Touch Learning & Play (`唔使鏡頭 · No Camera`)

All 5 classic quizzes plus `Memory Match`, `Spot the Diff`, `Tidy-Up Helper`, and `Weather Wardrobe` support **1P** (`1p`) and **2-Girl Turn-Taking** (`turns`) modes and include gentle `"再試下啦！"` retry feedback.

| `GameId` | Icon | Cantonese (`yue`) | English (`en`) | Modes | Sensors | Mechanics & Settings | Source |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `numbers` | 🔢 | 開心數數字 | Count & Learn | `1p` / `turns` | None (Touch) | Tap-to-count cute objects; generates 3 unique choices strictly within ±2 of the target (`makeNumberRound`). | `src/games/NumbersGame.tsx` |
| `colors` | 🎨 | 彩虹認顏色 | Color Match | `1p` / `turns` | None (Touch) | Color recognition quiz that avoids confusable pairs on early rounds (`CONFUSABLE_COLOR_PAIRS`). | `src/games/ColorsGame.tsx` |
| `shapes` | 🔷 | 形狀配對樂 | Shape Match | `1p` / `turns` | None (Touch) | Identify circles, squares, triangles, stars, hearts, and more with bilingual spoken prompts. | `src/games/ShapesGame.tsx` |
| `comparison` | 🐘 | 大小比一比 | Big & Small | `1p` / `turns` | None (Touch) | Compare big/small and visual size differences with friendly animals and objects. | `src/games/ComparisonGame.tsx` |
| `animals` | 🐶 | 聽聲認動物 | Animal Sounds | `1p` / `turns` | None (Touch) | Match 8 distinct, normalized real animal sounds (Cat, Dog, Duck, Cow, Lion, Pig, Sheep, Chick in `public/audio/animals/`) and visual clues to the right animal, with cancellation-safe round transitions. | `src/games/AnimalsGame.tsx` |
| `butterfly` | 🖍️ | 開心填色畫 | Coloring Studio | 1P Creative | None (Touch) | Tap-to-fill coloring canvas with **10 scenes** (Butterfly, Balloon, Rocket, Finny, Mimi, Pip, Dino, Unicorn, Fire Truck, Castle), **`✨` Rainbow/Glitter swatch** (`url(#coloring-rainbow-grad)`), **Save to Photo Album** (`savePhoto` in `IndexedDB`), and celebratory fly/bounce animation. | `src/games/ButterflyColorGame.tsx` |
| `party` | 🌈 | 彩虹泡泡派對 | Rainbow Bubbles | 1P Multi-Touch | None (Touch) | Fullscreen multi-touch bubble popping & rainbow finger trails. **Setting (Gameplay tab):** Countdown timer (`10–60s`, default `20s`). | `src/games/MultiTouchParty.tsx` |
| `memory` | 🃏 | 翻牌記憶配對 | Memory Match | `1p` / `turns` | None (Touch) | Flip cards to match pairs with optional initial preview peek and sibling `TurnTakingBar` alternation in `turns` mode. **Settings (Gameplay tab):** Pair count (`2–8`, default `3`) and preview time (`0–10s`). | `src/games/MemoryGame.tsx` |
| `whack` | 🐹 | 歡樂打地鼠 | Whack-a-Mole | `1p` / `2p` Multi-Touch | None (Touch) | Tap smiling critters popping from meadow mounds (`10` hits 1P / `16` hits 2P split meadow with Pink & Yellow halves). **Setting (Gameplay tab):** Show duration (`1–8s`, default `3s`). | `src/games/WhackAMoleGame.tsx` |
| `bugswat` | 🦟 | 拍拍飛蚊大作戰 | Swat & Buzz | 1P / 2P Multi-Touch | None (Touch) | Swat 3 flying cartoon critters (`10` hits to win) with dizzy stars, `"啪！"` pop burst, 6 switchable targets (Mosquito, Fly, Bee, Mini UFO, Silly Ghost, Cheeky Bat), and 3 speeds (`🐌`/`🐢`/`🐥`). | `src/games/BugSwatGame.tsx` |
| `frogtongue` | 🐸 | 青蛙捉蟲蟲 | Frog Tongue Snap | `1p` / `2p` Multi-Touch | None (Touch) | Smiling frog (or Pink & Yellow twin frogs in 2P) shoots an elastic pink tongue (`playFrogSlurp`) at 6 switchable target packs (`🪰`/`🦋`/`🐝`/`🍓`/`✨`/`🍩`) with 3 speed/lily-pad rest difficulties (`🐌` Slow · Rests, `🐢` Med · Pauses, `🐥` Fast · Non-Stop); `10` catches per round. | `src/games/FrogTongueGame.tsx` |
| `spotdiff` | 🔍 | 眼明手快搵唔同 | Spot the Diff | `1p` / `turns` | None (Touch) | Compare side-by-side scenes to tap the difference before time runs out, with sibling `TurnTakingBar` alternation in `turns` mode. **Setting (Gameplay tab):** Countdown timer (`15–90s`). | `src/games/SpotDiffGame.tsx` |
| `fingertrace` | ✏️ | 魔法手指畫線 | Magic Finger Trace | `1p` / `turns` | None (Touch) | Trace or tap glowing dotted paths (Road, Ocean Wave, Sun Circle, Triangle, Heart, Star) to build pre-writing motor skills. | `src/games/FingerTraceGame.tsx` |
| `twinpuzzle` | 🧩 | 齊齊砌拼圖 | Twin Puzzle | `1p` / `turns` | None (Touch) | 6 chunky SVG puzzles with **pointer drag & drop** (floating preview lifted on touch, generous snap pad) and **3 configurable difficulty levels**: Easy `2×2` (4 pcs + guide + numbers), Med `3×2` (6 pcs + faint guide), Hard `3×3` (9 pcs, no guide). Switchable in-game & saved in **Parent Settings → Gameplay**. | `src/games/TwinPuzzleGame.tsx` |
| `sorttrain` | 🚂 | 分類小火車 | Sorting Train | `1p` / `turns` | None (Touch) | 4 themed sorting rounds (Fruits vs Animals, Sea vs Sky, Clothes vs Toys, Food vs Vehicles) loading items into matching train cars. | `src/games/SortTrainGame.tsx` |
| `rhythmband` | 🥁 | 動物小樂隊 | Animal Rhythm Band | `1p` / `2p` Multi-Touch | None (Touch) | 5 Web Audio instruments (Drum, Piano, Xylo, Shaker, Bell) powered by `getSharedAudioContext()`. Includes **Free Jam** (milestone star every 12 taps), **Follow Glow** (3 songs, 8 beats each), and **2P split stage** for simultaneous jamming. | `src/games/RhythmBandGame.tsx` |
| `tidyup` | 🧸 | 執玩具小幫手 | Tidy-Up Helper | `1p` / `turns` | None (Touch) | Illustrated **Living Room scene** with **strict drag-and-drop** (+28px snap pad) sorting 8 floor items into 4 furniture spots (`📚` Bookshelf, `📦` Toy Box, `🥣` Coffee Table Fruit Bowl, `🧺` Laundry Basket). Tapping without dragging wiggles the item and glows the right furniture; includes bilingual furniture cheers and optional sibling turns. | `src/games/TidyUpGame.tsx` |
| `weatherdress` | 🌦️ | 天氣小衣櫃 | Weather Wardrobe | `1p` / `turns` | None (Touch) | **Hong Kong edition** across 3 days (**`☀️` Hot `32°C`**, **`🧥` Cold `12°C`**, **`🌧️` Rainy `22°C`**). Dress a layered **SVG virtual girl** step by step (**Top → Bottom → Shoes → Accessory**, 3 custom SVG choices per step) with bilingual audio coaching, weather-appropriate clothing praise, and gentle hints. | `src/games/WeatherWardrobeGame.tsx` |

---

## 3. Speech, Language & Songs (`言語兒歌`)

| `GameId` | Icon | Cantonese (`yue`) | English (`en`) | Modes | Sensors | Mechanics & Settings | Source |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `talkplace` | 🗣️ | 聽指令擺一擺 | Listen & Place | 1P Touch | None (Touch) | Receptive language game composing Cantonese/English instructions (`public/audio/speech-tokens/` + custom parent recordings) to place items on recipients. **Settings (Audio & Cards tab):** Skip Stage 1 intro demo toggle + Speech Voice Studio. | `src/games/TalkPlaceGame.tsx`, `src/games/talkPlaceLayout.ts`, `src/data/speechGameData.ts` |
| `soundcards` | 🔊 | 我的聲音卡片 | Sound Cards | 1P Touch | None (Touch) | Tap custom photo/voice cards saved locally in `IndexedDB`. **Setting (Audio & Cards tab):** Embedded `SoundCardManagerPanel` for adding/deleting cards plus **single-file `.json` Export/Import** (merge mode, skips duplicate IDs, notes WebM iOS compatibility). | `src/games/SoundCardsGame.tsx`, `src/games/soundCardsLayout.ts` |
| `singalong` | 🎤 | 齊齊唱兒歌 | Sing Along | 1P Song | `mic` (+ tap fallback) | Sing Cantonese nursery rhymes with tempo-synced accompaniment & vocal playback (`computeSyncedPlayback` on `loadedmetadata`), shortened `"到你唱喇！"` / `"Your turn to sing!"` cue (`sing_your_turn`), AEC-enabled early-singing voice barge-in + 1-tap `"即刻唱！"` / `"Sing Now!"` skip button, and real-time mic feedback (`singingVerifier.ts`). **Setting (Audio & Cards tab):** Sing-Along Voice Studio (`public/audio/songs/` + custom recordings). | `src/games/SingAlongGame.tsx`, `src/data/songs.ts` |
| `voiceecho` | 🦜 | 學動物講嘢 | Silly Voice Echo | 1P Mission / Endless | `mic` | Tap the **big animal buddy directly** to record up to `8s` (stops voice prompt before recording) and tap again to stop & play back pitch-shifted across **6 buddies** (`parrot` `1.42×`, `bear` `0.78×`, `cat` `1.28×`, `dog` `1.18×`, `frog` `0.86×`, `robot` `1.35×`). Replay funny/original voice, save to local `IndexedDB` **Memories** (`voiceEchoDb.ts`), download iOS-safe original or funny **16-bit PCM `.wav`**, and delete with inline confirm. | `src/games/VoiceEchoGame.tsx`, `src/storage/voiceEchoDb.ts` |
| `magicblow` | 🌬️ | 吹吹大叫魔法 | Blow & Shout | `1p` (mic) / `2p` (mic+cam) | `mic` (`1p`); `camera` + `mic` (`2p`) | **1P:** Easy toddler-tuned mic blowing/roaring with vivid wind streams, sparkles, balloon glow, and fiery lion shockwaves. **2P (`ShoutRocketGame`):** Easier, faster rocket boosting via shouting, waving, or tap-boost (`🔥`) with animated multi-layer thruster flames, fiery exhaust sparks, speed streaks, and glowing fuel gauge (including during blast-off!). | `src/games/MagicBlowGame.tsx`, `src/games/twin/ShoutRocketGame.tsx` |

---

## 4. Single-Player Camera Games (`單人鏡頭 · 100% On-Device`)

All camera games launch directly (whole-site browser permission, no extra in-app popup), respect **AR Object Visibility (Opacity)** under **Parent Settings → General**, and automatically release their camera stream when paused so Selfie Booth can open cleanly afterward.

| `GameId` | Icon | Cantonese (`yue`) | English (`en`) | Sensors & ML | Mechanics | Source |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `brushteeth` | 🪥 | 閃亮刷牙鏡 | Brush & Shine | `camera` + optional `FaceLandmarker` | Interactive toothpaste/rinse play tab + live AR mirror timer with sparkles and floating bubbles. Camera releases on pause/completion. | `src/games/BrushTeethGame.tsx` |
| `fingermatch` | ✌️ | 數手指配對 | Finger Count | `camera` + `HandLandmarker` (`fingerMatcher.ts`) | Show the matching number of raised fingers to the camera inside `CameraMatchStage`. | `src/games/FingerMatchGame.tsx` |
| `posematch` | 🤸 | 跟住做動作 | Copy the Pose | `camera` + `PoseLandmarker` (`poseMatcher.ts`) | Copy fun full/upper-body poses shown by `PoseCharacterSvg`. | `src/games/PoseMatchGame.tsx` |
| `airbubbles` | 🫧 | 揮手篤泡泡 | Wave & Pop | `camera` + `HandLandmarker` | Wave hands in front of the camera to pop AR bubbles rendered in `FullCameraCanvasStage`. | `src/games/AirBubblesGame.tsx` |
| `colorhunt` | 📸 | 鏡頭尋色寶 | Color Hunt | `camera` + HSV/RGB reticle (`colorMatcher.ts`) | Point the camera circle at real-world objects matching the target color (no ML model required). | `src/games/ColorHuntGame.tsx` |

---

## 5. Dual 1P / 2P Camera Games (`單人鏡頭` & `雙人玩`)

| `GameId` | Icon | Cantonese (`yue`) | English (`en`) | Modes | Sensors & ML | Mechanics | Source |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `facematch` | 😄 | 百變鬼馬表情 | Silly Faces | `1p` / `2p` | `camera` + `FaceLandmarker` (`faceMatcher.ts`) | **1P:** Match silly expressions (`FaceCharacterSvg`). **2P (`FaceTwinsGame`):** Side-by-side twin expression matching! | `src/games/FaceMatchGame.tsx`, `src/games/twin/FaceTwinsGame.tsx` |
| `armasks` | 🎭 | 百變魔法面具 | Silly AR Masks | `1p` / `2-4p` (default) | `camera` + `FaceLandmarker` (`numFaces: 4`) | **12 live face-anchored masks** (`dragon`, `lion`, `frog`, `bunny`, `glasses`, `crown`, `unicorn`, `panda`, `dino`, `cat`, `shark`, `robot`) in a scrollable bottom dock. **Same Team / Mix Squad** (tap a face or `🎲` to swap), **Endless** (default, milestone star every 15 moves) or **Mission** (`16` solo / `24` group), quick `📷` photo button, 3 sensitivity/cooldown tiers (`🐌`/`🐢`/`🐥`). | `src/games/twin/ArMasksGame.tsx` |
| `careerplay` | 🩺 | 小小職業變身 | Little Career Heroes | `1p` / `2-4p` (default) | `camera` + `FaceLandmarker` (`numFaces: 4`) | Live AR occupation dress-up (**14 roles**: Doctor, Firefighter, Police, Chef, Astronaut, Pilot, Superhero, Wizard, Pirate, Royal, Pop Star, Builder, Diver, Artist) in a scrollable bottom costume dock. **Same Team / Mix Squad** (tap a face or `🎲` to swap roles), **Endless Play** (default, live milestone star every 15 props) or **Mission Mode** (20 solo / 28 group), quick `📷` photo button, bilingual spoken role announcements, 4 perimeter props, and 3 sensitivity tiers (`🐌`/`🐢`/`🐥`). | `src/games/twin/CareerPlayGame.tsx` |
| `headboop` | 🎉 | 頭頂氣球派對 | Head-Boop Party | `1p` / `2-4p` (default) | `camera` + `FaceLandmarker` (`numFaces: 4`, + tap fallback) | Colorful forehead headband bumpers keep floating balloons airborne across **5 themes** (`party`, `hearts`, `stars`, `bubbles`, `sports`). Soft floor re-float (never penalizes toddlers), **Endless** (default, milestone star every 15 boops) or **Mission** (`18` solo / `24` group), quick `📷` photo button, and tap fallback. | `src/games/twin/HeadBoopGame.tsx` |
| `freezedance` | 🚦 | 紅綠燈跳舞 | Freeze Dance | `1p` / `2p` | `camera` + `PoseLandmarker` | **1P:** Dance on green light, freeze on red light. **2P (`WiggleFreezeGame`):** Twin wiggle-and-freeze party! | `src/games/FreezeDanceGame.tsx`, `src/games/twin/WiggleFreezeGame.tsx` |
| `airxylophone` | 🎹 | 空中音樂樂隊 | Air Music Band | `1p` / `2p` | `camera` + `HandLandmarker` | **1P:** Wave over rainbow xylophone bars (Free Play / Song Mode). **2P (`DuetBandGame`):** Play duet bells, drums & piano (`GOAL 10` or Endless toggle)! | `src/games/AirXylophoneGame.tsx`, `src/games/twin/DuetBandGame.tsx` |
| `feedmascot` | 🍎 | 張開口食生果 | Open Wide Chomp | `1p` / `2p` | `camera` + `FaceLandmarker` | **1P:** Open mouth wide to chomp floating fruits. **2P (`TwinDinosGame`):** Hungry twin dinos chomp fruit together (`GOAL 12` or Endless toggle)! | `src/games/FeedMascotGame.tsx`, `src/games/twin/TwinDinosGame.tsx` |
| `flashlight` | 🔦 | 魔法電筒尋寶 | Magic Flashlight Hunt | `1p` / `2p` | `camera` + `HandLandmarker` (+ touch drag) | Cozy dark veil with radial spotlight cutouts on hands or touch pointers; dwell ~0.55s to reveal 6 hidden animals (Forest, Ocean, Space themes). | `src/games/twin/FlashlightHuntGame.tsx` |
| `nightflyers` | 🦇 | 夜間電筒捉飛飛 | Night Flyer Hunt | `1p` / `2p` | `camera` + `HandLandmarker` (+ touch drag) | Twilight spotlight hunt for 6 moving flying friends (`✨` Mix or `🦋`/`🦇`/`🐝`/`🦉`/`🧚`/`🛸`) with blinking eyes, sparkle trails, beam slowdown, and 3 combined speed/rest difficulties (`🐌` Slow · Rests, `🐢` Med · Pauses, `🐥` Fast · Non-Stop). | `src/games/twin/NightFlyersGame.tsx` |
| `peeklens` | 🪄 | 魔法透視鏡 | Magic Peek Lens | `1p` / `2p` | `camera` + `HandLandmarker` (+ touch drag) | Dual-world X-ray spotlight (`ctx.clip()`): look inside 8 containers (`🎁` Gifts, `🌳` Trees, `💎` Chests, `☁️` Clouds) to reveal 6 hidden friends with paw-print sneak trails and 3 difficulties (`🐌` Still · Easy, `🐢` Sneaks & Rests, `🐥` Super Sneaky). | `src/games/twin/PeekLensGame.tsx` |
| `airpinch` | 🦀 | 空中夾夾樂 | Air Pinch & Sort | `1p` / `2p` | `camera` + `HandLandmarker` pinch (+ quick hover / touch drag) | Forgiving pinch (`isHandPinching`), fast **0.14s** open-hand hover grab, **0.38s** drop grace + tracking re-latch, gentle drift, magnetic matching basket drop (6 items). | `src/games/twin/AirPinchGame.tsx` |

---

## 6. Two-Player High-Chair Camera Games (`雙人玩 · TwinShell`)

Built on `src/games/twin/twinKit.tsx` (`TwinShell`) with `SeatFitOverlay` calibration, optional `endlessMode` / `onEndlessToggle` (`♾️`/`🎯`), and `FullCameraCanvasStage`.

| `GameId` | Icon | Cantonese (`yue`) | English (`en`) | Modes | Sensors & ML | Mechanics | Source |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| `balloonpong` | 🎈 | 雙人拍氣球 | Balloon Rally | `pong` / `keepup` / `pass` | `camera` + `HandLandmarker` | **Pong:** Hit balloon back and forth (configurable object & speed). **Keep-Up (`KeepyUppyGame`):** Keep it floating together. **Pass (`PassPresentGame`):** Pass gifts between sisters (`GOAL 6`). | `src/games/BalloonPongGame.tsx`, `src/games/twin/KeepyUppyGame.tsx`, `src/games/twin/PassPresentGame.tsx` |
| `highfive` | 🙌 | 雙人魔法擊掌 | Magic High-Five | `2p` | `camera` + `HandLandmarker` | Meet glowing target pads together (`GOAL 10` or Endless toggle)! | `src/games/twin/HighFiveGame.tsx` |
| `bubblewash` | 🛁 | 齊齊沖泡泡涼 | Bubble Wash | `2p` | `camera` + `HandLandmarker` | Scrub away translucent foam/mud/snow together; the hidden surprise animal starts at **`opacity = 0`** and gradually fades in to **`1`** (`computeBubbleRevealOpacity`) as bubbles are washed away. | `src/games/twin/BubbleWashGame.tsx` |
| `twinpeekaboo` | 🙈 | 雙人躲貓貓 | Twin Peekaboo | `2p` | `camera` + `FaceLandmarker` / `HandLandmarker` | Hide and peek together (`GOAL 8`) to trigger playful `"Boo!"` surprises. | `src/games/twin/TwinPeekabooGame.tsx` |
| `rowboat` | 🚣 | 齊齊划艇仔 | Row the Boat | `2p` | `camera` + `HandLandmarker` / `PoseLandmarker` | Move hands in sync to row boats, trains, and planes across the screen. | `src/games/twin/RowBoatGame.tsx` |
| `hatstack` | 🍦 | 頭頂疊高高 | Silly Head Stack | `2p` | `camera` + `FaceLandmarker` | Balance ice-cream scoops, silly hats, and chicks on each twin's head (`GOAL 8` or Endless toggle). | `src/games/twin/SillyHatStackGame.tsx` |
| `butterflyland` | 🦋 | 捉蝴蝶花園 | Butterfly Garden | `catch` / `land` | `camera` + `HandLandmarker` | **Catch (`ButterflyCatchGame`):** Wave to catch butterflies (`GOAL 18` or Endless toggle). **Land (`ButterflyLandingGame`):** Hold hands still so butterflies gently land! | `src/games/twin/ButterflyCatchGame.tsx`, `src/games/twin/ButterflyLandingGame.tsx` |
| `reachfireworks` | 🎆 | 舉手放煙花 | Reach Fireworks | `2p` | `camera` + `HandLandmarker` | Reach up high to ignite dazzling sky fireworks bursts together (`GOAL 18` or Endless toggle). | `src/games/twin/ReachFireworksGame.tsx` |
| `catchstars` | 🌠 | 空中接星星 | Star Catchers | `hands` / `tilt` | `camera` + `HandLandmarker` / `FaceLandmarker` | **Hands (`CatchStarsGame`):** Catch falling stars with hands. **Tilt (`TiltFlyGame`):** Tilt heads left/right to fly through stars! | `src/games/twin/CatchStarsGame.tsx`, `src/games/twin/TiltFlyGame.tsx` |
| `rainbowbridge` | 🌉 | 雙人彩虹橋 | Twin Rainbow Bridge | `2p` | `camera` + `HandLandmarker` (+ touch drag) | Both sides hold hands up (or touch both sides) to illuminate a 6-band rainbow bridge so 6 cute animals bounce across! | `src/games/twin/RainbowBridgeGame.tsx` |
| `umbrella` | ☂️ | 雙人擔遮避雨 | Twin Umbrella Rescue | `2p` | `camera` + `HandLandmarker` (+ touch drag) | Move left & right umbrellas to deflect raindrops away from baby pets and catch 8 falling golden stars together. | `src/games/twin/UmbrellaRescueGame.tsx` |

---

## 7. Extensible Data Modules (`src/data/`)

- **`src/data/gameCatalog.ts`**: Single source of truth for all 56 `GameCardDef` entries, unique emojis, gradients, `sensors`, `players`, `categories`, `CATEGORY_TABS`, `getSensorBadgeText()`, and deterministic `getTodaysPicks()`.
- **`src/data/decorateThemes.ts`**: Defines pluggable decorating themes (`xmas_tree`, `birthday_cake`, `lantern`) including spot coordinates, ornaments, toppers, selfie ribbons, and sticker palettes.
- **`src/data/songs.ts`**: Nursery rhyme lyrics, notes, timings, and Cantonese audio clip references for `SingAlongGame`.
- **`src/data/speechGameData.ts`**: Composable vocabulary items, recipients, and stage definitions for `TalkPlaceGame`.
