// =========================================================
// 🎀 マシロ専用UI ＆ 顔ワイプ統合モジュール (ui_mashiro.js)
// ・立ち絵タップ＆全身ズーム操作、顔ワイプ統合制御（tickle.jsより移管）
// ・着せ替え＆テーマカラー、画像アップロード、PWAアイコン生成
// ・ペルソナ設定UI、📌好み・重要ルール ＋ 📅思い出カレンダー
// ・チャット画像添付・プレビュー・クイック操作開閉
// =========================================================

let editingCostumeId = null;
let dynamicManifestBlobUrl = null;
let lastSquareIconSourceKey = '';
let cachedSquareIconDataUrl = '';
let lastMashiroTapTime = 0;
let mashiroTapTimer = null;
let zoomResetFn = null;
let zoomUiHidden = false;

// 顔ワイプ統合制御ステート（tickle.js より移管）
let tickleFaceWipeMode = 'icon'; // 'icon' | 'normal' | 'large' | 'fullscreen'
let tickleFaceWipePos = { x: 10, y: 10 };
let tickleFaceWipeDragInitDone = false;
let normalWipeMoodKey = 'normal';
let lastTickleFaceKey = '';

// 記憶カレンダー＆チャット画像添付ステート
let memoryCalendarMonthKey = ''; // 'YYYY-MM'
let selectedMemoryCalendarDate = ''; // 'YYYY-MM-DD'
let pendingChatImages = []; // [{ mimeType, data, dataUrl }]

// =========================================================
// 1. マシロ立ち絵タップ ＆ 全身ズームモーダル操作
// =========================================================

function handleMashiroStageTap(e) {
  const now = Date.now();
  const diff = now - lastMashiroTapTime;
  lastMashiroTapTime = now;

  if (diff < 280) {
    clearTimeout(mashiroTapTimer);
    openMashiroZoomModal();
  } else {
    mashiroTapTimer = setTimeout(() => {
      if (typeof petMashiro === 'function') petMashiro(false, e);
    }, 260);
  }
}

function spawnZoomFloatingEmoji(clientX, clientY, emoji = '💖') {
  const el = document.createElement('div');
  el.className = 'floating-heart';
  el.textContent = emoji;
  el.style.left = `${clientX}px`;
  el.style.top = `${clientY}px`;
  el.style.zIndex = '10005';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 920);
}

function getActiveMoodImageSrc(moodKey) {
  const activeCos = typeof getActiveCostume === 'function' ? getActiveCostume() : null;
  const activeImgs = (typeof getCostumeImages === 'function' && activeCos)
    ? getCostumeImages(activeCos.id)
    : {};
  const src = activeImgs[moodKey] || activeImgs.normal || '';
  if (src && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(src)) {
    return src;
  }
  const mainImg = document.querySelector('#mashiroAvatarDisplay img');
  return (mainImg && mainImg.src) ? mainImg.src : '';
}

function getNormalWipeImageSrc(moodKey = currentMood) {
  const sharedKey = typeof TICKLE_SHARED_IMAGE_KEY !== 'undefined' ? TICKLE_SHARED_IMAGE_KEY : '__tickle_shared__';
  const sharedImgs = typeof getCostumeImages === 'function' ? getCostumeImages(sharedKey) : {};
  const targetSlotKey = `normal_wipe_${moodKey}`;
  const fallbackSlotKey = 'normal_wipe_normal';

  if (sharedImgs[targetSlotKey] && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(sharedImgs[targetSlotKey])) {
    return sharedImgs[targetSlotKey];
  }
  if (sharedImgs[fallbackSlotKey] && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(sharedImgs[fallbackSlotKey])) {
    return sharedImgs[fallbackSlotKey];
  }
  return getActiveMoodImageSrc(moodKey);
}

function renderMoodSelectorBar() {
  const bar = document.getElementById('mashiroMoodButtonsBar');
  if (!bar || typeof MOOD_META === 'undefined') return;
  bar.innerHTML = Object.entries(MOOD_META).map(([moodKey, meta]) => `
    <button type="button" class="mood-exact-btn ${currentMood === moodKey ? 'active' : ''}" onclick="triggerExactMood('${moodKey}');renderMoodSelectorBar();">
      ${escapeHtml(meta.label)}
    </button>
  `).join('');
}

function renderZoomMoodBar() {
  const bar = document.getElementById('mashiroZoomMoodBar');
  if (!bar || typeof MOOD_META === 'undefined') return;
  bar.innerHTML = Object.entries(MOOD_META).map(([moodKey, meta]) => `
    <button type="button" class="mood-exact-btn ${currentMood === moodKey ? 'active' : ''}" onclick="switchMoodInsideZoom('${moodKey}')">
      ${escapeHtml(meta.label)}
    </button>
  `).join('');
}

function switchMoodInsideZoom(moodKey) {
  if (typeof isTickleModeActive !== 'undefined' && isTickleModeActive && typeof toggleTickleMode === 'function') {
    toggleTickleMode(false);
  }
  if (typeof triggerExactMood === 'function') {
    triggerExactMood(moodKey);
  }
  renderMoodSelectorBar();
  renderZoomMoodBar();

  const zoomImg = document.getElementById('mashiroZoomImg');
  const nextSrc = getActiveMoodImageSrc(moodKey);
  if (zoomImg && nextSrc) {
    zoomImg.src = nextSrc;
  }

  updateNormalModeFaceWipe(moodKey, false);

  const speechText = document.getElementById('mashiroZoomSpeechText');
  const zoneTag = document.getElementById('mashiroZoomZoneTag');
  const mainSpeech = document.getElementById('mashiroSpeech');
  if (zoneTag && MOOD_META[moodKey]) {
    zoneTag.textContent = MOOD_META[moodKey].slotName;
  }
  if (speechText && mainSpeech) {
    speechText.textContent = mainSpeech.textContent;
  }
  if (typeof updateMashiroShyBadges === 'function') updateMashiroShyBadges();
}

function calmDownInsideZoom() {
  if (typeof sendLineQuickChat === 'function') {
    sendLineQuickChat('calm');
  }
  if (typeof calmDownTickleGauge === 'function') {
    calmDownTickleGauge();
  }
  renderMoodSelectorBar();
  renderZoomMoodBar();

  const zoomImg = document.getElementById('mashiroZoomImg');
  if (!(typeof isTickleModeActive !== 'undefined' && isTickleModeActive)) {
    const nextSrc = getActiveMoodImageSrc(currentMood);
    if (zoomImg && nextSrc) {
      zoomImg.src = nextSrc;
    }
    updateNormalModeFaceWipe(currentMood, false);
  }
  const zoneTag = document.getElementById('mashiroZoomZoneTag');
  const speechText = document.getElementById('mashiroZoomSpeechText');
  const mainSpeech = document.getElementById('mashiroSpeech');
  if (zoneTag) zoneTag.textContent = '🍵 リラックス中';
  if (speechText && mainSpeech) {
    speechText.textContent = mainSpeech.textContent;
  }
  if (typeof updateMashiroShyBadges === 'function') updateMashiroShyBadges();
}

