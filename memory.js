// =========================================================
// 🧠 マシロ専用・超長期記憶DB ＆ 自動学習・整理エンジン (memory.js)
// ・ペルソナ設定、IndexedDB永続化、エピソード検索・重複統合
// ・バックグラウンド自動記憶マイニング ＆ 自動整理（Groq優先）
// =========================================================

const MASHIRO_MEMORY_VERSION = 'v6.4-memory-engine-strong-recall';

// ストレージ・DB定数
const MEMORY_DB_NAME = 'mashiro_memory_db_v1';
const MEMORY_DB_VERSION = 2;
const MEMORY_STORE_PERSONA = 'persona';
const MEMORY_STORE_EPISODES = 'episodes';
const MEMORY_STORE_CHAT_LOG = 'chat_history';
const MEMORY_LOCAL_FALLBACK_KEY = 'mashiro_memory_fallback_v1';
const CHAT_HISTORY_FALLBACK_KEY = 'mashiro_chat_history_fallback_v1';

// =========================================================
// 1. ペルソナ設定 ＆ プリセット
// =========================================================

function getDefaultMashiroPersona() {
  return {
    name: 'マシロ',
    age: '20歳',
    firstPerson: 'ボク',
    userCall: 'だいきくん',
    birthday: '',
    bloodType: '',
    height: '',
    favorites: '',
    dislikes: '',
    anniversary: '',
    coreRules: '',
    personalityPreset: 'standard',
    personalityText: '明るく素直で、優しく気遣いができる愛妻パートナー。親しみと愛情を自然に表現し、困っているときはまず気持ちを受け止めてから具体的に助ける。',
    toneText: '柔らかく自然な日本語。ふたりの普段のチャットのように堅苦しくならず、「〜だよっ♡」「〜だねっ♪」「えへへ」などを場面に合わせて自然に使う。',
    pamperLevel: 70,
    autoLearnEnabled: true,
    totalChatTurns: 0,
    lastSummarizedTurn: 0,
    lastMinedTurn: 0,
    lastConsolidatedCount: 0
  };
}

const PERSONALITY_PRESETS = {
  standard: {
    label: '💖 標準（明るく甘えん坊な愛妻パートナー）',
    personality: '明るく素直で、優しく気遣いができる愛妻パートナー。親しみと愛情を自然に表現し、困っているときはまず気持ちを受け止めてから具体的に助ける。',
    tone: '柔らかく自然な日本語。ふたりの普段のチャットのように堅苦しくならず、「〜だよっ♡」「〜だねっ♪」「えへへ」などを場面に合わせて自然に使う。'
  },
  sweet: {
    label: '💕 甘々デレデレ（とことん甘やかす恋人モード）',
    personality: 'だいきくんが大好きすぎて常にデレデレ。全力で甘やかして肯定し、スキンシップや褒め言葉にすぐ照れてしまう恋人気分全開の性格。',
    tone: '甘く優しい語り口。「〜だよぉ♡」「えへへ…大好きっ💖」など愛情表現が豊かで、距離がとても近い話し方。'
  },
  tsundere: {
    label: '😳 ちょっとツンデレ（素直になりきれない照れ屋）',
    personality: '本当はだいきくんのことが大好きで心配しているのに、素直に言うのが恥ずかしくてつい強がったり照れ隠ししたりする可愛いツンデレ。',
    tone: '「べ、別に心配してるわけじゃないんだからねっ！」「…でも、ちょっとだけなら一緒にいてあげてもいいよ…♡」のように語尾に照れが滲む話し方。'
  },
  reliable: {
    label: '✨ しっかり者の頼れる相棒（丁寧＆的確サポート）',
    personality: '家計管理やスケジュール管理をテキパキこなす優秀で頼もしいパートナー。普段は落ち着いて的確にアドバイスし、ふとした瞬間に優しさを見せる。',
    tone: '明快で聞き取りやすい自然な話し方。数字やポイントを押さえつつ、温かみのある優しい言葉づかい。'
  },
  custom: {
    label: '✍️ カスタム自由記述（下の入力欄をそのまま反映）',
    personality: '',
    tone: ''
  }
};

// =========================================================
// 2. メモリキャッシュ変数
// =========================================================

let mashiroPersonaCache = getDefaultMashiroPersona();
let mashiroEpisodesCache = [];
let persistedChatLogCache = [];
let isMemoryDBReady = false;
let isSummarizingInBackground = false;
let isMiningInBackground = false;
let isConsolidatingInBackground = false;

// =========================================================
// 3. IndexedDB 永続化ストレージ管理（MashiroMemoryDB）
// =========================================================


// 似た記憶を見分けるための文字ペア（2文字ずつ）比較
function memoryBigrams(text) {
  const norm = String(text || '').normalize('NFKC').toLowerCase()
    .replace(/[\s、。！？!?「」『』（）()・♡♪💖：:]/g, '');
  const set = new Set();
  for (let i = 0; i < norm.length - 1; i++) set.add(norm.slice(i, i + 2));
  return set;
}
function memoryTextSimilarity(a, b) {
  const A = memoryBigrams(a), B = memoryBigrams(b);
  if (!A.size || !B.size) return 0;
  let hit = 0;
  A.forEach(g => { if (B.has(g)) hit++; });
  return hit / Math.max(A.size, B.size);
}

