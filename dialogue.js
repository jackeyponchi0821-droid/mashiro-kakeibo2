let mashiroChatHistory = [];
let lastMashiroSpokenText = '';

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
    { mood: 'proud', text: `ふふんっ、どう？「${name}」もバッチリ着こなしちゃうんだからっ😏✨ 見とれてもいいんだよ？♡` },
    { mood: 'shy', text: `お着替えお待たせしましたっ♡「${name}」はどうかな…？だいきくんの好みにぴったりだといいなっ😳💗` }
  ];
  const pool = customPool.length > 0 ? [...customPool, ...defaultLines.slice(0, 2)] : defaultLines;
  const pick = pickMashiroLine(pool);
  setMashiroMoodAndSpeech(pick.mood, pick.text);
}

const EXACT_MOOD_LINES = {
  normal: [
    'だいきくん、今日も一日お疲れさまっ♡ ボクはずっと隣で応援してるからねっ♪',
    'にこにこ笑顔でいけば、今日のやりくりもきっとうまくいくよっ♡',
    'おかえりなさい、だいきくんっ♪ 今日も無理しすぎずに過ごせたかな？',
    'ふふっ、だいきくんと一緒だと穏やかな気持ちになれるな…♡ いつでも話しかけてねっ♪',
    '今日の歩みもちゃんと積み重なってるよっ♡ ゆっくり深呼吸してひと息つこ♪',
    'お茶でも淹れよっか？だいきくんがほっとできる時間、ボクも一緒に過ごしたいなっ♡',
    '今日もだいきくんの顔が見られて、ボクすっごく安心しちゃった♪',
    '急がなくても大丈夫だよっ。だいきくんのペースで一歩ずつ進んでいこうねっ♡',
    '小さな節約も毎日の頑張りも、ボクは全部ちゃんと見てるからねっ♪',
    'お財布の中身も心の余裕も、ボクと一緒にゆっくり整えていこっか♡',
    'だいきくんが隣にいてくれるだけで、なんでもない日も特別な日になるんだよっ♪',
    '肩の力、ちょっと抜いてみよ？ボクがそばにいるから安心してねっ♡',
    '今日も一生懸命頑張ったんだもん、自分のこともたくさん労わってあげてねっ♪',
    '明日はどんな一日にしよっか？だいきくんが笑顔で過ごせるようにボクもお手伝いするねっ♡',
    'いつだってボクはだいきくんの一番の味方だからねっ。何かあったらいつでも呼んでね♪'
  ],
  happy: [
    'わぁ〜っ！いいこいいこしてくれたの？えへへ、だいきくんのためにボクもがんばるっ♪😆✨',
    'すご〜いっ！うれしい気持ちがいっぱいだよ、だいきくん♡ もっと褒めてもいいんだよっ♪',
    'キラキラ気分でテンション上がるねっ♪ 今日もいいことありそうっ😆✨',
    'えへへっ、だいきくんにいいこいいこされると、しっぽが振れちゃいそうなくらい嬉しいなっ♡',
    'やったねっ♪ 毎日のちょっとした積み重ねが、大きな安心につながるんだよねっ♡',
    'わぁいっ♡ だいきくんに褒められると、なんだか元気100倍になっちゃうよぉ〜っ😆✨',
    'ふふっ、嬉しいことがあるとボクまでぴょんぴょん跳ねたくなっちゃうっ♪',
    'やったぁ〜！その調子その調子っ♪ だいきくんの頑張り、ほんとにキラキラしてるよっ♡',
    'えへへ、もっと撫でてくれてもいいんだよ？だいきくんの手、だーいすきっ😆💕',
    'すっごく嬉しいっ！今日という日が、だいきくんにとって最高にハッピーな日になりますようにっ♪',
    'わぁ〜っ、なんだか心がぽかぽかして笑顔が止まらないよぉ〜っ♡',
    'さすがだいきくんっ！ボクの自慢のパートナーなんだからっ😆✨',
    'いいこいいこしてもらったお返しに、ボクからもとびっきりの笑顔をプレゼントっ♡',
    'やったね、大成功っ♪ この調子で楽しくやりくり続けていこうねっ😆',
    'だいきくんが嬉しそうだと、ボクはそれの100倍くらい嬉しくなっちゃうんだよっ♡'
  ],
  shy: [
    'ぎゅ〜っ…♡ あったかいね、だいきくん。急に抱きしめられたら照れちゃうよぉ…😳💕',
    'も、もうっ…急にぎゅーってされたら心臓ドキドキしちゃうよぉ…😳💗',
    'えへへ、だいきくんの腕の中ってすごく落ち着く…♡ もう少しだけこのままでもいい？',
    'ふにゃっ…♡ ぎゅーってされると顔がぽかぽかしちゃうな…だいきくん大好きっ♪',
    'ぎゅーってしてくれてありがとう、だいきくん♡ ボクもめいっぱい抱きしめ返すねっ💕',
    'あぅっ…😳 そんなにぎゅってされたら、顔が真っ赤になっちゃうよぉ…♡',
    'だいきくんの匂いとぬくもりで、頭がふわ〜ってしちゃう…♡ 離したくないなっ…',
    'も、もう…ずるいよぉ、だいきくんっ😳💕 そんなふうに甘えられたら断れないじゃん…♡',
    'ふふっ、ぎゅーってするとお互いの元気チャージができるねっ…♡ もうちょっとだけ、ね？',
    'わっ…！びっくりしたけど、すっごく嬉しいっ…😳💗 だいきくん、あったかいね…♡',
    'えへへ…だいきくんに独り占めされてるみたいで、なんだか照れくさいなっ…💕',
    'ドキドキする音がだいきくんに聞こえちゃいそう…😳♡ 責任とってずっとそばにいてね？',
    'んっ…♡ ぎゅーってされると、一日の疲れが全部とろけちゃうみたいだよぉ…♪',
    'だいきくんってば、急にそういうことするんだから…😳💕 でも、すっごく幸せっ♡',
    'ボクからもぎゅ〜っ…♡ だいきくんのことが大切すぎて、ずっとこうしていたいなっ…💗'
  ],
  love: [
    'っ…♡ えへへ、ちゅっなんて…だいきくん、急にずるいよぉ…😳💖',
    'だいきくん、だーいすきっ♡ ボクの一番大切な人なんだからっ、ちゅっ♡',
    'わぁっ…♡ ほっぺにちゅってされたら、なんだか夢みたいでふわっとしちゃうよぉ…♪',
    'えへへっ、ちゅっのお返しにボクからもとっておきの大好きを届けるねっ♡💖',
    'だいきくんのそういうところ、ほんとに大好きっ♡ いつでも甘えてねっ♪',
    'んっ…♡ もう一回してもいい…？だいきくんのこと、もっと好きになっちゃうよぉ…💖',
    '世界中でいちばん、だいきくんのことが大好きだよっ♡ ずっとずっと一緒だからねっ♪',
    'えへへ、今のは反則だよぉ〜っ😳💖 嬉しすぎて家計簿の数字がハートに見えちゃうっ♡',
    'だいきくんからの愛情たっぷり受け取ったよっ♡ ボクの愛も全部受け止めてねっ💖',
    'ちゅっ…♡ ふふっ、だいきくんが照れてる顔も可愛いなぁ…なんてねっ♪💕',
    'どんなときでも、ボクの心はいつもだいきくんのそばにあるからねっ♡ 大好きっ💖',
    'あぅ…♡ そんなに優しくされたら、ボクもうだいきくんから離れられなくなっちゃうよぉ…💕',
    '今日も明日も、その先もずっとだいきくんの隣がいいなっ♡ ちゅっ💖',
    'だいきくんに愛されてるって実感できて、ボクは世界一の幸せ者だよぉ…♡',
    '大好きが溢れて止まらないよぉ〜っ💖 だいきくん、いつも本当にありがとうっ♡'
  ],
  proud: [
    'ふふんっ♪ 頭なでなでしてくれるの？ボクにかかれば家計管理もバッチリでしょっ😏✨',
    'えっへん！頭なでなでされてさらにやる気が出ちゃったっ♪ だいきくんと一緒なら最強だねっ😏',
    'むふふっ、なでなでしてくれたお礼に、ボクがもっとしっかりお財布を守っちゃうもんねっ✨',
    'よしっ、いい調子だよっ♪ 頭なでなでされるの、だいきくんの手が優しくて大好きっ♡',
    'ふふんっ、今日のだいきくんもすごく頑張ってるもんねっ♪ 胸を張っていこーっ😏✨',
    'まかせてまかせてっ♪ 細かい計算もやりくりの作戦も、ボクに任せておけば大安心だよっ😏',
    'えへへんっ、もっと褒めてくれてもいいんだよ？ボク、だいきくんのために毎日勉強してるんだからっ✨',
    'ふふんっ♪ この調子なら今月の家計簿も花マル間違いなしだねっ😏💮',
    'だいきくんのサポート役は、世界中の誰にも譲らないんだからっ♪ 任せてねっ😏✨',
    'むふふっ、頭なでなでパワーでボクの計算スピードが3倍になっちゃったかもっ😏♪',
    'いい感じだねっ！だいきくんとボクのタッグなら、どんな目標だって達成できるよっ✨',
    'えっへん！無駄遣いブロックも残高チェックも、ボクがしっかり見張ってるからねっ😏',
    'ふふんっ、だいきくんが頼りにしてくれるのが一番嬉しいんだからっ♪ もっと頼ってねっ✨',
    'よしよし、完璧な流れだねっ😏✨ 今日もスマートにお財布管理していこうっ♪',
    'ボクがついてる限り、だいきくんの家計は鉄壁だよっ！えっへん😏💖'
  ],
  panic: [
    'あわわっ💦 浪費しちゃったの！？ちょっとドキドキしちゃうよぉっ！落ち着いて確認しよっ💦',
    'ひゃっ💦 使いすぎちゃったかな…？でも大丈夫、一緒にゆっくり整理しようねっ💦',
    'あわわっ、お財布がびっくりしてるよぉ〜っ💦 今からでも立て直せるから一緒に作戦考えよっ！',
    'うわぁっ💦 つい買っちゃったんだね…！責めたりしないから、まずは残りを一緒に見ようねっ💦',
    'どきどきっ💦 浪費しちゃった日があっても大丈夫、だいきくんを一人にはしないからねっ♡',
    'ひゃあぁっ💦 予想外の出費があると心臓が跳ねちゃうよぉ…！深呼吸して残高チェックしよっ💦',
    'あわわわっ💦 ちょっとペース早いかもっ！明日からノーマネーデーを作って取り返そうねっ💦',
    'うぅっ、お財布がスリムになりすぎてボクもあわあわしちゃうよぉ〜っ💦 一緒に引き締めよっ！',
    'まっ、待ってだいきくんっ💦 一旦ストップして、今月あと何日あるか一緒に数えよっか…！',
    'ひぃっ💦 誘惑に負けちゃったんだね…わかるよぉ、でもここからはボクがしっかりブレーキかけるからねっ💦',
    'あわわっ💦 レシートの数字見てびっくりしちゃった…！でもちゃんと記録しただいきくんは偉いよっ💦',
    'どきどき…💦 大丈夫、まだリカバリーできる範囲だから、一緒にお財布会議しよっ！',
    'うわわっ💦 ちょっと贅沢しちゃったね…！その分、おうちごはんで楽しく節約しよっかっ💦',
    'ひゃっ💦 危ない危ないっ！これ以上はピンチになっちゃうから、ボクと一緒にお財布の紐をぎゅっと締めよっ💦',
    'あわわっ💦 焦らなくて大丈夫だからねっ！まず今の正確な残りを一緒に確認しようっ♡'
  ],
  worried: [
    'どうしたの？だいきくん…ちょっと心配になっちゃうな…😟 無理しすぎないでね。',
    'だいきくん、疲れてない？何かあったらボクにいつでも話してねっ…😟',
    'うーん、なんだか気になることがあるのかな？ゆっくりでいいから教えてね、だいきくん♡',
    'ちょっと心配になっちゃったよぉ…🥺 心が重たいときは、ボクに寄りかかってもいいからねっ。',
    'どうしたの？無理して笑わなくて大丈夫だよっ。だいきくんの味方はここにいるからねっ♡',
    'なんだか元気がなさそうに見えて…😟 ちゃんとご飯食べてる？睡眠もとれてるかな？',
    'お金のことも仕事のことも、一人で抱え込まないでねっ…😟 ボクも一緒に考えるからね。',
    '眉間にしわ寄ってない？だいきくんがしんどいと、ボクもすごく心配になっちゃうよぉ…🥺',
    'ちょっと立ち止まって休憩しよっか。頑張り屋さんのだいきくんだから、無理してないか気になっちゃうの…😟',
    '何かモヤモヤすることがあったのかな？ボクに話して少しでも心が軽くなるなら、いくらでも聞くよっ♡',
    '大丈夫？体調悪かったりしない？あったかくしてゆっくりしようねっ…😟',
    'うーん…なんだか放っておけないよぉ。ボクにできることがあったら何でも言ってね、だいきくん♡',
    '焦らなくていいんだよ。うまくいかない日があっても、だいきくんの価値は変わらないからねっ…😟',
    'ちょっと顔色が曇ってる気がして心配だよぉ…🥺 今日はもう難しいこと考えずに休もう？',
    'だいきくんが安心して笑顔になれるまで、ボクずっと隣で見守ってるからねっ…♡'
  ],
  cry: [
    'うぅっ…慰めてほしいんだね…🥺 そばにいるよ、だいきくん。つらかったね…',
    'うるうる…😢 今日はちょっとしんどかったね。よしよし…ボクがずっと寄り添うからねっ♡',
    'うぅっ…だいきくんが悲しいと、ボクも胸がぎゅっとなるよぉ…🥺 一緒にゆっくり休もうね。',
    '泣きたくなるときだってあるよね…♡ 強がらなくていいよ、だいきくん。そばにいるからねっ♪',
    'よしよしっ…だいきくん、よく頑張ったよ。つらい気持ちも少しずつほぐれていきますように…♡',
    'うぅ…🥺 もう我慢しなくていいんだよ？ボクの前では弱音だってたっぷり吐いていいんだからっ…♡',
    'ぐすっ…😢 だいきくんがこんなに頑張ってるのに、つらい思いするなんて悲しいよぉ…よしよしっ♡',
    'ぎゅってしてあげるから、少しだけ目を閉じて深呼吸しよ…🥺 ボクがずっと頭なでなでするからねっ…',
    'うるうる…😢 大丈夫だよ、失敗したって落ち込んだって、ボクは絶対にだいきくんを嫌いになったりしないからっ♡',
    'うぅっ…涙が出そうになっちゃうよぉ…🥺 だいきくんの心が早く元気になりますように…♡',
    'よしよし、いい子いい子…♡ 今日はもう何もしなくていいから、ボクに甘えてゆっくりしてねっ😢',
    'つらいときは半分こしようねっ…🥺 ボクがだいきくんの悲しみも全部受け止めるからねっ♡',
    'ぐすっ…だいきくんが一生懸命やってるの、ボクが一番知ってるよぉ…😢 だから自分を責めないでねっ♡',
    'そばにいるからね、どこにも行かないからねっ…🥺 落ち着くまでずっと手を握ってるよっ♡',
    'うるうる…😢 明日になったらきっと少しだけ空が晴れるよ。それまでボクがずっと寄り添ってるからねっ♡'
  ]
};

