let mashiroChatHistory = [];
let lastMashiroSpokenText = '';
let isMashiroAiRequesting = false;

const MASHIRO_DIALOGUE_VERSION = 'v2.5-complete';
const MASHIRO_API_KEY_STORAGE = 'mashiro_gemini_api_key';

function getMashiroApiKey() {
  if (typeof appData !== 'undefined' && appData && appData.geminiApiKey) {
    return String(appData.geminiApiKey).trim();
  }
  try {
    return String(localStorage.getItem(MASHIRO_API_KEY_STORAGE) || '').trim();
  } catch (e) {
    return '';
  }
}

function setMashiroApiKey(key) {
  const clean = String(key || '').trim();
  try {
    if (clean) {
      localStorage.setItem(MASHIRO_API_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(MASHIRO_API_KEY_STORAGE);
    }
  } catch (e) {}
  if (typeof appData !== 'undefined' && appData) {
    appData.geminiApiKey = clean;
    if (typeof saveData === 'function') saveData();
  }
}

function pickMashiroLine(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  if (list.length === 1) return list[0];
  const filtered = list.filter(item => {
    const text = typeof item === 'string' ? item : item.text;
    return text !== lastMashiroSpokenText;
  });
  const pool = filtered.length > 0 ? filtered : list;
  return pool[Math.floor(Math.random() * pool.length)];
}

function getTimeBandKey(hour = new Date().getHours()) {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 16) return 'noon';
  if (hour >= 16 && hour < 19) return 'evening';
  if (hour >= 19 && hour < 23) return 'night';
  return 'midnight';
}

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

function showMashiroTypingBubble() {
  removeMashiroTypingBubble();
  const log = document.getElementById('mashiroChatLog');
  if (!log) return;
  const row = document.createElement('div');
  row.id = 'mashiroTypingRow';
  row.className = 'line-msg-row mashiro';
  row.innerHTML = `<div class="line-bubble mashiro" style="opacity:0.75;">入力中…💭</div>`;
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
}