function triggerZoomPrankReaction(clientX, clientY) {
  if (typeof isTickleModeActive !== 'undefined' && isTickleModeActive && typeof triggerTickleFromTap === 'function') {
    triggerTickleFromTap(clientX, clientY);
    return;
  }

  const zoomImg = document.getElementById('mashiroZoomImg');
  const stage = document.getElementById('mashiroZoomStage');
  if (!zoomImg || !stage) return;

  const rect = zoomImg.getBoundingClientRect();
  const relY = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.4;

  let zoneKey = 'face';
  if (relY < 0.28) zoneKey = 'head';
  else if (relY < 0.48) zoneKey = 'face';
  else if (relY < 0.72) zoneKey = 'body';
  else zoneKey = 'lower';

  const res = typeof getZoomPrankReaction === 'function'
    ? getZoomPrankReaction(zoneKey)
    : { tag: '💖 ふれあい', mood: 'shy', icon: '💖', line: 'わっ、びっくりしたよぉ〜っ♡' };

  if (typeof setMashiroMoodAndSpeech === 'function') {
    setMashiroMoodAndSpeech(res.mood, res.line);
  }
  renderMoodSelectorBar();
  renderZoomMoodBar();

  const nextSrc = getActiveMoodImageSrc(res.mood);
  if (nextSrc) {
    zoomImg.src = nextSrc;
  }

  updateNormalModeFaceWipe(res.mood, true);

  const zoneTag = document.getElementById('mashiroZoomZoneTag');
  const speechText = document.getElementById('mashiroZoomSpeechText');
  if (zoneTag) zoneTag.textContent = res.tag;
  if (speechText) speechText.textContent = res.line;

  stage.classList.remove('shake');
  void stage.offsetWidth;
  stage.classList.add('shake');

  spawnZoomFloatingEmoji(clientX, clientY, res.icon);
}

function resetMashiroZoomTransform() {
  if (typeof zoomResetFn === 'function') zoomResetFn();
}

function toggleMashiroZoomUI() {
  zoomUiHidden = !zoomUiHidden;
  const inner = document.getElementById('mashiroZoomInner');
  const btn = document.getElementById('zoomHideUiBtn');
  const zForm = document.getElementById('mashiroZoomChatForm');
  if (inner) inner.classList.toggle('ui-hidden', zoomUiHidden);
  if (btn) btn.textContent = zoomUiHidden ? '👁️ UI表示' : '👁️ UI隠す';
  if (zForm) zForm.style.display = zoomUiHidden ? 'none' : 'flex';
}

function openMashiroZoomModal() {
  const avatarEl = document.getElementById('mashiroAvatarDisplay');
  const stage = document.getElementById('mashiroZoomStage');
  const modal = document.getElementById('mashiroZoomModal');
  const caption = document.getElementById('mashiroZoomCaption');
  if (!avatarEl || !stage || !modal) return;

  const img = avatarEl.querySelector('img');
  if (!img || !img.src) {
    if (typeof petMashiro === 'function') petMashiro(false);
    return;
  }

  zoomUiHidden = false;
  const inner = document.getElementById('mashiroZoomInner');
  const hideBtn = document.getElementById('zoomHideUiBtn');
  const zForm = document.getElementById('mashiroZoomChatForm');
  if (inner) inner.classList.remove('ui-hidden');
  if (hideBtn) hideBtn.textContent = '👁️ UI隠す';
  if (zForm) zForm.style.display = 'flex';

  stage.innerHTML = `<img id="mashiroZoomImg" src="${img.src}" alt="マシロ拡大">`;
  if (typeof toggleTickleMode === 'function') {
    toggleTickleMode(false);
  }
  resetNormalWipeState();
  updateNormalModeFaceWipe(currentMood, false);

  if (caption) {
    const activeCos = typeof getActiveCostume === 'function' ? getActiveCostume() : null;
    const label = activeCos ? `${activeCos.icon || '👗'} ${activeCos.name}` : '💖 マシロ';
    caption.textContent = `${label}（連続タップでいたずら／2本指ピンチ拡大）`;
  }

  const zoneTag = document.getElementById('mashiroZoomZoneTag');
  const speechText = document.getElementById('mashiroZoomSpeechText');
  if (zoneTag) zoneTag.textContent = '💖 ふれあいモード';
  if (speechText) speechText.textContent = '全身拡大中だよっ♡ 頭やほっぺ、いろんなところを連続タップしてみてねっ♪';
  if (typeof updateMashiroShyBadges === 'function') updateMashiroShyBadges();

  renderZoomMoodBar();
  modal.classList.add('open');

  const zoomImg = document.getElementById('mashiroZoomImg');
  if (!zoomImg) return;

  let scale = 1;
  let posX = 0;
  let posY = 0;
  let isDragging = false;
  let movedDistance = 0;
  let startX = 0;
  let startY = 0;
  let downClientX = 0;
  let downClientY = 0;
  let startDist = 0;
  let startScale = 1;

  const updateTransform = (smooth = false) => {
    zoomImg.style.transition = smooth ? 'transform 0.22s ease' : 'none';
    zoomImg.style.transform = `translate(${posX}px, ${posY}px) scale(${scale})`;
  };

  zoomResetFn = () => {
    scale = 1;
    posX = 0;
    posY = 0;
    updateTransform(true);
  };

  const getTouchDist = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  stage.ontouchstart = (e) => {
    if (e.touches.length === 1) {
      const tx = e.touches[0].clientX;
      const ty = e.touches[0].clientY;
      isDragging = true;
      movedDistance = 0;
      downClientX = tx;
      downClientY = ty;
      startX = tx - posX;
      startY = ty - posY;
    } else if (e.touches.length === 2) {
      isDragging = false;
      startDist = getTouchDist(e.touches[0], e.touches[1]);
      startScale = scale;
    }
  };

  stage.ontouchmove = (e) => {
    e.preventDefault();
    if (e.touches.length === 1 && isDragging) {
      const tx = e.touches[0].clientX;
      const ty = e.touches[0].clientY;
      movedDistance = Math.hypot(tx - downClientX, ty - downClientY);
      posX = tx - startX;
      posY = ty - startY;
      updateTransform(false);
    } else if (e.touches.length === 2 && startDist > 0) {
      const curDist = getTouchDist(e.touches[0], e.touches[1]);
      scale = Math.min(4.5, Math.max(0.8, startScale * (curDist / startDist)));
      updateTransform(false);
    }
  };

  stage.ontouchend = (e) => {
    if (e.touches.length === 0) {
      const wasTap = isDragging && movedDistance < 10;
      isDragging = false;
      if (wasTap) {
        triggerZoomPrankReaction(downClientX, downClientY);
      }
      if (scale <= 1) {
        scale = 1;
        posX = 0;
        posY = 0;
        updateTransform(true);
      }
    } else if (e.touches.length === 1) {
      isDragging = true;
      startX = e.touches[0].clientX - posX;
      startY = e.touches[0].clientY - posY;
    }
  };

  stage.onclick = (e) => {
    if (e.pointerType === 'touch') return;
    triggerZoomPrankReaction(e.clientX, e.clientY);
  };
}

function closeMashiroZoomModal() {
  if (typeof toggleTickleMode === 'function') {
    toggleTickleMode(false);
  }
  const wipe = document.getElementById('mashiroTickleFaceWipe');
  if (wipe) wipe.style.display = 'none';
  const modal = document.getElementById('mashiroZoomModal');
  if (modal) modal.classList.remove('open');
}

// =========================================================
// 2. 顔ワイプ統合制御（tickle.js より移管・ノーマル＆くすぐり共通）
// =========================================================

function resetNormalWipeState() {
  tickleFaceWipeMode = 'icon';
  tickleFaceWipePos = { x: 10, y: 10 };
  normalWipeMoodKey = typeof currentMood !== 'undefined' ? currentMood : 'normal';
}

function resetTickleWipeState() {
  lastTickleFaceKey = '';
  tickleFaceWipeMode = 'icon';
  tickleFaceWipePos = { x: 10, y: 10 };
}