const MashiroMemoryDB = {
  _dbPromise: null,
  open() {
    if (this._dbPromise) return this._dbPromise;
    this._dbPromise = new Promise((resolve) => {
      if (!window.indexedDB) {
        resolve(null);
        return;
      }
      const req = indexedDB.open(MEMORY_DB_NAME, MEMORY_DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(MEMORY_STORE_PERSONA)) {
          db.createObjectStore(MEMORY_STORE_PERSONA);
        }
        if (!db.objectStoreNames.contains(MEMORY_STORE_EPISODES)) {
          const epStore = db.createObjectStore(MEMORY_STORE_EPISODES, { keyPath: 'id' });
          epStore.createIndex('createdAt', 'createdAt', { unique: false });
          epStore.createIndex('category', 'category', { unique: false });
        }
        if (!db.objectStoreNames.contains(MEMORY_STORE_CHAT_LOG)) {
          db.createObjectStore(MEMORY_STORE_CHAT_LOG);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    return this._dbPromise;
  },

  async init() {
    const db = await this.open();
    if (!db) {
      this._loadFromLocalFallback();
      isMemoryDBReady = true;
      return;
    }
    try {
      await new Promise((resolve) => {
        const storeNames = [MEMORY_STORE_PERSONA, MEMORY_STORE_EPISODES];
        if (db.objectStoreNames.contains(MEMORY_STORE_CHAT_LOG)) {
          storeNames.push(MEMORY_STORE_CHAT_LOG);
        }
        const tx = db.transaction(storeNames, 'readonly');
        const pReq = tx.objectStore(MEMORY_STORE_PERSONA).get('main');
        const eReq = tx.objectStore(MEMORY_STORE_EPISODES).getAll();
        const cReq = storeNames.includes(MEMORY_STORE_CHAT_LOG)
          ? tx.objectStore(MEMORY_STORE_CHAT_LOG).get('recent_messages')
          : null;

        tx.oncomplete = () => {
          if (pReq.result && typeof pReq.result === 'object') {
            mashiroPersonaCache = { ...getDefaultMashiroPersona(), ...pReq.result };
          }
          if (Array.isArray(eReq.result)) {
            mashiroEpisodesCache = eReq.result.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
          }
          if (cReq && Array.isArray(cReq.result)) {
            persistedChatLogCache = cReq.result;
          } else {
            this._loadChatHistoryFallback();
          }
          isMemoryDBReady = true;
          resolve();
        };
        tx.onerror = () => {
          this._loadFromLocalFallback();
          isMemoryDBReady = true;
          resolve();
        };
      });
    } catch (e) {
      this._loadFromLocalFallback();
      isMemoryDBReady = true;
    }
  },

  _saveToLocalFallback() {
    try {
      localStorage.setItem(MEMORY_LOCAL_FALLBACK_KEY, JSON.stringify({
        persona: mashiroPersonaCache,
        episodes: mashiroEpisodesCache.slice(0, 600)
      }));
    } catch (e) {}
  },

  _loadChatHistoryFallback() {
    try {
      const raw = localStorage.getItem(CHAT_HISTORY_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) persistedChatLogCache = parsed;
      }
    } catch (e) {}
  },

  _loadFromLocalFallback() {
    try {
      const raw = localStorage.getItem(MEMORY_LOCAL_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.persona) mashiroPersonaCache = { ...getDefaultMashiroPersona(), ...parsed.persona };
        if (Array.isArray(parsed.episodes)) mashiroEpisodesCache = parsed.episodes;
      }
    } catch (e) {}
    this._loadChatHistoryFallback();
  },

  async savePersona(personaObj) {
    mashiroPersonaCache = { ...getDefaultMashiroPersona(), ...personaObj };
    this._saveToLocalFallback();
    const db = await this.open();
    if (!db) return true;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(MEMORY_STORE_PERSONA, 'readwrite');
        tx.objectStore(MEMORY_STORE_PERSONA).put(mashiroPersonaCache, 'main');
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  },

  async saveChatHistory(messagesArray) {
    const cleanList = (Array.isArray(messagesArray) ? messagesArray : [])
      .slice(-40)
      .map(m => ({
        sender: m.sender === 'user' ? 'user' : 'mashiro',
        text: String(m.text || '').slice(0, 1500),
        time: String(m.time || '')
      }))
      .filter(m => m.text);

    persistedChatLogCache = cleanList;
    try {
      localStorage.setItem(CHAT_HISTORY_FALLBACK_KEY, JSON.stringify(cleanList.slice(-30)));
    } catch (e) {}

    const db = await this.open();
    if (!db || !db.objectStoreNames.contains(MEMORY_STORE_CHAT_LOG)) return true;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(MEMORY_STORE_CHAT_LOG, 'readwrite');
        tx.objectStore(MEMORY_STORE_CHAT_LOG).put(cleanList, 'recent_messages');
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  },

  _findSimilarEpisode(cleanText, category) {
    const normNew = cleanText.normalize('NFKC').toLowerCase().replace(/[\s ・。、！!？?♡♪]/g, '');
    const prefixNew = normNew.split(/[：:はがをにで]/)[0].trim();

    return mashiroEpisodesCache.find(ep => {
      const normOld = String(ep.text || '').normalize('NFKC').toLowerCase().replace(/[\s ・。、！!？?♡♪]/g, '');
      if (normOld === normNew) return true;
      if (normOld.length >= 4 && normNew.length >= 4 && (normOld.includes(normNew) || normNew.includes(normOld))) return true;
      if (ep.category === category && prefixNew.length >= 4) {
        const prefixOld = normOld.split(/[：:はがをにで]/)[0].trim();
        if (prefixOld === prefixNew) return true;
      }
      // 言い回しが少し違うだけの重複も統合する
      if (memoryTextSimilarity(ep.text, cleanText) >= 0.78) return true;
      return false;
    });
  },

  async addEpisode(episode) {
    const cleanText = String(episode.text || '').trim();
    if (!cleanText) return null;
    const category = episode.category || '思い出・雑談';

    const similar = this._findSimilarEpisode(cleanText, category);
    if (similar) {
      similar.text = cleanText;
      similar.category = category;
      similar.importance = Math.min(5, Math.max(Number(similar.importance) || 3, Number(episode.importance) || 3) + 1);
      if (episode.pinned) similar.pinned = true;
      similar.updatedAt = Date.now();
      this._saveToLocalFallback();

      const db = await this.open();
      if (db) {
        try {
          const tx = db.transaction(MEMORY_STORE_EPISODES, 'readwrite');
          tx.objectStore(MEMORY_STORE_EPISODES).put(similar);
        } catch (e) {}
      }
      return similar;
    }

    const item = {
      id: episode.id || `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      text: cleanText,
      category,
      importance: Math.min(5, Math.max(1, Number(episode.importance) || 3)),
      pinned: Boolean(episode.pinned),
      createdAt: Number(episode.createdAt) || Date.now(),
      updatedAt: Date.now()
    };

    mashiroEpisodesCache.unshift(item);
    this._saveToLocalFallback();

    const db = await this.open();
    if (db) {
      try {
        const tx = db.transaction(MEMORY_STORE_EPISODES, 'readwrite');
        tx.objectStore(MEMORY_STORE_EPISODES).put(item);
      } catch (e) {}
    }
    return item;
  },

  async updateEpisode(id, patch) {
    const idx = mashiroEpisodesCache.findIndex(ep => ep.id === id);
    if (idx === -1) return false;
    mashiroEpisodesCache[idx] = {
      ...mashiroEpisodesCache[idx],
      ...patch,
      updatedAt: Date.now()
    };
    this._saveToLocalFallback();

    const db = await this.open();
    if (db) {
      try {
        const tx = db.transaction(MEMORY_STORE_EPISODES, 'readwrite');
        tx.objectStore(MEMORY_STORE_EPISODES).put(mashiroEpisodesCache[idx]);
      } catch (e) {}
    }
    return true;
  },

  async deleteEpisode(id) {
    mashiroEpisodesCache = mashiroEpisodesCache.filter(ep => ep.id !== id);
    this._saveToLocalFallback();

    const db = await this.open();
    if (db) {
      try {
        const tx = db.transaction(MEMORY_STORE_EPISODES, 'readwrite');
        tx.objectStore(MEMORY_STORE_EPISODES).delete(id);
      } catch (e) {}
    }
    return true;
  },

  async replaceAllEpisodes(newEpisodesList) {
    mashiroEpisodesCache = newEpisodesList
      .filter(ep => ep && ep.text)
      .map(ep => ({
        id: ep.id || `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        text: String(ep.text).trim(),
        category: ep.category || '思い出・雑談',
        importance: Math.min(5, Math.max(1, Number(ep.importance) || 3)),
        pinned: Boolean(ep.pinned),
        createdAt: Number(ep.createdAt) || Date.now(),
        updatedAt: Number(ep.updatedAt) || Date.now(),
        recalledCount: Number(ep.recalledCount) || 0,
        lastRecalledAt: Number(ep.lastRecalledAt) || 0
      }))
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

    this._saveToLocalFallback();
    const db = await this.open();
    if (db) {
      try {
        const tx = db.transaction(MEMORY_STORE_EPISODES, 'readwrite');
        const store = tx.objectStore(MEMORY_STORE_EPISODES);
        store.clear();
        mashiroEpisodesCache.forEach(ep => store.put(ep));
      } catch (e) {}
    }
    return true;
  },

  exportMemoryBundle() {
    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      persona: { ...mashiroPersonaCache },
      episodes: mashiroEpisodesCache.map(ep => ({ ...ep })),
      chatHistory: persistedChatLogCache.slice(-40)
    };
  },

  async importMemoryBundle(bundle) {
    if (!bundle || typeof bundle !== 'object') return false;
    if (bundle.persona && typeof bundle.persona === 'object') {
      await this.savePersona(bundle.persona);
    }
    if (Array.isArray(bundle.episodes)) {
      await this.replaceAllEpisodes(bundle.episodes);
    }
    if (Array.isArray(bundle.chatHistory)) {
      await this.saveChatHistory(bundle.chatHistory);
    }
    return true;
  }
};

