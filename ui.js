function fmtYen(n) {
  const num = Math.round(Number(n) || 0);
  const sign = num < 0 ? '-' : '';
  return sign + '¥' + Math.abs(num).toLocaleString('ja-JP');
}

function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getMacroForSubcat(subcat, fallbackMain = '雑費') {
  const s = String(subcat || '').trim();
  for (const g of CATEGORY_HIERARCHY) {
    if (g.subs.includes(s)) return g.macro;
  }
  if (s.includes('自販機')) return '自販機';
  if (s.includes('食') || s.includes('肉') || s.includes('魚') || s.includes('野菜') || s.includes('弁当') || s.includes('菓子') || s.includes('飲料')) return '食費';
  if (s.includes('日用') || s.includes('衛生') || s.includes('キッチン') || s.includes('洗濯')) return '日用品';
  if (s.includes('漫画') || s.includes('書籍') || s.includes('ゲーム') || s.includes('ガジェット') || s.includes('娯楽') || s.includes('推し')) return '娯楽';
  if (fallbackMain === '娯楽等') return '娯楽';
  if (fallbackMain === '食費、日用品') return '食費';
  return 'その他';
}

function guessSubcategory(itemName, storeName = '', mainCategory = '') {
  const text = `${itemName} ${storeName}`.toLowerCase();
  if (mainCategory === 'ガソリン' || /ガソリン|給油|eneos|出光|コスモ|シェル|etc/.test(text)) return 'ガソリン・車関連';
  if (/ラノベ|ライトノベル|漫画|マンガ|コミック|ジャンプ|マガジン|サンデー|書籍|文庫|小説|kindle|kobo/.test(text)) return '漫画・書籍';
  if (mainCategory === 'サブスク' || /youtube|netflix|spotify|prime|サブスク|icloud|google one|google g1ai|unlimited/.test(text)) return 'サブスク・アプリ';
  if (/自販機/.test(text)) return '自販機';
  if (/ティッシュ|トイレット|洗剤|シャンプー|ボディソープ|歯磨き|歯ブラシ|ラップ|ゴミ袋|スポンジ|柔軟剤|漂白剤|ウェット|綿棒|マスク|カイロ/.test(text)) {
    if (/シャンプー|歯|ボディ|マスク|カイロ|綿棒/.test(text)) return '衛生・ケア用品';
    if (/洗剤|スポンジ|ラップ|柔軟剤|漂白剤/.test(text)) return 'キッチン・洗濯用品';
    return '日用消耗品';
  }
  if (/豚|牛|鶏|ミンチ|挽肉|鮭|さば|マグロ|刺身|野菜|キャベツ|たまねぎ|玉ねぎ|じゃがいも|人参|にんじん|もやし|きのこ|トマト|レタス|りんご|バナナ/.test(text)) return '食材（肉・魚・野菜）';
  if (/卵|たまご|牛乳|ヨーグルト|チーズ|バター|豆腐|納豆|油揚げ|豆乳/.test(text)) return '卵・乳製品・大豆製品';
  if (/米|パン|食パン|うどん|そば|ラーメン|パスタ|スパゲッティ|麺|餅/.test(text)) return 'お米・パン・麺類';
  if (/醤油|みそ|味噌|塩|砂糖|マヨネーズ|ケチャップ|ソース|油|だし|コンソメ|カレー|スパイス|カルダモン|ガラムマサラ|クミン|カスリメティ/.test(text)) return '調味料・スパイス・乾物';
  if (/弁当|惣菜|からあげ|唐揚げ|コロッケ|おにぎり|サンドイッチ|マック|マクド|ほっともっと|吉野家|すき家|松屋|寿司|ピザ|外食|ランチ|カフェ/.test(text)) return '惣菜・弁当・外食';
  if (/チョコ|クッキー|ポテチ|アイス|ケーキ|プリン|グミ|飴|スナック|菓子|デザート/.test(text)) return 'お菓子・デザート';
  if (/お茶|コーヒー|水|ジュース|コーラ|炭酸|モンスター|エナジー|ドリンク|飲料|アクエリアス|ポカリ/.test(text)) return '飲料（スーパー・コンビニ）';
  if (/ゲーム|switch|ps5|steam|ガチャ|課金/.test(text)) return 'ゲーム・課金';
  if (/タブレット|pc|ケーブル|充電器|イヤホン|sdカード|カメラ|レンズ|フィルタ|ガジェット/.test(text)) return 'ガジェット・趣味';
  if (/消費税|税/.test(text)) return '消費税・調整';
  if (mainCategory === '娯楽等') return '娯楽・お出かけ';
  if (mainCategory === '食費、日用品') return '食材（肉・魚・野菜）';
  return '雑費・その他';
}

