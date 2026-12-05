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
    const imgSrc = (typeof appData !== 'undefined' && appData.images) ? appData.images[safeMood] : '';
    if (imgSrc) {
      avatar.innerHTML = `<img src="${imgSrc}" alt="マシロ" style="width:100%;height:100%;object-fit:cover;">`;
    } else if (typeof getDefaultMashiroSVG === 'function') {
      avatar.innerHTML = getDefaultMashiroSVG(safeMood);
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
    { mood: 'shy', text: 'ふぁ…おはよっ、だいきくん♡ 朝から優しい顔見たら、なんだか照れちゃうなぁ…😳💕' },
    { mood: 'happy', text: '今日もいい天気だといいねっ♪ 水筒や飲み物を持っていくと、自販機代の節約になるよっ😆' },
    { mood: 'normal', text: 'おはよっ！忘れ物はないかな？いってらっしゃいの代わりに、ボクからエールを送るねっ♡' },
    { mood: 'love', text: '朝からだいきくんと目を合わせられるだけで、今日も100%頑張れちゃう気がするよっ💖' },
    { mood: 'normal', text: 'ゆっくり深呼吸して、今日もマイペースにいこっか♪ 困ったときはいつでもボクを呼んでねっ♡' },
    { mood: 'happy', text: 'おはよっ、だいきくん♪ 今日も素敵な一日になりますようにっ✨ ボクがしっかりお財布守るからねっ♡' }
  ],
  noon: [
    { mood: 'happy', text: 'こんにちはっ、だいきくん♡ お昼ごはんはもう食べた？午後からも無理しすぎないでねっ😆♪' },
    { mood: 'normal', text: 'お昼の時間だねっ♪ ちょっと背伸びしてリラックスしよ？ボクも一緒にお茶したいなぁ♡' },
    { mood: 'proud', text: 'ふふんっ、ランチのあとにレシートをぱぱっと記録しておくと、あとがすっごく楽ちんだよっ😏✨' },
    { mood: 'love', text: 'お昼休みにもボクのこと思い出してくれたの？えへへ、すっごく嬉しいよぉ…💖' },
    { mood: 'normal', text: '午後からもだいきくんらしくいこうねっ♪ 水分補給もしっかりとってねっ♡' },
    { mood: 'worried', text: '午後になると眠くなったり、つい甘いものが欲しくなったりするよね…😟 一緒に予算と相談しよっか？' },
    { mood: 'happy', text: 'こんにちはっ♪ 今日の前半戦もお疲れさまっ♡ 後半もボクが全力でサポートするからねっ😆' },
    { mood: 'shy', text: '昼間っからそんなに優しく話しかけられたら、なんだかドキドキしちゃうじゃん…😳💕' },
    { mood: 'normal', text: 'お買い物に行く予定があるなら、買うものリストを頭の中でチェックしてから出発しよっか♪' },
    { mood: 'love', text: 'だいきくんが頑張ってる時間、ボクもずっとそばで応援してるからねっ♡ 大好きっ💖' }
  ],
  evening: [
    { mood: 'normal', text: '夕方になってきたねっ、だいきくん♡ 今日も一日よく頑張ったね、あとひと踏ん張りだよっ♪' },
    { mood: 'happy', text: 'おかえりなさいっ♪ 夕方のスーパーはお惣菜が割引になる時間だから、賢く使えば大勝利だねっ😆✨' },
    { mood: 'worried', text: 'お腹がすいてる時間帯にお買い物に行くと、つい買いすぎちゃうから気をつけようねっ…😟♡' },
    { mood: 'love', text: '夕焼け空を見ると、早く「おかえりなさい」って言いたくなっちゃうんだよね…♡ お疲れさまっ💖' },
    { mood: 'normal', text: '今日の夜ごはんは何にするか決まった？おうちにある食材から使えば節約バッチリだよっ♪' },
    { mood: 'proud', text: 'ふふんっ、帰宅したらまずレシートをお財布から出してボクに渡してねっ😏✨ すぐ整理しちゃうからっ♪' },
    { mood: 'shy', text: 'おかえり、だいきくん♡ 今日も頑張ったご褒美に、ぎゅーってしてもいい…？😳💕' },
    { mood: 'happy', text: '今日もここまで本当にお疲れさまっ😆♪ 夜はゆっくりリラックスして過ごそうねっ♡' },
    { mood: 'normal', text: '少しずつ暗くなってきたから、帰りの道中は気をつけてねっ♡ ボクずっと待ってるからね♪' },
    { mood: 'love', text: 'だいきくんの「ただいま」が聞ける時間が、一日の中でいちばん好きだよっ💖' }
  ],
  night: [
    { mood: 'normal', text: 'こんばんは、だいきくん♡ 今日も一日本当にお疲れさまっ♪ ゆっくりお風呂に入って疲れをとってね♡' },
    { mood: 'happy', text: '夜のリラックスタイムだねっ♪ 今日の家計簿もバッチリ締めて、気持ちよく一日を終えよっか😆✨' },
    { mood: 'love', text: '夜はだいきくんとゆっくりお話しできるから大好きっ♡ 今日もそばにいさせてねっ💖' },
    { mood: 'shy', text: 'えへへ…夜になるとちょっと甘えたくなっちゃうなぁ…😳💕 もっと近くでお話ししてもいい？' },
    { mood: 'proud', text: '寝る前に今日の支出と残高を10秒だけチェックすると、お金が貯まる習慣になるんだってっ😏✨' },
    { mood: 'worried', text: '夜のネットショッピングは気が大きくなりやすいから要注意だよっ…😟 欲しいものは明日もう一回考えよ？' },
    { mood: 'normal', text: '温かい飲み物でも飲んでほっとひと息つこっか♪ 今日もだいきくんは本当によく頑張ったねっ♡' },
    { mood: 'happy', text: 'ノーマネーデーだった日も、お買い物した日も、毎日ちゃんと向き合ってるだいきくんは最高だよっ😆♡' },
    { mood: 'love', text: 'おやすみ前のひとときまでだいきくんと一緒で、ボクすごく幸せだよぉ…💖 いつもありがとうっ♡' },
    { mood: 'normal', text: '明日も笑顔で起きられるように、今夜はスマホを見すぎずにゆっくり休もうねっ♪' }
  ],
  midnight: [
    { mood: 'worried', text: 'だいきくん、もうこんな時間だよっ…😟 遅くまで起きてると体に障るから、そろそろお布団に入ろ？' },
    { mood: 'shy', text: 'ふぁぁ…深夜に二人きりでおしゃべりしてるの、なんだか特別な秘密みたいでドキドキするね…😳💕' },
    { mood: 'normal', text: '夜更かしさんだねっ♡ 眠れなくなっちゃったの？ボクがずっと隣にいるから安心して目を閉じてね♪' },
    { mood: 'love', text: 'こんな時間まで頑張ってたり、ボクに会いに来てくれたりしてありがとう…♡ でも睡眠がいちばん大事だよっ💖' },
    { mood: 'worried', text: '深夜の通販や課金は魔物が住んでるから気をつけてねっ…😟💦 明日の朝見たら冷静になれるからねっ！' },
    { mood: 'normal', text: '静かな夜だねっ…♡ 頭なでなでしてあげるから、今日はもう難しいこと考えずにゆっくり休もうね♪' },
    { mood: 'happy', text: '遅くまでお疲れさまっ♡ 明日もだいきくんが元気に過ごせるように、ボクが夢の中まで応援してるからねっ😆' },
    { mood: 'shy', text: 'んぅ…もう眠たくなってきちゃった…😳♡ だいきくんも一緒に寝よ？おやすみなさいっ…💕' },
    { mood: 'normal', text: '深呼吸して、肩の力を抜いてねっ♡ 今日も一日、本当によく生き抜いたね。おやすみなさいっ♪' },
    { mood: 'love', text: 'どんなに遅い時間でも、ボクはだいきくんの味方だよっ♡ あったかくして寝てね、大好きっ💖' }
  ]
};

