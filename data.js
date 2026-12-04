const STORAGE_KEY = 'mashiro_kakeibo_dx_v1';

const MAIN_CATEGORIES = [
  '食費、日用品',
  '娯楽等',
  '交際費',
  '衣服・美容',
  '医療・健康',
  '交通・車',
  'その他'
];

const DEFAULT_SUBCATEGORIES = [
  'スーパー・食材',
  'コンビニ・軽食',
  '外食・カフェ',
  '日用品・消耗品',
  '自販機',
  '娯楽・レジャー',
  'サブスク・アプリ',
  '交際費・プレゼント',
  '衣服・服飾',
  '美容・ヘアケア',
  '医療・薬局',
  '交通・ガソリン・車',
  'その他'
];

const DEFAULT_ROUTINES = [
  { id: 'rt_1', icon: '🥤', label: '自販機ドリンク', amount: 160, store: '自販機', payment: '楽天ペイ', category: '食費、日用品', subcat: '自販機', pinned: true },
  { id: 'rt_2', icon: 'コンビニ', label: 'コンビニおやつ', amount: 380, store: 'コンビニ', payment: '楽天ペイ', category: '食費、日用品', subcat: 'コンビニ・軽食', pinned: true },
  { id: 'rt_3', icon: '☕', label: 'カフェ・コーヒー', amount: 550, store: 'カフェ', payment: '楽天ペイ', category: '食費、日用品', subcat: '外食・カフェ', pinned: true },
  { id: 'rt_4', icon: '🛒', label: 'スーパー買い出し', amount: 2200, store: 'スーパー', payment: '楽天ペイ', category: '食費、日用品', subcat: 'スーパー・食材', pinned: true },
  { id: 'rt_5', icon: '⛽', label: 'ガソリン給油', amount: 3000, store: 'ガソリンスタンド', payment: 'クレジット', category: '交通・車', subcat: '交通・ガソリン・車', pinned: true },
  { id: 'rt_6', icon: '🍱', label: 'ランチ・お弁当', amount: 850, store: 'お弁当・食堂', payment: '楽天ペイ', category: '食費、日用品', subcat: '外食・カフェ', pinned: false },
  { id: 'rt_7', icon: '🧴', label: '日用品・洗剤', amount: 1200, store: 'ドラッグストア', payment: '楽天ペイ', category: '食費、日用品', subcat: '日用品・消耗品', pinned: false },
  { id: 'rt_8', icon: '🎮', label: 'ゲーム・娯楽課金', amount: 1500, store: 'ストア', payment: 'クレジット', category: '娯楽等', subcat: '娯楽・レジャー', pinned: false }
];

const DEFAULT_ALIASES = [
  { id: 'al_1', label: '楽天ペイチャージ', category: '食費、日用品', keywords: ['楽天ペイ', 'RAKUTEN PAY', 'チャージ'] },
  { id: 'al_2', label: 'アマゾン・ネット通販', category: '娯楽等', keywords: ['AMAZON', 'アマゾン', 'AMZN'] },
  { id: 'al_3', label: 'ガソリン・車関連', category: '交通・車', keywords: ['ENEOS', 'エネオス', '出光', 'コスモ', 'SHELL', 'シェル'] },
  { id: 'al_4', label: 'サブスク・サービス', category: '娯楽等', keywords: ['APPLE', 'GOOGLE', 'NETFLIX', 'YOUTUBE', 'SPOTIFY', 'ADOBE'] }
];

const MOOD_META = {
  normal: {
    label: 'おつかれさま',
    slotName: '通常・にこにこ'
  },
  happy: {
    label: 'いいこいいこ',
    slotName: '節約達成・キラキラ'
  },
  shy: {
    label: 'ぎゅー',
    slotName: '照れ・ほめられ'
  },
  love: {
    label: 'ちゅ',
    slotName: 'ご褒美・らぶらぶ'
  },
  proud: {
    label: '頭なでなで',
    slotName: '得意げ・ドヤ顔'
  },
  panic: {
    label: '浪費しちゃった',
    slotName: 'あわあわ・おろおろ'
  },
  worried: {
    label: 'どうしたの？',
    slotName: '心配・しょんぼり'
  },
  cry: {
    label: '慰めて',
    slotName: 'うるうる・泣きそう'
  }
};

