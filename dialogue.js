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

function triggerExactMood(mood) {
  const safeMood = (typeof MOOD_META !== 'undefined' && MOOD_META[mood]) ? mood : 'normal';
  const label = (typeof MOOD_META !== 'undefined' && MOOD_META[safeMood]) ? MOOD_META[safeMood].label : safeMood;
  appendLineChatMessage('user', `（${label}）`);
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
  const safeM = m || { noSpendDays: 0, remainingTotal: 0, rakutenBalance: 0, dailyAllowance: 0, savingsTotal: 0, varSpentConfirmed: 0, varBudgetTotal: 0 };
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
      { mood: 'happy', text: `今月もうノーマネーデーが ${safeM.noSpendDays}日もあるんだよっ！すっごく順調だねっ😆✨` },
      { mood: 'proud', text: `ふふんっ、ボクに家計管理を任せておけば、だいきくんのお財布は完璧なんだからっ😏♪` },
      { mood: 'love', text: `えへへ、だいきくんとこうしてお話ししてる時間が、ボクいちばん幸せだなぁ…♡` },
      { mood: 'normal', text: `${timeGreet} 今日もだいきくんとおしゃべりできて嬉しいなっ♡` },
      { mood: 'happy', text: `今のところ、1日あたり ${fmtYen(safeM.dailyAllowance)} 使えるペースだよっ♪ いい感じだねっ😆` },
      { mood: 'shy', text: `急に話しかけられると、なんだか嬉しくて照れちゃうな…😳💕 もっとお話ししよ？` },
      { mood: 'normal', text: `そういえば、今日食べたいものとか買いたいものってある？一緒に予算チェックしよっか♪` },
      { mood: 'proud', text: `レシート入力もクレカ照合も、ボクと一緒ならあっという間に終わっちゃうよねっ😏✨` },
      { mood: 'love', text: `だいきくんの声やお話聞くと、ボクの元気ゲージが一気に満タンになるんだよっ💖` },
      { mood: 'happy', text: `今月の残り使えるお金は ${fmtYen(safeM.remainingTotal)} だよっ♪ 計画通りで素敵だねっ♡` },
      { mood: 'normal', text: `お買い物に行く前にちょっと立ち止まって考えるだけでも、立派な節約なんだってっ♪` },
      { mood: 'shy', text: `えへへ…おしゃべりしてたら、だいきくんにぎゅーってしたくなってきちゃった…😳♡` },
      { mood: 'proud', text: `ボク、だいきくんの好みをどんどん覚えて、もっと頼りになるパートナーになるからねっ😏✨` },
      { mood: 'normal', text: `${timeGreet} 水分補給とか休憩もちゃんととって、体大事にしてねっ♡` },
      { mood: 'happy', text: `コツコツ貯蓄も積み上がってるし、未来のだいきくんもきっと喜んでるよっ😆♪` },
      { mood: 'worried', text: `もしお買い物で迷ったときは、買う前にボクに相談してね？一緒に作戦会議しよっ♡` },
      { mood: 'love', text: `だいきくんと過ごす毎日が楽しくて、家計簿つけるのまでワクワクしちゃうよぉ…💖` },
      { mood: 'normal', text: `週末とかお休みの日は、お金をあまり使わずにのんびり過ごすのも贅沢でいいよねっ♪` },
      { mood: 'happy', text: `今日もだいきくんが笑顔で過ごせますようにっ♡ ボクが全力で応援してるからねっ😆✨` }
    ];
    const pick = lines[Math.floor(Math.random() * lines.length)];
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