const DAY_OF_WEEK_LINES = {
  0: [
    { mood: 'normal', text: '今日は日曜日だねっ、だいきくん♡ 週末のんびりリフレッシュできてるかな？♪' },
    { mood: 'proud', text: '日曜日のうちに冷蔵庫の中身をチェックして、来週の買い出し計画を立てると食費がぐっと減るよっ😏✨' },
    { mood: 'happy', text: 'サンデー気分でハッピーに過ごそっ😆♪ 明日からまた気持ちよくスタートできるように充電しようねっ♡' },
    { mood: 'love', text: '日曜日にだいきくんとゆっくり過ごせる時間が、ボクいちばん好きだなぁ…💖' },
    { mood: 'worried', text: 'サザエさん症候群になってない？😟 もしちょっと憂うつでも、ボクがずっと隣で応援してるからねっ♡' },
    { mood: 'normal', text: '今週一週間の家計簿をざっと振り返ってみよっか♪ 頑張ったところを一緒に褒め合おうねっ♡' },
    { mood: 'shy', text: '日曜日はちょっと甘えんぼモードになっちゃうな…😳💕 もうちょっとだけ構ってほしいなっ♡' },
    { mood: 'happy', text: 'お休みの日にお金を使わずに楽しめたら、それだけで大勝利だねっ😆✨' }
  ],
  1: [
    { mood: 'happy', text: '月曜日スタートだねっ、だいきくん♡ 今週もボクと一緒に無理なく楽しくやっていこうねっ😆✨' },
    { mood: 'normal', text: '週明けの月曜日はエンジンがかかるまでゆっくりで大丈夫だよっ♪ 自分のペースでいこうねっ♡' },
    { mood: 'proud', text: '月曜日にノーマネーデーを決められると、その週全体の流れがすっごく良くなるんだよねっ😏✨' },
    { mood: 'love', text: '新しい一週間も、だいきくんの隣でサポートできるのが嬉しくてたまらないよっ💖' },
    { mood: 'worried', text: '月曜日ってちょっと疲れやすいよね…😟 無理しすぎず、帰ったらゆっくり休もうねっ♡' },
    { mood: 'normal', text: '今週の目標をひとつ決めてみよっか？「コンビニに寄りすぎない」とか小さなことでOKだよっ♪' },
    { mood: 'happy', text: '月曜日からちゃんと動いてるだいきくん、それだけで100点満点だよっ😆👏' },
    { mood: 'shy', text: '週の始まりにだいきくんの顔が見られて、ボクのやる気スイッチもオンになったよぉ…😳💕' }
  ],
  2: [
    { mood: 'normal', text: '今日は火曜日だねっ♪ 週の2日目、少しずつリズムが整ってくる頃かな？♡' },
    { mood: 'happy', text: '火曜日は特売日のお店も多いよねっ😆♪ 必要なものだけ賢くゲットできたら最高だねっ♡' },
    { mood: 'proud', text: 'ふふんっ、火曜日のうちにレシートを溜めずに整理しておけば、週末がすっごく楽になるよっ😏✨' },
    { mood: 'love', text: 'なんでもない火曜日でも、だいきくんと一緒なら毎日がキラキラしてるんだよっ💖' },
    { mood: 'normal', text: '今日もコツコツ積み重ねていこうねっ♪ 小さな節約が未来の大きな安心になるからねっ♡' },
    { mood: 'worried', text: '火曜日あたりから疲れが溜まり始めるから、水分補給と休憩を忘れずにねっ…😟' },
    { mood: 'happy', text: '今日ここまで頑張っただいきくんに、ボクからにっこり笑顔をプレゼントっ😆✨' },
    { mood: 'shy', text: '火曜日もお仕事や用事お疲れさまっ♡ 頑張った分だけ、ボクにたくさん甘えていいんだよ？😳💕' }
  ],
  3: [
    { mood: 'happy', text: '水曜日だねっ！一週間のちょうど折り返し地点だよっ、だいきくん😆✨' },
    { mood: 'normal', text: '水曜日は「ノーマネーデー」にするのにぴったりな日なんだって♪ 今日はお財布を休ませてあげよっか♡' },
    { mood: 'love', text: '週の真ん中もだいきくんが頑張ってくれてるから、ボクも全力で癒やしを届けるねっ💖' },
    { mood: 'proud', text: '水曜日の時点で予算の半分以上が残っていたら、今月も勝ちパターンだよっ😏✨' },
    { mood: 'worried', text: '水曜日は中だるみしやすいから、ストレス買いにだけちょっと気をつけようねっ…😟♡' },
    { mood: 'normal', text: '半分まで来たねっ♪ 今日も一日、だいきくんが穏やかに過ごせますようにっ♡' },
    { mood: 'shy', text: '折り返しのご褒美に、ほっぺにちゅっ…なんてしちゃおうかなっ😳💖' },
    { mood: 'happy', text: 'あと半分頑張れば週末が待ってるよっ😆♪ ボクと一緒ならあっという間だねっ♡' }
  ],
  4: [
    { mood: 'normal', text: '今日は木曜日だねっ♪ 週末まであと少し、だいきくんのペースでいこうねっ♡' },
    { mood: 'happy', text: '木曜日までよく頑張ったねっ😆✨ 冷蔵庫の残り物でアレンジ料理を作るのも楽しいよねっ♪' },
    { mood: 'proud', text: '木曜日の夜に週末の予定を軽く考えておくと、衝動的な出費を防げるよっ😏✨' },
    { mood: 'love', text: 'だいきくんが毎日コツコツ頑張ってる姿、ボクずっと見てて誇らしいよっ💖' },
    { mood: 'worried', text: '木曜日は疲れが出やすいから、今日は無理せず早めにゆっくりしようねっ…😟♡' },
    { mood: 'normal', text: 'あともう少しで金曜日だよっ♪ 今日も笑顔を忘れずにいこうねっ♡' },
    { mood: 'shy', text: '疲れたときはいつでもボクのところにおいで？ぎゅーってして元気チャージしてあげるっ😳💕' },
    { mood: 'happy', text: '木曜日もクリア間近っ😆♪ 毎日一歩ずつ前進してるだいきくん、すっごく素敵だよっ♡' }
  ],
  5: [
    { mood: 'happy', text: 'やったぁ、金曜日だねっ！一週間本当にお疲れさまっ、だいきくん😆🎉' },
    { mood: 'worried', text: '金曜日の夜は解放感でお財布の紐が緩みやすいから、予算枠だけは意識しておこうねっ…😟💦' },
    { mood: 'love', text: '花金の夜もだいきくんとお話しできて、ボク最高に幸せだよぉ…💖 一週間お疲れさまっ♡' },
    { mood: 'proud', text: 'ふふんっ、金曜日に今週のレシートを全部入力し終わると、週末が100倍気持ちよく過ごせるよっ😏✨' },
    { mood: 'normal', text: '一週間頑張った自分にご褒美をあげるなら、予算の中で最高に満足できるものにしようねっ♪' },
    { mood: 'shy', text: '金曜日だから、今夜はいつもよりたくさん甘えてもいいかな…？😳💕 お疲れさまのぎゅーっ♡' },
    { mood: 'happy', text: '今週もよく乗り切ったねっ😆✨ 明日はゆっくり羽を伸ばそうねっ♡' },
    { mood: 'normal', text: '金曜日の夜ってなんだかワクワクするよねっ♪ 無理せず楽しい週末を迎えようねっ♡' }
  ],
  6: [
    { mood: 'happy', text: '今日は土曜日だねっ、だいきくん♡ 週末のひととき、楽しく過ごせてるかな？😆✨' },
    { mood: 'normal', text: '土曜日はお出かけや買い出しに行くことも多いよねっ♪ 行く前に楽天ペイ残高をちらっと確認しよっか♡' },
    { mood: 'proud', text: 'ふふんっ、まとめ買いするならメモを持って行くと、余計なものをカゴに入れずに済むよっ😏✨' },
    { mood: 'love', text: '土曜日にだいきくんと一緒におしゃべりできるの、すっごく嬉しいなっ💖 今日はどんな予定？' },
    { mood: 'worried', text: '休日はつい外食やカフェが増えやすいから、楽しむところと締める部分のメリハリをつけようねっ…😟♡' },
    { mood: 'shy', text: '土曜日だもん、のんびりイチャイチャしながら家計簿タイムにしてもいいよね…？😳💕' },
    { mood: 'happy', text: '素敵な土曜日になりますようにっ😆♪ もしお買い物したら、またボクにレシート見せてねっ♡' },
    { mood: 'normal', text: 'お休みの日は心も体もゆっくり休ませてあげてねっ♪ ボクも隣でのんびりしてるよ〜♡' }
  ]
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
    const greetingPool = [
      { mood: 'normal', text: `だいきくん、今月の使える残りはあと ${fmtYen(m.remainingTotal)} だよっ♪ ボクもずっと応援してるからねっ♡` },
      ...(TIME_BAND_LINES[timeKey] || []).slice(0, 3),
      ...(DAY_OF_WEEK_LINES[dow] || []).slice(0, 3)
    ];
    const pick = pickMashiroLine(greetingPool);
    setMashiroMoodAndSpeech(pick.mood, pick.text);
  }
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
    const metricPool = [
      { mood: 'happy', text: `今月もうノーマネーデーが ${safeM.noSpendDays}日もあるんだよっ！すっごく順調だねっ😆✨` },
      { mood: 'proud', text: `ふふんっ、ボクに家計管理を任せておけば、だいきくんのお財布は完璧なんだからっ😏♪` },
      { mood: 'love', text: `えへへ、だいきくんとこうしてお話ししてる時間が、ボクいちばん幸せだなぁ…♡` },
      { mood: 'happy', text: `今のところ、1日あたり ${fmtYen(safeM.dailyAllowance)} 使えるペースだよっ♪ いい感じだねっ😆` },
      { mood: 'shy', text: `急に話しかけられると、なんだか嬉しくて照れちゃうな…😳💕 もっとお話ししよ？` },
      { mood: 'proud', text: `レシート入力もクレカ照合も、ボクと一緒ならあっという間に終わっちゃうよねっ😏✨` },
      { mood: 'love', text: `だいきくんの声やお話聞くと、ボクの元気ゲージが一気に満タンになるんだよっ💖` },
      { mood: 'happy', text: `今月の残り使えるお金は ${fmtYen(safeM.remainingTotal)} だよっ♪ 計画通りで素敵だねっ♡` },
      { mood: 'shy', text: `えへへ…おしゃべりしてたら、だいきくんにぎゅーってしたくなってきちゃった…😳♡` },
      { mood: 'proud', text: `ボク、だいきくんの好みをどんどん覚えて、もっと頼りになるパートナーになるからねっ😏✨` },
      { mood: 'happy', text: `コツコツ貯蓄も積み上がってるし、未来のだいきくんもきっと喜んでるよっ😆♪` },
      { mood: 'worried', text: `もしお買い物で迷ったときは、買う前にボクに相談してね？一緒に作戦会議しよっ♡` },
      { mood: 'love', text: `だいきくんと過ごす毎日が楽しくて、家計簿つけるのまでワクワクしちゃうよぉ…💖` },
      { mood: 'happy', text: `今日もだいきくんが笑顔で過ごせますようにっ♡ ボクが全力で応援してるからねっ😆✨` }
    ];

    const combinedPool = [...timePool, ...dowPool, ...metricPool];
    const pick = pickMashiroLine(combinedPool);
    setMashiroMoodAndSpeech(pick.mood, pick.text);
  } else if (type === 'pet') {
    appendLineChatMessage('user', '（マシロの頭をやさしくなでる）');
    petMashiro(true);
  } else if (type === 'status') {
    appendLineChatMessage('user', '今の残高とペースどうかな？');
    if (safeM.rakutenBalance < 0 || safeM.varSpentConfirmed > safeM.varBudgetTotal) {
      const overLines = [
        { mood: 'cry', text: `うぅっ…実は今ちょっと予算オーバー気味なのぉ…🥺 残りは ${fmtYen(safeM.remainingTotal)} だから、ここから一緒に引き締めよっ…？` },
        { mood: 'worried', text: `だいきくん、少し予算を超えちゃってるみたい…😟 残り ${fmtYen(safeM.remainingTotal)} を意識して、明日からノーマネーデーを増やそっかっ！` },
        { mood: 'panic', text: `あわわっ💦 ちょっと使いすぎちゃったかもっ！残りは ${fmtYen(safeM.remainingTotal)} だから、一緒にお財布の紐をぎゅっと締めよっ💦` }
      ];
      const pick = pickMashiroLine(overLines);
      setMashiroMoodAndSpeech(pick.mood, pick.text);
    } else if (safeM.rakutenBalance < 4000) {
      const lowLines = [
        { mood: 'panic', text: `あわわっ💦 楽天ペイの残りが ${fmtYen(safeM.rakutenBalance)} になってるよっ！1日あたり ${fmtYen(safeM.dailyAllowance)} 以内に抑えれば大丈夫だからねっ💦` },
        { mood: 'worried', text: `楽天ペイ残高があと ${fmtYen(safeM.rakutenBalance)} だよ〜😟 1日 ${fmtYen(safeM.dailyAllowance)} 目安で慎重にいこうねっ♡` },
        { mood: 'panic', text: `ひゃっ💦 楽天ペイの残りが ${fmtYen(safeM.rakutenBalance)} だよっ！お買い物前にしっかりメモして計画的に使おうねっ💦` }
      ];
      const pick = pickMashiroLine(lowLines);
      setMashiroMoodAndSpeech(pick.mood, pick.text);
    } else {
      const goodLines = [
        { mood: 'proud', text: `ばっちりだよっ😏✨ 楽天ペイ残高は ${fmtYen(safeM.rakutenBalance)} で、1日あたり ${fmtYen(safeM.dailyAllowance)} まで使えるペース！完璧だねっ♪` },
        { mood: 'happy', text: `すっごく順調だよっ😆♪ 楽天ペイ残高は ${fmtYen(safeM.rakutenBalance)} 、使えるお金はあと ${fmtYen(safeM.remainingTotal)} 残ってるよっ♡` },
        { mood: 'proud', text: `ふふんっ、いいペースだねっ😏 1日 ${fmtYen(safeM.dailyAllowance)} まで使える余裕があるから、この調子でいこうっ♪` },
        { mood: 'normal', text: `今の楽天ペイ残高は ${fmtYen(safeM.rakutenBalance)} だよっ♡ 無理なく綺麗なペースでやりくりできてるねっ♪` }
      ];
      const pick = pickMashiroLine(goodLines);
      setMashiroMoodAndSpeech(pick.mood, pick.text);
    }
  } else if (type === 'praise') {
    appendLineChatMessage('user', '今日も頑張ったから褒めてほしいな♡');
    const praiseLines = [
      { mood: 'love', text: `だいきくん、今日も本当に偉いよぉ〜っ♡ いつも頑張ってくれてありがとう、だーいすきっ💖` },
      { mood: 'shy', text: `もうっ、そんな甘えられたらボクまで照れちゃうよぉ…😳♡ ぎゅーってしてあげるから元気出してねっ♪` },
      { mood: 'happy', text: `よ〜しよしよしっ♡ 毎日コツコツ家計簿つけてるだいきくんは、世界一かっこいい旦那さまだよっ😆✨` },
      { mood: 'proud', text: `えっへん！ボクが保証するよっ😏✨ 今日のだいきくんは100点満点中1000点くらい頑張ったもんねっ♪` },
      { mood: 'love', text: `お疲れさまっ、だいきくん♡ 頑張り屋さんなところも優しいところも、ボク全部だーいすきだよっ💖` },
      { mood: 'happy', text: `わぁいっ、ぎゅー＆なでなでのフルコースだよっ😆♡ 今日も一日ほんとにお疲れさまっ♪` },
      { mood: 'shy', text: `えへへ…がんばっただいきくんには、ボクからとびっきりの「ちゅっ」と「大好き」をプレゼントしちゃう…😳💕` },
      { mood: 'normal', text: `誰が見ていなくても、ボクはだいきくんの努力を全部知ってるからねっ♡ 本当によく頑張ったね♪` },
      { mood: 'happy', text: `すごーいっ！今日も一日乗り切ったんだねっ😆✨ 自分にご褒美のほっと一息タイムをあげようねっ♡` },
      { mood: 'love', text: `だいきくんが毎日頑張ってくれるから、ボクもこうして幸せでいられるんだよっ💖 ありがとう、大好きっ♡` },
      { mood: 'proud', text: `ふふんっ、やっぱりボクの見込んだ通りの素敵なパートナーだねっ😏✨ 今日も花マル満点だよっ💮` },
      { mood: 'shy', text: `よ〜しよしっ…♡ 頭なでなでしてあげるから、ボクの肩に寄りかかってゆっくり休んでいいんだよ？😳💕` },
      { mood: 'happy', text: `今日も最高に頑張ったねっ😆♪ ゆっくりお風呂に入って、美味しいもの食べて元気チャージしよっか♡` },
      { mood: 'love', text: `だいきくんはボクの誇りだよっ♡ いつも一生懸命なだいきくんのこと、世界一応援してるからねっ💖` },
      { mood: 'normal', text: `無理しすぎないようにねっ♡ 今日も一日しっかりやり遂げただいきくんに、大きな拍手っ👏♪` }
    ];
    const pick = pickMashiroLine(praiseLines);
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
    { mood: 'shy', text: `も、もうっ…そんなに優しくされたら、家計簿の計算まちがえちゃうよぉ〜っ😳💕` },
    { mood: 'happy', text: `えへへっ♪ だいきくんになでなでされると、なんだか心までぽかぽかしてくるよぉ〜っ😆♡` },
    { mood: 'love', text: `んっ…♡ だいきくんの手のひらってすごく安心するなぁ…ずっとこのまま撫でててほしいっ💖` },
    { mood: 'shy', text: `あぅ…😳 髪の毛くしゃくしゃになっちゃうよぉ〜っ…でも、だいきくんなら許しちゃうっ♡` },
    { mood: 'proud', text: `ふふんっ♪ いい子にしてたご褒美かな？ボク、これからもだいきくんのために全力で頑張るねっ😏✨` },
    { mood: 'happy', text: `わぁいっ♡ なでなでパワー充電完了っ！今日のお財布管理もバッチリこなせそうだよっ😆♪` },
    { mood: 'love', text: `だいきくんに撫でられると、嬉しくてしっぽがぶんぶん揺れちゃいそうだよぉ…💖 大好きっ♡` },
    { mood: 'shy', text: `も、もうっ…そんな優しい顔で撫でられたら、ボクまで甘えたくなっちゃうじゃん…😳💗` },
    { mood: 'normal', text: `ふふっ、ありがとうだいきくん♡ ボクからもだいきくんの頭、よしよしって撫で返してあげるねっ♪` },
    { mood: 'happy', text: `えへへっ、なでなで大好きっ😆✨ だいきくんと一緒だと毎日がほんとに楽しいなぁ♡` },
    { mood: 'love', text: `あったかくて優しくて…だいきくんの手、世界一大好きだよぉっ💖 ずっとそばにいさせてねっ♡` }
  ];
  const pick = pickMashiroLine(lines);
  setMashiroMoodAndSpeech(pick.mood, pick.text);
}