function getTickleFaceWipePool(isWeakOrMax = false) {
  const sharedImgs = typeof getSharedTickleImagesMap === 'function' ? getSharedTickleImagesMap() : {};
  const faceSlots = typeof TICKLE_FACE_SLOTS !== 'undefined' ? TICKLE_FACE_SLOTS : [];

  const faceRegistered = faceSlots
    .map(s => ({ key: s.key, src: sharedImgs[s.key] || '' }))
    .filter(item => item.src && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(item.src));

  if (faceRegistered.length > 0) {
    return faceRegistered;
  }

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
  if (tickleFaceWipeMode === 'icon') tickleFaceWipeMode = 'normal';
  else if (tickleFaceWipeMode === 'normal') tickleFaceWipeMode = 'large';
  else if (tickleFaceWipeMode === 'large') tickleFaceWipeMode = 'fullscreen';
  else tickleFaceWipeMode = 'icon';

  const inTickle = typeof isTickleModeActive !== 'undefined' && isTickleModeActive;
  const gauge = typeof tickleLaughGauge !== 'undefined' ? tickleLaughGauge : 0;
  if (inTickle) {
    updateTickleFaceWipe(gauge >= 100, false, false);
  } else {
    updateNormalModeFaceWipe(normalWipeMoodKey, false);
  }
}

function setupTickleFaceWipeDrag() {
  const wipe = document.getElementById('mashiroTickleFaceWipe');
  if (!wipe || tickleFaceWipeDragInitDone) return;
  tickleFaceWipeDragInitDone = true;

  wipe.removeAttribute('onclick');

  let isDragging = false;
  let moved = false;
  let startClientX = 0;
  let startClientY = 0;
  let originX = 0;
  let originY = 0;

  const clampPosition = (x, y) => {
    const parent = wipe.parentElement;
    if (!parent) return { x, y };
    const pRect = parent.getBoundingClientRect();
    const wRect = wipe.getBoundingClientRect();
    const maxX = Math.max(0, pRect.width - wRect.width);
    const maxY = Math.max(0, pRect.height - wRect.height);
    return {
      x: Math.max(0, Math.min(maxX, x)),
      y: Math.max(0, Math.min(maxY, y))
    };
  };

  const onStart = (cx, cy) => {
    isDragging = true;
    moved = false;
    startClientX = cx;
    startClientY = cy;
    originX = tickleFaceWipePos.x;
    originY = tickleFaceWipePos.y;
    wipe.style.transition = 'none';
  };

  const onMove = (cx, cy) => {
    if (!isDragging) return;
    const dx = cx - startClientX;
    const dy = cy - startClientY;
    if (Math.hypot(dx, dy) > 6) {
      moved = true;
    }
    if (moved && tickleFaceWipeMode !== 'fullscreen') {
      const next = clampPosition(originX + dx, originY + dy);
      tickleFaceWipePos = next;
      wipe.style.left = `${next.x}px`;
      wipe.style.top = `${next.y}px`;
    }
  };

  const onEnd = () => {
    if (!isDragging) return;
    isDragging = false;
    wipe.style.transition = 'all 0.2s ease';
    if (!moved) {
      cycleTickleFaceWipeSize();
    }
  };

  wipe.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      e.stopPropagation();
      onStart(e.touches[0].clientX, e.touches[0].clientY);
    }
  }, { passive: true });

  wipe.addEventListener('touchmove', (e) => {
    if (isDragging && e.touches.length === 1) {
      e.preventDefault();
      e.stopPropagation();
      onMove(e.touches[0].clientX, e.touches[0].clientY);
    }
  }, { passive: false });

  wipe.addEventListener('touchend', (e) => {
    e.stopPropagation();
    onEnd();
  });

  wipe.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onStart(e.clientX, e.clientY);
    const handleMouseMove = (mv) => onMove(mv.clientX, mv.clientY);
    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      onEnd();
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  });
}

