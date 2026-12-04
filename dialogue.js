let currentMood = 'normal';
let mashiroChatHistory = [];
let moodLockUntil = 0;

const MOOD_META = {
  normal: { label: 'にこにこ', slotName: '🌸 通常・にこにこ' },
  happy: { label: 'キラキラ', slotName: '😆 節約達成・キラキラ' },
  shy: { label: '照れ顔♡', slotName: '😳 照れ・ほめられ' },
  love: { label: 'らぶらぶ♡', slotName: '💖 ご褒美・らぶらぶ' },
  smug: { label: 'ドヤ顔♪', slotName: '😏 得意げ・ドヤ顔' },
  flustered: { label: 'おろおろ💦', slotName: '💦 あわあわ・おろおろ' },
  sad: { label: 'しょんぼり', slotName: '😥 心配・しょんぼり' },
  cry: { label: 'うるうる', slotName: '🥹 うるうる・泣きそう' }
};

function getDefaultMashiroSVG(mood) {
  const browMap = {
    normal: 'M36,43 Q41,40 46,43 M54,43 Q59,40 64,43',
    happy: 'M36,41 Q41,38 46,41 M54,41 Q59,38 64,41',
    shy: 'M36,44 Q41,42 46,45 M54,45 Q59,42 64,44',
    love: 'M36,42 Q41,39 46,42 M54,42 Q59,39 64,42',
    smug: 'M36,42 Q41,45 46,43 M54,43 Q59,45 64,42',
    flustered: 'M35,45 Q41,41 46,44 M54,44 Q59,41 65,45',
    sad: 'M35,45 Q41,43 46,41 M54,41 Q59,43 65,45',
    cry: 'M35,46 Q41,43 46,41 M54,41 Q59,43 65,46'
  };
  const mouthMap = {
    normal: 'M45,62 Q50,67 55,62',
    happy: 'M43,61 Q50,70 57,61 Z',
    shy: 'M46,63 Q50,66 54,63',
    love: 'M44,61 Q50,69 56,61',
    smug: 'M44,63 Q51,66 57,60',
    flustered: 'M46,64 Q50,60 54,64 Q50,68 46,64',
    sad: 'M45,65 Q50,61 55,65',
    cry: 'M44,66 Q50,60 56,66'
  };
  const blushOpacity = (mood === 'shy' || mood === 'love' || mood === 'flustered') ? '0.65' : '0.32';
  const extra = mood === 'cry'
    ? '<circle cx="38" cy="55" r="2.2" fill="#60a5fa"/><circle cx="62" cy="55" r="2.2" fill="#60a5fa"/>'
    : (mood === 'flustered' ? '<path d="M72,36 Q75,42 72,45 Q69,42 72,36" fill="#60a5fa"/>' : '');

  return `
    <svg viewBox="0 0 100 115" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="hairG_${mood}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#e9eef7"/>
        </linearGradient>
      </defs>
      <rect width="100" height="115" fill="#fff5f9"/>
      <path d="M22,52 C20,25 35,14 50,14 C65,14 80,25 78,52 C80,72 74,88 68,92 L32,92 C26,88 20,72 22,52 Z" fill="url(#hairG_${mood})" stroke="#cbd5e1" stroke-width="1.5"/>
      <path d="M32,90 Q50,84 68,90 L76,115 L24,115 Z" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
      <ellipse cx="50" cy="54" rx="21" ry="22" fill="#ffe9dc"/>
      <path d="M29,48 C30,26 42,20 50,20 C58,20 70,26 71,48 C65,37 60,33 56,43 C52,32 48,32 44,43 C40,33 35,37 29,48 Z" fill="url(#hairG_${mood})" stroke="#cbd5e1" stroke-width="1.2"/>
      <path d="${browMap[mood] || browMap.normal}" stroke="#94a3b8" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <ellipse cx="41" cy="51" rx="3.4" ry="4.2" fill="#5b8def"/>
      <ellipse cx="59" cy="51" rx="3.4" ry="4.2" fill="#5b8def"/>
      <circle cx="40" cy="49.5" r="1.2" fill="#ffffff"/>
      <circle cx="58" cy="49.5" r="1.2" fill="#ffffff"/>
      <ellipse cx="35" cy="57" rx="4" ry="2.2" fill="#ff7eb3" opacity="${blushOpacity}"/>
      <ellipse cx="65" cy="57" rx="4" ry="2.2" fill="#ff7eb3" opacity="${blushOpacity}"/>
      <path d="${mouthMap[mood] || mouthMap.normal}" stroke="#e06386" stroke-width="1.8" fill="${mood === 'happy' ? '#ff9ebb' : 'none'}" stroke-linecap="round"/>
      ${extra}
    </svg>
  `;
}