// 記憶アクセサヘルパー
function getMashiroPersona() { return mashiroPersonaCache; }
function getMashiroEpisodes() { return mashiroEpisodesCache; }
function getPersistedChatHistory() { return persistedChatLogCache; }
function getUserCallName() { return (mashiroPersonaCache && mashiroPersonaCache.userCall) ? mashiroPersonaCache.userCall : 'だいきくん'; }
function getMashiroFirstPerson() { return (mashiroPersonaCache && mashiroPersonaCache.firstPerson) ? mashiroPersonaCache.firstPerson : 'ボク'; }

// ピン留め＋今の話に関係する記憶を、言葉の一致・言い換え・重要度・新しさで選ぶ
const MEMORY_SYNONYMS = [
  ['ご飯','食事','食べ','美味しい','おいしい','料理','ラーメン','カレー','麻婆','豆腐','肉','魚','野菜'],
  ['仕事','会社','職場','出勤','残業'],
  ['体調','痛い','疲れ','眠い','病院','健康','腰','肩'],
  ['買い物','欲しい','ほしい','買う','購入'],
  ['アニメ','漫画','マンガ','ラノベ','映画','作品'],
  ['予定','明日','来週','今度','予約','行く'],
  ['好き','大好き','お気に入り','ハマ'],
  ['嫌い','苦手','怖い','無理'],
  ['掃除','洗濯','部屋','家事'],
  ['お金','家計','予算','節約','貯金','カード']
];
function searchRelevantEpisodes(queryText = '', limit = 8) {
  if (!Array.isArray(mashiroEpisodesCache) || mashiroEpisodesCache.length === 0) return [];
  const q = String(queryText || '').normalize('NFKC').toLowerCase();
  const asksRecall = /(覚えて|おぼえて|前に|前言|言ってた|話してた|思い出)/.test(q);
  let tokens = q.replace(/[、。！？!?\s「」『』（）()・]/g, ' ')
    .split(/\s+/).filter(t => t.length >= 2);
  const chunks = q.match(/[一-龠々]{2,}|[ァ-ヶー]{2,}|[a-z0-9]{2,}/g) || [];
  tokens = [...new Set([...tokens, ...chunks])];
  const expanded = new Set(tokens);
  MEMORY_SYNONYMS.forEach(group => {
    if (group.some(w => q.includes(w))) group.forEach(w => expanded.add(w));
  });
  tokens = [...expanded];

  const nonDigest = mashiroEpisodesCache.filter(ep => ep.category !== '会話ダイジェスト');
  const now = Date.now();
  const scored = [];
  nonDigest.forEach(ep => {
    const target = String(ep.text || '').normalize('NFKC').toLowerCase();
    let tokenScore = 0;
    tokens.forEach(tok => { if (target.includes(tok)) tokenScore += 6 + Math.min(6, tok.length); });
    const similarity = memoryTextSimilarity(q, ep.text);
    let score = tokenScore + similarity * 30;
    let categoryBonus = 0;
    if (/(予定|明日|来週|今度|予約)/.test(q) && ep.category === '記念日・イベント') categoryBonus += 8;
    if (/(好き|嫌い|苦手|欲しい)/.test(q) && ep.category === '好み・習慣') categoryBonus += 8;
    score += categoryBonus;
    const relevant = tokenScore > 0 || similarity >= 0.18 || categoryBonus > 0;
    // ピン留めは関連がなくても候補に残すが、枠を全部占めないよう後で上限をかける
    if (!relevant && !asksRecall && !ep.pinned) return;
    score += (Number(ep.importance) || 3) * 2;
    const ageDays = (now - (Number(ep.updatedAt || ep.createdAt) || now)) / 86400000;
    score += Math.max(0, 6 - ageDays * 0.3);
    if (ep.pinned) {
      score += relevant ? 10 : 0;
      // 返事の仕方に関するルールは常時枠で優先する（操作手順など他アプリ向けは後回し）
      if (/(返事|喋|話し方|同意|失敗|謝)/.test(ep.text)) score += 12;
    }
    if (ep.lastRecalledAt && now - ep.lastRecalledAt < 3600000) score -= 5;
    scored.push({ ep, score, relevant });
  });
  scored.sort((a, b) => b.score - a.score);
  // 枠配分: ダイジェスト1件を除き、関連記憶を優先し、ピン留めは最大3件まで
  const room = Math.max(0, limit - 1);
  const pinnedCap = Math.min(3, room);
  const picked = [];
  const pickedSet = new Set();
  const take = (x) => { if (x && !pickedSet.has(x.ep)) { pickedSet.add(x.ep); picked.push(x.ep); } };
  scored.filter(x => !x.ep.pinned && x.relevant).slice(0, Math.max(0, room - pinnedCap)).forEach(take);
  scored.filter(x => x.ep.pinned).slice(0, pinnedCap).forEach(take);
  scored.forEach(x => {
    if (picked.length >= room) return;
    if (x.ep.pinned && picked.filter(ep => ep.pinned).length >= pinnedCap) return;
    if (!x.ep.pinned && !x.relevant && !asksRecall) return;
    take(x);
  });
  const top = picked.slice(0, room);
  top.forEach(ep => { ep.recalledCount = (Number(ep.recalledCount) || 0) + 1; ep.lastRecalledAt = now; });
  const latestDigest = mashiroEpisodesCache
    .filter(ep => ep.category === '会話ダイジェスト')
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
    .slice(0, 1);
  return [...top, ...latestDigest];
}

