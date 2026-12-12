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

  // Comparison positive side labels for gentle redirect feedback
  ans_bigger: { yue: '呢個係大啲嘅！', en: 'This one is bigger!' },
  ans_smaller: { yue: '呢個係細啲嘅！', en: 'This one is smaller!' },
  ans_more: { yue: '呢邊係多啲嘅！', en: 'This side has more!' },
  ans_less: { yue: '呢邊係少啲嘅！', en: 'This side has less!' },
  ans_taller: { yue: '呢個係高啲嘅！', en: 'This one is taller!' },
  ans_shorter_height: { yue: '呢個係矮啲嘅！', en: 'This one is shorter!' },
  ans_longer: { yue: '呢條係長啲嘅！', en: 'This one is longer!' },
  ans_shorter_len: { yue: '呢條係短啲嘅！', en: 'This one is shorter!' },

  // Positive labeling feedback ("That's XXX!") + positive redirect
  that_num_1: { yue: '呢個係一呀！', en: "That's one!" },
  that_num_2: { yue: '呢個係二呀！', en: "That's two!" },
  that_num_3: { yue: '呢個係三呀！', en: "That's three!" },
  that_num_4: { yue: '呢個係四呀！', en: "That's four!" },
  that_num_5: { yue: '呢個係五呀！', en: "That's five!" },
  that_num_6: { yue: '呢個係六呀！', en: "That's six!" },
  that_num_7: { yue: '呢個係七呀！', en: "That's seven!" },
  that_num_8: { yue: '呢個係八呀！', en: "That's eight!" },
  that_num_9: { yue: '呢個係九呀！', en: "That's nine!" },
  that_num_10: { yue: '呢個係十呀！', en: "That's ten!" },

  that_color_red: { yue: '呢個係紅色呀！', en: "That's red!" },
  that_color_blue: { yue: '呢個係藍色呀！', en: "That's blue!" },
  that_color_yellow: { yue: '呢個係黃色呀！', en: "That's yellow!" },
  that_color_green: { yue: '呢個係綠色呀！', en: "That's green!" },
  that_color_orange: { yue: '呢個係橙色呀！', en: "That's orange!" },
  that_color_purple: { yue: '呢個係紫色呀！', en: "That's purple!" },
  that_color_pink: { yue: '呢個係粉紅色呀！', en: "That's pink!" },

  that_shape_circle: { yue: '呢個係圓形呀！', en: "That's a circle!" },
  that_shape_square: { yue: '呢個係正方形呀！', en: "That's a square!" },
  that_shape_triangle: { yue: '呢個係三角形呀！', en: "That's a triangle!" },
  that_shape_star: { yue: '呢個係星形呀！', en: "That's a star!" },
  that_shape_heart: { yue: '呢個係心形呀！', en: "That's a heart!" },

  that_animal_cat: { yue: '呢隻係貓咪呀！', en: "That's the cat!" },
  that_animal_dog: { yue: '呢隻係狗狗呀！', en: "That's the dog!" },
  that_animal_duck: { yue: '呢隻係小鴨呀！', en: "That's the duck!" },
  that_animal_cow: { yue: '呢隻係牛牛呀！', en: "That's the cow!" },
  that_animal_lion: { yue: '呢隻係獅子呀！', en: "That's the lion!" },
  that_animal_elephant: { yue: '呢隻係大象呀！', en: "That's the elephant!" },
  that_animal_frog: { yue: '呢隻係青蛙呀！', en: "That's the frog!" },
  that_animal_chick: { yue: '呢隻係小雞呀！', en: "That's the chick!" },

  listen_again_prompt: { yue: '一齊再聽一次啦！', en: "Let's listen again!" },

  // Finger Match & Body Pose Match (100% on-device camera games)
  finger_show_1: { yue: '伸出 1 隻手指仔啦！', en: 'Show 1 finger!' },
  finger_show_2: { yue: '伸出 2 隻手指仔啦！', en: 'Show 2 fingers!' },
  finger_show_3: { yue: '伸出 3 隻手指仔啦！', en: 'Show 3 fingers!' },
  finger_show_4: { yue: '伸出 4 隻手指仔啦！', en: 'Show 4 fingers!' },
  finger_show_5: { yue: '伸出 5 隻手指仔，張開手掌啦！', en: 'Show 5 fingers!' },

  pose_hands_up: { yue: '舉高雙手呀！', en: 'Hands up high!' },
  pose_airplane: { yue: '做隻大飛機，張開雙手啦！', en: 'Stretch wide like an airplane!' },
  pose_hands_on_head: { yue: '雙手擺喺頭仔上面呀！', en: 'Put both hands on your head!' },
  pose_wave_one_hand: { yue: '舉高一隻手仔揮揮手啦！', en: 'Wave one hand up high!' },
  pose_strong_flex: { yue: '一齊舉起手臂做大力士呀！', en: 'Show your strong muscles!' },
  pose_big_hug: { yue: '畀自己一個大擁抱啦！', en: 'Give a big warm hug!' },

  // 7 new interactive AR camera/mic games + Brush Mirror voice cues
  airbubbles_intro: {
    yue: '揮動小手仔篤爆空中嘅泡泡啦！',
    en: 'Wave your hands in the air to pop bubbles!',
  },
  face_smile: { yue: '笑一個，露齒大笑呀！', en: 'Give a big happy smile!' },
  face_surprise: { yue: '嘩！張大嘴巴做驚訝樣呀！', en: 'Make a surprised O mouth!' },
  face_pucker: { yue: '嘟起嘴仔做條魚仔咁呀！', en: 'Make a funny fish face!' },
  face_eyebrows_up: { yue: '揚高你兩條眉毛仔呀！', en: 'Raise your eyebrows up high!' },
  face_head_tilt: { yue: '側一側個頭仔呀！', en: 'Tilt your head to the side!' },
  face_peekaboo_blink: { yue: '合埋眼仔玩躲貓貓呀！', en: 'Close your eyes for peek-a-boo!' },

  blow_candles: {
    yue: '用力吹熄晒蛋糕上面嘅蠟燭啦！',
    en: 'Blow out all the birthday candles!',
  },
  blow_pinwheel: {
    yue: '吹氣令彩虹風車轉轉轉啦！',
    en: 'Blow to spin the rainbow pinwheel!',
  },
  blow_balloon: {
    yue: '用聲或吹氣令氣球變大呀！',
    en: 'Blow or cheer to grow the big balloon!',
  },
  blow_roar: {
    yue: '一齊學小獅子大聲吼！',
    en: 'Roar nice and loud like a little lion!',
  },

  freeze_dance_go: {
    yue: '綠燈喇！一齊跳舞郁動啦！',
    en: 'Green light! Dance and wiggle!',
  },
  freeze_dance_stop: {
    yue: '紅燈停！唔好郁，變身冰雕！',
    en: 'Red light! Freeze like a statue!',
  },
  xylophone_intro: {
    yue: '伸手拍吓空中嘅彩虹音樂鐘啦！',
    en: 'Reach up and tap the floating rainbow bells!',
  },
  feed_intro: {
    yue: '張大嘴巴接住好味生果一齊食呀！',
    en: 'Open wide to chomp the yummy snacks!',
  },
  feed_complete: {
    yue: '好好味呀！食完記得去刷牙呀！',
    en: 'So yummy! Remember to brush your teeth later!',
  },
  colorhunt_intro: {
    yue: '用鏡頭搵一搵身邊一樣顏色嘅嘢！',
    en: 'Point the camera to find matching colors around you!',
  },
  brush_mirror_start: {
    yue: '望住魔法鏡一齊跟住時間刷牙啦！',
    en: "Look in the magic mirror and let's brush together!",
  },
  balloonpong_intro: {
    yue: '橫放手機開鏡頭，兩個人揮手拍氣球乒乓啦！',
    en: 'Rotate your phone and wave your hands on camera to bounce the balloon together!',
  },
  keepyuppy_intro: {
    yue: '兩個人一齊揮手，拍氣球唔好跌落地呀！',
    en: 'Wave your hands together to keep the balloon floating up!',
  },
  highfive_intro: {
    yue: '兩個人一齊伸手入中間嘅星星，擊個掌啦！',
    en: 'Both put a hand into the middle star at the same time for a high-five!',
  },
  bubblewash_intro: {
    yue: '揮手抹走泡泡，睇吓下面藏咗乜嘢！',
    en: 'Wipe the bubbles away with your hands to find the hidden friend!',
  },
  twindinos_intro: {
    yue: '望住鏡頭，張大口食生果，一齊孵恐龍蛋啦！',
    en: 'Look at the camera and open wide to eat the fruit together and hatch the egg!',
  },
  passpresent_intro: {
    yue: '揮手將禮物傳俾朋友，輪流玩呀！',
    en: 'Wave to pass the present to your friend. Take turns!',
  },
  duetband_intro: {
    yue: '揮手敲響大鼓同鈴鐺，兩個人一齊奏出煙花音樂！',
    en: 'Wave at the drums and bells. Play together to make fireworks!',
  },
  shoutrocket_intro: {
    yue: '兩個人一齊大叫「嗚～」同揮手，火箭就會升空！',
    en: 'Shout WHOOSH together and wave to blast the rocket off!',
  },
  facetwins_intro: {
    yue: '兩個人一齊扮同一個表情，彩虹橋就會出現！',
    en: 'Make the same silly face together to build a rainbow bridge!',
  },
  twinpeekaboo_intro: {
    yue: '用手遮住塊面再放開，一齊玩躲貓貓呀！',
    en: 'Hide your face with your hands, then peek out! Boo!',
  },
  wigglefreeze_intro: {
    yue: '綠燈一齊郁動跳舞，紅燈就要停定唔好郁！',
    en: 'Wiggle on green light, and freeze like ice on red light!',
  },
  rowboat_intro: {
    yue: '兩個人一齊揮手划艇，去搵寶藏島啦！',
    en: 'Wave your arms together to paddle the boat to Treasure Island!',
  },
  hatstack_intro: {
    yue: '坐直疊高雪糕同帽仔，歪頭就會跌落嚟㗎！',
    en: 'Sit tall to stack hats up high, then tilt your head to tip them!',
  },
  butterflyland_intro: {
    yue: '輕輕舉起小手唔好郁，蝴蝶就會飛落你手上面！',
    en: 'Hold your hand super still so a gentle butterfly lands on it!',
  },
  butterflycatch_intro: {
    yue: '嘩！好多蝴蝶同泡泡飛緊過嚟呀！兩個人一齊揮手捉住佢哋啦！',
    en: 'Look! Butterflies and bubbles are flying around! Wave your hands together to catch them!',
  },
  reachfireworks_intro: {
    yue: '舉高小手放煙花！兩個人一齊舉手有大煙花！',
    en: 'Reach both hands up high to launch rainbow fireworks in the sky!',
  },
  tiltfly_intro: {
    yue: '左右歪下頭仔，揸住飛機接星星呀！',
    en: 'Tilt your head side to side to steer and catch glowing stars!',
  },
  catchstars_intro: {
    yue: '左右移動小手，用魔法籃接住星星啦！',
    en: 'Move your hands side to side to catch falling stars in your basket!',
  },
  cue_boo: {
    yue: 'BOO！搵到你喇！',
    en: 'Peekaboo! Found you!',
  },
  cue_green_wiggle: {
    yue: '綠燈！一齊郁動跳舞！',
    en: 'Green light! Wiggle and dance!',
  },
  cue_red_freeze: {
    yue: '紅燈！停定唔好郁！',
    en: 'Red light! Freeze super still!',
  },
  cue_highfive: {
    yue: '擊掌成功！好叻呀！',
    en: 'Awesome high-five!',
  },
  cue_rainbow: {
    yue: '哇！彩虹出現喇！',
    en: 'Whoa! A magic rainbow!',
  },
  cue_mega_firework: {
    yue: '超級大煙花！好靚呀！',
    en: 'Mega rainbow firework!',
  },
  cue_tumble: {
    yue: '哎呀！跌晒落嚟好好笑呀！',
    en: 'Whoa! Tumble down! So silly!',
  },
  cue_turbo: {
    yue: '一齊加速！好快呀！',
    en: 'Turbo speed together!',
  },
  singalong_intro: {
    yue: '揀一首你鍾意嘅兒歌，跟住我一句一句唱啦！',
    en: 'Pick a song you love and sing along line by line!',
  },
  sing_listen_first: {
    yue: '聽吓點樣唱先呀！',
    en: 'Listen first!',
  },
  sing_your_turn: {
    yue: '到你唱喇！一齊唱出嚟啦！',
    en: 'Your turn to sing!',
  },
  sing_try_again: {
    yue: '好近喇！我哋一齊再唱多次呀！',
    en: 'So close! Let us sing that part again!',
  },
  sing_together_cue: {
    yue: '一齊跟住音樂唱啦！',
    en: 'Sing together with the music!',
  },
  bubblewash_reveal_elephant: {
    yue: '嘩！搵到大象喇！大象噗噗叫呀！',
    en: 'Yay! You found the elephant! Toot toot!',
  },
  bubblewash_reveal_lion: {
    yue: '嘩！搵到獅子喇！獅子吼吼叫呀！',
    en: 'Yay! You found the lion! Roar!',
  },
  bubblewash_reveal_panda: {
    yue: '嘩！搵到熊貓喇！熊貓最鍾意食竹葉！',
    en: 'Yay! You found the panda! Yum yum bamboo!',
  },
  bubblewash_reveal_tiger: {
    yue: '嘩！搵到老虎喇！老虎仔好威風！',
    en: 'Yay! You found the tiger! Grrr!',
  },
  bubblewash_reveal_giraffe: {
    yue: '嘩！搵到長頸鹿喇！頸仔好長呀！',
    en: 'Yay! You found the giraffe! So tall!',
  },
  bubblewash_reveal_dolphin: {
    yue: '嘩！搵到海豚喇！海豚喺海面跳高高！',
    en: 'Yay! You found the dolphin! Splash splash!',
  },
  bubblewash_reveal_firetruck: {
    yue: '嘩！搵到消防車喇！咇咇咇咇！',
    en: 'Yay! You found the fire truck! Wee-woo!',
  },
  bubblewash_reveal_unicorn: {
    yue: '嘩！搵到獨角獸喇！彩虹魔法閃令令！',
    en: 'Yay! You found the unicorn! Sparkle magic!',
  },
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
  fingermatch: { yue: '手指配對', en: 'Finger Match' },
  posematch: { yue: '動作配對', en: 'Pose Match' },
  airbubbles: { yue: '魔法泡泡', en: 'Air Bubbles' },
  facematch: { yue: '百變表情', en: 'Silly Faces' },
  magicblow: { yue: '吹風大叫魔法', en: 'Magic Blow & Shout' },
  freezedance: { yue: '紅綠燈跳舞', en: 'Freeze Dance' },
  airxylophone: { yue: '空中音樂盒', en: 'Air Music Band' },
  feedmascot: { yue: '張口食生果', en: 'Yummy Chomp' },
  colorhunt: { yue: '尋寶搵顏色', en: 'Color Hunt' },
  balloonpong: { yue: '氣球大作戰', en: 'Balloon Rally' },
  cameraPrivacyBadge: { yue: '只限裝置辨識 · 唔會儲存或上傳', en: 'On-device only · Never saved' },
  micPrivacyBadge: { yue: '只測音量 · 唔會錄音或上傳', en: 'Mic level only · Never recorded' },
  waveHandHint: { yue: '揮動小手仔捉泡泡呀！', en: 'Wave your hands to pop bubbles!' },
  airBubblesCompleteTitle: { yue: '好犀利！空中泡泡爆晒喇！', en: 'Bubble Pop Superstar!' },
  faceMatchedLabel: { yue: '表情一模一樣！保持住！', en: 'Face matched! Hold it!' },
  showFaceHint: { yue: '望實鏡頭照吓自己個靚樣呀！', en: 'Show your cute face to the camera!' },
  faceCompleteTitle: { yue: '好可愛呀！百變表情王！', en: 'Super Silly Faces!' },
  blowSceneCandles: { yue: '吹蠟燭', en: 'Candles' },
  blowScenePinwheel: { yue: '大風車', en: 'Pinwheel' },
  blowSceneBalloon: { yue: '吹氣球', en: 'Balloon' },
  blowSceneRoar: { yue: '獅子吼', en: 'Lion Roar' },
  retryMicBtn: { yue: '開啟咪高峰', en: 'Enable Mic' },
  micListeningLabel: { yue: '正在聽緊你吹氣⋯', en: 'Listening to you...' },
  micStartingLabel: { yue: '準備緊咪高峰⋯', en: 'Starting mic...' },
  micWakeBtn: { yue: '撳呢度啟動咪高峰', en: 'Tap to wake mic' },
  micHttpsHint: { yue: '需要 HTTPS 先用到咪高峰', en: 'HTTPS needed for mic' },
  micSensHigh: { yue: '靈敏度：高', en: 'Sens: High' },
  micSensMed: { yue: '靈敏度：中', en: 'Sens: Med' },
  micSensLow: { yue: '靈敏度：低', en: 'Sens: Low' },
  tapBlowBtn: { yue: '撳呢度吹氣！', en: 'Tap to Blow!' },
  resetSceneBtn: { yue: '再玩呢關！', en: 'Blow Again!' },
  magicBlowCompleteTitle: { yue: '呼！魔法吹風大成功！', en: 'Magical Breath Superstar!' },
  freezeRedLightLabel: { yue: '紅燈！停定！', en: 'RED LIGHT!' },
  freezeGreenLightLabel: { yue: '綠燈！跳舞！', en: 'DANCE!' },
  freezeGreatLabel: { yue: '好定呀！好叻！', en: 'Nice Freeze!' },
  freezeHoldStillLabel: { yue: '好定呀！千祈唔好郁！', en: 'Hold super still!' },
  freezeCompleteTitle: { yue: '跳舞定格王！好叻呀！', en: 'Freeze Dance Champion!' },
  xyloSongMode: { yue: '小星星歌仔', en: 'Little Star' },
  xyloFreeMode: { yue: '自由彈琴', en: 'Free Play' },
  reachBellHint: { yue: '伸高小手拍吓彩色音樂鐘呀！', en: 'Reach up to tap the rainbow bells!' },
  xyloCompleteTitle: { yue: '小小音樂家！彈晒成首歌喇！', en: 'Little Music Star!' },
  openMouthHint: { yue: '張大嘴巴呀：啊——！', en: 'Open wide: Ahhh!' },
  chompNowHint: { yue: '張大口！快啲咬一啖！', en: 'Chomp chomp! Yum!' },
  feedCompleteTitle: { yue: '食飽飽！營養滿分！', en: 'Tummy Full of Yummy Fruit!' },
  pointCameraColorHint: { yue: '將個圓圈對準屋企一樣顏色嘅嘢！', en: 'Aim the circle at that color around you!' },
  colorHuntCompleteTitle: { yue: '顏色小偵探！全部搵晒喇！', en: 'Color Detective Superstar!' },
  brushPlayTab: { yue: '互動刷牙', en: 'Play' },
  brushMirrorTab: { yue: '魔法鏡計時', en: 'Mirror Timer' },
  brushMirrorTop: { yue: '第1步：輕輕刷上面牙仔！', en: '1. Brush your top teeth!' },
  brushMirrorBottom: { yue: '第2步：輕輕刷下面牙仔！', en: '2. Brush your bottom teeth!' },
  brushMirrorFront: { yue: '第3步：笑住刷前面大門牙！', en: '3. Brush your front smile!' },
  brushMirrorRinse: { yue: '第4步：準備完成，閃令令！', en: '4. Almost sparkling clean!' },
  startTimerBtn: { yue: '開始計時刷牙！', en: 'Start Brushing!' },
  pauseTimerBtn: { yue: '暫停', en: 'Pause' },
  resetTimerBtn: { yue: '重設', en: 'Reset' },
  pongRotateHint: { yue: '橫放手機可以左右雙人對戰！', en: 'Rotate phone for Left & Right 2P!' },
  pongSpeedLabel: { yue: '速度', en: 'Speed' },
  pongSpeed1: { yue: '超慢', en: 'Very Slow' },
  pongSpeed2: { yue: '慢速', en: 'Gentle' },
  pongSpeed3: { yue: '適中', en: 'Normal' },
  pongSpeed4: { yue: '快速', en: 'Fast' },
  pongSpeed5: { yue: '極速', en: 'Turbo' },
  pongObjBalloon: { yue: '氣球', en: 'Balloon' },
  pongObjBubble: { yue: '泡泡', en: 'Bubble' },
  pongObjBeachball: { yue: '沙灘波', en: 'Beach Ball' },
  pongObjStar: { yue: '星星', en: 'Star' },
  pongObjButterfly: { yue: '蝴蝶', en: 'Butterfly' },
  pongObjDonut: { yue: '冬甩', en: 'Donut' },
  pongBluePlayer: { yue: '藍隊', en: 'Blue' },
  pongPinkPlayer: { yue: '粉紅隊', en: 'Pink' },
  pongRallyLabel: { yue: '來回', en: 'Rally' },
  pongBestRally: { yue: '最高連續來回', en: 'Best Rally' },
  pongBluePoint: { yue: '藍隊得分！🎉', en: 'Blue Scores! 🎉' },
  pongPinkPoint: { yue: '粉紅隊得分！🎉', en: 'Pink Scores! 🎉' },
  pongBlueWins: { yue: '藍隊贏咗！大家都好叻！🎉', en: 'Blue Wins! Great Job Both! 🎉' },
  pongPinkWins: { yue: '粉紅隊贏咗！大家都好叻！🎉', en: 'Pink Wins! Great Job Both! 🎉' },
  pongDragHintLeft: { yue: '上下滑動', en: 'Drag ↕' },
  pongDragHintTop: { yue: '左右滑動', en: 'Drag ↔' },
  pongResetBtn: { yue: '重新開始', en: 'Restart' },
  keepyuppy: { yue: '氣球頂高高', en: 'Keepy-Uppy Balloon' },
  highfive: { yue: '魔法擊掌', en: 'Magic High-Five' },
  bubblewash: { yue: '泡泡洗洗', en: 'Bubble Wash' },
  twindinos: { yue: '雙胞胎食生果', en: 'Twin Hungry Dinos' },
  passpresent: { yue: '傳禮物', en: 'Pass the Present' },
  duetband: { yue: '雙人小樂隊', en: 'Duet Air Band' },
  shoutrocket: { yue: '大叫火箭', en: 'Shout & Wave Rocket' },
  facetwins: { yue: '搞怪雙胞胎', en: 'Silly Face Twins' },
  twinpeekaboo: { yue: '躲貓貓', en: 'Twin Peekaboo' },
  wigglefreeze: { yue: '搖擺紅綠燈', en: 'Wiggle & Freeze' },
  rowboat: { yue: '齊齊划艇仔', en: 'Row the Boat' },
  hatstack: { yue: '疊高高雪糕', en: 'Silly Hat Stack' },
  butterflyland: { yue: '蝴蝶樂園', en: 'Butterfly Meadow' },
  reachfireworks: { yue: '舉手放煙花', en: 'Reach Fireworks' },
  tiltfly: { yue: '歪頭飛飛', en: 'Tilt-to-Fly' },
  catchstars: { yue: '接星星大挑戰', en: 'Star Catchers' },
  tabAll: { yue: '全部', en: 'All' },
  tab2P: { yue: '雙人高腳椅', en: '2P High-Chair' },
  tab1P: { yue: '單人鏡頭', en: '1P Camera' },
  tabTouch: { yue: '觸控遊戲', en: 'Touch Play' },
  mode1P: { yue: '1人', en: '1P' },
  mode2P: { yue: '2人', en: '2P' },
  modePong: { yue: '乒乓', en: 'Pong' },
  modeKeepUp: { yue: '頂高高', en: 'Keep-Up' },
  modePass: { yue: '傳禮物', en: 'Pass' },
  modeHands: { yue: '用手', en: 'Hands' },
  modeTilt: { yue: '歪頭', en: 'Tilt' },
  modeLand: { yue: '停一停', en: 'Land' },
  modeCatch: { yue: '捉一捉', en: 'Catch' },
  autoReplayIn: { yue: '自動再玩', en: 'Next round in' },
  autoReplayPaused: { yue: '已暫停自動再玩', en: 'Auto-play paused' },
  toggleFullscreen: { yue: '全螢幕', en: 'Fullscreen' },
  exitFullscreen: { yue: '退出全螢幕', en: 'Exit Fullscreen' },
  pongAutoBounce: { yue: '自動彈', en: 'Auto' },
  pongAutoBounceTitle: { yue: '自動彈回保護', en: 'Auto-Bounce Assist' },
  seatFitTitle: { yue: '調整高腳椅位置', en: 'Adjust High-Chair Fit' },
  seatFitHint: { yue: '拖動圓圈對準兩位小朋友', en: 'Drag rings onto both kids' },
  seatFitClose: { yue: '緊貼', en: 'Close' },
  seatFitNormal: { yue: '適中', en: 'Normal' },
  seatFitWide: { yue: '較闊', en: 'Wide' },
  seatFitReset: { yue: '重設', en: 'Reset' },
  seatFitDone: { yue: '完成', en: 'Done' },
  seatFitLeft: { yue: '左', en: 'L' },
  seatFitRight: { yue: '右', en: 'R' },
  twinWaveBoth: { yue: '兩位小朋友一齊揮揮手！', en: 'Both friends wave hello!' },
  twinTogether: { yue: '我哋一齊', en: 'Together' },
  twinDoneTitle: { yue: '你哋好叻呀！大家都贏！🎉', en: 'You did it together! 🎉' },
  twinHintDino: { yue: '望住鏡頭呀！', en: 'Look at the camera!' },
  twinShout: { yue: '大叫「嗚～」同揮手！', en: 'Shout WHOOSH & wave!' },
  twinBoo: { yue: 'BOO！嘻嘻！', en: 'BOO!' },
  twinHideHint: { yue: '遮住塊面玩躲貓貓！', en: 'Hide face & peek out!' },
  twinGreenGo: { yue: '綠燈郁動！🟢', en: 'Wiggle! 🟢' },
  twinRedFreeze: { yue: '紅燈停定！🔴', en: 'Freeze! 🔴' },
  twinRowHint: { yue: '揮動雙手一齊划艇！', en: 'Wave arms to paddle!' },
  twinStackHint: { yue: '坐直疊高，歪頭倒塌！', en: 'Sit tall, tilt to tip!' },
  twinStillHint: { yue: '舉手唔好郁等蝴蝶！', en: 'Hold hand still!' },
  twinCatchFlyHint: { yue: '揮手捉住飛緊嘅小精靈！', en: 'Wave hands to catch them!' },
  twinReachUp: { yue: '舉高小手！', en: 'Reach Up!' },
  twinTiltHint: { yue: '左右歪頭揸飛船！', en: 'Tilt head to steer!' },
  twinCatchHint: { yue: '左右移動小手接住！', en: 'Move hands to catch!' },
  pongWaveHandsHint: { yue: '揮手拍氣球過對面呀！', en: 'Wave hands to bounce!' },
  loadingCameraAi: { yue: '準備緊魔法鏡頭⋯', en: 'Warming up magic camera...' },
  cameraPermissionTitle: { yue: '未開啟鏡頭權限', en: 'Camera Access Needed' },
  cameraPermissionHint: {
    yue: '請喺瀏覽器允許使用相機，所有畫面只會喺呢部裝置即時處理，唔會上傳。',
    en: 'Please allow camera access in your browser. Everything stays 100% on your device and is never saved.',
  },
  modelLoadError: {
    yue: '載入鏡頭辨識模型失敗，請檢查網絡後再試。',
    en: 'Could not load camera detection model. Check connection and try again.',
  },
  retryBtn: { yue: '再試一次', en: 'Retry' },
  skipRound: { yue: '跳過', en: 'Skip' },
  holdStillHint: { yue: '好叻！保持住一秒呀✨', en: 'Great! Hold steady for a moment ✨' },
  fingersDetectedLabel: { yue: '見到手指', en: 'Fingers' },
  showHandHint: { yue: '擺隻手仔喺鏡頭前面呀！', en: 'Hold your hand up to the camera!' },
  stepBackHint: { yue: '退後少少，令膊頭同雙手入鏡呀！', en: 'Step back a little so shoulders & arms show!' },
  poseMatchedLabel: { yue: '動作啱晒呀！保持住！', en: 'Pose matched! Hold it!' },
  fingerCompleteTitle: { yue: '好叻呀！手指小達人！', en: 'Amazing Finger Matching!' },
  poseCompleteTitle: { yue: '好叻呀！動作小達人！', en: 'Awesome Body Poses!' },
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
  exitSubtitle: { yue: '撳綠色繼續玩呀！', en: 'Tap green to keep playing!' },
  stayBtn: { yue: '繼續玩！', en: 'Stay & Play!' },
  leaveBtn: { yue: '返主頁', en: 'Go Home' },
  parentSettings: { yue: '家長設定', en: 'Parent Settings' },
  settingsBtn: { yue: '設定', en: 'Settings' },
  holdToOpen: { yue: '長按2秒打開家長設定', en: 'Hold 2s for Parent Settings' },
  arOpacitySetting: { yue: 'AR 物件清晰度（透明度）', en: 'AR Object Visibility (Opacity)' },
  arOpacityNote: {
    yue: '調高數值令蝴蝶、氣球等 AR 物件喺鏡頭上更清晰易睇。',
    en: 'Higher values make butterflies, balloons, and AR objects brighter and easier to see.',
  },
  buildDeployLabel: { yue: '最新版本更新', en: 'Latest Build' },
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
  singalong: { yue: '齊齊唱兒歌', en: 'Sing Along' },
  singPickSong: { yue: '揀一首兒歌一齊唱啦！', en: 'Pick a song to sing!' },
  singDiffEasy: { yue: '簡單', en: 'Easy' },
  singDiffNormal: { yue: '普通', en: 'Normal' },
  singDiffPractice: { yue: '挑戰', en: 'Practice' },
  singPartsUnit: { yue: '句', en: 'parts' },
  singBackToSongs: { yue: '揀其他歌', en: 'Songs' },
  singReadLyrics: { yue: '先讀歌詞', en: 'Read Lyrics' },
  singVoiceGuide: { yue: '人聲伴唱', en: 'Voice Guide' },
  singMelodyOnly: { yue: '純音樂', en: 'Melody Only' },
  singSlowTempo: { yue: '慢速', en: 'Slow' },
  singNormalTempo: { yue: '正常', en: 'Normal' },
  singPhaseDemo: { yue: '聽住一齊學⋯ 🎵', en: 'Listen & learn... 🎵' },
  singPhaseListen: { yue: '到你唱喇！🎤', en: 'Your turn! Sing! 🎤' },
  singPhaseTogether: { yue: '一齊跟住唱！🎶', en: 'Sing together! 🎶' },
  singPhaseSuccess: { yue: '唱得好啱呀！好叻！🌟', en: 'Awesome singing! 🌟' },
  singPhaseRetry: { yue: '好近喇，再試一次！💪', en: 'Almost! Try again! 💪' },
  singListenAgain: { yue: '再聽一次', en: 'Listen Again' },
  singTogetherBtn: { yue: '一齊唱', en: 'Sing Together' },
  singNextPartBtn: { yue: '下一句', en: 'Next Part' },
  singManualDoneBtn: { yue: '我唱完喇！', en: 'I Sang It!' },
  singCheckNowBtn: { yue: '唱完！檢查', en: 'Done Singing' },
  singMicUnavailable: {
    yue: '未開到咪高峰，照樣可以聽歌同撳「我唱完喇！」一齊玩！',
    en: 'Mic unavailable — you can still listen and tap "I Sang It!" to play!',
  },
  singHintLouder: { yue: '大聲少少唱出嚟呀！🗣️', en: 'Try singing a little louder! 🗣️' },
  singHintLonger: { yue: '唱完整句長少少呀！🎵', en: 'Sing the whole line a little longer! 🎵' },
  singHintPitch: { yue: '跟住音調高低再唱一次！🎶', en: 'Follow the melody up & down! 🎶' },
  singCompleteTitle: { yue: '小小歌唱家！唱晒成首歌喇！', en: 'Little Singing Star!' },
  singSungBadge: { yue: '已唱完', en: 'Sung' },
  singHeardLabel: { yue: '聽到', en: 'Heard' },
} as const;

export type UiTextKey = keyof typeof UI_TEXT;

export function tUi(key: UiTextKey, lang: Language): string {
  return UI_TEXT[key][lang];
}

export function tVoice(key: VoiceClipId, lang: Language): string {
  return VOICE_CLIPS[key][lang];
}
