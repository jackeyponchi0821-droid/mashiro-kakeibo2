// =========================================================
// 🪶 マシロ「くすぐりモード」独立モジュール（tickle.js）
// =========================================================

const MASHIRO_TICKLE_VERSION = 'v5.3-tickle-shared-images';
const TICKLE_SHARED_IMAGE_KEY = '__tickle_shared__';

// ---------------------------------------------------------
// 1. くすぐり専用画像スロット定義（全衣装共通：通常4枚 ＋ 顔ワイプ4枚 ＋ スペシャル8枚）
// ---------------------------------------------------------
const TICKLE_NORMAL_SLOTS = [
  { key: 'tickle_1', label: '① 顔のアップ',       short: '顔アップ' },
  { key: 'tickle_2', label: '② 上半身アップ',     short: '上半身' },
  { key: 'tickle_3', label: '③ 全身・くねくね',   short: '全身' },
  { key: 'tickle_4', label: '④ 自由アングル',     short: '自由枠' }
];

const TICKLE_FACE_SLOTS = [
  { key: 'tickle_face1', label: '😊 顔ワイプ①', short: '顔1' },
  { key: 'tickle_face2', label: '😊 顔ワイプ②', short: '顔2' },
  { key: 'tickle_face3', label: '😊 顔ワイプ③', short: '顔3' },
  { key: 'tickle_face4', label: '😊 顔ワイプ④', short: '顔4' }
];

const TICKLE_SPECIAL_SLOTS = [
  { key: 'tickle_sp1', label: '✨ スペシャル①', short: 'SP1' },
  { key: 'tickle_sp2', label: '✨ スペシャル②', short: 'SP2' },
  { key: 'tickle_sp3', label: '✨ スペシャル③', short: 'SP3' },
  { key: 'tickle_sp4', label: '✨ スペシャル④', short: 'SP4' },
  { key: 'tickle_sp5', label: '✨ スペシャル⑤', short: 'SP5' },
  { key: 'tickle_sp6', label: '✨ スペシャル⑥', short: 'SP6' },
  { key: 'tickle_sp7', label: '✨ スペシャル⑦', short: 'SP7' },
  { key: 'tickle_sp8', label: '✨ スペシャル⑧', short: 'SP8' }
];

const ALL_TICKLE_SLOTS = [
  ...TICKLE_NORMAL_SLOTS,
  ...TICKLE_FACE_SLOTS,
  ...TICKLE_SPECIAL_SLOTS
];

// 全衣装共通のくすぐり画像マップを取得（既存衣装に登録済みの画像も自動フォールバック）
function getSharedTickleImagesMap() {
  if (typeof getCostumeImages !== 'function') return {};
  const shared = getCostumeImages(TICKLE_SHARED_IMAGE_KEY) || {};
  const result = { ...shared };

  const activeCos = typeof getActiveCostume === 'function' ? getActiveCostume() : null;
  const activeImgs = activeCos ? (getCostumeImages(activeCos.id) || {}) : {};
  const allCostumes = (typeof appData !== 'undefined' && Array.isArray(appData.costumes)) ? appData.costumes : [];

  ALL_TICKLE_SLOTS.forEach(s => {
    if (result[s.key] && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(result[s.key])) return;
    if (activeImgs[s.key] && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(activeImgs[s.key])) {
      result[s.key] = activeImgs[s.key];
      return;
    }
    for (const cos of allCostumes) {
      const cImgs = getCostumeImages(cos.id) || {};
      if (cImgs[s.key] && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(cImgs[s.key])) {
        result[s.key] = cImgs[s.key];
        break;
      }
    }
  });

  return result;
}

// ---------------------------------------------------------
// 2. 11エリア定義 ＆ 隣接エリアマップ（弱点ヒント判定用）
// ---------------------------------------------------------
const TICKLE_ZONES = [
  { key: 'ear',     icon: '👂', label: '耳',       fullLabel: '👂 耳元・うなじ' },
  { key: 'neck',    icon: '🧣', label: '首すじ',   fullLabel: '🧣 首すじ・鎖骨' },
  { key: 'chest',   icon: '💓', label: 'おっぱい', fullLabel: '💓 おっぱい・胸元' },
  { key: 'armpit',  icon: '💦', label: '腋',       fullLabel: '💦 腋・脇の下' },
  { key: 'stomach', icon: '💕', label: 'お腹',     fullLabel: '💕 お腹・みぞおち' },
  { key: 'navel',   icon: '🌀', label: 'おへそ',   fullLabel: '🌀 おへそ・下腹部' },
  { key: 'side',    icon: '⚡', label: 'わき腹',   fullLabel: '⚡ わき腹・くびれ' },
  { key: 'butt',    icon: '🍑', label: 'おしり',   fullLabel: '🍑 おしり・腰まわり' },
  { key: 'thigh',   icon: '👗', label: '太もも',   fullLabel: '👗 太もも・内もも' },
  { key: 'crotch',  icon: '🌸', label: 'あそこ',   fullLabel: '🌸 あそこ・秘所' },
  { key: 'foot',    icon: '🦶', label: '足裏',     fullLabel: '🦶 足首・足の裏' }
];

const TICKLE_ADJACENT_ZONES = {
  ear:     ['neck', 'armpit'],
  neck:    ['ear', 'chest', 'armpit'],
  chest:   ['neck', 'armpit', 'stomach'],
  armpit:  ['ear', 'neck', 'chest', 'side'],
  stomach: ['chest', 'side', 'navel'],
  navel:   ['stomach', 'side', 'crotch', 'butt'],
  side:    ['armpit', 'stomach', 'navel', 'butt'],
  butt:    ['side', 'navel', 'thigh', 'crotch'],
  thigh:   ['butt', 'crotch', 'foot'],
  crotch:  ['navel', 'butt', 'thigh'],
  foot:    ['thigh']
};

// ---------------------------------------------------------
// 3. くすぐり道具（アイテム）3種定義（専用アイコン＋ハート演出）
// ---------------------------------------------------------
const TICKLE_TOOLS = {
  finger: {
    key: 'finger',
    icon: '👆',
    label: '👆 指',
    gaugeMul: 1.0,
    shyDelta: 5,
    heartIcons: ['💖', '💕', '💗']
  },
  feather: {
    key: 'feather',
    icon: '🪶',
    label: '🪶 羽根',
    gaugeMul: 1.35,
    shyDelta: 8,
    heartIcons: ['💖', '💗', '💓']
  },
  vibe: {
    key: 'vibe',
    icon: '📳',
    label: '📳 ブルブル',
    gaugeMul: 1.85,
    shyDelta: 11,
    heartIcons: ['💖', '💘', '💞']
  }
};

// =========================================================
// ★★★★★★★★ ここからくすぐりカスタムセリフ追加エリア ★★★★★★★★
// 各部位の normalLines（通常時） / weakLines（今日の弱点ヒット時）に
// '新しいセリフ', を1行ずつ追加すると自動で反映されます！
// =========================================================