function getFixedEffectiveAmount(f) {
  if (f.actual !== null && f.actual !== undefined && f.actual !== '' && !isNaN(Number(f.actual))) {
    return Number(f.actual);
  }
  return Number(f.budget) || 0;
}

function calcMonthMetrics(monthKey = appData.currentMonth) {
  const m = appData.months[monthKey];
  if (!m) return null;

  const salaryAmount = Number(m.income.salary) || 0;
  const bonusAmount = Number(m.income.bonus) || 0;
  const otherIncomeAmount = Number(m.income.other) || 0;
  const regularIncomeTotal = salaryAmount + otherIncomeAmount;
  const incomeTotal = regularIncomeTotal + bonusAmount;
  const savingsTotal = (Number(m.savings.kiyo) || 0) + (Number(m.savings.nisa) || 0);

  const fixedBudgetTotal = m.fixedCosts.reduce((s, f) => s + (Number(f.budget) || 0), 0);
  const fixedEffectiveTotal = m.fixedCosts.reduce((s, f) => s + getFixedEffectiveAmount(f), 0);
  const fixedPaidTotal = m.fixedCosts.filter(f => f.paid).reduce((s, f) => s + getFixedEffectiveAmount(f), 0);
  const fixedUnpaidTotal = m.fixedCosts.filter(f => !f.paid).reduce((s, f) => s + getFixedEffectiveAmount(f), 0);

  const rentItem = (m.fixedCosts || []).find(f => f.id === 'f1' || f.id === 'f_rent' || String(f.name || '').includes('家賃'));
  const rentAmount = rentItem ? getFixedEffectiveAmount(rentItem) : 55000;

  const varByCat = {};
  MAIN_CATEGORIES.forEach(c => varByCat[c] = 0);

  const byPay = { '楽天ペイ': 0, 'クレジット': 0, '現金': 0, 'ペイペイ': 0 };
  let varSpentConfirmed = 0;

  m.transactions.forEach(tx => {
    const amt = Number(tx.amount) || 0;
    varSpentConfirmed += amt;
    if (byPay[tx.payment] !== undefined) byPay[tx.payment] += amt;
    else byPay[tx.payment] = amt;

    if (Array.isArray(tx.items) && tx.items.length > 0) {
      tx.items.forEach(it => {
        const c = MAIN_CATEGORIES.includes(it.category) ? it.category : (MAIN_CATEGORIES.includes(tx.category) ? tx.category : '雑費');
        varByCat[c] = (varByCat[c] || 0) + (Number(it.price) || 0);
      });
    } else {
      const c = MAIN_CATEGORIES.includes(tx.category) ? tx.category : '雑費';
      varByCat[c] = (varByCat[c] || 0) + amt;
    }
  });

  const subs = Array.isArray(m.scheduledSubs) ? m.scheduledSubs : [];
  let scheduledSubsTotal = 0;
  let scheduledSubsUnpaidTotal = 0;
  const upcomingSubs = [];
  const [curY, curM] = monthKey.split('-').map(Number);
  const todayDate = new Date();
  const isCurrentRealMonth = (todayDate.getFullYear() === curY && (todayDate.getMonth() + 1) === curM);
  const todayDay = todayDate.getDate();

  subs.forEach(sub => {
    const amt = Number(sub.amount) || 0;
    scheduledSubsTotal += amt;
    if (!sub.paid) {
      scheduledSubsUnpaidTotal += amt;
      const c = MAIN_CATEGORIES.includes(sub.category) ? sub.category : 'サブスク';
      varByCat[c] = (varByCat[c] || 0) + amt;
      if (byPay[sub.payment] !== undefined) byPay[sub.payment] += amt;

      const diffDays = isCurrentRealMonth ? (Number(sub.day) - todayDay) : null;
      upcomingSubs.push({ ...sub, diffDays });
    }
  });
  upcomingSubs.sort((a, b) => Number(a.day) - Number(b.day));

  const varSpentProjected = varSpentConfirmed + scheduledSubsUnpaidTotal;
  const varBudgetTotal = Object.values(m.variableBudgets).reduce((s, v) => s + (Number(v) || 0), 0);

  // 楽天ペイ：毎月35,000円になるようにチャージ
  const rakutenTargetPool = Number(m.rakutenTargetPool) || 35000;
  const rakutenCarryover = Number(m.rakutenCarryover) || 0;
  const rakutenCharge = Number(m.rakutenCharge) || 35000;
  const rakutenAvailable = rakutenCarryover + rakutenCharge;
  const rakutenSpentConfirmed = byPay['楽天ペイ'] - subs.filter(s => !s.paid && s.payment === '楽天ペイ').reduce((a, b) => a + (Number(b.amount) || 0), 0);
  const rakutenBalance = rakutenAvailable - rakutenSpentConfirmed;

  // クレカ請求見込：チャージした35,000円をクレカで払う分＋クレカ利用分
  const creditTxConfirmed = byPay['クレジット'] - subs.filter(s => !s.paid && s.payment === 'クレジット').reduce((a, b) => a + (Number(b.amount) || 0), 0);
  const creditConfirmed = creditTxConfirmed + rakutenCharge;
  const creditProjected = byPay['クレジット'] + rakutenCharge;

  const totalExpenseConfirmed = fixedPaidTotal + varSpentConfirmed;
  // 見込み合計：確定済み支出＋今後の見込み（未払固定費・未払サブスク・変動費予算）
  const futureProjectedExpense = fixedUnpaidTotal + scheduledSubsUnpaidTotal + varBudgetTotal;
  const totalExpenseProjected = totalExpenseConfirmed + futureProjectedExpense;

  // 残り使えるお金：通常収入から、家賃（初期55,000円）＋クレカ使用量（初期35,000円）を引く
  const remainingTotal = regularIncomeTotal - (rentAmount + creditProjected);
  const remainingWithBonus = incomeTotal - (rentAmount + creditProjected);

  const daysInMonth = new Date(curY, curM, 0).getDate();
  const elapsedDays = isCurrentRealMonth ? Math.min(todayDay, daysInMonth) : daysInMonth;
  const remainingDays = isCurrentRealMonth ? Math.max(1, daysInMonth - todayDay + 1) : 1;
  const dailyAllowance = Math.max(0, Math.floor((varBudgetTotal - varSpentProjected) / remainingDays));

  const spendDates = new Set(m.transactions.map(t => t.date));
  let noSpendDays = 0;
  for (let d = 1; d <= elapsedDays; d++) {
    const iso = `${monthKey}-${String(d).padStart(2, '0')}`;
    if (!spendDates.has(iso)) noSpendDays++;
  }

  return {
    monthKey,
    salaryAmount,
    bonusAmount,
    otherIncomeAmount,
    regularIncomeTotal,
    incomeTotal,
    savingsTotal,
    rentAmount,
    fixedBudgetTotal,
    fixedEffectiveTotal,
    fixedPaidTotal,
    fixedUnpaidTotal,
    varByCat,
    byPay,
    varSpentConfirmed,
    varSpentProjected,
    varBudgetTotal,
    scheduledSubsTotal,
    scheduledSubsUnpaidTotal,
    upcomingSubs,
    rakutenTargetPool,
    rakutenCarryover,
    rakutenCharge,
    rakutenAvailable,
    rakutenSpentConfirmed,
    rakutenBalance,
    creditTxConfirmed,
    creditConfirmed,
    creditProjected,
    totalExpenseConfirmed,
    futureProjectedExpense,
    totalExpenseProjected,
    remainingTotal,
    remainingWithBonus,
    daysInMonth,
    elapsedDays,
    remainingDays,
    dailyAllowance,
    noSpendDays,
    variableBudgets: m.variableBudgets,
    transactions: m.transactions,
    fixedCosts: m.fixedCosts
  };
}