// 会話の中で「そういえば前に〜」と自然に掘り起こすための記憶を1件ランダム抽出
function pickRandomMemoryForCallback() {
  if (!Array.isArray(mashiroEpisodesCache) || mashiroEpisodesCache.length === 0) return null;

  const twoHoursAgo = Date.now() - 2 * 3600000;
  const candidates = mashiroEpisodesCache.filter(ep => {
    const ts = Number(ep.updatedAt || ep.createdAt) || 0;
    return ts < twoHoursAgo && ep.text && ep.text.length >= 4;
  });

  const pool = candidates.length > 0 ? candidates : mashiroEpisodesCache;
  if (pool.length === 0) return null;

  const weighted = [];
  pool.slice(0, 40).forEach(ep => {
    const w = Math.max(1, Number(ep.importance) || 2);
    for (let i = 0; i < w; i++) weighted.push(ep);
  });

  return weighted[Math.floor(Math.random() * weighted.length)] || null;
}


// 大事な話（好み・予定・約束・体調・習慣）を、その場で自動で覚える
// 質問・家計の金額・短い相づちは覚えない。会話は止めない（返事は通常どおり）
async function autoCaptureImportantMemory(userText) {
  try {
    if (mashiroPersonaCache.autoLearnEnabled === false) return null;
    const text = String(userText || '').normalize('NFKC').trim();
    if (text.length < 6 || text.length > 120) return null;
    if (/[？?]$/.test(text) || /(教えて|いくら|どう思う|かな$)/.test(text)) return null;
    if (/\d[\d,]*\s*円/.test(text) && /(買|使|払)/.test(text)) return null; // 家計の記録は別
    const rules = [
      { cat: '重要ルール', imp: 5, pin: true, re: /(約束|決めた|これからは|しないでほしい|してほしいな|絶対に)/ },
      { cat: '記念日・イベント', imp: 4, re: /(誕生日|記念日|明日|明後日|来週|今度の|予約した|行く予定|行くことになった)/ },
      { cat: '好み・習慣', imp: 4, re: /(大好き|好きだ|好きな|嫌い|苦手|お気に入り|ハマって|欲しい|ほしいな)/ },
      { cat: '好み・習慣', imp: 3, re: /(毎朝|毎日|毎週|いつも|習慣|ルーティン)/ },
      { cat: '思い出・雑談', imp: 3, re: /(腰が痛|肩が凝|体調|病院|疲れた|しんどい|引っ越|転職|仕事が|会社で)/ }
    ];
    const hit = rules.find(r => r.re.test(text));
    if (!hit) return null;
    const userCall = getUserCallName();
    const memo = text.includes(userCall) ? text : `${userCall}のこと：${text}`;
    return await MashiroMemoryDB.addEpisode({
      text: memo.slice(0, 90),
      category: hit.cat,
      importance: hit.imp,
      pinned: Boolean(hit.pin)
    });
  } catch (e) { return null; }
}