function renderFaceWipeContent(src, isHighlight, triggerShake, badgeLabelOverride = null) {
  const wipe = document.getElementById('mashiroTickleFaceWipe');
  if (!wipe) return;
  setupTickleFaceWipeDrag();

  if (!src) {
    wipe.style.display = 'none';
    return;
  }

  const inTickle = typeof isTickleModeActive !== 'undefined' && isTickleModeActive;
  wipe.style.display = 'block';
  wipe.style.touchAction = 'none';
  wipe.style.zIndex = '10';
  const borderCol = isHighlight ? '#ec4899' : 'rgba(255,126,179,0.95)';
  wipe.style.borderColor = borderCol;

  if (tickleFaceWipeMode === 'icon') {
    wipe.style.left = `${tickleFaceWipePos.x}px`;
    wipe.style.top = `${tickleFaceWipePos.y}px`;
    wipe.style.right = 'auto';
    wipe.style.bottom = 'auto';
    wipe.style.width = 'auto';
    wipe.style.height = 'auto';
    wipe.style.padding = '7px 12px';
    wipe.style.borderRadius = '999px';
    wipe.style.background = inTickle ? 'rgba(236,72,153,0.92)' : 'rgba(242,68,139,0.9)';
    wipe.innerHTML = `<span style="font-size:11.5px;font-weight:800;color:#fff;white-space:nowrap;">😊 顔ワイプ（タップで小）</span>`;
    return;
  }

  wipe.style.background = 'rgba(15,23,42,0.8)';

  if (tickleFaceWipeMode === 'normal') {
    wipe.style.left = `${tickleFaceWipePos.x}px`;
    wipe.style.top = `${tickleFaceWipePos.y}px`;
    wipe.style.width = '128px';
    wipe.style.height = '128px';
    wipe.style.padding = '0';
    wipe.style.borderRadius = '50%';
    const badgeText = badgeLabelOverride || (isHighlight ? '💥小(タップで大)' : '😊小(タップで大)');
    wipe.innerHTML = `
      <img src="${src}" alt="顔アップ" style="width:100%;height:100%;object-fit:cover;object-position:center 15%;display:block;border-radius:50%;">
      <div style="position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,rgba(15,23,42,0.86));color:#fff;font-size:9px;font-weight:800;text-align:center;padding:8px 4px 4px 4px;letter-spacing:0.01em;">
        ${badgeText}
      </div>
    `;
  } else if (tickleFaceWipeMode === 'large') {
    wipe.style.left = `${tickleFaceWipePos.x}px`;
    wipe.style.top = `${tickleFaceWipePos.y}px`;
    wipe.style.width = '164px';
    wipe.style.height = '164px';
    wipe.style.padding = '0';
    wipe.style.borderRadius = '50%';
    const badgeText = badgeLabelOverride || (isHighlight ? '💥大(タップで全画面)' : '🔍大(タップで全画面)');
    wipe.innerHTML = `
      <img src="${src}" alt="顔アップ" style="width:100%;height:100%;object-fit:cover;object-position:center 15%;display:block;border-radius:50%;">
      <div style="position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,rgba(15,23,42,0.86));color:#fff;font-size:9px;font-weight:800;text-align:center;padding:8px 4px 5px 4px;letter-spacing:0.01em;">
        ${badgeText}
      </div>
    `;
  } else {
    wipe.style.left = '6px';
    wipe.style.top = '6px';
    wipe.style.width = 'calc(100% - 12px)';
    wipe.style.height = 'calc(100% - 12px)';
    wipe.style.padding = '0';
    wipe.style.borderRadius = '18px';
    wipe.innerHTML = `
      <img src="${src}" alt="顔アップ全画面" style="width:100%;height:100%;object-fit:contain;background:rgba(15,23,42,0.94);display:block;border-radius:15px;">
      <div style="position:absolute;bottom:10px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.84);color:#fff;font-size:10.5px;font-weight:800;padding:4px 12px;border-radius:999px;border:1px solid rgba(255,255,255,0.3);white-space:nowrap;">
        ⛶ 全画面（タップでアイコンへ）
      </div>
    `;
  }

  if (triggerShake && tickleFaceWipeMode !== 'fullscreen' && tickleFaceWipeMode !== 'icon') {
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

function updateNormalModeFaceWipe(moodKey = 'normal', triggerShake = false) {
  if (typeof isTickleModeActive !== 'undefined' && isTickleModeActive) return;
  normalWipeMoodKey = moodKey || 'normal';
  const src = getNormalWipeImageSrc(normalWipeMoodKey);
  const moodLabel = (typeof MOOD_META !== 'undefined' && MOOD_META[normalWipeMoodKey])
    ? MOOD_META[normalWipeMoodKey].label
    : '';
  renderFaceWipeContent(src, normalWipeMoodKey === 'shy' || normalWipeMoodKey === 'love', triggerShake, moodLabel);
}

function updateTickleFaceWipe(isHighlight = false, triggerShake = false, pickNewFace = true) {
  const wipe = document.getElementById('mashiroTickleFaceWipe');
  if (!wipe) return;

  const inTickle = typeof isTickleModeActive !== 'undefined' && isTickleModeActive;
  const gauge = typeof tickleLaughGauge !== 'undefined' ? tickleLaughGauge : 0;
  if (!inTickle || gauge < 100) {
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

  renderFaceWipeContent(src, isHighlight, triggerShake, null);
}

// =========================================================
// 3. 着せ替え＆テーマカラー・画像アップロード・PWAアイコン生成
// =========================================================

function openDressupModal() {
  cancelCostumeEdit();
  renderDressupModalContent();
  document.getElementById('dressupModal').classList.add('show');
}

function renderDressupModalContent() {
  const cosGrid = document.getElementById('dressupCostumeGrid');
  if (cosGrid) {
    const list = appData.costumes || [];
    cosGrid.innerHTML = list.map(cos => {
      const isActive = cos.id === appData.activeCostumeId;
      const imgs = getCostumeImages(cos.id);
      const thumbSrc = imgs.normal || Object.values(imgs).find(v => v) || '';
      const isValidImg = thumbSrc && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(thumbSrc);
      const moodKeys = typeof MOOD_META !== 'undefined' ? Object.keys(MOOD_META) : [];
      const setCount = moodKeys.filter(k => imgs[k] && imgs[k].length > 0).length;
      const jsId = escapeHtml(escapeJsStr(cos.id));
      const tMeta = THEME_META[cos.theme] || THEME_META.pink;
      const objPos = (typeof FACE_POS_MAP !== 'undefined' && FACE_POS_MAP[cos.facePos]) || 'center 15%';
      const shyBonus = Number(cos.shyBonus) || 0;
      const shyTagHtml = shyBonus > 0 ? `<span class="badge" style="font-size:9.5px;padding:1px 6px;margin-top:3px;">💓 照れ+${shyBonus}</span>` : '';
      return `
        <div class="costume-card ${isActive ? 'active' : ''}" onclick="selectCostume('${jsId}')">
          <div class="costume-card-thumb">
            ${isValidImg ? `<img src="${thumbSrc}" alt="${escapeHtml(cos.name)}" style="object-position:${objPos};">` : getDefaultMashiroSVG('normal', cos.theme)}
          </div>
          <div style="font-size:12px;font-weight:800;color:var(--text);">${escapeHtml(cos.icon || '👗')} ${escapeHtml(cos.name)}</div>
          <div style="font-size:10px;color:var(--text-sub);margin-top:2px;">画像 ${setCount}/8枚 ・ ${escapeHtml(tMeta.label.split(' ')[1] || '')}</div>
          ${shyTagHtml}
          <div style="display:flex;gap:4px;justify-content:center;margin-top:6px;" onclick="event.stopPropagation()">
            <button type="button" class="icon-btn" style="padding:2px 7px;font-size:10px;" onclick="startEditCostume('${jsId}')">✏️ 編集</button>
            ${list.length > 1 ? `<button type="button" class="icon-btn" style="padding:2px 7px;font-size:10px;color:var(--red);" onclick="deleteCostumeItem('${jsId}')">🗑️</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  const themeRow = document.getElementById('dressupThemeSwatches');
  if (themeRow) {
    themeRow.innerHTML = Object.entries(THEME_META).map(([tKey, meta]) => `
      <button type="button" class="theme-swatch-btn ${appData.theme === tKey ? 'active' : ''}" onclick="selectManualTheme('${tKey}')">
        <span class="theme-dot" style="background:${meta.dot};"></span>
        <span>${escapeHtml(meta.label)}</span>
      </button>
    `).join('');
  }
}

function selectCostume(costumeId) {
  const target = (appData.costumes || []).find(c => c.id === costumeId);
  if (!target) return;
  appData.activeCostumeId = target.id;
  if (target.theme && THEME_META[target.theme]) {
    applyAppTheme(target.theme);
  }
  saveData();
  closeModal('dressupModal');
  if (typeof renderExportTab === 'function') renderExportTab();
  updateAppIcons();
  if (typeof speakCostumeChanged === 'function') speakCostumeChanged(target);
  showToast(`${target.icon || '👗'}「${target.name}」にお着替えしたよっ♡`);
}

function selectManualTheme(themeKey) {
  applyAppTheme(themeKey);
  const activeCos = getActiveCostume();
  if (activeCos) {
    activeCos.theme = themeKey;
  }
  saveData();
  renderDressupModalContent();
  if (typeof renderExportTab === 'function') renderExportTab();
  if (typeof setMashiroMoodAndSpeech === 'function') setMashiroMoodAndSpeech(currentMood, '', { skipChat: true });
  showToast(`🎨 テーマカラーを「${THEME_META[themeKey].label}」に変えたよっ♪`);
}

function startEditCostume(id) {
  const cos = (appData.costumes || []).find(c => c.id === id);
  if (!cos) return;
  editingCostumeId = id;
  document.getElementById('costumeFormHeading').textContent = `✏️「${cos.name}」の設定を編集中`;
  document.getElementById('cosCancelEditBtn').style.display = 'inline-flex';
  document.getElementById('cosSubmitBtn').textContent = '💖 衣装設定を保存する';
  document.getElementById('cosIcon').value = cos.icon || '👗';
  document.getElementById('cosName').value = cos.name || '';
  document.getElementById('cosTheme').value = cos.theme || 'pink';
  document.getElementById('cosFacePos').value = cos.facePos || 'top';
  const shyInp = document.getElementById('cosShyBonus');
  if (shyInp) shyInp.value = Number(cos.shyBonus) || 0;
  document.getElementById('cosCustomLines').value = Array.isArray(cos.customLines) ? cos.customLines.join('\n') : '';
}

function cancelCostumeEdit() {
  editingCostumeId = null;
  const h = document.getElementById('costumeFormHeading');
  if (!h) return;
  h.textContent = '＋ 新しい着せ替え衣装を追加';
  document.getElementById('cosCancelEditBtn').style.display = 'none';
  document.getElementById('cosSubmitBtn').textContent = '💖 新しい衣装を追加する';
  document.getElementById('cosIcon').value = '👗';
  document.getElementById('cosName').value = '';
  document.getElementById('cosTheme').value = 'pink';
  document.getElementById('cosFacePos').value = 'top';
  const shyInp = document.getElementById('cosShyBonus');
  if (shyInp) shyInp.value = 0;
  document.getElementById('cosCustomLines').value = '';
}

function saveCostumeForm() {
  const icon = document.getElementById('cosIcon').value.trim() || '👗';
  const name = document.getElementById('cosName').value.trim();
  const theme = document.getElementById('cosTheme').value || 'pink';
  const facePos = document.getElementById('cosFacePos').value || 'top';
  const shyBonus = Math.max(0, Math.min(100, Number(document.getElementById('cosShyBonus')?.value) || 0));
  const customLines = document.getElementById('cosCustomLines').value
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean);

  if (!name) {
    showToast('⚠️ 衣装の名前を入れてね〜');
    return;
  }

  if (editingCostumeId) {
    const target = (appData.costumes || []).find(c => c.id === editingCostumeId);
    if (target) {
      target.icon = icon;
      target.name = name;
      target.theme = theme;
      target.facePos = facePos;
      target.shyBonus = shyBonus;
      target.customLines = customLines;
      if (target.id === appData.activeCostumeId) {
        applyAppTheme(theme);
        if (typeof resetMashiroShyToCostumeBase === 'function') resetMashiroShyToCostumeBase();
      }
    }
    showToast(`✨ 衣装「${name}」を更新したよっ！`);
  } else {
    const newId = genUniqueId('cos');
    appData.costumes.push({ id: newId, icon, name, theme, facePos, shyBonus, customLines });
    costumeImagesCache[newId] = getEmptyImagesMap();
    appData.activeCostumeId = newId;
    applyAppTheme(theme);
    if (typeof resetMashiroShyToCostumeBase === 'function') resetMashiroShyToCostumeBase();
    showToast(`👗 新しい衣装「${name}」を追加して着替えたよっ♡`);
  }

  saveData();
  cancelCostumeEdit();
  renderDressupModalContent();
  if (typeof renderExportTab === 'function') renderExportTab();
  updateAppIcons();
  if (typeof setMashiroMoodAndSpeech === 'function') setMashiroMoodAndSpeech(currentMood, '', { skipChat: true });
}

async function deleteCostumeItem(id) {
  if ((appData.costumes || []).length <= 1) {
    showToast('⚠️ 最後の1着は削除できないよ〜');
    return;
  }
  appData.costumes = appData.costumes.filter(c => c.id !== id);
  await MashiroImageDB.deleteCostumeImages(id);

  if (appData.activeCostumeId === id) {
    const next = appData.costumes[0];
    appData.activeCostumeId = next.id;
    applyAppTheme(next.theme);
    if (typeof resetMashiroShyToCostumeBase === 'function') resetMashiroShyToCostumeBase();
  }
  saveData();
  renderDressupModalContent();
  if (typeof renderExportTab === 'function') renderExportTab();
  updateAppIcons();
  if (typeof setMashiroMoodAndSpeech === 'function') setMashiroMoodAndSpeech(currentMood, '', { skipChat: true });
  showToast('🗑️ 衣装を削除したよっ');
}

function handleMashiroImageUpload(moodKey, event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const activeCos = getActiveCostume();
  if (!activeCos) return;

  const isSharedSlot = String(moodKey || '').startsWith('tickle_') || String(moodKey || '').startsWith('normal_wipe_');
  const sharedKey = typeof TICKLE_SHARED_IMAGE_KEY !== 'undefined' ? TICKLE_SHARED_IMAGE_KEY : '__tickle_shared__';
  const targetStorageId = isSharedSlot ? sharedKey : activeCos.id;
  const targetCosName = activeCos.name;

  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = async () => {
      const canvas = document.createElement('canvas');
      const maxSide = 1200;
      let w = img.width;
      let h = img.height;
      if (w > maxSide || h > maxSide) {
        if (w > h) { h = Math.round(h * (maxSide / w)); w = maxSide; }
        else { w = Math.round(w * (maxSide / h)); h = maxSide; }
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const webpData = canvas.toDataURL('image/webp', 0.92);
      const finalData = webpData.startsWith('data:image/webp')
        ? webpData
        : canvas.toDataURL('image/jpeg', 0.92);

      const currentMap = { ...getEmptyImagesMap(), ...getCostumeImages(targetStorageId) };
      currentMap[moodKey] = finalData;
      const ok = await MashiroImageDB.setCostumeImages(targetStorageId, currentMap);

      lastSquareIconSourceKey = '';
      if (typeof renderExportTab === 'function') renderExportTab();
      if (typeof MOOD_META !== 'undefined' && MOOD_META[moodKey]) {
        setMashiroMoodAndSpeech(moodKey, `「${targetCosName}」の ${MOOD_META[moodKey].slotName} イラストを高画質でセットしたよっ♡ どうかな、似合ってる？♪`);
      } else if (String(moodKey || '').startsWith('normal_wipe_')) {
        const subMood = moodKey.replace('normal_wipe_', '');
        const slotTitle = (typeof MOOD_META !== 'undefined' && MOOD_META[subMood]) ? MOOD_META[subMood].slotName : 'ノーマル顔ワイプ';
        setMashiroMoodAndSpeech(subMood, `全衣装共通のノーマル顔ワイプ（${slotTitle}）を登録したよっ♡ 全身拡大のノーマルモードで表示されるよ♪`);
      } else {
        const tickleMeta = (typeof ALL_TICKLE_SLOTS !== 'undefined')
          ? ALL_TICKLE_SLOTS.find(s => s.key === moodKey)
          : null;
        const slotTitle = tickleMeta ? tickleMeta.label : 'くすぐり専用';
        setMashiroMoodAndSpeech('shy', `全衣装共通のくすぐりイラスト（${slotTitle}）を登録したよっ♡ どの衣装に着替えても使えるよ♪`);
      }
      updateAppIcons();
      showToast(ok ? '🎀 高画質でマシロのイラストを保存したよっ！' : '⚠️ 保存領域がいっぱいかも…');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function clearMashiroImage(moodKey) {
  const activeCos = getActiveCostume();
  if (!activeCos) return;

  const isSharedSlot = String(moodKey || '').startsWith('tickle_') || String(moodKey || '').startsWith('normal_wipe_');
  if (isSharedSlot) {
    const sharedKey = typeof TICKLE_SHARED_IMAGE_KEY !== 'undefined' ? TICKLE_SHARED_IMAGE_KEY : '__tickle_shared__';
    const sharedMap = { ...getEmptyImagesMap(), ...getCostumeImages(sharedKey) };
    sharedMap[moodKey] = '';
    await MashiroImageDB.setCostumeImages(sharedKey, sharedMap);

    for (const cos of (appData.costumes || [])) {
      const cMap = getCostumeImages(cos.id);
      if (cMap && cMap[moodKey]) {
        const updated = { ...cMap, [moodKey]: '' };
        await MashiroImageDB.setCostumeImages(cos.id, updated);
      }
    }
  } else {
    const currentMap = { ...getEmptyImagesMap(), ...getCostumeImages(activeCos.id) };
    currentMap[moodKey] = '';
    await MashiroImageDB.setCostumeImages(activeCos.id, currentMap);
  }

  lastSquareIconSourceKey = '';
  if (typeof renderExportTab === 'function') renderExportTab();
  updateAppIcons();
  if (typeof setMashiroMoodAndSpeech === 'function') setMashiroMoodAndSpeech(currentMood, '', { skipChat: true });
  showToast('イラストをリセットしたよっ');
}

function buildSquarePwaIconDataUrl(srcDataUrl, facePos = 'top', bgColor = '#fff0f6') {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const size = 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, size, size);

        const sw = img.width;
        const sh = img.height;
        const cropSide = Math.min(sw, sh);
        const sx = Math.max(0, Math.round((sw - cropSide) / 2));

        let sy = 0;
        if (sh > cropSide) {
          if (facePos === 'center') sy = Math.round((sh - cropSide) * 0.45);
          else if (facePos === 'bottom') sy = Math.round((sh - cropSide) * 0.85);
          else sy = Math.round((sh - cropSide) * 0.12);
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, size, size);

        resolve(canvas.toDataURL('image/png'));
      } catch (e) {
        resolve(srcDataUrl);
      }
    };
    img.onerror = () => resolve(srcDataUrl);
    img.src = srcDataUrl;
  });
}

function buildStealthPwaIconDataUrl() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#334155');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.beginPath();
  ctx.roundRect(76, 76, 360, 360, 64);
  ctx.fill();

  const bars = [
    { x: 148, y: 245, w: 52, h: 125, color: '#94a3b8' },
    { x: 230, y: 185, w: 52, h: 185, color: '#38bdf8' },
    { x: 312, y: 140, w: 52, h: 230, color: '#34d399' }
  ];
  bars.forEach(b => {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
  });

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(124, 378);
  ctx.lineTo(388, 378);
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

async function updateAppIcons() {
  const apple = document.getElementById('apple-touch-icon');
  const fav = document.getElementById('favicon-icon');
  const manifestLink = document.getElementById('pwa-manifest');
  const isStealth = Boolean(appData && appData.stealthMode);

  if (isStealth) {
    const stealthIconUrl = buildStealthPwaIconDataUrl();
    if (apple) apple.href = stealthIconUrl;
    if (fav) fav.href = stealthIconUrl;

    if (manifestLink && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
      const stealthManifest = {
        name: 'スマート家計簿',
        short_name: '家計簿',
        start_url: location.href.split('#')[0],
        display: 'standalone',
        background_color: '#f1f5f9',
        theme_color: '#334155',
        icons: [{ src: stealthIconUrl, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }]
      };
      try {
        if (dynamicManifestBlobUrl) URL.revokeObjectURL(dynamicManifestBlobUrl);
        const blob = new Blob([JSON.stringify(stealthManifest)], { type: 'application/manifest+json' });
        dynamicManifestBlobUrl = URL.createObjectURL(blob);
        manifestLink.href = dynamicManifestBlobUrl;
      } catch (e) {}
    }
    return;
  }

  const activeCos = getActiveCostume();
  const imgs = activeCos ? getCostumeImages(activeCos.id) : {};
  const rawSrc = imgs.normal || Object.values(imgs).find(v => v) || '';
  const hasValidImg = rawSrc && /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(rawSrc);
  const tMeta = THEME_META[appData.theme] || THEME_META.pink;

  let finalIconUrl = '';
  if (hasValidImg) {
    const facePos = (activeCos && activeCos.facePos) || 'top';
    const cacheKey = `${activeCos.id}_${facePos}_${rawSrc.slice(0, 48)}_${rawSrc.length}`;
    if (cacheKey === lastSquareIconSourceKey && cachedSquareIconDataUrl) {
      finalIconUrl = cachedSquareIconDataUrl;
    } else {
      finalIconUrl = await buildSquarePwaIconDataUrl(rawSrc, facePos, tMeta.bg);
      lastSquareIconSourceKey = cacheKey;
      cachedSquareIconDataUrl = finalIconUrl;
    }
    if (apple) apple.href = finalIconUrl;
    if (fav) fav.href = finalIconUrl;
  } else {
    const fallbackSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Crect width='512' height='512' rx='112' fill='%23ff69a5'/%3E%3Ctext x='256' y='336' font-size='280' text-anchor='middle'%3E🎀%3C/text%3E%3C/svg%3E";
    if (apple) apple.href = fallbackSvg;
    if (fav) fav.href = fallbackSvg;
  }

  if (manifestLink && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
    const iconEntry = hasValidImg && finalIconUrl
      ? [{ src: finalIconUrl, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }]
      : [{
          src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Crect width='512' height='512' rx='112' fill='%23ff69a5'/%3E%3Ctext x='256' y='336' font-size='280' text-anchor='middle'%3E🎀%3C/text%3E%3C/svg%3E",
          sizes: '512x512',
          type: 'image/svg+xml',
          purpose: 'any maskable'
        }];

    const manifestObj = {
      name: 'マシロの愛妻家計簿 DX',
      short_name: 'マシロ家計簿',
      start_url: location.href.split('#')[0],
      display: 'standalone',
      background_color: tMeta.bg,
      theme_color: tMeta.metaColor,
      icons: iconEntry
    };
    try {
      if (dynamicManifestBlobUrl) URL.revokeObjectURL(dynamicManifestBlobUrl);
      const blob = new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' });
      dynamicManifestBlobUrl = URL.createObjectURL(blob);
      manifestLink.href = dynamicManifestBlobUrl;
    } catch (e) {}
  }
}

// =========================================================
// 4. ペルソナ設定UI ＆ 📌好み・重要ルール ＋ 📅記憶カレンダー
// =========================================================

function renderMashiroPersonaAndMemoryUi() {
  if (typeof getMashiroPersona !== 'function') return;
  const p = getMashiroPersona();
  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el && document.activeElement !== el) el.value = v || '';
  };

  setVal('memPersonaName', p.name);
  setVal('memPersonaAge', p.age);
  setVal('memPersonaFirstPerson', p.firstPerson);
  setVal('memPersonaUserCall', p.userCall);
  setVal('memPersonaBirthday', p.birthday);
  setVal('memPersonaBloodType', p.bloodType);
  setVal('memPersonaHeight', p.height);
  setVal('memPersonaFavorites', p.favorites);
  setVal('memPersonaDislikes', p.dislikes);
  setVal('memPersonaAnniversary', p.anniversary);
  setVal('memPersonaPreset', p.personalityPreset || 'standard');
  setVal('memPersonaPersonality', p.personalityText);
  setVal('memPersonaTone', p.toneText);
  setVal('memPersonaCoreRules', p.coreRules);

  const pamperEl = document.getElementById('memPersonaPamper');
  const pamperLbl = document.getElementById('memPamperValueLabel');
  if (pamperEl) pamperEl.value = p.pamperLevel ?? 70;
  if (pamperLbl) pamperLbl.textContent = `${p.pamperLevel ?? 70}%`;

  const autoChk = document.getElementById('memAutoLearnChk');
  if (autoChk) autoChk.checked = p.autoLearnEnabled !== false;

  renderMashiroEpisodesList();
}

function applyPersonaPresetToForm(presetKey) {
  if (typeof PERSONALITY_PRESETS === 'undefined' || !PERSONALITY_PRESETS[presetKey]) return;
  if (presetKey === 'custom') return;
  const preset = PERSONALITY_PRESETS[presetKey];
  const pEl = document.getElementById('memPersonaPersonality');
  const tEl = document.getElementById('memPersonaTone');
  if (pEl && preset.personality) pEl.value = preset.personality;
  if (tEl && preset.tone) tEl.value = preset.tone;
}

async function saveMashiroPersonaFromUi() {
  if (typeof MashiroMemoryDB === 'undefined') return;
  const getVal = (id) => String(document.getElementById(id)?.value || '').trim();
  const updated = {
    name: getVal('memPersonaName') || 'マシロ',
    age: getVal('memPersonaAge') || '20歳',
    firstPerson: getVal('memPersonaFirstPerson') || 'ボク',
    userCall: getVal('memPersonaUserCall') || 'だいきくん',
    birthday: getVal('memPersonaBirthday'),
    bloodType: getVal('memPersonaBloodType'),
    height: getVal('memPersonaHeight'),
    favorites: getVal('memPersonaFavorites'),
    dislikes: getVal('memPersonaDislikes'),
    anniversary: getVal('memPersonaAnniversary'),
    personalityPreset: getVal('memPersonaPreset') || 'standard',
    personalityText: getVal('memPersonaPersonality'),
    toneText: getVal('memPersonaTone'),
    coreRules: getVal('memPersonaCoreRules'),
    pamperLevel: Number(document.getElementById('memPersonaPamper')?.value ?? 70),
    autoLearnEnabled: Boolean(document.getElementById('memAutoLearnChk')?.checked)
  };
  await MashiroMemoryDB.savePersona(updated);
  showToast('💖 マシロのプロフィール＆人格設定を保存したよっ！');
}

function getEpisodeIsoDate(ep) {
  const ts = Number(ep?.createdAt) || Number(ep?.updatedAt) || Date.now();
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftMemoryCalendarMonth(delta) {
  if (!memoryCalendarMonthKey) {
    memoryCalendarMonthKey = getTodayISO().slice(0, 7);
  }
  let [y, m] = memoryCalendarMonthKey.split('-').map(Number);
  m += delta;
  if (m < 1) { m = 12; y -= 1; }
  if (m > 12) { m = 1; y += 1; }
  memoryCalendarMonthKey = `${y}-${String(m).padStart(2, '0')}`;
  selectedMemoryCalendarDate = '';
  renderMashiroEpisodesList();
}

function selectMemoryCalendarDay(isoDate) {
  selectedMemoryCalendarDate = (selectedMemoryCalendarDate === isoDate) ? '' : isoDate;
  renderMashiroEpisodesList();
}

function renderMashiroEpisodesList() {
  const box = document.getElementById('mashiroEpisodesList');
  const badge = document.getElementById('memEpisodeCountBadge');
  if (!box || typeof getMashiroEpisodes !== 'function') return;

  const all = getMashiroEpisodes();
  if (badge) badge.textContent = `全${all.length}件`;

  const q = String(document.getElementById('memSearchInput')?.value || '').trim().toLowerCase();
  const filtered = q
    ? all.filter(ep => `${ep.category} ${ep.text}`.toLowerCase().includes(q))
    : all;

  const permanentCats = ['重要ルール', '好み・習慣', '記念日・イベント'];
  const permanentList = filtered
    .filter(ep => permanentCats.includes(ep.category))
    .sort((a, b) => (Number(b.pinned) - Number(a.pinned)) || ((b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)));

  const diaryList = filtered.filter(ep => !permanentCats.includes(ep.category));

  const todayIso = getTodayISO();
  if (!memoryCalendarMonthKey) {
    memoryCalendarMonthKey = todayIso.slice(0, 7);
  }

  const diaryByDate = {};
  diaryList.forEach(ep => {
    const iso = getEpisodeIsoDate(ep);
    if (!diaryByDate[iso]) diaryByDate[iso] = [];
    diaryByDate[iso].push(ep);
  });

  if (q && diaryList.length > 0) {
    const hasInCurrentMonth = Object.keys(diaryByDate).some(iso => iso.startsWith(memoryCalendarMonthKey));
    if (!hasInCurrentMonth) {
      const firstIso = getEpisodeIsoDate(diaryList[0]);
      memoryCalendarMonthKey = firstIso.slice(0, 7);
    }
  }

  const permanentHtml = `
    <div style="background:var(--pink-50);border:1.5px solid var(--pink-200);border-radius:14px;padding:10px;margin-bottom:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;gap:6px;flex-wrap:wrap;">
        <div style="font-weight:800;font-size:12.5px;color:var(--pink-600);">
          📌 好み・習慣 ／ 重要ルール（${permanentList.length}件）
        </div>
        ${typeof runManualMemoryConsolidation === 'function' ? `
          <button type="button" class="icon-btn" style="padding:3px 9px;font-size:10.5px;font-weight:800;" onclick="runManualMemoryConsolidation()">
            🧹 AIで記憶を整理・統合
          </button>
        ` : ''}
      </div>
      ${permanentList.length === 0
        ? `<div style="text-align:center;color:var(--text-sub);font-size:11.5px;padding:8px;">まだ登録がありません。上の欄から「好み・習慣」や「重要ルール」を追加してねっ♡</div>`
        : permanentList.map(ep => {
            const jsId = escapeHtml(escapeJsStr(ep.id));
            return `
              <div class="tx-item" style="padding:7px 9px;margin-bottom:5px;background:var(--card);">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                  <div style="min-width:0;flex:1;">
                    <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-bottom:2px;">
                      <span class="badge" style="font-size:10px;padding:1px 6px;">${escapeHtml(ep.category)}</span>
                      ${ep.pinned ? '<span class="badge mint" style="font-size:10px;padding:1px 6px;">📌 優先記憶</span>' : ''}
                    </div>
                    <div style="font-size:12px;line-height:1.45;word-break:break-word;">${escapeHtml(ep.text)}</div>
                  </div>
                  <div style="display:flex;gap:4px;flex-shrink:0;">
                    <button type="button" class="icon-btn" style="padding:3px 6px;font-size:11px;${ep.pinned ? 'background:var(--pink-500);color:#fff;' : ''}" onclick="toggleEpisodePinFromUi('${jsId}')" title="優先記憶切替">📌</button>
                    <button type="button" class="icon-btn" style="padding:3px 6px;font-size:11px;color:var(--red);" onclick="deleteEpisodeFromUi('${jsId}')" title="削除">🗑️</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')
      }
    </div>
  `;

  const [calY, calM] = memoryCalendarMonthKey.split('-').map(Number);
  const firstDow = new Date(calY, calM - 1, 1).getDay();
  const daysInMonth = new Date(calY, calM, 0).getDate();
  const dowLabels = ['日', '月', '火', '水', '木', '金', '土'];

  let monthDiaryCount = 0;
  let calCellsHtml = '';

  for (let i = 0; i < firstDow; i++) {
    calCellsHtml += `<div class="cal-cell empty" style="min-height:46px;"></div>`;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${memoryCalendarMonthKey}-${String(d).padStart(2, '0')}`;
    const entries = diaryByDate[iso] || [];
    monthDiaryCount += entries.length;
    const isToday = iso === todayIso;
    const isSelected = iso === selectedMemoryCalendarDate;
    const hasDiary = entries.length > 0;
    const hasDigest = entries.some(e => e.category === '会話ダイジェスト');

    let cls = 'cal-cell ';
    cls += hasDiary ? 'spent ' : 'future ';
    if (isToday) cls += 'today ';
    if (isSelected) cls += 'selected ';

    const stamp = hasDiary ? (hasDigest ? '📖' : '💖') : '';
    const countLabel = hasDiary ? `${entries.length}件` : '';

    calCellsHtml += `
      <div class="${cls}" style="min-height:46px;cursor:pointer;" onclick="selectMemoryCalendarDay('${iso}')">
        <span class="cal-day-num">${d}</span>
        <span class="cal-stamp" style="font-size:13px;">${stamp}</span>
        <span class="cal-amt" style="font-size:9.5px;color:var(--pink-600);font-weight:800;">${countLabel}</span>
      </div>
    `;
  }

  let dayDetailHtml = '';
  if (selectedMemoryCalendarDate) {
    const dayEntries = diaryByDate[selectedMemoryCalendarDate] || [];
    if (dayEntries.length === 0) {
      dayDetailHtml = `
        <div style="margin-top:8px;background:var(--pink-50);border-radius:11px;padding:9px 11px;font-size:12px;color:var(--text-sub);text-align:center;">
          📅 ${escapeHtml(selectedMemoryCalendarDate)} の思い出日記はまだないみたい…♡
        </div>
      `;
    } else {
      dayDetailHtml = `
        <div style="margin-top:8px;background:var(--pink-50);border:1.5px solid var(--pink-300);border-radius:12px;padding:9px 10px;">
          <div style="font-weight:800;font-size:12.5px;color:var(--pink-600);margin-bottom:6px;">
            📖 ${escapeHtml(selectedMemoryCalendarDate)} のマシロの思い出メモ（${dayEntries.length}件）
          </div>
          ${dayEntries.map(ep => {
            const jsId = escapeHtml(escapeJsStr(ep.id));
            return `
              <div class="tx-item" style="padding:7px 9px;margin-bottom:5px;background:var(--card);">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                  <div style="min-width:0;flex:1;">
                    <div style="display:flex;align-items:center;gap:4px;margin-bottom:2px;">
                      <span class="badge ${ep.category === '会話ダイジェスト' ? 'mint' : ''}" style="font-size:10px;padding:1px 6px;">${escapeHtml(ep.category || '思い出・雑談')}</span>
                    </div>
                    <div style="font-size:12px;line-height:1.48;word-break:break-word;">${escapeHtml(ep.text)}</div>
                  </div>
                  <div style="display:flex;gap:4px;flex-shrink:0;">
                    <button type="button" class="icon-btn" style="padding:3px 6px;font-size:11px;${ep.pinned ? 'background:var(--pink-500);color:#fff;' : ''}" onclick="toggleEpisodePinFromUi('${jsId}')" title="優先記憶へ">📌</button>
                    <button type="button" class="icon-btn" style="padding:3px 6px;font-size:11px;color:var(--red);" onclick="deleteEpisodeFromUi('${jsId}')" title="削除">🗑️</button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }
  } else {
    dayDetailHtml = `
      <div style="margin-top:7px;text-align:center;font-size:11.5px;color:var(--text-sub);">
        👆 💖や📖のスタンプがある日付をタップすると、その日の思い出が見られるよっ♪
      </div>
    `;
  }

  const calendarHtml = `
    <div style="background:var(--card);border:1.5px solid var(--pink-200);border-radius:14px;padding:10px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div style="font-weight:800;font-size:12.5px;color:var(--pink-600);">
          📅 思い出・雑談カレンダー（今月 ${monthDiaryCount}件）
        </div>
        <div style="display:flex;align-items:center;gap:5px;">
          <button type="button" class="icon-btn" style="padding:3px 8px;font-size:11px;" onclick="shiftMemoryCalendarMonth(-1)">◀</button>
          <span style="font-weight:800;font-size:12.5px;min-width:74px;text-align:center;">${calY}年${calM}月</span>
          <button type="button" class="icon-btn" style="padding:3px 8px;font-size:11px;" onclick="shiftMemoryCalendarMonth(1)">▶</button>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center;font-size:10.5px;font-weight:800;color:var(--text-sub);margin-bottom:4px;">
        ${dowLabels.map((w, i) => `<div style="color:${i === 0 ? 'var(--red)' : (i === 6 ? 'var(--blue)' : 'var(--text-sub)')};">${w}</div>`).join('')}
      </div>

      <div class="cal-grid" style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;">
        ${calCellsHtml}
      </div>

      ${dayDetailHtml}
    </div>
  `;

  box.innerHTML = permanentHtml + calendarHtml;
}