function parseReceiptTextBlock(rawText) {
  const lines = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;

  let date = getTodayISO();
  let store = '';
  let payment = '楽天ペイ';
  let memo = '';
  const items = [];

  for (const line of lines) {
    if (line.startsWith('【') || line === '---') continue;
    if (/^日付[:：]/.test(line)) {
      const val = line.replace(/^日付[:：]/, '').trim().replace(/\//g, '-');
      if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(val)) {
        const [y, m, d] = val.split('-');
        date = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
      }
      continue;
    }
    if (/^店名[:：]/.test(line)) {
      store = line.replace(/^店名[:：]/, '').trim();
      continue;
    }
    if (/^支払[:：]/.test(line)) {
      const p = line.replace(/^支払[:：]/, '').trim();
      if (p.includes('クレ')) payment = 'クレジット';
      else if (p.includes('現金')) payment = '現金';
      else if (p.includes('ペイペイ') || p.toLowerCase().includes('paypay')) payment = 'ペイペイ';
      else payment = '楽天ペイ';
      continue;
    }
    if (/^メモ[:：]/.test(line)) {
      memo = line.replace(/^メモ[:：]/, '').trim();
      continue;
    }

    const clean = line.replace(/^[・\-\*]\s*/, '');
    if (clean.includes('|')) {
      const parts = clean.split('|').map(s => s.trim());
      const name = parts[0] || '購入品';
      const price = parseInt(String(parts[1] || '0').replace(/[^\d\-]/g, ''), 10) || 0;
      const cat = MAIN_CATEGORIES.includes(parts[2]) ? parts[2] : '食費、日用品';
      const subcat = parts[3] || guessSubcategory(name, store, cat);
      if (price !== 0) {
        items.push({ name, price, category: cat, subcat });
      }
    }
  }

  if (items.length === 0) return null;

  const totalAmount = items.reduce((s, it) => s + it.price, 0);
  const catTotals = {};
  items.forEach(it => {
    catTotals[it.category] = (catTotals[it.category] || 0) + it.price;
  });
  let mainCategory = items[0].category;
  let maxVal = -Infinity;
  Object.entries(catTotals).forEach(([c, v]) => {
    if (v > maxVal) { maxVal = v; mainCategory = c; }
  });

  return {
    date,
    store: store || 'お買い物',
    payment,
    memo,
    amount: totalAmount,
    category: mainCategory,
    items
  };
}

