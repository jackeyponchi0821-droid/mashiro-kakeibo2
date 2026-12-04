// =========================================================
// 🎀 マシロのセリフ専用ファイル（dialogue.js）
// セリフを増やしたいときは、このファイルの配列にどんどん追加してねっ♡
// 使える表情(mood):
//   'normal' (にこにこ) / 'happy' (キラキラ) / 'shy' (てれてれ)
//   'worried'(しょんぼり) / 'love' (らぶらぶ)
//   'proud'  (ドヤ顔)   / 'panic' (おろおろ) / 'cry' (泣きそう)
// =========================================================

const MASHIRO_DIALOGUE = {
  // -------------------------------------------------------
  // 1. 「💕 頭をなでる」／立ち絵タップ時のランダムセリフ
  // -------------------------------------------------------
  petLines: [
    { mood: 'shy',   text: 'ふにゃっ……だいきくんに頭なでなでされると、ボク家計簿のやる気100倍になっちゃうよぉ〜っ♡' },
    { mood: 'love',  text: (s) => `えへへっ、今の楽天ペイ残金は ${yen(s.rakutenPayRemaining)} だよっ♪ だいきくんの頑張り、ボクがちゃんと見てるからねっ♡` },
    { mood: 'happy', text: 'レシート溜まったらいつでもチャットで写真見せてねっ！ボクが1円単位までバッチリ文章化してあげるからっ♪' },
    { mood: 'love',  text: 'だいきくんと一緒にお金の管理ができるなんて、なんだか本当にお嫁さんになったみたいで幸せだなぁ……♡' },
    { mood: 'proud', text: 'ふふんっ！ボクのサポートがあれば、今月も黒字達成なんて朝飯前だよっ♪ もっと頼っていいんだからねっ！' },
    { mood: 'shy',   text: 'も、もうっ……そんなに優しくなでられたら、顔が真っ赤になっちゃうよぉ……っ♡' },
    { mood: 'happy', text: '今日も無理しすぎてない？ お仕事頑張ってるだいきくんのこと、ボクいっつも応援してるからねっ♪' },
    { mood: 'love',  text: 'ボクはいつでもだいきくんの味方だよっ♡ 節約も趣味も、バランスよく一緒に楽しもうねっ♪' },
    { mood: 'proud', text: 'えっへん！家計簿の数字はボクが全部把握してるから、だいきくんは安心してお仕事してきてねっ♪' },
    { mood: 'shy',   text: 'わわっ、急になでるのは反則だよぉ〜っ……でも、嫌じゃないからもっと続けてもいいよ……？♡' },
    { mood: 'cry',   text: 'うぅ……だいきくんが優しいから、ボク嬉しくてちょっと泣きそうになっちゃったよぉ……っ♡' },
    { mood: 'panic', text: 'あわわっ、いま計算してるところだったのにっ！なでられたら頭がふわ〜ってなっちゃうよぉ〜っ💦' }
  ],

  // -------------------------------------------------------
  // 2. 「💬 おしゃべりする」ボタンの会話セリフ（時間帯＆雑談）
  // -------------------------------------------------------
  chatByTime: {
    morning: [
      { mood: 'happy', text: 'おはようっ、だいきくん♡ 今日も一日無理しすぎないで、いってらっしゃいっ♪' },
      { mood: 'proud', text: '朝のうちに今日の予定を確認っ！自販機やコンビニ寄るなら、ワンタップ記録も使ってねっ♪' },
      { mood: 'love',  text: '朝からだいきくんのお顔が見られて、ボク今日も最高に幸せだよぉ〜っ♡' }
    ],
    afternoon: [
      { mood: 'happy', text: 'こんにちはっ！お昼ごはんはちゃんと食べたかな？午後からも一緒に頑張ろうねっ♪' },
      { mood: 'proud', text: (s) => `今の変動費の残りはあと ${yen(s.varBudgetTotal - s.varActualTotal)} だよっ♪ 順調順調〜っ！` },
      { mood: 'shy',   text: 'お仕事中の休憩にアプリ開いてくれたの？えへへ、ボクに会いたくなっちゃったのかな〜？♡' }
    ],
    evening: [
      { mood: 'love',  text: 'おかえりなさいっ、だいきくん♡ 今日もお仕事本当にお疲れさまっ！ゆっくり休んでね♪' },
      { mood: 'happy', text: '今日使ったレシートがあったら、寝る前にサクッと登録しよっか♡ ボクが手伝うよっ！' },
      { mood: 'proud', text: 'ノーマネーデーが増えるとカレンダーに🌸がたくさん咲くんだよっ！今日はどうだったかな〜？♪' }
    ],
    night: [
      { mood: 'worried', text: 'もう夜遅いよぉ〜っ！夜ふかしするとお体に障るから、家計簿つけたら早めに寝ようね、だいきくん？' },
      { mood: 'cry',     text: 'うぅ……こんな時間まで起きてるの？ボク、だいきくんが寝不足にならないか心配だよぉ……っ🥺' },
      { mood: 'love',    text: 'おやすみ前のひとときにボクとおしゃべりしてくれてありがとうっ♡ いい夢見てね、だいきくん♪' }
    ]
  },

  chatGeneral: [
    { mood: 'proud', text: 'ふふんっ！分析タブの「最安値メモ」に底値を書いておくと、スーパーで迷わなくなって超便利なんだよっ♪' },
    { mood: 'happy', text: 'たまには自分の好きなマンガやラノベで息抜きするのも大事だよっ♡ 予算の中で思いっきり楽しもうねっ♪' },
    { mood: 'panic', text: 'あっ、クレカの引き落とし日とかサブスクの予定、忘れずにチェックできてるかなっ！？💦' },
    { mood: 'love',  text: '将来に向けてちょっとずつ貯蓄が増えていくのを見ると、ボクもワクワクしちゃうなぁ……♡' },
    { mood: 'shy',   text: 'ねぇねぇだいきくん、今度のお休みはお家でまったり節約デートしない……？♡' },
    { mood: 'proud', text: (s) => `今月の固定費支払済は ${yen(s.fixedActualTotal)} だよっ！きっちり管理できててさすがだねっ♪` }
  ],

  // -------------------------------------------------------
  // 3. 起動時・画面更新時のステータス自動セリフ
  // -------------------------------------------------------
  statusLines: {
    overBudget: [
      { mood: 'cry',   text: (s, overCats) => `うぅ……「${overCats[0]}」が予算よりちょっとオーバーしちゃってるよぉ……っ🥺 でも大丈夫、他のところで一緒に調整しよっか♡` },
      { mood: 'panic', text: (s, overCats) => `あわわっ！「${overCats[0]}」の予算が赤字になっちゃってるよぉ〜っ💦 今月はここから少し引き締めていこうねっ！` }
    ],
    lowRakuten: [
      { mood: 'panic', text: (s) => `あわわっ、楽天ペイ残高が ${yen(s.rakutenPayRemaining)} になってきたよぉ〜っ💦 今月はちょっと節約モードでいこっか！` },
      { mood: 'worried', text: (s) => `食費・日用品の残りが ${yen(s.foodDailyRemaining)} だよっ…！ピンチになる前に一緒にペース配分見直そうねっ♡` }
    ],
    rich: [
      { mood: 'proud', text: (s) => `ふふんっ！楽天ペイ残金もあと ${yen(s.rakutenPayRemaining)} あって余裕たっぷりだよっ♪ ボクたちの管理が完璧な証拠だねっ♡` },
      { mood: 'happy', text: (s) => `だいきくんすごいっ！どのジャンルも予算内で、楽天ペイも ${yen(s.rakutenPayRemaining)} 残ってるよぉ〜っ♡` }
    ],
    normal: [
      { mood: 'love',  text: (s) => `今月の食費・日用品の残りは ${yen(s.foodDailyRemaining)} だよっ♪ いつもお仕事お疲れさま、だいきくん♡ ボクはだいきくんのものだよ？` },
      { mood: 'happy', text: (s) => `現在の楽天ペイ残高は ${yen(s.rakutenPayRemaining)} だよっ♪ 今日も無理なく楽しく家計管理していこうねっ♡` }
    ]
  },

  // -------------------------------------------------------
  // 4. 操作リアクションセリフ
  // -------------------------------------------------------
  events: {
    receiptSaved: (store, count, total) => ({
      mood: 'happy',
      text: `「${store}」のレシート（${count}品・合計 ${yen(total)}）をバッチリ登録したよぉ〜っ♡ お買い物お疲れさまだいきくんっ♪`
    }),
    manualSaved: (store, total) => ({
      mood: 'happy',
      text: `「${store}」の ${yen(total)} を記録したよっ♡ ちゃんと家計簿つけててえらいねぇ〜っ♪`
    }),
    routineTriggered: (label, amount, payment) => ({
      mood: 'proud',
      text: `⚡「${label}」（${yen(amount)} / ${payment}）をワンタップで即記録したよっ♪ 速くて正確、さすがボクだねっ♡`
    }),
    txEdited: (store, total) => ({
      mood: 'happy',
      text: `「${store}」（合計 ${yen(total)}）の内容をバッチリ修正したよっ♡ いつでも直せるから安心だねっ♪`
    }),
    txDeleted: () => ({
      mood: 'normal',
      text: '記録を1件削除したよっ！またいつでも登録してねっ♪'
    }),
    newMonthCreated: (ym, carry, charge) => ({
      mood: 'proud',
      text: `${ym} の家計簿を用意したよっ♪ 前月繰越 ${yen(carry)} を引き継いで、チャージ目安 ${yen(charge)} にセットしておいたよっ♡`
    }),
    unlockSuccess: () => ({
      mood: 'love',
      text: 'おかえりなさいっ、だいきくん♡ 今日も一緒に家計簿がんばろうねっ♪'
    }),
    unlockFail: () => ({
      mood: 'panic',
      text: 'あわわっ、番号が違うみたいだよぉ〜っ💦 落ち着いてもう一回入れてみてねっ！'
    })
  }
};

