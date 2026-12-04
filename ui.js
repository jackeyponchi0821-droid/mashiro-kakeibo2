let currentBreakdownMode = 'macro';
let currentBreakdownFilter = 'ALL';
let selectedCalendarDate = null;
let routinePickerContext = 'home';
let routinePickerFilter = 'ALL';
let editingRoutineId = null;
let showAllRecentTx = false;
let expandedTxIds = new Set();
let pinBuffer = '';
let parsedReceiptDraft = null;

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 2600);
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('show');
}

function closeModalOnBg(e, id) {
  if (e.target && e.target.id === id) closeModal(id);
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const target = document.getElementById(`tab-${tabName}`);
  const nav = document.getElementById(`nav-${tabName}`);
  if (target) target.classList.add('active');
  if (nav) nav.classList.add('active');

  if (tabName === 'analytics') {
    renderAnalyticsAll();
  } else if (tabName === 'export') {
    renderExportTab();
  }
}

function switchInputMode(mode) {
  document.getElementById('pill-receipt').classList.toggle('active', mode === 'receipt');
  document.getElementById('pill-manual').classList.toggle('active', mode === 'manual');
  document.getElementById('inputModeReceipt').style.display = mode === 'receipt' ? 'block' : 'none';
  document.getElementById('inputModeManual').style.display = mode === 'manual' ? 'block' : 'none';
}

function switchAnalyticsView(view) {
  const map = {
    charts: ['an-pill-charts', 'analyticsCharts'],
    calendar: ['an-pill-calendar', 'analyticsCalendar'],
    trend: ['an-pill-trend', 'analyticsTrend'],
    card: ['an-pill-card', 'analyticsCard'],
    stores: ['an-pill-stores', 'analyticsStores'],
    items: ['an-pill-items', 'analyticsItems']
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
  sel.innerHTML = keys.map(k => {
    const [y, m] = k.split('-');
    return `<option value="${k}" ${k === appData.currentMonth ? 'selected' : ''}>${y}年${Number(m)}月</option>`;
  }).join('');
}

function switchMonth(monthKey) {
  if (!appData.months[monthKey]) return;
  appData.currentMonth = monthKey;
  selectedCalendarDate = null;
  saveData();
  renderAll();
  const m = calcMonthMetrics();
  updateMashiroMoodByMetrics(m);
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
  const target = curMetrics ? curMetrics.rakutenTargetPool : 35000;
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
  saveData();
  closeModal('newMonthModal');
  renderAll();
  setMashiroMoodAndSpeech('happy', `${val.replace('-', '年')}月の新しい家計簿を作ったよっ♡ 今月も一緒に楽しくやりくりしようねっ♪`);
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
  renderExportTab();
  updateAppIcons();
}

function renderHomeKPIs(m) {
  const grid = document.getElementById('kpiGrid');
  if (!grid) return;

  const rakutenColor = m.rakutenBalance < 0 ? 'var(--red)' : (m.rakutenBalance < 4000 ? 'var(--amber)' : 'var(--pink-600)');
  const bonusNote = m.bonusAmount > 0 ? `<div style="font-size:10px;opacity:0.92;margin-top:2px;">※賞与 ${fmtYen(m.bonusAmount)} は別枠保管</div>` : '';

  grid.innerHTML = `
    <div class="kpi-box highlight">
      <div class="kpi-label">💖 残り使えるお金（見込）</div>
      <div class="kpi-value">${fmtYen(m.remainingTotal)}</div>
      <div class="dual-pill-box">
        通常収入 ${fmtYen(m.regularIncomeTotal)} − 貯蓄 ${fmtYen(m.savingsTotal)}
      </div>
      ${bonusNote}
    </div>

    <div class="kpi-box tappable" onclick="openRakutenDetailModal()">
      <div class="kpi-label">📱 楽天ペイ 実質残高 ▸</div>
      <div class="kpi-value" style="color:${rakutenColor};">${fmtYen(m.rakutenBalance)}</div>
      <div class="kpi-sub">使用済 ${fmtYen(m.rakutenSpentConfirmed)} ／ 枠 ${fmtYen(m.rakutenAvailable)}（タップで履歴）</div>
    </div>

    <div class="kpi-box tappable" onclick="openExpenseBreakdownModal()">
      <div class="kpi-label">🧾 今月の支出（確定済）▸</div>
      <div class="kpi-value">${fmtYen(m.totalExpenseConfirmed)}</div>
      <div class="kpi-sub">見込合計 ${fmtYen(m.totalExpenseProjected)}（タップで詳細）</div>
    </div>

    <div class="kpi-box tappable" onclick="openCreditCardDetailModal()">
      <div class="kpi-label">💳 クレカ請求見込 ▸</div>
      <div class="kpi-value" style="color:var(--blue);">${fmtYen(m.creditProjected)}</div>
      <div class="kpi-sub">確定 ${fmtYen(m.creditConfirmed)}（チャージ込・タップで明細）</div>
    </div>
  `;
}

function renderRoutineBars() {
  const pinned = (appData.routines || []).filter(r => r.pinned);
  const totalCount = (appData.routines || []).length;

  ['quickRoutineBar', 'manualRoutineBar'].forEach((barId, idx) => {
    const bar = document.getElementById(barId);
    if (!bar) return;
    const isManual = idx === 1;
    bar.innerHTML = pinned.map(r => `
      <button type="button" class="routine-chip" onclick="${isManual ? `applyRoutineToManual('${r.id}')` : `quickRecordRoutine('${r.id}')`}">
        <span class="routine-chip-top">${escapeHtml(r.icon || '⚡')} ${escapeHtml(r.label)}</span>
        <span class="routine-chip-sub">${fmtYen(r.amount)}・${escapeHtml(r.payment)}</span>
      </button>
    `).join('');
  });

  ['homeExpandRoutineBtn', 'manualExpandRoutineBtn'].forEach(btnId => {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.innerHTML = `<span>📂 全${totalCount}件</span><span>一覧 ›</span>`;
    }
  });
}

function quickRecordRoutine(id) {
  const r = (appData.routines || []).find(x => x.id === id);
  if (!r) return;
  const m = getMonthData();
  const date = getTodayISO().startsWith(appData.currentMonth) ? getTodayISO() : `${appData.currentMonth}-01`;
  m.transactions.unshift({
    id: 'tx_' + Date.now(),
    date,
    store: r.store || r.label,
    amount: Number(r.amount) || 0,
    payment: r.payment || '楽天ペイ',
    category: r.category || '食費、日用品',
    memo: 'ワンタップ定番記録',
    items: [{
      name: r.label,
      price: Number(r.amount) || 0,
      category: r.category || '食費、日用品',
      subcat: r.subcat || guessSubcategory(r.label, r.store, r.category)
    }]
  });
  saveData();
  renderAll();
  setMashiroMoodAndSpeech('happy', `${r.icon || '⚡'}「${r.label}」（${fmtYen(r.amount)}）をワンタップで記録したよっ♡ 楽ちんだねっ♪`);
  showToast(`⚡ ${r.label}（${fmtYen(r.amount)}）を記録したよっ！`);
}

function applyRoutineToManual(id) {
  const r = (appData.routines || []).find(x => x.id === id);
  if (!r) return;
  document.getElementById('manStore').value = r.store || r.label;
  document.getElementById('manPay').value = r.payment || '楽天ペイ';
  const box = document.getElementById('manualItemsContainer');
  box.innerHTML = '';
  addManualItemRow({
    name: r.label,
    price: r.amount,
    category: r.category,
    subcat: r.subcat
  });
  showToast(`✨「${r.label}」を手入力フォームにセットしたよっ！`);
}