function previewReceiptText() {
  const raw = document.getElementById('receiptTextInput').value;
  const box = document.getElementById('receiptPreviewBox');
  const parsed = parseReceiptTextBlock(raw);
  if (!parsed) {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'block';
  box.innerHTML = `
    <div style="font-weight:800;font-size:13px;color:var(--pink-600);margin-bottom:6px;">
      ✨ 読込プレビュー：${escapeHtml(parsed.date)} ／ ${escapeHtml(parsed.store)}（${escapeHtml(parsed.payment)}）
    </div>
    <div style="font-size:12px;margin-bottom:6px;">
      ${parsed.items.map(it => `
        <div style="display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dashed var(--pink-200);">
          <span>${escapeHtml(it.name)} <span class="badge">${escapeHtml(it.subcat)}</span></span>
          <b>${fmtYen(it.price)}</b>
        </div>
      `).join('')}
    </div>
    <div style="text-align:right;font-weight:800;font-size:14px;color:var(--pink-600);">
      合計：${fmtYen(parsed.amount)}（${parsed.items.length}品）
    </div>
  `;
}

function commitReceiptText() {
  const raw = document.getElementById('receiptTextInput').value;
  const parsed = parseReceiptTextBlock(raw);
  if (!parsed) {
    showToast('⚠️ 読み取れるレシート形式が見つからないよ〜');
    return;
  }

  const targetMonth = parsed.date.slice(0, 7);
  if (!appData.months[targetMonth]) {
    ensureMonthExists(targetMonth);
  }
  appData.currentMonth = targetMonth;

  appData.months[targetMonth].transactions.unshift({
    id: 'tx_' + Date.now(),
    ...parsed
  });

  saveData();
  clearReceiptText();
  renderAll();
  setMashiroMoodAndSpeech('happy', `わぁ〜っ！${parsed.store}のレシート（${parsed.items.length}品・合計 ${fmtYen(parsed.amount)}）をバッチリ登録したよっ♡ お買い物お疲れさま♪`);
  switchTab('home');
  showToast(`💖 ${parsed.store}（${fmtYen(parsed.amount)}）を登録したよっ！`);
}

function clearReceiptText() {
  document.getElementById('receiptTextInput').value = '';
  document.getElementById('receiptPreviewBox').style.display = 'none';
}

function fillSampleReceipt() {
  document.getElementById('receiptTextInput').value = `【レシート記録】
日付: ${appData.currentMonth}-04
店名: 松源
支払: 楽天ペイ
---
・国産豚こま切れ | 580 | 食費、日用品 | 食材（肉・魚・野菜）
・たまご 10個パック | 248 | 食費、日用品 | 卵・乳製品・大豆製品
・ボックスティッシュ 5箱 | 328 | 食費、日用品 | 日用消耗品`;
  previewReceiptText();
}

function copyAiPrompt(type) {
  let promptText = '';
  if (type === 'receipt') {
    promptText = `添付したレシート（または注文履歴スクショ）を読み取って、家計簿アプリにそのまま貼り付けられる以下の形式のテキストだけを出力してください。
※ジャンルは必ず「食費、日用品」「サブスク」「娯楽等」「雑費」「ガソリン」のいずれか1つにしてください。
※外税レシートの場合は、消費税分も「・消費税 | 金額 | 雑費 | 消費税・調整」として最後の行に含めてください。

【レシート記録】
日付: YYYY-MM-DD
店名: お店の名前
支払: 楽天ペイ（または クレジット / 現金 / ペイペイ）
---
・商品名 | 金額(半角数字のみ) | ジャンル | 細分類`;
  } else {
    promptText = `添付したクレジットカードの利用明細（PDFテキストまたはスクショ）から、利用日・利用店名・利用金額を抽出して、家計簿アプリの「クレカ明細照合」にそのまま貼り付けられる以下の形式のテキストだけを出力してください。
※金額は半角数字のみ（カンマや円マークなし）、1行に1明細で出力してください。

YYYY-MM-DD | 利用店名 | 金額`;
  }

  navigator.clipboard?.writeText(promptText).then(() => {
    showToast('📋 AI用指示文をコピーしたよっ！別チャットに貼り付けてね♡');
  }).catch(() => {
    alert(promptText);
  });
}

function normalizeStatementText(str) {
  return String(str || '')
    .normalize('NFKC')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function findMatchingAliasRule(rawStore) {
  const norm = normalizeStatementText(rawStore);
  const rules = Array.isArray(appData.cardAliases) ? appData.cardAliases : [];
  for (const r of rules) {
    for (const kw of (r.keywords || [])) {
      const nkw = normalizeStatementText(kw);
      if (nkw && norm.includes(nkw)) {
        return r;
      }
    }
  }
  return null;
}

function parseCardStatementLines(rawText) {
  const lines = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const rows = [];

  for (const line of lines) {
    let date = '';
    let store = '';
    let amount = 0;

    if (line.includes('|')) {
      const parts = line.split('|').map(s => s.trim());
      if (parts.length >= 3) {
        date = parts[0].replace(/\//g, '-');
        store = parts[1];
        amount = parseInt(parts[2].replace(/[^\d\-]/g, ''), 10) || 0;
      }
    } else {
      const m = line.match(/(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}[\/\-]\d{1,2})\s+(.+?)\s+([¥￥]?[\d,]+円?)$/);
      if (m) {
        let dStr = m[1].replace(/\//g, '-');
        if (/^\d{1,2}-\d{1,2}$/.test(dStr)) {
          const [mm, dd] = dStr.split('-');
          dStr = `${appData.currentMonth.slice(0, 4)}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
        }
        date = dStr;
        store = m[2].trim();
        amount = parseInt(m[3].replace(/[^\d\-]/g, ''), 10) || 0;
      }
    }

    if (store && amount > 0) {
      const aliasRule = findMatchingAliasRule(store);
      rows.push({
        date: date || getTodayISO(),
        rawStore: store,
        displayStore: aliasRule ? `${aliasRule.label}（${store}）` : store,
        aliasLabel: aliasRule ? aliasRule.label : '',
        aliasCat: aliasRule ? aliasRule.category : '雑費',
        amount
      });
    }
  }
  return rows;
}

function runCardReconciliation() {
  const raw = document.getElementById('cardReconcileInput').value;
  const resultBox = document.getElementById('cardReconcileResult');
  const stmtRows = parseCardStatementLines(raw);

  if (stmtRows.length === 0) {
    resultBox.innerHTML = '';
    return;
  }

  const m = getMonthData();
  const cardTxs = m.transactions.filter(t => t.payment === 'クレジット');
  const usedTxIds = new Set();

  const matched = [];
  const diffAmountList = [];
  const missingInBook = [];

  stmtRows.forEach((row, idx) => {
    let foundExact = cardTxs.find(tx =>
      !usedTxIds.has(tx.id) &&
      Number(tx.amount) === row.amount &&
      (
        normalizeStatementText(tx.store).includes(normalizeStatementText(row.rawStore)) ||
        normalizeStatementText(row.rawStore).includes(normalizeStatementText(tx.store)) ||
        (row.aliasLabel && normalizeStatementText(tx.store).includes(normalizeStatementText(row.aliasLabel)))
      )
    );

    if (!foundExact) {
      foundExact = cardTxs.find(tx => !usedTxIds.has(tx.id) && Number(tx.amount) === row.amount);
    }

    if (foundExact) {
      usedTxIds.add(foundExact.id);
      matched.push({ stmt: row, tx: foundExact });
      return;
    }

    const foundNameOnly = cardTxs.find(tx =>
      !usedTxIds.has(tx.id) &&
      (
        normalizeStatementText(tx.store).includes(normalizeStatementText(row.rawStore)) ||
        normalizeStatementText(row.rawStore).includes(normalizeStatementText(tx.store)) ||
        (row.aliasLabel && normalizeStatementText(tx.store).includes(normalizeStatementText(row.aliasLabel)))
      )
    );

    if (foundNameOnly) {
      usedTxIds.add(foundNameOnly.id);
      diffAmountList.push({ stmt: row, tx: foundNameOnly });
    } else {
      missingInBook.push({ stmt: row, idx });
    }
  });

  const extraInBook = cardTxs.filter(tx => !usedTxIds.has(tx.id));
  const stmtTotal = stmtRows.reduce((s, r) => s + r.amount, 0);

  let html = `
    <div style="background:var(--pink-50);border:1.5px solid var(--pink-200);border-radius:14px;padding:10px 12px;margin-bottom:10px;">
      <div style="font-weight:800;font-size:13px;color:var(--pink-600);">
        📊 照合結果（明細 ${stmtRows.length}件 ／ 合計 ${fmtYen(stmtTotal)}）
      </div>
      <div style="font-size:12px;color:var(--text-sub);margin-top:4px;">
        ✅ 完全一致：<b>${matched.length}件</b> ／ ⚠️ 金額ズレ：<b>${diffAmountList.length}件</b> ／ 🆕 家計簿に未登録：<b>${missingInBook.length}件</b>
      </div>
    </div>
  `;

  if (missingInBook.length > 0) {
    html += `<div style="font-weight:800;font-size:12.5px;color:var(--red);margin-bottom:6px;">🆕 家計簿にまだ登録されていない明細（ワンタップで追加できるよっ♪）</div>`;
    missingInBook.forEach(({ stmt }) => {
      const storeToAdd = stmt.aliasLabel || stmt.rawStore;
      html += `
        <div class="tx-item" style="border-color:#fecaca;background:#fffafb;">
          <div class="tx-top">
            <div>
              <div class="tx-store">${escapeHtml(stmt.displayStore)}</div>
              <div class="tx-meta"><span>${escapeHtml(stmt.date)}</span><span class="badge">${escapeHtml(stmt.aliasCat)}</span></div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="tx-amount">${fmtYen(stmt.amount)}</span>
              <button class="btn btn-primary btn-sm" onclick="addMissingCardTx('${escapeHtml(stmt.date)}','${escapeHtml(storeToAdd)}',${stmt.amount},'${escapeHtml(stmt.aliasCat)}')">＋登録</button>
            </div>
          </div>
        </div>
      `;
    });
  }

  if (diffAmountList.length > 0) {
    html += `<div style="font-weight:800;font-size:12.5px;color:#b45309;margin:10px 0 6px;">⚠️ お店は同じだけど金額が違う明細（確定額に合わせられるよっ）</div>`;
    diffAmountList.forEach(({ stmt, tx }) => {
      html += `
        <div class="tx-item" style="border-color:#fde68a;background:#fffbeb;">
          <div class="tx-top">
            <div>
              <div class="tx-store">${escapeHtml(tx.store)} → ${escapeHtml(stmt.displayStore)}</div>
              <div class="tx-meta"><span>家計簿: ${fmtYen(tx.amount)}</span><span>／</span><span>明細確定額: <b>${fmtYen(stmt.amount)}</b></span></div>
            </div>
            <button class="btn btn-mint btn-sm" onclick="syncTxAmountWithStatement('${tx.id}', ${stmt.amount})">確定額に更新</button>
          </div>
        </div>
      `;
    });
  }

  if (matched.length > 0) {
    html += `<div style="font-weight:800;font-size:12.5px;color:var(--mint);margin:10px 0 6px;">✅ 家計簿とバッチリ一致した明細（${matched.length}件）</div>`;
    matched.forEach(({ stmt, tx }) => {
      html += `
        <div class="tx-item" style="padding:7px 11px;border-color:#a7f3d0;">
          <div class="tx-top">
            <span style="font-size:12.5px;font-weight:700;">${escapeHtml(stmt.date)} ${escapeHtml(tx.store)}</span>
            <span style="font-size:13px;font-weight:800;color:var(--mint);">${fmtYen(stmt.amount)} ✓</span>
          </div>
        </div>
      `;
    });
  }

  if (extraInBook.length > 0) {
    html += `<div style="font-weight:800;font-size:12px;color:var(--text-sub);margin:10px 0 6px;">📌 家計簿にはあるけど今回の明細テキストに無かったクレカ記録（${extraInBook.length}件）</div>`;
    extraInBook.forEach(tx => {
      html += `
        <div class="tx-item" style="padding:7px 11px;opacity:0.85;">
          <div class="tx-top">
            <span style="font-size:12px;">${escapeHtml(tx.date)} ${escapeHtml(tx.store)}</span>
            <span style="font-size:12.5px;font-weight:700;">${fmtYen(tx.amount)}</span>
          </div>
        </div>
      `;
    });
  }

  resultBox.innerHTML = html;
}

function addMissingCardTx(date, store, amount, category) {
  const m = getMonthData();
  const subcat = guessSubcategory(store, store, category);
  m.transactions.unshift({
    id: 'tx_' + Date.now(),
    date,
    store,
    amount: Number(amount),
    payment: 'クレジット',
    category,
    memo: 'クレカ明細照合より追加',
    items: [{ name: store, price: Number(amount), category, subcat }]
  });
  saveData();
  renderAll();
  runCardReconciliation();
  showToast(`💖 ${store}（${fmtYen(amount)}）を家計簿に追加したよっ！`);
}

function syncTxAmountWithStatement(txId, newAmount) {
  const m = getMonthData();
  const tx = m.transactions.find(t => t.id === txId);
  if (!tx) return;
  tx.amount = Number(newAmount);
  if (Array.isArray(tx.items) && tx.items.length === 1) {
    tx.items[0].price = Number(newAmount);
  }
  saveData();
  renderAll();
  runCardReconciliation();
  showToast(`✨ 金額を確定額（${fmtYen(newAmount)}）に更新したよっ！`);
}

function clearCardReconcile() {
  document.getElementById('cardReconcileInput').value = '';
  document.getElementById('cardReconcileResult').innerHTML = '';
}

function ensureMonthExists(monthKey) {
  if (appData.months[monthKey]) return;
  const keys = Object.keys(appData.months).sort();
  const prevKey = keys[keys.length - 1];
  const prev = appData.months[prevKey];
  const prevMetrics = calcMonthMetrics(prevKey);
  const carry = prevMetrics ? Math.max(0, Math.round(prevMetrics.rakutenBalance)) : 0;
  const targetPool = prev ? (Number(prev.rakutenTargetPool) || 35000) : 35000;
  const suggestedCharge = Math.max(0, targetPool - carry);

  appData.months[monthKey] = {
    income: prev ? { ...prev.income, bonus: 0 } : { salary: 200140, bonus: 0, other: 0 },
    savings: prev ? { ...prev.savings } : { kiyo: 119138, nisa: 0 },
    rakutenTargetPool: targetPool,
    rakutenCarryover: carry,
    rakutenCharge: suggestedCharge,
    scheduledSubs: prev && Array.isArray(prev.scheduledSubs)
      ? prev.scheduledSubs.map(s => ({ ...s, paid: false }))
      : getDefaultScheduledSubs(),
    fixedCosts: prev
      ? prev.fixedCosts.map(f => ({ ...f, actual: null, paid: false }))
      : getInitialData().months['2026-12'].fixedCosts,
    variableBudgets: prev
      ? { ...prev.variableBudgets }
      : { '食費、日用品': 35000, 'サブスク': 3585, '娯楽等': 20000, '雑費': 5000, 'ガソリン': 3000 },
    transactions: []
  };
}

function buildSheetRows(type) {
  const m = calcMonthMetrics();
  if (type === 'variable') {
    const header = ['日付', '項目', '詳細', '金額', '支払方法', 'メモ'];
    const rows = m.transactions.map(t => [
      t.date,
      t.category,
      t.store,
      Number(t.amount) || 0,
      t.payment,
      t.memo || ''
    ]);
    return [header, ...rows];
  } else if (type === 'items') {
    const header = ['日付', '店名', '大ジャンル', '細分類', '商品名', '金額', '支払方法'];
    const rows = [];
    m.transactions.forEach(t => {
      const list = (Array.isArray(t.items) && t.items.length > 0)
        ? t.items
        : [{ name: t.store, price: t.amount, category: t.category, subcat: guessSubcategory(t.store, t.store, t.category) }];
      list.forEach(it => {
        rows.push([
          t.date,
          t.store,
          it.category || t.category,
          it.subcat || guessSubcategory(it.name, t.store, it.category || t.category),
          it.name,
          Number(it.price) || 0,
          t.payment
        ]);
      });
    });
    return [header, ...rows];
  } else {
    const rows = [
      ['対象年月', m.monthKey],
      ['通常収入合計（賞与除く）', m.regularIncomeTotal],
      ['賞与（別枠）', m.bonusAmount],
      ['貯蓄合計', m.savingsTotal],
      ['家賃（基準額）', m.rentAmount],
      ['固定費合計（実績・見込）', m.fixedEffectiveTotal],
      ['変動費予算合計', m.varBudgetTotal],
      ['変動費支出合計（確定）', m.varSpentConfirmed],
      ['変動費支出合計（予定込）', m.varSpentProjected],
      ['楽天ペイ残高', m.rakutenBalance],
      ['クレカ使用額（楽天チャージ・予定込）', m.creditProjected],
      ['残り使えるお金（通常収入−家賃−クレカ使用量）', m.remainingTotal],
      ['', ''],
      ['ジャンル別内訳', '予算', '支出（予定込）', '残り']
    ];
    MAIN_CATEGORIES.forEach(cat => {
      const b = Number(m.variableBudgets[cat]) || 0;
      const s = Number(m.varByCat[cat]) || 0;
      rows.push([cat, b, s, b - s]);
    });
    return rows;
  }
}

function copySheetTSV(type) {
  const rows = buildSheetRows(type);
  const tsv = rows.map(r => r.join('\t')).join('\n');
  navigator.clipboard?.writeText(tsv).then(() => {
    showToast('📋 スプレッドシート貼り付け用データをコピーしたよっ♡');
  }).catch(() => {
    showToast('⚠️ クリップボードのコピーに失敗しちゃった…');
  });
}

function downloadCSV(type) {
  const rows = buildSheetRows(type);
  const csv = '\uFEFF' + rows.map(r =>
    r.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
  ).join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `マシロ家計簿_${appData.currentMonth}_${type}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('📥 CSVファイルをダウンロードしたよっ♪');
}

function exportFullBackup() {
  const json = JSON.stringify(appData, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mashiro_kakeibo_backup_${getTodayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('💾 全データバックアップを保存したよっ♡');
}

function importFullBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed && parsed.months) {
        parsed.images = { ...getEmptyImagesMap(), ...(parsed.images || {}) };
        appData = parsed;
        saveData();
        renderAll();
        showToast('💖 バックアップからデータを復元したよっ！');
      } else {
        showToast('⚠️ ファイルの形式が違うみたい…');
      }
    } catch (err) {
      showToast('⚠️ 読み込みに失敗しちゃった…');
    }
  };
  reader.readAsText(file);
}