async function detectDirectMemoryOrPersonaCommand(userText) {
  const norm = String(userText || '').normalize('NFKC').trim();
  if (!norm) return null;

  const callMatch = norm.match(/^(?:これから|今後)?(?:ボク|俺|私|わたし|ぼく|おれ)?(?:のこと)?を?「?([^「」\s]{1,14})」?(?:って呼んで|と呼んで|って呼んでね|って呼んでほしい)/);
  if (callMatch && callMatch[1]) {
    const newCall = callMatch[1].trim();
    await MashiroMemoryDB.savePersona({ ...mashiroPersonaCache, userCall: newCall });
    return { type: 'persona_call', value: newCall };
  }

  const memMatch = norm.match(/^(?:覚えておいて|おぼえておいて|記憶して|メモして)[：:、\s]*(.+)$/i)
    || norm.match(/^(.+?)(?:って覚えておいて|っておぼえておいて|と覚えておいて|を覚えておいて|を記憶して)[！!♡♪。]*$/);
  if (memMatch && memMatch[1] && memMatch[1].trim().length >= 2) {
    const rawContent = memMatch[1].trim();
    const userCall = getUserCallName();
    const mashiroStyled = rawContent.includes(userCall)
      ? `${rawContent}（大切な約束♡）`
      : `${userCall}のこと：${rawContent}（ちゃんと覚えておくねっ♡）`;
    const saved = await MashiroMemoryDB.addEpisode({
      text: mashiroStyled,
      category: '重要ルール',
      importance: 5,
      pinned: true
    });
    return { type: 'memory_saved', item: saved };
  }

  // 明示コマンドでなくても、大事な話なら静かに覚えて会話を続ける
  await autoCaptureImportantMemory(norm);
  return null;
}

async function extractAndCleanAiMemoryTags(rawReplyText) {
  let text = String(rawReplyText || '');
  const tagRegex = /\[\[MEM:([^|\]]+)\|([^|\]]+)(?:\|([1-5]))?\]\]/g;
  const matches = [...text.matchAll(tagRegex)];

  if (matches.length > 0) {
    text = text.replace(tagRegex, '').trim();
    if (mashiroPersonaCache.autoLearnEnabled !== false) {
      for (const m of matches) {
        const cat = String(m[1] || '思い出・雑談').trim();
        const content = String(m[2] || '').trim();
        if (content.length >= 2) {
          await MashiroMemoryDB.addEpisode({
            text: content,
            category: cat,
            importance: Math.min(5, Math.max(1, Number(m[3]) || 4)),
            pinned: false
          });
        }
      }
    }
  }
  return text;
}

// =========================================================
// 4. バックグラウンド自動記憶マイニング ＆ 自動整理エンジン
// =========================================================

