export type Language = 'yue' | 'en';

export interface BilingualEntry {
  yue: string;
  en: string;
}

export const VOICE_CLIPS = {
  // General & Navigation
  welcome: {
    yue: '歡迎嚟到小星星樂園！揀一個遊戲一齊玩啦！',
    en: 'Welcome to Little Star Play! Pick a game to play!',
  },
  exit_confirm: {
    yue: '你想返去主頁嗎？',
    en: 'Do you want to go back home?',
  },
  stay_play: {
    yue: '繼續玩！',
    en: 'Keep playing!',
  },
  go_home: {
    yue: '返主頁',
    en: 'Go home',
  },
  great_1: {
    yue: '好叻呀！',
    en: 'Great job!',
  },
  great_2: {
    yue: '答啱喇！你好犀利呀！',
    en: 'You got it! Awesome!',
  },
  great_3: {
    yue: '嘩！好勁呀！',
    en: 'Yay! Amazing!',
  },
  try_again: {
    yue: '唔緊要，再試多次呀！',
    en: "That's okay, try again!",
  },
  round_complete: {
    yue: '嘩！你贏到星星喇！一齊影張開心自拍啦！',
    en: "Yay! You won stars! Let's take a fun selfie!",
  },
  say_cheese: {
    yue: '笑一個！三、二、一！',
    en: 'Say cheese! Three, two, one!',
  },
  photo_saved: {
    yue: '影好喇！好靚呀！',
    en: 'Photo saved! So cute!',
  },

  // Mascots
  mascot_finny: {
    yue: '你好！我係小鯊魚芬尼！',
    en: "Hi! I'm Finny the baby shark!",
  },
  mascot_mimi: {
    yue: '你好！我係米米兔！',
    en: "Hi! I'm Mimi the bunny!",
  },
  mascot_pip: {
    yue: '你好！我係星星狐皮皮！',
    en: "Hi! I'm Pip the star fox!",
  },

  // Numbers
  q_count: {
    yue: '數吓有幾多個？',
    en: "How many are there? Let's count!",
  },
  num_1: { yue: '一', en: 'One' },
  num_2: { yue: '二', en: 'Two' },
  num_3: { yue: '三', en: 'Three' },
  num_4: { yue: '四', en: 'Four' },
  num_5: { yue: '五', en: 'Five' },
  num_6: { yue: '六', en: 'Six' },
  num_7: { yue: '七', en: 'Seven' },
  num_8: { yue: '八', en: 'Eight' },
  num_9: { yue: '九', en: 'Nine' },
  num_10: { yue: '十', en: 'Ten' },

  // Colors
  color_red: { yue: '紅色', en: 'Red' },
  color_blue: { yue: '藍色', en: 'Blue' },
  color_yellow: { yue: '黃色', en: 'Yellow' },
  color_green: { yue: '綠色', en: 'Green' },
  color_orange: { yue: '橙色', en: 'Orange' },
  color_purple: { yue: '紫色', en: 'Purple' },
  color_pink: { yue: '粉紅色', en: 'Pink' },

  q_color_red: { yue: '搵出紅色！', en: 'Find red!' },
  q_color_blue: { yue: '搵出藍色！', en: 'Find blue!' },
  q_color_yellow: { yue: '搵出黃色！', en: 'Find yellow!' },
  q_color_green: { yue: '搵出綠色！', en: 'Find green!' },
  q_color_orange: { yue: '搵出橙色！', en: 'Find orange!' },
  q_color_purple: { yue: '搵出紫色！', en: 'Find purple!' },
  q_color_pink: { yue: '搵出粉紅色！', en: 'Find pink!' },

  // Shapes
  shape_circle: { yue: '圓形', en: 'Circle' },
  shape_square: { yue: '正方形', en: 'Square' },
  shape_triangle: { yue: '三角形', en: 'Triangle' },
  shape_star: { yue: '星形', en: 'Star' },
  shape_heart: { yue: '心形', en: 'Heart' },

  q_shape_circle: { yue: '搵出圓形！', en: 'Find the circle!' },
  q_shape_square: { yue: '搵出正方形！', en: 'Find the square!' },
  q_shape_triangle: { yue: '搵出三角形！', en: 'Find the triangle!' },
  q_shape_star: { yue: '搵出星形！', en: 'Find the star!' },
  q_shape_heart: { yue: '搵出心形！', en: 'Find the heart!' },

  // Comparisons
  q_bigger: { yue: '邊個大啲呀？', en: 'Which one is bigger?' },
  q_smaller: { yue: '邊個細啲呀？', en: 'Which one is smaller?' },
  q_more: { yue: '邊邊多啲呀？', en: 'Which side has more?' },
  q_less: { yue: '邊邊少啲呀？', en: 'Which side has less?' },
  q_taller: { yue: '邊個高啲呀？', en: 'Which one is taller?' },
  q_longer: { yue: '邊條長啲呀？', en: 'Which one is longer?' },

  // Animals
  q_animal_sound: {
    yue: '聽吓！邊隻動物咁樣叫呀？',
    en: 'Listen! Which animal makes this sound?',
  },
  animal_cat: { yue: '貓咪，喵喵！', en: 'Cat! Meow meow!' },
  animal_dog: { yue: '狗狗，汪汪！', en: 'Dog! Woof woof!' },
  animal_duck: { yue: '小鴨，呱呱！', en: 'Duck! Quack quack!' },
  animal_cow: { yue: '牛牛，哞哞！', en: 'Cow! Moo moo!' },
  animal_lion: { yue: '獅子，吼！', en: 'Lion! Roar!' },
  animal_elephant: { yue: '大象，噗噗！', en: 'Elephant! Toot toot!' },
  animal_frog: { yue: '青蛙，呱呱！', en: 'Frog! Ribbit ribbit!' },
  animal_chick: { yue: '小雞，吱吱！', en: 'Chick! Cheep cheep!' },

  q_animal_cat: { yue: '邊隻係貓咪呀？', en: 'Which one is the cat?' },
  q_animal_dog: { yue: '邊隻係狗狗呀？', en: 'Which one is the dog?' },
  q_animal_duck: { yue: '邊隻係小鴨呀？', en: 'Which one is the duck?' },
  q_animal_cow: { yue: '邊隻係牛牛呀？', en: 'Which one is the cow?' },
  q_animal_lion: { yue: '邊隻係獅子呀？', en: 'Which one is the lion?' },
  q_animal_elephant: { yue: '邊隻係大象呀？', en: 'Which one is the elephant?' },
  q_animal_frog: { yue: '邊隻係青蛙呀？', en: 'Which one is the frog?' },
  q_animal_chick: { yue: '邊隻係小雞呀？', en: 'Which one is the chick?' },

  // Multi-Touch Party
  party_intro: {
    yue: '用兩隻手仔一齊篤爆啲泡泡啦！',
    en: 'Use both hands to pop all the bubbles!',
  },

  // Butterfly / Coloring Studio Game
  butterfly_intro: {
    yue: '揀隻顏色幫蝴蝶油上靚靚顏色啦！油好就撳完成比佢飛！',
    en: 'Pick a color and paint the butterfly! Tap Done to make it fly!',
  },
  butterfly_fly: {
    yue: '嘩！隻蝴蝶好靚呀！飛高高啦！',
    en: 'Wow! Your butterfly is so pretty! Fly away!',
  },
  coloring_intro_balloon: {
    yue: '揀隻顏色幫熱氣球油上靚靚顏色啦！油好就撳完成比佢飛！',
    en: 'Pick a color and paint the hot air balloon! Tap Done to make it fly!',
  },
  coloring_fly_balloon: {
    yue: '嘩！個熱氣球好靚呀！飛高高啦！',
    en: 'Wow! Your hot air balloon is so pretty! Fly away!',
  },
  coloring_intro_rocket: {
    yue: '揀隻顏色幫火箭油上靚靚顏色啦！油好就撳完成比佢飛！',
    en: 'Pick a color and paint the rocket! Tap Done to make it fly!',
  },
  coloring_fly_rocket: {
    yue: '嘩！支火箭好靚呀！飛上太空啦！',
    en: 'Wow! Your rocket is so cool! Blast off!',
  },
  coloring_intro_finny: {
    yue: '揀隻顏色幫小鯊魚芬尼油上靚靚顏色啦！油好就撳完成啦！',
    en: 'Pick a color and paint Finny the baby shark! Tap Done when ready!',
  },
  coloring_fly_finny: {
    yue: '嘩！小鯊魚芬尼好靚呀！好開心呀！',
    en: 'Wow! Finny looks so pretty! Yay!',
  },
  coloring_intro_mimi: {
    yue: '揀隻顏色幫米米兔油上靚靚顏色啦！油好就撳完成啦！',
    en: 'Pick a color and paint Mimi the bunny! Tap Done when ready!',
  },
  coloring_fly_mimi: {
    yue: '嘩！米米兔好靚呀！好開心呀！',
    en: 'Wow! Mimi looks so pretty! Yay!',
  },
  coloring_intro_pip: {
    yue: '揀隻顏色幫星星狐皮皮油上靚靚顏色啦！油好就撳完成啦！',
    en: 'Pick a color and paint Pip the star fox! Tap Done when ready!',
  },
  coloring_fly_pip: {
    yue: '嘩！星星狐皮皮好靚呀！好開心呀！',
    en: 'Wow! Pip looks so pretty! Yay!',
  },

  // Whack-a-Mole
  whack_intro: {
    yue: '快啲篤下走出嚟嘅公仔啦！',
    en: 'Tap the cute character when it pops up!',
  },

  // Memory Match
  memory_intro: {
    yue: '反開兩張相同嘅卡片啦！',
    en: 'Flip and match the pairs!',
  },

  // Spot the Difference
  spotdiff_intro: {
    yue: '搵出兩張圖唔同嘅 3 個地方啦！',
    en: 'Find the 3 differences between the two pictures!',
  },
  spotdiff_reveal: {
    yue: '時間到喇！睇吓仲有邊度唔同呀！',
    en: "Time's up! Look where the missing differences were!",
  },

  // Brush Teeth
  brush_step_paste: {
    yue: '第一步，撳牙膏擠喺牙刷上面啦！',
    en: 'Step one! Tap the toothpaste to put it on the brush!',
  },
  brush_step_scrub: {
    yue: '用手指上下左右刷乾淨晒啲牙齒啦！',
    en: 'Rub your finger back and forth to brush all the teeth clean!',
  },
  brush_step_rinse: {
    yue: '好叻呀！依家撳水杯漱口啦！',
    en: 'Great brushing! Now tap the cup to rinse with water!',
  },
  brush_done: {
    yue: '嘩！啲牙齒好乾淨好白呀！',
    en: 'Wow! Your teeth are sparkling clean!',
  },

  // Comparison wrong-answer feedback
  ans_bigger: { yue: '呢個係大啲嘅！', en: 'This one is bigger!' },
  ans_smaller: { yue: '呢個係細啲嘅！', en: 'This one is smaller!' },
  ans_more: { yue: '呢邊係多啲嘅！', en: 'This side has more!' },
  ans_less: { yue: '呢邊係少啲嘅！', en: 'This side has less!' },
  ans_taller: { yue: '呢個係高啲嘅！', en: 'This one is taller!' },
  ans_shorter_height: { yue: '呢個係矮啲嘅！', en: 'This one is shorter!' },
  ans_longer: { yue: '呢條係長啲嘅！', en: 'This one is longer!' },
  ans_shorter_len: { yue: '呢條係短啲嘅！', en: 'This one is shorter!' },

  // "Not XXX!" wrong-answer spoken feedback
  wrong_num_1: { yue: '唔係一呀！', en: 'Not one!' },
  wrong_num_2: { yue: '唔係二呀！', en: 'Not two!' },
  wrong_num_3: { yue: '唔係三呀！', en: 'Not three!' },
  wrong_num_4: { yue: '唔係四呀！', en: 'Not four!' },
  wrong_num_5: { yue: '唔係五呀！', en: 'Not five!' },
  wrong_num_6: { yue: '唔係六呀！', en: 'Not six!' },
  wrong_num_7: { yue: '唔係七呀！', en: 'Not seven!' },
  wrong_num_8: { yue: '唔係八呀！', en: 'Not eight!' },
  wrong_num_9: { yue: '唔係九呀！', en: 'Not nine!' },
  wrong_num_10: { yue: '唔係十呀！', en: 'Not ten!' },

  wrong_color_red: { yue: '唔係紅色呀！', en: 'Not red!' },
  wrong_color_blue: { yue: '唔係藍色呀！', en: 'Not blue!' },
  wrong_color_yellow: { yue: '唔係黃色呀！', en: 'Not yellow!' },
  wrong_color_green: { yue: '唔係綠色呀！', en: 'Not green!' },
  wrong_color_orange: { yue: '唔係橙色呀！', en: 'Not orange!' },
  wrong_color_purple: { yue: '唔係紫色呀！', en: 'Not purple!' },
  wrong_color_pink: { yue: '唔係粉紅色呀！', en: 'Not pink!' },

  wrong_shape_circle: { yue: '唔係圓形呀！', en: 'Not circle!' },
  wrong_shape_square: { yue: '唔係正方形呀！', en: 'Not square!' },
  wrong_shape_triangle: { yue: '唔係三角形呀！', en: 'Not triangle!' },
  wrong_shape_star: { yue: '唔係星形呀！', en: 'Not star!' },
  wrong_shape_heart: { yue: '唔係心形呀！', en: 'Not heart!' },

  wrong_animal_cat: { yue: '唔係貓咪呀！', en: 'Not the cat!' },
  wrong_animal_dog: { yue: '唔係狗狗呀！', en: 'Not the dog!' },
  wrong_animal_duck: { yue: '唔係小鴨呀！', en: 'Not the duck!' },
  wrong_animal_cow: { yue: '唔係牛牛呀！', en: 'Not the cow!' },
  wrong_animal_lion: { yue: '唔係獅子呀！', en: 'Not the lion!' },
  wrong_animal_elephant: { yue: '唔係大象呀！', en: 'Not the elephant!' },
  wrong_animal_frog: { yue: '唔係青蛙呀！', en: 'Not the frog!' },
  wrong_animal_chick: { yue: '唔係小雞呀！', en: 'Not the chick!' },

  wrong_bigger: { yue: '唔係細啲嗰個呀！', en: 'Not the smaller one!' },
  wrong_smaller: { yue: '唔係大啲嗰個呀！', en: 'Not the bigger one!' },
  wrong_more: { yue: '唔係少啲嗰邊呀！', en: 'Not the side with less!' },
  wrong_less: { yue: '唔係多啲嗰邊呀！', en: 'Not the side with more!' },
  wrong_taller: { yue: '唔係矮啲嗰個呀！', en: 'Not the shorter one!' },
  wrong_longer: { yue: '唔係短啲嗰條呀！', en: 'Not the shorter one!' },
} as const;