async function addManualMemoryFromUi() {
  if (typeof MashiroMemoryDB === 'undefined') return;
  const cat = document.getElementById('newMemCategory')?.value || '好み・習慣';
  const inp = document.getElementById('newMemText');
  const text = String(inp?.value || '').trim();
  if (!text) {
    showToast('⚠️ 覚えさせたい内容を入力してね〜');
    return;
  }
  await MashiroMemoryDB.addEpisode({
    text,
    category: cat,
    importance: 4,
    pinned: cat === '重要ルール'
  });
  if (inp) inp.value = '';
  if (!['重要ルール', '好み・習慣', '記念日・イベント'].includes(cat)) {
    const todayIso = getTodayISO();
    memoryCalendarMonthKey = todayIso.slice(0, 7);
    selectedMemoryCalendarDate = todayIso;
  }
  renderMashiroEpisodesList();
  showToast('🧠 新しい記憶を保存したよっ♡');
}

async function toggleEpisodePinFromUi(id) {
  if (typeof getMashiroEpisodes !== 'function' || typeof MashiroMemoryDB === 'undefined') return;
  const target = getMashiroEpisodes().find(e => e.id === id);
  if (!target) return;
  await MashiroMemoryDB.updateEpisode(id, { pinned: !target.pinned });
  renderMashiroEpisodesList();
}

