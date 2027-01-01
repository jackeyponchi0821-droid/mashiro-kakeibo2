// =========================================================
// 🏠 家計簿UI専用モジュール (ui.js)
// ・マシロUI（着せ替え・ズーム・記憶カレンダー・顔ワイプ）は ui_mashiro.js へ分離
// ・くすぐりUI・スロット管理は tickle.js へ統合
// =========================================================

let currentBreakdownMode = 'macro';
let currentBreakdownFilter = 'ALL';
let selectedCalendarDate = null;
let routinePickerContext = 'home';
let routinePickerFilter = 'ALL';
let expenseBreakdownTab = 'confirmed';
let expectedPinCode = '';

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  let displayMsg = String(msg || '');
  if (appData && appData.stealthMode) {
    displayMsg = displayMsg
      .replace(/だよっ♡|だよっ！|だよっ♪|だよっ|よっ♡|よっ！|よっ♪|っ♡|っ！|っ♪/g, 'しました')
      .replace(/したしました/g, 'しました')
      .replace(/ちゃうよぉ…|ちゃった…/g, 'ました')
      .replace(/ね〜/g, 'ください')
      .replace(/[♡💖💕🎀👗]/g, '');
  }
  el.textContent = displayMsg;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 2600);
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('show');
}

function closeModalOnBg(e, id) {
  if (e && e.target && e.target.id === id) closeModal(id);
}

function scrollToMashiroTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateScrollTopBtnVisibility() {
  const btn = document.getElementById('scrollTopBtn');
  if (!btn) return;
  btn.classList.toggle('show', window.scrollY > 240);
}

window.addEventListener('scroll', updateScrollTopBtnVisibility, { passive: true });

// 細分類の候補リスト（datalist）を構築
function populateSubcatDatalist() {
  const dl = document.getElementById('subcatDatalist');
  if (!dl || typeof CATEGORY_HIERARCHY === 'undefined') return;
  const allSubs = [];
  CATEGORY_HIERARCHY.forEach(g => {
    (g.subs || []).forEach(s => {
      if (!allSubs.includes(s)) allSubs.push(s);
    });
  });
  dl.innerHTML = allSubs.map(s => `<option value="${escapeHtml(s)}"></option>`).join('');
}

// 手入力・編集フォームの合計金額リアルタイム更新
function updateManualLiveTotal() {
  const badge = document.getElementById('manualLiveTotalBadge');
  if (!badge) return;
  let sum = 0;
  document.querySelectorAll('#manualItemsContainer .man-it-price').forEach(inp => {
    sum += evaluatePriceExpression(inp.value);
  });
  badge.textContent = `合計：${fmtYen(sum)}`;
}

function updateEditTxLiveTotal() {
  const badge = document.getElementById('editTxLiveTotalBadge');
  if (!badge) return;
  let sum = 0;
  document.querySelectorAll('#editTxItemsContainer .ed-price').forEach(inp => {
    sum += evaluatePriceExpression(inp.value);
  });
  badge.textContent = `合計：${fmtYen(sum)}`;
}

// 金額入力欄での電卓計算適用
function applyPriceCalcToInput(inputEl, mode = 'manual') {
  if (!inputEl) return;
  const raw = String(inputEl.value || '').trim();
  if (raw) {
    const hasOperator = /[+\-*/×÷＋−＊／()]/.test(raw);
    const val = typeof evaluatePriceExpression === 'function'
      ? evaluatePriceExpression(raw)
      : (parseInt(raw.replace(/[^\d\-]/g, ''), 10) || 0);
    inputEl.value = val;
    if (hasOperator) {
      showToast(`🧮 計算結果：${fmtYen(val)}`);
    }
  }
  if (mode === 'edit') updateEditTxLiveTotal();
  else updateManualLiveTotal();
}

function toggleManualPointRow() {
  const payEl = document.getElementById('manPay');
  const rowEl = document.getElementById('manPointRow');
  if (!payEl || !rowEl) return;
  rowEl.style.display = payEl.value === '楽天ペイ' ? 'block' : 'none';
}

function toggleEditTxPointRow() {
  const payEl = document.getElementById('editTxPay');
  const rowEl = document.getElementById('editTxPointRow');
  if (!payEl || !rowEl) return;
  rowEl.style.display = payEl.value === '楽天ペイ' ? 'block' : 'none';
}

function applyAppTheme(themeKey) {
  if (appData && appData.stealthMode) {
    document.documentElement.setAttribute('data-theme', 'stealth');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', '#334155');
    return;
  }
  const safeKey = THEME_META[themeKey] ? themeKey : 'pink';
  appData.theme = safeKey;
  document.documentElement.setAttribute('data-theme', safeKey);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', THEME_META[safeKey].metaColor);
  }
}

function applyStealthUIState() {
  const isStealth = Boolean(appData && appData.stealthMode);
  document.body.classList.toggle('stealth-mode', isStealth);
  applyAppTheme(appData.theme);

  const docTitle = document.getElementById('appDocTitle');
  const hIcon = document.getElementById('headerTitleIcon');
  const hText = document.getElementById('headerTitleText');
  const toggleBtn = document.getElementById('stealthToggleBtn');
  const scrollIcon = document.getElementById('scrollTopIcon');
  const kpiRemainingLabel = document.querySelector('#kpiGrid .kpi-box.highlight .kpi-label');
  const fullBackupDesc = document.getElementById('fullBackupDescText');
  if (fullBackupDesc) {
    fullBackupDesc.textContent = isStealth
      ? '家計簿データをJSONファイルで丸ごと保存・復元できます。'
      : '家計簿・マシロの記憶・人格設定・衣装画像をJSONファイルで丸ごと保存・復元できます。';
  }
  const appleTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  const navChat = document.getElementById('nav-chat');

  if (navChat) {
    navChat.style.display = isStealth ? 'none' : '';
  }

  if (isStealth) {
    document.title = 'スマート家計簿';
    if (docTitle) docTitle.textContent = 'スマート家計簿';
    if (appleTitleMeta) appleTitleMeta.setAttribute('content', 'スマート家計簿');
    if (hIcon) hIcon.textContent = '📊';
    if (hText) hText.textContent = 'スマート家計簿';
    if (toggleBtn) { toggleBtn.textContent = '🔒'; toggleBtn.title = ''; }
    if (scrollIcon) scrollIcon.textContent = '📊';
    if (document.getElementById('tab-chat')?.classList.contains('active')) {
      switchTab('home');
    }
    switchExportSubTab('persona');
  } else {
    document.title = 'マシロの愛妻家計簿 DX ♡';
    if (docTitle) docTitle.textContent = 'マシロの愛妻家計簿 DX ♡';
    if (appleTitleMeta) appleTitleMeta.setAttribute('content', 'スマート家計簿');
    if (hIcon) hIcon.textContent = '🎀';
    if (hText) hText.textContent = 'マシロ家計簿 DX';
    if (toggleBtn) { toggleBtn.textContent = '👔 標準'; toggleBtn.title = '普通の家計簿表示に切り替え'; }
    if (scrollIcon) scrollIcon.textContent = '🎀';
  }

  if (kpiRemainingLabel) {
    kpiRemainingLabel.textContent = isStealth ? '💰 残り使えるお金' : '💖 残り使えるお金';
  }
  if (typeof updateAppIcons === 'function') updateAppIcons();
}

function toggleStealthMode() {
  if (appData.stealthMode) {
    if (appData.stealthPasscode) {
      pendingUnlockAction = () => {
        appData.stealthMode = false;
        saveData();
        applyStealthUIState();
        renderAll();
        switchTab('chat');
        if (typeof setMashiroMoodAndSpeech === 'function') {
          setMashiroMoodAndSpeech('happy', 'おかえりなさいっ、だいきくん♡ もう周りは大丈夫？また一緒に家計簿がんばろっ♪');
        }
        showToast('🎀 おかえりなさい');
      };
      openPinGateScreen('パスコードを入力してください', appData.stealthPasscode);
      return;
    }
    appData.stealthMode = false;
    saveData();
    applyStealthUIState();
    renderAll();
    switchTab('chat');
    if (typeof setMashiroMoodAndSpeech === 'function') {
      setMashiroMoodAndSpeech('happy', 'おかえりなさいっ、だいきくん♡ また一緒に家計簿がんばろっ♪');
    }
    showToast('🎀 おかえりなさい');
  } else {
    appData.stealthMode = true;
    saveData();
    applyStealthUIState();
    renderAll();
    showToast('👔 スマート家計簿');
  }
}