const TIME_BAND_LINES = {
  morning: [
    { mood: 'happy', text: 'おはよっ、だいきくん♡ 朝ごはんはちゃんと食べた？今日も一日元気にいこうねっ😆✨' },
    { mood: 'normal', text: 'おはようございます、だいきくんっ♪ 朝の空気って気持ちいいよねっ♡ 今日も隣で応援してるよ〜！' },
    { mood: 'love', text: 'おはよぉ…♡ 朝いちばんでだいきくんに会えて、ボクすっごく幸せ気分だよっ💖' },
    { mood: 'proud', text: 'おはよっ♪ 朝のうちに今日の予算をちらっと確認しておくと、無駄遣いゼロに近づくよっ😏✨' },
    { mood: 'shy', text: 'ふぁ…おはよっ、だいきくん♡ 朝から優しい顔見たら、なんだか照れちゃうなぁ…😳💕' }
  ],
  noon: [
    { mood: 'happy', text: 'こんにちはっ、だいきくん♡ お昼ごはんはもう食べた？午後からも無理しすぎないでねっ😆♪' },
    { mood: 'normal', text: 'お昼の時間だねっ♪ ちょっと背伸びしてリラックスしよ？ボクも一緒にお茶したいなぁ♡' },
    { mood: 'proud', text: 'ふふんっ、ランチのあとにレシートをぱぱっと記録しておくと、あとがすっごく楽ちんだよっ😏✨' },
    { mood: 'love', text: 'お昼休みにもボクのこと思い出してくれたの？えへへ、すっごく嬉しいよぉ…💖' },
    { mood: 'worried', text: '午後になると眠くなったり、つい甘いものが欲しくなったりするよね…😟 一緒に予算と相談しよっか？' }
  ],
  evening: [
    { mood: 'normal', text: '夕方になってきたねっ、だいきくん♡ 今日も一日よく頑張ったね、あとひと踏ん張りだよっ♪' },
    { mood: 'happy', text: 'おかえりなさいっ♪ 夕方のスーパーはお惣菜が割引になる時間だから、賢く使えば大勝利だねっ😆✨' },
    { mood: 'worried', text: 'お腹がすいてる時間帯にお買い物に行くと、つい買いすぎちゃうから気をつけようねっ…😟♡' },
    { mood: 'love', text: '夕焼け空を見ると、早く「おかえりなさい」って言いたくなっちゃうんだよね…♡ お疲れさまっ💖' },
    { mood: 'shy', text: 'おかえり、だいきくん♡ 今日も頑張ったご褒美に、ぎゅーってしてもいい…？😳💕' }
  ],
  night: [
    { mood: 'normal', text: 'こんばんは、だいきくん♡ 今日も一日本当にお疲れさまっ♪ ゆっくりお風呂に入って疲れをとってね♡' },
    { mood: 'happy', text: '夜のリラックスタイムだねっ♪ 今日の家計簿もバッチリ締めて、気持ちよく一日を終えよっか😆✨' },
    { mood: 'love', text: '夜はだいきくんとゆっくりお話しできるから大好きっ♡ 今日もそばにいさせてねっ💖' },
    { mood: 'shy', text: 'えへへ…夜になるとちょっと甘えたくなっちゃうなぁ…😳💕 もっと近くでお話ししてもいい？' },
    { mood: 'proud', text: '寝る前に今日の支出と残高を10秒だけチェックすると、お金が貯まる習慣になるんだってっ😏✨' }
  ],
  midnight: [
    { mood: 'worried', text: 'だいきくん、もうこんな時間だよっ…😟 遅くまで起きてると体に障るから、そろそろお布団に入ろ？' },
    { mood: 'shy', text: 'ふぁぁ…深夜に二人きりでおしゃべりしてるの、なんだか特別な秘密みたいでドキドキするね…😳💕' },
    { mood: 'normal', text: '夜更かしさんだねっ♡ 眠れなくなっちゃったの？ボクがずっと隣にいるから安心して目を閉じてね♪' },
    { mood: 'love', text: 'こんな時間まで頑張ってたり、ボクに会いに来てくれたりしてありがとう…♡ でも睡眠がいちばん大事だよっ💖' }
  ]
};