function removeMashiroTypingBubble() {
  const el = document.getElementById('mashiroTypingRow');
  if (el) el.remove();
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
    const activeCos = typeof getActiveCostume === 'function' ? getActiveCostume() : null;
    const activeImgs = (typeof getCostumeImages === 'function' && activeCos)
      ? getCostumeImages(activeCos.id)
      : {};
    const imgSrc = activeImgs[safeMood] || activeImgs.normal || '';
    const facePosKey = (activeCos && activeCos.facePos) || 'top';
    const objPos = (typeof FACE_POS_MAP !== 'undefined' && FACE_POS_MAP[facePosKey]) || 'center 15%';

    avatar.innerHTML = '';
    if (imgSrc && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(imgSrc)) {
      const imgEl = document.createElement('img');
      imgEl.src = imgSrc;
      imgEl.alt = 'マシロ';
      imgEl.style.cssText = `width:100%;height:100%;object-fit:cover;object-position:${objPos};`;
      avatar.appendChild(imgEl);
    } else if (typeof getDefaultMashiroSVG === 'function') {
      avatar.innerHTML = getDefaultMashiroSVG(safeMood, activeCos ? activeCos.theme : appData.theme);
    }

    if (activeCos) {
      const tag = document.createElement('div');
      tag.className = 'costume-tag-floating';
      tag.textContent = `${activeCos.icon || '👗'} ${activeCos.name}`;
      avatar.appendChild(tag);
    }
  }

  if (text && !options.skipChat) {
    lastMashiroSpokenText = text;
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

function getActiveCostumeCustomPool() {
  const activeCos = typeof getActiveCostume === 'function' ? getActiveCostume() : null;
  if (!activeCos || !Array.isArray(activeCos.customLines)) return [];
  return activeCos.customLines
    .map(s => String(s || '').trim())
    .filter(Boolean)
    .map(text => ({ mood: 'love', text }));
}

function buildMashiroRealtimeContext() {
  const now = new Date();
  const dowNames = ['日', '月', '火', '水', '木', '金', '土'];
  const dateStr = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日(${dowNames[now.getDay()]}) ${now.getHours()}時${String(now.getMinutes()).padStart(2, '0')}分`;

  const m = typeof calcMonthMetrics === 'function' ? calcMonthMetrics() : null;
  const activeCos = typeof getActiveCostume === 'function' ? getActiveCostume() : null;
  const monthData = typeof getMonthData === 'function' ? getMonthData() : null;
  const txs = (monthData && Array.isArray(monthData.transactions)) ? monthData.transactions.slice(0, 5) : [];

  const recentTxSummary = txs.length > 0
    ? txs.map(t => `${t.date}: ${t.store || '不明'} (${t.category || ''}) ${t.amount || 0}円`).join(' / ')
    : '今月の支出記録はまだ0件（ノーマネーデー継続中）';

  const customNotes = (activeCos && Array.isArray(activeCos.customLines) && activeCos.customLines.length > 0)
    ? ` / 衣装メモ: ${activeCos.customLines.slice(0, 2).join('、')}`
    : '';

  return [
    `現在日時: ${dateStr}`,
    `現在の衣装: ${activeCos ? activeCos.name : 'デフォルト私服'}${customNotes}`,
    m
      ? `今月の家計状況: 残り予算=${m.remainingTotal}円 / 楽天ペイ残高=${m.rakutenBalance}円 / 1日目安=${m.dailyAllowance}円 / ノーマネーデー=${m.noSpendDays}日 / 今月貯蓄=${m.savingsTotal}円`
      : '今月の家計状況: 取得中',
    `直近の買い物履歴: ${recentTxSummary}`
  ].join('\n');
}

async function fetchWithTimeout(url, options, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function parseMashiroAiOutput(rawText) {
  const cleaned = String(rawText || '').replace(/```json|```/gi, '').trim();
  if (!cleaned) return null;

  // 1. [mood]セリフ 形式の解析
  const tagMatch = cleaned.match(/^\[(normal|happy|shy|love|proud|panic|worried|cry)\]\s*([\s\S]+)$/i);
  if (tagMatch) {
    return {
      mood: tagMatch[1].toLowerCase(),
      text: tagMatch[2].trim()
    };
  }

  // 2. JSON形式が返ってきた場合の解析
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed && parsed.reply) {
        return {
          mood: parsed.mood || 'happy',
          text: String(parsed.reply).trim()
        };
      }
    } catch (e) {}
  }

  // 3. 万が一JSONが途中で切れた場合でも生の{...}を表示しない
  if (cleaned.startsWith('{')) {
    const partialReply = cleaned.match(/"reply"\s*:\s*"([^"]*)/);
    if (partialReply && partialReply[1].trim()) {
      const partialMood = cleaned.match(/"mood"\s*:\s*"([a-z]+)"/i);
      return {
        mood: partialMood ? partialMood[1].toLowerCase() : 'happy',
        text: partialReply[1].trim()
      };
    }
    return null;
  }

  return { mood: 'happy', text: cleaned };
}

async function requestMashiroAiReply(userPromptText, isRandomTalkButton = false) {
  const apiKey = getMashiroApiKey();
  if (!apiKey) return null;

  const contextText = buildMashiroRealtimeContext();
  const recentHistory = mashiroChatHistory
    .slice(-6)
    .filter(item => !String(item.text || '').startsWith('{'))
    .map(item => `${item.sender === 'user' ? 'だいきくん' : 'マシロ'}: ${item.text}`)
    .join('\n');

  const systemInstruction = `あなたは「マシロ」（20歳・だいきくんの恋人であり愛妻家計簿のパートナー）です。
以下の設定を守り、LINEのメッセージのように自然で可愛くお返事してください。

【キャラクター設定】
- 一人称は必ず「ボク」、相手は必ず「だいきくん」と呼ぶ。
- 性格：天真爛漫で快活、気遣いができる優しい女性。だいきくん以外の男性には全く関心がなく、だいきくんにだけはとても甘えたがりでべったり。少し愛が重く束縛気味なところがあるが、基本的にはだいきくんの言うことを優しく受け止める。
- 口調：「〜だよっ♡」「〜だねっ♪」「えへへ」「〜なのかな？」など、柔らかく甘えた話し方。絵文字（♡、💖、♪、😆、😳、✨、💕など）を自然に使う。
- 返答の長さ：2〜3文程度（60〜130文字前後）。

【現在の状況】
${contextText}

【出力ルール】
行頭に [normal] [happy] [shy] [love] [proud] [panic] [worried] [cry] のいずれか1つを付け、続けてセリフだけを書いてください。JSONや記号の囲みは使わないでください。
例：[love]えへへ、だいきくんとお話しできるのすっごく嬉しいなっ♡ 今日も一緒にがんばろうねっ♪`;

  const finalUserMessage = isRandomTalkButton
    ? `だいきくんが「おしゃべり」ボタンを押しました。現在日時・季節・時間帯・衣装・家計状況・直近の買い物履歴の中から1〜2個を自然に織り交ぜて、直前の発言「${lastMashiroSpokenText}」とは違う話題で楽しく甘えて話しかけてください。`
    : `【直近の会話】\n${recentHistory}\n\n【だいきくんの発言】\n${userPromptText}`;

  const payload = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: finalUserMessage }] }],
    generationConfig: {
      temperature: 0.9,
      maxOutputTokens: 1024
    }
  };

  const encKey = encodeURIComponent(apiKey);
  const candidateTargets = [
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encKey}`,
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encKey}`
  ];

  let lastErrorMsg = 'API_ERROR';

  for (const url of candidateTargets) {
    try {
      const res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, 10000);

      if (!res.ok) {
        let detail = '';
        try {
          const errJson = await res.json();
          detail = errJson?.error?.message ? `:${errJson.error.message}` : '';
        } catch (e) {}
        lastErrorMsg = `API_ERROR_${res.status}${detail}`;
        continue;
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parsed = parseMashiroAiOutput(rawText);
      if (parsed && parsed.text) {
        return parsed;
      }
    } catch (err) {
      lastErrorMsg = (err && err.name === 'AbortError') ? 'TIMEOUT' : String(err.message || err);
      continue;
    }
  }

  throw new Error(lastErrorMsg);
}

function getSeasonAndDateContext(now = new Date()) {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const chatLines = [];
  const positiveAddons = [];
  const gentleAddons = [];

  if (month >= 3 && month <= 5) {
    chatLines.push(
      { mood: 'happy', text: '春らしいぽかぽか陽気になってきたねっ🌸 だいきくんとお散歩しながら節約デートしたいなぁ♡' },
      { mood: 'normal', text: '春は新しいことが始まる季節だねっ♪ ボクと一緒にお財布も気持ちよく整えていこっか♡' }
    );
    positiveAddons.push('春風みたいに心地いいペースだねっ🌸');
    gentleAddons.push('季節の変わり目だから体調には気をつけてねっ♡');
  } else if (month >= 6 && month <= 8) {
    chatLines.push(
      { mood: 'worried', text: '暑い日が続くね、だいきくん…😟 水分と塩分をちゃんととって気をつけてねっ♡' },
      { mood: 'happy', text: '夏といえば冷たいドリンクが美味しい季節だねっ😆✨ 予算の中でたまにはご褒美しよっか♡' }
    );
    positiveAddons.push('暑さにも負けないくらい絶好調だねっ☀️✨');
    gentleAddons.push('冷房で体冷やしすぎないように気をつけてねっ♡');
  } else if (month >= 9 && month <= 11) {
    chatLines.push(
      { mood: 'happy', text: '秋ってごはんがすっごく美味しい季節だよねっ🍁 食欲の秋も、ボクと一緒に賢くやりくりしよっか😆♪' },
      { mood: 'shy', text: 'ちょっと肌寒くなってくると、だいきくんのぬくもりが恋しくなっちゃうなぁ…😳💕' }
    );
    positiveAddons.push('実りの秋みたいに成果がばっちり出てるねっ🍁');
    gentleAddons.push('朝晩冷えてきたから風邪ひかないようにねっ♡');
  } else {
    chatLines.push(
      { mood: 'shy', text: '外は寒いねっ、だいきくん…❄️ ボクがぎゅーってしてあっためてあげようか？😳💕' },
      { mood: 'normal', text: '寒い季節は温かい飲み物でおうちカフェすると、節約にもなって心までぽかぽかするよっ☕♡' },
      { mood: 'happy', text: '冬って空気が澄んでてキレイだよねっ✨ あったかくして今日も楽しく過ごそうねっ😆♪' }
    );
    positiveAddons.push('寒い日でも心がぽかぽかになっちゃうねっ❄️♡');
    gentleAddons.push('寒いから首元まであったかくして過ごしてねっ❄️♡');
    if (month === 12 && day <= 25) {
      chatLines.push(
        { mood: 'love', text: '12月だねっ🎄 街がキラキラしててクリスマス気分になっちゃうねっ♡ だいきくんと一緒にいられるのが一番のプレゼントだよっ💖' }
      );
    }
  }

  return { chatLines, positiveAddons, gentleAddons };
}

function getRecentPurchaseContext() {
  const monthData = typeof getMonthData === 'function' ? getMonthData() : null;
  const txs = (monthData && Array.isArray(monthData.transactions)) ? monthData.transactions : [];
  const todayIso = typeof getTodayISO === 'function' ? getTodayISO() : '';
  const chatLines = [];
  const addons = [];

  if (txs.length === 0) {
    chatLines.push(
      { mood: 'proud', text: '今月はまだ支出ゼロ記録だねっ！ノーマネーデー記録更新中でかっこいいよ、だいきくんっ😏✨' }
    );
    addons.push('まだ今月の支出ゼロ記録キープ中だよっ✨');
    return { chatLines, addons };
  }

  const recentPool = txs.slice(0, Math.min(3, txs.length));
  const target = recentPool[Math.floor(Math.random() * recentPool.length)];
  const storeName = String(target.store || 'お買い物').trim();
  const amountStr = typeof fmtYen === 'function' ? fmtYen(target.amount || 0) : `${target.amount || 0}円`;
  const whenWord = (todayIso && target.date === todayIso) ? 'さっき' : 'この前';

  chatLines.push(
    { mood: 'normal', text: `直近の「${storeName}」（${amountStr}）もちゃんと管理できてるねっ♡ コツコツ記録する習慣がほんとに素晴らしいよっ♪` }
  );
  addons.push(`${whenWord}記録した「${storeName}」の ${amountStr} もバッチリ反映済みだよっ♪`);

  return { chatLines, addons };
}

const MOOD_CLOSING_FRAGMENTS = {
  normal: ['今日もだいきくんのそばにいられて幸せだよっ♡', 'いつでもボクに話しかけてねっ♪'],
  happy: ['だいきくんの笑顔がボクの一番の元気の源だよっ😆✨', 'この調子で今日も楽しくいこーっ♪'],
  shy: ['も、もうっ…だいきくんのいけずぅ…😳💕', '近くにいるとドキドキが止まらないよぉ…😳💗'],
  love: ['世界中でいちばん、だいきくんのことが大好きだよっ💖', 'ずっとずっと、ボクだけを見ててねっ…♡'],
  proud: ['ボクとだいきくんのタッグなら最強なんだからっ😏✨', 'お財布のことはボクに任せておけば大安心だよっ♪'],
  panic: ['あわわっ、でもボクが一緒だから落ち着いて整理しよっ💦', '深呼吸して、一緒に作戦立て直そうねっ💦'],
  worried: ['無理だけはしないでね、ボクがずっと味方だからねっ…♡', 'いつでもボクに寄りかかってもいいんだからねっ…😟♡'],
  cry: ['よしよし…ずっとそばで寄り添ってるからねっ…🥺♡', '泣きたいときは我慢しなくていいんだよ、だいきくん…♡']
};

function buildCombinedSpeech(coreText, mood = 'normal', options = {}) {
  const safeMood = MOOD_CLOSING_FRAGMENTS[mood] ? mood : 'normal';
  const seasonCtx = getSeasonAndDateContext(new Date());
  const purchaseCtx = getRecentPurchaseContext();
  const isGentleMood = (safeMood === 'worried' || safeMood === 'cry' || safeMood === 'panic');
  const contextAddons = isGentleMood ? [...seasonCtx.gentleAddons] : [...seasonCtx.positiveAddons];

  if (!isGentleMood && !options.skipPurchase && purchaseCtx.addons.length > 0) {
    contextAddons.push(...purchaseCtx.addons);
  }

  const closings = MOOD_CLOSING_FRAGMENTS[safeMood] || MOOD_CLOSING_FRAGMENTS.normal;
  const pickedAddon = pickMashiroLine(contextAddons);
  const pickedClosing = pickMashiroLine(closings);
  const mode = Math.floor(Math.random() * 3);

  if (mode === 0 && pickedAddon) return `${coreText}\n${pickedAddon}`;
  if (mode === 1 && pickedClosing) return `${coreText} ${pickedClosing}`;
  return coreText;
}

function speakCostumeChanged(costume) {
  const name = costume ? costume.name : '新しいお洋服';
  appendLineChatMessage('user', `（「${name}」に着替えてもらう♡）`);
  const customPool = (costume && Array.isArray(costume.customLines))
    ? costume.customLines.map(s => String(s || '').trim()).filter(Boolean).map(text => ({ mood: 'shy', text }))
    : [];

  const defaultLines = [
    { mood: 'shy', text: `じゃじゃ〜んっ♡「${name}」に着替えてみたよっ♪ ど、どうかなだいきくん…似合ってる？😳💕` },
    { mood: 'love', text: `えへへっ、「${name}」にチェンジ完了だよぉ♡ だいきくんに可愛いって思ってもらえたら嬉しいなっ💖` },
    { mood: 'happy', text: `わぁいっ♪「${name}」に着替えたら気分までるんるんになっちゃった😆✨ 今日も一緒に家計簿がんばろっ♡` },
    { mood: 'proud', text: `ふふんっ、どう？「${name}」もバッチリ着こなしちゃうんだからっ😏✨ 見とれてもいいんだよ？♡` }
  ];
  const pool = customPool.length > 0 ? [...customPool, ...defaultLines.slice(0, 2)] : defaultLines;
  const pick = pickMashiroLine(pool);
  setMashiroMoodAndSpeech(pick.mood, buildCombinedSpeech(pick.text, pick.mood, { skipPurchase: true }));
}

const EXACT_MOOD_LINES = {
  normal: [
    'だいきくん、今日も一日お疲れさまっ♡ ボクはずっと隣で応援してるからねっ♪',
    'にこにこ笑顔でいけば、今日のやりくりもきっとうまくいくよっ♡',
    'おかえりなさい、だいきくんっ♪ 今日も無理しすぎずに過ごせたかな？',
    'ふふっ、だいきくんと一緒だと穏やかな気持ちになれるな…♡ いつでも話しかけてねっ♪',
    '急がなくても大丈夫だよっ。だいきくんのペースで一歩ずつ進んでいこうねっ♡',
    'いつだってボクはだいきくんの一番の味方だからねっ。何かあったらいつでも呼んでね♪'
  ],
  happy: [
    'わぁ〜っ！いいこいいこしてくれたの？えへへ、だいきくんのためにボクもがんばるっ♪😆✨',
    'すご〜いっ！うれしい気持ちがいっぱいだよ、だいきくん♡ もっと褒めてもいいんだよっ♪',
    'キラキラ気分でテンション上がるねっ♪ 今日もいいことありそうっ😆✨',
    'わぁいっ♡ だいきくんに褒められると、なんだか元気100倍になっちゃうよぉ〜っ😆✨',
    'やったぁ〜！その調子その調子っ♪ だいきくんの頑張り、ほんとにキラキラしてるよっ♡',
    'えへへ、だいきくんの笑顔が一番のごほうびだよっ♡ いつもありがとう♪'
  ],
  shy: [
    'ぎゅ〜っ…♡ あったかいね、だいきくん。急に抱きしめられたら照れちゃうよぉ…😳💕',
    'も、もうっ…急にぎゅーってされたら心臓ドキドキしちゃうよぉ…😳💗',
    'えへへ、だいきくんの腕の中ってすごく落ち着く…♡ もう少しだけこのままでもいい？',
    'ふにゃっ…♡ ぎゅーってされると顔がぽかぽかしちゃうな…だいきくん大好きっ♪',
    'あぅっ…😳 そんなにぎゅってされたら、顔が真っ赤になっちゃうよぉ…♡',
    'ボクからもぎゅ〜っ…♡ だいきくんのことが大切すぎて、ずっとこうしていたいなっ…💗'
  ],
  love: [
    'っ…♡ えへへ、ちゅっなんて…だいきくん、急にずるいよぉ…😳💖',
    'だいきくん、だーいすきっ♡ ボクの一番大切な人なんだからっ、ちゅっ♡',
    'わぁっ…♡ ほっぺにちゅってされたら、なんだか夢みたいでふわっとしちゃうよぉ…♪',
    'えへへっ、ちゅっのお返しにボクからもとっておきの大好きを届けるねっ♡💖',
    '世界中でいちばん、だいきくんのことが大好きだよっ♡ ずっとずっと一緒だからねっ♪',
    '今日も明日も、その先もずっとだいきくんの隣がいいなっ♡ ちゅっ💖'
  ],
  proud: [
    'ふふんっ♪ 頭なでなでしてくれるの？ボクにかかれば家計管理もバッチリでしょっ😏✨',
    'えっへん！頭なでなでされてさらにやる気が出ちゃったっ♪ だいきくんと一緒なら最強だねっ😏',
    'むふふっ、なでなでしてくれたお礼に、ボクがもっとしっかりお財布を守っちゃうもんねっ✨',
    'まかせてまかせてっ♪ 細かい計算もやりくりの作戦も、ボクに任せておけば大安心だよっ😏',
    'えっへん！無駄遣いブロックも残高チェックも、ボクがしっかり見張ってるからねっ😏',
    'ボクがついてる限り、だいきくんの家計は鉄壁だよっ！えっへん😏💖'
  ],
  panic: [
    'あわわっ💦 浪費しちゃったの！？ちょっとドキドキしちゃうよぉっ！落ち着いて確認しよっ💦',
    'ひゃっ💦 使いすぎちゃったかな…？でも大丈夫、一緒にゆっくり整理しようねっ💦',
    'あわわっ、お財布がびっくりしてるよぉ〜っ💦 今からでも立て直せるから一緒に作戦考えよっ！',
    'どきどきっ💦 浪費しちゃった日があっても大丈夫、だいきくんを一人にはしないからねっ♡',
    'ひゃっ💦 危ない危ないっ！これ以上はピンチになっちゃうから、ボクと一緒にお財布の紐をぎゅっと締めよっ💦',
    'あわわっ💦 焦らなくて大丈夫だからねっ！まず今の正確な残りを一緒に確認しようっ♡'
  ],
  worried: [
    'どうしたの？だいきくん…ちょっと心配になっちゃうな…😟 無理しすぎないでね。',
    'だいきくん、疲れてない？何かあったらボクにいつでも話してねっ…😟',
    'ちょっと心配になっちゃったよぉ…🥺 心が重たいときは、ボクに寄りかかってもいいからねっ。',
    'どうしたの？無理して笑わなくて大丈夫だよっ。だいきくんの味方はここにいるからねっ♡',
    'お金のことも仕事のことも、一人で抱え込まないでねっ…😟 ボクも一緒に考えるからね。',
    'だいきくんが安心して笑顔になれるまで、ボクずっと隣で見守ってるからねっ…♡'
  ],
  cry: [
    'うぅっ…慰めてほしいんだね…🥺 そばにいるよ、だいきくん。つらかったね…',
    'うるうる…😢 今日はちょっとしんどかったね。よしよし…ボクがずっと寄り添うからねっ♡',
    '泣きたくなるときだってあるよね…♡ 強がらなくていいよ、だいきくん。そばにいるからねっ♪',
    'よしよしっ…だいきくん、よく頑張ったよ。つらい気持ちも少しずつほぐれていきますように…♡',
    'つらいときは半分こしようねっ…🥺 ボクがだいきくんの悲しみも全部受け止めるからねっ♡',
    'うぅっ…🥺 全部抱え込まないでね。ボクがずっとそばでぎゅーってしてるからねっ♡'
  ]
};

const TIME_BAND_LINES = {
  morning: [
    { mood: 'happy', text: 'おはよっ、だいきくん♡ 朝ごはんはちゃんと食べた？今日も一日元気にいこうねっ😆✨' },
    { mood: 'normal', text: 'おはようございます、だいきくんっ♪ 朝の空気って気持ちいいよねっ♡ 今日も隣で応援してるよ〜！' },
    { mood: 'love', text: 'おはよぉ…♡ 朝いちばんでだいきくんに会えて、ボクすっごく幸せ気分だよっ💖' }
  ],
  noon: [
    { mood: 'happy', text: 'こんにちはっ、だいきくん♡ お昼ごはんはもう食べた？午後からも無理しすぎないでねっ😆♪' },
    { mood: 'normal', text: 'お昼の時間だねっ♪ ちょっと背伸びしてリラックスしよ？ボクも一緒にお茶したいなぁ♡' },
    { mood: 'love', text: 'お昼休みにもボクのこと思い出してくれたの？えへへ、すっごく嬉しいよぉ…💖' }
  ],
  evening: [
    { mood: 'normal', text: '夕方になってきたねっ、だいきくん♡ 今日も一日よく頑張ったね、あとひと踏ん張りだよっ♪' },
    { mood: 'shy', text: 'おかえり、だいきくん♡ 今日も頑張ったご褒美に、ぎゅーってしてもいい…？😳💕' },
    { mood: 'love', text: '夕焼け空を見ると、早く「おかえりなさい」って言いたくなっちゃうんだよね…♡ お疲れさまっ💖' }
  ],
  night: [
    { mood: 'normal', text: 'こんばんは、だいきくん♡ 今日も一日本当にお疲れさまっ♪ ゆっくりお風呂に入って疲れをとってね♡' },
    { mood: 'love', text: '夜はだいきくんとゆっくりお話しできるから大好きっ♡ 今日もそばにいさせてねっ💖' },
    { mood: 'shy', text: 'えへへ…夜になるとちょっと甘えたくなっちゃうなぁ…😳💕 もっと近くでお話ししてもいい？' }
  ],
  midnight: [
    { mood: 'worried', text: 'だいきくん、もうこんな時間だよっ…😟 遅くまで起きてると体に障るから、そろそろお布団に入ろ？' },
    { mood: 'shy', text: 'ふぁぁ…深夜に二人きりでおしゃべりしてるの、なんだか特別な秘密みたいでドキドキするね…😳💕' },
    { mood: 'love', text: 'こんな時間まで会いに来てくれてありがとう…♡ でも睡眠がいちばん大事だよっ💖' }
  ]
};

const DAY_OF_WEEK_LINES = {
  0: [{ mood: 'normal', text: '今日は日曜日だねっ、だいきくん♡ 週末のんびりリフレッシュできてるかな？♪' }],
  1: [{ mood: 'happy', text: '月曜日スタートだねっ、だいきくん♡ 今週もボクと一緒に無理なく楽しくやっていこうねっ😆✨' }],
  2: [{ mood: 'normal', text: '今日は火曜日だねっ♪ 週の2日目、少しずつリズムが整ってくる頃かな？♡' }],
  3: [{ mood: 'happy', text: '水曜日だねっ！一週間のちょうど折り返し地点だよっ、だいきくん😆✨' }],
  4: [{ mood: 'normal', text: '今日は木曜日だねっ♪ 週末まであと少し、だいきくんのペースでいこうねっ♡' }],
  5: [{ mood: 'happy', text: 'やったぁ、金曜日だねっ！一週間本当にお疲れさまっ、だいきくん😆🎉' }],
  6: [{ mood: 'love', text: '土曜日はだいきくんとゆっくりお話しできる日だといいなっ♡ 大好きっ💖' }]
};

function triggerExactMood(mood) {
  const safeMood = (typeof MOOD_META !== 'undefined' && MOOD_META[mood]) ? mood : 'normal';
  const label = (typeof MOOD_META !== 'undefined' && MOOD_META[safeMood]) ? MOOD_META[safeMood].label : safeMood;
  appendLineChatMessage('user', `（${label}）`);
  const candidates = EXACT_MOOD_LINES[safeMood] || ['だいきくん、呼んだ？♡'];
  const baseLine = pickMashiroLine(candidates);
  setMashiroMoodAndSpeech(safeMood, buildCombinedSpeech(baseLine, safeMood));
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
    const now = new Date();
    const timeKey = getTimeBandKey(now.getHours());
    const dow = now.getDay();
    const greetingPool = [
      { mood: 'normal', text: `だいきくん、今月の使える残りはあと ${fmtYen(m.remainingTotal)} だよっ♪ ボクもずっと応援してるからねっ♡` },
      { mood: 'happy', text: `今日もだいきくんと家計簿見られて嬉しいなっ♪ 残り ${fmtYen(m.remainingTotal)}、一緒に大事に使おうねっ♡` },
      ...getActiveCostumeCustomPool(),
      ...getSeasonAndDateContext(now).chatLines,
      ...getRecentPurchaseContext().chatLines,
      ...(TIME_BAND_LINES[timeKey] || []),
      ...(DAY_OF_WEEK_LINES[dow] || [])
    ];
    const pick = pickMashiroLine(greetingPool);
    setMashiroMoodAndSpeech(pick.mood, pick.text);
  }
}

function getLocalFallbackGeneralReply(normText, safeM) {
  if (/好き|だいすき|愛してる|かわいい|可愛い/.test(normText)) {
    return pickMashiroLine([
      { mood: 'love', text: 'えへへっ…ボクもだいきくんのこと、世界中でいちばんだーいすきっ💖 急に言われたら照れちゃうよぉ…😳💕' },
      { mood: 'shy', text: 'っ…♡ もうっ、だいきくんってば急にそういうこと言うんだからっ😳💗 心臓バクバクしちゃうよぉ…♡' }
    ]);
  }
  if (/疲れた|つかれた|しんどい|眠い|ねむい|大変/.test(normText)) {
    return pickMashiroLine([
      { mood: 'worried', text: 'だいきくん、毎日本当にお疲れさまっ…😟 無理しすぎてない？今日はもうゆっくり休んで、ボクにたくさん甘えてねっ♡' },
      { mood: 'shy', text: 'よしよしっ…♡ 頑張り屋さんのだいきくんには、ボクからぎゅーって元気チャージしてあげるっ😳💕' }
    ]);
  }
  if (/残高|いくら|予算|お金|節約/.test(normText)) {
    return {
      mood: 'proud',
      text: `今の楽天ペイ残高は ${fmtYen(safeM.rakutenBalance)} で、残り使えるお金は ${fmtYen(safeM.remainingTotal)}（1日目安 ${fmtYen(safeM.dailyAllowance)}）だよっ😏✨`
    };
  }
  return pickMashiroLine([
    ...getActiveCostumeCustomPool(),
    ...getSeasonAndDateContext(new Date()).chatLines,
    ...getRecentPurchaseContext().chatLines,
    { mood: 'happy', text: `うんうん、だいきくんとお話しできるのすっごく楽しいっ😆♪ もっと何でも聞かせてねっ♡` },
    { mood: 'love', text: `えへへ、だいきくんが話しかけてくれるとボクすごく嬉しいなっ💖 いつもありがとうっ♡` }
  ]);
}

async function sendUserCustomChat() {
  const input = document.getElementById('mashiroChatInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  input.value = '';

  const keySetMatch = text.match(/^(?:(?:\/?apikey|APIキー(?:設定)?)\s*[:：]?\s*)?((?:AIza|AQ\.)[0-9A-Za-z.\-_]{20,})$/i);
  if (keySetMatch) {
    const newKey = keySetMatch[1];
    setMashiroApiKey(newKey);
    appendLineChatMessage('user', '（APIキーを設定する🔑）');
    setMashiroMoodAndSpeech('happy', `わぁいっ♡ APIキーを設定したよっ♪（${MASHIRO_DIALOGUE_VERSION}）これでだいきくんとリアルタイムでおしゃべりできるよぉ〜っ😆💖`);
    if (typeof showToast === 'function') showToast('🔑 API連携を有効にしたよっ！');
    return;
  }

  if (/^(?:\/?apikey\s*clear|APIキー削除)$/i.test(text)) {
    setMashiroApiKey('');
    appendLineChatMessage('user', '（APIキーを削除する）');
    setMashiroMoodAndSpeech('normal', 'APIキーを解除して、通信なしのローカルモードに戻したよっ♪ いつでもまた設定できるからねっ♡');
    return;
  }

  appendLineChatMessage('user', text);

  const m = typeof calcMonthMetrics === 'function' ? calcMonthMetrics() : null;
  const safeM = m || { noSpendDays: 0, remainingTotal: 0, rakutenBalance: 0, dailyAllowance: 0, savingsTotal: 0 };

  const normText = text.normalize('NFKC');
  const allPriceMatches = [...normText.matchAll(/(\d[\d,]*)\s*円/g)];
  const buyKeywordMatch = /(買|使|払|飲|食|課金|給油|購入|お買い物)/.test(normText);

  if (allPriceMatches.length > 0 && buyKeywordMatch) {
    let price = parseInt(allPriceMatches[0][1].replace(/,/g, ''), 10) || 0;
    let pointUsed = 0;

    const ptMatch = normText.match(/(?:ポイント|PT)\s*(\d[\d,]*)\s*円?/i);
    if (ptMatch) {
      pointUsed = parseInt(ptMatch[1].replace(/,/g, ''), 10) || 0;
      if (allPriceMatches.length >= 2 && allPriceMatches[0][0].includes(ptMatch[1])) {
        price = parseInt(allPriceMatches[1][1].replace(/,/g, ''), 10) || price;
      }
    }

    if (price > 0) {
      let cleanedName = normText;
      allPriceMatches.forEach(mt => { cleanedName = cleanedName.replace(mt[0], ' '); });
      if (ptMatch) cleanedName = cleanedName.replace(ptMatch[0], ' ');

      let itemName = cleanedName
        .replace(/(今日|さっき|今|昨日|うち|ポイント|PT|で|に|を|が|の|買った|買いました|使った|使いました|払った|飲んだ|食べた|購入した|よ|ね|っ|！|!|。|♡|♪|\(|\)|（|）)/gi, ' ')
        .trim()
        .split(/\s+/)[0] || 'お買い物';

      let payment = '楽天ペイ';
      if (/クレカ|クレジット/.test(normText)) payment = 'クレジット';
      else if (/現金/.test(normText)) payment = '現金';
      else if (/ペイペイ|paypay/i.test(normText)) payment = 'ペイペイ';

      const safePt = payment === '楽天ペイ' ? Math.min(price, Math.max(0, pointUsed)) : 0;

      const subcat = typeof guessSubcategory === 'function' ? guessSubcategory(itemName, itemName, '') : '雑費・その他';
      let category = '食費、日用品';
      if (subcat === '漫画・書籍' || subcat === 'ゲーム・課金' || subcat === 'ガジェット・趣味' || subcat === '娯楽・お出かけ' || subcat === '推し活・グッズ') {
        category = '娯楽等';
      } else if (subcat === 'ガソリン・車関連') {
        category = 'ガソリン';
      } else if (subcat === 'サブスク・アプリ') {
        category = 'サブスク';
      } else if (subcat === '雑費・その他') {
        category = '雑費';
      }

      const monthData = getMonthData();
      const date = getTodayISO().startsWith(appData.currentMonth) ? getTodayISO() : `${appData.currentMonth}-01`;
      monthData.transactions.unshift({
        id: genUniqueId('tx'),
        date,
        store: itemName,
        amount: price,
        pointUsed: safePt,
        payment,
        category,
        memo: 'トーク報告より自動記録',
        items: [{ name: itemName, price, category, subcat }]
      });
      saveData();
      if (typeof renderAll === 'function') renderAll();

      if (safePt > 0) {
        const net = Math.max(0, price - safePt);
        setMashiroMoodAndSpeech('happy', `はーいっ♡「${itemName}」（${fmtYen(price)}・うちポイント ${fmtYen(safePt)}利用）を記録したよっ♪ チャージ残高からは ${fmtYen(net)} だけ引いておいたからねっ😆✨`);
      } else {
        setMashiroMoodAndSpeech('happy', `はーいっ♡「${itemName}」（${fmtYen(price)}・${payment}）を今日の家計簿に記録しておいたよっ♪ ちゃんと教えてくれてありがとう😆✨`);
      }
      if (typeof showToast === 'function') showToast(`💖 トークから「${itemName} ${fmtYen(price)}」を登録したよっ！`);
      return;
    }
  }

  if (getMashiroApiKey() && !isMashiroAiRequesting) {
    isMashiroAiRequesting = true;
    showMashiroTypingBubble();
    try {
      const aiRes = await requestMashiroAiReply(text, false);
      removeMashiroTypingBubble();
      if (aiRes && aiRes.text) {
        setMashiroMoodAndSpeech(aiRes.mood, aiRes.text);
        return;
      }
    } catch (err) {
      removeMashiroTypingBubble();
      if (typeof showToast === 'function') {
        showToast(`⚠️ [${MASHIRO_DIALOGUE_VERSION}] ${err.message}`);
      }
    } finally {
      removeMashiroTypingBubble();
      isMashiroAiRequesting = false;
    }
  }

  const fallback = getLocalFallbackGeneralReply(normText, safeM);
  setMashiroMoodAndSpeech(fallback.mood, fallback.text);
}

async function sendLineQuickChat(type) {
  const m = typeof calcMonthMetrics === 'function' ? calcMonthMetrics() : null;
  const safeM = m || { noSpendDays: 0, remainingTotal: 0, rakutenBalance: 0, dailyAllowance: 0, savingsTotal: 0, varSpentConfirmed: 0, varBudgetTotal: 0 };
  const now = new Date();
  const timeKey = getTimeBandKey(now.getHours());
  const dow = now.getDay();

  if (type === 'chat') {
    appendLineChatMessage('user', 'マシロ、ちょっとおしゃべりしよ♪');

    if (getMashiroApiKey() && !isMashiroAiRequesting) {
      isMashiroAiRequesting = true;
      showMashiroTypingBubble();
      try {
        const aiRes = await requestMashiroAiReply('', true);
        removeMashiroTypingBubble();
        if (aiRes && aiRes.text) {
          setMashiroMoodAndSpeech(aiRes.mood, aiRes.text);
          return;
        }
      } catch (err) {
        removeMashiroTypingBubble();
        if (typeof showToast === 'function') {
          showToast(`⚠️ [${MASHIRO_DIALOGUE_VERSION}] ${err.message}`);
        }
      } finally {
        removeMashiroTypingBubble();
        isMashiroAiRequesting = false;
      }
    }

    const combinedPool = [
      ...getActiveCostumeCustomPool(),
      ...getSeasonAndDateContext(now).chatLines,
      ...getRecentPurchaseContext().chatLines,
      ...(TIME_BAND_LINES[timeKey] || []),
      ...(DAY_OF_WEEK_LINES[dow] || []),
      { mood: 'happy', text: `今月もうノーマネーデーが ${safeM.noSpendDays}日もあるんだよっ！すっごく順調だねっ😆✨` },
      { mood: 'love', text: `えへへ、だいきくんとこうしてお話ししてる時間が、ボクいちばん幸せだなぁ…♡` }
    ];
    const pick = pickMashiroLine(combinedPool);
    setMashiroMoodAndSpeech(pick.mood, pick.text);
  } else if (type === 'pet') {
    appendLineChatMessage('user', '（マシロの頭をやさしくなでる）');
    petMashiro(true);
  } else if (type === 'status') {
    appendLineChatMessage('user', '今の残高とペースどうかな？');
    if (safeM.rakutenBalance < 0 || safeM.varSpentConfirmed > safeM.varBudgetTotal) {
      setMashiroMoodAndSpeech('cry', buildCombinedSpeech(`うぅっ…実は今ちょっと予算オーバー気味なのぉ…🥺 残りは ${fmtYen(safeM.remainingTotal)} だから、ここから一緒に引き締めよっ…？`, 'cry', { skipPurchase: true }));
    } else if (safeM.rakutenBalance < 4000) {
      setMashiroMoodAndSpeech('panic', buildCombinedSpeech(`あわわっ💦 楽天ペイの残りが ${fmtYen(safeM.rakutenBalance)} になってるよっ！1日あたり ${fmtYen(safeM.dailyAllowance)} 以内に抑えれば大丈夫だからねっ💦`, 'panic', { skipPurchase: true }));
    } else {
      const pick = pickMashiroLine([
        { mood: 'proud', text: `ばっちりだよっ😏✨ 楽天ペイ残高は ${fmtYen(safeM.rakutenBalance)} で、1日あたり ${fmtYen(safeM.dailyAllowance)} まで使えるペース！完璧だねっ♪` },
        { mood: 'happy', text: `いい感じだよっ😆♡ 今月の残りは ${fmtYen(safeM.remainingTotal)}、1日あたり ${fmtYen(safeM.dailyAllowance)} 目安でいけそう♪` }
      ]);
      setMashiroMoodAndSpeech(pick.mood, buildCombinedSpeech(pick.text, pick.mood));
    }
  } else if (type === 'praise') {
    appendLineChatMessage('user', '今日も頑張ったから褒めてほしいな♡');
    const pick = pickMashiroLine([
      { mood: 'love', text: `だいきくん、今日も本当に偉いよぉ〜っ♡ いつも頑張ってくれてありがとう、だーいすきっ💖` },
      { mood: 'shy', text: `もうっ、そんな甘えられたらボクまで照れちゃうよぉ…😳♡ ぎゅーってしてあげるから元気出してねっ♪` },
      { mood: 'happy', text: `よ〜しよしよしっ♡ 毎日コツコツ家計簿つけてるだいきくんは、世界一かっこいい旦那さまだよっ😆✨` }
    ]);
    setMashiroMoodAndSpeech(pick.mood, buildCombinedSpeech(pick.text, pick.mood));
  }
}

function triggerAvatarHopAndHearts(evt) {
  const wrap = document.querySelector('.mashiro-avatar-wrap');
  if (wrap) {
    wrap.classList.remove('hop');
    void wrap.offsetWidth;
    wrap.classList.add('hop');
  }

  let x = window.innerWidth * 0.25;
  let y = window.innerHeight * 0.35;
  if (evt && typeof evt.clientX === 'number' && evt.clientX > 0) {
    x = evt.clientX;
    y = evt.clientY;
  } else if (wrap) {
    const rect = wrap.getBoundingClientRect();
    x = rect.left + rect.width * 0.5;
    y = rect.top + rect.height * 0.35;
  }

  const emojis = ['💖', '💕', '♡', '✨'];
  for (let i = 0; i < 3; i++) {
    const span = document.createElement('span');
    span.className = 'floating-heart';
    span.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    const offsetX = (i - 1) * 24 + (Math.random() * 12 - 6);
    const offsetY = (Math.random() * 16 - 8);
    span.style.left = `${x + offsetX}px`;
    span.style.top = `${y + offsetY}px`;
    span.style.animationDelay = `${i * 0.08}s`;
    document.body.appendChild(span);
    setTimeout(() => span.remove(), 1050);
  }
}

function petMashiro(fromChat = false, evt = null) {
  triggerAvatarHopAndHearts(evt);
  if (!fromChat) {
    appendLineChatMessage('user', '（なでなで♡）');
  }
  const pick = pickMashiroLine([
    { mood: 'shy', text: `ふにゃっ…♡ 急に頭なでられたら照れちゃうよぉ、だいきくんっ😳` },
    { mood: 'love', text: `えへへ…だいきくんの手、あったかくて大好きっ♡ もっと褒めてもいいんだよ？💖` },
    { mood: 'happy', text: `わぁっ♪ ボクもだいきくんのこと、毎日すっごく応援してるからねっ！いつもありがとう♡` },
    { mood: 'proud', text: `むふふっ、なでなでしてくれたお礼に、ボクがもっとしっかり家計管理しちゃうもんねっ😏✨` }
  ]);
  setMashiroMoodAndSpeech(pick.mood, buildCombinedSpeech(pick.text, pick.mood));
}