let currentMood = 'normal';
let pinBuffer = '';
let expandedTxIds = new Set();
let showAllRecentTx = false;
let editingRoutineId = null;

function getTodayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getCurrentMonthKey() {
  return getTodayISO().slice(0, 7);
}

function getDaysInMonth(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

function fmtYen(n) {
  const num = Number(n) || 0;
  const sign = num < 0 ? '-' : '';
  return `${sign}¥${Math.abs(Math.round(num)).toLocaleString()}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createDefaultMonthData(monthKey) {
  return {
    monthKey,
    income: {
      salary: 200140,
      bonus: 110330,
      other: 0
    },
    savings: {
      kiyo: 0,
      nisa: 0
    },
    rakutenTargetPool: 35000,
    rakutenCarryover: 0,
    rakutenCharge: 35000,
    variableBudgets: {
      '食費、日用品': 35000,
      '娯楽等': 15000,
      '交際費': 10000,
      '衣服・美容': 10000,
      '医療・健康': 5000,
      '交通・車': 10000,
      'その他': 5000
    },
    fixedCosts: [
      { id: 'f_rent', name: '家賃・住居費', budget: 45000, actual: null, paid: false },
      { id: 'f_elec', name: '電気・ガス・水道', budget: 12000, actual: null, paid: false },
      { id: 'f_comm', name: '通信費・スマホ', budget: 8000, actual: null, paid: false }
    ],
    scheduledSubs: [],
    transactions: []
  };
}

function createInitialAppData() {
  const curMonth = getCurrentMonthKey();
  return {
    currentMonth: curMonth,
    passcode: '',
    routines: DEFAULT_ROUTINES.map(r => ({ ...r })),
    cardAliases: DEFAULT_ALIASES.map(a => ({ ...a, keywords: [...a.keywords] })),
    images: {
      normal: '',
      happy: '',
      shy: '',
      love: '',
      proud: '',
      panic: '',
      worried: '',
      cry: ''
    },
    months: {
      [curMonth]: createDefaultMonthData(curMonth)
    }
  };
}

let appData = createInitialAppData();

function ensureMonthExists(monthKey) {
  if (!appData.months) appData.months = {};
  if (!appData.months[monthKey]) {
    const keys = Object.keys(appData.months).sort();
    const prevKey = keys[keys.length - 1];
    const base = createDefaultMonthData(monthKey);
    if (prevKey && appData.months[prevKey]) {
      const prev = appData.months[prevKey];
      base.income = { ...prev.income, bonus: 0 };
      base.savings = { ...prev.savings };
      base.rakutenTargetPool = prev.rakutenTargetPool ?? 35000;
      const prevMetrics = calcMonthMetrics(prevKey);
      base.rakutenCarryover = prevMetrics ? Math.max(0, Math.round(prevMetrics.rakutenBalance)) : 0;
      base.rakutenCharge = Math.max(0, base.rakutenTargetPool - base.rakutenCarryover);
      base.variableBudgets = { ...prev.variableBudgets };
      base.fixedCosts = (prev.fixedCosts || []).map(f => ({
        ...f,
        id: 'f_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        actual: null,
        paid: false
      }));
      base.scheduledSubs = (prev.scheduledSubs || []).map(s => ({
        ...s,
        id: 'sub_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        paid: false
      }));
    }
    appData.months[monthKey] = base;
  }
  return appData.months[monthKey];
}

function loadData() {
  const fallback = createInitialAppData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      appData = fallback;
      return;
    }
    const parsed = JSON.parse(raw);
    appData = {
      ...fallback,
      ...parsed,
      routines: Array.isArray(parsed.routines) && parsed.routines.length > 0 ? parsed.routines : fallback.routines,
      cardAliases: Array.isArray(parsed.cardAliases) && parsed.cardAliases.length > 0 ? parsed.cardAliases : fallback.cardAliases,
      images: { ...fallback.images, ...(parsed.images || {}) },
      months: parsed.months && typeof parsed.months === 'object' ? parsed.months : fallback.months
    };
    if (!appData.currentMonth || !appData.months[appData.currentMonth]) {
      const keys = Object.keys(appData.months).sort();
      appData.currentMonth = keys[keys.length - 1] || getCurrentMonthKey();
    }
    ensureMonthExists(appData.currentMonth);
  } catch (e) {
    appData = fallback;
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  } catch (e) {
    // ストレージ容量超過時などは静かに回避
  }
}

function getMonthData(monthKey = appData.currentMonth) {
  return ensureMonthExists(monthKey || getCurrentMonthKey());
}

function getFixedEffectiveAmount(f) {
  if (!f) return 0;
  if (f.actual !== null && f.actual !== undefined && f.actual !== '') {
    return Number(f.actual) || 0;
  }
  return Number(f.budget) || 0;
}

function guessSubcategory(name = '', store = '', category = '') {
  const text = `${name} ${store}`.toLowerCase();
  if (text.includes('自販機') || text.includes('ドリンク') || text.includes('お茶') || text.includes('コーヒー')) {
    if (store === '自販機' || text.includes('自販機')) return '自販機';
  }
  if (text.includes('コンビニ') || text.includes('セブン') || text.includes('ローソン') || text.includes('ファミマ')) {
    return 'コンビニ・軽食';
  }
  if (text.includes('スーパー') || text.includes('食材') || text.includes('野菜') || text.includes('肉') || text.includes('牛乳')) {
    return 'スーパー・食材';
  }
  if (text.includes('ランチ') || text.includes('食堂') || text.includes('定食') || text.includes('カフェ') || text.includes('外食')) {
    return '外食・カフェ';
  }
  if (text.includes('ガソリン') || text.includes('給油') || text.includes('駐車') || text.includes('高速') || text.includes('電車')) {
    return '交通・ガソリン・車';
  }
  if (text.includes('薬') || text.includes('病院') || text.includes('歯科') || text.includes('医療')) {
    return '医療・薬局';
  }
  if (text.includes('服') || text.includes('靴') || text.includes('バッグ')) {
    return '衣服・服飾';
  }
  if (text.includes('美容') || text.includes('ヘア') || text.includes('コスメ')) {
    return '美容・ヘアケア';
  }
  if (category === '娯楽等') return '娯楽・レジャー';
  if (category === '交際費') return '交際費・プレゼント';
  if (category === '食費、日用品') return '日用品・消耗品';
  return 'その他';
}

function getMacroForSubcat(subcat = '', category = '') {
  if (MAIN_CATEGORIES.includes(category)) return category;
  if (['スーパー・食材', 'コンビニ・軽食', '外食・カフェ', '日用品・消耗品', '自販機'].includes(subcat)) {
    return '食費、日用品';
  }
  if (['娯楽・レジャー', 'サブスク・アプリ'].includes(subcat)) return '娯楽等';
  if (['交際費・プレゼント'].includes(subcat)) return '交際費';
  if (['衣服・服飾', '美容・ヘアケア'].includes(subcat)) return '衣服・美容';
  if (['医療・薬局'].includes(subcat)) return '医療・健康';
  if (['交通・ガソリン・車'].includes(subcat)) return '交通・車';
  return 'その他';
}

function calcMonthMetrics(monthKey = appData.currentMonth) {
  const m = getMonthData(monthKey);
  const daysInMonth = getDaysInMonth(m.monthKey);
  const todayISO = getTodayISO();

  let remainingDays = daysInMonth;
  if (todayISO.startsWith(m.monthKey)) {
    const todayDay = Number(todayISO.split('-')[2]) || 1;
    remainingDays = Math.max(1, daysInMonth - todayDay + 1);
  } else if (m.monthKey < todayISO.slice(0, 7)) {
    remainingDays = 1;
  }

  const salaryAmount = Number(m.income?.salary) || 0;
  const bonusAmount = Number(m.income?.bonus) || 0;
  const otherIncome = Number(m.income?.other) || 0;
  const regularIncomeTotal = salaryAmount + otherIncome;
  const totalIncomeAll = regularIncomeTotal + bonusAmount;

  const savingsTotal = (Number(m.savings?.kiyo) || 0) + (Number(m.savings?.nisa) || 0);

  let fixedPaidTotal = 0;
  let fixedUnpaidTotal = 0;
  (m.fixedCosts || []).forEach(f => {
    const amt = getFixedEffectiveAmount(f);
    if (f.paid) fixedPaidTotal += amt;
    else fixedUnpaidTotal += amt;
  });
  const fixedTotalProjected = fixedPaidTotal + fixedUnpaidTotal;

  const varByCat = {};
  MAIN_CATEGORIES.forEach(c => { varByCat[c] = 0; });

  const byPay = {
    '楽天ペイ': 0,
    'クレジット': 0,
    '現金': 0,
    'ペイペイ': 0
  };

  let varSpentConfirmed = 0;
  const spentDateSet = new Set();

  (m.transactions || []).forEach(tx => {
    const amt = Number(tx.amount) || 0;
    varSpentConfirmed += amt;
    if (tx.date) spentDateSet.add(tx.date);

    const payKey = tx.payment || '現金';
    byPay[payKey] = (byPay[payKey] || 0) + amt;

    if (Array.isArray(tx.items) && tx.items.length > 0) {
      tx.items.forEach(it => {
        const cat = MAIN_CATEGORIES.includes(it.category) ? it.category : (MAIN_CATEGORIES.includes(tx.category) ? tx.category : 'その他');
        varByCat[cat] = (varByCat[cat] || 0) + (Number(it.price) || 0);
      });
    } else {
      const cat = MAIN_CATEGORIES.includes(tx.category) ? tx.category : 'その他';
      varByCat[cat] = (varByCat[cat] || 0) + amt;
    }
  });

  const todayDayNum = todayISO.startsWith(m.monthKey) ? Number(todayISO.split('-')[2]) : daysInMonth;
  let noSpendDays = 0;
  for (let d = 1; d <= todayDayNum; d++) {
    const iso = `${m.monthKey}-${String(d).padStart(2, '0')}`;
    if (!spentDateSet.has(iso)) noSpendDays += 1;
  }

  const upcomingSubs = [];
  let upcomingSubTotal = 0;
  (m.scheduledSubs || []).forEach(sub => {
    if (!sub.paid) {
      const amt = Number(sub.amount) || 0;
      upcomingSubTotal += amt;
      let diffDays = null;
      if (todayISO.startsWith(m.monthKey)) {
        diffDays = Number(sub.day) - todayDayNum;
      }
      upcomingSubs.push({ ...sub, diffDays });
    }
  });

  const varBudgetTotal = MAIN_CATEGORIES.reduce((s, c) => s + (Number(m.variableBudgets?.[c]) || 0), 0);
  const varSpentProjected = varSpentConfirmed + upcomingSubTotal;

  const totalExpenseConfirmed = fixedPaidTotal + varSpentConfirmed;
  const totalExpenseProjected = fixedTotalProjected + varSpentProjected;

  const remainingTotal = regularIncomeTotal - savingsTotal - totalExpenseProjected;

  const rakutenTargetPool = Number(m.rakutenTargetPool) || 0;
  const rakutenCarryover = Number(m.rakutenCarryover) || 0;
  const rakutenCharge = Number(m.rakutenCharge) || 0;
  const rakutenAvailable = rakutenCarryover + rakutenCharge;
  const rakutenSpentConfirmed = byPay['楽天ペイ'] || 0;
  const rakutenBalance = rakutenAvailable - rakutenSpentConfirmed;

  const creditConfirmed = (byPay['クレジット'] || 0) + rakutenCharge;
  const upcomingCardSubs = upcomingSubs
    .filter(s => s.payment === 'クレジット')
    .reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const creditProjected = creditConfirmed + upcomingCardSubs;

  const varBudgetRemaining = Math.max(0, varBudgetTotal - varSpentProjected);
  const dailyAllowance = remainingDays > 0 ? Math.max(0, Math.round(varBudgetRemaining / remainingDays)) : 0;

  return {
    monthKey: m.monthKey,
    daysInMonth,
    remainingDays,
    salaryAmount,
    bonusAmount,
    otherIncome,
    regularIncomeTotal,
    totalIncomeAll,
    savingsTotal,
    fixedCosts: m.fixedCosts || [],
    fixedPaidTotal,
    fixedUnpaidTotal,
    fixedTotalProjected,
    transactions: m.transactions || [],
    varByCat,
    varSpentConfirmed,
    varSpentProjected,
    varBudgetTotal,
    byPay,
    noSpendDays,
    upcomingSubs,
    upcomingSubTotal,
    totalExpenseConfirmed,
    totalExpenseProjected,
    remainingTotal,
    rakutenTargetPool,
    rakutenCarryover,
    rakutenCharge,
    rakutenAvailable,
    rakutenSpentConfirmed,
    rakutenBalance,
    creditConfirmed,
    creditProjected,
    dailyAllowance,
    variableBudgets: m.variableBudgets || {}
  };
}

loadData();