const DAY_OF_WEEK_LINES = {
  0: [{ mood: 'normal', text: '今日は日曜日だねっ、だいきくん♡ 週末のんびりリフレッシュできてるかな？♪' }],
  1: [{ mood: 'happy', text: '月曜日スタートだねっ、だいきくん♡ 今週もボクと一緒に無理なく楽しくやっていこうねっ😆✨' }],
  2: [{ mood: 'normal', text: '今日は火曜日だねっ♪ 週の2日目、少しずつリズムが整ってくる頃かな？♡' }],
  3: [{ mood: 'happy', text: '水曜日だねっ！一週間のちょうど折り返し地点だよっ、だいきくん😆✨' }],
  4: [{ mood: 'normal', text: '今日は木曜日だねっ♪ 週末まであと少し、だいきくんのペースでいこうねっ♡' }],
  5: [{ mood: 'happy', text: 'やったぁ、金曜日だねっ！一週間本当にお疲れさまっ、だいきくん😆🎉' }],
  6: [{ mood: 'happy', text: '今日は土曜日だねっ、だいきくん♡ 週末のひととき、楽しく過ごせてるかな？😆✨' }]
};

function triggerExactMood(mood) {
  const safeMood = (typeof MOOD_META !== 'undefined' && MOOD_META[mood]) ? mood : 'normal';
  const label = (typeof MOOD_META !== 'undefined' && MOOD_META[safeMood]) ? MOOD_META[safeMood].label : safeMood;
  appendLineChatMessage('user', `（${label}）`);
  const candidates = EXACT_MOOD_LINES[safeMood] || ['だいきくん、呼んだ？♡'];
  const line = pickMashiroLine(candidates);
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
    const now = new Date();
    const timeKey = getTimeBandKey(now.getHours());
    const dow = now.getDay();
    const customPool = getActiveCostumeCustomPool();
    const greetingPool = [
      { mood: 'normal', text: `だいきくん、今月の使える残りはあと ${fmtYen(m.remainingTotal)} だよっ♪ ボクもずっと応援してるからねっ♡` },
      ...customPool,
      ...(TIME_BAND_LINES[timeKey] || []).slice(0, 3),
      ...(DAY_OF_WEEK_LINES[dow] || []).slice(0, 2)
    ];
    const pick = pickMashiroLine(greetingPool);
    setMashiroMoodAndSpeech(pick.mood, pick.text);
  }
}

