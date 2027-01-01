const STORAGE_KEY = 'mashiro_kakeibo_dx_v1';
const IMAGE_DB_NAME = 'mashiro_kakeibo_img_db_v1';
const IMAGE_STORE_NAME = 'costume_images';
const PROTECTED_IMAGE_STORE_NAME = 'protected_images';

const THEME_META = {
  pink:     { label: '🌸 スイートピンク', dot: '#f2448b', metaColor: '#ff7eb3', bg: '#fff0f6', dress: '#ff85b3' },
  mint:     { label: '🌿 フレッシュミント', dot: '#10b981', metaColor: '#10b981', bg: '#ecfdf5', dress: '#34d399' },
  lavender: { label: '💜 ドリーミーラベンダー', dot: '#8b5cf6', metaColor: '#8b5cf6', bg: '#f5f3ff', dress: '#a78bfa' },
  sky:      { label: '🩵 クリアスカイ', dot: '#0ea5e9', metaColor: '#0ea5e9', bg: '#f0f9ff', dress: '#38bdf8' },
  night:    { label: '🌙 ロマンチックナイト', dot: '#3b2654', metaColor: '#241e36', bg: '#2d2445', dress: '#c084fc' }
};

const FACE_POS_MAP = {
  top:    'center 5%',
  center: 'center center',
  bottom: 'center 85%'
};

const CATEGORY_HIERARCHY = [
  {
    macro: '食費',
    icon: '🍱',
    color: '#f2448b',
    defaultMain: '食費、日用品',
    subs: [
      '食材（肉・魚・野菜）',
      '卵・乳製品・大豆製品',
      'お米・パン・麺類',
      '調味料・スパイス・乾物',
      '惣菜・弁当・外食',
      'お菓子・デザート',
      '飲料（スーパー・コンビニ）'
    ]
  },
  {
    macro: '日用品',
    icon: '🧻',
    color: '#10b981',
    defaultMain: '食費、日用品',
    subs: [
      '日用消耗品',
      '衛生・ケア用品',
      'キッチン・洗濯用品',
      '掃除用品'
    ]
  },
  {
    macro: '娯楽',
    icon: '🎮',
    color: '#8b5cf6',
    defaultMain: '娯楽等',
    subs: [
      '漫画・書籍',
      'ゲーム・課金',
      'ガジェット・趣味',
      '娯楽・お出かけ',
      '推し活・グッズ'
    ]
  },
  {
    macro: '自販機',
    icon: '🥤',
    color: '#3b82f6',
    defaultMain: '食費、日用品',
    subs: ['自販機']
  },
  {
    macro: 'その他',
    icon: '📦',
    color: '#f59e0b',
    defaultMain: '雑費',
    subs: [
      'サブスク・アプリ',
      'ガソリン・車関連',
      '雑費・その他',
      '消費税・調整'
    ]
  }
];

const MAIN_CATEGORIES = ['食費、日用品', 'サブスク', '娯楽等', '雑費', 'ガソリン'];

const MOOD_META = {
  normal:  { label: 'おつかれさま', slotName: '🌸 通常・にこにこ' },
  happy:   { label: 'いいこいいこ', slotName: '😆 節約達成・キラキラ' },
  shy:     { label: 'ぎゅー',       slotName: '😳 照れ・ほめられ' },
  love:    { label: 'ちゅ',         slotName: '💖 ご褒美・らぶらぶ' },
  proud:   { label: '頭なでなで',   slotName: '😏 得意げ・ドヤ顔' },
  panic:   { label: 'しまった',     slotName: '💦 あわあわ・おろおろ' },
  worried: { label: 'どうしたの？', slotName: '😟 心配・しょんぼり' },
  cry:     { label: '慰めて',       slotName: '🥺 うるうる・泣きそう' }
};

function getEmptyImagesMap() {
  return { normal: '', happy: '', shy: '', love: '', proud: '', panic: '', worried: '', cry: '' };
}

function getDefaultCostumes() {
  return [
    {
      id: 'cos_default',
      icon: '🎀',
      name: 'いつもの私服',
      theme: 'pink',
      facePos: 'top',
      customLines: [
        'いつものお洋服が一番落ち着くねっ♡ 今日もだいきくんと一緒に家計簿がんばるぞ〜♪'
      ]
    },
    {
      id: 'cos_date',
      icon: '👗',
      name: 'おめかしデート',
      theme: 'lavender',
      facePos: 'top',
      customLines: [
        'えへへ、おめかしデート服だよっ♪ だいきくんとお出かけする日は、予算の計画もバッチリ立てちゃうねっ♡',
        'どうかな、このお洋服…？だいきくんに可愛いって思ってもらえたらそれだけで大満足だよぉ💖'
      ]
    },
    {
      id: 'cos_room',
      icon: '🌙',
      name: 'おやすみ部屋着',
      theme: 'night',
      facePos: 'top',
      customLines: [
        'ふにゃっ…部屋着に着替えたら、なんだかだいきくんにもっと甘えたくなっちゃった…♡',
        '今夜はゆっくり二人きりでリラックスしよっ♪ 今日の家計簿もお疲れさまっ♡'
      ]
    }
  ];
}

let costumeImagesCache = {};