const TICKLE_REACTIONS = {
  // ★ 1. 耳元・うなじ（ear） ★
  ear: {
    normalLines: [
      'ひゃっ！？ 耳元に息吹きかけたりコチョコチョしたりしないでよぉ〜っ😆💦',
      'うぅっ、耳たぶツンツンは反則だよぉ〜っ！ ぞわぞわって鳥肌立っちゃうじゃんっ😳💕',
      'わわっ、うなじのあたり指でなぞらないでぇ〜っ！ くすぐったくて首すくんじゃうよぉ😆',
      'もうっ、耳の後ろは敏感なんだからぁ〜っ♡ だいきくんのいじわるっ♪',
      'わっ、耳たぶツンってしたでしょ〜っ！？ そこはくすぐったいから反則だよぉ……💦',
      'ふにゃっ…耳のふちを指先でなぞられると、くすぐったくて肩が上がっちゃうよぉ😆',
      'あははっ！ 耳の後ろコチョコチョするのやめてぇ〜っ！ 変な笑い声出ちゃうってばぁ💦',
      'うぅ…耳元でコソコソされながら触られるの、くすぐったすぎて耐えられないよぉ😳♡',
      'ひゃうっ！ うなじの産毛のあたりツンツンしないでぇ〜っ！ ゾワってするじゃんっ😆',
      'もうっ、耳ばっかり狙い撃ちしてぇ〜っ！ ボクの弱点探ろうとしてるでしょ〜っ？💕'
    ],
    weakLines: [
      'きゃあぁぁっ！！ 耳の中と耳たぶは今日一番ヤバいんだからぁ〜っ！！ 声出ちゃうってばぁ💥😳💦',
      'ひゃうぅっ！！ そこコチョコチョされたら腰が砕けちゃうよぉ〜っ！！ あははっ、だいきくんのスケベぇっ💖💦',
      'だめぇぇっ！！ 耳元とうなじ同時攻めはずるいってばぁ〜っ！！ 笑いすぎて涙出てきちゃうよぉっ😆💕',
      'ひゃっ…♡ 耳たぶを甘噛みするみたいにツンツンしないでぇ…背筋がぞくぞくしちゃう…💕',
      'ふにゃっ…♡ 髪をかき分けながらうなじに触れられるの、なんだかすごくえっちな気分になっちゃう……💗',
      'あぅぅっ！！ 今日耳まわりが超敏感なのに、指先でコリコリされたら我慢できないよぉ〜っ💥😳💦',
      'きゃうっ！！ 耳の穴の入り口コチョコチョは反則級だよぉ〜っ！！ あはははっ、止めてぇぇっ💖💦',
      'んっ…♡ 耳たぶ引っ張りながらコチョコチョされたら、もう力が入らなくなっちゃうよぉ…😳💕',
      'ひゃあぁっ！！ うなじから耳の後ろまで一気になぞられたら、ビクッて飛び跳ねちゃうってばぁ💥😆',
      'だめだめだめっ！！ 耳元は本当に弱いんだから、そんなに執拗にイジめないでぇ〜っ💖💦'
    ]
  },

  // ★ 2. 首すじ・鎖骨（neck） ★
  neck: {
    normalLines: [
      'ひゃうっ！？ 首すじコチョコチョはダメだってばぁ〜っ！ 肩がすくんじゃうよぉ😆💦',
      'わわわっ、鎖骨のあたり指でツンツンしないでぇ〜っ！ くすぐったくて身動きとれないじゃんっ💕',
      'あははっ！ 首の横なぞられると、変な笑い声が出ちゃうからストップ〜っ😆',
      'もうっ、だいきくんの指先が器用すぎて、首まわりがずっとゾワゾワするよぉ〜っ♡',
      'ひゃっ！ 肩のところツンツンされたら、びっくりして飛び上がっちゃうじゃんっ😆',
      'うぅ…首の後ろから肩にかけてなぞられるの、すっごくくすぐったいんだからぁ〜っ💦',
      'わわっ、鎖骨のくぼみ指でくるくるしないでよぉ〜っ！ 変なスイッチ入っちゃうってばぁ😳',
      'あははっ、首すくめてガードしてるのに、隙間から指入れてくるのずるいよぉ〜っ😆♪',
      'もうっ、首まわりは敏感なんだから優しくしてよねっ？ だいきくんのいたずらっ子っ♡',
      'ふにゃっ…肩ポンポンかと思ったらコチョコチョ攻撃だったなんて油断したよぉ〜っ😆💕'
    ],
    weakLines: [
      'ひゃあぁぁっ！！ 首すじと鎖骨は今日ぜったいダメなところなのぉ〜っ！！ あはははっ、やめてぇぇっ💥😆💦',
      'きゃうっ！！ そこコチョコチョされたら体がくねくね暴れちゃうってばぁ〜っ！！ だいきくんのいじわるぅっ💖💦',
      'だめだめだめっ！！ 首元いじられたら一発でギブアップしちゃうよぉ〜っ！！ あははっ、助けてぇっ😆💕',
      'あっっ…首すじに息を吹きかけながら触るのずるいっ…そのまま押し倒されちゃいそう…💗',
      'ひゃうぅっ！！ 鎖骨の上をサワサワなぞられたら、背筋がぞくぞくして腰砕けちゃうよぉ〜っ💥😳💦',
      'あはははっ！！ 首の横コチョコチョ連打は息できなくなるってばぁ〜っ！！ 降参、降参しますぅっ💖💦',
      'うぅっ、今日首すじが超敏感になってるのに、そんなに執拗に責めないでぇ〜っ😆💕',
      'きゃあっ！！ 首と肩の境目ツンツンされたら、ビクンって跳ねて声出ちゃうよぉ〜っ💥💦',
      'もう無理ぃぃっ！！ 首まわり全部くすぐったすぎて、笑いながら泣いちゃうよぉ〜っ💖😆',
      'んっ…♡ 首すじに熱い指先が這うだけで、くすぐったいのと気持ちいいのが混ざって頭真っ白になっちゃう…💗'
    ]
  },

  // ★ 3. おっぱい・胸元（chest） ★
  chest: {
    normalLines: [
      'ひゃああっ！？ お、おっぱい触っちゃダメだよぉ〜っ！！ びっくりして声出ちゃったじゃんっ！',
      'ちょ、ちょっとだいきくんっ!? そこは胸だよぉ…！ 急にタッチしたら心臓止まっちゃうってばぁ…😳',
      'も、もうっ…おっぱいばっかり連続タップしないでよぉ…♡ 顔が真っ赤になっちゃうじゃんっ💕',
      'きゃあっ!? だいきくんのえっちぃっ!! 拡大してるからって大胆すぎるんだからっ…♡',
      'わわっ、胸タッチは反則だよぉ〜っ！ もう、だいきくんがスケベすぎてボク困っちゃう…♡♡',
      'えへへ…だいきくんにならどこ触られても嬉しいけど、胸はちょっと心の準備がいるよぉ…♡♡',
      'ひゃっ！？ 胸のあたりコチョコチョしないでよぉ〜っ！ くすぐったいし恥ずかしいしでパニックになっちゃうっ😳💦',
      'わわっ、お洋服の上からでも十分伝わるんだからねっ！ だいきくんのスケベっ♡',
      'もうっ、さっきから胸元ばっかり狙ってるでしょ〜っ！？ 変な声出たらどうするのっ💕',
      'あははっ…くすぐったいのにドキドキして、心臓が口から飛び出しそうだよぉ〜っ😆💖'
    ],
    weakLines: [
      'あっっ…! そ、そんなに優しく胸に触れられたら、ドキドキして息できなくなっちゃうよぉ…💗',
      'ふにゃっ…♡ おっぱいツンツンするの禁止ぃ…! 変なスイッチ入っちゃうからやめてぇ…💕',
      'んっ…♡ だいきくんの手、あったかくて…胸がドキドキしてるのバレちゃうよぉ…💖',
      'んっ…♡ だめぇ…胸の先っぽ、じんじんして熱くなっちゃうよぉ……💗',
      'あっっ…! お洋服の上からなのに、そんなふうに指先でコリコリされたら声が出ちゃう…っ♡💦',
      'ひゃうっ…♡ おっぱい揉むみたいに優しく触らないでよぉ…体がとろけちゃいそう…💖',
      'きゃあっ!? 胸の谷間まで指を入れてくるなんて、だいきくんのスケベっ…♡💦',
      'ふにゃぁ…♡ そんなに優しくなぞられたら、胸の奥がキュンって締めつけられて我慢できなくなっちゃう……💗',
      'あっ、だめぇ…連続でツンツンされたら、本当に変なスイッチ入っちゃうよぉ…💖',
      'はぁっ…♡ だいきくんの手、すごく熱くて…お洋服の下まで触られたくなっちゃうじゃん…💗💦'
    ]
  },

  // ★ 4. 腋・脇の下（armpit） ★
  armpit: {
    normalLines: [
      'ひゃあぁっ！？ 腋の下コチョコチョはダメだってばぁ〜っ！！ 腕が閉じられなくなっちゃうっ😆💦',
      'あははっ！ 腋のくぼみ指でサワサワしないでよぉ〜っ！ くすぐったすぎて飛び跳ねちゃうじゃんっ💦',
      'わわわっ！ 腕上げた隙に腋を狙い撃ちするなんて、だいきくんの策士ぃ〜っ😆💕',
      'もうっ、腋はすごく敏感なんだからコチョコチョ禁止ぃ〜っ！ 変な笑い声出ちゃうってばぁ💦',
      'ひゃうっ！ 腋の下ツンツンされるの、ゾワゾワって背筋に電気が走るよぉ〜っ😆',
      'あははっ！ ガードしてるのに腕の隙間から指入れてくるのずるいよぉ〜っ💦',
      'うぅ…腋ばっかり責められたら恥ずかしいし笑いすぎて力抜けちゃうよぉ〜っ😳💕',
      'きゃあっ！ 腋のあたり指でくるくるしないでぇ〜っ！ 息継ぎできなくなっちゃうじゃんっ😆',
      'もうっ、腋くすぐって楽しいの〜？ ボクもう笑いすぎて顔が真っ赤だよぉ💦',
      'わわっ、両腕押さえながら腋コチョコチョするのは反則級だよぉ〜っ😆♡'
    ],
    weakLines: [
      'ぎゃあぁぁっ！！ 腋の下は今日一番ヤバい弱点なのぉ〜っ！！ あははははっ、死んじゃうぅぅっ💥😆💦',
      'ひゃうぅっ！！ 腋のくぼみピンポイント連打は無理無理無理ぃっ！！ やめて、やめてぇぇっ💖💦',
      'あははっ、息ができないっ！！ 今日腋が超敏感になってるのに、だいきくんの鬼ぃ〜っ！！ 降参しますぅっ😆💕',
      'きゃあぁっ！！ 腋の下をサワサワなぞられたら、くすぐったすぎて気絶しちゃうよぉ〜っ💥😆💦',
      'だめぇぇっ！！ 腋と胸の横を同時にコチョコチョされたら逃げられないってばぁ〜っ💖💦',
      'あはははっ！！ もう無理、腋だけは本当に耐えられないのぉ〜っ！！ 笑いすぎて涙ボロボロだよぉ😆💕',
      'ひゃあぁっ！！ 腋の下に熱い指先が這うだけでビクビク跳ねちゃうんだからぁ〜っ💥😳💦',
      'うぅっ、だめぇっ！！ 腋ばっかり執拗にイジめられたら、変なスイッチまで入っちゃうよぉ〜っ💗💦',
      'あははっ、腹筋割れちゃうっ！！ 腋コチョコチョ止めてくれたら何でも言うこと聞くからぁ〜っ😆💖',
      'きゃうぅっ！！ 腋の奥まで指でグリグリしないでぇぇっ！！ 完全にギブアップぅ〜っ💥💦'
    ]
  },

  // ★ 5. お腹・みぞおち（stomach） ★
  stomach: {
    normalLines: [
      'あははっ！ お腹の真ん中コチョコチョしないでよぉ〜っ！ 体がよじれちゃうじゃんっ😆💦',
      'わわっ、みぞおちツンツンは反則だよぉ〜っ！ 息が「ふっ！」って変な音になっちゃうっ💕',
      'ひゃっ、お腹指でくるくるしないでぇ〜っ！ くすぐったくて丸まっちゃうよぉ😆',
      'もうっ、お洋服の上からでも十分くすぐったいんだからねっ！ だいきくんのいたずらっ子っ♡',
      'あははっ、お腹くすぐったいってばぁ〜っ！ 笑いすぎてお腹痛くなっちゃうよぉ〜っ😆',
      'ふにゃっ…お腹ツンツンしないでよぉ、さっき食べたのバレちゃうじゃんっ！',
      'もうっ、お洋服の上からでもドキドキしちゃうんだからねっ…！ だいきくんのいじわるっ♡',
      'ひゃうっ！ 肋骨のあたりツンツンするのは禁止だよぉ〜っ！ ゾワってするじゃんっ😆💦',
      'あははっ！ お腹指でトントン歩かないでぇ〜っ！ 変な笑い声止まらなくなっちゃうよぉ💕',
      'わわっ、お腹丸めて防御してるのに隙間からコチョコチョしてくるぅ〜っ😆♪'
    ],
    weakLines: [
      'あははははっ！！ お腹とみぞおちは今日一番の弱点なんだからぁ〜っ！！ 腹筋割れちゃうってばぁ💥😆💦',
      'ひゃあぁっ！！ そこ連打されたら笑いすぎて涙がボロボロ出ちゃうよぉ〜っ！！ もう許してぇぇっ💖💦',
      'うぅっ、だめぇっ！！ お腹コチョコチョされたら手も足もバタバタしちゃうよぉ〜っ！！ あははっ、降参ぅっ😆💕',
      'きゃあぁっ！！ みぞおちからお腹まで一気になぞられたら、腰が砕けちゃうってばぁ〜っ💥😆💦',
      'あははっ！！ お腹の真ん中コリコリするの反則すぎぃっ！！ 笑いすぎて息できなくなるぅ〜っ💖💦',
      'だめぇぇっ！！ お腹ばっかり連続攻撃されたら、床ゴロゴロ転げ回っちゃうよぉ〜っ😆💕',
      'ひゃうぅっ！！ 今日お腹まわり超敏感なのに、だいきくんの指が器用すぎて耐えられないよぉ〜っ💥💦',
      'うぅっ、くすぐったいのとドキドキするのとでお腹の奥がキュンキュンしちゃうよぉ…💗💦',
      'あはははっ！！ もう無理、お腹よじれすぎて立ち上がれないってばぁ〜っ！！ ストップぅぅっ😆💖',
      'きゃうっ！！ 肋骨の下まで指を滑らせないでぇ…！ 変な気分になっちゃうじゃんっ😳💕'
    ]
  },

  // ★ 6. おへそ・下腹部（navel） ★
  navel: {
    normalLines: [
      'ひゃっ！？ おへそツンツンするのは反則だよぉ〜っ！！ 変な感覚がゾワゾワってするじゃんっ😆💦',
      'わわっ、おへそのまわり指でくるくるなぞらないでぇ〜っ！ くすぐったくてお腹へこんじゃうよぉ💕',
      'もうっ、おへそ狙い撃ちするなんてだいきくんのいじわるっ！ そこは敏感なんだからぁ〜っ😳',
      'あははっ！ おへその穴ツンってしないでよぉ〜っ！ びっくりして声出ちゃうってばぁ😆',
      'ふにゃっ…下腹部なぞられると、くすぐったいのにすごくドキドキしちゃうよぉ…♡',
      'ひゃうっ！ おへそコチョコチョはダメだってばぁ〜っ！ 力が抜けてへなへなになっちゃう💦',
      'わわわっ、お洋服の上からおへその位置当ててツンツンしてくるぅ〜っ！ 上手すぎっ😆💕',
      'うぅ…おへそイジられるの、なんだかすごく恥ずかしい気分になっちゃうんだよぉ…😳♡',
      'あははっ！ おへそまわり指でトントンしないでぇ〜っ！ 笑いすぎて息が苦しいよぉ💦',
      'もうっ、おへそばっかり狙わないでよぉ〜っ！ だいきくんのスケベ＆いたずらっ子っ♡'
    ],
    weakLines: [
      'ひゃあぁぁっ！！ おへそは今日一番の弱点なんだからぁ〜っ！！ そこコリコリされたら腰が砕けちゃうっ💥😆💦',
      'きゃうぅっ！！ おへその中まで指先でツンツンしないでぇぇっ！！ ゾワゾワしすぎて頭真っ白になっちゃう💖💦',
      'あはははっ！！ おへそと下腹部同時攻めは反則級だよぉ〜っ！！ もう我慢できないぃっ😆💕',
      'だめぇぇっ！！ おへそから下へ指を滑らせないでぇ…！ 変なスイッチ入っちゃうってばぁ💗💦',
      'ひゃあぁっ！！ 今日おへそが超敏感になってるのに、そんなに執拗にイジめないでぇ〜っ💥😳💦',
      'あははっ、無理無理無理ぃっ！！ おへそコチョコチョされたら全身ビクンって跳ねちゃうよぉ〜っ💖💦',
      'うぅっ…♡ おへそまわりを優しくなぞられるの、くすぐったいのに気持ちよくて動けなくなっちゃう…💗',
      'きゃあっ！！ おへそピンポイント連打はやめてぇぇっ！！ 笑いすぎて涙止まらないよぉ〜っ💥😆',
      'もう降参、降参しますぅ〜っ！！ おへそだけは本当にダメなのぉ〜っ！！ ストップぅっ💖💦',
      'はぁっ…♡ おへそから下腹部に熱い指先が這うだけで、心臓バクバクして溶けちゃいそうだよぉ…💗'
    ]
  },

  // ★ 7. わき腹・くびれ（side） ★
  side: {
    normalLines: [
      'ひゃあっ！？ わき腹ツンツンは王道すぎるってばぁ〜っ！ 飛び跳ねちゃうじゃんっ😆💦',
      'あははっ！ 腰のくびれコチョコチョしないでよぉ〜っ！ 体がくねくねしちゃうってばぁ💦',
      'わわわっ、わき腹の両側をつまむようにツンツンするのずるいよぉ〜っ！ すごくくすぐったいんだからっ💕',
      'もうっ、わき腹狙い撃ちして楽しいの〜？ ボクもう笑いすぎて顔が真っ赤だよぉ😆♡',
      'わっ、腰に手回すのずるいっ…… ぎゅーって抱きしめられるかと思って心臓跳ねちゃったじゃんっ♡',
      'ひゃっ！ 左右のわき腹を交互にツンツンするの反則だよぉ〜っ😆',
      'あははっ！ 腰骨のあたり指でくるくるしないでぇ〜っ！ ゾワゾワして力抜けちゃうよぉ💦',
      'わわっ、わき腹ガードしてるのに後ろから回り込んでくるぅ〜っ！ だいきくん上手すぎっ😆',
      'もうっ、わき腹つつかれるたびに変な声出ちゃうから、誰かに聞こえたら恥ずかしいよぉ〜っ😳💕',
      'ふにゃっ…腰まわりなぞられると、くすぐったくて思わずだいきくんにしがみついちゃうよぉ♡'
    ],
    weakLines: [
      'ぎゃあぁぁっ！！ わき腹とくびれは今日マジで無理なのぉ〜っ！！ あははははっ、死んじゃうぅぅっ💥😆💦',
      'ひゃうぅっ！！ 腰を掴みながらわき腹コチョコチョされたら逃げられないってばぁ〜っ！！ やめて、やめてぇぇっ💖💦',
      'あははっ、息ができないっ！！ 今日わき腹が超敏感になってるのに、だいきくんの鬼ぃ〜っ！！ 降参しますぅっ😆💕',
      'んんっ…! そこ、いま一番敏感になってるんだから…そんなに執拗にイジめないでぇ…💗',
      'ひゃあぁっ！！ わき腹の弱点ピンポイントで連打されたら、笑い転げて床ゴロゴロしちゃうってばぁ💥😆💦',
      'だめぇぇっ！！ 腰骨のすぐ上をサワサワなぞるの、くすぐったすぎて気絶しちゃうよぉ〜っ💖💦',
      'あはははっ！！ もう無理、わき腹だけは本当にダメなのぉ〜っ！！ だいきくんのいじわるぅ〜っ😆💕',
      'きゃうっ！！ わき腹から腰にかけて熱い指先が這うだけで、ビクンって跳ねちゃうよぉ…💗💦',
      'うぅっ、だめぇっ！！ わき腹イジめられすぎて、もう立ってる力も残ってないよぉ〜っ😆💖',
      'ひゃうぅっ！！ そこばっかり連続でコチョコチョされたら、だいきくんに抱きついて動けなくなっちゃうっ💕💦'
    ]
  },

  // ★ 8. おしり・腰まわり（butt） ★
  butt: {
    normalLines: [
      'ひゃあっ！？ お、おしりツンツンしないでよぉ〜っ！！ びっくりして飛び上がっちゃうじゃんっ😳💕',
      'わわわっ！！ おしりのほっぺぷにぷにしながらコチョコチョするのは反則だよぉ〜っ😆💦',
      'もうっ、だいきくんのスケベっ！！ 拡大してるからって大胆すぎるんだからぁ〜っ♡',
      'きゃうっ！？ おしりの下の方なぞらないでぇ〜っ！ ぞわぞわって鳥肌立っちゃうよぉ😳',
      'あははっ！ おしりぺんぺんかと思ったらコチョコチョ攻撃だったなんてずるいよぉ〜っ😆💕',
      'うぅっ…おしりばっかり連続タップしないでよぉ…顔が真っ赤になっちゃうじゃんっ💗',
      'ひゃっ！ 腰からおしりにかけて指でトントン歩かないでぇ〜っ！ くすぐったいってばぁ😆',
      'わわっ、お洋服の上からでも形わかっちゃうんだからあんまり触らないでよぉ…😳♡',
      'もうっ、おしりイジられるの恥ずかしいのに、くすぐったくて笑い声まで出ちゃうよぉ〜っ💦',
      'えへへ…だいきくんにならおしり触られても許しちゃうけど、いたずらしすぎはダメだからねっ？♡'
    ],
    weakLines: [
      'きゃあぁぁっ！！ おしりの付け根は今日一番ヤバい弱点なのぉ〜っ！！ そこコリコリされたら腰抜けちゃうっ💥😳💦',
      'ひゃうぅっ！！ おしり掴みながらコチョコチョするのは反則級だよぉ〜っ！！ だいきくんのスケベぇっ💖💦',
      'あはははっ！！ おしりのほっぺと太ももの境目くすぐられたら我慢できるわけないじゃんっ💥😆💕',
      'だめぇぇっ！！ そんなに執拗におしりなぞられたら、恥ずかしいのとくすぐったいので頭真っ白になっちゃう💗💦',
      'ひゃあぁっ！！ 今日おしりが超敏感になってるのに、指先でツンツン連打しないでぇ〜っ💥😆',
      'うぅっ…♡ おしりを優しく揉むみたいに触られながらイジられたら、変なスイッチ入っちゃうよぉ…💗',
      'あははっ、無理無理ぃっ！！ おしりくすぐられて力が抜けちゃって、もう立ってられないよぉ〜っ😆💖',
      'きゃうっ！！ おしりの割れ目の近くまで指を滑らせないでぇぇっ！！ 顔から火が出ちゃうっ😳💦',
      'だめだめだめっ！！ おしりイジめられすぎてビクビク震えが止まらないよぉ〜っ💖💦',
      'はぁっ…♡ だいきくんの手が熱くて…おしりから全身にドキドキが広がっちゃうよぉ…💗'
    ]
  },

  // ★ 9. 太もも・内もも（thigh） ★
  thigh: {
    normalLines: [
      'きゃあっ！？ 太ももの内側コチョコチョしないでよぉ〜っ！ 膝がガクガクしちゃうじゃんっ😆💦',
      'わわっ、太ももツンツンするの反則だよぉ〜っ！ くすぐったくて跳ねちゃうってばぁ💕',
      'あははっ！ 太もも指でトントン歩かないでぇ〜っ！ ゾワゾワして変な声出ちゃうよぉ😆',
      'もうっ、足がばたついたら危ないんだからねっ！ だいきくんのえっち＆いたずらっ子っ♡',
      'ひゃっ!? 太ももツンツンはびっくりするよぉ〜っ! 急に下の方触るんだもん♡',
      'ふにゃっ…♡ 膝ツンってされたら力が抜けちゃうじゃんっ! だいきくんが支えてね?♪',
      'も、もうっ…太ももばっかりなでなでして、だいきくんったらほんとにえっちなんだからっ😳',
      'んっ…♡ 太もも触れられるの、なんだかすごく甘やかされてる気分で照れちゃうなぁ…♡',
      'もうっ、下の方ばっかりツンツンするだいきくんには、お仕置きでぎゅーってしちゃうんだからっ♡',
      'だいきくんになら、頭のてっぺんからつま先までどこ触られてもいいよっ…💖'
    ],
    weakLines: [
      'ひゃあぁぁっ！！ 太ももの付け根と内ももは今日ぜったい反則だよぉ〜っ！！ 腰が抜けちゃうってばぁ💥😆💦',
      'あはははっ！！ そこコチョコチョされたら足バタバタして抑えきれないよぉ〜っ！！ だめぇぇっ💖💦',
      'きゃうぅっ！！ 今日そこ触られただけでビクビクしちゃうんだからぁ…っ！ 笑いすぎて力入らないよぉっ😆💕',
      'ひゃあっ!? 太ももの内側なんて反則だよぉ…っ💦 ぞくぞくして腰が抜けちゃう…♡',
      'あっっ…! そ、そんなギリギリのラインまで指を這わせたら、もう戻れなくなっちゃうよぉ……💗',
      'ふにゃぁ…♡ だいきくんの手がどんどん上にあがってきて、心臓が張り裂けそうだよぉ…💗',
      'も、もうっ…だいきくんの指づかいがえっちすぎて、立ってられなくなっちゃうじゃん…😳💕',
      'きゃあぁっ！！ 内ももをサワサワなぞられたら、くすぐったいのとゾワゾワするので頭真っ白になっちゃうっ💥💖',
      'だめぇぇっ！！ 太ももの内側コチョコチョ連打は反則級だよぉ〜っ！！ 膝が閉じられなくなっちゃうぅっ😆💦',
      'んっ…♡ 太ももに熱い手のひらを押し当てられたままイジられたら、もう逃げられないよぉ…💗'
    ]
  },

  // ★ 10. あそこ・秘所（crotch） ★
  crotch: {
    normalLines: [
      'きゃうっ!? そ、そんなギリギリのところタッチしちゃダメだってばぁ…!😳💕',
      'ひゃああっ！？ ちょ、ちょっとだいきくんっ！！ そこは絶対にダメなところだよぉ〜っ！！💦',
      'わわわっ！！ 拡大してるからって大胆すぎるんだからっ！！ 顔から火が出そうだよぉ〜っ😳💖',
      'も、もうっ…！ そんなところ連続タップしたら、ボクおかしくなっちゃうってばぁ…っ💕',
      'ひゃっ！？ お洋服の上からでもすごく恥ずかしいんだから、あんまりイジめないでぇ…😳💦',
      'うぅっ…だいきくんのスケベっ…！ そこは一番敏感なんだから急にツンツンしないでよぉ…💗',
      'きゃあっ！？ びっくりして変な声出ちゃったじゃんっ！！ もう、だいきくんのえっちぃっ…💕',
      'はぁ…♡ そんなにじっと見つめながら触れられたら、恥ずかしくて溶けちゃいそうだよぉ…😳',
      'だめだってばぁ…！ そこはこちょこちょする場所じゃないでしょ〜っ！？ 心臓バクバクするよぉ💦',
      'うぅ…だいきくんにだけだよ…？ こんな恥ずかしいところ触らせてあげるの…♡♡'
    ],
    weakLines: [
      'キャウッ!? だめぇ、そこは一番弱いところなんだから…指でなぞっちゃイヤぁ…っ💥😳💦',
      'んっ…♡ スカートの奥まで覗き込まれながら触れられてるみたいで、すごく恥ずかしい…💖',
      'あはっ…♡ そんなに奥までタッチされたら、もう我慢できなくてだいきくんに抱きついちゃう…💗',
      'んんっ…♡ そこばかり連続タップしないで…頭が真っ白になって何も考えられなくなるよぉ…💖💦',
      'はぁ、はぁ…♡ だいきくんに触れられてるだけで、体中がぽかぽかして濡れちゃいそう…💗',
      'も、もうっ…そんなに焦らさないで、いっそだいきくんの好きにしてよぉ…♡💦',
      'ひゃあぁぁっ！！ 今日そこが一番敏感になってるのに、そんなに執拗に責められたら声我慢できないよぉ〜っ💥💖',
      'うぅぅっ…♡ だめぇ、指先が動くたびにビクビクって震えて、腰が砕けちゃうよぉ…💗💦',
      'きゃうぅっ！！ くすぐったいのと気持ちいいのが一気に押し寄せて、もう何も考えられないぃ…💖😳',
      'はぁっ、はぁっ…♡ だいきくんのいじわる…そんなにされたら完全に降参するしかないじゃんっ…💕💦'
    ]
  },

  // ★ 11. 足首・足の裏（foot） ★
  foot: {
    normalLines: [
      'ひゃあぁっ！？ 足の裏コチョコチョはダメだってばぁ〜っ！ 指がキュッて丸まっちゃうよぉ😆💦',
      'あははっ！ 土踏まず指でなぞらないでぇ〜っ！ くすぐったくて転げ回っちゃうじゃんっ💦',
      'わわわっ、足首つかんで足の指の間コチョコチョするの反則だよぉ〜っ！ 助けてぇ😆💕',
      'もうっ、足の裏は防御できないんだからぁ〜っ！ だいきくんのいじわるっ♡',
      'あぅっ…足の裏とか足首はくすぐったいから反則だよぉ〜っ! 急に下の方触るんだもん♡',
      'わっ! 不意打ちで足触られたら飛び跳ねちゃうよぉ〜っ 心臓に悪いんだからっ♡',
      'えへへ、足元までちゃんと構ってくれるの? ボクの全身まるごと愛してくれてるみたいで嬉しいなっ♡♡♡',
      'ひゃっ！ かかとのあたりツンツンされるのも地味にくすぐったいんだからぁ〜っ😆',
      'あははっ！ 足の甲なぞられるの、くすぐったくて足の指がピーンって伸びちゃうよぉ💦',
      'もうっ、足首ギュッて掴まれたら逃げられないじゃんっ！ だいきくんの策士ぃ〜っ😆💕'
    ],
    weakLines: [
      'ぎゃあぁぁっ！！ 足の裏と土踏まずは今日一番の急所なのぉ〜っ！！ あははははっ、無理無理無理ぃっ💥😆💦',
      'ひゃうぅっ！！ 足首固定して足裏コチョコチョはずるすぎるってばぁ〜っ！！ 笑いすぎて涙止まらないよぉっ💖💦',
      'だめぇぇっ！！ 足の指まで全部コチョコチョされたら頭真っ白になっちゃうよぉ〜っ！！ 降参、なんでも言うこと聞くからストップぅっ😆💕',
      'あははははっ！！ 土踏まずを爪先でカリカリするの禁止ぃ〜っ！！ 息できなくて死んじゃうよぉ〜っ💥😆💦',
      'ひゃあぁっ！！ 足の裏の弱点ピンポイント攻撃は反則すぎぃっ！！ 笑いすぎてお腹痛くなっちゃうってばぁ💖💦',
      'きゃうっ！！ 親指と人差し指の間コチョコチョされたら全身ビクンって跳ねちゃうよぉ〜っ💥😆',
      'うぅっ、今日足の裏が超敏感になってるのに、そんなに執拗に責められたら何も考えられなくなっちゃうぅっ💗💦',
      'あははっ、だめだめだめっ！！ 足首から足の裏まで全部くすぐったすぎて、もう立ち上がれないよぉ〜っ😆💕',
      'ひゃうぅっ！！ そんなに優しく足の裏なぞられたら、くすぐったいのとゾワゾワするので頭おかしくなっちゃうっ💖💦',
      '降参、降参しますぅ〜っ！！ 足の裏だけは本当に勘弁してぇ〜っ！！ だいきくんの鬼ぃ〜っ💥😆'
    ]
  }
};