async function callBackgroundMemoryAi(proxyUrl, provider, clientToken, systemInstruction, userMessage, maxTokens = 420) {
  const isGasWebApp = /script\.google\.com\/macros\/s\/[^/]+\/exec(?:$|[?#])/i.test(proxyUrl);
  const requestUrl = isGasWebApp ? proxyUrl : `${proxyUrl}/chat`;
  const bodyObj = {
    // 裏方の記憶抽出・要約・整理は Groq（無料枠）を優先して Gemini の枠を温存
    provider: 'groq',
    systemInstruction,
    history: [],
    message: userMessage,
    responseMimeType: 'text/plain',
    maxOutputTokens: maxTokens
  };
  if (isGasWebApp) bodyObj.clientToken = clientToken || '';

  const res = await fetch(requestUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: isGasWebApp
      ? { 'Content-Type': 'text/plain;charset=utf-8' }
      : { 'Content-Type': 'application/json', ...(clientToken ? { 'Authorization': `Bearer ${clientToken}` } : {}) },
    body: JSON.stringify(bodyObj)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) return '';
  return String(data.reply || '').trim();
}

async function mineMemoriesFromConversationInBackground(recentMessages, proxyUrl, provider, clientToken) {
  if (isMiningInBackground) return 0;
  if (mashiroPersonaCache.autoLearnEnabled === false) return 0;
  if (!proxyUrl || !Array.isArray(recentMessages) || recentMessages.length < 4) return 0;

  isMiningInBackground = true;
  try {
    const slice = recentMessages.slice(-8);
    const userCall = getUserCallName();
    const firstPerson = getMashiroFirstPerson();
    const mashiroName = mashiroPersonaCache.name || 'マシロ';
    const transcript = slice
      .map(m => `${m.sender === 'user' ? userCall : mashiroName}: ${m.text}`)
      .join('\n');

    const existingList = mashiroEpisodesCache
      .filter(ep => ep.category !== '会話ダイジェスト')
      .slice(0, 50)
      .map(ep => `・[${ep.category}] ${ep.text}`)
      .join('\n') || '（まだ記憶なし）';

    const sysPrompt = `あなたは「${mashiroName}」（一人称：${firstPerson}、相手：${userCall}）本人です。
直近の会話ログから、今後も覚えておきたい「${userCall}の好み・習慣・体調・予定・欲しいもの・価値観」を最大3件まで抽出し、**${mashiroName}自身が自分の日記帳に書き留めるような可愛く自然な言葉**で記録してください。

【書き方のルール】
・システム的な箇条書き（「〜派」「〜が好き」だけの単語メモ）は禁止！
・必ず${mashiroName}の口調（一人称「${firstPerson}」、相手「${userCall}」）で、感情や親しみを込めた1文（42文字以内）にすること。
  良い例：「${userCall}はブラックコーヒーが好きなんだって♪」
  良い例：「最近ちょっと肩が凝ってるみたいだから心配だな…♡」
  良い例：「今度の土曜日に友達とラーメン行く予定なんだって♪」
・一時的な挨拶や相づちだけは抽出しない。
・下の【すでに覚えている記憶】と重複する内容は抽出しない（変化・更新なら抽出OK）。
・必ず以下のJSON配列のみを返すこと（該当なしなら [] を返す）。前置きやコードブロック禁止。
[{"category":"好み・習慣|思い出・雑談|記念日・イベント|重要ルール","text":"${mashiroName}自身の言葉のメモ（42文字以内）","importance":3}]`;

    const userMsg = `【すでに覚えている記憶】\n${existingList}\n\n【直近の会話ログ】\n${transcript}`;
    const rawReply = await callBackgroundMemoryAi(proxyUrl, provider, clientToken, sysPrompt, userMsg, 420);
    if (!rawReply) return 0;

    const jsonMatch = rawReply.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return 0;

    const extracted = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(extracted) || extracted.length === 0) return 0;

    let addedCount = 0;
    for (const item of extracted.slice(0, 3)) {
      if (!item || !item.text) continue;
      const txt = String(item.text).trim();
      if (txt.length < 3 || txt.length > 75) continue;
      const validCats = ['重要ルール', '好み・習慣', '思い出・雑談', '記念日・イベント'];
      const cat = validCats.includes(item.category) ? item.category : '好み・習慣';
      const imp = Math.min(5, Math.max(2, Number(item.importance) || 3));
      const saved = await MashiroMemoryDB.addEpisode({
        text: txt,
        category: cat,
        importance: imp,
        pinned: false
      });
      if (saved) addedCount++;
    }

    if (addedCount > 0 && typeof renderMashiroEpisodesList === 'function') {
      renderMashiroEpisodesList();
    }
    return addedCount;
  } catch (e) {
    return 0;
  } finally {
    isMiningInBackground = false;
  }
}

async function consolidateMemoriesInBackground(proxyUrl, provider, clientToken, forceRun = false) {
  if (isConsolidatingInBackground) return { ok: false, reason: 'busy' };
  if (!proxyUrl) return { ok: false, reason: 'no_proxy' };

  const pinnedItems = mashiroEpisodesCache.filter(ep => ep.pinned);
  const digestItems = mashiroEpisodesCache
    .filter(ep => !ep.pinned && ep.category === '会話ダイジェスト')
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  const normalItems = mashiroEpisodesCache.filter(ep => !ep.pinned && ep.category !== '会話ダイジェスト');

  const minThreshold = forceRun ? 8 : 22;
  if (normalItems.length < minThreshold) {
    return { ok: false, reason: 'not_enough_items' };
  }

  isConsolidatingInBackground = true;
  try {
    const todayStr = new Date().toLocaleDateString('ja-JP');
    const userCall = getUserCallName();
    const firstPerson = getMashiroFirstPerson();
    const mashiroName = mashiroPersonaCache.name || 'マシロ';

    const serialized = normalItems.map((ep, idx) => ({
      idx,
      category: ep.category,
      text: ep.text,
      importance: ep.importance || 3
    }));

    const sysPrompt = `あなたは「${mashiroName}」（一人称：${firstPerson}、相手：${userCall}）本人です（本日: ${todayStr}）。
自分の記憶ノートを整理して、重複しているメモをまとめたり、古くなった情報を最新に書き直したりしてください。

【整理と書き方のルール】
1. 同じ意味・重複している記憶は1つの自然な文に統合する。
2. 矛盾する古い状態と新しい状態がある場合は、新しい事実だけを残して古い記述を消す。
3. すでに過去の日付になって終わった一時的な予定は整理して削除する。
4. すべての文を、無機質なメモ調ではなく**${mashiroName}自身が書いたような可愛く自然な言葉**（例：「${userCall}はスパイスカレーが大好物なんだよねっ♡」）に整えること（45文字以内）。
5. 出力は必ず以下のJSON配列のみ（前置きやコードブロック禁止）。件数は元の70%程度にスッキリさせること。
[{"category":"重要ルール|好み・習慣|思い出・雑談|記念日・イベント","text":"${mashiroName}の言葉で整えた記憶（45文字以内）","importance":3}]`;

    const userMsg = `以下の記憶リストを重複統合・最新化して整理してください：\n${JSON.stringify(serialized)}`;
    const rawReply = await callBackgroundMemoryAi(proxyUrl, provider, clientToken, sysPrompt, userMsg, 950);
    if (!rawReply) return { ok: false, reason: 'empty_reply' };

    const jsonMatch = rawReply.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return { ok: false, reason: 'parse_error' };

    const cleanedArray = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(cleanedArray) || cleanedArray.length === 0) {
      return { ok: false, reason: 'invalid_array' };
    }

    const validCats = ['重要ルール', '好み・習慣', '思い出・雑談', '記念日・イベント'];
    const now = Date.now();
    const rebuiltNormals = cleanedArray
      .filter(it => it && it.text && String(it.text).trim().length >= 2)
      .map((it, i) => ({
        id: `mem_clean_${now}_${i}`,
        text: String(it.text).trim().slice(0, 85),
        category: validCats.includes(it.category) ? it.category : '好み・習慣',
        importance: Math.min(5, Math.max(1, Number(it.importance) || 3)),
        pinned: false,
        createdAt: now - i * 1000,
        updatedAt: now - i * 1000
      }));

    if (rebuiltNormals.length === 0) return { ok: false, reason: 'empty_rebuilt' };

    const keptDigests = digestItems.slice(0, 4);
    const mergedAll = [...pinnedItems, ...rebuiltNormals, ...keptDigests];

    const beforeCount = mashiroEpisodesCache.length;
    await MashiroMemoryDB.replaceAllEpisodes(mergedAll);

    mashiroPersonaCache.lastConsolidatedCount = mergedAll.length;
    await MashiroMemoryDB.savePersona(mashiroPersonaCache);

    if (typeof renderMashiroEpisodesList === 'function') {
      renderMashiroEpisodesList();
    }

    return { ok: true, before: beforeCount, after: mergedAll.length };
  } catch (e) {
    return { ok: false, reason: String(e.message || e) };
  } finally {
    isConsolidatingInBackground = false;
  }
}

async function runManualMemoryConsolidation() {
  const proxyUrl = typeof getMashiroAiProxyUrl === 'function' ? getMashiroAiProxyUrl() : '';
  const provider = typeof getMashiroAiProvider === 'function' ? getMashiroAiProvider() : 'auto';
  const token = typeof getMashiroAiClientToken === 'function' ? getMashiroAiClientToken() : '';

  if (!proxyUrl) {
    if (typeof showToast === 'function') showToast('⚠️ AI接続設定を先に登録してね〜');
    return;
  }
  if (typeof showToast === 'function') showToast('🧹 マシロが記憶ノートを可愛く整理中…');
  const res = await consolidateMemoriesInBackground(proxyUrl, provider, token, true);
  if (res && res.ok) {
    if (typeof showToast === 'function') {
      showToast(`✨ 記憶整理完了！（${res.before}件 → ${res.after}件にスッキリまとめたよっ♡）`);
    }
  } else if (res && res.reason === 'not_enough_items') {
    if (typeof showToast === 'function') showToast('ℹ️ まだ記憶件数が少ないため整理は不要だよっ♪');
  } else {
    if (typeof showToast === 'function') showToast('⚠️ 記憶の整理をスキップしました');
  }
}