// セリフ取得用ヘルパー関数
function pickRandomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function resolveDialogueEntry(entry, stats, extra = null) {
  if (!entry) return { mood: 'normal', text: '' };
  const text = typeof entry.text === 'function' ? entry.text(stats, extra) : entry.text;
  return { mood: entry.mood || 'normal', text };
}

function getMashiroStatusDialogue(stats, overCats) {
  let pool = MASHIRO_DIALOGUE.statusLines.normal;
  if (overCats.length > 0) {
    pool = MASHIRO_DIALOGUE.statusLines.overBudget;
  } else if (stats.rakutenPayRemaining < 5000) {
    pool = MASHIRO_DIALOGUE.statusLines.lowRakuten;
  } else if (stats.rakutenPayRemaining > 20000) {
    pool = MASHIRO_DIALOGUE.statusLines.rich;
  }
  return resolveDialogueEntry(pickRandomItem(pool), stats, overCats);
}

function getMashiroPetDialogue(stats) {
  return resolveDialogueEntry(pickRandomItem(MASHIRO_DIALOGUE.petLines), stats);
}

function getMashiroChatDialogue(stats) {
  const hour = new Date().getHours();
  let timePool = MASHIRO_DIALOGUE.chatByTime.night;
  if (hour >= 5 && hour < 11) timePool = MASHIRO_DIALOGUE.chatByTime.morning;
  else if (hour >= 11 && hour < 17) timePool = MASHIRO_DIALOGUE.chatByTime.afternoon;
  else if (hour >= 17 && hour < 23) timePool = MASHIRO_DIALOGUE.chatByTime.evening;

  const combined = [...timePool, ...MASHIRO_DIALOGUE.chatGeneral];
  return resolveDialogueEntry(pickRandomItem(combined), stats);
}