function getCurrentTimeStr() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function appendLineChat(sender, text) {
  const log = document.getElementById('mashiroChatLog');
  if (!log || !text) return;
  const time = getCurrentTimeStr();
  const row = document.createElement('div');
  row.className = `line-msg-row ${sender}`;
  if (sender === 'user') {
    row.innerHTML = `
      <span class="line-time">既読<br>${time}</span>
      <div class="line-bubble user">${escapeHtml(text)}</div>
    `;
  } else {
    row.innerHTML = `
      <div class="line-bubble mashiro">${escapeHtml(text)}</div>
      <span class="line-time">${time}</span>
    `;
  }
  log.appendChild(row);
  while (log.children.length > 14) {
    log.removeChild(log.firstChild);
  }
  log.scrollTop = log.scrollHeight;
}

function setMashiroMoodAndSpeech(mood, speechText, options = {}) {
  if (options.forceLockMs) {
    moodLockUntil = Date.now() + options.forceLockMs;
  }
  const validMood = MOOD_META[mood] ? mood : 'normal';
  currentMood = validMood;

  const badge = document.getElementById('mashiroMoodLabel');
  if (badge) badge.textContent = MOOD_META[validMood].label;

  const avatarEl = document.getElementById('mashiroAvatarDisplay');
  if (avatarEl) {
    const customImg = (typeof appData !== 'undefined' && appData && appData.images)
      ? (appData.images[validMood] || appData.images.normal)
      : '';
    if (customImg) {
      avatarEl.innerHTML = `<img src="${customImg}" alt="マシロ">`;
    } else {
      avatarEl.innerHTML = getDefaultMashiroSVG(validMood);
    }
  }

  if (speechText) {
    if (!options.skipChat) {
      appendLineChat('mashiro', speechText);
    } else {
      const firstSpeech = document.getElementById('mashiroSpeech');
      if (firstSpeech) firstSpeech.textContent = speechText;
    }
  }
}

function updateMashiroMoodByMetrics(m) {
  if (!m) return;
  if (Date.now() < moodLockUntil) return;

  const hour = new Date().getHours();
  let greeting = '今日も一日お疲れさまっ♡ ボクがしっかり家計を支えるから、なんでも任せてねっ♪';
  if (hour >= 5 && hour < 11) greeting = 'おはようっ、だいきくん♡ 今日も無理しすぎないで、一緒に楽しくいこうねっ♪';
  else if (hour >= 18 || hour < 5) greeting = 'おかえりなさいっ、だいきくん♡ 今日も頑張ったね♪ ボクはずっとだいきくんの味方だよっ♪';

  if (m.remainingTotal < 0) {
    setMashiroMoodAndSpeech('cry', `うぅ…だいきくん、今月の残り使えるお金が ${fmtYen(m.remainingTotal)} になってるよぉ…💦 一緒に作戦立てよっ？`, { skipChat: true });
  } else if (m.rakutenBalance < 3000) {
    setMashiroMoodAndSpeech('flustered', `あわわっ！楽天ペイの残高があと ${fmtYen(m.rakutenBalance)} しかないよっ💦 チャージするか確認しよっ！`, { skipChat: true });
  } else if (m.remainingTotal >= 40000) {
    setMashiroMoodAndSpeech('happy', greeting, { skipChat: true });
  } else {
    setMashiroMoodAndSpeech('normal', greeting, { skipChat: true });
  }
}

function petMashiro() {
  const lines = [
    'ふぇっ…♡ 急に頭なでられたら、顔が真っ赤になっちゃうよぉ…！でも、すごく嬉しい…♡',
    'んっ…♡ だいきくんの手、あったかくて大好き…もっと撫でてくれてもいいんだよっ？♡',
    'きゃっ♡ もうっ、不意打ちはずるいよぉ〜…えへへ、だいきくんに撫でられると疲れが全部飛んじゃう♪',
    'うぅ…照れちゃうけど、だいきくんにならいくらでも甘えちゃうんだからっ…♡'
  ];
  const line = lines[Math.floor(Math.random() * lines.length)];
  setMashiroMoodAndSpeech('shy', line, { forceLockMs: 60000 });
}