// ★ 隣接エリアを触った時の「弱点ヒント」セリフ（ランダムで末尾に付きます） ★
const TICKLE_ADJACENT_HINTS = [
  '（っ…そこもくすぐったいけど、すぐ隣のあたりが今日はもっとヤバいかも…💦）',
  '（ひゃっ…！ だいきくんの指、今日の弱点のすぐ近くまで来てるよぉ…ドキドキ…😳）',
  '（あはっ…危ない危ない、そこからちょっとズレたらボク本当に耐えられなくなっちゃう…💦）',
  '（うぅ…そのすぐ近くに今日の弱点があるの、バレちゃいそうで怖いよぉ…😳💕）',
  '（ひゃうっ！ 惜しい…というか、そこより隣を触られたらボク一発で降参しちゃうかも…💦）'
];

// ★ 道具別の追加フレーズ（各6パターン） ★
const TICKLE_TOOL_LINES = {
  feather: [
    'ふわぁっ…羽根ぼうきのサワサワ感、指よりじわじわきて耐えられないよぉ〜っ🪶💦',
    'ひゃっ…！ 羽根の先っぽでなぞられると、鳥肌が止まらなくなっちゃうよぉ〜っ🪶😆',
    'うぅっ、ふわふわの羽根が肌に当たるたび、ゾワゾワって背筋に電気が走るよぉ〜っ🪶💕',
    'あははっ！ 羽根ぼうきで優しくサワサワするの、指より何倍もくすぐったいってばぁ〜っ🪶💦',
    'ひゃうぅっ！ 羽根の穂先でピンポイントにコチョコチョされたら我慢できるわけないじゃんっ🪶😆',
    'だめぇ…羽根ぼうき反則すぎるよぉ…触れられてるかどうかのギリギリの感覚が一番くすぐったいのぉっ🪶💗'
  ],
  vibe: [
    'ぶるぶる震えるの反則だよぉ〜っ！！ 振動が奥まで響いてくすぐったさ100倍じゃんっ📳💥',
    'ひゃあぁっ！！ 機械のブルブル当てられたら一瞬で限界きちゃうってばぁ〜っ📳😆💦',
    'あはははっ！！ 細かい振動が全身に伝わって、声までブルブル震えちゃうよぉ〜っ📳💦',
    'だめぇぇっ！！ ブルブル押し当てながら動かされたら、もう逃げる力も残らないよぉ〜っ📳💖',
    'ひゃうぅっ！！ そこブルブル当てたらくすぐったすぎて腰が抜けちゃうってばぁ〜っ📳💥😆',
    'うぅっ、振動が気持ちいいのとくすぐったいので頭真っ白になっちゃうよぉ〜っ📳💗💦'
  ]
};