async function deleteEpisodeFromUi(id) {
  if (typeof MashiroMemoryDB === 'undefined') return;
  await MashiroMemoryDB.deleteEpisode(id);
  renderMashiroEpisodesList();
  showToast('🗑️ 記憶を削除したよっ');
}

// =========================================================
// 5. チャット画面：クイック操作開閉 ＆ 画像選択・貼付・D&D・プレビュー
// =========================================================

function toggleChatQuickActions(forceState = null) {
  const drawer = document.getElementById('mashiroQuickActionsDrawer');
  const btn = document.getElementById('toggleQuickActionsBtn');
  if (!drawer || !btn) return;

  const isCurrentlyOpen = drawer.style.display !== 'none';
  const nextOpen = forceState !== null ? Boolean(forceState) : !isCurrentlyOpen;

  drawer.style.display = nextOpen ? 'block' : 'none';
  btn.textContent = nextOpen ? '⚡ クイック操作 ▲' : '⚡ クイック操作 ▼';
  btn.classList.toggle('primary', nextOpen);
}

function renderChatImagePreviewBar() {
  const bar = document.getElementById('chatImagePreviewBar');
  if (!bar) return;

  if (!Array.isArray(pendingChatImages) || pendingChatImages.length === 0) {
    bar.style.display = 'none';
    bar.innerHTML = '';
    return;
  }

  bar.style.display = 'flex';
  bar.innerHTML = pendingChatImages.map((imgObj, idx) => `
    <div style="position:relative;flex-shrink:0;width:58px;height:58px;border-radius:10px;overflow:hidden;border:2px solid var(--pink-400);background:#fff;">
      <img src="${imgObj.dataUrl}" alt="添付画像${idx + 1}" style="width:100%;height:100%;object-fit:cover;">
      <button type="button" onclick="removePendingChatImage(${idx})" title="削除"
              style="position:absolute;top:1px;right:1px;width:18px;height:18px;border-radius:50%;border:none;background:rgba(15,23,42,0.78);color:#fff;font-size:10px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;">✕</button>
    </div>
  `).join('') + `
    <div style="font-size:11px;color:var(--pink-600);font-weight:800;white-space:nowrap;">
      📷 ${pendingChatImages.length}枚添付中（最大4枚）
    </div>
  `;
}