function openRoutinePickerModal(ctx) {
  routinePickerContext = ctx;
  routinePickerFilter = 'ALL';
  document.getElementById('routinePickerSearch').value = '';
  document.getElementById('routinePickerTitle').textContent =
    ctx === 'manual' ? '📂 定番ルーティンを手入力にセット' : '📂 全定番ルーティンからワンタップ記録';
  document.getElementById('routinePickerHint').textContent =
    ctx === 'manual' ? 'タップすると下の入力フォームに自動セットされるよっ♪' : 'タップすると今日の支出としてすぐに記録されるよっ♡';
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
    box.innerHTML = `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:14px;">該当する定番ルーティンがないよ〜</div>`;
    return;
  }

  box.innerHTML = list.map(r => `
    <div class="routine-picker-card" onclick="selectRoutineFromPicker('${r.id}')">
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
  box.innerHTML = list.map(r => `
    <div class="tx-item" style="padding:8px 10px;">
      <div class="tx-top">
        <div>
          <span style="font-weight:800;font-size:13px;">${escapeHtml(r.icon || '⚡')} ${escapeHtml(r.label)}</span>
          <span style="font-size:12px;font-weight:800;color:var(--pink-600);margin-left:6px;">${fmtYen(r.amount)}</span>
          <div style="font-size:11px;color:var(--text-sub);">${escapeHtml(r.store)} ・ ${escapeHtml(r.payment)} ・ ${escapeHtml(r.subcat || r.category)}</div>
        </div>
        <div style="display:flex;gap:4px;">
          <button type="button" class="icon-btn" style="padding:4px 7px;font-size:11px;${r.pinned ? 'background:var(--pink-500);color:#fff;' : ''}" onclick="toggleRoutinePin('${r.id}')">${r.pinned ? '★' : '☆'}</button>
          <button type="button" class="icon-btn" style="padding:4px 7px;font-size:11px;" onclick="startEditRoutine('${r.id}')">✏️</button>
          <button type="button" class="icon-btn" style="padding:4px 7px;font-size:11px;color:var(--red);" onclick="deleteRoutineItem('${r.id}')">🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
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
  document.getElementById('rtSubmitBtn').textContent = '💖 変更を保存する';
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
  document.getElementById('rtSubmitBtn').textContent = '💖 定番に追加する';
  document.getElementById('rtIcon').value = '⚡';
  document.getElementById('rtLabel').value = '';
  document.getElementById('rtAmount').value = '';
  document.getElementById('rtStore').value = '';
  document.getElementById('rtSubcat').value = '';
}

function saveRoutineForm() {
  const icon = document.getElementById('rtIcon').value.trim() || '⚡';
  const label = document.getElementById('rtLabel').value.trim();
  const amount = parseInt(document.getElementById('rtAmount').value, 10) || 0;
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
      id: 'rt_' + Date.now(),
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
    box.innerHTML = `<div style="font-size:12px;color:var(--mint);font-weight:700;">✨ 今月の未引き落としサブスク予定はすべて完了しているよっ♪</div>`;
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
        <div style="display:flex;align-items:center;gap:6px;">
          ${badgeHtml}
          <span style="font-weight:700;">${escapeHtml(sub.name)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <b>${fmtYen(sub.amount)}</b>
          <button type="button" class="icon-btn" style="padding:2px 8px;font-size:11px;" onclick="markScheduledSubPaid('${sub.id}')">済にする</button>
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
    id: 'tx_' + Date.now(),
    date: dateStr,
    store: sub.name,
    amount: Number(sub.amount),
    payment: sub.payment || 'クレジット',
    category: sub.category || 'サブスク',
    memo: '定期引き落とし確定',
    items: [{ name: sub.name, price: Number(sub.amount), category: sub.category || 'サブスク', subcat: sub.subcat || 'サブスク・アプリ' }]
  });
  saveData();
  renderAll();
  showToast(`✅ ${sub.name} を確定支出に反映したよっ！`);
}

function renderBudgetProgress(m) {
  const banner = document.getElementById('dailyPaceBanner');
  if (banner) {
    banner.innerHTML = `
      <div class="pace-banner">
        <div>
          <div style="font-size:11px;font-weight:800;color:var(--pink-600);">🗓️ 残り ${m.remainingDays}日間の1日あたり目安</div>
          <div style="font-size:17px;font-weight:800;color:var(--text);">${fmtYen(m.dailyAllowance)} <span style="font-size:11px;font-weight:700;color:var(--text-sub);">/ 日</span></div>
        </div>
        <div style="text-align:right;">
          <span class="badge mint">🌸 ノーマネーデー ${m.noSpendDays}日</span>
          <div style="font-size:11px;color:var(--text-sub);margin-top:3px;">予算残 ${fmtYen(m.varBudgetTotal - m.varSpentProjected)}</div>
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
    return `
      <div class="budget-row">
        <div class="budget-head">
          <span>${escapeHtml(cat)}</span>
          <span class="budget-nums">${fmtYen(spent)} / ${fmtYen(budget)}（残り <b style="color:${rem < 0 ? 'var(--red)' : 'var(--pink-600)'};">${fmtYen(rem)}</b>）</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${cls}" style="width:${pct}%;"></div>
        </div>
      </div>
    `;
  }).join('');
}

function renderPaymentAndRakuten(m) {
  const tEl = document.getElementById('homeRakutenTarget');
  const cEl = document.getElementById('homeRakutenCarryover');
  const chEl = document.getElementById('homeRakutenCharge');
  if (tEl) tEl.value = m.rakutenTargetPool;
  if (cEl) cEl.value = m.rakutenCarryover;
  if (chEl) chEl.value = m.rakutenCharge;

  const hint = document.getElementById('rakutenChargeHint');
  if (hint) {
    const diff = Math.max(0, m.rakutenTargetPool - m.rakutenCarryover);
    hint.innerHTML = `利用可能枠：<b>${fmtYen(m.rakutenAvailable)}</b>（満額まであと ${fmtYen(diff)} チャージ推奨・チャージ額はクレカ請求に合算中）`;
  }

  const payBox = document.getElementById('paymentSummaryList');
  if (!payBox) return;
  payBox.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12.5px;">
      <div style="background:var(--pink-50);border-radius:12px;padding:8px 10px;cursor:pointer;" onclick="openRakutenDetailModal()">
        <div style="font-size:11px;color:var(--text-sub);font-weight:700;">📱 楽天ペイ使用額 ▸</div>
        <div style="font-weight:800;font-size:15px;color:var(--pink-600);">${fmtYen(m.byPay['楽天ペイ'] || 0)}</div>
      </div>
      <div style="background:var(--blue-bg);border-radius:12px;padding:8px 10px;cursor:pointer;" onclick="openCreditCardDetailModal()">
        <div style="font-size:11px;color:var(--text-sub);font-weight:700;">💳 クレカ請求見込 ▸</div>
        <div style="font-weight:800;font-size:15px;color:var(--blue);">${fmtYen(m.creditProjected)}</div>
      </div>
      <div style="background:#f8fafc;border-radius:12px;padding:8px 10px;">
        <div style="font-size:11px;color:var(--text-sub);font-weight:700;">💴 現金支払い</div>
        <div style="font-weight:800;font-size:14px;">${fmtYen(m.byPay['現金'] || 0)}</div>
      </div>
      <div style="background:#f8fafc;border-radius:12px;padding:8px 10px;">
        <div style="font-size:11px;color:var(--text-sub);font-weight:700;">🅿️ ペイペイ支払い</div>
        <div style="font-weight:800;font-size:14px;">${fmtYen(m.byPay['ペイペイ'] || 0)}</div>
      </div>
    </div>
  `;
}

function updateRakutenTargetPool(val) {
  const m = getMonthData();
  m.rakutenTargetPool = Math.max(0, Number(val) || 0);
  saveData();
  renderAll();
}

function updateRakutenCarryover(val) {
  const m = getMonthData();
  m.rakutenCarryover = Math.max(0, Number(val) || 0);
  saveData();
  renderAll();
}

function updateRakutenCharge(val) {
  const m = getMonthData();
  m.rakutenCharge = Math.max(0, Number(val) || 0);
  saveData();
  renderAll();
}

function autoFillChargeFromPool() {
  const m = getMonthData();
  m.rakutenCharge = Math.max(0, (Number(m.rakutenTargetPool) || 0) - (Number(m.rakutenCarryover) || 0));
  saveData();
  renderAll();
  showToast(`⚡ 差額 ${fmtYen(m.rakutenCharge)} をチャージ額にセットしたよっ♡`);
}

function renderRecentTransactions(m) {
  const box = document.getElementById('recentTxList');
  if (!box) return;
  const sorted = [...m.transactions].sort((a, b) => b.date.localeCompare(a.date));
  if (sorted.length === 0) {
    box.innerHTML = `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:14px;">まだ今月の支出記録がないよっ♪ 上のワンタップボタンか「📸 レシート入力」から登録してね♡</div>`;
    return;
  }

  const limit = showAllRecentTx ? sorted.length : 8;
  const visible = sorted.slice(0, limit);

  let html = visible.map(tx => {
    const isExp = expandedTxIds.has(tx.id);
    const items = Array.isArray(tx.items) ? tx.items : [];
    return `
      <div class="tx-item">
        <div class="tx-top">
          <div>
            <div class="tx-store">${escapeHtml(tx.store)}</div>
            <div class="tx-meta">
              <span>${escapeHtml(tx.date)}</span>
              <span class="badge">${escapeHtml(tx.category)}</span>
              <span class="badge pay">${escapeHtml(tx.payment)}</span>
              ${items.length > 0 ? `<button type="button" class="icon-btn" style="padding:1px 7px;font-size:10.5px;" onclick="toggleTxItems('${tx.id}')">${isExp ? '▲ 閉じる' : `▼ 明細(${items.length}品)`}</button>` : ''}
            </div>
          </div>
          <div style="text-align:right;">
            <div class="tx-amount">${fmtYen(tx.amount)}</div>
            <div style="display:flex;gap:4px;justify-content:flex-end;margin-top:4px;">
              <button type="button" class="icon-btn" style="padding:2px 7px;font-size:10.5px;" onclick="openEditTxModal('${tx.id}')">✏️ 編集</button>
              <button type="button" class="icon-btn" style="padding:2px 7px;font-size:10.5px;color:var(--red);" onclick="deleteTransaction('${tx.id}')">🗑️</button>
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

function copyAiPrompt(type) {
  const promptText = type === 'card'
    ? `このクレジットカード利用明細の画像（またはテキスト）を読み取って、1行ごとに以下の形式で出力してください。余計な説明は不要です。\n\n日付(YYYY-MM-DD) | 利用店名 | 金額(数字のみ)\n例：\n2026-12-01 | AMAZON DOWNLOADS | 750`
    : `このレシート（または注文履歴）の画像から日付・店名・支払方法・各商品の金額とジャンルを読み取り、以下の【レシート記録】フォーマットで出力してください。余計な説明は不要です。\n\n【レシート記録】\n日付: YYYY-MM-DD\n店名: （店名）\n支払: （楽天ペイ / クレジット / 現金 / ペイペイ のいずれか）\n---\n・商品名 | 金額(数字のみ) | 大分類(食費、日用品 / ガソリン / 娯楽等 / 雑費 / サブスク) | 細分類`;
  navigator.clipboard?.writeText(promptText).then(() => {
    showToast('📋 AI指示文をコピーしたよっ！別チャットに貼って使ってね♡');
  }).catch(() => {
    showToast('📋 コピーできなかったみたい…もう一度押してみてねっ');
  });
}

function fillSampleReceipt() {
  const today = getTodayISO();
  const sample = `【レシート記録】\n日付: ${today}\n店名: 松源\n支払: 楽天ペイ\n---\n・国産豚こま切れ | 580 | 食費、日用品 | 食材（肉・魚・野菜）\n・たまご10個入り | 248 | 食費、日用品 | 食材（肉・魚・野菜）\n・ボックスティッシュ5箱 | 328 | 食費、日用品 | 日用品・消耗品`;
  document.getElementById('receiptTextInput').value = sample;
  previewReceiptText();
}

function clearReceiptText() {
  document.getElementById('receiptTextInput').value = '';
  document.getElementById('receiptPreviewBox').style.display = 'none';
  parsedReceiptDraft = null;
}

function parseReceiptBlock(rawText) {
  const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let date = getTodayISO();
  let store = 'お買い物';
  let payment = '楽天ペイ';
  const items = [];

  lines.forEach(line => {
    if (/^日付[:：]/.test(line)) {
      const m = line.match(/(\d{4})[\/\-年](\d{1,2})[\/\-月](\d{1,2})/);
      if (m) date = `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
    } else if (/^店名[:：]/.test(line)) {
      store = line.replace(/^店名[:：]\s*/, '').trim() || store;
    } else if (/^支払[:：]/.test(line)) {
      const p = line.replace(/^支払[:：]\s*/, '').trim();
      if (p.includes('楽天')) payment = '楽天ペイ';
      else if (p.includes('クレ') || p.includes('カード')) payment = 'クレジット';
      else if (p.includes('ペイペイ') || p.includes('PayPay')) payment = 'ペイペイ';
      else if (p.includes('現金')) payment = '現金';
      else payment = p;
    } else if (line.includes('|')) {
      const parts = line.replace(/^[・\-\*]\s*/, '').split('|').map(s => s.trim());
      const name = parts[0] || store;
      const price = parseInt(String(parts[1] || '0').replace(/[^\d\-]/g, ''), 10) || 0;
      const catRaw = parts[2] || '食費、日用品';
      const category = MAIN_CATEGORIES.includes(catRaw) ? catRaw : '食費、日用品';
      const subcat = parts[3] || guessSubcategory(name, store, category);
      if (price !== 0) items.push({ name, price, category, subcat });
    }
  });

  if (items.length === 0) return null;
  const total = items.reduce((s, it) => s + it.price, 0);
  return { date, store, payment, items, total };
}