// ★ 連続コンボ達成時の専用割り込みセリフ ★
const TICKLE_COMBO_LINES = {
  3:  'ひゃっ、3連続コチョコチョ！ テンポ速すぎてガードが追いつかないよぉ〜っ😆💦',
  5:  'あはははっ！5連続コチョコチョ攻撃はやめてぇ〜っ💦 息継ぎできないってばぁ〜っ😆💕',
  8:  'うわわわっ！8コンボ目！？ だいきくんの指の動きが速すぎて残像が見えるよぉ〜っ💥😆',
  10: 'ひゃあぁぁっ！！10コンボ達成とか鬼すぎるよぉ〜っ！！ ボクもう笑いすぎて腹筋ちぎれちゃうっ💥😆💦',
  15: 'だめぇぇっ！！15連続は反則級だよぉ〜っ！！ 頭ふわふわして何も考えられなくなっちゃうぅっ💖💦',
  20: 'ぎゃあぁぁっ！！20コンボとか信じられないぃ〜っ！！ もう完全にギブアップ、だいきくんの勝ちぃ〜っ💥💖💦'
};

// ★ 笑い我慢ゲージ100%（ギブアップ／スペシャル画像切替時）の限界笑いセリフ ★
const TICKLE_MAX_SPECIAL_LINES = [
  'あはははははっ！！ もう無理、限界突破だよぉ〜っ！！ 降参、降参しますぅ〜っ！！💖😆💦',
  'ひゃあぁぁぁっ！！ 笑いすぎて涙も変な声も止まらないよぉ〜っ！！ だいきくんのせいでボク壊れちゃうぅっ💥💕',
  'うぅっ、あはははっ！！ もう指一本動かされてもビクビクしちゃうほど敏感になっちゃったよぉ〜っ！！ 助けてぇぇっ💖💦',
  'きゃあぁぁっ！！ ギブアップ、ギブアップぅ〜っ！！ なんでも言うこと聞くから一回休憩させてぇ〜っ😆💗',
  'はぁ、はぁ…あははっ♡ 笑いすぎて体中がぽかぽかして溶けちゃいそうだよぉ…だいきくんのいじわるっ💖✨',
  'だめぇぇっ！！ 笑い我慢ゲージ爆発しちゃったよぉ〜っ！！ もう恥ずかしい格好でもなんでも見られちゃうぅっ💥😳💖',
  'あはははっ！！ 腹筋痛くて動けないのに、まだコチョコチョされたら本当に気絶しちゃうってばぁ〜っ😆💦',
  'ひゃうぅぅっ！！ 限界超えて全身敏感ゾーンになっちゃったよぉ〜っ！！ だいきくんの責任だからねっ💖💗',
  'うぅぅ…はぁ、はぁ…♡ 笑いすぎて涙目になっちゃったじゃんっ…！ もういじわるしないでぎゅーってしてぇ…😳💕',
  'きゃあぁぁっ！！ 降参宣言しますぅ〜っ！！ だいきくんには絶対勝てないから、もう許してぇぇっ💥😆💖'
];