function removePendingChatImage(index) {
  pendingChatImages.splice(index, 1);
  renderChatImagePreviewBar();
}

function clearPendingChatImages() {
  pendingChatImages = [];
  renderChatImagePreviewBar();
}

function compressChatImageFile(file, maxSide = 1280, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        try {
          let w = img.width;
          let h = img.height;
          if (w > maxSide || h > maxSide) {
            if (w > h) {
              h = Math.round(h * (maxSide / w));
              w = maxSide;
            } else {
              w = Math.round(w * (maxSide / h));
              h = maxSide;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          const base64Data = dataUrl.split(',')[1] || '';
          resolve({ mimeType: 'image/jpeg', data: base64Data, dataUrl });
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました'));
    reader.readAsDataURL(file);
  });
}

async function addFilesToPendingChatImages(fileList) {
  const imageFiles = Array.from(fileList || []).filter(f => f && String(f.type || '').startsWith('image/'));
  if (imageFiles.length === 0) return;

  const remainSlots = Math.max(0, 4 - pendingChatImages.length);
  if (remainSlots <= 0) {
    showToast('⚠️ 画像は1回に最大4枚まで添付できるよ〜');
    return;
  }

  const targets = imageFiles.slice(0, remainSlots);
  try {
    const compressed = await Promise.all(targets.map(f => compressChatImageFile(f, 1280, 0.85)));
    pendingChatImages.push(...compressed);
    renderChatImagePreviewBar();
    showToast(`📷 画像を${compressed.length}枚添付したよっ♡ メッセージと一緒に送信してね♪`);
  } catch (err) {
    showToast('⚠️ 画像の読み込みに失敗しちゃった…');
  }
}

function handleChatImageSelect(event) {
  const files = event.target.files;
  if (files && files.length > 0) {
    addFilesToPendingChatImages(files);
  }
  event.target.value = '';
}

function handleChatInputPaste(event) {
  const items = event.clipboardData?.items;
  if (!items) return;
  const imageFiles = [];
  for (let i = 0; i < items.length; i++) {
    if (items[i].type && items[i].type.startsWith('image/')) {
      const f = items[i].getAsFile();
      if (f) imageFiles.push(f);
    }
  }
  if (imageFiles.length > 0) {
    event.preventDefault();
    addFilesToPendingChatImages(imageFiles);
  }
}

function handleChatImageDrop(event) {
  event.preventDefault();
  const card = document.getElementById('mashiroRoomCard');
  if (card) card.classList.remove('drag-over');
  const files = event.dataTransfer?.files;
  if (files && files.length > 0) {
    addFilesToPendingChatImages(files);
  }
}