// サーバー配信の高画質衣装・背景画像（合言葉保護）
// 非公開データリポジトリの画像を、同期Workerの GET /image?path=... から
// X-Sync-Token（同期の合言葉）付きで取得し、Blob URL化して表示する。
// 合言葉未設定・取得失敗時は従来の端末内画像へフォールバックする。
const REMOTE_COSTUME_IMAGES = {
  'cos_1796456310559_s998': ['happy', 'love', 'proud', 'panic', 'worried', 'cry'],
  'cos_default': ['normal', 'happy', 'shy', 'love', 'proud', 'panic', 'worried', 'cry']
};
// 背景：名前 -> データリポジトリ内のパス（例: 'room': 'images/backgrounds/room.svg'）
const REMOTE_BACKGROUND_IMAGES = {};
// アプリから「サーバーに置く」で追加した画像の登録簿（端末内＋同期で共有）
const REMOTE_IMAGE_REGISTRY_KEY = 'mashiro_remote_image_registry';
function loadRemoteImageRegistry() {
  try {
    const raw = JSON.parse(localStorage.getItem(REMOTE_IMAGE_REGISTRY_KEY) || '{}');
    return {
      costumes: (raw && typeof raw.costumes === 'object' && raw.costumes) ? raw.costumes : {},
      backgrounds: (raw && typeof raw.backgrounds === 'object' && raw.backgrounds) ? raw.backgrounds : {}
    };
  } catch (e) { return { costumes: {}, backgrounds: {} }; }
}
function saveRemoteImageRegistry(reg) {
  try { localStorage.setItem(REMOTE_IMAGE_REGISTRY_KEY, JSON.stringify(reg || loadRemoteImageRegistry())); } catch (e) {}
}
function mergeRemoteImageRegistry(incoming) {
  if (!incoming || typeof incoming !== 'object') return loadRemoteImageRegistry();
  const reg = loadRemoteImageRegistry();
  if (incoming.costumes && typeof incoming.costumes === 'object') {
    Object.entries(incoming.costumes).forEach(([id, moods]) => {
      if (!Array.isArray(moods)) return;
      const set = new Set([...(reg.costumes[id] || []), ...moods.filter(m => typeof m === 'string')]);
      reg.costumes[id] = [...set];
    });
  }
  if (incoming.backgrounds && typeof incoming.backgrounds === 'object') {
    Object.entries(incoming.backgrounds).forEach(([name, path]) => {
      if (typeof path === 'string' && path.startsWith('images/backgrounds/')) reg.backgrounds[name] = path;
    });
  }
  saveRemoteImageRegistry(reg);
  return reg;
}
function registerRemoteCostumeImage(costumeId, mood) {
  const reg = loadRemoteImageRegistry();
  const set = new Set([...(reg.costumes[costumeId] || []), mood]);
  reg.costumes[costumeId] = [...set];
  saveRemoteImageRegistry(reg);
  return reg;
}
function registerRemoteBackgroundImage(name, path) {
  const reg = loadRemoteImageRegistry();
  reg.backgrounds[name] = path;
  saveRemoteImageRegistry(reg);
  return reg;
}
// 同期URLの正規化。保存済みの値は書き換えず、使う時にそろえる。
// 末尾の /sync や / 、https:// の付け忘れがあっても通信できるようにする。
function normalizeSyncWorkerUrl(raw) {
  let url = String(raw || '').trim();
  if (!url) return '';
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  url = url.replace(/\/+$/, '');
  url = url.replace(/\/(sync|image|memory)$/i, '');
  return url.replace(/\/+$/, '');
}
function getSyncWorkerBase() {
  const saved = normalizeSyncWorkerUrl(localStorage.getItem('mashiro_sync_worker_url') || '');
  return saved || 'https://mashiro-sync.jackey-ponchi-0821.workers.dev';
}
// 画像ファイルを高画質WebP（幅1440程度・品質0.90）へ変換し、SVG埋め込みテキストにする
function fileToHighQualitySvg(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('画像を読めなかったよ'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('画像を開けなかったよ'));
      img.onload = () => {
        const scale = Math.min(1, 1440 / img.width);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/webp', 0.90);
        resolve({
          width: w, height: h, dataUrl,
          svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" href="${dataUrl}"/></svg>`
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
// 端末内画像（data URL）を高画質WebP（幅1440程度・品質0.90）へ変換し、SVG埋め込みテキストにする
// 元画像が圧縮済みなら画質は上がらない（そのままの画質で置く）。
function dataUrlToHighQualitySvg(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('画像を開けなかったよ'));
    img.onload = () => {
      const scale = Math.min(1, 1440 / img.width);
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const out = canvas.toDataURL('image/webp', 0.90);
      resolve({
        width: w, height: h, dataUrl: out,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image width="${w}" height="${h}" href="${out}"/></svg>`
      });
    };
    img.src = dataUrl;
  });
}
// 合言葉を使ってWorker経由で非公開データリポジトリへ画像を保存する（PUT /image）
async function uploadProtectedImage(path, svgText) {
  const token = localStorage.getItem('mashiro_sync_token') || '';
  if (!token) throw new Error('同期の合言葉が入ってないよ');
  if (!path || !path.startsWith('images/') || path.includes('..')) throw new Error('保存先がおかしいよ');
  const res = await fetch(`${getSyncWorkerBase()}/image?path=${encodeURIComponent(path)}`, {
    method: 'PUT',
    headers: { 'X-Sync-Token': token, 'Content-Type': 'image/svg+xml' },
    body: svgText
  });
  if (!res.ok) throw new Error('サーバーに置けなかったよ（' + res.status + '）');
  // 差し替えた画像が古いキャッシュで表示され続けないよう、端末内保存も消す
  if (typeof invalidateProtectedImageCache === 'function') {
    await invalidateProtectedImageCache(path);
  } else {
    delete protectedImageCache[path];
    delete protectedImageReady[path];
  }
  return res.json().catch(() => ({ ok: true, path }));
}
const protectedImageCache = {}; // path -> Promise<blobUrl>
const protectedImageReady = {}; // path -> blobUrl
function isDisplayableImageSrc(src) {
  return typeof src === 'string' && (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(src) || /^blob:/.test(src));
}
function getProtectedImagePathForCostume(costumeId, mood) {
  const builtIn = REMOTE_COSTUME_IMAGES[costumeId] || [];
  const registered = loadRemoteImageRegistry().costumes[costumeId] || [];
  if (!builtIn.includes(mood) && !registered.includes(mood)) return '';
  return `images/costumes/${costumeId}/${mood}.svg`;
}
function getProtectedImagePathForBackground(name) {
  if (!name) return '';
  if (REMOTE_BACKGROUND_IMAGES[name]) return REMOTE_BACKGROUND_IMAGES[name];
  const registered = loadRemoteImageRegistry().backgrounds[name];
  if (registered) return registered;
  if (String(name).includes('/')) return String(name);
  return `images/backgrounds/${name}.svg`;
}
// 保護画像の端末内キャッシュ（IndexedDB）。合言葉で取得したBlobをそのまま
// 保存し、再起動後もサーバーへ取りに行かず即表示できるようにする。
// 画質は落とさない（取得したBlobを無加工で保存）。保存先は端末内のみで、
// 合言葉なしで開ける場所には置かない。
const PROTECTED_IMAGE_MOODS = ['normal', 'happy', 'shy', 'love', 'proud', 'panic', 'worried', 'cry'];
async function protectedImageStoreRequest(mode, run) {
  try {
    if (typeof MashiroImageDB === 'undefined' || !MashiroImageDB.open) return null;
    const db = await MashiroImageDB.open();
    if (!db || !db.objectStoreNames.contains(PROTECTED_IMAGE_STORE_NAME)) return null;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(PROTECTED_IMAGE_STORE_NAME, mode);
        const req = run(tx.objectStore(PROTECTED_IMAGE_STORE_NAME));
        if (req) {
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } else {
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(null);
        }
      } catch (e) { resolve(null); }
    });
  } catch (e) { return null; }
}
function protectedImageStoreGet(path) {
  return protectedImageStoreRequest('readonly', (store) => store.get(path));
}
function protectedImageStorePut(path, blob) {
  return protectedImageStoreRequest('readwrite', (store) => store.put(blob, path));
}
function protectedImageStoreDelete(path) {
  return protectedImageStoreRequest('readwrite', (store) => store.delete(path));
}
function protectedImageStoreKeys() {
  return protectedImageStoreRequest('readonly', (store) => store.getAllKeys())
    .then((keys) => (Array.isArray(keys) ? keys : []));
}
async function invalidateProtectedImageCache(path) {
  if (!path) return;
  delete protectedImageCache[path];
  if (protectedImageReady[path]) {
    try { URL.revokeObjectURL(protectedImageReady[path]); } catch (e) {}
    delete protectedImageReady[path];
  }
  await protectedImageStoreDelete(path);
}
// 今表示に必要な保護画像（今着ている衣装の全表情＋現在の背景）だけを対象にする
function getCurrentProtectedImagePaths() {
  const paths = [];
  try {
    const activeCos = (typeof getActiveCostume === 'function') ? getActiveCostume() : null;
    if (activeCos) {
      PROTECTED_IMAGE_MOODS.forEach((mood) => {
        const path = getProtectedImagePathForCostume(activeCos.id, mood);
        if (path) paths.push(path);
      });
    }
    const remoteName = localStorage.getItem('mashiro_background_remote_name') || '';
    if (remoteName) {
      const bgPath = getProtectedImagePathForBackground(remoteName);
      if (bgPath) paths.push(bgPath);
    }
  } catch (e) {}
  return [...new Set(paths)];
}
// 端末内キャッシュにある分だけをメモリへ載せる（通信しないので速い）
async function hydrateProtectedImageCache(paths) {
  const targets = (paths || getCurrentProtectedImagePaths())
    .filter((path) => path && !protectedImageReady[path]);
  let hydrated = 0;
  await Promise.all(targets.map(async (path) => {
    const blob = await protectedImageStoreGet(path);
    if (blob && typeof Blob !== 'undefined' && blob instanceof Blob && !protectedImageReady[path]) {
      protectedImageReady[path] = URL.createObjectURL(blob);
      hydrated++;
    }
  }));
  return hydrated;
}
// 対象外（古い衣装・古い背景）のキャッシュを溜め込まないよう掃除する
async function pruneProtectedImageCache(keepPaths) {
  const keep = new Set(keepPaths || []);
  const keys = await protectedImageStoreKeys();
  await Promise.all(keys.filter((key) => !keep.has(key))
    .map((key) => invalidateProtectedImageCache(key)));
}
let protectedImagePreloadRunning = false;
let protectedImagePreloadPending = false;
// 起動後・衣装変更後に裏側で先読みする。表示はブロックせず、失敗は黙って諦める。
const PROTECTED_IMAGE_CACHE_EPOCH_KEY = 'mashiro_protected_cache_epoch';
const PROTECTED_IMAGE_CACHE_EPOCH = '2027010113';
// 画質の悪い版が端末内キャッシュに残っていた場合に備え、版が変わったら
// 一度だけキャッシュを捨ててサーバーの高画質版を取り直す。
async function ensureProtectedImageCacheEpoch() {
  try {
    if (localStorage.getItem(PROTECTED_IMAGE_CACHE_EPOCH_KEY) === PROTECTED_IMAGE_CACHE_EPOCH) return;
    const keys = await protectedImageStoreKeys();
    await Promise.all(keys.map((key) => invalidateProtectedImageCache(key)));
    localStorage.setItem(PROTECTED_IMAGE_CACHE_EPOCH_KEY, PROTECTED_IMAGE_CACHE_EPOCH);
  } catch (e) {}
}
async function preloadCurrentProtectedImages() {
  if (protectedImagePreloadRunning) { protectedImagePreloadPending = true; return; }
  protectedImagePreloadRunning = true;
  try {
    await ensureProtectedImageCacheEpoch();
    const paths = getCurrentProtectedImagePaths();
    const hydrated = await hydrateProtectedImageCache(paths);
    await pruneProtectedImageCache(paths);
    let fetched = 0;
    for (const path of paths) {
      if (protectedImageReady[path]) continue;
      try { await fetchProtectedImageBlobUrl(path); fetched++; } catch (e) {}
    }
    if (hydrated > 0 || fetched > 0) {
      if (typeof applyMashiroBackground === 'function') applyMashiroBackground();
      if (typeof currentMood !== 'undefined' &&
          typeof setMashiroMoodAndSpeech === 'function') {
        setMashiroMoodAndSpeech(currentMood, '', { skipChat: true });
      }
    }
  } catch (e) {
    // 先読み失敗は通常表示に影響させない（次回再試行）
  } finally {
    protectedImagePreloadRunning = false;
    if (protectedImagePreloadPending) {
      protectedImagePreloadPending = false;
      preloadCurrentProtectedImages();
    }
  }
}
function scheduleProtectedImagePreload() {
  const run = () => { preloadCurrentProtectedImages(); };
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(run, { timeout: 2000 });
  } else {
    setTimeout(run, 300);
  }
}
function fetchProtectedImageBlobUrl(path) {
  if (!path) return Promise.reject(new Error('no path'));
  if (protectedImageReady[path]) return Promise.resolve(protectedImageReady[path]);
  if (protectedImageCache[path]) return protectedImageCache[path];
  protectedImageCache[path] = (async () => {
    // まず端末内キャッシュ（再起動後も残る）。あればサーバーへ取りに行かない。
    const cached = await protectedImageStoreGet(path);
    if (cached && typeof Blob !== 'undefined' && cached instanceof Blob) {
      const cachedUrl = URL.createObjectURL(cached);
      protectedImageReady[path] = cachedUrl;
      return cachedUrl;
    }
    const token = localStorage.getItem('mashiro_sync_token') || '';
    if (!token) throw new Error('no token');
    const base = getSyncWorkerBase();
    const res = await fetch(`${base}/image?path=${encodeURIComponent(path)}`, {
      headers: { 'X-Sync-Token': token }
    });
    if (!res.ok) throw new Error('image fetch ' + res.status);
    const blob = await res.blob();
    await protectedImageStorePut(path, blob);
    const url = URL.createObjectURL(blob);
    protectedImageReady[path] = url;
    return url;
  })().catch((err) => {
    delete protectedImageCache[path];
    throw err;
  });
  return protectedImageCache[path];
}
function getRemoteCostumeImageUrl(costumeId, mood) {
  const path = getProtectedImagePathForCostume(costumeId, mood);
  return path ? (protectedImageReady[path] || '') : '';
}
function getRemoteBackgroundImageUrl(name) {
  const path = getProtectedImagePathForBackground(name);
  return path ? (protectedImageReady[path] || '') : '';
}
function getPreferredCostumeImage(costumeId, mood, localMap) {
  const local = localMap || {};
  const localSrc = local[mood] || local.normal || '';
  const path = getProtectedImagePathForCostume(costumeId, mood);
  if (!path) return localSrc;
  if (protectedImageReady[path]) return protectedImageReady[path];
  // 合言葉で高画質版を取得できたら、表示中なら差し替える。失敗時は端末内画像のまま。
  // 表情が切り替わっていても、スロット・着せ替え一覧は高画質版で描き直す。
  fetchProtectedImageBlobUrl(path).then(() => {
    const activeCos = (typeof getActiveCostume === 'function') ? getActiveCostume() : null;
    if (activeCos && activeCos.id === costumeId &&
        typeof currentMood !== 'undefined' && currentMood === mood &&
        typeof setMashiroMoodAndSpeech === 'function') {
      setMashiroMoodAndSpeech(mood, '', { skipChat: true });
    }
    if (typeof renderExportTab === 'function' &&
        document.getElementById('mashiroImgSlots')) renderExportTab();
    if (typeof renderDressupModalContent === 'function' &&
        document.getElementById('dressupCostumeGrid')) renderDressupModalContent();
  }).catch(() => {});
  return localSrc;
}
let isImageDBLoaded = false;

const MashiroImageDB = {
  _dbPromise: null,
  open() {
    if (this._dbPromise) return this._dbPromise;
    this._dbPromise = new Promise((resolve) => {
      if (!window.indexedDB) {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IMAGE_DB_NAME, 2);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(IMAGE_STORE_NAME)) {
          db.createObjectStore(IMAGE_STORE_NAME);
        }
        if (!db.objectStoreNames.contains(PROTECTED_IMAGE_STORE_NAME)) {
          db.createObjectStore(PROTECTED_IMAGE_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { this._dbPromise = null; resolve(null); };
      req.onblocked = () => { this._dbPromise = null; resolve(null); };
    });
    return this._dbPromise;
  },
  async getAll() {
    const db = await this.open();
    if (!db) return {};
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IMAGE_STORE_NAME, 'readonly');
        const store = tx.objectStore(IMAGE_STORE_NAME);
        const out = {};
        const req = store.openCursor();
        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) {
            out[cursor.key] = { ...getEmptyImagesMap(), ...(cursor.value || {}) };
            cursor.continue();
          } else {
            resolve(out);
          }
        };
        req.onerror = () => resolve(out);
      } catch (err) {
        resolve({});
      }
    });
  },
  async getOne(costumeId) {
    if (!costumeId) return getEmptyImagesMap();
    const db = await this.open();
    if (!db) return getEmptyImagesMap();
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IMAGE_STORE_NAME, 'readonly');
        const req = tx.objectStore(IMAGE_STORE_NAME).get(costumeId);
        req.onsuccess = () => {
          const mapObj = { ...getEmptyImagesMap(), ...(req.result || {}) };
          costumeImagesCache[costumeId] = mapObj;
          resolve(mapObj);
        };
        req.onerror = () => resolve(getEmptyImagesMap());
      } catch (err) {
        resolve(getEmptyImagesMap());
      }
    });
  },
  async ensureAllLoaded() {
    if (isImageDBLoaded) return costumeImagesCache;
    const storedImgs = await this.getAll();
    Object.entries(storedImgs).forEach(([cid, mapObj]) => {
      const existing = costumeImagesCache[cid] || getEmptyImagesMap();
      const merged = { ...existing };
      Object.entries(mapObj || {}).forEach(([mood, dataUrl]) => {
        if (dataUrl && typeof dataUrl === 'string' && dataUrl.length > 0) {
          merged[mood] = dataUrl;
        }
      });
      costumeImagesCache[cid] = merged;
    });
    isImageDBLoaded = true;
    return costumeImagesCache;
  },
  async setCostumeImages(costumeId, mapObj) {
    const cleanObj = { ...getEmptyImagesMap(), ...(mapObj || {}) };
    costumeImagesCache[costumeId] = cleanObj;
    const db = await this.open();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IMAGE_STORE_NAME, 'readwrite');
        tx.objectStore(IMAGE_STORE_NAME).put(cleanObj, costumeId);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (err) {
        resolve(false);
      }
    });
  },
  async deleteCostumeImages(costumeId) {
    delete costumeImagesCache[costumeId];
    const db = await this.open();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IMAGE_STORE_NAME, 'readwrite');
        tx.objectStore(IMAGE_STORE_NAME).delete(costumeId);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (err) {
        resolve(false);
      }
    });
  },
  async replaceAll(allMap) {
    const normalized = {};
    Object.entries(allMap || {}).forEach(([cid, mapObj]) => {
      normalized[cid] = { ...getEmptyImagesMap(), ...(mapObj || {}) };
    });
    costumeImagesCache = normalized;
    const db = await this.open();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IMAGE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(IMAGE_STORE_NAME);
        store.clear();
        Object.entries(normalized).forEach(([cid, mapObj]) => {
          store.put(mapObj, cid);
        });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (err) {
        resolve(false);
      }
    });
  }
};

function getActiveCostume() {
  const list = Array.isArray(appData.costumes) && appData.costumes.length > 0
    ? appData.costumes
    : getDefaultCostumes();
  return list.find(c => c.id === appData.activeCostumeId) || list[0];
}

function getCostumeImages(costumeId = appData.activeCostumeId) {
  if (!costumeImagesCache[costumeId]) {
    costumeImagesCache[costumeId] = getEmptyImagesMap();
  }
  return costumeImagesCache[costumeId];
}

function getDefaultCardAliases() {
  return [
    {
      id: 'al_manga',
      label: 'マンガ',
      category: '娯楽等',
      keywords: [
        'AMAZON DOWNLOADS',
        'AMAZON DOVIKLOADS',
        'ΑMAZON DOWNLOADS',
        'GOOGLE PLAY JAPAN',
        'GOOGLE KODANSHA',
        'GOOGLE SQUARE ENI',
        'GOOGLE LINE MANGA',
        'GOOGLE KAKAO PICC',
        'GOOGLE KAKAO PI OC'
      ]
    },
    {
      id: 'al_ranobe',
      label: 'ラノベ',
      category: '娯楽等',
      keywords: [
        'AMAZON DOWNLOADS',
        'AMAZON DOVIKLOADS',
        'ΑMAZON DOWNLOADS'
      ]
    },
    {
      id: 'al_kindle_unl',
      label: 'Kindle Unlimited',
      category: 'サブスク',
      keywords: ['AMAZON DOWNLOADS', 'AMAZON DOVIKLOADS']
    },
    {
      id: 'al_amazon',
      label: 'Amazon',
      category: '食費、日用品',
      keywords: ['AMAZON CO JP', 'AMAZON.CO.JP', 'ｱﾏｿﾞﾝ']
    },
    {
      id: 'al_ubereats',
      label: 'Uber Eats',
      category: '食費、日用品',
      keywords: ['UBER EATS']
    },
    {
      id: 'al_youtube',
      label: 'YouTube Premium',
      category: 'サブスク',
      keywords: ['GOOGLE YOUTUBEPRE', 'YOUTUBE']
    },
    {
      id: 'al_googleone',
      label: 'Google One',
      category: 'サブスク',
      keywords: ['GOOGLE G1AI', 'GOOGLE ONE']
    },
    {
      id: 'al_etc',
      label: 'ETC・高速代',
      category: 'ガソリン',
      keywords: ['ETC']
    }
  ];
}

function getDefaultMashiroSVG(mood = 'normal', themeKey = null) {
  const activeCos = typeof appData !== 'undefined' ? getActiveCostume() : null;
  const tKey = themeKey || (typeof appData !== 'undefined' && appData.theme) || (activeCos && activeCos.theme) || 'pink';
  const tMeta = THEME_META[tKey] || THEME_META.pink;
  const blush = (mood === 'shy' || mood === 'love' || mood === 'cry') ? '#ff7eb3' : '#ffb3d1';

  let mouth = '<path d="M44 59 Q50 64 56 59" stroke="#d62872" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
  if (mood === 'worried' || mood === 'cry') {
    mouth = '<path d="M44 63 Q50 58 56 63" stroke="#d62872" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
  } else if (mood === 'panic') {
    mouth = '<ellipse cx="50" cy="61" rx="4.5" ry="3.5" fill="#ff69a5" stroke="#d62872" stroke-width="1.5"/>';
  } else if (mood === 'proud') {
    mouth = '<path d="M43 59 Q50 65 58 57" stroke="#d62872" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  } else if (mood === 'happy' || mood === 'love') {
    mouth = '<path d="M42 58 Q50 68 58 58 Z" fill="#ff69a5"/>';
  }

  let eyes = '<circle cx="38" cy="47" r="4.2" fill="#3b2832"/><circle cx="39.5" cy="45.5" r="1.4" fill="#fff"/><circle cx="62" cy="47" r="4.2" fill="#3b2832"/><circle cx="63.5" cy="45.5" r="1.4" fill="#fff"/>';
  if (mood === 'happy' || mood === 'proud') {
    eyes = '<path d="M33 47 Q38 41 43 47" stroke="#3b2832" stroke-width="2.8" fill="none" stroke-linecap="round"/><path d="M57 47 Q62 41 67 47" stroke="#3b2832" stroke-width="2.8" fill="none" stroke-linecap="round"/>';
    if (mood === 'proud') {
      eyes += '<path d="M32 39 L43 42" stroke="#3b2832" stroke-width="2.2" stroke-linecap="round"/><path d="M68 39 L57 42" stroke="#3b2832" stroke-width="2.2" stroke-linecap="round"/>';
    }
  } else if (mood === 'worried') {
    eyes = '<circle cx="38" cy="47" r="4" fill="#3b2832"/><circle cx="62" cy="47" r="4" fill="#3b2832"/><path d="M32 39 L42 42" stroke="#3b2832" stroke-width="2" stroke-linecap="round"/><path d="M68 39 L58 42" stroke="#3b2832" stroke-width="2" stroke-linecap="round"/>';
  } else if (mood === 'panic') {
    eyes = '<circle cx="38" cy="47" r="4.6" fill="#fff" stroke="#3b2832" stroke-width="2"/><circle cx="38" cy="47" r="2" fill="#3b2832"/><circle cx="62" cy="47" r="4.6" fill="#fff" stroke="#3b2832" stroke-width="2"/><circle cx="62" cy="47" r="2" fill="#3b2832"/><path d="M31 38 L42 41" stroke="#3b2832" stroke-width="2" stroke-linecap="round"/><path d="M69 38 L58 41" stroke="#3b2832" stroke-width="2" stroke-linecap="round"/>';
  } else if (mood === 'cry') {
    eyes = '<circle cx="38" cy="47" r="4.4" fill="#3b2832"/><circle cx="39.5" cy="45" r="1.6" fill="#fff"/><circle cx="36.5" cy="49" r="1.2" fill="#93c5fd"/><circle cx="62" cy="47" r="4.4" fill="#3b2832"/><circle cx="63.5" cy="45" r="1.6" fill="#fff"/><circle cx="60.5" cy="49" r="1.2" fill="#93c5fd"/><path d="M32 39 L42 42" stroke="#3b2832" stroke-width="2" stroke-linecap="round"/><path d="M68 39 L58 42" stroke="#3b2832" stroke-width="2" stroke-linecap="round"/><path d="M33 51 Q31 57 33 61" stroke="#60a5fa" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M67 51 Q69 57 67 61" stroke="#60a5fa" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
  }

  let badge = '<text x="72" y="28" font-size="14">🎀</text>';
  if (mood === 'love') badge = '<text x="72" y="28" font-size="16">💖</text>';
  else if (mood === 'proud') badge = '<text x="72" y="28" font-size="16">✨</text>';
  else if (mood === 'panic') badge = '<text x="72" y="28" font-size="16">💦</text>';
  else if (mood === 'cry') badge = '<text x="72" y="28" font-size="15">💧</text>';

  return `<svg viewBox="0 0 100 100" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="${tMeta.bg}"/>
    <path d="M20 45 C18 75, 25 92, 32 95 L68 95 C75 92, 82 75, 80 45 C80 22, 66 12, 50 12 C34 12, 20 22, 20 45 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
    <path d="M33 74 Q50 82 67 74 L72 98 L28 98 Z" fill="${tMeta.dress}"/>
    <path d="M44 76 L50 84 L56 76" fill="#ffffff" opacity="0.9"/>
    <ellipse cx="50" cy="50" rx="23" ry="21" fill="#ffe9df"/>
    <path d="M26 44 C28 24, 42 16, 50 16 C58 16, 72 24, 74 44 C69 34, 62 30, 56 41 C52 31, 48 31, 44 41 C38 30, 31 34, 26 44 Z" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.2"/>
    <ellipse cx="33" cy="54" rx="4.5" ry="2.5" fill="${blush}" opacity="0.65"/>
    <ellipse cx="67" cy="54" rx="4.5" ry="2.5" fill="${blush}" opacity="0.65"/>
    ${eyes}
    ${mouth}
    ${badge}
  </svg>`;
}

function getDefaultRoutines() {
  return [
    { id: 'rt_manga', icon: '📚', label: 'マンガ', store: 'マンガ', amount: 300, payment: 'クレジット', category: '娯楽等', subcat: '漫画・書籍', pinned: true },
    { id: 'rt_ranobe', icon: '📖', label: 'ラノベ', store: 'ラノベ', amount: 750, payment: 'クレジット', category: '娯楽等', subcat: '漫画・書籍', pinned: true },
    { id: 'rt_1', icon: '☕', label: '自販機ドリンク', store: '自販機', amount: 150, payment: '楽天ペイ', category: '食費、日用品', subcat: '自販機', pinned: true },
    { id: 'rt_2', icon: '🍱', label: 'ほっともっと弁当', store: 'ほっともっと', amount: 650, payment: '楽天ペイ', category: '食費、日用品', subcat: '惣菜・弁当・外食', pinned: false },
    { id: 'rt_3', icon: '🍔', label: 'マック定番セット', store: 'マクドナルド', amount: 750, payment: '楽天ペイ', category: '食費、日用品', subcat: '惣菜・弁当・外食', pinned: false },
    { id: 'rt_4', icon: '⛽', label: 'ガソリン給油', store: 'ガソリンスタンド', amount: 3000, payment: 'クレジット', category: 'ガソリン', subcat: 'ガソリン・車関連', pinned: false }
  ];
}

function getDefaultScheduledSubs() {
  return [
    { id: 'sub_1', name: 'Google Play / ゲーム課金枠', day: 5, amount: 0, payment: 'クレジット', category: 'サブスク', subcat: 'サブスク・アプリ', paid: false, autoRecord: false },
    { id: 'sub_2', name: 'YouTube Premium', day: 10, amount: 0, payment: 'クレジット', category: 'サブスク', subcat: 'サブスク・アプリ', paid: false, autoRecord: true },
    { id: 'sub_3', name: 'Kindle Unlimited', day: 21, amount: 0, payment: 'クレジット', category: 'サブスク', subcat: 'サブスク・アプリ', paid: false, autoRecord: true },
    { id: 'sub_4', name: 'Google One (100GB)', day: 30, amount: 0, payment: 'クレジット', category: 'サブスク', subcat: 'サブスク・アプリ', paid: false, autoRecord: true }
  ];
}

function getInitialData() {
  return {
    currentMonth: '2026-12',
    passcode: '',
    stealthPasscode: '',
    stealthMode: false,
    theme: 'pink',
    activeCostumeId: 'cos_default',
    costumes: getDefaultCostumes(),
    itemMemos: {},
    cardAliases: getDefaultCardAliases(),
    routines: getDefaultRoutines(),
    months: {
      '2026-12': {
        income: { salary: 0, bonus: 0, other: 0 },
        savings: { kiyo: 0, nisa: 0 },
        rakutenTargetPool: 0,
        rakutenCarryover: 0,
        rakutenCharge: 0,
        scheduledSubs: getDefaultScheduledSubs(),
        fixedCosts: [
          { id: 'f1', name: '家賃', budget: 0, actual: null, paid: false },
          { id: 'f2', name: 'ネット', budget: 0, actual: null, paid: false },
          { id: 'f3', name: '水道', budget: 0, actual: null, paid: false },
          { id: 'f4', name: 'ガス', budget: 0, actual: null, paid: false },
          { id: 'f5', name: '電気', budget: 0, actual: null, paid: false },
          { id: 'f6', name: '県民共済', budget: 0, actual: null, paid: false },
          { id: 'f7', name: '携帯', budget: 0, actual: null, paid: false },
          { id: 'f8', name: 'NISA', budget: 0, actual: null, paid: false },
          { id: 'f9', name: '保険', budget: 0, actual: null, paid: false },
          { id: 'f10', name: 'その他', budget: 0, actual: null, paid: false }
        ],
        variableBudgets: {
          '食費、日用品': 0,
          'サブスク': 0,
          '娯楽等': 0,
          '雑費': 0,
          'ガソリン': 0
        },
        transactions: []
      }
    }
  };
}

function migrateAppData(parsed) {
  if (typeof parsed.stealthMode !== 'boolean') {
    parsed.stealthMode = false;
  }
  if (typeof parsed.stealthPasscode !== 'string') {
    parsed.stealthPasscode = '';
  }
  if (!Array.isArray(parsed.costumes) || parsed.costumes.length === 0) {
    parsed.costumes = getDefaultCostumes();
  } else {
    parsed.costumes = parsed.costumes.map(c => ({
      ...c,
      facePos: FACE_POS_MAP[c.facePos] ? c.facePos : 'top',
      customLines: Array.isArray(c.customLines) ? c.customLines : []
    }));
  }
  if (!parsed.activeCostumeId || !parsed.costumes.some(c => c.id === parsed.activeCostumeId)) {
    parsed.activeCostumeId = parsed.costumes[0].id;
  }
  if (!parsed.theme || !THEME_META[parsed.theme]) {
    parsed.theme = 'pink';
  }

  if (parsed.images && typeof parsed.images === 'object') {
    const hasLegacy = Object.values(parsed.images).some(v => typeof v === 'string' && v.length > 0);
    if (hasLegacy) {
      const targetId = parsed.activeCostumeId;
      const merged = { ...getEmptyImagesMap(), ...parsed.images };
      costumeImagesCache[targetId] = merged;
      MashiroImageDB.setCostumeImages(targetId, merged);
    }
    delete parsed.images;
  }

  if (!parsed.itemMemos || typeof parsed.itemMemos !== 'object') {
    parsed.itemMemos = {};
  }
  if (!Array.isArray(parsed.cardAliases)) {
    parsed.cardAliases = getDefaultCardAliases();
  }
  if (!Array.isArray(parsed.routines)) {
    parsed.routines = getDefaultRoutines();
  } else {
    parsed.routines = parsed.routines.map((r, idx) => ({
      ...r,
      pinned: typeof r.pinned === 'boolean' ? r.pinned : (idx < 3)
    }));
  }
  Object.values(parsed.months).forEach(m => {
    if (typeof m.rakutenTargetPool !== 'number') m.rakutenTargetPool = 0;
    if (typeof m.rakutenCharge !== 'number') m.rakutenCharge = 0;
    if (typeof m.rakutenCarryover !== 'number') {
      m.rakutenCarryover = Math.max(0, m.rakutenTargetPool - m.rakutenCharge);
    }
    if (!Array.isArray(m.scheduledSubs)) {
      m.scheduledSubs = getDefaultScheduledSubs();
    } else {
      m.scheduledSubs.forEach(s => {
        if (typeof s.autoRecord !== 'boolean') s.autoRecord = false;
      });
    }
    if (Array.isArray(m.fixedCosts)) {
      m.fixedCosts.forEach(f => {
        if (!('actual' in f)) f.actual = null;
      });
    }
    if (!Array.isArray(m.transactions)) {
      m.transactions = [];
    }
  });
  if (!parsed.currentMonth || !parsed.months[parsed.currentMonth]) {
    const keys = Object.keys(parsed.months).sort();
    parsed.currentMonth = keys[keys.length - 1] || '2026-12';
  }
  return parsed;
}

function saveData(dataObj = appData) {
  try {
    const clone = { ...dataObj };
    delete clone.images;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clone));
    if (typeof scheduleAutoSyncUpload === 'function') scheduleAutoSyncUpload();
  } catch (e) {
    if (typeof showToast === 'function') {
      showToast('⚠️ データの保存に失敗しました');
    }
  }
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.months && Object.keys(parsed.months).length > 0) {
        const migrated = migrateAppData(parsed);
        saveData(migrated);
        return migrated;
      }
    }
  } catch (e) {}
  const init = getInitialData();
  saveData(init);
  return init;
}

let appData = loadData();
let currentMood = 'normal';
let pinBuffer = '';
let pendingUnlockAction = null;
let showAllRecentTx = false;
let expandedTxIds = new Set();
let editingRoutineId = null;

function getMonthData() {
  return appData.months[appData.currentMonth];
}