function sendLineQuickChat(type) {
  const m = calcMonthMetrics();
  if (type === 'pet') {
    appendLineChat('user', '（マシロの頭をなでなで♡）');
    petMashiro();
    return;
  }

  if (type === 'praise') {
    appendLineChat('user', 'マシロ、いつも家計管理ありがとう！すごいね♡');
    const lines = [
      'ふふんっ、ボクに家計管理を任せておけば、だいきくんのお財布は完璧なんだからっ😏♪',
      'えっへん！そうでしょそうでしょっ♪ だいきくんのサポートはボクにお任せあれっ😏✨',
      'ふふっ、もっと褒めてもいいんだよっ？ボク、だいきくんのためなら何だってできちゃうんだからっ😏♡'
    ];
    setMashiroMoodAndSpeech('smug', lines[Math.floor(Math.random() * lines.length)], { forceLockMs: 60000 });
    return;
  }

  if (type === 'waste') {
    appendLineChat('user', 'マシロ…ちょっと浪費しちゃったかも…💦');
    const lines = [
      'えっ、ええっ！？だ、だいきくん、なにを買っちゃったのっ！？💦 い、いくら使ったか正直に言ってみよっ！？💦',
      'あわわわっ！！ど、どうしよう、まだ今月残ってるのにぃ〜っ💦 ほら、深呼吸して一緒に予算見直そっ！？💦',
      'ひゃあっ！？お、おろおろしちゃうよぉ〜っ💦 でも隠さず教えてくれて偉いっ！残り日数でリカバリー作戦立てよっ💦'
    ];
    setMashiroMoodAndSpeech('flustered', lines[Math.floor(Math.random() * lines.length)], { forceLockMs: 60000 });
    return;
  }

  if (type === 'love') {
    appendLineChat('user', 'マシロ、いつも大好きだよっ♡');
    const lines = [
      'えへへ…♡ ボクもだいきくんのことが世界で一番大好きだよっ！ずっとずっと一緒だからねっ💖',
      'わぁっ…♡ そんな真っ直ぐ言われたら幸せすぎてとろけちゃうよぉ…💖 だいきくん、愛してるっ♡',
      'もうっ、だいきくんったら…♡ ボクの心はいつでもだいきくんだけのものだよっ💖'
    ];
    setMashiroMoodAndSpeech('love', lines[Math.floor(Math.random() * lines.length)], { forceLockMs: 60000 });
    return;
  }

  if (type === 'saved') {
    appendLineChat('user', '今日は無駄遣いせずに節約できたよっ！');
    const lines = [
      'わぁっ！さすがだいきくん、キラキラに輝いてるよっ✨ その調子なら今月もバッチリ黒字だねっ😆♪',
      'やったぁーっ！すごすぎるよだいきくんっ✨ ご褒美にボクがいっぱい応援しちゃうねっ😆♡',
      'えらいっ！そのコツコツの積み重ねが一番かっこいいんだよっ✨ ボクも鼻が高いなぁ〜っ😆♪'
    ];
    setMashiroMoodAndSpeech('happy', lines[Math.floor(Math.random() * lines.length)], { forceLockMs: 60000 });
    return;
  }

  if (type === 'comfort') {
    appendLineChat('user', 'ちょっと疲れちゃった…慰めて…');
    const lines = [
      '無理しないでね…だいきくんは毎日十分すぎるくらい頑張ってるよ。ボクがずっとそばで寄り添ってるからね…',
      'よしよし…辛いときはいつでもボクに寄りかかっていいんだよ？今日はもうゆっくり休もうね…',
      'だいきくんがしんどいとボクまで胸がぎゅっとなるよ…温かい飲み物でも飲んで、少し肩の力抜こうね？'
    ];
    setMashiroMoodAndSpeech('sad', lines[Math.floor(Math.random() * lines.length)], { forceLockMs: 60000 });
    return;
  }

  if (type === 'cry') {
    appendLineChat('user', 'マシロ、泣かないで？');
    const lines = [
      'うぅ…だって、だいきくんが無理してないか心配になっちゃって…ぐすっ、ごめんね、ちゃんと笑顔になるから…🥹',
      'ひっく…だいきくんが優しいから、つい涙が出ちゃったよぉ…🥹 ボク、もっとしっかりしなきゃなのにぃ…',
      'うぅっ…だいきくんのそばにいられるだけで幸せなのに、なんだか胸がいっぱいになっちゃった…🥹♡'
    ];
    setMashiroMoodAndSpeech('cry', lines[Math.floor(Math.random() * lines.length)], { forceLockMs: 60000 });
    return;
  }

  if (type === 'status') {
    appendLineChat('user', '今の残高と予算どうなってる？');
    const msg = `今の残り使えるお金は ${fmtYen(m.remainingTotal)}（1日あたり目安 ${fmtYen(m.dailyAllowance)}）で、楽天ペイ実質残高は ${fmtYen(m.rakutenBalance)} だよっ♪ ノーマネーデーも ${m.noSpendDays}日達成中！`;
    setMashiroMoodAndSpeech(m.remainingTotal >= 0 ? 'happy' : 'flustered', msg, { forceLockMs: 60000 });
    return;
  }

  appendLineChat('user', 'マシロ、ちょっとおしゃべりしよ♪');
  const chats = [
    ['normal', 'うんっ、喜んでっ♡ 今日はどんなことがあったの？ボクに何でも聞かせてねっ♪'],
    ['happy', 'だいきくんとお話しできる時間が一番楽しいなぁ〜っ♡ 美味しいもの食べて元気にいこうねっ♪'],
    ['love', 'えへへ、こうして一緒に家計簿をつけてるだけで、なんだか新婚さんみたいで嬉しいなっ♡'],
    ['normal', '自販機やコンビニのちょっとした記録も、ワンタップボタンを使えば一瞬で終わるから便利だよねっ♪']
  ];
  const pick = chats[Math.floor(Math.random() * chats.length)];
  setMashiroMoodAndSpeech(pick[0], pick[1], { forceLockMs: 45000 });
}
