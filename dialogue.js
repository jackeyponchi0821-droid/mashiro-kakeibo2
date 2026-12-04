let mashiroChatHistory = [];

function formatLineTime() {
  const now = new Date();
  return `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function appendLineChatMessage(sender, text) {
  const log = document.getElementById('mashiroChatLog');
  if (!log) return;

  mashiroChatHistory.push({ sender, text, time: formatLineTime() });
  if (mashiroChatHistory.length > 25) {
    mashiroChatHistory.shift();
    if (log.firstElementChild) {
      log.removeChild(log.firstElementChild);
    }
  }

  const row = document.createElement('div');
  row.className = `line-msg-row ${sender}`;
  const timeStr = formatLineTime();

  if (sender === 'user') {
    row.innerHTML = `
      <div class="line-meta-col">
        <span class="line-read-mark">既読</span>
        <span>${timeStr}</span>
      </div>
      <div class="line-bubble user">${escapeHtml(text)}</div>
    `;
  } else {
    row.innerHTML = `
      <div class="line-bubble mashiro">${escapeHtml(text)}</div>
      <span class="line-time">${timeStr}</span>
    `;
  }

  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
}

function setMashiroMoodAndSpeech(mood, text, options = {}) {
  const safeMood = (typeof MOOD_META !== 'undefined' && MOOD_META[mood]) ? mood : 'normal';
  currentMood = safeMood;

  const badge = document.getElementById('mashiroMoodLabel');
  if (badge && typeof MOOD_META !== 'undefined') {
    badge.textContent = MOOD_META[safeMood].label;
  }

  const avatar = document.getElementById('mashiroAvatarDisplay');
  if (avatar) {
    const imgSrc = (typeof appData !== 'undefined' && appData.images) ? appData.images[safeMood] : '';
    if (imgSrc) {
      avatar.innerHTML = `<img src="${imgSrc}" alt="マシロ" style="width:100%;height:100%;object-fit:cover;">`;
    } else if (typeof getDefaultMashiroSVG === 'function') {
      avatar.innerHTML = getDefaultMashiroSVG(safeMood);
    }
  }

  if (text && !options.skipChat) {
    const initialBubble = document.getElementById('mashiroSpeech');
    if (initialBubble && mashiroChatHistory.length === 0) {
      initialBubble.textContent = text;
      mashiroChatHistory.push({ sender: 'mashiro', text, time: formatLineTime() });
    } else {
      appendLineChatMessage('mashiro', text);
    }
  }

  if (typeof renderMoodSelectorBar === 'function') {
    renderMoodSelectorBar();
  }
}

const EXACT_MOOD_LINES = {
  normal: [
    'だいきくん、今日も一日お疲れさまっ♡ ボクはずっと隣で応援してるからねっ♪',
    'にこにこ笑顔でいけば、今日のやりくりもきっとうまくいくよっ♡'
  ],
  happy: [
    'わぁ〜っ！キラキラ気分でテンション上がるねっ♪ 今日もいいことありそうっ😆✨',
    'すご〜いっ！うれしい気持ちがいっぱいだよ、だいきくん♡'
  ],
  shy: [
    'も、もうっ…急にそんな目で見られたら照れちゃうよぉ…😳💕',
    'えへへ、だいきくんにそう言われると顔がぽかぽかしちゃうな…♡'
  ],
  love: [
    'だいきくん、だーいすきっ♡ ボクの一番大切な人なんだからっ💖',
    'ぎゅ〜ってしたいな…♡ いつでもだいきくんの味方だよっ♪'
  ],
  proud: [
    'ふふんっ♪ どう？ボクにかかればバッチリでしょっ😏✨',
    'えっへん！今日もだいきくんと一緒にしっかり管理できてるもんねっ♪'
  ],
  panic: [
    'あわわっ💦 ちょっとドキドキしちゃうよぉっ！落ち着いて確認しよっ💦',
    'ひゃっ💦 びっくりしたぁ…！一緒にゆっくり整理しようねっ'
  ],
  worried: [
    'うーん、ちょっと心配になっちゃうな…😟 無理しすぎないでね、だいきくん。',
    'だいきくん、疲れてない？少しだけ気をつけながらいこうねっ…'
  ],
  cry: [
    'うぅっ…なんだか泣きそうになっちゃったよぉ…🥺 そばにいてね…？',
    'うるうる…😢 でもだいきくんと一緒ならきっと大丈夫だよねっ…'
  ]
};

function triggerExactMood(mood) {
  const safeMood = (typeof MOOD_META !== 'undefined' && MOOD_META[mood]) ? mood : 'normal';
  const label = (typeof MOOD_META !== 'undefined' && MOOD_META[safeMood]) ? MOOD_META[safeMood].label : safeMood;
  appendLineChatMessage('user', `（${label}のマシロを見せて♡）`);
  const candidates = EXACT_MOOD_LINES[safeMood] || ['だいきくん、呼んだ？♡'];
  const line = candidates[Math.floor(Math.random() * candidates.length)];
  setMashiroMoodAndSpeech(safeMood, line);
}

function updateMashiroMoodByMetrics(m) {
  if (!m) return;
  const foodSpent = (m.varByCat && m.varByCat['食費、日用品']) || 0;
  const foodBudget = (m.variableBudgets && m.variableBudgets['食費、日用品']) || 35000;
  const foodRatio = foodBudget > 0 ? foodSpent / foodBudget : 0;

  if (m.rakutenBalance < 0 || m.varSpentConfirmed > m.varBudgetTotal) {
    setMashiroMoodAndSpeech('cry', `うぅっ…だいきくん、予算オーバーしちゃったよぉ…🥺 一緒に明日から節約がんばろっ…？`);
  } else if (m.rakutenBalance < 3000 || foodRatio > 0.88) {
    setMashiroMoodAndSpeech('panic', `あわわっ💦 楽天ペイ残高があと ${fmtYen(m.rakutenBalance)} しかないよっ！今月は慎重にいこうねっ💦`);
  } else if (m.rakutenBalance < 6000 || foodRatio > 0.75) {
    setMashiroMoodAndSpeech('worried', `だいきくん、楽天ペイの残高があと ${fmtYen(m.rakutenBalance)} だよ〜。少しだけペース気をつけようねっ😟`);
  } else if (m.noSpendDays >= 5) {
    setMashiroMoodAndSpeech('proud', `ふふんっ♪ ノーマネーデー ${m.noSpendDays}日達成！ボクとだいきくんの節約コンビは最強だねっ😏✨`);
  } else if (m.savingsTotal >= 100000) {
    setMashiroMoodAndSpeech('happy', `わぁ〜っ！今月も ${fmtYen(m.savingsTotal)} しっかり貯蓄できてるねっ♪ だいきくん本当にすごいよぉ♡`);
  } else {
    setMashiroMoodAndSpeech('normal', `だいきくん、今月の使える残りはあと ${fmtYen(m.remainingTotal)} だよっ♪ ボクもずっと応援してるからねっ♡`);
  }
}

function sendLineQuickChat(type) {
  const m = calcMonthMetrics();
  const h = new Date().getHours();

  if (type === 'chat') {
    appendLineChatMessage('user', 'マシロ、ちょっとおしゃべりしよ♪');
    let timeGreet = '今日も一日お疲れさまっ♡';
    if (h >= 5 && h < 11) timeGreet = 'おはよっ、だいきくん♡ 朝ごはんはちゃんと食べた？';
    else if (h >= 11 && h < 17) timeGreet = 'こんにちはっ♪ お昼からも無理しすぎないでね♡';
    else if (h >= 17 && h < 23) timeGreet = 'おかえりなさいっ、だいきくん♡ 今日も頑張ったね♪';
    else timeGreet = '夜遅くまでお疲れさまっ♡ そろそろゆっくり休もうね？';

    const lines = [
      { mood: 'normal', text: `${timeGreet} ボクはずっとだいきくんの味方だよっ♪` },
      { mood: 'happy', text: `今月もうノーマネーデーが ${m.noSpendDays}日もあるんだよっ！すっごく順調だねっ😆✨` },
      { mood: 'proud', text: `ふふんっ、ボクに家計管理を任せておけば、だいきくんのお財布は完璧なんだからっ😏♪` },
      { mood: 'love', text: `えへへ、だいきくんとこうしてお話ししてる時間が、ボクいちばん幸せだなぁ…♡` }
    ];
    const pick = lines[Math.floor(Math.random() * lines.length)];
    setMashiroMoodAndSpeech(pick.mood, pick.text);
  } else if (type === 'pet') {
    appendLineChatMessage('user', '（マシロの頭をやさしくなでる）');
    petMashiro(true);
  } else if (type === 'status') {
    appendLineChatMessage('user', '今の残高とペースどうかな？');
    if (m.rakutenBalance < 0 || m.varSpentConfirmed > m.varBudgetTotal) {
      setMashiroMoodAndSpeech('cry', `うぅっ…実は今ちょっと予算オーバー気味なのぉ…🥺 残りは ${fmtYen(m.remainingTotal)} だから、ここから一緒に引き締めよっ…？`);
    } else if (m.rakutenBalance < 4000) {
      setMashiroMoodAndSpeech('panic', `あわわっ💦 楽天ペイの残りが ${fmtYen(m.rakutenBalance)} になってるよっ！1日あたり ${fmtYen(m.dailyAllowance)} 以内に抑えれば大丈夫だからねっ💦`);
    } else {
      setMashiroMoodAndSpeech('proud', `ばっちりだよっ😏✨ 楽天ペイ残高は ${fmtYen(m.rakutenBalance)} で、1日あたり ${fmtYen(m.dailyAllowance)} まで使えるペース！完璧だねっ♪`);
    }
  } else if (type === 'praise') {
    appendLineChatMessage('user', '今日も頑張ったから褒めてほしいな♡');
    const praiseLines = [
      { mood: 'love', text: `だいきくん、今日も本当に偉いよぉ〜っ♡ いつも頑張ってくれてありがとう、だーいすきっ💖` },
      { mood: 'shy', text: `もうっ、そんな甘えられたらボクまで照れちゃうよぉ…😳♡ ぎゅーってしてあげるから元気出してねっ♪` },
      { mood: 'happy', text: `よ〜しよしよしっ♡ 毎日コツコツ家計簿つけてるだいきくんは、世界一かっこいい旦那さまだよっ😆✨` }
    ];
    const pick = praiseLines[Math.floor(Math.random() * praiseLines.length)];
    setMashiroMoodAndSpeech(pick.mood, pick.text);
  }
}

function petMashiro(fromChat = false) {
  if (!fromChat) {
    appendLineChatMessage('user', '（なでなで♡）');
  }
  const lines = [
    { mood: 'shy', text: `ふにゃっ…♡ 急に頭なでられたら照れちゃうよぉ、だいきくんっ😳` },
    { mood: 'love', text: `えへへ…だいきくんの手、あったかくて大好きっ♡ もっと褒めてもいいんだよ？💖` },
    { mood: 'happy', text: `わぁっ♪ ボクもだいきくんのこと、毎日すっごく応援してるからねっ！いつもありがとう♡` },
    { mood: 'proud', text: `むふふっ、なでなでしてくれたお礼に、ボクがもっとしっかり家計管理しちゃうもんねっ😏✨` },
    { mood: 'shy', text: `も、もうっ…そんなに優しくされたら、家計簿の計算まちがえちゃうよぉ〜っ😳💕` }
  ];
  const pick = lines[Math.floor(Math.random() * lines.length)];
  setMashiroMoodAndSpeech(pick.mood, pick.text);
}