function previewReceiptText() {
  const txt = document.getElementById('receiptTextInput').value;
  const box = document.getElementById('receiptPreviewBox');
  const parsed = parseReceiptBlock(txt);
  parsedReceiptDraft = parsed;
  if (!parsed) {
    box.style.display = 'none';
    return;
  }
  box.style.display = 'block';
  box.innerHTML = `
    <div style="font-weight:800;font-size:13px;color:var(--pink-600);margin-bottom:6px;">
      ✨ 読込プレビュー：${escapeHtml(parsed.date)} ／ ${escapeHtml(parsed.store)}（${escapeHtml(parsed.payment)}）
    </div>
    ${parsed.items.map(it => `
      <div class="subitem-line">
        <span>・${escapeHtml(it.name)} <span class="badge">${escapeHtml(it.subcat)}</span></span>
        <b>${fmtYen(it.price)}</b>
      </div>
    `).join('')}
    <div style="text-align:right;font-weight:800;font-size:15px;color:var(--pink-600);margin-top:6px;">
      合計：${fmtYen(parsed.total)}（${parsed.items.length}品）
    </div>
  `;
}

function commitReceiptText() {
  if (!parsedReceiptDraft) previewReceiptText();
  if (!parsedReceiptDraft) {
    showToast('⚠️ 読み取れる商品行が見つからないよ〜');
    return;
  }
  const d = parsedReceiptDraft;
  const targetMonth = d.date.slice(0, 7);
  if (!appData.months[targetMonth]) ensureMonthExists(targetMonth);
  appData.currentMonth = targetMonth;

  appData.months[targetMonth].transactions.unshift({
    id: 'tx_' + Date.now(),
    date: d.date,
    store: d.store,
    amount: d.total,
    payment: d.payment,
    category: d.items[0].category,
    memo: 'レシート一括読込',
    items: d.items
  });

  saveData();
  clearReceiptText();
  renderAll();
  setMashiroMoodAndSpeech('happy', `${d.store}のレシート（${d.items.length}品・合計${fmtYen(d.total)}）をバッチリ登録したよっ♡`);
  switchTab('home');
  showToast(`💖 ${d.store}（${fmtYen(d.total)}）を登録したよっ！`);
}

function initManualForm() {
  const dateEl = document.getElementById('manDate');
  if (dateEl && !dateEl.value) dateEl.value = getTodayISO();
  const container = document.getElementById('manualItemsContainer');
  if (container && container.children.length === 0) addManualItemRow();
}

function setStoreChip(name) {
  document.getElementById('manStore').value = name;
  syncSubcatFromStoreInput();
}