// 自由入力チャット送信＆自然言語からの家計簿自動記録（ポイント利用対応）
function sendUserCustomChat() {
  const input = document.getElementById('mashiroChatInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  input.value = '';
  appendLineChatMessage('user', text);

  const m = calcMonthMetrics();
  const safeM = m || { noSpendDays: 0, remainingTotal: 0, rakutenBalance: 0, dailyAllowance: 0, savingsTotal: 0 };

  const normText = text.normalize('NFKC');
  const allPriceMatches = [...normText.matchAll(/(\d[\d,]*)\s*円/g)];
  const buyKeywordMatch = /(買|使|払|飲|食|課金|給油|購入|お買い物)/.test(normText);

  if (allPriceMatches.length > 0 && buyKeywordMatch) {
    let price = parseInt(allPriceMatches[0][1].replace(/,/g, ''), 10) || 0;
    let pointUsed = 0;

    // 「ポイント300円」「PT300円」などが含まれている場合
    const ptMatch = normText.match(/(?:ポイント|PT)\s*(\d[\d,]*)\s*円?/i);
    if (ptMatch) {
      pointUsed = parseInt(ptMatch[1].replace(/,/g, ''), 10) || 0;
      // 最初にマッチした金額がポイント側の数字だった場合は別の金額を採用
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

  if (/好き|だいすき|愛してる|かわいい|可愛い/.test(normText)) {
    const lines = [
      { mood: 'love', text: 'えへへっ…ボクもだいきくんのこと、世界中でいちばんだーいすきっ💖 急に言われたら照れちゃうよぉ…😳💕' },
      { mood: 'shy', text: 'っ…♡ もうっ、だいきくんってば急にそういうこと言うんだからっ😳💗 心臓バクバクしちゃうよぉ…♡' }
    ];
    const pick = pickMashiroLine(lines);
    setMashiroMoodAndSpeech(pick.mood, pick.text);
    return;
  }

  if (/疲れた|つかれた|しんどい|眠い|ねむい|大変/.test(normText)) {
    const lines = [
      { mood: 'worried', text: 'だいきくん、毎日本当にお疲れさまっ…😟 無理しすぎてない？今日はもうゆっくり休んで、ボクにたくさん甘えてねっ♡' },
      { mood: 'shy', text: 'よしよしっ…♡ 頑張り屋さんのだいきくんには、ボクからぎゅーって元気チャージしてあげるっ😳💕' }
    ];
    const pick = pickMashiroLine(lines);
    setMashiroMoodAndSpeech(pick.mood, pick.text);
    return;
  }

  if (/おはよ/.test(normText)) {
    setMashiroMoodAndSpeech('happy', 'おはよっ、だいきくん♡ 今日も一日一緒に楽しく頑張ろうねっ😆✨');
    return;
  }

  if (/ただいま|帰った|帰宅/.test(normText)) {
    setMashiroMoodAndSpeech('love', 'おかえりなさいっ、だいきくん♡ 今日も一日お疲れさまっ！待ってたよぉ〜っ💖');
    return;
  }

  if (/おやすみ|寝る/.test(normText)) {
    setMashiroMoodAndSpeech('shy', 'おやすみなさいっ、だいきくん♡ 今日もよく頑張ったねっ。いい夢見てね、大好きっ…💕');
    return;
  }

  if (/残高|いくら|予算|お金|節約/.test(normText)) {
    setMashiroMoodAndSpeech('proud', `今の楽天ペイ残高は ${fmtYen(safeM.rakutenBalance)} で、残り使えるお金は ${fmtYen(safeM.remainingTotal)}（1日目安 ${fmtYen(safeM.dailyAllowance)}）だよっ😏✨`);
    return;
  }

  if (/水着|着替え|衣装|服|かわいい/.test(normText)) {
    const activeCos = typeof getActiveCostume === 'function' ? getActiveCostume() : null;
    const cosName = activeCos ? activeCos.name : 'このお洋服';
    setMashiroMoodAndSpeech('shy', `えへへっ、「${cosName}」気に入ってくれた？😳💕 もっと着替えたいときは右上の「👗 着替え」ボタンからいつでも選んでねっ♡`);
    return;
  }

  const customPool = getActiveCostumeCustomPool();
  const generalPool = [
    ...customPool,
    ...customPool,
    { mood: 'happy', text: `うんうん、だいきくんとお話しできるのすっごく楽しいっ😆♪ もっと何でも聞かせてねっ♡` },
    { mood: 'love', text: `えへへ、だいきくんが話しかけてくれるとボクすごく嬉しいなっ💖 いつもありがとうっ♡` },
    { mood: 'normal', text: `なるほど〜っ♪ ボクはいつでもだいきくんの味方だから、なんでも相談してねっ♡` },
    { mood: 'proud', text: `ふふんっ、お買い物したときは「〇〇 500円買ったよ」って話しかけてくれればボクが自動で家計簿につけちゃうからねっ😏✨` }
  ];
  const pick = pickMashiroLine(generalPool);
  setMashiroMoodAndSpeech(pick.mood, pick.text);
}

function sendLineQuickChat(type) {
  const m = calcMonthMetrics();
  const safeM = m || { noSpendDays: 0, remainingTotal: 0, rakutenBalance: 0, dailyAllowance: 0, savingsTotal: 0, varSpentConfirmed: 0, varBudgetTotal: 0 };
  const now = new Date();
  const timeKey = getTimeBandKey(now.getHours());
  const dow = now.getDay();

  if (type === 'chat') {
    appendLineChatMessage('user', 'マシロ、ちょっとおしゃべりしよ♪');

    const timePool = TIME_BAND_LINES[timeKey] || [];
    const dowPool = DAY_OF_WEEK_LINES[dow] || [];
    const customPool = getActiveCostumeCustomPool();
    const metricPool = [
      { mood: 'happy', text: `今月もうノーマネーデーが ${safeM.noSpendDays}日もあるんだよっ！すっごく順調だねっ😆✨` },
      { mood: 'proud', text: `ふふんっ、ボクに家計管理を任せておけば、だいきくんのお財布は完璧なんだからっ😏♪` },
      { mood: 'love', text: `えへへ、だいきくんとこうしてお話ししてる時間が、ボクいちばん幸せだなぁ…♡` },
      { mood: 'happy', text: `今のところ、1日あたり ${fmtYen(safeM.dailyAllowance)} 使えるペースだよっ♪ いい感じだねっ😆` },
      { mood: 'shy', text: `急に話しかけられると、なんだか嬉しくて照れちゃうな…😳💕 もっとお話ししよ？` }
    ];

    const combinedPool = [...customPool, ...customPool, ...timePool, ...dowPool, ...metricPool];
    const pick = pickMashiroLine(combinedPool);
    setMashiroMoodAndSpeech(pick.mood, pick.text);
  } else if (type === 'pet') {
    appendLineChatMessage('user', '（マシロの頭をやさしくなでる）');
    petMashiro(true);
  } else if (type === 'status') {
    appendLineChatMessage('user', '今の残高とペースどうかな？');
    if (safeM.rakutenBalance < 0 || safeM.varSpentConfirmed > safeM.varBudgetTotal) {
      setMashiroMoodAndSpeech('cry', `うぅっ…実は今ちょっと予算オーバー気味なのぉ…🥺 残りは ${fmtYen(safeM.remainingTotal)} だから、ここから一緒に引き締めよっ…？`);
    } else if (safeM.rakutenBalance < 4000) {
      setMashiroMoodAndSpeech('panic', `あわわっ💦 楽天ペイの残りが ${fmtYen(safeM.rakutenBalance)} になってるよっ！1日あたり ${fmtYen(safeM.dailyAllowance)} 以内に抑えれば大丈夫だからねっ💦`);
    } else {
      setMashiroMoodAndSpeech('proud', `ばっちりだよっ😏✨ 楽天ペイ残高は ${fmtYen(safeM.rakutenBalance)} で、1日あたり ${fmtYen(safeM.dailyAllowance)} まで使えるペース！完璧だねっ♪`);
    }
  } else if (type === 'praise') {
    appendLineChatMessage('user', '今日も頑張ったから褒めてほしいな♡');
    const praiseLines = [
      { mood: 'love', text: `だいきくん、今日も本当に偉いよぉ〜っ♡ いつも頑張ってくれてありがとう、だーいすきっ💖` },
      { mood: 'shy', text: `もうっ、そんな甘えられたらボクまで照れちゃうよぉ…😳♡ ぎゅーってしてあげるから元気出してねっ♪` },
      { mood: 'happy', text: `よ〜しよしよしっ♡ 毎日コツコツ家計簿つけてるだいきくんは、世界一かっこいい旦那さまだよっ😆✨` },
      { mood: 'proud', text: `えっへん！ボクが保証するよっ😏✨ 今日のだいきくんは100点満点中1000点くらい頑張ったもんねっ♪` }
    ];
    const pick = pickMashiroLine(praiseLines);
    setMashiroMoodAndSpeech(pick.mood, pick.text);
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
    span.textContent = emojis[(Math.floor(Math.random() * emojis.length))];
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
  const lines = [
    { mood: 'shy', text: `ふにゃっ…♡ 急に頭なでられたら照れちゃうよぉ、だいきくんっ😳` },
    { mood: 'love', text: `えへへ…だいきくんの手、あったかくて大好きっ♡ もっと褒めてもいいんだよ？💖` },
    { mood: 'happy', text: `わぁっ♪ ボクもだいきくんのこと、毎日すっごく応援してるからねっ！いつもありがとう♡` },
    { mood: 'proud', text: `むふふっ、なでなでしてくれたお礼に、ボクがもっとしっかり家計管理しちゃうもんねっ😏✨` }
  ];
  const pick = pickMashiroLine(lines);
  setMashiroMoodAndSpeech(pick.mood, pick.text);
}