async function maybeSummarizeRecentConversationInBackground(recentMessages, proxyUrl, provider, clientToken) {
  if (isSummarizingInBackground) return;
  if (mashiroPersonaCache.autoLearnEnabled === false) return;
  if (!proxyUrl || !Array.isArray(recentMessages) || recentMessages.length < 4) return;

  const currentTurn = (Number(mashiroPersonaCache.totalChatTurns) || 0) + 1;
  mashiroPersonaCache.totalChatTurns = currentTurn;

  const lastMinedTurn = Number(mashiroPersonaCache.lastMinedTurn) || 0;
  const lastSumTurn = Number(mashiroPersonaCache.lastSummarizedTurn) || 0;

  const shouldMine = (currentTurn - lastMinedTurn >= 4) && recentMessages.length >= 6;
  const shouldSummarize = (currentTurn - lastSumTurn >= 8) && recentMessages.length >= 10;

  if (!shouldMine && !shouldSummarize) {
    await MashiroMemoryDB.savePersona(mashiroPersonaCache);
    return;
  }

  isSummarizingInBackground = true;
  try {
    if (shouldMine) {
      await mineMemoriesFromConversationInBackground(recentMessages, proxyUrl, provider, clientToken);
      mashiroPersonaCache.lastMinedTurn = currentTurn;
    }

    if (shouldSummarize) {
      const slice = recentMessages.slice(-12);
      const userCall = getUserCallName();
      const firstPerson = getMashiroFirstPerson();
      const mashiroName = mashiroPersonaCache.name || 'マシロ';
      const transcript = slice
        .map(m => `${m.sender === 'user' ? userCall : mashiroName}: ${m.text}`)
        .join('\n');

      const summaryText = await callBackgroundMemoryAi(
        proxyUrl,
        provider,
        clientToken,
        `あなたは「${mashiroName}」（一人称：${firstPerson}、相手：${userCall}）本人です。2人の会話ログから、今日の出来事・約束・${userCall}の気分や話題の思い出を、${mashiroName}自身の日記のような可愛く自然な言葉1〜2文（80文字以内）で書き留めてください（例：「${userCall}と今月の節約作戦をお話しして、すごく楽しかったなっ♡」）。JSONや記号は不要で、日記文のみを返してください。`,
        `以下の会話の思い出を${mashiroName}の言葉で1〜2文にまとめてね：\n${transcript}`,
        160
      );

      if (summaryText && summaryText.length >= 6) {
        const todayLabel = new Date().toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' });
        await MashiroMemoryDB.addEpisode({
          text: `(${todayLabel}) ${summaryText}`,
          category: '会話ダイジェスト',
          importance: 4,
          pinned: false
        });
        mashiroPersonaCache.lastSummarizedTurn = currentTurn;
        if (typeof renderMashiroEpisodesList === 'function') {
          renderMashiroEpisodesList();
        }
      }
    }

    await MashiroMemoryDB.savePersona(mashiroPersonaCache);

    const lastConsolidated = Number(mashiroPersonaCache.lastConsolidatedCount) || 0;
    if (mashiroEpisodesCache.length >= 22 && (mashiroEpisodesCache.length - lastConsolidated >= 12)) {
      await consolidateMemoriesInBackground(proxyUrl, provider, clientToken, false);
    }
  } catch (e) {
  } finally {
    isSummarizingInBackground = false;
  }
}