function setupHiDPICanvas(canvas, logicalW, logicalH) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = logicalW * dpr;
  canvas.height = logicalH * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function switchTab(tabName) {
  if (appData && appData.stealthMode && tabName === 'chat') {
    tabName = 'home';
  }
  document.body.classList.toggle('chat-tab-locked', tabName === 'chat');
  document.querySelectorAll('.tab-page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const target = document.getElementById(`tab-${tabName}`);
  const nav = document.getElementById(`nav-${tabName}`);
  if (target) target.classList.add('active');
  if (nav) nav.classList.add('active');

  if (tabName === 'chat') {
    const log = document.getElementById('mashiroChatLog');
    if (log) log.scrollTop = log.scrollHeight;
  } else if (tabName === 'analytics') {
    renderAnalyticsAll();
  } else if (tabName === 'export') {
    renderExportTab();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function switchInputMode(mode) {
  document.getElementById('pill-receipt').classList.toggle('active', mode === 'receipt');
  document.getElementById('pill-manual').classList.toggle('active', mode === 'manual');
  document.getElementById('inputModeReceipt').style.display = mode === 'receipt' ? 'block' : 'none';
  document.getElementById('inputModeManual').style.display = mode === 'manual' ? 'block' : 'none';
  if (mode === 'manual') {
    toggleManualPointRow();
    updateManualLiveTotal();
  }
}

function switchAnalyticsView(view) {
  const map = {
    charts: ['an-pill-charts', 'analyticsCharts'],
    calendar: ['an-pill-calendar', 'analyticsCalendar'],
    trend: ['an-pill-trend', 'analyticsTrend'],
    card: ['an-pill-card', 'analyticsCard'],
    stores: ['an-pill-stores', 'analyticsStores'],
    items: ['an-pill-items', 'analyticsItems'],
    pastmonths: ['an-pill-pastmonths', 'analyticsPastMonths']
  };
  Object.entries(map).forEach(([k, [pillId, boxId]]) => {
    document.getElementById(pillId)?.classList.toggle('active', k === view);
    const box = document.getElementById(boxId);
    if (box) box.style.display = k === view ? 'block' : 'none';
  });
  renderAnalyticsAll();
}

function renderMonthSelector() {
  const sel = document.getElementById('monthSelect');
  if (!sel) return;
  const keys = Object.keys(appData.months).sort().reverse();
  // ヘッダーの月選択は直近12か月だけ表示する（データ自体は消さない）。
  // 古い月を表示中は、その月も選択肢に含めて選択状態が分かるようにする。
  const shown = keys.slice(0, 12);
  if (appData.currentMonth && keys.includes(appData.currentMonth) && !shown.includes(appData.currentMonth)) {
    shown.push(appData.currentMonth);
  }
  sel.innerHTML = shown.map(k => {
    const [y, m] = k.split('-');
    return `<option value="${k}" ${k === appData.currentMonth ? 'selected' : ''}>${y}年${Number(m)}月</option>`;
  }).join('')
    + (keys.length > 12 ? '<option value="__older_months__">もっと前の月を見る ›</option>' : '')
    + '<option value="__new_month__">＋ 新しい月を作る</option>';
}

function onMonthSelectChange(sel) {
  if (sel.value === '__new_month__') {
    sel.value = appData.currentMonth;
    openNewMonthModal();
    return;
  }
  if (sel.value === '__older_months__') {
    sel.value = appData.currentMonth;
    switchTab('analytics');
    switchAnalyticsView('pastmonths');
    return;
  }
  switchMonth(sel.value);
}

function renderPastMonthList() {
  const box = document.getElementById('pastMonthList');
  if (!box) return;
  const keys = Object.keys(appData.months).sort().reverse();
  if (keys.length === 0) {
    box.innerHTML = '<div style="font-size:12.5px;color:var(--text-sub);padding:10px 2px;">表示できる月がありません</div>';
    return;
  }
  box.innerHTML = keys.map((k, idx) => {
    const [y, m] = k.split('-');
    const metrics = (typeof calcMonthMetrics === 'function') ? calcMonthMetrics(k) : null;
    const total = metrics ? fmtYen(metrics.totalExpenseConfirmed) : '';
    const count = metrics && Array.isArray(metrics.transactions) ? `${metrics.transactions.length}件` : '';
    const isCurrent = k === appData.currentMonth;
    const rangeLabel = idx < 12 ? '直近12か月' : 'それ以前';
    return `<button type="button" onclick="openPastMonth('${k}')" style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 12px;margin-bottom:7px;border:1.5px solid var(--pink-200);border-radius:14px;background:${isCurrent ? 'var(--pink-50)' : 'var(--card)'};font-family:inherit;cursor:pointer;text-align:left;">
      <span>
        <span style="display:block;font-size:14px;font-weight:800;color:var(--text);">${y}年${Number(m)}月${isCurrent ? ' <span style="font-size:10.5px;color:var(--pink-600);">表示中</span>' : ''}</span>
        <span style="display:block;font-size:11px;color:var(--text-sub);margin-top:2px;">${rangeLabel}${count ? `・支出 ${count}` : ''}</span>
      </span>
      <span style="font-size:13.5px;font-weight:800;color:var(--pink-600);white-space:nowrap;">${total} ›</span>
    </button>`;
  }).join('');
}

function openPastMonth(monthKey) {
  if (!appData.months[monthKey]) return;
  switchMonth(monthKey);
  switchTab('home');
}

function openQuickManualInput() {
  switchTab('input');
  switchInputMode('manual');
  setTimeout(() => {
    let priceInput = document.querySelector('#manualItemsContainer .man-it-price');
    if (!priceInput) {
      addManualItemRow();
      priceInput = document.querySelector('#manualItemsContainer .man-it-price');
    }
    if (priceInput) {
      priceInput.focus();
      priceInput.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, 80);
}

function switchMonth(monthKey) {
  if (!appData.months[monthKey]) return;
  appData.currentMonth = monthKey;
  selectedCalendarDate = null;
  const autoList = processAutoScheduledSubs(monthKey);
  saveData();
  renderAll();
  const lbl = document.getElementById('exportMonthLabel');
  if (lbl) lbl.textContent = appData.currentMonth;
  const m = calcMonthMetrics();
  if (autoList.length > 0 && typeof setMashiroMoodAndSpeech === 'function') {
    setMashiroMoodAndSpeech('proud', `定期予定の「${autoList.join('・')}」を引き落とし日になったから自動で確定支出に計上しておいたよっ😏✨`);
  } else if (typeof updateMashiroMoodByMetrics === 'function') {
    updateMashiroMoodByMetrics(m);
  }
}

function openNewMonthModal() {
  const keys = Object.keys(appData.months).sort();
  const last = keys[keys.length - 1] || appData.currentMonth;
  let [y, m] = last.split('-').map(Number);
  m += 1;
  if (m > 12) { m = 1; y += 1; }
  const nextKey = `${y}-${String(m).padStart(2, '0')}`;
  document.getElementById('newMonthInput').value = nextKey;
  previewNewMonthRakutenInfo();
  document.getElementById('newMonthModal').classList.add('show');
}

function previewNewMonthRakutenInfo() {
  const curMetrics = calcMonthMetrics();
  const carry = curMetrics ? Math.max(0, Math.round(curMetrics.rakutenBalance)) : 0;
  const target = curMetrics ? curMetrics.rakutenTargetPool : 0;
  const charge = Math.max(0, target - carry);
  document.getElementById('newMonthRakutenPreview').innerHTML = `
    🔄 今の月の楽天ペイ残高 <b>${fmtYen(carry)}</b> を自動繰越！<br>
    ⚡ 新しい月の推奨チャージ額：<b>${fmtYen(charge)}</b>（満額 ${fmtYen(target)}）
  `;
}

function createNewMonth() {
  const val = document.getElementById('newMonthInput').value;
  if (!val) return;
  ensureMonthExists(val);
  appData.currentMonth = val;
  processAutoScheduledSubs(val);
  saveData();
  closeModal('newMonthModal');
  renderAll();
  if (typeof setMashiroMoodAndSpeech === 'function') {
    setMashiroMoodAndSpeech('happy', `${val.replace('-', '年')}月の新しい家計簿を作ったよっ♡ 今月も一緒に楽しくやりくりしようねっ♪`);
  }
  showToast(`📅 ${val} の家計簿を作成したよっ！`);
}

function renderAll() {
  renderMonthSelector();
  const m = calcMonthMetrics();
  if (!m) return;

  renderHomeKPIs(m);
  renderRoutineBars();
  renderHomeReminders(m);
  renderBudgetProgress(m);
  renderPaymentAndRakuten(m);
  renderRecentTransactions(m);
  renderFixedAndIncomeTab(m);
}

function renderHomeKPIs(m) {
  const grid = document.getElementById('kpiGrid');
  if (!grid) return;

  const isStealth = Boolean(appData && appData.stealthMode);
  const rakutenColor = m.rakutenBalance < 0 ? 'var(--red)' : (m.rakutenBalance < 4000 ? 'var(--amber)' : 'var(--pink-600)');
  const bonusNote = m.bonusAmount > 0 ? `<div style="font-size:10px;opacity:0.92;margin-top:2px;">※賞与 ${fmtYen(m.bonusAmount)} は別枠保管</div>` : '';
  const ptSubNote = m.rakutenPointUsedTotal > 0 ? `＋PT ${fmtYen(m.rakutenPointUsedTotal)} ／ ` : '／ ';

  const unpaidTotal = (m.fixedUnpaidTotal || 0) + (m.scheduledSubsUnpaidTotal || 0);
  const actualTotal = m.totalExpenseConfirmed + unpaidTotal;
  const budgetTotal = m.totalExpenseProjected;
  const budgetDiff = budgetTotal - actualTotal;
  const budgetUsedPct = budgetTotal > 0 ? Math.round((actualTotal / budgetTotal) * 100) : 0;
  const budgetBarPct = Math.max(0, Math.min(100, budgetUsedPct));
  const creditFuture = Math.max(0, m.creditProjected - m.creditConfirmed);

  const formulaText = m.isActualOverProjected
    ? `通常収入 ${fmtYen(m.regularIncomeTotal)} − 実際の支出 ${fmtYen(actualTotal)}`
    : `通常収入 ${fmtYen(m.regularIncomeTotal)} − 予算合計 ${fmtYen(budgetTotal)}`;

  const budgetStatusText = m.isActualOverProjected
    ? `⚠️ 予算を ${fmtYen(Math.abs(budgetDiff))} 超えてるよ`
    : `✅ 予算まであと ${fmtYen(budgetDiff)}`;

  const kpiTopLabel = m.isActualOverProjected
    ? `${isStealth ? '💰' : '💖'} 残り使えるお金（実際の支出で計算中）`
    : `${isStealth ? '💰' : '💖'} 残り使えるお金（予算で計算中）`;

  grid.innerHTML = `
    <div class="kpi-box highlight tappable kpi-wide" onclick="openRemainingDetailModal()">
      <div class="kpi-label">${kpiTopLabel} ▸</div>
      <div class="kpi-value kpi-value-big">${fmtYen(m.remainingTotal)}</div>
      <div class="dual-pill-box">
        ${formulaText}
      </div>
      <div class="kpi-budget-bar" aria-label="予算の使用率 ${budgetUsedPct}%">
        <div class="kpi-budget-bar-fill${m.isActualOverProjected ? ' over' : ''}" style="width:${budgetBarPct}%"></div>
      </div>
      <div class="kpi-budget-status">
        <span>${budgetStatusText}</span>
        <span>予算の${budgetUsedPct}%</span>
      </div>
      ${bonusNote}
    </div>

    <div class="kpi-box tappable" onclick="openExpenseBreakdownModal()">
      <div class="kpi-label">🧾 実際の支出（確定済＋未払い）▸</div>
      <div class="kpi-value">${fmtYen(actualTotal)}</div>
      <div class="kpi-mini-rows">
        <div><span>確定済</span><b>${fmtYen(m.totalExpenseConfirmed)}</b></div>
        <div><span>未払い</span><b>${fmtYen(unpaidTotal)}</b></div>
        <div><span>予算合計</span><b>${fmtYen(budgetTotal)}</b></div>
      </div>
    </div>

    <div class="kpi-box tappable" onclick="openCreditCardDetailModal()">
      <div class="kpi-label">💳 クレカ請求見込 ▸</div>
      <div class="kpi-value" style="color:var(--blue);">${fmtYen(m.creditProjected)}</div>
      <div class="kpi-mini-rows">
        <div><span>確定</span><b>${fmtYen(m.creditConfirmed)}</b></div>
        <div><span>これから増える分</span><b>${fmtYen(creditFuture)}</b></div>
      </div>
      <div class="kpi-sub">チャージ込・タップで明細</div>
    </div>

    <div class="kpi-box tappable kpi-wide" onclick="openRakutenDetailModal()">
      <div class="kpi-label">📱 楽天ペイ 実質残高 ▸</div>
      <div class="kpi-value" style="color:${rakutenColor};">${fmtYen(m.rakutenBalance)}</div>
      <div class="kpi-sub">使用済 ${fmtYen(m.rakutenSpentConfirmed)} ${ptSubNote}枠 ${fmtYen(m.rakutenAvailable)}</div>
    </div>
  `;
}

function renderRoutineBars() {
  // 定番は全部表示する（ピン留めを前に、元の並びは保つ）
  const routines = [...(appData.routines || [])]
    .sort((a, b) => (Number(!!b.pinned) - Number(!!a.pinned)));

  ['quickRoutineBar', 'manualRoutineBar'].forEach((barId, idx) => {
    const bar = document.getElementById(barId);
    if (!bar) return;
    const isManual = idx === 1;
    bar.innerHTML = routines.map(r => `
      <button type="button" class="routine-chip" onclick="${isManual ? `applyRoutineToManual('${escapeHtml(escapeJsStr(r.id))}')` : `quickRecordRoutine('${escapeHtml(escapeJsStr(r.id))}')`}">
        <span class="routine-chip-top">${escapeHtml(r.icon || '⚡')} ${escapeHtml(r.label)}</span>
        <span class="routine-chip-sub">${fmtYen(r.amount)}・${escapeHtml(r.payment)}</span>
      </button>
    `).join('');
  });
}

function quickRecordRoutine(id) {
  const r = (appData.routines || []).find(x => x.id === id);
  if (!r) return;
  const m = getMonthData();
  const date = getTodayISO().startsWith(appData.currentMonth) ? getTodayISO() : `${appData.currentMonth}-01`;
  const newTx = {
    id: genUniqueId('tx'),
    date,
    store: r.store || r.label,
    amount: Number(r.amount) || 0,
    pointUsed: 0,
    payment: r.payment || '楽天ペイ',
    category: r.category || '食費、日用品',
    memo: 'ワンタップ定番記録',
    items: [{
      name: r.label,
      price: Number(r.amount) || 0,
      category: r.category || '食費、日用品',
      subcat: r.subcat || guessSubcategory(r.label, r.store, r.category)
    }]
  };
  if (typeof learnFromTransactionObject === 'function') {
    learnFromTransactionObject(newTx);
  }
  m.transactions.unshift(newTx);
  saveData();
  renderAll();
  if (typeof setMashiroMoodAndSpeech === 'function') {
    setMashiroMoodAndSpeech('happy', `${r.icon || '⚡'}「${r.label}」（${fmtYen(r.amount)}）をワンタップで記録したよっ♡ 楽ちんだねっ♪`);
  }
  showToast(`⚡ ${r.label}（${fmtYen(r.amount)}）を記録したよっ！`);
}

function applyRoutineToManual(id) {
  const r = (appData.routines || []).find(x => x.id === id);
  if (!r) return;
  document.getElementById('manStore').value = r.store || r.label;
  document.getElementById('manPay').value = r.payment || '楽天ペイ';
  const ptEl = document.getElementById('manPointUsed');
  if (ptEl) ptEl.value = '';
  toggleManualPointRow();
  const box = document.getElementById('manualItemsContainer');
  box.innerHTML = '';
  addManualItemRow({
    name: r.label,
    price: r.amount,
    category: r.category,
    subcat: r.subcat
  });
  updateManualLiveTotal();
  showToast(`✨「${r.label}」を手入力フォームにセットしたよっ！`);
}

function openRoutinePickerModal(ctx) {
  routinePickerContext = ctx;
  routinePickerFilter = 'ALL';
  document.getElementById('routinePickerSearch').value = '';
  document.getElementById('routinePickerTitle').textContent =
    ctx === 'manual' ? '📂 定番ルーティンを手入力にセット' : '📂 全定番ルーティンからワンタップ記録';
  document.getElementById('routinePickerHint').textContent =
    ctx === 'manual' ? 'タップすると下の入力フォームに自動セットされます' : 'タップすると今日の支出としてすぐに記録されます';
  document.querySelectorAll('#routinePickerFilters .chip').forEach(c => {
    c.classList.toggle('active', c.dataset.rf === 'ALL');
  });
  renderRoutinePickerList();
  document.getElementById('routinePickerModal').classList.add('show');
}

function setRoutinePickerFilter(f) {
  routinePickerFilter = f;
  document.querySelectorAll('#routinePickerFilters .chip').forEach(c => {
    c.classList.toggle('active', c.dataset.rf === f);
  });
  renderRoutinePickerList();
}

function renderRoutinePickerList() {
  const q = (document.getElementById('routinePickerSearch').value || '').trim().toLowerCase();
  const list = (appData.routines || []).filter(r => {
    const macro = getMacroForSubcat(r.subcat, r.category);
    if (routinePickerFilter !== 'ALL' && macro !== routinePickerFilter) return false;
    if (q) {
      const hay = `${r.label} ${r.store} ${r.category} ${r.subcat}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const box = document.getElementById('routinePickerList');
  if (list.length === 0) {
    box.innerHTML = `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:14px;">該当する定番ルーティンがありません</div>`;
    return;
  }

  box.innerHTML = list.map(r => `
    <div class="routine-picker-card" onclick="selectRoutineFromPicker('${escapeHtml(escapeJsStr(r.id))}')">
      <div>
        <div style="font-weight:800;font-size:13.5px;">${escapeHtml(r.icon || '⚡')} ${escapeHtml(r.label)} ${r.pinned ? '<span class="badge">★ピン留め</span>' : ''}</div>
        <div style="font-size:11px;color:var(--text-sub);margin-top:2px;">${escapeHtml(r.store)} ／ ${escapeHtml(r.payment)} ／ ${escapeHtml(r.subcat || r.category)}</div>
      </div>
      <div style="font-weight:800;font-size:14px;color:var(--pink-600);">${fmtYen(r.amount)}</div>
    </div>
  `).join('');
}

function selectRoutineFromPicker(id) {
  closeModal('routinePickerModal');
  if (routinePickerContext === 'manual') {
    applyRoutineToManual(id);
  } else {
    quickRecordRoutine(id);
  }
}

function openRoutineModal() {
  cancelRoutineEdit();
  renderRoutineManageList();
  document.getElementById('routineModal').classList.add('show');
}

function renderRoutineManageList() {
  const box = document.getElementById('routineManageList');
  const list = appData.routines || [];
  box.innerHTML = list.map(r => {
    const jsId = escapeHtml(escapeJsStr(r.id));
    return `
      <div class="tx-item" style="padding:8px 10px;">
        <div class="tx-top">
          <div>
            <span style="font-weight:800;font-size:13px;">${escapeHtml(r.icon || '⚡')} ${escapeHtml(r.label)}</span>
            <span style="font-size:12px;font-weight:800;color:var(--pink-600);margin-left:6px;">${fmtYen(r.amount)}</span>
            <div style="font-size:11px;color:var(--text-sub);">${escapeHtml(r.store)} ・ ${escapeHtml(r.payment)} ・ ${escapeHtml(r.subcat || r.category)}</div>
          </div>
          <div style="display:flex;gap:4px;">
            <button type="button" class="icon-btn" style="padding:4px 7px;font-size:11px;${r.pinned ? 'background:var(--pink-500);color:#fff;' : ''}" onclick="toggleRoutinePin('${jsId}')">${r.pinned ? '★' : '☆'}</button>
            <button type="button" class="icon-btn" style="padding:4px 7px;font-size:11px;" onclick="startEditRoutine('${jsId}')">✏️</button>
            <button type="button" class="icon-btn" style="padding:4px 7px;font-size:11px;color:var(--red);" onclick="deleteRoutineItem('${jsId}')">🗑️</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleRoutinePin(id) {
  const r = (appData.routines || []).find(x => x.id === id);
  if (!r) return;
  r.pinned = !r.pinned;
  saveData();
  renderRoutineManageList();
  renderRoutineBars();
}

function pickRoutineEmoji(emoji) {
  document.getElementById('rtIcon').value = emoji;
}

function sanitizeRoutineIconInput(el) {
  if (el.value.length > 4) el.value = el.value.slice(0, 4);
}

function startEditRoutine(id) {
  const r = (appData.routines || []).find(x => x.id === id);
  if (!r) return;
  editingRoutineId = id;
  document.getElementById('routineFormHeading').textContent = `✏️「${r.label}」を編集中`;
  document.getElementById('rtCancelEditBtn').style.display = 'inline-flex';
  document.getElementById('rtSubmitBtn').textContent = '💾 変更を保存する';
  document.getElementById('rtIcon').value = r.icon || '⚡';
  document.getElementById('rtLabel').value = r.label || '';
  document.getElementById('rtAmount').value = r.amount || '';
  document.getElementById('rtStore').value = r.store || '';
  document.getElementById('rtPay').value = r.payment || 'クレジット';
  document.getElementById('rtCat').value = r.category || '娯楽等';
  document.getElementById('rtSubcat').value = r.subcat || '';
}

function cancelRoutineEdit() {
  editingRoutineId = null;
  document.getElementById('routineFormHeading').textContent = '＋ 新しい定番ボタンを追加';
  document.getElementById('rtCancelEditBtn').style.display = 'none';
  document.getElementById('rtSubmitBtn').textContent = '💾 定番に追加する';
  document.getElementById('rtIcon').value = '⚡';
  document.getElementById('rtLabel').value = '';
  document.getElementById('rtAmount').value = '';
  document.getElementById('rtStore').value = '';
  document.getElementById('rtSubcat').value = '';
}

function saveRoutineForm() {
  const icon = document.getElementById('rtIcon').value.trim() || '⚡';
  const label = document.getElementById('rtLabel').value.trim();
  const amount = evaluatePriceExpression(document.getElementById('rtAmount').value);
  const store = document.getElementById('rtStore').value.trim() || label;
  const payment = document.getElementById('rtPay').value;
  const category = document.getElementById('rtCat').value;
  const subcat = document.getElementById('rtSubcat').value.trim() || guessSubcategory(label, store, category);

  if (!label || amount <= 0) {
    showToast('⚠️ 表示名と金額を入れてね〜');
    return;
  }

  if (editingRoutineId) {
    const target = (appData.routines || []).find(x => x.id === editingRoutineId);
    if (target) {
      Object.assign(target, { icon, label, amount, store, payment, category, subcat });
    }
    showToast(`✨「${label}」を更新したよっ！`);
  } else {
    appData.routines.push({
      id: genUniqueId('rt'),
      icon, label, amount, store, payment, category, subcat,
      pinned: true
    });
    showToast(`💖「${label}」を定番に追加したよっ！`);
  }

  saveData();
  cancelRoutineEdit();
  renderRoutineManageList();
  renderRoutineBars();
}

function deleteRoutineItem(id) {
  appData.routines = (appData.routines || []).filter(x => x.id !== id);
  saveData();
  renderRoutineManageList();
  renderRoutineBars();
  showToast('🗑️ 定番から削除したよっ');
}

function renderHomeReminders(m) {
  const box = document.getElementById('homeReminderList');
  if (!box) return;
  if (m.upcomingSubs.length === 0) {
    box.innerHTML = `<div style="font-size:12px;color:var(--mint);font-weight:700;">✨ 今月の未引き落としサブスク予定はすべて完了しています</div>`;
    return;
  }
  box.innerHTML = m.upcomingSubs.map(sub => {
    let badgeHtml = `<span class="badge sub">毎月${sub.day}日</span>`;
    if (sub.diffDays !== null) {
      if (sub.diffDays < 0) badgeHtml = `<span class="badge amber">予定日経過(${sub.day}日)</span>`;
      else if (sub.diffDays === 0) badgeHtml = `<span class="badge" style="background:var(--red-bg);color:var(--red);">本日引き落とし！</span>`;
      else badgeHtml = `<span class="badge sub">あと${sub.diffDays}日（${sub.day}日）</span>`;
    }
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px dashed var(--pink-100);font-size:12.5px;">
        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
          ${badgeHtml}
          <span style="font-weight:700;">${escapeHtml(sub.name)}</span>
          ${sub.autoRecord ? '<span class="badge mint" style="font-size:9.5px;padding:1px 6px;">⚡自動</span>' : ''}
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <b>${fmtYen(sub.amount)}</b>
          <button type="button" class="icon-btn" style="padding:2px 8px;font-size:11px;" onclick="markScheduledSubPaid('${escapeHtml(escapeJsStr(sub.id))}')">済にする</button>
        </div>
      </div>
    `;
  }).join('');
}

function markScheduledSubPaid(subId) {
  const m = getMonthData();
  const sub = (m.scheduledSubs || []).find(s => s.id === subId);
  if (!sub || sub.paid) return;
  sub.paid = true;
  const dateStr = `${appData.currentMonth}-${String(sub.day).padStart(2, '0')}`;
  m.transactions.unshift({
    id: genUniqueId('tx'),
    date: dateStr,
    store: sub.name,
    amount: Number(sub.amount),
    pointUsed: 0,
    payment: sub.payment || 'クレジット',
    category: sub.category || 'サブスク',
    memo: '定期引き落とし確定',
    items: [{ name: sub.name, price: Number(sub.amount), category: sub.category || 'サブスク', subcat: sub.subcat || 'サブスク・アプリ' }]
  });
  saveData();
  renderAll();
  showToast(`✅ ${sub.name} を確定支出に反映したよっ！`);
}

function collectCategoryItems(m, targetMainCat, subFilter = 'ALL') {
  const entries = [];
  (m.transactions || []).forEach(tx => {
    const txItems = (Array.isArray(tx.items) && tx.items.length > 0)
      ? tx.items
      : [{
          name: tx.store || 'お買い物',
          price: Number(tx.amount) || 0,
          category: tx.category,
          subcat: guessSubcategory(tx.store, tx.store, tx.category)
        }];

    txItems.forEach(it => {
      const itemMainCat = MAIN_CATEGORIES.includes(it.category)
        ? it.category
        : (MAIN_CATEGORIES.includes(tx.category) ? tx.category : '雑費');
      if (itemMainCat !== targetMainCat) return;

      const price = Number(it.price) || 0;
      const subcat = it.subcat || guessSubcategory(it.name, tx.store, itemMainCat);
      const macro = getMacroForSubcat(subcat, itemMainCat);
      const group = macro === '日用品' ? 'daily' : 'food';

      if (targetMainCat === '食費、日用品') {
        if (subFilter === 'food' && group !== 'food') return;
        if (subFilter === 'daily' && group !== 'daily') return;
      }

      entries.push({
        txId: tx.id,
        date: tx.date || '',
        store: tx.store || 'お買い物',
        payment: tx.payment || '',
        name: it.name || tx.store || '購入品',
        price,
        subcat,
        group
      });
    });
  });

  entries.sort((a, b) => b.date.localeCompare(a.date));
  return entries;
}

function renderBudgetProgress(m) {
  const foodDailyBudget = Number(m.variableBudgets['食費、日用品']) || 0;
  const foodDailySpent = Number(m.varByCat['食費、日用品']) || 0;
  const foodDailyRem = foodDailyBudget - foodDailySpent;

  const foodEntries = collectCategoryItems(m, '食費、日用品', 'food');
  const dailyEntries = collectCategoryItems(m, '食費、日用品', 'daily');
  const foodOnlySum = foodEntries.reduce((s, x) => s + x.price, 0);
  const dailyOnlySum = dailyEntries.reduce((s, x) => s + x.price, 0);
  const safeElapsed = Math.max(1, Number(m.elapsedDays) || 1);
  const foodPerDayAvg = Math.round(foodOnlySum / safeElapsed);
  const dailyPerDayAvg = Math.round(dailyOnlySum / safeElapsed);

  const banner = document.getElementById('dailyPaceBanner');
  if (banner) {
    banner.innerHTML = `
      <div class="pace-banner" style="margin-bottom:8px;">
        <div>
          <div style="font-size:11px;font-weight:800;color:var(--pink-600);">🗓️ 食費・日用品 残り${m.remainingDays}日の1日目安</div>
          <div style="font-size:17px;font-weight:800;color:var(--text);">${fmtYen(m.dailyAllowance)} <span style="font-size:11px;font-weight:700;color:var(--text-sub);">/ 日</span></div>
        </div>
        <div style="text-align:right;">
          <span class="badge mint">ノーマネーデー ${m.noSpendDays}日</span>
          <div style="font-size:11px;color:${foodDailyRem < 0 ? 'var(--red)' : 'var(--text-sub)'};font-weight:${foodDailyRem < 0 ? '800' : '400'};margin-top:3px;">
            食費・日用品残 ${fmtYen(foodDailyRem)}
          </div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-bottom:12px;">
        <div onclick="openCategoryDetailModal('食費、日用品', 'food')" style="cursor:pointer;background:var(--pink-50);border:1.5px solid var(--pink-200);border-radius:12px;padding:7px 10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;color:var(--pink-600);">
            <span>🍱 食費のみ</span><span>明細 ▸</span>
          </div>
          <div style="font-size:14.5px;font-weight:800;color:var(--text);margin-top:2px;">${fmtYen(foodOnlySum)}</div>
          <div style="font-size:10.5px;color:var(--text-sub);">現在 1日平均 ${fmtYen(foodPerDayAvg)}</div>
        </div>
        <div onclick="openCategoryDetailModal('食費、日用品', 'daily')" style="cursor:pointer;background:var(--mint-bg);border:1.5px solid #a7f3d0;border-radius:12px;padding:7px 10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;color:var(--mint);">
            <span>🧻 日用品のみ</span><span>明細 ▸</span>
          </div>
          <div style="font-size:14.5px;font-weight:800;color:var(--text);margin-top:2px;">${fmtYen(dailyOnlySum)}</div>
          <div style="font-size:10.5px;color:var(--text-sub);">現在 1日平均 ${fmtYen(dailyPerDayAvg)}</div>
        </div>
      </div>
    `;
  }

  const list = document.getElementById('budgetProgressList');
  if (!list) return;
  list.innerHTML = MAIN_CATEGORIES.map(cat => {
    const budget = Number(m.variableBudgets[cat]) || 0;
    const spent = Number(m.varByCat[cat]) || 0;
    const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : (spent > 0 ? 100 : 0);
    const cls = spent > budget ? 'over' : (pct >= 80 ? 'warn' : '');
    const rem = budget - spent;
    const jsCat = escapeHtml(escapeJsStr(cat));
    return `
      <div class="budget-row" style="cursor:pointer;" onclick="openCategoryDetailModal('${jsCat}', 'ALL')" title="タップで明細まとめを表示">
        <div class="budget-head">
          <span>${escapeHtml(cat)} <span style="font-size:11px;color:var(--pink-500);">▸</span></span>
          <span class="budget-nums">${fmtYen(spent)} / ${fmtYen(budget)}（残り <b style="color:${rem < 0 ? 'var(--red)' : 'var(--pink-600)'};">${fmtYen(rem)}</b>）</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${cls}" style="width:${pct}%;"></div>
        </div>
      </div>
    `;
  }).join('');
}

function openCategoryDetailModal(category = '食費、日用品', subFilter = 'ALL') {
  let modal = document.getElementById('categoryDetailModal');
  if (!modal) {
    document.body.insertAdjacentHTML('beforeend', `
      <div id="categoryDetailModal" class="overlay" onclick="closeModalOnBg(event, 'categoryDetailModal')">
        <div class="modal" style="max-width:480px;">
          <h3 class="card-title">
            <span id="catDetailModalTitle">📂 明細まとめ</span>
            <button class="icon-btn" onclick="closeModal('categoryDetailModal')">✕ 閉じる</button>
          </h3>
          <div id="catDetailModalBody"></div>
          <button class="btn btn-primary" style="margin-top:8px;" onclick="closeModal('categoryDetailModal')">閉じる</button>
        </div>
      </div>
    `);
    modal = document.getElementById('categoryDetailModal');
  }

  const m = calcMonthMetrics();
  if (!m) return;

  const titleEl = document.getElementById('catDetailModalTitle');
  const bodyEl = document.getElementById('catDetailModalBody');
  const entries = collectCategoryItems(m, category, subFilter);
  const totalSpent = entries.reduce((s, x) => s + x.price, 0);
  const safeElapsed = Math.max(1, Number(m.elapsedDays) || 1);
  const dailyAvg = Math.round(totalSpent / safeElapsed);

  let titleLabel = `📂 ${category} の明細まとめ`;
  if (category === '食費、日用品') {
    if (subFilter === 'food') titleLabel = '🍱 食費 の明細まとめ';
    else if (subFilter === 'daily') titleLabel = '🧻 日用品 の明細まとめ';
    else titleLabel = '🍱🧻 食費・日用品すべての明細';
  }
  if (titleEl) titleEl.textContent = titleLabel;

  let filterTabsHtml = '';
  if (category === '食費、日用品') {
    const fSum = collectCategoryItems(m, '食費、日用品', 'food').reduce((s, x) => s + x.price, 0);
    const dSum = collectCategoryItems(m, '食費、日用品', 'daily').reduce((s, x) => s + x.price, 0);
    const aSum = fSum + dSum;
    filterTabsHtml = `
      <div class="chip-group" style="margin-bottom:10px;">
        <button type="button" class="chip ${subFilter === 'food' ? 'active' : ''}" onclick="openCategoryDetailModal('食費、日用品', 'food')">🍱 食費 (${fmtYen(fSum)})</button>
        <button type="button" class="chip ${subFilter === 'daily' ? 'active' : ''}" onclick="openCategoryDetailModal('食費、日用品', 'daily')">🧻 日用品 (${fmtYen(dSum)})</button>
        <button type="button" class="chip ${subFilter === 'ALL' ? 'active' : ''}" onclick="openCategoryDetailModal('食費、日用品', 'ALL')">📋 すべて (${fmtYen(aSum)})</button>
      </div>
    `;
  }

  const subcatMap = {};
  entries.forEach(e => {
    if (!subcatMap[e.subcat]) subcatMap[e.subcat] = { count: 0, sum: 0 };
    subcatMap[e.subcat].count += 1;
    subcatMap[e.subcat].sum += e.price;
  });
  const subcatRows = Object.entries(subcatMap).sort((a, b) => b[1].sum - a[1].sum);

  const subcatSummaryHtml = subcatRows.length > 0 ? `
    <div class="breakdown-section">
      <div class="breakdown-sec-head">
        <span>📊 細分類ごとの小計（全${entries.length}品）</span>
        <span>1日平均 ${fmtYen(dailyAvg)}</span>
      </div>
      ${subcatRows.map(([sub, info]) => `
        <div class="breakdown-row">
          <span>${escapeHtml(sub)} <span class="badge" style="font-size:10px;padding:1px 6px;">${info.count}品</span></span>
          <b>${fmtYen(info.sum)}</b>
        </div>
      `).join('')}
      <div class="breakdown-row" style="border-top:1.5px solid var(--pink-200);padding-top:6px;margin-top:4px;font-weight:800;color:var(--pink-600);">
        <span>合計</span>
        <span style="font-size:15px;">${fmtYen(totalSpent)}</span>
      </div>
    </div>
  ` : '';

  const itemsListHtml = entries.length === 0
    ? `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:18px 8px;">まだこのジャンルの明細記録はありません</div>`
    : `
      <div class="breakdown-section" style="max-height:320px;overflow-y:auto;">
        <div class="breakdown-sec-head">
          <span>🧾 商品・明細一覧（新しい順）</span>
          <span>✏️で編集可</span>
        </div>
        ${entries.map(e => {
          const jsTxId = escapeHtml(escapeJsStr(e.txId));
          return `
            <div class="breakdown-row" style="border-bottom:1px dashed var(--pink-200);padding:6px 0;align-items:center;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:12.5px;">${escapeHtml(e.name)} <span class="badge" style="font-size:10px;padding:1px 6px;">${escapeHtml(e.subcat)}</span></div>
                <div style="font-size:10.5px;color:var(--text-sub);margin-top:1px;">${escapeHtml(e.date)} ／ ${escapeHtml(e.store)}（${escapeHtml(e.payment)}）</div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <b>${fmtYen(e.price)}</b>
                <button type="button" class="icon-btn" style="padding:2px 7px;font-size:10.5px;" onclick="closeModal('categoryDetailModal');openEditTxModal('${jsTxId}');">✏️</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

  bodyEl.innerHTML = `${filterTabsHtml}${subcatSummaryHtml}${itemsListHtml}`;
  modal.classList.add('show');
}

function renderPaymentAndRakuten(m) {
  const tEl = document.getElementById('homeRakutenTarget');
  const cEl = document.getElementById('homeRakutenCarryover');
  const chEl = document.getElementById('homeRakutenCharge');
  if (tEl) tEl.value = m.rakutenTargetPool;
  if (cEl) cEl.value = m.rakutenCarryover;
  if (chEl) chEl.value = m.rakutenCharge;

  const ftEl = document.getElementById('fixedRakutenTarget');
  const fcEl = document.getElementById('fixedRakutenCarryover');
  const fchEl = document.getElementById('fixedRakutenCharge');
  if (ftEl) ftEl.value = m.rakutenTargetPool;
  if (fcEl) fcEl.value = m.rakutenCarryover;
  if (fchEl) fchEl.value = m.rakutenCharge;

  const hint = document.getElementById('rakutenChargeHint');
  if (hint) {
    const diff = Math.max(0, m.rakutenTargetPool - m.rakutenCarryover);
    const ptNote = m.rakutenPointUsedTotal > 0 ? `／ 🎁 ポイント節約済 ${fmtYen(m.rakutenPointUsedTotal)}` : '';
    hint.innerHTML = `利用可能枠：<b>${fmtYen(m.rakutenAvailable)}</b>（満額まであと ${fmtYen(diff)} チャージ推奨 ${ptNote}）`;
  }

  const payBox = document.getElementById('paymentSummaryList');
  if (!payBox) return;
  payBox.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12.5px;">
      <div style="background:var(--pink-50);border-radius:12px;padding:8px 10px;cursor:pointer;" onclick="openRakutenDetailModal()">
        <div style="font-size:11px;color:var(--text-sub);font-weight:700;">📱 楽天ペイ実質消費 ▸</div>
        <div style="font-weight:800;font-size:15px;color:var(--pink-600);">${fmtYen(m.byPay['楽天ペイ'] || 0)}</div>
      </div>
      <div style="background:var(--blue-bg);border-radius:12px;padding:8px 10px;cursor:pointer;" onclick="openCreditCardDetailModal()">
        <div style="font-size:11px;color:var(--text-sub);font-weight:700;">💳 クレカ請求見込 ▸</div>
        <div style="font-weight:800;font-size:15px;color:var(--blue);">${fmtYen(m.creditProjected)}</div>
      </div>
      <div style="background:var(--pink-50);border-radius:12px;padding:8px 10px;">
        <div style="font-size:11px;color:var(--text-sub);font-weight:700;">💴 現金支払い</div>
        <div style="font-weight:800;font-size:14px;">${fmtYen(m.byPay['現金'] || 0)}</div>
      </div>
      <div style="background:var(--pink-50);border-radius:12px;padding:8px 10px;">
        <div style="font-size:11px;color:var(--text-sub);font-weight:700;">🅿️ ペイペイ支払い</div>
        <div style="font-weight:800;font-size:14px;">${fmtYen(m.byPay['ペイペイ'] || 0)}</div>
      </div>
    </div>
  `;
}

function refreshRakutenRelatedViews() {
  const m = calcMonthMetrics();
  if (!m) return;
  renderHomeKPIs(m);
  renderPaymentAndRakuten(m);
}

function updateRakutenTargetPool(val) {
  const m = getMonthData();
  m.rakutenTargetPool = Math.max(0, Number(val) || 0);
  saveData();
  refreshRakutenRelatedViews();
}

function updateRakutenCarryover(val) {
  const m = getMonthData();
  m.rakutenCarryover = Math.max(0, Number(val) || 0);
  saveData();
  refreshRakutenRelatedViews();
}

function updateRakutenCharge(val) {
  const m = getMonthData();
  m.rakutenCharge = Math.max(0, Number(val) || 0);
  saveData();
  refreshRakutenRelatedViews();
}

function autoFillChargeFromPool() {
  const m = getMonthData();
  m.rakutenCharge = Math.max(0, (Number(m.rakutenTargetPool) || 0) - (Number(m.rakutenCarryover) || 0));
  saveData();
  refreshRakutenRelatedViews();
  showToast(`⚡ 差額 ${fmtYen(m.rakutenCharge)} をチャージ額にセットしたよっ♡`);
}

function renderRecentTransactions(m) {
  const box = document.getElementById('recentTxList');
  if (!box) return;
  const sorted = [...m.transactions].sort((a, b) => b.date.localeCompare(a.date));
  if (sorted.length === 0) {
    box.innerHTML = `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:14px;">まだ今月の支出記録がありません。上のワンタップボタンか「📸 レシート」から登録できます。</div>`;
    return;
  }

  const limit = showAllRecentTx ? sorted.length : 8;
  const visible = sorted.slice(0, limit);

  let html = visible.map(tx => {
    const isExp = expandedTxIds.has(tx.id);
    const items = Array.isArray(tx.items) ? tx.items : [];
    const jsId = escapeHtml(escapeJsStr(tx.id));
    const ptUsed = (tx.payment === '楽天ペイ' && Number(tx.pointUsed) > 0) ? Number(tx.pointUsed) : 0;
    const ptBadge = ptUsed > 0 ? `<span class="badge mint">🎁 PT -${fmtYen(ptUsed)}</span>` : '';

    return `
      <div class="tx-item">
        <div class="tx-top">
          <div>
            <div class="tx-store">${escapeHtml(tx.store)}</div>
            <div class="tx-meta">
              <span>${escapeHtml(tx.date)}</span>
              <span class="badge">${escapeHtml(tx.category)}</span>
              <span class="badge pay">${escapeHtml(tx.payment)}</span>
              ${ptBadge}
              ${items.length > 0 ? `<button type="button" class="icon-btn" style="padding:1px 7px;font-size:10.5px;" onclick="toggleTxItems('${jsId}')">${isExp ? '▲ 閉じる' : `▼ 明細(${items.length}品)`}</button>` : ''}
            </div>
          </div>
          <div style="text-align:right;">
            <div class="tx-amount">${fmtYen(tx.amount)}</div>
            ${ptUsed > 0 ? `<div style="font-size:10px;color:var(--mint);font-weight:800;">実質引落 ${fmtYen(Math.max(0, tx.amount - ptUsed))}</div>` : ''}
            <div style="display:flex;gap:4px;justify-content:flex-end;margin-top:4px;">
              <button type="button" class="icon-btn" style="padding:2px 7px;font-size:10.5px;" onclick="openEditTxModal('${jsId}')">✏️ 編集</button>
              <button type="button" class="icon-btn" style="padding:2px 7px;font-size:10.5px;color:var(--red);" onclick="deleteTransaction('${jsId}')">🗑️</button>
            </div>
          </div>
        </div>
        ${isExp && items.length > 0 ? `
          <div class="tx-subitems">
            ${items.map(it => `
              <div class="subitem-line">
                <span>・${escapeHtml(it.name)} <span class="badge">${escapeHtml(it.subcat || it.category)}</span></span>
                <b>${fmtYen(it.price)}</b>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  if (sorted.length > 8) {
    html += `<button type="button" class="btn btn-soft btn-sm" style="width:100%;" onclick="toggleShowAllRecentTx()">
      ${showAllRecentTx ? '▲ 折りたたむ' : `▼ すべて表示する（全${sorted.length}件）`}
    </button>`;
  }

  box.innerHTML = html;
}

function toggleTxItems(id) {
  if (expandedTxIds.has(id)) expandedTxIds.delete(id);
  else expandedTxIds.add(id);
  renderRecentTransactions(calcMonthMetrics());
}

function toggleShowAllRecentTx() {
  showAllRecentTx = !showAllRecentTx;
  renderRecentTransactions(calcMonthMetrics());
}

function deleteTransaction(id) {
  const m = getMonthData();
  m.transactions = m.transactions.filter(t => t.id !== id);
  saveData();
  renderAll();
  showToast('🗑️ 支出履歴を削除したよっ');
}

function initManualForm() {
  populateSubcatDatalist();
  const dateEl = document.getElementById('manDate');
  if (dateEl && !dateEl.value) {
    dateEl.value = getTodayISO();
  }
  const container = document.getElementById('manualItemsContainer');
  if (container && container.children.length === 0) {
    addManualItemRow();
  }
  toggleManualPointRow();
  updateManualLiveTotal();
}

function setStoreChip(name) {
  document.getElementById('manStore').value = name;
  syncSubcatFromStoreInput();
}

function syncSubcatFromStoreInput() {
  const store = document.getElementById('manStore').value;
  if (!store) return;
  const rows = document.querySelectorAll('#manualItemsContainer .man-item-row');
  rows.forEach(row => {
    const nameInput = row.querySelector('.man-it-name');
    const catSel = row.querySelector('.man-it-cat');
    const subInput = row.querySelector('.man-it-sub');
    if (nameInput && !nameInput.value && store === '自販機') {
      nameInput.value = '自販機ドリンク';
      catSel.value = '食費、日用品';
      subInput.value = '自販機';
    }
  });
}

function addManualItemRow(preset = {}) {
  const container = document.getElementById('manualItemsContainer');
  const div = document.createElement('div');
  div.className = 'man-item-row';
  div.style.cssText = 'background:var(--card);border:1px solid var(--pink-200);border-radius:12px;padding:8px;margin-bottom:7px;';
  div.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 126px 32px;gap:5px;margin-bottom:5px;align-items:center;">
      <input type="text" class="input man-it-name" placeholder="商品名" value="${escapeHtml(preset.name || '')}" style="padding:7px 9px;font-size:13px;">
      <div style="display:flex;align-items:center;gap:3px;">
        <input type="text" inputmode="text" class="input man-it-price" placeholder="580-100" value="${preset.price || ''}" style="padding:7px 7px;font-size:13px;text-align:right;" oninput="updateManualLiveTotal()" onblur="applyPriceCalcToInput(this, 'manual')" onkeydown="if(event.key==='Enter'){event.preventDefault();applyPriceCalcToInput(this, 'manual');}">
        <button type="button" class="icon-btn" style="padding:6px 6px;font-size:12px;flex-shrink:0;" onclick="applyPriceCalcToInput(this.previousElementSibling, 'manual')" title="計算実行">＝</button>
      </div>
      <button type="button" class="icon-btn" style="padding:0;height:34px;justify-content:center;color:var(--red);" onclick="this.closest('.man-item-row').remove();updateManualLiveTotal();">✕</button>
    </div>
    <div class="form-row-2">
      <select class="select man-it-cat" style="padding:6px 8px;font-size:12px;">
        ${MAIN_CATEGORIES.map(c => `<option value="${c}" ${(preset.category || '食費、日用品') === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
      <input type="text" list="subcatDatalist" class="input man-it-sub" placeholder="細分類（タップで候補）" value="${escapeHtml(preset.subcat || '')}" style="padding:6px 8px;font-size:12px;">
    </div>
  `;
  container.appendChild(div);
  updateManualLiveTotal();
}

function saveManualTransaction() {
  const date = document.getElementById('manDate').value || getTodayISO();
  const payment = document.getElementById('manPay').value;
  const store = document.getElementById('manStore').value.trim() || 'お買い物';
  const memo = document.getElementById('manMemo').value.trim();

  const items = [];
  document.querySelectorAll('#manualItemsContainer .man-item-row').forEach(row => {
    const name = row.querySelector('.man-it-name').value.trim() || store;
    const priceInput = row.querySelector('.man-it-price');
    const price = evaluatePriceExpression(priceInput.value);
    const category = row.querySelector('.man-it-cat').value;
    const subcat = row.querySelector('.man-it-sub').value.trim() || guessSubcategory(name, store, category);
    if (price !== 0) {
      items.push({ name, price, category, subcat });
    }
  });

  if (items.length === 0) {
    showToast('⚠️ 金額を1つ以上入れてね〜');
    return;
  }

  const totalAmount = items.reduce((s, it) => s + it.price, 0);
  const rawPt = parseInt(document.getElementById('manPointUsed')?.value || '0', 10) || 0;
  const pointUsed = payment === '楽天ペイ' ? Math.min(totalAmount, Math.max(0, rawPt)) : 0;

  const targetMonth = date.slice(0, 7);
  if (!appData.months[targetMonth]) ensureMonthExists(targetMonth);
  appData.currentMonth = targetMonth;

  const newTx = {
    id: genUniqueId('tx'),
    date,
    store,
    amount: totalAmount,
    pointUsed,
    payment,
    category: items[0].category,
    memo,
    items
  };
  if (typeof learnFromTransactionObject === 'function') {
    learnFromTransactionObject(newTx);
  }
  appData.months[targetMonth].transactions.unshift(newTx);

  saveData();
  document.getElementById('manStore').value = '';
  document.getElementById('manMemo').value = '';
  if (document.getElementById('manPointUsed')) document.getElementById('manPointUsed').value = '';
  document.getElementById('manualItemsContainer').innerHTML = '';
  addManualItemRow();
  updateManualLiveTotal();

  renderAll();
  if (typeof setMashiroMoodAndSpeech === 'function') {
    if (pointUsed > 0) {
      const net = Math.max(0, totalAmount - pointUsed);
      setMashiroMoodAndSpeech('happy', `${store}での支出（${fmtYen(totalAmount)}・うちポイント ${fmtYen(pointUsed)}利用）を記録したよっ♡ チャージ残高からは ${fmtYen(net)} だけ引いておいたからねっ♪`);
    } else {
      setMashiroMoodAndSpeech('happy', `${store}での支出（${fmtYen(totalAmount)}）をしっかり記録したよっ♡ お疲れさまっ♪`);
    }
  }
  switchTab('home');
  showToast(`💖 ${store}（${fmtYen(totalAmount)}）を登録したよっ！`);
}

function openEditTxModal(txId) {
  const m = getMonthData();
  const tx = m.transactions.find(t => t.id === txId);
  if (!tx) return;
  document.getElementById('editTxId').value = tx.id;
  document.getElementById('editTxDate').value = tx.date;
  document.getElementById('editTxPay').value = tx.payment;
  document.getElementById('editTxPointUsed').value = tx.pointUsed || 0;
  document.getElementById('editTxStore').value = tx.store;
  document.getElementById('editTxMemo').value = tx.memo || '';
  toggleEditTxPointRow();

  const box = document.getElementById('editTxItemsContainer');
  box.innerHTML = '';
  const list = (Array.isArray(tx.items) && tx.items.length > 0)
    ? tx.items
    : [{ name: tx.store, price: tx.amount, category: tx.category, subcat: guessSubcategory(tx.store, tx.store, tx.category) }];
  list.forEach(it => addEditTxItemRow(it));
  updateEditTxLiveTotal();

  document.getElementById('editTxModal').classList.add('show');
}

function addEditTxItemRow(preset = {}) {
  const box = document.getElementById('editTxItemsContainer');
  const div = document.createElement('div');
  div.className = 'edit-it-row';
  div.style.cssText = 'background:var(--card);border:1px solid var(--pink-200);border-radius:12px;padding:8px;margin-bottom:6px;';
  div.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 120px 30px;gap:5px;margin-bottom:5px;align-items:center;">
      <input type="text" class="input ed-name" value="${escapeHtml(preset.name || '')}" placeholder="商品名" style="padding:6px 8px;font-size:12.5px;">
      <div style="display:flex;align-items:center;gap:3px;">
        <input type="text" inputmode="text" class="input ed-price" value="${preset.price || 0}" style="padding:6px 7px;font-size:12.5px;text-align:right;" oninput="updateEditTxLiveTotal()" onblur="applyPriceCalcToInput(this, 'edit')" onkeydown="if(event.key==='Enter'){event.preventDefault();applyPriceCalcToInput(this, 'edit');}">
        <button type="button" class="icon-btn" style="padding:5px 5px;font-size:11px;flex-shrink:0;" onclick="applyPriceCalcToInput(this.previousElementSibling, 'edit')" title="計算実行">＝</button>
      </div>
      <button type="button" class="icon-btn" style="padding:0;height:30px;justify-content:center;color:var(--red);" onclick="this.closest('.edit-it-row').remove();updateEditTxLiveTotal();">✕</button>
    </div>
    <div class="form-row-2">
      <select class="select ed-cat" style="padding:5px 7px;font-size:11.5px;">
        ${MAIN_CATEGORIES.map(c => `<option value="${c}" ${(preset.category || '食費、日用品') === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
      <input type="text" list="subcatDatalist" class="input ed-sub" value="${escapeHtml(preset.subcat || '')}" placeholder="細分類（候補選択可）" style="padding:5px 7px;font-size:11.5px;">
    </div>
  `;
  box.appendChild(div);
  updateEditTxLiveTotal();
}

function saveEditedTransaction() {
  const txId = document.getElementById('editTxId').value;
  const oldMonthKey = appData.currentMonth;
  const m = getMonthData();
  const tx = m.transactions.find(t => t.id === txId);
  if (!tx) return;

  const items = [];
  document.querySelectorAll('#editTxItemsContainer .edit-it-row').forEach(row => {
    const name = row.querySelector('.ed-name').value.trim() || '商品';
    const price = evaluatePriceExpression(row.querySelector('.ed-price').value);
    const category = row.querySelector('.ed-cat').value;
    const subcat = row.querySelector('.ed-sub').value.trim() || guessSubcategory(name, tx.store, category);
    if (price !== 0) items.push({ name, price, category, subcat });
  });

  if (items.length === 0) {
    showToast('⚠️ 明細を1行以上残してね〜');
    return;
  }

  const newDate = document.getElementById('editTxDate').value || tx.date;
  const newMonthKey = newDate.slice(0, 7);
  const newPayment = document.getElementById('editTxPay').value;
  const newTotal = items.reduce((s, it) => s + it.price, 0);
  const rawPt = parseInt(document.getElementById('editTxPointUsed')?.value || '0', 10) || 0;

  tx.date = newDate;
  tx.payment = newPayment;
  tx.pointUsed = newPayment === '楽天ペイ' ? Math.min(newTotal, Math.max(0, rawPt)) : 0;
  tx.store = document.getElementById('editTxStore').value.trim() || tx.store;
  tx.memo = document.getElementById('editTxMemo').value.trim();
  tx.items = items;
  tx.amount = newTotal;
  tx.category = items[0].category;

  // 日付の変更で「月」が変わった場合は、移動先の月の配列へ移す
  if (newMonthKey && newMonthKey !== oldMonthKey) {
    if (!appData.months[newMonthKey]) ensureMonthExists(newMonthKey);
    m.transactions = m.transactions.filter(t => t.id !== txId);
    appData.months[newMonthKey].transactions.unshift(tx);
    appData.currentMonth = newMonthKey;
  }

  if (typeof learnFromTransactionObject === 'function') {
    learnFromTransactionObject(tx);
  }

  saveData();
  closeModal('editTxModal');
  renderAll();
  showToast('💖 編集内容を保存したよっ！');
}

function renderFixedAndIncomeTab(m) {
  const raw = getMonthData();
  document.getElementById('incSalary').value = raw.income.salary || 0;
  document.getElementById('incBonus').value = raw.income.bonus || 0;
  document.getElementById('incOther').value = raw.income.other || 0;
  document.getElementById('savKiyo').value = raw.savings.kiyo || 0;
  document.getElementById('savNisa').value = raw.savings.nisa || 0;
  document.getElementById('fixedRakutenTarget').value = raw.rakutenTargetPool ?? 0;
  document.getElementById('fixedRakutenCarryover').value = raw.rakutenCarryover ?? 0;
  document.getElementById('fixedRakutenCharge').value = raw.rakutenCharge ?? 0;

  const subBox = document.getElementById('scheduledSubsList');
  const subs = [...(raw.scheduledSubs || [])].sort((a, b) =>
    (Number(a.day) || 99) - (Number(b.day) || 99) || String(a.name).localeCompare(String(b.name), 'ja'));
  const subTotal = subs.reduce((sum, x) => sum + (Number(x.amount) || 0), 0);
  const subPaid = subs.filter(x => x.paid);
  const subUnpaid = subs.filter(x => !x.paid);
  const subPaidTotal = subPaid.reduce((sum, x) => sum + (Number(x.amount) || 0), 0);
  const subUnpaidTotal = subTotal - subPaidTotal;
  const todayISO = typeof getTodayISO === 'function' ? getTodayISO() : '';
  const isCurrentMonth = todayISO.startsWith(appData.currentMonth);
  const todayDay = isCurrentMonth ? Number(todayISO.slice(8, 10)) : 1;
  const nextSub = subUnpaid.find(x => (Number(x.day) || 99) >= todayDay) || subUnpaid[0];
  const subSummary = subs.length ? `
    <div class="fixed-summary">
      <div class="fixed-summary-grid">
        <div><div class="lbl">合計（${subs.length}件）</div><div class="val">${fmtYen(subTotal)}</div></div>
        <div><div class="lbl">支払済（${subPaid.length}件）</div><div class="val paid">${fmtYen(subPaidTotal)}</div></div>
        <div><div class="lbl">未払い（${subUnpaid.length}件）</div><div class="val unpaid">${fmtYen(subUnpaidTotal)}</div></div>
      </div>
      <div class="fixed-summary-note">${nextSub ? `次の引き落とし：${nextSub.day}日 ${escapeHtml(nextSub.name)} ${fmtYen(nextSub.amount)}` : '✨ 全部支払済だよ'}</div>
    </div>` : '<div class="fixed-empty">引き落とし予定はまだないよ</div>';
  subBox.innerHTML = subSummary + subs.map(s => {
    const jsId = escapeHtml(escapeJsStr(s.id));
    return `
      <div class="fixed-row ${s.paid ? 'is-paid' : ''}">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <input type="checkbox" class="fixed-check" ${s.paid ? 'checked' : ''} onchange="toggleScheduledSubPaid('${jsId}', this.checked)">
          <div style="min-width:0;">
            <div style="font-weight:800;font-size:13.5px;${s.paid ? 'text-decoration:line-through;opacity:0.6;' : ''}">${escapeHtml(s.name)}<span class="fixed-status-badge ${s.paid ? 'paid' : 'unpaid'}">${s.paid ? '支払済' : '未払い'}</span></div>
            <div style="font-size:11px;color:var(--text-sub);">毎月${s.day}日 ／ ${escapeHtml(s.payment)} ／ ${escapeHtml(s.category)}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
          <button type="button" class="mini-action-btn" style="${s.autoRecord ? 'background:var(--pink-500);color:#fff;border-color:var(--pink-500);' : ''}" onclick="toggleScheduledSubAuto('${jsId}')" title="引き落とし日経過後に自動計上">
            ⚡自動${s.autoRecord ? 'ON' : 'OFF'}
          </button>
          <span style="font-weight:800;font-size:13px;color:var(--pink-600);">${fmtYen(s.amount)}</span>
          <button type="button" class="mini-action-btn del" onclick="deleteScheduledSub('${jsId}')">🗑️</button>
        </div>
      </div>
    `;
  }).join('');

  const fixBox = document.getElementById('fixedCostList');
  const totalFixedCount = raw.fixedCosts.length;
  const fixedBudgetTotal = raw.fixedCosts.reduce((sum, f) => sum + (Number(f.budget) || 0), 0);
  const fixedEffectiveTotal = raw.fixedCosts.reduce((sum, f) => sum + getFixedEffectiveAmount(f), 0);
  const fixedPaidItems = raw.fixedCosts.filter(f => f.paid);
  const fixedUnpaidItems = raw.fixedCosts.filter(f => !f.paid);
  const fixedPaidTotal = fixedPaidItems.reduce((sum, f) => sum + getFixedEffectiveAmount(f), 0);
  const fixedUnpaidTotal = fixedEffectiveTotal - fixedPaidTotal;
  const fixedPaidPct = fixedEffectiveTotal > 0 ? Math.min(100, Math.round(fixedPaidTotal / fixedEffectiveTotal * 100)) : 0;
  const fixedDiffTotal = fixedEffectiveTotal - fixedBudgetTotal;
  const fixedSummary = totalFixedCount ? `
    <div class="fixed-summary">
      <div class="fixed-summary-grid">
        <div><div class="lbl">合計（${totalFixedCount}件）</div><div class="val">${fmtYen(fixedEffectiveTotal)}</div></div>
        <div><div class="lbl">支払済（${fixedPaidItems.length}件）</div><div class="val paid">${fmtYen(fixedPaidTotal)}</div></div>
        <div><div class="lbl">未払い（${fixedUnpaidItems.length}件）</div><div class="val unpaid">${fmtYen(fixedUnpaidTotal)}</div></div>
      </div>
      <div class="fixed-progress"><div class="fixed-progress-fill" style="width:${fixedPaidPct}%"></div></div>
      <div class="fixed-summary-note">支払済 ${fixedPaidPct}% ／ 予算合計 ${fmtYen(fixedBudgetTotal)}${fixedDiffTotal !== 0 ? `（予算より${fixedDiffTotal > 0 ? '+' : ''}${fmtYen(fixedDiffTotal)}）` : ''}</div>
    </div>` : '<div class="fixed-empty">固定費はまだないよ</div>';
  fixBox.innerHTML = fixedSummary + raw.fixedCosts.map((f, idx) => {
    const jsId = escapeHtml(escapeJsStr(f.id));
    const effective = getFixedEffectiveAmount(f);
    const diff = effective - (Number(f.budget) || 0);
    return `
      <div class="fixed-row ${f.paid ? 'is-paid' : ''}">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <input type="checkbox" class="fixed-check" ${f.paid ? 'checked' : ''} onchange="toggleFixedPaid('${jsId}', this.checked)">
          <div style="min-width:0;">
            <div style="font-weight:800;font-size:13.5px;${f.paid ? 'color:var(--pink-600);' : ''}">${escapeHtml(f.name)}<span class="fixed-status-badge ${f.paid ? 'paid' : 'unpaid'}">${f.paid ? '支払済' : '未払い'}</span></div>
            ${diff !== 0 ? `<div class="fixed-diff ${diff > 0 ? 'over' : 'under'}">予算より${diff > 0 ? '+' : ''}${fmtYen(diff)}</div>` : ''}
            <div class="fixed-actions-row">
              ${idx > 0 ? `<button type="button" class="mini-action-btn" onclick="moveFixedCostItem(${idx}, -1)" title="上へ">↑</button>` : ''}
              ${idx < totalFixedCount - 1 ? `<button type="button" class="mini-action-btn" onclick="moveFixedCostItem(${idx}, 1)" title="下へ">↓</button>` : ''}
              <button type="button" class="mini-action-btn del" onclick="deleteFixedCostItem('${jsId}')" title="削除">🗑️ 削除</button>
            </div>
          </div>
        </div>
        <div class="fixed-num-col">
          <div class="fixed-num-pair">
            <span class="fixed-mini-label">予算</span>
            <input type="number" inputmode="numeric" class="input" style="width:90px;padding:5px 7px;font-size:12.5px;text-align:right;" value="${f.budget}" onchange="updateFixedAmount('${jsId}', 'budget', this.value)">
          </div>
          <div class="fixed-num-pair">
            <span class="fixed-mini-label actual-lbl">実際</span>
            <input type="number" inputmode="numeric" class="input" style="width:90px;padding:5px 7px;font-size:12.5px;text-align:right;" placeholder="予算同額" value="${f.actual !== null && f.actual !== undefined ? f.actual : ''}" onchange="updateFixedAmount('${jsId}', 'actual', this.value)">
          </div>
        </div>
      </div>
    `;
  }).join('');
}
function saveIncomeSavings() {
  const raw = getMonthData();
  raw.income.salary = Number(document.getElementById('incSalary').value) || 0;
  raw.income.bonus = Number(document.getElementById('incBonus').value) || 0;
  raw.income.other = Number(document.getElementById('incOther').value) || 0;
  raw.savings.kiyo = Number(document.getElementById('savKiyo').value) || 0;
  raw.savings.nisa = Number(document.getElementById('savNisa').value) || 0;
  saveData();
  const m = calcMonthMetrics();
  if (m) renderHomeKPIs(m);
  showToast('💖 収入・貯蓄設定を保存したよっ！');
}

function toggleFixedPaid(id, checked) {
  const raw = getMonthData();
  const f = raw.fixedCosts.find(x => x.id === id);
  if (f) f.paid = checked;
  saveData();
  const m = calcMonthMetrics();
  if (m) {
    renderHomeKPIs(m);
    renderFixedAndIncomeTab(m);
  }
}

function updateFixedAmount(id, field, val) {
  const raw = getMonthData();
  const f = raw.fixedCosts.find(x => x.id === id);
  if (!f) return;
  if (field === 'budget') {
    f.budget = Number(val) || 0;
  } else {
    f.actual = val === '' ? null : (Number(val) || 0);
  }
  saveData();
  const m = calcMonthMetrics();
  if (m) renderHomeKPIs(m);
}

function moveFixedCostItem(index, dir) {
  const list = getMonthData().fixedCosts;
  const targetIdx = index + dir;
  if (targetIdx < 0 || targetIdx >= list.length) return;
  const temp = list[index];
  list[index] = list[targetIdx];
  list[targetIdx] = temp;
  saveData();
  renderFixedAndIncomeTab(calcMonthMetrics());
}

function deleteFixedCostItem(id) {
  const raw = getMonthData();
  const target = raw.fixedCosts.find(f => f.id === id);
  if (!target) return;
  raw.fixedCosts = raw.fixedCosts.filter(f => f.id !== id);
  saveData();
  const m = calcMonthMetrics();
  if (m) {
    renderHomeKPIs(m);
    renderFixedAndIncomeTab(m);
  }
  showToast(`🗑️ 固定費「${target.name}」を削除したよっ`);
}

function openAddFixedModal() {
  document.getElementById('newFixedName').value = '';
  document.getElementById('newFixedBudget').value = '';
  document.getElementById('newFixedActual').value = '';
  document.getElementById('addFixedModal').classList.add('show');
}

function addFixedCostItem() {
  const name = document.getElementById('newFixedName').value.trim();
  const budget = Number(document.getElementById('newFixedBudget').value) || 0;
  const actRaw = document.getElementById('newFixedActual').value;
  const actual = actRaw === '' ? null : (Number(actRaw) || 0);
  if (!name) return;
  getMonthData().fixedCosts.push({ id: genUniqueId('f'), name, budget, actual, paid: false });
  saveData();
  closeModal('addFixedModal');
  const m = calcMonthMetrics();
  if (m) {
    renderHomeKPIs(m);
    renderFixedAndIncomeTab(m);
  }
  showToast(`🏠 固定費「${name}」を追加したよっ！`);
}

function openAddSubModal() {
  document.getElementById('newSubName').value = '';
  document.getElementById('newSubAmount').value = '';
  const autoChk = document.getElementById('newSubAutoRecord');
  if (autoChk) autoChk.checked = true;
  document.getElementById('addSubModal').classList.add('show');
}

function addScheduledSub() {
  const name = document.getElementById('newSubName').value.trim();
  const day = Math.min(31, Math.max(1, Number(document.getElementById('newSubDay').value) || 1));
  const amount = Number(document.getElementById('newSubAmount').value) || 0;
  const payment = document.getElementById('newSubPay').value;
  const category = document.getElementById('newSubCat').value;
  const autoRecord = Boolean(document.getElementById('newSubAutoRecord')?.checked);
  if (!name || amount <= 0) return;
  getMonthData().scheduledSubs.push({
    id: genUniqueId('sub'),
    name, day, amount, payment, category,
    subcat: 'サブスク・アプリ',
    paid: false,
    autoRecord
  });
  processAutoScheduledSubs();
  saveData();
  closeModal('addSubModal');
  renderAll();
  showToast(`📅 定期予定「${name}」を追加したよっ♡`);
}

function toggleScheduledSubAuto(id) {
  const sub = (getMonthData().scheduledSubs || []).find(s => s.id === id);
  if (!sub) return;
  sub.autoRecord = !sub.autoRecord;
  if (sub.autoRecord) {
    processAutoScheduledSubs();
  }
  saveData();
  renderAll();
  showToast(sub.autoRecord ? `⚡「${sub.name}」の自動計上をONにしたよっ！` : `「${sub.name}」の自動計上をOFFにしたよっ`);
}

function toggleScheduledSubPaid(id, checked) {
  const sub = (getMonthData().scheduledSubs || []).find(s => s.id === id);
  if (!sub) return;
  if (checked && !sub.paid) {
    markScheduledSubPaid(id);
  } else {
    sub.paid = checked;
    saveData();
    renderAll();
  }
}

function deleteScheduledSub(id) {
  const raw = getMonthData();
  raw.scheduledSubs = (raw.scheduledSubs || []).filter(s => s.id !== id);
  saveData();
  renderAll();
}

function openBudgetEditModal() {
  const m = getMonthData();
  document.getElementById('budgetEditFields').innerHTML = MAIN_CATEGORIES.map(cat => `
    <div class="form-group">
      <label class="form-label">${escapeHtml(cat)}（円）</label>
      <input type="number" inputmode="numeric" class="input budget-edit-inp" data-cat="${escapeHtml(cat)}" value="${m.variableBudgets[cat] || 0}">
    </div>
  `).join('');
  document.getElementById('budgetModal').classList.add('show');
}

function saveVariableBudgets() {
  const m = getMonthData();
  document.querySelectorAll('.budget-edit-inp').forEach(inp => {
    m.variableBudgets[inp.dataset.cat] = Math.max(0, Number(inp.value) || 0);
  });
  saveData();
  closeModal('budgetModal');
  const metrics = calcMonthMetrics();
  if (metrics) {
    renderHomeKPIs(metrics);
    renderBudgetProgress(metrics);
  }
  showToast('🎯 変動費予算を更新したよっ！');
}

function setExpenseBreakdownTab(tab) {
  expenseBreakdownTab = tab;
  openExpenseBreakdownModal(true);
}


function openRemainingDetailModal() {
  const m = calcMonthMetrics();
  const over = m.isActualOverProjected;
  const html = `
    <div style="font-size:14px;line-height:2;">
      <div style="font-weight:800;font-size:16px;margin-bottom:8px;">残り使えるお金の計算</div>
      <div>通常収入：${fmtYen(m.regularIncomeTotal)}</div>
      <div>予算合計（見込み支出）：${fmtYen(m.totalExpenseProjected)}</div>
      <div>実際の支出（確定済＋未払い）：${fmtYen(m.totalExpenseConfirmed + m.fixedUnpaidTotal + m.scheduledSubsUnpaidTotal)}</div>
      <hr style="margin:10px 0;">
      ${over
        ? `<div style="font-weight:800;color:var(--red);">実際の支出が予算合計を上回っているため</div><div>通常収入 ${fmtYen(m.regularIncomeTotal)} − 実際の支出 ${fmtYen(m.totalExpenseConfirmed + m.fixedUnpaidTotal + m.scheduledSubsUnpaidTotal)} ＝ <b>${fmtYen(m.remainingTotal)}</b></div>`
        : `<div style="font-weight:800;color:var(--mint);">予算の範囲内のため</div><div>通常収入 ${fmtYen(m.regularIncomeTotal)} − 予算合計 ${fmtYen(m.totalExpenseProjected)} ＝ <b>${fmtYen(m.remainingTotal)}</b></div>`}
      <div style="margin-top:8px;font-size:12px;opacity:0.85;">通常収入 − 確定済支出（未払いを引く前）：${fmtYen(m.realCashRemaining)}${m.bonusAmount>0?`<br>※賞与 ${fmtYen(m.bonusAmount)} は別枠保管`:''}</div>
    </div>`;
  let modal=document.getElementById('remainingDetailModal');
  if(!modal){document.body.insertAdjacentHTML('beforeend',`<div id="remainingDetailModal" class="overlay" onclick="closeModalOnBg(event,'remainingDetailModal')"><div class="modal" style="max-width:480px;"><div id="remainingDetailBody"></div><button class="btn btn-primary" style="margin-top:8px;" onclick="closeModal('remainingDetailModal')">閉じる</button></div></div>`);modal=document.getElementById('remainingDetailModal');}
  document.getElementById('remainingDetailBody').innerHTML=html;
  modal.classList.add('show');
}

function openExpenseBreakdownModal(keepOpen = false) {
  if (!keepOpen) {
    expenseBreakdownTab = 'confirmed';
  }
  const m = calcMonthMetrics();
  const paidFixed = m.fixedCosts.filter(f => f.paid);
  const unpaidFixed = m.fixedCosts.filter(f => !f.paid);

  const confirmedByCat = {};
  MAIN_CATEGORIES.forEach(c => { confirmedByCat[c] = 0; });
  m.transactions.forEach(t => {
    if (Array.isArray(t.items) && t.items.length > 0) {
      t.items.forEach(it => {
        const c = MAIN_CATEGORIES.includes(it.category) ? it.category : t.category;
        confirmedByCat[c] = (confirmedByCat[c] || 0) + (Number(it.price) || 0);
      });
    } else {
      const c = MAIN_CATEGORIES.includes(t.category) ? t.category : 'その他';
      confirmedByCat[c] = (confirmedByCat[c] || 0) + (Number(t.amount) || 0);
    }
  });

  const isConfirmedTab = expenseBreakdownTab === 'confirmed';

  const unpaidTotal = m.fixedUnpaidTotal + m.scheduledSubsUnpaidTotal;
  const unpaidDetailHtml = `
    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>🏠 未払固定費（${unpaidFixed.length}件）</span><span>${fmtYen(m.fixedUnpaidTotal)}</span></div>
      ${unpaidFixed.length === 0 ? '<div style="font-size:12px;color:var(--mint);font-weight:700;">✨ 未払いの固定費はありません</div>' : unpaidFixed.map(f => `
        <div class="breakdown-row">
          <span>🏠 ${escapeHtml(f.name)}</span>
          <b>${fmtYen(getFixedEffectiveAmount(f))}</b>
        </div>
      `).join('')}
    </div>

    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>📅 未払サブスク予定（${m.upcomingSubs.length}件）</span><span>${fmtYen(m.scheduledSubsUnpaidTotal)}</span></div>
      ${m.upcomingSubs.length === 0 ? '<div style="font-size:12px;color:var(--mint);font-weight:700;">✨ 未引き落としのサブスク予定はありません</div>' : m.upcomingSubs.map(s => `
        <div class="breakdown-row">
          <span>📅 毎月${s.day}日 ${escapeHtml(s.name)}</span>
          <b>${fmtYen(s.amount)}</b>
        </div>
      `).join('')}
    </div>
  `;

  const confirmedDetailHtml = `
    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>🧾 確定済＋未払いの合計</span><span>${fmtYen(m.totalExpenseConfirmed + unpaidTotal)}</span></div>
      <div class="breakdown-row"><span>確定済の支出合計</span><b>${fmtYen(m.totalExpenseConfirmed)}</b></div>
      <div class="breakdown-row"><span>未払いの支出合計</span><b>${fmtYen(unpaidTotal)}</b></div>
    </div>
    ${unpaidDetailHtml}
    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>✅ 確定済：固定費（支払済 ${paidFixed.length}件）</span><span>${fmtYen(m.fixedPaidTotal)}</span></div>
      ${paidFixed.length === 0 ? '<div style="font-size:12px;color:var(--text-sub);">まだ支払済チェックの固定費はありません</div>' : paidFixed.map(f => `
        <div class="breakdown-row">
          <span>✅ ${escapeHtml(f.name)}</span>
          <b>${fmtYen(getFixedEffectiveAmount(f))}</b>
        </div>
      `).join('')}
    </div>

    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>✅ 確定済：変動費（ジャンル別）</span><span>${fmtYen(m.varSpentConfirmed)}</span></div>
      ${MAIN_CATEGORIES.map(c => `
        <div class="breakdown-row">
          <span>${escapeHtml(c)}</span>
          <b>${fmtYen(confirmedByCat[c] || 0)}</b>
        </div>
      `).join('')}
    </div>
  `;

  const projectedDetailHtml = `
    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>📅 見込み固定費</span><span>${fmtYen(m.fixedEffectiveTotal)}</span></div>
      ${m.fixedCosts.map(f => `
        <div class="breakdown-row">
          <span>${escapeHtml(f.name)}</span>
          <b>${fmtYen(getFixedEffectiveAmount(f))}</b>
        </div>
      `).join('')}
    </div>

    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>🎯 見込み変動費（予算）</span><span>${fmtYen(m.varBudgetTotal)}</span></div>
      ${MAIN_CATEGORIES.map(c => `
        <div class="breakdown-row">
          <span>${escapeHtml(c)}</span>
          <b>${fmtYen(Number(m.variableBudgets[c]) || 0)}</b>
        </div>
      `).join('')}
    </div>
  `;

  document.getElementById('expenseBreakdownContent').innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
      <div onclick="setExpenseBreakdownTab('confirmed')" style="cursor:pointer;background:${isConfirmedTab ? 'var(--pink-50)' : 'var(--card)'};border:1.5px solid ${isConfirmedTab ? 'var(--pink-400)' : 'var(--border)'};border-radius:14px;padding:10px;">
        <div style="font-size:11px;font-weight:800;color:${isConfirmedTab ? 'var(--pink-600)' : 'var(--text-sub)'};">✅ 確定済の支出合計${isConfirmedTab ? '（表示中）' : ' ▸'}</div>
        <div style="font-size:18px;font-weight:800;color:${isConfirmedTab ? 'var(--pink-600)' : 'var(--text)'};margin-top:2px;">${fmtYen(m.totalExpenseConfirmed)}</div>
      </div>
      <div onclick="setExpenseBreakdownTab('projected')" style="cursor:pointer;background:${!isConfirmedTab ? 'var(--pink-50)' : 'var(--card)'};border:1.5px solid ${!isConfirmedTab ? 'var(--pink-400)' : 'var(--border)'};border-radius:14px;padding:10px;">
        <div style="font-size:11px;font-weight:800;color:${!isConfirmedTab ? 'var(--pink-600)' : 'var(--text-sub)'};">📅 見込合計${!isConfirmedTab ? '（表示中）' : ' ▸'}</div>
        <div style="font-size:16px;font-weight:800;color:${!isConfirmedTab ? 'var(--pink-600)' : 'var(--text)'};margin-top:2px;">${fmtYen(m.totalExpenseProjected)}</div>
        <div style="font-size:10px;color:var(--text-sub);">うち今後見込 ＋${fmtYen(m.futureProjectedExpense)}</div>
      </div>
    </div>
    ${isConfirmedTab ? confirmedDetailHtml : projectedDetailHtml}
  `;
  if (!keepOpen) {
    document.getElementById('expenseBreakdownModal').classList.add('show');
  }
}

function openRakutenDetailModal() {
  const m = calcMonthMetrics();
  const rakutenTxs = [...m.transactions]
    .filter(t => t.payment === '楽天ペイ')
    .sort((a, b) => b.date.localeCompare(a.date));
  const unpaidRakutenSubs = m.upcomingSubs.filter(s => s.payment === '楽天ペイ');

  document.getElementById('rakutenDetailContent').innerHTML = `
    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>💰 楽天ペイ残高の計算内訳</span><span>枠 ${fmtYen(m.rakutenAvailable)}</span></div>
      <div class="breakdown-row"><span>🔄 前月からの繰越額</span><b>${fmtYen(m.rakutenCarryover)}</b></div>
      <div class="breakdown-row"><span>⚡ 今月のクレカチャージ額</span><b>＋ ${fmtYen(m.rakutenCharge)}</b></div>
      <div class="breakdown-row"><span>🛍️ 実質チャージ利用（${rakutenTxs.length}件）</span><b style="color:var(--red);">− ${fmtYen(m.rakutenSpentConfirmed)}</b></div>
      ${m.rakutenPointUsedTotal > 0 ? `
        <div class="breakdown-row"><span>🎁 うち楽天ポイント利用節約額</span><b style="color:var(--mint);">＋ ${fmtYen(m.rakutenPointUsedTotal)} お得！</b></div>
      ` : ''}
      <div class="breakdown-row" style="border-top:1.5px solid var(--pink-200);padding-top:6px;margin-top:4px;">
        <span style="font-weight:800;color:var(--pink-600);">📱 現在の実質残高</span>
        <b style="font-size:15px;color:${m.rakutenBalance < 0 ? 'var(--red)' : 'var(--pink-600)'};">${fmtYen(m.rakutenBalance)}</b>
      </div>
    </div>

    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>🧾 今月の楽天ペイ利用履歴（${rakutenTxs.length}件）</span><span>実質 ${fmtYen(m.rakutenSpentConfirmed)}</span></div>
      ${rakutenTxs.length === 0 ? '<div style="font-size:12px;color:var(--text-sub);padding:6px 0;">まだ今月の楽天ペイ利用記録はありません</div>' : rakutenTxs.map(t => {
        const pt = Math.min(Number(t.amount) || 0, Math.max(0, Number(t.pointUsed) || 0));
        const net = Math.max(0, (Number(t.amount) || 0) - pt);
        return `
          <div class="breakdown-row" style="align-items:flex-start;">
            <div>
              <div style="font-weight:700;">${escapeHtml(t.date)} ${escapeHtml(t.store)}</div>
              <div style="font-size:10.5px;color:var(--text-sub);">
                ${escapeHtml(t.category)}${Array.isArray(t.items) && t.items.length > 0 ? `（${t.items.map(i => escapeHtml(i.name)).join('・')}）` : ''}
                ${pt > 0 ? `<span style="color:var(--mint);font-weight:800;"> ／ 🎁PT -${fmtYen(pt)}</span>` : ''}
              </div>
            </div>
            <div style="text-align:right;">
              <b>${fmtYen(net)}</b>
              ${pt > 0 ? `<div style="font-size:10px;color:var(--text-sub);">総額 ${fmtYen(t.amount)}</div>` : ''}
            </div>
          </div>
        `;
      }).join('')}
    </div>

    ${unpaidRakutenSubs.length > 0 ? `
      <div class="breakdown-section">
        <div class="breakdown-sec-head"><span>⏳ 今後の楽天ペイ引き落とし予定</span><span>${fmtYen(unpaidRakutenSubs.reduce((s, x) => s + Number(x.amount || 0), 0))}</span></div>
        ${unpaidRakutenSubs.map(s => `
          <div class="breakdown-row">
            <span>毎月${s.day}日 ${escapeHtml(s.name)}</span>
            <b>${fmtYen(s.amount)}</b>
          </div>
        `).join('')}
      </div>
    ` : ''}
  `;
  const modal = document.getElementById('rakutenDetailModal');
  if (modal) modal.classList.add('show');
}

function openCreditCardDetailModal() {
  const m = calcMonthMetrics();
  const cardTxs = [...m.transactions]
    .filter(t => t.payment === 'クレジット')
    .sort((a, b) => b.date.localeCompare(a.date));
  const unpaidCardSubs = [...m.upcomingSubs]
    .filter(s => s.payment === 'クレジット')
    .sort((a, b) => Number(b.day) - Number(a.day));

  // クレカ払い対象の固定費（0円の項目は明細表示から除外）
  const cardFixedPaid = (m.fixedCosts || []).filter(f => f.paid && isCardFixedItem(f) && getFixedEffectiveAmount(f) > 0);
  const cardFixedUnpaid = (m.fixedCosts || []).filter(f => !f.paid && isCardFixedItem(f) && getFixedEffectiveAmount(f) > 0);
  const nisaAmt = Number(m.nisaCardAmount) || 0;

  const hasCharge = m.rakutenCharge > 0;
  const hasNisa = nisaAmt > 0;
  const confirmedCount = cardTxs.length + (hasCharge ? 1 : 0) + (hasNisa ? 1 : 0) + cardFixedPaid.length;
  const unpaidCount = unpaidCardSubs.length + cardFixedUnpaid.length;

  document.getElementById('creditCardDetailContent').innerHTML = `
    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>✅ 確定済クレカ利用（${confirmedCount}件）</span><span>${fmtYen(m.creditConfirmed)}</span></div>
      ${hasCharge ? `
        <div class="breakdown-row" style="background:var(--card);border-radius:8px;padding:4px 6px;margin-bottom:4px;">
          <span style="font-weight:700;color:var(--pink-600);">⚡ 楽天ペイ クレカチャージ分</span>
          <b style="color:var(--pink-600);">${fmtYen(m.rakutenCharge)}</b>
        </div>
      ` : ''}
      ${hasNisa ? `
        <div class="breakdown-row" style="background:var(--card);border-radius:8px;padding:4px 6px;margin-bottom:4px;">
          <span style="font-weight:700;color:var(--mint);">🏦 NISA クレカ積立</span>
          <b style="color:var(--mint);">${fmtYen(nisaAmt)}</b>
        </div>
      ` : ''}
      ${cardFixedPaid.map(f => `
        <div class="breakdown-row" style="background:var(--card);border-radius:8px;padding:4px 6px;margin-bottom:4px;">
          <span style="font-weight:700;color:var(--blue);">📱 固定費（支払済）：${escapeHtml(f.name)}</span>
          <b style="color:var(--blue);">${fmtYen(getFixedEffectiveAmount(f))}</b>
        </div>
      `).join('')}
      ${confirmedCount === 0 ? '<div style="font-size:12px;color:var(--text-sub);">まだ利用記録がありません</div>' : cardTxs.map(t => `
        <div class="breakdown-row">
          <span>${escapeHtml(t.date)} ${escapeHtml(t.store)}</span>
          <b>${fmtYen(t.amount)}</b>
        </div>
      `).join('')}
    </div>
    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>⏳ 今後の引き落とし予定（${unpaidCount}件）</span><span>${fmtYen(m.creditProjected - m.creditConfirmed)}</span></div>
      ${unpaidCount === 0 ? '<div style="font-size:12px;color:var(--text-sub);">未引き落としの予定はありません</div>' : `
        ${cardFixedUnpaid.map(f => `
          <div class="breakdown-row">
            <span>📱 固定費予定：${escapeHtml(f.name)}</span>
            <b>${fmtYen(getFixedEffectiveAmount(f))}</b>
          </div>
        `).join('')}
        ${unpaidCardSubs.map(s => `
          <div class="breakdown-row">
            <span>毎月${s.day}日 ${escapeHtml(s.name)}</span>
            <b>${fmtYen(s.amount)}</b>
          </div>
        `).join('')}
      `}
    </div>
    <div style="text-align:right;font-size:16px;font-weight:800;color:var(--blue);">
      クレカ請求見込合計：${fmtYen(m.creditProjected)}
    </div>
  `;
  document.getElementById('creditCardDetailModal').classList.add('show');
}

function openCardReconcileFromHome() {
  switchTab('analytics');
  switchAnalyticsView('card');
}

function openAliasModal() {
  renderAliasManageList();
  document.getElementById('aliasModal').classList.add('show');
}

function renderAliasManageList() {
  const list = appData.cardAliases || [];
  document.getElementById('aliasManageList').innerHTML = list.map(a => `
    <div class="tx-item" style="padding:7px 10px;">
      <div class="tx-top">
        <div>
          <b>${escapeHtml(a.label)}</b> <span class="badge">${escapeHtml(a.category)}</span>
          <div style="font-size:11px;color:var(--text-sub);margin-top:2px;">${(a.keywords || []).map(escapeHtml).join(', ')}</div>
        </div>
        <button type="button" class="icon-btn" style="padding:3px 7px;font-size:11px;color:var(--red);" onclick="deleteCardAlias('${escapeHtml(escapeJsStr(a.id))}')">🗑️</button>
      </div>
    </div>
  `).join('');
}

function addCardAliasRule() {
  const label = document.getElementById('newAliasLabel').value.trim();
  const category = document.getElementById('newAliasCat').value;
  const kws = document.getElementById('newAliasKeywords').value.split(/[,、]/).map(s => s.trim()).filter(Boolean);
  if (!label || kws.length === 0) return;
  appData.cardAliases.push({ id: genUniqueId('al'), label, category, keywords: kws });
  saveData();
  document.getElementById('newAliasLabel').value = '';
  document.getElementById('newAliasKeywords').value = '';
  renderAliasManageList();
  runCardReconciliation();
  showToast(`🏷️ 別名ルール「${label}」を追加したよっ！`);
}

function deleteCardAlias(id) {
  appData.cardAliases = (appData.cardAliases || []).filter(a => a.id !== id);
  saveData();
  renderAliasManageList();
  runCardReconciliation();
}

function renderAnalyticsAll() {
  const m = calcMonthMetrics();
  if (!m) return;
  renderBreakdownView(m);
  drawDailyBarChart(m);
  renderExpenseCalendar(m);
  renderMonthlyTrendView();
  renderStoreRanking(m);
  renderItemDictionary();
  renderPastMonthList();
}

function setBreakdownViewMode(mode) {
  currentBreakdownMode = mode;
  currentBreakdownFilter = 'ALL';
  document.getElementById('bkModeMacroBtn').classList.toggle('active', mode === 'macro');
  document.getElementById('bkModeDetailBtn').classList.toggle('active', mode === 'detail');
  renderBreakdownView(calcMonthMetrics());
}

function setBreakdownFilter(macro) {
  currentBreakdownFilter = macro;
  renderBreakdownView(calcMonthMetrics());
}

function renderBreakdownView(m) {
  const filterRow = document.getElementById('bkFilterRow');
  const filterChips = document.getElementById('bkFilterChips');

  if (filterRow && filterChips) {
    if (currentBreakdownMode === 'detail') {
      filterRow.style.display = 'block';
      const macros = ['ALL', ...CATEGORY_HIERARCHY.map(g => g.macro)];
      filterChips.innerHTML = macros.map(mac => {
        const meta = CATEGORY_HIERARCHY.find(g => g.macro === mac);
        const label = mac === 'ALL' ? 'すべて' : `${meta.icon} ${mac}`;
        return `<button type="button" class="chip ${currentBreakdownFilter === mac ? 'active' : ''}" style="padding:3px 9px;font-size:11px;" onclick="setBreakdownFilter('${escapeHtml(escapeJsStr(mac))}')">${escapeHtml(label)}</button>`;
      }).join('');
    } else {
      filterRow.style.display = 'none';
    }
  }

  const totals = {};
  m.transactions.forEach(t => {
    const items = (Array.isArray(t.items) && t.items.length > 0)
      ? t.items
      : [{ name: t.store, price: t.amount, category: t.category, subcat: guessSubcategory(t.store, t.store, t.category) }];
    items.forEach(it => {
      const sub = it.subcat || guessSubcategory(it.name, t.store, it.category || t.category);
      const macro = getMacroForSubcat(sub, it.category || t.category);
      if (currentBreakdownMode === 'detail' && currentBreakdownFilter !== 'ALL' && macro !== currentBreakdownFilter) {
        return;
      }
      const key = currentBreakdownMode === 'macro' ? macro : sub;
      totals[key] = (totals[key] || 0) + (Number(it.price) || 0);
    });
  });

  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const sum = entries.reduce((s, [, v]) => s + v, 0);
  const box = document.getElementById('subcatBreakdownContainer');

  if (entries.length === 0) {
    box.innerHTML = `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:14px;">該当する支出データがありません</div>`;
    return;
  }

  box.innerHTML = entries.map(([label, val]) => {
    const pct = sum > 0 ? Math.round((val / sum) * 100) : 0;
    return `
      <div class="budget-row">
        <div class="budget-head">
          <span>${escapeHtml(label)}</span>
          <span class="budget-nums"><b>${fmtYen(val)}</b>（${pct}%）</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${pct}%;"></div>
        </div>
      </div>
    `;
  }).join('');
}

function drawDailyBarChart(m) {
  const canvas = document.getElementById('dailyChart');
  if (!canvas) return;
  const w = 360;
  const h = 230;
  const ctx = setupHiDPICanvas(canvas, w, h);
  ctx.clearRect(0, 0, w, h);

  const isStealth = Boolean(appData && appData.stealthMode);
  const barActiveColor = isStealth ? '#334155' : '#f2448b';
  const barEmptyColor = isStealth ? '#e2e8f0' : '#ffe0ec';

  const dayMap = {};
  for (let d = 1; d <= m.daysInMonth; d++) dayMap[d] = 0;
  m.transactions.forEach(t => {
    const d = Number(t.date.split('-')[2]);
    if (dayMap[d] !== undefined) dayMap[d] += Number(t.amount) || 0;
  });

  const vals = Object.values(dayMap);
  const maxVal = Math.max(3000, ...vals);
  const padL = 42, padR = 10, padT = 16, padB = 24;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;

  ctx.strokeStyle = isStealth ? '#cbd5e1' : '#ffd6e6';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT + chartH);
  ctx.lineTo(w - padR, padT + chartH);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(fmtYen(maxVal), padL - 4, padT + 8);
  ctx.fillText('¥0', padL - 4, padT + chartH);
  ctx.textAlign = 'left';

  const barW = Math.max(4, (chartW / m.daysInMonth) - 2);
  vals.forEach((v, i) => {
    const x = padL + i * (chartW / m.daysInMonth) + 1;
    const bh = (v / maxVal) * chartH;
    const y = padT + chartH - bh;
    ctx.fillStyle = v > 0 ? barActiveColor : barEmptyColor;
    ctx.fillRect(x, y, barW, Math.max(2, bh));

    if ((i + 1) % 5 === 0 || i === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '10px sans-serif';
      ctx.fillText(String(i + 1), x, h - 8);
    }
  });

  const sumEl = document.getElementById('noSpendSummary');
  if (sumEl) {
    sumEl.textContent = `今月のノーマネーデー（支出0円の日）：${m.noSpendDays}日達成中`;
  }
}

function drawMonthlyTrendChart(metricsList) {
  const canvas = document.getElementById('monthlyTrendChart');
  if (!canvas || !Array.isArray(metricsList) || metricsList.length === 0) return;

  const isStealth = Boolean(appData && appData.stealthMode);
  const mainAccent = isStealth ? '#334155' : '#f2448b';

  const w = 380;
  const h = 230;
  const ctx = setupHiDPICanvas(canvas, w, h);
  ctx.clearRect(0, 0, w, h);

  const slice = metricsList.slice(-6);
  const padL = 52, padR = 14, padT = 28, padB = 28;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;

  const maxVal = Math.max(
    10000,
    ...slice.map(m => Math.max(m.regularIncomeTotal, m.totalExpenseProjected, m.savingsTotal))
  );

  ctx.font = 'bold 10.5px sans-serif';
  ctx.fillStyle = mainAccent;
  ctx.fillRect(padL, 8, 10, 10);
  ctx.fillStyle = '#64748b';
  ctx.fillText('見込支出', padL + 14, 17);

  ctx.fillStyle = '#10b981';
  ctx.fillRect(padL + 72, 8, 10, 10);
  ctx.fillStyle = '#64748b';
  ctx.fillText('貯蓄', padL + 86, 17);

  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padL + 124, 13);
  ctx.lineTo(padL + 138, 13);
  ctx.stroke();
  ctx.fillText('通常収入', padL + 142, 17);

  ctx.strokeStyle = isStealth ? '#cbd5e1' : '#ffd6e6';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT + chartH);
  ctx.lineTo(w - padR, padT + chartH);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(fmtYen(maxVal), padL - 5, padT + 8);
  ctx.fillText(fmtYen(Math.round(maxVal / 2)), padL - 5, padT + chartH / 2 + 3);
  ctx.fillText('¥0', padL - 5, padT + chartH);
  ctx.textAlign = 'center';

  const groupW = chartW / slice.length;
  const barW = Math.min(18, Math.max(8, groupW * 0.26));
  const incomePoints = [];

  slice.forEach((m, i) => {
    const cx = padL + groupW * i + groupW / 2;

    const expH = (m.totalExpenseProjected / maxVal) * chartH;
    ctx.fillStyle = mainAccent;
    ctx.fillRect(cx - barW - 1, padT + chartH - expH, barW, Math.max(2, expH));

    const savH = (m.savingsTotal / maxVal) * chartH;
    ctx.fillStyle = '#10b981';
    ctx.fillRect(cx + 1, padT + chartH - savH, barW, Math.max(2, savH));

    const incY = padT + chartH - (m.regularIncomeTotal / maxVal) * chartH;
    incomePoints.push({ x: cx, y: incY });

    ctx.fillStyle = m.monthKey === appData.currentMonth ? mainAccent : '#64748b';
    ctx.font = m.monthKey === appData.currentMonth ? 'bold 10.5px sans-serif' : '10px sans-serif';
    ctx.fillText(m.monthKey.slice(2).replace('-', '/'), cx, h - 9);
  });

  if (incomePoints.length > 0) {
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    incomePoints.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();

    incomePoints.forEach(pt => {
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.textAlign = 'left';
}

function renderExpenseCalendar(m) {
  const grid = document.getElementById('expenseCalendarGrid');
  const badge = document.getElementById('calNoSpendBadge');
  if (!grid) return;
  const isStealth = Boolean(appData && appData.stealthMode);
  if (badge) badge.textContent = `${isStealth ? '✓' : '🌸'} ${m.noSpendDays}日達成`;

  const [y, mo] = m.monthKey.split('-').map(Number);
  const firstDow = new Date(y, mo - 1, 1).getDay();
  const todayISO = getTodayISO();

  const dailyTotals = {};
  m.transactions.forEach(t => {
    dailyTotals[t.date] = (dailyTotals[t.date] || 0) + (Number(t.amount) || 0);
  });

  let html = '';
  for (let i = 0; i < firstDow; i++) {
    html += `<div class="cal-cell empty"></div>`;
  }

  for (let d = 1; d <= m.daysInMonth; d++) {
    const iso = `${m.monthKey}-${String(d).padStart(2, '0')}`;
    const amt = dailyTotals[iso] || 0;
    const isFuture = iso > todayISO;
    const isToday = iso === todayISO;
    const isSel = iso === selectedCalendarDate;

    let cls = 'cal-cell ';
    if (amt > 0) cls += 'spent ';
    else if (isFuture) cls += 'future ';
    else cls += 'nospend ';
    if (isToday) cls += 'today ';
    if (isSel) cls += 'selected ';

    const zeroIcon = isStealth ? '✓' : '🌸';

    html += `
      <div class="${cls}" onclick="selectCalendarDay('${iso}')">
        <span class="cal-day-num">${d}</span>
        <span class="cal-stamp">${amt > 0 ? '🛍️' : (isFuture ? '' : zeroIcon)}</span>
        <span class="cal-amt">${amt > 0 ? '¥' + amt.toLocaleString() : (isFuture ? '' : '0円')}</span>
      </div>
    `;
  }
  grid.innerHTML = html;
}

function selectCalendarDay(iso) {
  selectedCalendarDate = iso;
  const m = calcMonthMetrics();
  renderExpenseCalendar(m);

  const list = m.transactions.filter(t => t.date === iso);
  const box = document.getElementById('calendarDayDetailBox');
  if (list.length === 0) {
    box.innerHTML = `<div style="background:var(--pink-50);border-radius:12px;padding:10px;font-size:12.5px;color:var(--pink-600);font-weight:700;">${iso} は支出0円のノーマネーデーです</div>`;
  } else {
    const sum = list.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    box.innerHTML = `
      <div style="font-weight:800;font-size:13px;color:var(--pink-600);margin-bottom:6px;">📅 ${iso} の明細（合計 ${fmtYen(sum)}）</div>
      ${list.map(t => `
        <div class="tx-item" style="padding:8px 10px;">
          <div class="tx-top">
            <span style="font-weight:800;">${escapeHtml(t.store)} <span class="badge pay">${escapeHtml(t.payment)}</span></span>
            <b style="color:var(--pink-600);">${fmtYen(t.amount)}</b>
          </div>
        </div>
      `).join('')}
    `;
  }
}

function renderMonthlyTrendView() {
  const keys = Object.keys(appData.months).sort();
  const tableBox = document.getElementById('monthlyTrendTable');
  const sumBox = document.getElementById('monthComparisonSummary');
  if (!tableBox || !sumBox) return;

  const metricsList = keys.map(k => calcMonthMetrics(k));
  drawMonthlyTrendChart(metricsList);

  const curIdx = keys.indexOf(appData.currentMonth);
  const cur = metricsList[curIdx];
  const prev = curIdx > 0 ? metricsList[curIdx - 1] : null;

  if (prev) {
    const diff = cur.totalExpenseProjected - prev.totalExpenseProjected;
    sumBox.innerHTML = `
      <div style="background:var(--pink-50);border:1.5px solid var(--pink-200);border-radius:14px;padding:10px 12px;font-size:12.5px;">
        📊 先月（${prev.monthKey}）との支出比較：
        <b style="color:${diff <= 0 ? 'var(--mint)' : 'var(--red)'};">${diff <= 0 ? `${fmtYen(Math.abs(diff))} 節約中！` : `+${fmtYen(diff)} 増加`}</b>
      </div>
    `;
  } else {
    sumBox.innerHTML = `<div style="font-size:12px;color:var(--text-sub);">複数の月を作成すると前月との比較が表示されます</div>`;
  }

  tableBox.innerHTML = metricsList.map(m => `
    <div class="tx-item" style="padding:8px 11px;">
      <div class="tx-top">
        <b>${m.monthKey}</b>
        <span style="font-size:12px;">通常収入 ${fmtYen(m.regularIncomeTotal)} ／ 支出 ${fmtYen(m.totalExpenseProjected)} ／ 貯蓄 ${fmtYen(m.savingsTotal)}</span>
      </div>
    </div>
  `).join('');
}

function renderStoreRanking(m) {
  const map = {};
  m.transactions.forEach(t => {
    const k = t.store || '不明';
    if (!map[k]) map[k] = { count: 0, total: 0 };
    map[k].count += 1;
    map[k].total += Number(t.amount) || 0;
  });
  const sorted = Object.entries(map).sort((a, b) => b[1].total - a[1].total);
  const box = document.getElementById('storeRankingList');
  if (sorted.length === 0) {
    box.innerHTML = `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:14px;">まだデータがありません</div>`;
    return;
  }
  box.innerHTML = sorted.map(([store, info], idx) => `
    <div class="tx-item" style="padding:8px 11px;">
      <div class="tx-top">
        <span><b>#${idx + 1} ${escapeHtml(store)}</b> <span class="badge">${info.count}回</span></span>
        <b style="color:var(--pink-600);">${fmtYen(info.total)}</b>
      </div>
    </div>
  `).join('');
}

function renderItemDictionary() {
  const q = (document.getElementById('itemSearchInput')?.value || '').trim().toLowerCase();
  const map = {};
  Object.values(appData.months).forEach(monthObj => {
    (monthObj.transactions || []).forEach(tx => {
      const items = (Array.isArray(tx.items) && tx.items.length > 0)
        ? tx.items
        : [{ name: tx.store, price: tx.amount }];
      items.forEach(it => {
        const name = it.name || tx.store;
        if (q && !name.toLowerCase().includes(q) && !tx.store.toLowerCase().includes(q)) return;
        if (!map[name]) map[name] = { count: 0, min: Infinity, minStore: tx.store, lastPrice: 0 };
        const p = Number(it.price) || 0;
        map[name].count += 1;
        map[name].lastPrice = p;
        if (p > 0 && p < map[name].min) {
          map[name].min = p;
          map[name].minStore = tx.store;
        }
      });
    });
  });

  const sorted = Object.entries(map).sort((a, b) => b[1].count - a[1].count).slice(0, 40);
  const box = document.getElementById('itemDictionaryList');
  if (!box) return;
  if (sorted.length === 0) {
    box.innerHTML = `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:14px;">一致する商品履歴がありません</div>`;
    return;
  }
  box.innerHTML = sorted.map(([name, info]) => `
    <div class="tx-item" style="padding:8px 11px;">
      <div class="tx-top">
        <div>
          <b>${escapeHtml(name)}</b> <span class="badge">${info.count}回購入</span>
          <div style="font-size:11px;color:var(--mint);font-weight:700;margin-top:2px;">
            👑 最安値：${info.min === Infinity ? '-' : fmtYen(info.min)}（${escapeHtml(info.minStore)}）
          </div>
        </div>
        <div style="font-size:12px;color:var(--text-sub);">直近 ${fmtYen(info.lastPrice)}</div>
      </div>
    </div>
  `).join('');
}

// ===== 抽出タブ切り替え ＆ スロット描画 =====
function switchExportSubTab(subKey) {
  const isStealth = Boolean(appData && appData.stealthMode);
  const safeKey = isStealth ? 'sheet' : (['sheet', 'persona', 'images', 'ai'].includes(subKey) ? subKey : 'sheet');

  const map = {
    sheet:   ['ex-pill-sheet',   'exportSubSheet'],
    persona: ['ex-pill-persona', 'exportSubPersona'],
    images:  ['ex-pill-images',  'exportSubImages'],
    ai:      ['ex-pill-ai',      'exportSubAi']
  };

  Object.entries(map).forEach(([k, [pillId, boxId]]) => {
    const pill = document.getElementById(pillId);
    const box = document.getElementById(boxId);
    if (pill) pill.classList.toggle('active', k === safeKey);
    if (box) box.style.display = k === safeKey ? 'block' : 'none';
  });

  if (safeKey === 'persona' && typeof renderMashiroPersonaAndMemoryUi === 'function') {
    renderMashiroPersonaAndMemoryUi();
  } else if (safeKey === 'images') {
    renderExportTab();
  } else if (safeKey === 'ai' && typeof updateMashiroAiSettingsUi === 'function') {
    updateMashiroAiSettingsUi();
  }
}

async function renderExportTab() {
  if (!isImageDBLoaded && typeof MashiroImageDB.ensureAllLoaded === 'function') {
    await MashiroImageDB.ensureAllLoaded();
  }

  const lbl = document.getElementById('exportMonthLabel');
  if (lbl) lbl.textContent = appData.currentMonth;

  const backupBadge = document.getElementById('lastBackupStatusBadge');
  if (backupBadge && typeof getLastBackupDate === 'function') {
    const lastIso = getLastBackupDate();
    backupBadge.textContent = lastIso ? `前回バックアップ：${lastIso}` : '前回バックアップ：未保存';
  }

  if (typeof renderMashiroPersonaAndMemoryUi === 'function') {
    renderMashiroPersonaAndMemoryUi();
  }

  const activeCos = getActiveCostume();
  const cosBadge = document.getElementById('exportActiveCostumeLabel');
  if (cosBadge && activeCos) {
    cosBadge.textContent = `${activeCos.icon || '👗'} ${activeCos.name}`;
  }

  const slotGrid = document.getElementById('mashiroImgSlots');
  if (!slotGrid || !activeCos) return;

  const activeImgs = getCostumeImages(activeCos.id);
  const objPos = (typeof FACE_POS_MAP !== 'undefined' && FACE_POS_MAP[activeCos.facePos]) || 'center 15%';

  slotGrid.innerHTML = Object.entries(MOOD_META).map(([moodKey, meta]) => {
    const imgSrc = (typeof getPreferredCostumeImage === 'function')
      ? getPreferredCostumeImage(activeCos.id, moodKey, activeImgs)
      : activeImgs[moodKey];
    const isValidImg = imgSrc && (typeof isDisplayableImageSrc === 'function'
      ? isDisplayableImageSrc(imgSrc)
      : /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(imgSrc));
    return `
      <div class="img-slot">
        <div class="img-slot-preview">
          ${isValidImg ? `<img src="${imgSrc}" alt="${escapeHtml(meta.label)}" style="object-position:${objPos};">` : getDefaultMashiroSVG(moodKey, activeCos.theme)}
        </div>
        <div style="font-size:11px;font-weight:800;margin-bottom:5px;">${escapeHtml(meta.slotName)}</div>
        <div style="display:flex;gap:4px;justify-content:center;">
          <label class="icon-btn" style="padding:3px 8px;font-size:10.5px;cursor:pointer;">
            📷 選択
            <input type="file" accept="image/*" style="display:none;" onchange="handleMashiroImageUpload('${moodKey}', event)">
          </label>
          ${isValidImg ? `<button type="button" class="icon-btn" style="padding:3px 7px;font-size:10.5px;color:var(--red);" onclick="clearMashiroImage('${moodKey}')">✕</button>` : ''}
        </div>
      </div>
    `;
  }).join('');

  // くすぐり専用イラストスロット描画は tickle.js に委譲
  if (typeof renderMashiroTickleSlotsGrid === 'function') {
    renderMashiroTickleSlotsGrid();
  }
}

// ===== PINロック画面 =====
function openLockModal() {
  document.getElementById('passcodeInput').value = appData.passcode || '';
  const stealthInp = document.getElementById('stealthPasscodeInput');
  if (stealthInp) stealthInp.value = appData.stealthPasscode || '';
  document.getElementById('lockModal').classList.add('show');
}

function savePasscode() {
  const val = document.getElementById('passcodeInput').value.trim();
  const stealthVal = (document.getElementById('stealthPasscodeInput')?.value || '').trim();

  if ((val && !/^\d{4}$/.test(val)) || (stealthVal && !/^\d{4}$/.test(stealthVal))) {
    showToast('⚠️ パスコードは4桁の数字で入れてね〜');
    return;
  }
  appData.passcode = val;
  appData.stealthPasscode = stealthVal;
  saveData();
  closeModal('lockModal');
  updateLockButtonLabel();

  if (val && stealthVal) {
    showToast('🔒 パスコードを設定しました');
  } else if (val) {
    showToast('🔒 パスコードを設定しました');
  } else if (stealthVal) {
    showToast('🔒 パスコードを設定しました');
  } else {
    showToast('🔓 パスコード設定を解除しました');
  }
}

function updateLockButtonLabel() {
  const btn = document.getElementById('lockStatusBtn');
  if (btn) {
    const hasAny = Boolean(appData.passcode || appData.stealthPasscode);
    btn.textContent = hasAny ? '🔒' : '🔓';
  }
}

function openPinGateScreen(customMessage = null, targetCode = null) {
  const screen = document.getElementById('lockScreen');
  const av = document.getElementById('lockAvatar');
  const titleEl = document.getElementById('lockTitleText');
  const msgEl = document.getElementById('lockMsg');
  const isStealth = Boolean(appData && appData.stealthMode);

  expectedPinCode = targetCode !== null ? targetCode : (appData.passcode || '');

  if (titleEl) {
    titleEl.textContent = isStealth ? 'スマート家計簿 🔒' : 'マシロの愛妻家計簿 DX ♡';
  }
  if (msgEl) {
    msgEl.textContent = customMessage || (isStealth ? 'パスコードを入力してください' : 'だいきくん専用の暗証番号を入れてねっ♪');
  }

  if (av) {
    if (isStealth) {
      av.style.display = 'none';
    } else {
      av.style.display = 'block';
      const activeCos = getActiveCostume();
      const imgs = activeCos ? getCostumeImages(activeCos.id) : {};
      const imgSrc = imgs.normal || Object.values(imgs).find(v => v) || '';
      if (imgSrc && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(imgSrc)) {
        av.innerHTML = '';
        const imgEl = document.createElement('img');
        imgEl.src = imgSrc;
        imgEl.style.cssText = 'width:100%;height:100%;object-fit:cover;';
        av.appendChild(imgEl);
      } else {
        av.innerHTML = getDefaultMashiroSVG('normal', activeCos ? activeCos.theme : appData.theme);
      }
    }
  }
  pinBuffer = '';
  updatePinDots();
  screen.classList.add('show');
}

function checkInitialLock() {
  updateLockButtonLabel();
  if (!appData.passcode) return;
  pendingUnlockAction = null;
  openPinGateScreen(null, appData.passcode);
}

function pressPin(digit) {
  if (pinBuffer.length >= 4) return;
  pinBuffer += digit;
  updatePinDots();
  if (pinBuffer.length === 4) {
    if (pinBuffer === expectedPinCode) {
      document.getElementById('lockScreen').classList.remove('show');
      pinBuffer = '';
      updatePinDots();
      if (typeof pendingUnlockAction === 'function') {
        const fn = pendingUnlockAction;
        pendingUnlockAction = null;
        fn();
      }
    } else {
      document.getElementById('lockMsg').textContent = (appData && appData.stealthMode)
        ? 'パスコードが正しくありません'
        : 'あれっ、番号が違うみたい…もう一回入れてねっ💦';
      pinBuffer = '';
      setTimeout(updatePinDots, 300);
    }
  }
}

function clearPin() {
  pinBuffer = '';
  updatePinDots();
}

function backspacePin() {
  pinBuffer = pinBuffer.slice(0, -1);
  updatePinDots();
}

function updatePinDots() {
  document.querySelectorAll('#pinDots .pin-dot').forEach((dot, idx) => {
    dot.classList.toggle('filled', idx < pinBuffer.length);
  });
}

// ===== アプリ全体初期化 =====
document.addEventListener('DOMContentLoaded', async () => {
  const activeCos = getActiveCostume();
  if (activeCos) {
    await MashiroImageDB.getOne(activeCos.id);
  }
  // 保護画像の端末内キャッシュを先に載せる（通信なし・短時間で打ち切るので
  // 起動表示を遅くしない）。残りの先読みは表示後に裏側で行う。
  if (typeof hydrateProtectedImageCache === 'function') {
    await Promise.race([
      hydrateProtectedImageCache().catch(() => 0),
      new Promise((resolve) => setTimeout(resolve, 1000))
    ]);
  }

  if (typeof loadMashiroShyState === 'function') loadMashiroShyState();
  applyStealthUIState();
  // 月が変わっていたら今月分を自動作成して表示月を今月に切り替える。
  // サーバー読み込み（autoSyncDownload）より前の保存なので、未保存印は
  // 付けず自動アップロードも予約しない（読み込み適用後にあらためて実行される）。
  const runStartupSyncSafe = typeof runWithoutSyncDirty === 'function' ? runWithoutSyncDirty : (fn) => fn();
  const { createdCurrentMonth, autoRecorded } = runStartupSyncSafe(() => ({
    createdCurrentMonth: typeof ensureCurrentMonthOnStartup === 'function' && ensureCurrentMonthOnStartup(),
    autoRecorded: processAutoScheduledSubs()
  }));
  if (createdCurrentMonth) {
    const [cy, cm] = appData.currentMonth.split('-');
    showToast(`📅 ${cy}年${Number(cm)}月の家計簿を作ったよっ♡`);
  }

  checkInitialLock();
  initManualForm();
  renderAll();
  switchTab(appData && appData.stealthMode ? 'home' : 'chat');
  if (typeof scheduleProtectedImagePreload === 'function') scheduleProtectedImagePreload();

  const m = calcMonthMetrics();
  if (autoRecorded.length > 0 && typeof setMashiroMoodAndSpeech === 'function') {
    setMashiroMoodAndSpeech('proud', `定期予定の「${autoRecorded.join('・')}」を引き落とし日になったから自動で確定支出に計上しておいたよっ😏✨`);
  } else if (typeof triggerAiStartupGreeting === 'function') {
    const aiGreeted = await triggerAiStartupGreeting(m);
    if (!aiGreeted && m && typeof updateMashiroMoodByMetrics === 'function') {
      updateMashiroMoodByMetrics(m);
    }
  } else if (m && typeof updateMashiroMoodByMetrics === 'function') {
    updateMashiroMoodByMetrics(m);
  }

  if (typeof renderMoodSelectorBar === 'function') renderMoodSelectorBar();
  if (typeof updateMashiroShyBadges === 'function') updateMashiroShyBadges();
  updateScrollTopBtnVisibility();
});