// ★★★★★★★★ カスタムセリフ追加エリアここまで ★★★★★★★★

// =========================================================
// 4. くすぐりモード 内部ステート管理
// =========================================================
let isTickleModeActive = false;
let currentTickleTool = 'finger';
let tickleLaughGauge = 0;       // 0〜100（100でギブアップ／スペシャル画像）
let tickleComboCount = 0;
let lastTickleTapTs = 0;
let lastTickleImageKey = '';
let lastTickleFaceKey = '';
let lastTickleLine = '';
let todayWeakZoneDiscovered = false;
let tickleFaceWipeMode = 'normal'; // 'normal' | 'large' | 'mini'

// 日付（YYYY-MM-DD）から毎日固定の「今日の弱点部位」を決定
function getTodayTickleWeakZone() {
  const now = new Date();
  const dateSeed = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  let hash = 0;
  for (let i = 0; i < dateSeed.length; i++) {
    hash = ((hash << 5) - hash) + dateSeed.charCodeAt(i);
    hash |= 0;
  }
  const idx = Math.abs(hash) % TICKLE_ZONES.length;
  return TICKLE_ZONES[idx].key;
}

function resetTickleSessionState() {
  currentTickleTool = 'finger';
  tickleLaughGauge = 0;
  tickleComboCount = 0;
  lastTickleTapTs = 0;
  lastTickleImageKey = '';
  lastTickleFaceKey = '';
  todayWeakZoneDiscovered = false;
}