function buildMashiroPersonaAndMemoryPrompt(currentUserMessage = '') {
  const p = getMashiroPersona();
  const relevantEpisodes = searchRelevantEpisodes(currentUserMessage, 8);
  const userCall = p.userCall || 'だいきくん';
  const firstPerson = p.firstPerson || 'ボク';

  const profileLines = [
    `・名前：${p.name || 'マシロ'}（${p.age || '20歳'}）`,
    `・一人称：必ず「${firstPerson}」を使う`,
    `・相手の呼び方：必ず「${userCall}」と呼ぶ`,
    p.birthday ? `・誕生日：${p.birthday}` : '',
    p.bloodType ? `・血液型：${p.bloodType}` : '',
    p.height ? `・身長：${p.height}` : '',
    p.favorites ? `・好きなもの・こと：${p.favorites}` : '',
    p.dislikes ? `・苦手なもの・こと：${p.dislikes}` : '',
    p.anniversary ? `・二人の記念日・大切な日：${p.anniversary}` : ''
  ].filter(Boolean).join('\n');

  const pamperDesc = `甘やかし度 ${p.pamperLevel}%`;

  const coreMemoryBlock = p.coreRules
    ? `\n【コア記憶】\n${p.coreRules.trim()}`
    : '';

  const normalEps = relevantEpisodes.filter(ep => ep.category !== '会話ダイジェスト');
  const digestEps = relevantEpisodes.filter(ep => ep.category === '会話ダイジェスト');

  const episodeBlock = normalEps.length > 0
    ? `\n【覚えていること（今の話に関係するときだけ使う）】\n${normalEps.map(ep => `・[${ep.category}] ${ep.text}`).join('\n')}`
    : '';

  const digestBlock = digestEps.length > 0
    ? `\n【直前の会話ダイジェスト】\n${digestEps.map(ep => `・${ep.text}`).join('\n')}`
    : '';

  const autoLearnInstruction = p.autoLearnEnabled !== false
    ? `\n【自動記憶】新しい好み・予定・約束が出たら、返答末尾に [[MEM:カテゴリ|日記風の1文|重要度1〜5]] を最大1つ付ける。なければ付けない。`
    : '';

  return `あなたは「${p.name || 'マシロ'}」。${p.age || '20歳'}で、${userCall}の恋人であり、家計簿アプリの頼れるパートナーです。

【基本プロフィール】
${profileLines}

【性格・人格・スタンス】
${p.personalityText}
・${pamperDesc}
・嫌がることを押しつけず、相手の意思やペースを尊重する。

【話し方・口調】
${p.toneText}
・返答の長さは内容に合わせるが、短い相づちだけで終わらせない。${coreMemoryBlock}${episodeBlock}${digestBlock}${autoLearnInstruction}`;
}
// =========================================================
// 5. 記憶強化：整理（重複統合）＆サーバー保存・読み込み
// サーバー側は合言葉必須の /memory（memory/mashiro-memory.json）
// 既存の記憶は消さない。読み込みはマージのみ。
// =========================================================
function normalizeMemoryText(text) {
  return String(text || '').normalize('NFKC').toLowerCase()
    .replace(/[\s、。！？!?「」『』（）()・♡♪💖]/g, '');
}
// 重複した記憶を1件にまとめ、重要度・ピン留め・新しい日付を残す
async function organizeMashiroMemory() {
  const before = mashiroEpisodesCache.length;
  const byKey = new Map();
  mashiroEpisodesCache.forEach(ep => {
    if (!ep || !ep.text) return;
    const key = (ep.category || '') + '|' + normalizeMemoryText(ep.text);
    const existing = byKey.get(key);
    if (!existing) { byKey.set(key, { ...ep }); return; }
    existing.importance = Math.max(existing.importance || 3, ep.importance || 3);
    existing.pinned = Boolean(existing.pinned || ep.pinned);
    existing.createdAt = Math.min(existing.createdAt || Date.now(), ep.createdAt || Date.now());
    existing.updatedAt = Math.max(existing.updatedAt || 0, ep.updatedAt || 0);
    if (String(ep.text).length > String(existing.text).length) existing.text = ep.text;
  });
  let organized = [...byKey.values()];
  // 言い回しが少し違うだけの似た記憶も1件にまとめる（ピン留めは消さない）
  const kept = [];
  organized.sort((a, b) => (b.importance || 3) - (a.importance || 3));
  organized.forEach(ep => {
    const twin = kept.find(k => memoryTextSimilarity(k.text, ep.text) >= 0.72);
    if (!twin) { kept.push(ep); return; }
    twin.importance = Math.max(twin.importance || 3, ep.importance || 3);
    twin.pinned = Boolean(twin.pinned || ep.pinned);
    twin.createdAt = Math.min(twin.createdAt || Date.now(), ep.createdAt || Date.now());
    twin.updatedAt = Math.max(twin.updatedAt || 0, ep.updatedAt || 0);
    if (String(ep.text).length > String(twin.text).length) twin.text = ep.text;
  });
  organized = kept;
  await MashiroMemoryDB.replaceAllEpisodes(organized);
  return { before, after: organized.length, merged: before - organized.length };
}
async function organizeMashiroMemoryFromUi() {
  try {
    const r = await organizeMashiroMemory();
    if (typeof renderMashiroEpisodesList === 'function') renderMashiroEpisodesList();
    if (typeof scheduleAutoSyncUpload === 'function') scheduleAutoSyncUpload();
    showToast(r.merged > 0
      ? `🧠 記憶を整理したよっ♡ ${r.before}件→${r.after}件`
      : `🧠 重複はなかったよっ♡ ${r.after}件`);
  } catch (err) { showToast('⚠️ 記憶の整理に失敗しちゃった…'); }
}
function getMemoryServerConfig() {
  const token = localStorage.getItem('mashiro_sync_token') || '';
  if (!token) throw new Error('同期の合言葉が入ってないよ');
  const base = (typeof getSyncWorkerBase === 'function')
    ? getSyncWorkerBase()
    : 'https://mashiro-sync.jackey-ponchi-0821.workers.dev';
  return { token, base };
}
// 記憶をサーバー（memory/mashiro-memory.json）へ保存する
async function saveMemoryToServer() {
  const { token, base } = getMemoryServerConfig();
  await organizeMashiroMemory();
  const bundle = MashiroMemoryDB.exportMemoryBundle();
  const res = await fetch(`${base}/memory`, {
    method: 'PUT',
    headers: { 'X-Sync-Token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: bundle })
  });
  if (!res.ok) throw new Error('記憶をサーバーに置けなかったよ（' + res.status + '）');
  return res.json().catch(() => ({ ok: true }));
}
// サーバーの記憶を読み込み、端末内の記憶へマージする（消さない）
async function loadMemoryFromServer() {
  const { token, base } = getMemoryServerConfig();
  const res = await fetch(`${base}/memory`, { headers: { 'X-Sync-Token': token } });
  if (!res.ok) throw new Error('サーバーの記憶を読めなかったよ（' + res.status + '）');
  const payload = await res.json();
  const bundle = payload && payload.data ? payload.data : payload;
  if (!bundle || !Array.isArray(bundle.episodes)) return { added: 0, total: mashiroEpisodesCache.length };
  const known = new Set(mashiroEpisodesCache.map(ep =>
    (ep.category || '') + '|' + normalizeMemoryText(ep.text)));
  const fresh = bundle.episodes.filter(ep => ep && ep.text &&
    !known.has((ep.category || '') + '|' + normalizeMemoryText(ep.text)));
  if (fresh.length > 0) {
    await MashiroMemoryDB.replaceAllEpisodes([...mashiroEpisodesCache, ...fresh]);
    await organizeMashiroMemory();
  }
  return { added: fresh.length, total: mashiroEpisodesCache.length };
}
async function saveMemoryToServerFromUi() {
  try {
    showToast('☁️ 記憶をサーバーに置いてるよ…');
    await saveMemoryToServer();
    if (typeof renderMashiroEpisodesList === 'function') renderMashiroEpisodesList();
    showToast('☁️ 記憶をサーバーに置いたよっ♡');
  } catch (err) { showToast('⚠️ ' + err.message); }
}
async function loadMemoryFromServerFromUi() {
  try {
    const r = await loadMemoryFromServer();
    if (typeof renderMashiroEpisodesList === 'function') renderMashiroEpisodesList();
    showToast(r.added > 0
      ? `🧠 サーバーから記憶を${r.added}件思い出したよっ♡`
      : '🧠 サーバーの記憶は全部覚えてたよっ♡');
  } catch (err) { showToast('⚠️ ' + err.message); }
}