export type VoiceClipId = keyof typeof VOICE_CLIPS;

export const UI_TEXT = {
  appTitle: { yue: '小星星樂園', en: 'Little Star Play' },
  pickGame: { yue: '揀個遊戲玩啦！', en: 'Pick a game!' },
  numbers: { yue: '數數字', en: 'Numbers' },
  colors: { yue: '認顏色', en: 'Colors' },
  shapes: { yue: '認形狀', en: 'Shapes' },
  comparison: { yue: '比一比', en: 'Compare' },
  animals: { yue: '動物朋友', en: 'Animals' },
  party: { yue: '彩虹派對', en: 'Touch Party' },
  butterfly: { yue: '開心填色', en: 'Coloring' },
  memory: { yue: '記憶配對', en: 'Memory' },
  soundcards: { yue: '聲音卡片', en: 'Sound Cards' },
  whack: { yue: '打地鼠', en: 'Whack-a-Mole' },
  whackShowTimeSetting: { yue: '打地鼠出現時間', en: 'Whack-a-Mole Show Time' },
  whackShowTimeNote: {
    yue: '預設 3 秒，時間越長越容易畀小朋友篤中（1 至 8 秒）。',
    en: 'Defaults to 3s. Longer time makes it easier for kids to tap (1s–8s).',
  },
  whackCompleteTitle: { yue: '好叻呀！全部篤中晒！', en: 'Awesome! You Bonked Them All!' },
  spotdiff: { yue: '搵唔同', en: 'Spot Diff' },
  brushteeth: { yue: '齊齊刷牙', en: 'Brush Teeth' },
  spotDiffTimerSetting: { yue: '搵唔同倒數時間', en: 'Spot Diff Countdown' },
  spotDiffTimerNote: {
    yue: '預設 30 秒搵出 3 個唔同（答錯唔扣分，時間到會顯示答案）。',
    en: 'Defaults to 30s for 3 differences (no penalty for misses; shows missing ones at the end).',
  },
  spotDiffFoundLabel: { yue: '搵到', en: 'Found' },
  spotDiffMissingBanner: {
    yue: '時間到！橙紅色圈係仲未搵到嘅唔同地方 👀',
    en: "Time's up! Look at the highlighted missing spots 👀",
  },
  spotDiffAllFoundTitle: { yue: '好眼力！3 個唔同搵晒喇！', en: 'Eagle Eyes! Found All 3!' },
  pictureA: { yue: '圖 A', en: 'Picture A' },
  pictureB: { yue: '圖 B', en: 'Picture B' },
  brushPasteBtn: { yue: '擠牙膏！', en: 'Squeeze Toothpaste!' },
  brushRinseBtn: { yue: '飲水漱口！', en: 'Rinse with Water!' },
  brushStep1Label: { yue: '1. 擠牙膏', en: '1. Paste' },
  brushStep2Label: { yue: '2. 刷乾淨', en: '2. Brush' },
  brushStep3Label: { yue: '3. 漱口', en: '3. Rinse' },
  brushTipTop: { yue: '刷吓上面啲牙齒！', en: 'Brush the top teeth!' },
  brushTipBottom: { yue: '刷吓下面啲牙齒！', en: 'Brush the bottom teeth!' },
  brushTipAlmost: { yue: '就快刷完喇，加油！', en: 'Almost all sparkling clean!' },
  brushCompleteTitle: { yue: '牙齒閃令令！好叻呀！', en: 'Sparkling Clean Teeth!' },
  confirmResetTitle: { yue: '確定重設所有資料？', en: 'Reset All Progress & Cache?' },
  confirmResetMessage: {
    yue: '呢個動作唔可以還原！將會永久清除所有星星、自拍相簿、頭像、設定同今次聲音卡片。',
    en: 'This cannot be undone! All stars, saved photos, avatar, settings, and session sound cards will be permanently cleared.',
  },
  confirmResetBtn: { yue: '確定清除', en: 'Yes, Reset All' },
  confirmDeletePhotoTitle: { yue: '確定刪除呢張相片？', en: 'Delete This Photo?' },
  confirmDeletePhotoMessage: {
    yue: '刪除之後唔可以還原㗎！',
    en: 'Once deleted, this photo cannot be recovered.',
  },
  confirmDeleteCardTitle: { yue: '確定刪除呢張聲音卡片？', en: 'Delete This Sound Card?' },
  confirmDeleteCardMessage: {
    yue: '刪除之後要重新上載先可以再玩。',
    en: 'This action cannot be undone. You would need to upload it again.',
  },
  confirmDeleteBtn: { yue: '確定刪除', en: 'Yes, Delete' },
  doneFly: { yue: '完成！飛啦！', en: 'Done! Fly!' },
  paintAnother: { yue: '再油一個', en: 'Paint Again' },
  clearColors: { yue: '重新油色', en: 'Clear' },
  photoBooth: { yue: '開心自拍', en: 'Selfie Booth' },
  photoAlbum: { yue: '我嘅相簿', en: 'My Album' },
  myAvatar: { yue: '我嘅頭像', en: 'My Avatar' },
  takePhoto: { yue: '影相！', en: 'Snap!' },
  retake: { yue: '再影過', en: 'Retake' },
  save: { yue: '儲存！', en: 'Save!' },
  download: { yue: '下載', en: 'Download' },
  close: { yue: '關閉', en: 'Close' },
  playAgain: { yue: '再玩一次', en: 'Play Again' },
  backToMain: { yue: '返去主頁', en: 'Back to Main Page' },
  takeSelfieReward: { yue: '影張慶祝自拍！', en: 'Celebration Selfie!' },
  timeUpTitle: { yue: '時間到！好叻呀！', en: "Time's Up! Great Job!" },
  exitTitle: { yue: '要返去主頁嗎？', en: 'Go Back Home?' },
  exitSubtitle: { yue: '小心唔好撳錯呀！', en: 'Make sure you did not tap by mistake!' },
  stayBtn: { yue: '繼續玩！', en: 'Stay & Play!' },
  leaveBtn: { yue: '返主頁', en: 'Go Home' },
  parentSettings: { yue: '家長設定', en: 'Parent Settings' },
  settingsBtn: { yue: '設定', en: 'Settings' },
  holdToOpen: { yue: '長按2秒打開家長設定', en: 'Hold 2s for Parent Settings' },
  bubbleTimerSetting: { yue: '彩虹泡泡倒數時間（今次遊戲）', en: 'Bubble Game Timer (This Session)' },
  bubbleTimerNote: {
    yue: '預設 20 秒，只適用於今次開啟期間。',
    en: 'Defaults to 20s and applies to this session only.',
  },
  secondsShort: { yue: '秒', en: 's' },
  memoryPairsSetting: { yue: '記憶配對卡片組數', en: 'Memory Game Pairs' },
  memoryPairsNote: {
    yue: '預設 3 組（共 6 張卡），可調校 2 至 8 組。',
    en: 'Defaults to 3 pairs (6 cards), configurable from 2 to 8 pairs.',
  },
  pairsUnit: { yue: '組', en: 'pairs' },
  cardsUnit: { yue: '張卡', en: 'cards' },
  memoryPreviewPrompt: { yue: '記住啲卡片呀！', en: 'Remember the cards!' },
  memoryPreviewSetting: { yue: '開局顯示所有卡片時間', en: 'Initial Card Preview Time' },
  memoryPreviewNote: {
    yue: '預設 5 秒（設為 0 秒即關閉開局預覽）。',
    en: 'Defaults to 5s (set to 0s to turn off initial preview).',
  },
  previewOff: { yue: '關閉', en: 'Off' },
  soundCardsSetting: { yue: '自訂聲音卡片（今次瀏覽器）', en: 'Custom Sound Cards (This Session)' },
  soundCardsPrivacyNote: {
    yue: '相片同聲音只會保留喺今次瀏覽器，唔會上傳或分享。關閉分頁後自動清除。',
    en: 'Photos & sounds stay private in this browser session only and are never shared.',
  },
  soundCardNamePlaceholder: { yue: '卡片名稱（選填）', en: 'Card name (optional)' },
  uploadPhoto: { yue: '選擇相片', en: 'Choose Photo' },
  takeCardPhoto: { yue: '用相機影相', en: 'Take Photo' },
  switchCamera: { yue: '切換鏡頭', en: 'Switch Camera' },
  cancel: { yue: '取消', en: 'Cancel' },
  cameraCardFallback: {
    yue: '未能開啟即時相機，可以用裝置相機影相或揀相片。',
    en: 'Live camera unavailable. You can still capture with your device camera or choose a photo.',
  },
  useDeviceCamera: { yue: '開啟裝置相機', en: 'Use Device Camera' },
  cameraPhotoCaptured: { yue: '已拍攝相片', en: 'Camera photo' },
  uploadSound: { yue: '選擇聲音', en: 'Choose Sound' },
  addSoundCard: { yue: '加入聲音卡片', en: 'Add Sound Card' },
  soundCardAdded: { yue: '已加入聲音卡片！', en: 'Sound card added!' },
  soundCardUploadError: {
    yue: '請選擇相片同聲音檔案。',
    en: 'Please choose both a photo and a sound file.',
  },
  noSoundCardsYet: {
    yue: '未有聲音卡片！打開設定上載今次遊戲嘅相片同聲音（只限本機，唔會分享）。',
    en: 'No sound cards yet! Open Settings to upload a photo & sound for this session (private, never shared).',
  },
  openSettings: { yue: '打開設定', en: 'Open Settings' },
  tapCardToPlaySound: { yue: '撳張卡片聽吓聲啦！', en: 'Tap a card to hear its sound!' },
  sessionOnlyBadge: { yue: '只限今次·唔會分享', en: 'Session only · Private' },
  uploadedCardsCount: { yue: '今次已上載卡片', en: 'Uploaded This Session' },
  resetProgress: { yue: '重設所有進度', en: 'Reset All Progress' },
  resetDone: { yue: '已重設進度！', en: 'Progress reset!' },
  exploreMode: { yue: '自由認識', en: 'Explore' },
  quizMode: { yue: '聽聲搵動物', en: 'Listen & Find' },
  listenAgain: { yue: '再聽一次！', en: 'Listen Again!' },
  noPhotosYet: { yue: '未有相片，快啲影張自拍啦！', en: 'No photos yet! Take a fun selfie!' },
  cameraFallback: {
    yue: '未能打開相機，可以揀一個可愛卡通頭像！',
    en: 'Camera not available. Pick a cute mascot avatar instead!',
  },
  privacyNote: {
    yue: '所有相片只會儲存在呢部裝置嘅瀏覽器內，唔會上傳到任何伺服器。',
    en: 'All photos stay 100% locally in your browser and are never uploaded.',
  },
} as const;

export type UiTextKey = keyof typeof UI_TEXT;

export function tUi(key: UiTextKey, lang: Language): string {
  return UI_TEXT[key][lang];
}

export function tVoice(key: VoiceClipId, lang: Language): string {
  return VOICE_CLIPS[key][lang];
}