// =========================================================
// 5. 画像取得・ランダム切替（全着せ替え共通の通常4枚 / 顔ワイプ4枚 / スペシャル8枚）
// =========================================================
function getTickleImagePool(useSpecial) {
  const sharedImgs = getSharedTickleImagesMap();
  const targetSlots = useSpecial ? TICKLE_SPECIAL_SLOTS : TICKLE_NORMAL_SLOTS;
  const registered = targetSlots
    .map(s => ({ key: s.key, src: sharedImgs[s.key] || '' }))
    .filter(item => item.src && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(item.src));

  if (registered.length > 0) {
    return registered;
  }

  if (useSpecial) {
    const normalRegistered = TICKLE_NORMAL_SLOTS
      .map(s => ({ key: s.key, src: sharedImgs[s.key] || '' }))
      .filter(item => item.src && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(item.src));
    if (normalRegistered.length > 0) return normalRegistered;
  }

  // 未登録時のみ、着用中衣装の表情イラストへフォールバック
  const activeCos = typeof getActiveCostume === 'function' ? getActiveCostume() : null;
  const activeImgs = (typeof getCostumeImages === 'function' && activeCos)
    ? getCostumeImages(activeCos.id)
    : {};

  const fallbackMoods = useSpecial ? ['love', 'shy', 'cry', 'panic'] : ['happy', 'panic', 'shy', 'love'];
  const moodPool = fallbackMoods
    .map(m => ({ key: `mood_${m}`, src: activeImgs[m] || '' }))
    .filter(item => item.src && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(item.src));

  if (moodPool.length > 0) return moodPool;

  const defaultSrc = activeImgs.normal || '';
  return defaultSrc ? [{ key: 'mood_normal', src: defaultSrc }] : [];
}

function pickNextTickleImageSrc(useSpecial) {
  const pool = getTickleImagePool(useSpecial);
  if (pool.length === 0) return '';
  if (pool.length === 1) {
    lastTickleImageKey = pool[0].key;
    return pool[0].src;
  }
  const candidates = pool.filter(item => item.key !== lastTickleImageKey);
  const finalPool = candidates.length > 0 ? candidates : pool;
  const picked = finalPool[Math.floor(Math.random() * finalPool.length)];
  lastTickleImageKey = picked.key;
  return picked.src;
}

// 左上の「顔のアップ（表情ワイプ）」用プール（全着せ替え共通の顔ワイプ4枚 → フォールバック）
function getTickleFaceWipePool(isWeakOrMax = false) {
  const sharedImgs = getSharedTickleImagesMap();

  // 1. 全衣装共通の顔ワイプ専用スロット4枚（tickle_face1〜4）を最優先
  const faceRegistered = TICKLE_FACE_SLOTS
    .map(s => ({ key: s.key, src: sharedImgs[s.key] || '' }))
    .filter(item => item.src && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(item.src));

  if (faceRegistered.length > 0) {
    return faceRegistered;
  }

  // 2. 未登録時は共通①顔のアップ(tickle_1)または着用中衣装の表情スロットから候補生成
  const activeCos = typeof getActiveCostume === 'function' ? getActiveCostume() : null;
  const activeImgs = (typeof getCostumeImages === 'function' && activeCos)
    ? getCostumeImages(activeCos.id)
    : {};
  const merged = { ...activeImgs, ...sharedImgs };

  const fallbackKeys = isWeakOrMax
    ? ['tickle_1', 'love', 'cry', 'shy', 'panic', 'happy']
    : ['tickle_1', 'shy', 'panic', 'happy', 'love'];

  const fallbackPool = fallbackKeys
    .map(k => ({ key: `fb_${k}`, src: merged[k] || '' }))
    .filter(item => item.src && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(item.src));

  if (fallbackPool.length > 0) return fallbackPool;

  const normalSrc = activeImgs.normal || '';
  return normalSrc ? [{ key: 'fb_normal', src: normalSrc }] : [];
}

function pickNextTickleFaceWipeSrc(isWeakOrMax = false) {
  const pool = getTickleFaceWipePool(isWeakOrMax);
  if (pool.length === 0) return '';
  if (pool.length === 1) {
    lastTickleFaceKey = pool[0].key;
    return pool[0].src;
  }
  const candidates = pool.filter(item => item.key !== lastTickleFaceKey);
  const finalPool = candidates.length > 0 ? candidates : pool;
  const picked = finalPool[Math.floor(Math.random() * finalPool.length)];
  lastTickleFaceKey = picked.key;
  return picked.src;
}

function cycleTickleFaceWipeSize() {
  if (tickleFaceWipeMode === 'normal') tickleFaceWipeMode = 'large';
  else if (tickleFaceWipeMode === 'large') tickleFaceWipeMode = 'mini';
  else tickleFaceWipeMode = 'normal';
  updateTickleFaceWipe(tickleLaughGauge >= 100, false, false);
}