function syncSubcatFromStoreInput() {
  const store = document.getElementById('manStore').value;
  if (!store) return;
  document.querySelectorAll('#manualItemsContainer .man-item-row').forEach(row => {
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
  div.style.cssText = 'background:#fff;border:1px solid var(--pink-200);border-radius:12px;padding:8px;margin-bottom:7px;';
  div.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 100px 32px;gap:6px;margin-bottom:5px;">
      <input type="text" class="input man-it-name" placeholder="商品名" value="${escapeHtml(preset.name || '')}" style="padding:7px 9px;font-size:13px;">
      <input type="number" class="input man-it-price" placeholder="金額" value="${preset.price || ''}" style="padding:7px 9px;font-size:13px;text-align:right;">
      <button type="button" class="icon-btn" style="padding:0;justify-content:center;color:var(--red);" onclick="this.closest('.man-item-row').remove()">✕</button>
    </div>
    <div class="form-row-2">
      <select class="select man-it-cat" style="padding:6px 8px;font-size:12px;">
        ${MAIN_CATEGORIES.map(c => `<option value="${c}" ${(preset.category || '食費、日用品') === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
      <input type="text" class="input man-it-sub" placeholder="細分類（自動推定可）" value="${escapeHtml(preset.subcat || '')}" style="padding:6px 8px;font-size:12px;">
    </div>
  `;
  container.appendChild(div);
}

function saveManualTransaction() {
  const date = document.getElementById('manDate').value || getTodayISO();
  const payment = document.getElementById('manPay').value;
  const store = document.getElementById('manStore').value.trim() || 'お買い物';
  const memo = document.getElementById('manMemo').value.trim();

  const items = [];
  document.querySelectorAll('#manualItemsContainer .man-item-row').forEach(row => {
    const name = row.querySelector('.man-it-name').value.trim() || store;
    const price = parseInt(row.querySelector('.man-it-price').value, 10) || 0;
    const category = row.querySelector('.man-it-cat').value;
    const subcat = row.querySelector('.man-it-sub').value.trim() || guessSubcategory(name, store, category);
    if (price !== 0) items.push({ name, price, category, subcat });
  });

  if (items.length === 0) {
    showToast('⚠️ 金額を1つ以上入れてね〜');
    return;
  }

  const totalAmount = items.reduce((s, it) => s + it.price, 0);
  const targetMonth = date.slice(0, 7);
  if (!appData.months[targetMonth]) ensureMonthExists(targetMonth);
  appData.currentMonth = targetMonth;

  appData.months[targetMonth].transactions.unshift({
    id: 'tx_' + Date.now(),
    date,
    store,
    amount: totalAmount,
    payment,
    category: items[0].category,
    memo,
    items
  });

  saveData();
  document.getElementById('manStore').value = '';
  document.getElementById('manMemo').value = '';
  document.getElementById('manualItemsContainer').innerHTML = '';
  addManualItemRow();

  renderAll();
  setMashiroMoodAndSpeech('happy', `${store}での支出（${fmtYen(totalAmount)}）をしっかり記録したよっ♡ お疲れさまっ♪`);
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
  document.getElementById('editTxStore').value = tx.store;
  document.getElementById('editTxMemo').value = tx.memo || '';

  const box = document.getElementById('editTxItemsContainer');
  box.innerHTML = '';
  const list = (Array.isArray(tx.items) && tx.items.length > 0)
    ? tx.items
    : [{ name: tx.store, price: tx.amount, category: tx.category, subcat: guessSubcategory(tx.store, tx.store, tx.category) }];
  list.forEach(it => addEditTxItemRow(it));
  document.getElementById('editTxModal').classList.add('show');
}

function addEditTxItemRow(preset = {}) {
  const box = document.getElementById('editTxItemsContainer');
  const div = document.createElement('div');
  div.className = 'edit-it-row';
  div.style.cssText = 'background:#fff;border:1px solid var(--pink-200);border-radius:12px;padding:8px;margin-bottom:6px;';
  div.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 95px 30px;gap:5px;margin-bottom:5px;">
      <input type="text" class="input ed-name" value="${escapeHtml(preset.name || '')}" placeholder="商品名" style="padding:6px 8px;font-size:12.5px;">
      <input type="number" class="input ed-price" value="${preset.price || 0}" style="padding:6px 8px;font-size:12.5px;text-align:right;">
      <button type="button" class="icon-btn" style="padding:0;justify-content:center;color:var(--red);" onclick="this.closest('.edit-it-row').remove()">✕</button>
    </div>
    <div class="form-row-2">
      <select class="select ed-cat" style="padding:5px 7px;font-size:11.5px;">
        ${MAIN_CATEGORIES.map(c => `<option value="${c}" ${(preset.category || '食費、日用品') === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
      <input type="text" class="input ed-sub" value="${escapeHtml(preset.subcat || '')}" placeholder="細分類" style="padding:5px 7px;font-size:11.5px;">
    </div>
  `;
  box.appendChild(div);
}

function saveEditedTransaction() {
  const txId = document.getElementById('editTxId').value;
  const m = getMonthData();
  const tx = m.transactions.find(t => t.id === txId);
  if (!tx) return;

  const items = [];
  document.querySelectorAll('#editTxItemsContainer .edit-it-row').forEach(row => {
    const name = row.querySelector('.ed-name').value.trim() || '商品';
    const price = parseInt(row.querySelector('.ed-price').value, 10) || 0;
    const category = row.querySelector('.ed-cat').value;
    const subcat = row.querySelector('.ed-sub').value.trim() || guessSubcategory(name, tx.store, category);
    if (price !== 0) items.push({ name, price, category, subcat });
  });

  if (items.length === 0) {
    showToast('⚠️ 明細を1行以上残してね〜');
    return;
  }

  tx.date = document.getElementById('editTxDate').value || tx.date;
  tx.payment = document.getElementById('editTxPay').value;
  tx.store = document.getElementById('editTxStore').value.trim() || tx.store;
  tx.memo = document.getElementById('editTxMemo').value.trim();
  tx.items = items;
  tx.amount = items.reduce((s, it) => s + it.price, 0);
  tx.category = items[0].category;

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
  document.getElementById('fixedRakutenTarget').value = raw.rakutenTargetPool || 0;
  document.getElementById('fixedRakutenCarryover').value = raw.rakutenCarryover || 0;
  document.getElementById('fixedRakutenCharge').value = raw.rakutenCharge || 0;

  const subBox = document.getElementById('scheduledSubsList');
  const subs = raw.scheduledSubs || [];
  subBox.innerHTML = subs.map(s => `
    <div class="fixed-row">
      <div style="display:flex;align-items:center;gap:8px;">
        <input type="checkbox" class="fixed-check" ${s.paid ? 'checked' : ''} onchange="toggleScheduledSubPaid('${s.id}', this.checked)">
        <div>
          <div style="font-weight:800;font-size:13.5px;${s.paid ? 'text-decoration:line-through;opacity:0.6;' : ''}">${escapeHtml(s.name)}</div>
          <div style="font-size:11px;color:var(--text-sub);">毎月${s.day}日 ／ ${escapeHtml(s.payment)} ／ ${escapeHtml(s.category)}</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="font-weight:800;font-size:13.5px;color:var(--pink-600);">${fmtYen(s.amount)}</span>
        <button type="button" class="icon-btn" style="padding:3px 7px;font-size:11px;color:var(--red);" onclick="deleteScheduledSub('${s.id}')">🗑️</button>
      </div>
    </div>
  `).join('');

  const fixBox = document.getElementById('fixedCostList');
  fixBox.innerHTML = raw.fixedCosts.map(f => `
    <div class="fixed-row">
      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
        <input type="checkbox" class="fixed-check" ${f.paid ? 'checked' : ''} onchange="toggleFixedPaid('${f.id}', this.checked)">
        <div style="font-weight:800;font-size:13.5px;${f.paid ? 'color:var(--pink-600);' : ''}">${escapeHtml(f.name)}</div>
      </div>
      <div class="fixed-num-col">
        <div class="fixed-num-pair">
          <span class="fixed-mini-label">予算</span>
          <input type="number" class="input" style="width:92px;padding:5px 7px;font-size:12.5px;text-align:right;" value="${f.budget}" onchange="updateFixedAmount('${f.id}', 'budget', this.value)">
        </div>
        <div class="fixed-num-pair">
          <span class="fixed-mini-label actual-lbl">実際</span>
          <input type="number" class="input" style="width:92px;padding:5px 7px;font-size:12.5px;text-align:right;" placeholder="予算同額" value="${f.actual !== null && f.actual !== undefined ? f.actual : ''}" onchange="updateFixedAmount('${f.id}', 'actual', this.value)">
        </div>
      </div>
    </div>
  `).join('');
}

function saveIncomeSavings() {
  const raw = getMonthData();
  raw.income.salary = Number(document.getElementById('incSalary').value) || 0;
  raw.income.bonus = Number(document.getElementById('incBonus').value) || 0;
  raw.income.other = Number(document.getElementById('incOther').value) || 0;
  raw.savings.kiyo = Number(document.getElementById('savKiyo').value) || 0;
  raw.savings.nisa = Number(document.getElementById('savNisa').value) || 0;
  saveData();
  renderAll();
  showToast('💖 収入・貯蓄設定を保存したよっ！');
}

function toggleFixedPaid(id, checked) {
  const raw = getMonthData();
  const f = raw.fixedCosts.find(x => x.id === id);
  if (f) f.paid = checked;
  saveData();
  renderAll();
}

function updateFixedAmount(id, field, val) {
  const raw = getMonthData();
  const f = raw.fixedCosts.find(x => x.id === id);
  if (!f) return;
  if (field === 'budget') f.budget = Number(val) || 0;
  else f.actual = val === '' ? null : (Number(val) || 0);
  saveData();
  renderAll();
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
  getMonthData().fixedCosts.push({ id: 'f_' + Date.now(), name, budget, actual, paid: false });
  saveData();
  closeModal('addFixedModal');
  renderAll();
  showToast(`🏠 固定費「${name}」を追加したよっ！`);
}

function openAddSubModal() {
  document.getElementById('newSubName').value = '';
  document.getElementById('newSubAmount').value = '';
  document.getElementById('addSubModal').classList.add('show');
}

function addScheduledSub() {
  const name = document.getElementById('newSubName').value.trim();
  const day = Math.min(31, Math.max(1, Number(document.getElementById('newSubDay').value) || 1));
  const amount = Number(document.getElementById('newSubAmount').value) || 0;
  const payment = document.getElementById('newSubPay').value;
  const category = document.getElementById('newSubCat').value;
  if (!name || amount <= 0) return;
  getMonthData().scheduledSubs.push({
    id: 'sub_' + Date.now(),
    name, day, amount, payment, category,
    subcat: 'サブスク・アプリ',
    paid: false
  });
  saveData();
  closeModal('addSubModal');
  renderAll();
  showToast(`📅 定期予定「${name}」を追加したよっ♡`);
}

function toggleScheduledSubPaid(id, checked) {
  const sub = (getMonthData().scheduledSubs || []).find(s => s.id === id);
  if (!sub) return;
  if (checked && !sub.paid) markScheduledSubPaid(id);
  else {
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
      <input type="number" class="input budget-edit-inp" data-cat="${escapeHtml(cat)}" value="${m.variableBudgets[cat] || 0}">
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
  renderAll();
  showToast('🎯 変動費予算を更新したよっ！');
}

function openExpenseBreakdownModal() {
  const m = calcMonthMetrics();
  const paidFixed = m.fixedCosts.filter(f => f.paid);
  const unpaidFixed = m.fixedCosts.filter(f => !f.paid);
  const projectedOnly = Math.max(0, m.totalExpenseProjected - m.totalExpenseConfirmed);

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

  document.getElementById('expenseBreakdownContent').innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
      <div style="background:var(--pink-50);border:1.5px solid var(--pink-200);border-radius:14px;padding:10px;">
        <div style="font-size:11px;font-weight:800;color:var(--pink-600);">✅ 確定済の支出合計</div>
        <div style="font-size:18px;font-weight:800;color:var(--pink-600);margin-top:2px;">${fmtYen(m.totalExpenseConfirmed)}</div>
      </div>
      <div style="background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:14px;padding:10px;">
        <div style="font-size:11px;font-weight:800;color:var(--text-sub);">📅 見込合計（予定込）</div>
        <div style="font-size:16px;font-weight:800;color:var(--text);margin-top:2px;">${fmtYen(m.totalExpenseProjected)}</div>
        <div style="font-size:10px;color:var(--text-sub);">うち今後予定 ＋${fmtYen(projectedOnly)}</div>
      </div>
    </div>

    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>✅ 確定済：固定費（支払済 ${paidFixed.length}件）</span><span>${fmtYen(m.fixedPaidTotal)}</span></div>
      ${paidFixed.length === 0 ? '<div style="font-size:12px;color:var(--text-sub);">まだ支払済チェックの固定費はないよっ</div>' : paidFixed.map(f => `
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

    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>⏳ 今後の見込予定（未払固定費＋サブスク）</span><span>${fmtYen(projectedOnly)}</span></div>
      ${unpaidFixed.length === 0 && m.upcomingSubs.length === 0 ? '<div style="font-size:12px;color:var(--mint);font-weight:700;">✨ 今後の未払い予定はすべて完了しているよっ♪</div>' : ''}
      ${unpaidFixed.map(f => `
        <div class="breakdown-row">
          <span>🏠 ${escapeHtml(f.name)}（未払固定費）</span>
          <b>${fmtYen(getFixedEffectiveAmount(f))}</b>
        </div>
      `).join('')}
      ${m.upcomingSubs.map(s => `
        <div class="breakdown-row">
          <span>📅 毎月${s.day}日 ${escapeHtml(s.name)}</span>
          <b>${fmtYen(s.amount)}</b>
        </div>
      `).join('')}
    </div>
  `;
  document.getElementById('expenseBreakdownModal').classList.add('show');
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
      <div class="breakdown-row"><span>🛍️ 今月の利用合計（${rakutenTxs.length}件）</span><b style="color:var(--red);">− ${fmtYen(m.rakutenSpentConfirmed)}</b></div>
      <div class="breakdown-row" style="border-top:1.5px solid var(--pink-200);padding-top:6px;margin-top:4px;">
        <span style="font-weight:800;color:var(--pink-600);">📱 現在の実質残高</span>
        <b style="font-size:15px;color:${m.rakutenBalance < 0 ? 'var(--red)' : 'var(--pink-600)'};">${fmtYen(m.rakutenBalance)}</b>
      </div>
    </div>

    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>🧾 今月の楽天ペイ利用履歴（${rakutenTxs.length}件）</span><span>${fmtYen(m.rakutenSpentConfirmed)}</span></div>
      ${rakutenTxs.length === 0 ? '<div style="font-size:12px;color:var(--text-sub);padding:6px 0;">まだ今月の楽天ペイ利用記録はないよっ♪</div>' : rakutenTxs.map(t => `
        <div class="breakdown-row" style="align-items:flex-start;">
          <div>
            <div style="font-weight:700;">${escapeHtml(t.date)} ${escapeHtml(t.store)}</div>
            <div style="font-size:10.5px;color:var(--text-sub);">${escapeHtml(t.category)}${Array.isArray(t.items) && t.items.length > 0 ? `（${t.items.map(i => escapeHtml(i.name)).join('・')}）` : ''}</div>
          </div>
          <b>${fmtYen(t.amount)}</b>
        </div>
      `).join('')}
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
  const cardTxs = m.transactions.filter(t => t.payment === 'クレジット');
  const unpaidCardSubs = m.upcomingSubs.filter(s => s.payment === 'クレジット');
  const hasCharge = m.rakutenCharge > 0;
  const confirmedCount = cardTxs.length + (hasCharge ? 1 : 0);

  document.getElementById('creditCardDetailContent').innerHTML = `
    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>✅ 確定済クレカ利用（${confirmedCount}件）</span><span>${fmtYen(m.creditConfirmed)}</span></div>
      ${hasCharge ? `
        <div class="breakdown-row" style="background:rgba(255,255,255,0.7);border-radius:8px;padding:4px 6px;margin-bottom:4px;">
          <span style="font-weight:700;color:var(--pink-600);">⚡ 楽天ペイ クレカチャージ分</span>
          <b style="color:var(--pink-600);">${fmtYen(m.rakutenCharge)}</b>
        </div>
      ` : ''}
      ${cardTxs.length === 0 && !hasCharge ? '<div style="font-size:12px;color:var(--text-sub);">まだ利用記録がないよっ</div>' : cardTxs.map(t => `
        <div class="breakdown-row">
          <span>${escapeHtml(t.date)} ${escapeHtml(t.store)}</span>
          <b>${fmtYen(t.amount)}</b>
        </div>
      `).join('')}
    </div>
    <div class="breakdown-section">
      <div class="breakdown-sec-head"><span>⏳ 今後の引き落とし予定（${unpaidCardSubs.length}件）</span><span>${fmtYen(m.creditProjected - m.creditConfirmed)}</span></div>
      ${unpaidCardSubs.length === 0 ? '<div style="font-size:12px;color:var(--text-sub);">未引き落としの予定はないよっ</div>' : unpaidCardSubs.map(s => `
        <div class="breakdown-row">
          <span>毎月${s.day}日 ${escapeHtml(s.name)}</span>
          <b>${fmtYen(s.amount)}</b>
        </div>
      `).join('')}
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

function clearCardReconcile() {
  document.getElementById('cardReconcileInput').value = '';
  document.getElementById('cardReconcileResult').innerHTML = '';
}

function runCardReconciliation() {
  const raw = document.getElementById('cardReconcileInput')?.value || '';
  const box = document.getElementById('cardReconcileResult');
  if (!box) return;
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) {
    box.innerHTML = '';
    return;
  }

  const m = calcMonthMetrics();
  const cardTxs = m.transactions.filter(t => t.payment === 'クレジット');
  const usedTxIds = new Set();
  const rows = [];

  lines.forEach(line => {
    let date = '';
    let store = '';
    let amt = 0;
    if (line.includes('|')) {
      const p = line.split('|').map(s => s.trim());
      date = p[0] || '';
      store = p[1] || '';
      amt = parseInt(String(p[2] || '0').replace(/[^\d\-]/g, ''), 10) || 0;
    } else {
      const dm = line.match(/(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}[\/\-]\d{1,2})/);
      if (dm) date = dm[1];
      const am = line.match(/([0-9,]{2,})円?\s*$/);
      if (am) amt = parseInt(am[1].replace(/,/g, ''), 10) || 0;
      store = line.replace(date, '').replace(am ? am[0] : '', '').trim();
    }
    if (amt === 0) return;

    const aliasHit = (appData.cardAliases || []).find(a =>
      (a.keywords || []).some(kw => store.toUpperCase().includes(kw.toUpperCase()))
    );

    let matchedTx = cardTxs.find(t => !usedTxIds.has(t.id) && Number(t.amount) === amt);
    if (!matchedTx && aliasHit) {
      matchedTx = cardTxs.find(t => !usedTxIds.has(t.id) && t.store.includes(aliasHit.label));
    }
    if (matchedTx) usedTxIds.add(matchedTx.id);

    const isCharge = m.rakutenCharge > 0 && amt === m.rakutenCharge;
    rows.push({ date, store, amt, matchedTx, isCharge, aliasHit });
  });

  box.innerHTML = rows.map(r => {
    let badge = '<span class="badge amber">未登録？</span>';
    let detail = r.aliasHit ? `別名候補：${escapeHtml(r.aliasHit.label)}` : '家計簿に同じ金額のクレカ記録なし';
    if (r.isCharge) {
      badge = '<span class="badge mint">✅ 楽天チャージ一致</span>';
      detail = 'ホーム画面の楽天ペイチャージ額と一致！';
    } else if (r.matchedTx) {
      badge = '<span class="badge mint">✅ 照合OK</span>';
      detail = `家計簿：${escapeHtml(r.matchedTx.date)} ${escapeHtml(r.matchedTx.store)}（${fmtYen(r.matchedTx.amount)}）`;
    }
    return `
      <div class="tx-item" style="padding:8px 10px;">
        <div class="tx-top">
          <div>
            <div style="font-weight:800;font-size:13px;">${escapeHtml(r.date)} ${escapeHtml(r.store)} ${badge}</div>
            <div style="font-size:11px;color:var(--text-sub);margin-top:2px;">${detail}</div>
          </div>
          <b style="color:var(--blue);">${fmtYen(r.amt)}</b>
        </div>
      </div>
    `;
  }).join('');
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
        <button type="button" class="icon-btn" style="padding:3px 7px;font-size:11px;color:var(--red);" onclick="deleteCardAlias('${a.id}')">🗑️</button>
      </div>
    </div>
  `).join('');
}

function addCardAliasRule() {
  const label = document.getElementById('newAliasLabel').value.trim();
  const category = document.getElementById('newAliasCat').value;
  const kws = document.getElementById('newAliasKeywords').value.split(/[,、]/).map(s => s.trim()).filter(Boolean);
  if (!label || kws.length === 0) return;
  appData.cardAliases.push({ id: 'al_' + Date.now(), label, category, keywords: kws });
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
}

function setBreakdownViewMode(mode) {
  currentBreakdownMode = mode;
  currentBreakdownFilter = 'ALL';
  document.getElementById('bkModeMacroBtn').classList.toggle('active', mode === 'macro');
  document.getElementById('bkModeDetailBtn').classList.toggle('active', mode === 'detail');
  renderBreakdownView(calcMonthMetrics());
}

function renderBreakdownView(m) {
  const totals = {};
  m.transactions.forEach(t => {
    const items = (Array.isArray(t.items) && t.items.length > 0)
      ? t.items
      : [{ name: t.store, price: t.amount, category: t.category, subcat: guessSubcategory(t.store, t.store, t.category) }];
    items.forEach(it => {
      const sub = it.subcat || guessSubcategory(it.name, t.store, it.category || t.category);
      const key = currentBreakdownMode === 'macro' ? getMacroForSubcat(sub, it.category || t.category) : sub;
      totals[key] = (totals[key] || 0) + (Number(it.price) || 0);
    });
  });

  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const sum = entries.reduce((s, [, v]) => s + v, 0);
  const box = document.getElementById('subcatBreakdownContainer');

  if (entries.length === 0) {
    box.innerHTML = `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:14px;">まだ支出データがないよっ♪</div>`;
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
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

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

  ctx.strokeStyle = '#ffd6e6';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT + chartH);
  ctx.lineTo(w - padR, padT + chartH);
  ctx.stroke();

  const barW = Math.max(4, (chartW / m.daysInMonth) - 2);
  vals.forEach((v, i) => {
    const x = padL + i * (chartW / m.daysInMonth) + 1;
    const bh = (v / maxVal) * chartH;
    const y = padT + chartH - bh;
    ctx.fillStyle = v > 0 ? '#f2448b' : '#ffe0ec';
    ctx.fillRect(x, y, barW, Math.max(2, bh));

    if ((i + 1) % 5 === 0 || i === 0) {
      ctx.fillStyle = '#826775';
      ctx.font = '10px sans-serif';
      ctx.fillText(String(i + 1), x, h - 8);
    }
  });

  const sumEl = document.getElementById('noSpendSummary');
  if (sumEl) sumEl.textContent = `🌸 今月のノーマネーデー（支出0円の日）：${m.noSpendDays}日達成中！`;
}

function renderExpenseCalendar(m) {
  const grid = document.getElementById('expenseCalendarGrid');
  const badge = document.getElementById('calNoSpendBadge');
  if (!grid) return;
  if (badge) badge.textContent = `🌸 ${m.noSpendDays}日達成`;

  const [y, mo] = m.monthKey.split('-').map(Number);
  const firstDow = new Date(y, mo - 1, 1).getDay();
  const todayISO = getTodayISO();

  const dailyTotals = {};
  m.transactions.forEach(t => {
    dailyTotals[t.date] = (dailyTotals[t.date] || 0) + (Number(t.amount) || 0);
  });

  let html = '';
  for (let i = 0; i < firstDow; i++) html += `<div class="cal-cell empty"></div>`;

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

    html += `
      <div class="${cls}" onclick="selectCalendarDay('${iso}')">
        <span class="cal-day-num">${d}</span>
        <span class="cal-stamp">${amt > 0 ? '🛍️' : (isFuture ? '' : '🌸')}</span>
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
    box.innerHTML = `<div style="background:var(--pink-50);border-radius:12px;padding:10px;font-size:12.5px;color:var(--pink-600);font-weight:700;">🌸 ${iso} は支出0円のノーマネーデーだよっ♡</div>`;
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
    sumBox.innerHTML = `<div style="font-size:12px;color:var(--text-sub);">複数の月を作成すると前月との比較通信簿が表示されるよっ♪</div>`;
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
    box.innerHTML = `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:14px;">まだデータがないよっ</div>`;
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
    box.innerHTML = `<div style="text-align:center;color:var(--text-sub);font-size:12.5px;padding:14px;">一致する商品履歴がないよっ</div>`;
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

function buildSheetRows(kind) {
  const m = calcMonthMetrics();
  const sorted = [...m.transactions].sort((a, b) => a.date.localeCompare(b.date));
  if (kind === 'variable') {
    const rows = [['日付', '詳細', '金額', '支払方法', 'ジャンル', 'メモ']];
    sorted.forEach(t => {
      rows.push([t.date, t.store, t.amount, t.payment, t.category, t.memo || '']);
    });
    return rows;
  }
  if (kind === 'items') {
    const rows = [['日付', '店名', '商品名', '金額', '支払方法', '大分類', '細分類']];
    sorted.forEach(t => {
      const items = (Array.isArray(t.items) && t.items.length > 0)
        ? t.items
        : [{ name: t.store, price: t.amount, category: t.category, subcat: '' }];
      items.forEach(it => {
        rows.push([t.date, t.store, it.name, it.price, t.payment, it.category || t.category, it.subcat || '']);
      });
    });
    return rows;
  }
  return [
    ['項目', '金額'],
    ['通常収入合計', m.regularIncomeTotal],
    ['賞与（別枠）', m.bonusAmount],
    ['貯蓄合計', m.savingsTotal],
    ['確定済支出合計', m.totalExpenseConfirmed],
    ['見込支出合計', m.totalExpenseProjected],
    ['残り使えるお金（見込）', m.remainingTotal],
    ['楽天ペイ実質残高', m.rakutenBalance],
    ['クレカ請求見込', m.creditProjected]
  ];
}

function copySheetTSV(kind) {
  const rows = buildSheetRows(kind);
  const tsv = rows.map(r => r.join('\t')).join('\n');
  navigator.clipboard?.writeText(tsv).then(() => {
    showToast('📋 スプレッドシート貼り付け用データをコピーしたよっ♡');
  }).catch(() => {
    showToast('⚠️ コピーできなかったみたい…もう一度押してねっ');
  });
}

function downloadCSV(kind) {
  const rows = buildSheetRows(kind);
  const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mashiro_${appData.currentMonth}_${kind}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('⬇️ CSVファイルをダウンロードしたよっ♪');
}

function exportFullBackup() {
  const json = JSON.stringify(appData, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mashiro_backup_${getTodayISO()}.json`;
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
        appData = parsed;
        saveData();
        renderAll();
        showToast('📂 バックアップから復元したよっ♡');
      } else {
        showToast('⚠️ ファイル形式が違うみたい…');
      }
    } catch (_) {
      showToast('⚠️ 読み込みに失敗しちゃった💦');
    }
  };
  reader.readAsText(file);
}

function renderExportTab() {
  const lbl = document.getElementById('exportMonthLabel');
  if (lbl) lbl.textContent = appData.currentMonth;

  const slotGrid = document.getElementById('mashiroImgSlots');
  if (!slotGrid) return;

  slotGrid.innerHTML = Object.entries(MOOD_META).map(([moodKey, meta]) => {
    const imgSrc = appData.images[moodKey];
    return `
      <div class="img-slot">
        <div class="img-slot-preview">
          ${imgSrc ? `<img src="${imgSrc}" alt="${escapeHtml(meta.label)}">` : getDefaultMashiroSVG(moodKey)}
        </div>
        <div style="font-size:11px;font-weight:800;margin-bottom:5px;">${escapeHtml(meta.slotName)}</div>
        <div style="display:flex;gap:4px;justify-content:center;">
          <label class="icon-btn" style="padding:3px 8px;font-size:10.5px;cursor:pointer;">
            📷 選択
            <input type="file" accept="image/*" style="display:none;" onchange="handleMashiroImageUpload('${moodKey}', event)">
          </label>
          ${imgSrc ? `<button type="button" class="icon-btn" style="padding:3px 7px;font-size:10.5px;color:var(--red);" onclick="clearMashiroImage('${moodKey}')">✕</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function handleMashiroImageUpload(moodKey, event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxSide = 480;
      let w = img.width;
      let h = img.height;
      if (w > maxSide || h > maxSide) {
        if (w > h) { h = Math.round(h * (maxSide / w)); w = maxSide; }
        else { w = Math.round(w * (maxSide / h)); h = maxSide; }
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      appData.images[moodKey] = canvas.toDataURL('image/png', 0.9);
      saveData();
      renderExportTab();
      setMashiroMoodAndSpeech(moodKey, `${MOOD_META[moodKey].slotName} の新しいイラストをセットしたよっ♡ どうかな、似合ってる？♪`);
      updateAppIcons();
      showToast('🎀 マシロのイラストを保存したよっ！');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function clearMashiroImage(moodKey) {
  appData.images[moodKey] = '';
  saveData();
  renderExportTab();
  setMashiroMoodAndSpeech(currentMood, '', { skipChat: true });
  showToast('イラストをリセットしたよっ');
}

function updateAppIcons() {
  const src = appData.images && appData.images.normal;
  if (!src) return;
  const apple = document.getElementById('apple-touch-icon');
  const fav = document.getElementById('favicon-icon');
  if (apple) apple.href = src;
  if (fav) fav.href = src;
}

function openLockModal() {
  document.getElementById('passcodeInput').value = appData.passcode || '';
  document.getElementById('lockModal').classList.add('show');
}

function savePasscode() {
  const val = document.getElementById('passcodeInput').value.trim();
  if (val && !/^\d{4}$/.test(val)) {
    showToast('⚠️ 4桁の数字を入れてね〜');
    return;
  }
  appData.passcode = val;
  saveData();
  closeModal('lockModal');
  updateLockButtonLabel();
  showToast(val ? '🔒 4桁ロックを設定したよっ！' : '🔓 ロックを解除したよっ！');
}

function updateLockButtonLabel() {
  const btn = document.getElementById('lockStatusBtn');
  if (btn) btn.textContent = appData.passcode ? '🔒 ロック中' : '🔓 ロック';
}

function checkInitialLock() {
  updateLockButtonLabel();
  if (!appData.passcode) return;
  const screen = document.getElementById('lockScreen');
  const av = document.getElementById('lockAvatar');
  if (av) {
    av.innerHTML = appData.images.normal
      ? `<img src="${appData.images.normal}" style="width:100%;height:100%;object-fit:cover;">`
      : getDefaultMashiroSVG('normal');
  }
  screen.classList.add('show');
}

function pressPin(digit) {
  if (pinBuffer.length >= 4) return;
  pinBuffer += digit;
  updatePinDots();
  if (pinBuffer.length === 4) {
    if (pinBuffer === appData.passcode) {
      document.getElementById('lockScreen').classList.remove('show');
      pinBuffer = '';
      updatePinDots();
    } else {
      document.getElementById('lockMsg').textContent = 'あれっ、番号が違うみたい…もう一回入れてねっ💦';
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

/* ===== マシロ会話＆全8表情エンジン（ui.js内にも内蔵して確実に動作！） ===== */
if (typeof currentMood === 'undefined') window.currentMood = 'normal';
if (typeof moodLockUntil === 'undefined') window.moodLockUntil = 0;
if (typeof MOOD_META === 'undefined') {
  window.MOOD_META = {
    normal: { label: 'にこにこ', slotName: '🌸 通常・にこにこ' },
    happy: { label: 'キラキラ', slotName: '😆 節約達成・キラキラ' },
    shy: { label: '照れ顔♡', slotName: '😳 照れ・ほめられ' },
    love: { label: 'らぶらぶ♡', slotName: '💖 ご褒美・らぶらぶ' },
    smug: { label: 'ドヤ顔♪', slotName: '😏 得意げ・ドヤ顔' },
    flustered: { label: 'おろおろ💦', slotName: '💦 あわあわ・おろおろ' },
    sad: { label: 'しょんぼり', slotName: '😥 心配・しょんぼり' },
    cry: { label: 'うるうる', slotName: '🥹 うるうる・泣きそう' }
  };
}

if (typeof getDefaultMashiroSVG === 'undefined') {
  window.getDefaultMashiroSVG = function(mood) {
    const browMap = {
      normal: 'M36,43 Q41,40 46,43 M54,43 Q59,40 64,43',
      happy: 'M36,41 Q41,38 46,41 M54,41 Q59,38 64,41',
      shy: 'M36,44 Q41,42 46,45 M54,45 Q59,42 64,44',
      love: 'M36,42 Q41,39 46,42 M54,42 Q59,39 64,42',
      smug: 'M36,42 Q41,45 46,43 M54,43 Q59,45 64,42',
      flustered: 'M35,45 Q41,41 46,44 M54,44 Q59,41 65,45',
      sad: 'M35,45 Q41,43 46,41 M54,41 Q59,43 65,45',
      cry: 'M35,46 Q41,43 46,41 M54,41 Q59,43 65,46'
    };
    const mouthMap = {
      normal: 'M45,62 Q50,67 55,62',
      happy: 'M43,61 Q50,70 57,61 Z',
      shy: 'M46,63 Q50,66 54,63',
      love: 'M44,61 Q50,69 56,61',
      smug: 'M44,63 Q51,66 57,60',
      flustered: 'M46,64 Q50,60 54,64 Q50,68 46,64',
      sad: 'M45,65 Q50,61 55,65',
      cry: 'M44,66 Q50,60 56,66'
    };
    const blush = (mood === 'shy' || mood === 'love' || mood === 'flustered') ? '0.65' : '0.32';
    return `<svg viewBox="0 0 100 115" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="115" fill="#fff5f9"/><path d="M22,52 C20,25 35,14 50,14 C65,14 80,25 78,52 C80,72 74,88 68,92 L32,92 C26,88 20,72 22,52 Z" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.5"/><path d="M32,90 Q50,84 68,90 L76,115 L24,115 Z" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/><ellipse cx="50" cy="54" rx="21" ry="22" fill="#ffe9dc"/><path d="M29,48 C30,26 42,20 50,20 C58,20 70,26 71,48 C65,37 60,33 56,43 C52,32 48,32 44,43 C40,33 35,37 29,48 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.2"/><path d="${browMap[mood] || browMap.normal}" stroke="#94a3b8" stroke-width="1.6" fill="none" stroke-linecap="round"/><ellipse cx="41" cy="51" rx="3.4" ry="4.2" fill="#5b8def"/><ellipse cx="59" cy="51" rx="3.4" ry="4.2" fill="#5b8def"/><ellipse cx="35" cy="57" rx="4" ry="2.2" fill="#ff7eb3" opacity="${blush}"/><ellipse cx="65" cy="57" rx="4" ry="2.2" fill="#ff7eb3" opacity="${blush}"/><path d="${mouthMap[mood] || mouthMap.normal}" stroke="#e06386" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;
  };
}

if (typeof appendLineChat === 'undefined') {
  window.appendLineChat = function(sender, text) {
    const log = document.getElementById('mashiroChatLog');
    if (!log || !text) return;
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const row = document.createElement('div');
    row.className = `line-msg-row ${sender}`;
    row.innerHTML = sender === 'user'
      ? `<span class="line-time">既読<br>${time}</span><div class="line-bubble user">${escapeHtml(text)}</div>`
      : `<div class="line-bubble mashiro">${escapeHtml(text)}</div><span class="line-time">${time}</span>`;
    log.appendChild(row);
    while (log.children.length > 14) log.removeChild(log.firstChild);
    log.scrollTop = log.scrollHeight;
  };
}

if (typeof setMashiroMoodAndSpeech === 'undefined') {
  window.setMashiroMoodAndSpeech = function(mood, speechText, options = {}) {
    if (options.forceLockMs) moodLockUntil = Date.now() + options.forceLockMs;
    const validMood = MOOD_META[mood] ? mood : 'normal';
    currentMood = validMood;
    const badge = document.getElementById('mashiroMoodLabel');
    if (badge) badge.textContent = MOOD_META[validMood].label;
    const avatarEl = document.getElementById('mashiroAvatarDisplay');
    if (avatarEl) {
      const customImg = (appData && appData.images) ? (appData.images[validMood] || appData.images.normal) : '';
      avatarEl.innerHTML = customImg ? `<img src="${customImg}" alt="マシロ">` : getDefaultMashiroSVG(validMood);
    }
    if (speechText) {
      if (!options.skipChat) appendLineChat('mashiro', speechText);
      else {
        const firstSpeech = document.getElementById('mashiroSpeech');
        if (firstSpeech) firstSpeech.textContent = speechText;
      }
    }
  };
}

if (typeof updateMashiroMoodByMetrics === 'undefined') {
  window.updateMashiroMoodByMetrics = function(m) {
    if (!m || Date.now() < moodLockUntil) return;
    const greeting = '今日も一日お疲れさまっ♡ ボクがしっかり家計を支えるから、なんでも任せてねっ♪';
    if (m.remainingTotal < 0) setMashiroMoodAndSpeech('cry', `うぅ…だいきくん、今月の残り使えるお金が ${fmtYen(m.remainingTotal)} になってるよぉ…💦`, { skipChat: true });
    else if (m.rakutenBalance < 3000) setMashiroMoodAndSpeech('flustered', `あわわっ！楽天ペイの残高があと ${fmtYen(m.rakutenBalance)} しかないよっ💦`, { skipChat: true });
    else if (m.remainingTotal >= 40000) setMashiroMoodAndSpeech('happy', greeting, { skipChat: true });
    else setMashiroMoodAndSpeech('normal', greeting, { skipChat: true });
  };
}

if (typeof petMashiro === 'undefined') {
  window.petMashiro = function() {
    const lines = [
      'ふぇっ…♡ 急に頭なでられたら、顔が真っ赤になっちゃうよぉ…！でも、すごく嬉しい…♡',
      'んっ…♡ だいきくんの手、あったかくて大好き…もっと撫でてくれてもいいんだよっ？♡',
      'きゃっ♡ もうっ、不意打ちはずるいよぉ〜…えへへ、だいきくんに撫でられると疲れが全部飛んじゃう♪'
    ];
    setMashiroMoodAndSpeech('shy', lines[Math.floor(Math.random() * lines.length)], { forceLockMs: 60000 });
  };
}

if (typeof sendLineQuickChat === 'undefined') {
  window.sendLineQuickChat = function(type) {
    const m = calcMonthMetrics();
    if (type === 'pet') { appendLineChat('user', '（マシロの頭をなでなで♡）'); petMashiro(); return; }
    if (type === 'praise') { appendLineChat('user', 'マシロ、いつも家計管理ありがとう！すごいね♡'); setMashiroMoodAndSpeech('smug', 'ふふんっ、ボクに家計管理を任せておけば、だいきくんのお財布は完璧なんだからっ😏♪', { forceLockMs: 60000 }); return; }
    if (type === 'waste') { appendLineChat('user', 'マシロ…ちょっと浪費しちゃったかも…💦'); setMashiroMoodAndSpeech('flustered', 'えっ、ええっ！？だ、だいきくん、なにを買っちゃったのっ！？💦 いくら使ったか一緒に確認しよっ！？💦', { forceLockMs: 60000 }); return; }
    if (type === 'love') { appendLineChat('user', 'マシロ、いつも大好きだよっ♡'); setMashiroMoodAndSpeech('love', 'えへへ…♡ ボクもだいきくんのことが世界で一番大好きだよっ！ずっとずっと一緒だからねっ💖', { forceLockMs: 60000 }); return; }
    if (type === 'saved') { appendLineChat('user', '今日は無駄遣いせずに節約できたよっ！'); setMashiroMoodAndSpeech('happy', 'わぁっ！さすがだいきくん、キラキラに輝いてるよっ✨ その調子なら今月もバッチリ黒字だねっ😆♪', { forceLockMs: 60000 }); return; }
    if (type === 'comfort') { appendLineChat('user', 'ちょっと疲れちゃった…慰めて…'); setMashiroMoodAndSpeech('sad', '無理しないでね…だいきくんは毎日十分すぎるくらい頑張ってるよ。ボクがずっとそばで寄り添ってるからね…', { forceLockMs: 60000 }); return; }
    if (type === 'cry') { appendLineChat('user', 'マシロ、泣かないで？'); setMashiroMoodAndSpeech('cry', 'うぅ…だって、だいきくんが無理してないか心配になっちゃって…ぐすっ、ごめんね、ちゃんと笑顔になるから…🥹', { forceLockMs: 60000 }); return; }
    if (type === 'status' && m) { appendLineChat('user', '今の残高と予算どうなってる？'); setMashiroMoodAndSpeech(m.remainingTotal >= 0 ? 'happy' : 'flustered', `今の残り使えるお金は ${fmtYen(m.remainingTotal)} で、楽天ペイ実質残高は ${fmtYen(m.rakutenBalance)} だよっ♪`, { forceLockMs: 60000 }); return; }
    appendLineChat('user', 'マシロ、ちょっとおしゃべりしよ♪');
    setMashiroMoodAndSpeech('normal', 'うんっ、喜んでっ♡ 今日はどんなことがあったの？ボクに何でも聞かせてねっ♪', { forceLockMs: 45000 });
  };
}

document.addEventListener('DOMContentLoaded', () => {
  checkInitialLock();
  initManualForm();
  renderAll();
  const m = calcMonthMetrics();
  updateMashiroMoodByMetrics(m);
});