function updateTickleFaceWipe(isHighlight = false, triggerShake = false, pickNewFace = true) {
  const wipe = document.getElementById('mashiroTickleFaceWipe');
  if (!wipe) return;

  if (!isTickleModeActive) {
    wipe.style.display = 'none';
    return;
  }

  let src = '';
  if (!pickNewFace && lastTickleFaceKey) {
    const pool = getTickleFaceWipePool(isHighlight);
    const found = pool.find(item => item.key === lastTickleFaceKey);
    src = found ? found.src : pickNextTickleFaceWipeSrc(isHighlight);
  } else {
    src = pickNextTickleFaceWipeSrc(isHighlight);
  }

  if (!src) {
    wipe.style.display = 'none';
    return;
  }

  wipe.style.display = 'block';
  const borderCol = isHighlight ? '#ec4899' : 'rgba(255,126,179,0.95)';
  wipe.style.borderColor = borderCol;

  if (tickleFaceWipeMode === 'mini') {
    wipe.style.width = 'auto';
    wipe.style.height = 'auto';
    wipe.style.padding = '6px 10px';
    wipe.style.borderRadius = '999px';
    wipe.innerHTML = `<span style="font-size:11px;font-weight:800;color:#fff;white-space:nowrap;">😊 顔ワイプ表示</span>`;
    return;
  }

  // 正円ワイプサイズ（標準 128×128 / 拡大 164×164）
  if (tickleFaceWipeMode === 'large') {
    wipe.style.width = '164px';
    wipe.style.height = '164px';
    wipe.style.padding = '0';
    wipe.style.borderRadius = '50%';
  } else {
    wipe.style.width = '128px';
    wipe.style.height = '128px';
    wipe.style.padding = '0';
    wipe.style.borderRadius = '50%';
  }

  const badgeText = isHighlight ? '💥敏感中' : '😊顔ワイプ';
  wipe.innerHTML = `
    <img src="${src}" alt="顔アップ" style="width:100%;height:100%;object-fit:cover;object-position:center 15%;display:block;border-radius:50%;">
    <div style="position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,rgba(15,23,42,0.86));color:#fff;font-size:9.5px;font-weight:800;text-align:center;padding:8px 4px 4px 4px;letter-spacing:0.02em;">
      ${badgeText}
    </div>
  `;

  if (triggerShake) {
    wipe.animate(
      [
        { transform: 'translateX(0) scale(1)' },
        { transform: 'translateX(-4px) scale(1.04)' },
        { transform: 'translateX(4px) scale(1.04)' },
        { transform: 'translateX(-3px) scale(1.02)' },
        { transform: 'translateX(0) scale(1)' }
      ],
      { duration: 240, easing: 'ease-out' }
    );
  }
}

// =========================================================
// 6. 2次元（縦×横）座標から11部位を判定
// =========================================================
function detectTickleZoneFromCoords(relX, relY) {
  const x = Math.max(0, Math.min(1, Number(relX) || 0.5));
  const y = Math.max(0, Math.min(1, Number(relY) || 0.4));
  const isSide = (x <= 0.34 || x >= 0.66);

  if (y < 0.23) {
    return isSide ? 'ear' : 'neck';
  }
  if (y < 0.39) {
    return isSide ? 'armpit' : 'chest';
  }
  if (y < 0.51) {
    return isSide ? 'side' : 'stomach';
  }
  if (y < 0.62) {
    return isSide ? 'butt' : 'navel';
  }
  if (y < 0.84) {
    return isSide ? 'thigh' : 'crotch';
  }
  return 'foot';
}

// =========================================================
// 7. UI操作：モード切替・道具切替・左右部位ボタン・ゲージ更新
// =========================================================
function toggleTickleMode(forceState = null) {
  const nextState = forceState !== null ? Boolean(forceState) : !isTickleModeActive;
  isTickleModeActive = nextState;

  const toggleBtn = document.getElementById('zoomTickleToggleBtn');
  const panel = document.getElementById('mashiroTickleControlPanel');
  const sideZones = document.getElementById('mashiroTickleSideZones');
  const leftZones = document.getElementById('mashiroTickleLeftZones');
  const moodBar = document.getElementById('mashiroZoomMoodBar');
  const bottomBar = document.querySelector('.mashiro-zoom-bar');
  const zoomImg = document.getElementById('mashiroZoomImg');
  const zoneTag = document.getElementById('mashiroZoomZoneTag');
  const speechText = document.getElementById('mashiroZoomSpeechText');

  if (isTickleModeActive) {
    resetTickleSessionState();
    if (toggleBtn) {
      toggleBtn.textContent = '🪶 くすぐり：ON';
      toggleBtn.style.background = 'var(--pink-500)';
      toggleBtn.style.color = '#fff';
      toggleBtn.style.borderColor = 'var(--pink-500)';
    }
    if (panel) panel.style.display = 'flex';
    if (sideZones) sideZones.style.display = 'flex';
    if (leftZones) leftZones.style.display = 'flex';
    if (moodBar) moodBar.style.display = 'none';
    if (bottomBar) bottomBar.style.display = 'none';
    renderTickleControlPanel();
    updateTickleFaceWipe(false, false, true);

    // くすぐり専用画像へ切り替え
    const nextSrc = pickNextTickleImageSrc(false);
    if (zoomImg && nextSrc) zoomImg.src = nextSrc;

    if (zoneTag) zoneTag.textContent = '🪶 くすぐりモード発動中！';
    if (speechText) {
      speechText.textContent = 'ひゃっ、くすぐりモード！？ 今日の弱点だけは絶対に見つけないでよぉ〜っ😆💦';
    }
  } else {
    if (toggleBtn) {
      toggleBtn.textContent = '🪶 くすぐり：OFF';
      toggleBtn.style.background = '';
      toggleBtn.style.color = '';
      toggleBtn.style.borderColor = '';
    }
    if (panel) panel.style.display = 'none';
    if (sideZones) sideZones.style.display = 'none';
    if (leftZones) leftZones.style.display = 'none';
    if (moodBar) moodBar.style.display = '';
    if (bottomBar) bottomBar.style.display = '';
    updateTickleFaceWipe(false, false, false);

    // 元の着せ替え立ち絵に戻す
    if (zoomImg && typeof getActiveMoodImageSrc === 'function') {
      const normalSrc = getActiveMoodImageSrc(typeof currentMood !== 'undefined' ? currentMood : 'normal');
      if (normalSrc) zoomImg.src = normalSrc;
    }
    if (zoneTag) zoneTag.textContent = '💖 ふれあいモード';
    if (speechText) {
      speechText.textContent = 'ふぅ〜っ、くすぐり終了だねっ♡ またいつでもお話ししよっ♪';
    }
  }
}

function setTickleTool(toolKey) {
  if (!TICKLE_TOOLS[toolKey]) return;
  currentTickleTool = toolKey;
  renderTickleControlPanel();
  const speechText = document.getElementById('mashiroZoomSpeechText');
  if (speechText) {
    if (toolKey === 'feather') {
      speechText.textContent = 'うわっ、羽根ぼうき持ち出したの！？ サワサワするの反則だよぉ〜っ🪶💦';
    } else if (toolKey === 'vibe') {
      speechText.textContent = 'ひゃっ！？ ブルブル震えるやつはダメだってばぁ〜っ！！📳💦';
    } else {
      speechText.textContent = '指でコチョコチョだねっ…？ 負けないんだからぁ〜っ👆😆';
    }
  }
}

function calmDownTickleGauge() {
  tickleLaughGauge = 0;
  tickleComboCount = 0;
  lastTickleImageKey = '';
  lastTickleFaceKey = '';
  renderTickleControlPanel();
  updateTickleFaceWipe(false, false, true);

  if (isTickleModeActive) {
    const zoomImg = document.getElementById('mashiroZoomImg');
    const nextSrc = pickNextTickleImageSrc(false);
    if (zoomImg && nextSrc) zoomImg.src = nextSrc;
  }
}

function renderTickleControlPanel() {
  const panel = document.getElementById('mashiroTickleControlPanel');
  const sideZones = document.getElementById('mashiroTickleSideZones');
  const leftZones = document.getElementById('mashiroTickleLeftZones');
  const isMax = tickleLaughGauge >= 100;
  const gaugeColor = isMax ? '#ec4899' : (tickleLaughGauge >= 70 ? '#f59e0b' : '#10b981');
  const weakKey = getTodayTickleWeakZone();

  if (panel) {
    const toolsHtml = Object.values(TICKLE_TOOLS).map(t => `
      <button type="button"
        class="mood-exact-btn ${currentTickleTool === t.key ? 'active' : ''}"
        style="padding:2px 8px;font-size:10.5px;"
        onclick="event.stopPropagation(); setTickleTool('${t.key}')">
        ${t.label}
      </button>
    `).join('');

    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
        <div style="display:flex;align-items:center;gap:4px;">
          ${toolsHtml}
        </div>
        <div style="display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:800;color:#fff;">
          ${tickleComboCount >= 2 ? `<span style="background:#f59e0b;color:#fff;padding:1px 6px;border-radius:99px;">🔥${tickleComboCount}連</span>` : ''}
          <span>${isMax ? '💥MAX!' : `😂${tickleLaughGauge}%`}</span>
        </div>
      </div>
      <div style="width:100%;height:5px;background:rgba(255,255,255,0.22);border-radius:99px;overflow:hidden;">
        <div style="width:${tickleLaughGauge}%;height:100%;background:${gaugeColor};transition:width 0.2s ease;"></div>
      </div>
    `;
  }

  const renderZoneBtnHtml = (z) => {
    const isDiscoveredWeak = todayWeakZoneDiscovered && z.key === weakKey;
    const bg = isDiscoveredWeak ? 'rgba(236,72,153,0.92)' : 'rgba(15,23,42,0.72)';
    const border = isDiscoveredWeak ? '#fbcfe8' : 'rgba(255,255,255,0.35)';
    return `
      <button type="button"
        style="display:flex;align-items:center;justify-content:center;gap:3px;padding:5px 8px;border-radius:999px;border:1.5px solid ${border};background:${bg};color:#fff;font-size:10.5px;font-weight:800;backdrop-filter:blur(4px);box-shadow:0 2px 6px rgba(0,0,0,0.3);cursor:pointer;white-space:nowrap;"
        onclick="event.stopPropagation(); triggerTickleByZone('${z.key}')">
        <span>${isDiscoveredWeak ? '💥' : z.icon}</span><span>${z.label}</span>
      </button>
    `;
  };

  // 左端（前半5部位：耳・首すじ・おっぱい・腋・お腹）
  if (leftZones) {
    leftZones.style.display = isTickleModeActive ? 'flex' : 'none';
    leftZones.style.flexDirection = 'column';
    leftZones.style.gap = '5px';
    leftZones.innerHTML = TICKLE_ZONES.slice(0, 5).map(renderZoneBtnHtml).join('');
  }

  // 右端（後半6部位：おへそ・わき腹・おしり・太もも・あそこ・足裏）
  if (sideZones) {
    sideZones.style.display = isTickleModeActive ? 'flex' : 'none';
    sideZones.style.flexDirection = 'column';
    sideZones.style.gap = '5px';
    sideZones.innerHTML = TICKLE_ZONES.slice(5).map(renderZoneBtnHtml).join('');
  }
}

// =========================================================
// 8. くすぐり実行コア処理（画像タップ・部位ボタン共通）
// =========================================================
function executeTickleAction(zoneKey, clientX = null, clientY = null) {
  const zoomImg = document.getElementById('mashiroZoomImg');
  const stage = document.getElementById('mashiroZoomStage');
  if (!zoomImg || !stage) return;

  const zoneMeta = TICKLE_ZONES.find(z => z.key === zoneKey) || TICKLE_ZONES[2];
  const pack = TICKLE_REACTIONS[zoneKey] || TICKLE_REACTIONS.chest;
  const tool = TICKLE_TOOLS[currentTickleTool] || TICKLE_TOOLS.finger;
  const weakKey = getTodayTickleWeakZone();

  const isWeakHit = (zoneKey === weakKey);
  const isAdjacentHit = !isWeakHit && (TICKLE_ADJACENT_ZONES[weakKey] || []).includes(zoneKey);

  if (isWeakHit) {
    todayWeakZoneDiscovered = true;
  }

  // コンボ判定（3秒以内の連続入力）
  const now = Date.now();
  if (now - lastTickleTapTs <= 3000) {
    tickleComboCount += 1;
  } else {
    tickleComboCount = 1;
  }
  lastTickleTapTs = now;

  // 笑い我慢ゲージ加算
  const wasMaxBefore = tickleLaughGauge >= 100;
  const baseGain = isWeakHit ? 24 : (isAdjacentHit ? 12 : 8);
  const comboBonus = Math.min(10, Math.floor(tickleComboCount / 3) * 2);
  const totalGain = Math.round((baseGain + comboBonus) * tool.gaugeMul);
  tickleLaughGauge = Math.min(100, tickleLaughGauge + totalGain);
  const isMaxNow = tickleLaughGauge >= 100;

  // 羞恥心（照れ度）も連動して上昇
  if (typeof addMashiroShyLevel === 'function') {
    const shyGain = isWeakHit ? (tool.shyDelta + 8) : tool.shyDelta;
    addMashiroShyLevel(shyGain);
  }

  // セリフ抽選
  let chosenLine = '';
  if (isMaxNow && (!wasMaxBefore || Math.random() < 0.65)) {
    const spPool = TICKLE_MAX_SPECIAL_LINES.filter(l => l !== lastTickleLine);
    const pool = spPool.length > 0 ? spPool : TICKLE_MAX_SPECIAL_LINES;
    chosenLine = pool[Math.floor(Math.random() * pool.length)];
  } else if (TICKLE_COMBO_LINES[tickleComboCount]) {
    chosenLine = TICKLE_COMBO_LINES[tickleComboCount];
  } else {
    const rawLines = isWeakHit ? pack.weakLines : pack.normalLines;
    const candidates = rawLines.filter(l => l !== lastTickleLine);
    const pool = candidates.length > 0 ? candidates : rawLines;
    chosenLine = pool[Math.floor(Math.random() * pool.length)];

    // 道具の追加フレーズや隣接ヒントを自然に付加
    if (!isWeakHit && isAdjacentHit && Math.random() < 0.65) {
      const hint = TICKLE_ADJACENT_HINTS[Math.floor(Math.random() * TICKLE_ADJACENT_HINTS.length)];
      chosenLine = `${chosenLine}\n${hint}`;
    } else if (TICKLE_TOOL_LINES[currentTickleTool] && Math.random() < 0.4) {
      const tLines = TICKLE_TOOL_LINES[currentTickleTool];
      const tAdd = tLines[Math.floor(Math.random() * tLines.length)];
      chosenLine = `${chosenLine}\n${tAdd}`;
    }
  }
  lastTickleLine = chosenLine;

  // 画像切り替え（ゲージMAXならスペシャル8枚から、通常時は4枚からランダム）
  const nextSrc = pickNextTickleImageSrc(isMaxNow);
  if (nextSrc) {
    zoomImg.src = nextSrc;
  }

  // 左上の「円形顔アップワイプ」も4枚プールからランダム更新＆震え演出
  updateTickleFaceWipe(isWeakHit || isMaxNow, true, true);

  // バッジ＆吹き出しテキスト更新
  const zoneTag = document.getElementById('mashiroZoomZoneTag');
  const speechText = document.getElementById('mashiroZoomSpeechText');
  if (zoneTag) {
    if (isMaxNow) {
      zoneTag.textContent = `💥 限界ギブアップ！｜${zoneMeta.fullLabel}`;
    } else if (isWeakHit) {
      zoneTag.textContent = `💥 今日の弱点ヒット！｜${zoneMeta.fullLabel}`;
    } else {
      zoneTag.textContent = `${tool.icon} ${zoneMeta.fullLabel}`;
    }
  }
  if (speechText) {
    speechText.textContent = chosenLine;
  }

  // メイン画面側のチャットログ＆表情にも反映
  const targetMood = isMaxNow ? 'love' : (isWeakHit ? 'shy' : 'happy');
  if (typeof setMashiroMoodAndSpeech === 'function') {
    setMashiroMoodAndSpeech(targetMood, chosenLine);
  }
  if (typeof renderMoodSelectorBar === 'function') renderMoodSelectorBar();
  if (typeof renderZoomMoodBar === 'function') renderZoomMoodBar();
  renderTickleControlPanel();

  // 揺れアニメーション（弱点・MAX時は連続強振）
  stage.classList.remove('shake');
  void stage.offsetWidth;
  stage.classList.add('shake');
  if (isWeakHit || isMaxNow) {
    setTimeout(() => {
      stage.classList.remove('shake');
      void stage.offsetWidth;
      stage.classList.add('shake');
    }, 220);
  }

  // 浮遊絵文字エフェクト（選択中の道具アイコン ＋ ハートが必ずセットで舞い上がる）
  const rect = zoomImg.getBoundingClientRect();
  const fx = clientX !== null ? clientX : (rect.left + rect.width * 0.5);
  const fy = clientY !== null ? clientY : (rect.top + rect.height * 0.45);
  if (typeof spawnZoomFloatingEmoji === 'function') {
    const heart = tool.heartIcons[Math.floor(Math.random() * tool.heartIcons.length)];
    const burstIcons = (isWeakHit || isMaxNow)
      ? [tool.icon, heart, '💥', '💖']
      : [tool.icon, heart];

    burstIcons.forEach((em, i) => {
      const ox = (i - (burstIcons.length - 1) / 2) * 26 + (Math.random() * 10 - 5);
      const oy = (Math.random() * 20 - 10);
      setTimeout(() => spawnZoomFloatingEmoji(fx + ox, fy + oy, em), i * 65);
    });
  }
}

// 画像上の座標タップから呼び出される入口
function triggerTickleFromTap(clientX, clientY) {
  const zoomImg = document.getElementById('mashiroZoomImg');
  if (!zoomImg) return;
  const rect = zoomImg.getBoundingClientRect();
  const relX = rect.width > 0 ? (clientX - rect.left) / rect.width : 0.5;
  const relY = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.4;
  const zoneKey = detectTickleZoneFromCoords(relX, relY);
  executeTickleAction(zoneKey, clientX, clientY);
}

// 部位ボタンから直接呼び出される入口
function triggerTickleByZone(zoneKey) {
  executeTickleAction(zoneKey, null, null);
}