window.MashiroLive2D = {
  app: null,
  model: null,
  enabled: false,
  modelUrl: './hiyori_free_t08.model3.json',

  // ★ 背景画像（空文字 '' なら透明のまま。画像を入れたら裏に表示）
  backgroundUrl: '',

  // ★ 調整済みの基準位置・サイズ
  chatScale: 0.65,
  chatY: 0.8,
  zoomScale: 0.6,
  zoomY: 0.8,

  // 2本指操作用のオフセット・倍率
  userZoom: 1,
  userX: 0,
  userY: 0,
  minZoom: 0.5,
  maxZoom: 3.0,

  _touchState: {
    active: false,
    startDist: 0,
    startZoom: 1,
    startMidX: 0,
    startMidY: 0,
    startUserX: 0,
    startUserY: 0,
    lastTapTime: 0
  },

  async init() {
    const wrap = document.querySelector('#tab-chat .mashiro-avatar-wrap');
    if (!wrap || typeof PIXI === 'undefined' || !PIXI.live2d) return false;

    let canvas = document.getElementById('mashiroLive2DCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'mashiroLive2DCanvas';
      wrap.appendChild(canvas);
    }

    if (!this.app) {
      this.app = new PIXI.Application({
        view: canvas,
        autoStart: true,
        resizeTo: wrap,
        backgroundAlpha: 0,
        resolution: window.devicePixelRatio || 2,
        autoDensity: true,
        antialias: true
      });
    }

    if (!this.model) {
      this.model = await PIXI.live2d.Live2DModel.from(this.modelUrl);
      this.app.stage.addChild(this.model);
      this.fit(wrap, false);

      window.addEventListener('resize', () => this.refreshFit());
      window.addEventListener('pointermove', (e) => {
        if (this.enabled && this.model && !this._touchState.active) {
          this.model.focus(e.clientX, e.clientY);
        }
      });

      this.setupTouchControls();
      this.setupVisibilityHandler();
    } else {
      this.refreshFit();
    }

    this.applyBackground();
    return true;
  },

  // 背景レイヤーの適用
  applyBackground(targetEl) {
    const container = targetEl || this.getCurrentContainer();
    if (!container) return;

    let bg = document.getElementById('mashiroLive2DBg');
    if (!this.backgroundUrl || !this.enabled) {
      if (bg) bg.style.display = 'none';
      return;
    }

    if (!bg) {
      bg = document.createElement('div');
      bg.id = 'mashiroLive2DBg';
      bg.style.position = 'absolute';
      bg.style.inset = '0';
      bg.style.zIndex = '1';
      bg.style.backgroundSize = 'cover';
      bg.style.backgroundPosition = 'center';
      bg.style.pointerEvents = 'none';
    }
    bg.style.backgroundImage = `url("${this.backgroundUrl}")`;
    bg.style.display = 'block';

    // キャンバスのすぐ裏に配置
    const canvas = document.getElementById('mashiroLive2DCanvas');
    if (canvas && canvas.parentNode === container) {
      container.insertBefore(bg, canvas);
    } else {
      container.prepend(bg);
    }
  },

  getCurrentContainer() {
    const zoomModal = document.getElementById('mashiroZoomModal');
    const isZoomOpen = zoomModal && zoomModal.classList.contains('open');
    return isZoomOpen
      ? document.getElementById('mashiroZoomStage')
      : document.querySelector('#tab-chat .mashiro-avatar-wrap');
  },

  // ズーム・移動をリセット
  resetTransform() {
    this.userZoom = 1;
    this.userX = 0;
    this.userY = 0;
    this.refreshFit();
  },

  // 2本指ピンチズーム・スワイプ移動 ＋ ダブルタップリセット（おさわり干渉防止済み）
  setupTouchControls() {
    const getDist = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    const getMid = (t1, t2) => ({
      x: (t1.clientX + t2.clientX) / 2,
      y: (t1.clientY + t2.clientY) / 2
    });

    const isZoomModalOpen = () => {
      const zoomModal = document.getElementById('mashiroZoomModal');
      return Boolean(zoomModal && zoomModal.classList.contains('open'));
    };

    const isInLive2DArea = (target) => {
      const chatTab = document.getElementById('tab-chat');
      const isZoomOpen = isZoomModalOpen();
      const isChatOpen = chatTab && chatTab.classList.contains('active');
      if (!isZoomOpen && !isChatOpen) return false;

      if (target && target.closest('button, input, textarea, select, form, .chat-popup-menu, .line-chat-log')) {
        return false;
      }
      return true;
    };

    const onTouchStart = (e) => {
      if (!this.enabled) return;
      if (!isInLive2DArea(e.target)) return;

      if (e.touches.length === 2) {
        this._touchState.active = true;
        this._touchState.startDist = getDist(e.touches[0], e.touches[1]);
        this._touchState.startZoom = this.userZoom;
        const mid = getMid(e.touches[0], e.touches[1]);
        this._touchState.startMidX = mid.x;
        this._touchState.startMidY = mid.y;
        this._touchState.startUserX = this.userX;
        this._touchState.startUserY = this.userY;
      } else if (e.touches.length === 1 && !isZoomModalOpen()) {
        // おさわりモード中は連続タップ反応と干渉させないため、ダブルタップリセットは通常画面のみ有効
        const now = Date.now();
        if (now - this._touchState.lastTapTime < 280) {
          this.resetTransform();
          this._touchState.lastTapTime = 0;
        } else {
          this._touchState.lastTapTime = now;
        }
      }
    };

    const onTouchMove = (e) => {
      if (!this.enabled || !this._touchState.active || e.touches.length !== 2) return;
      e.preventDefault();
      const dist = getDist(e.touches[0], e.touches[1]);
      const mid = getMid(e.touches[0], e.touches[1]);

      if (this._touchState.startDist > 0) {
        const nextZoom = this._touchState.startZoom * (dist / this._touchState.startDist);
        this.userZoom = Math.min(this.maxZoom, Math.max(this.minZoom, nextZoom));
      }
      this.userX = this._touchState.startUserX + (mid.x - this._touchState.startMidX);
      this.userY = this._touchState.startUserY + (mid.y - this._touchState.startMidY);
      this.refreshFit();
    };

    const onTouchEnd = (e) => {
      if (e.touches.length < 2) {
        this._touchState.active = false;
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true, capture: true });
  },

  // バックグラウンド移行時の省電力停止／復帰時の再描画
  setupVisibilityHandler() {
    document.addEventListener('visibilitychange', () => {
      if (!this.app) return;
      if (document.hidden) {
        this.app.stop();
      } else if (this.enabled) {
        this.app.start();
        this.refreshFit();
      }
    });
  },

  refreshFit() {
    const zoomModal = document.getElementById('mashiroZoomModal');
    const isZoomOpen = zoomModal && zoomModal.classList.contains('open');
    const target = isZoomOpen
      ? document.getElementById('mashiroZoomStage')
      : document.querySelector('#tab-chat .mashiro-avatar-wrap');
    this.fit(target, isZoomOpen);
  },

  fit(targetEl, isZoom = false) {
    const container = targetEl || document.querySelector('#tab-chat .mashiro-avatar-wrap');
    if (!this.model || !container || !this.app) return;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.app.renderer.resize(w, h);

    const sRatio = isZoom ? this.zoomScale : this.chatScale;
    const yRatio = isZoom ? this.zoomY : this.chatY;

    const scale = Math.min(w / 800, h / 1200) * sRatio * this.userZoom;
    this.model.scale.set(scale);
    this.model.anchor.set(0.5, 0.5);
    this.model.x = w * 0.5 + this.userX;
    this.model.y = h * yRatio + this.userY;
  },

  attachToZoom() {
    const canvas = document.getElementById('mashiroLive2DCanvas');
    const stage = document.getElementById('mashiroZoomStage');
    if (!canvas || !stage) return;

    const img = stage.querySelector('img');
    if (!this.enabled) {
      canvas.style.display = 'none';
      this.applyBackground(stage);
      if (img) img.style.visibility = 'visible';
      return;
    }

    stage.appendChild(canvas);
    canvas.style.display = 'block';
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.zIndex = '2';
    this.applyBackground(stage);
    if (img) img.style.visibility = 'hidden';

    requestAnimationFrame(() => this.fit(stage, true));
    setTimeout(() => this.fit(stage, true), 120);
  },

  attachToChat() {
    const canvas = document.getElementById('mashiroLive2DCanvas');
    const wrap = document.querySelector('#tab-chat .mashiro-avatar-wrap');
    if (!canvas || !wrap) return;

    const stage = document.getElementById('mashiroZoomStage');
    const stageImg = stage ? stage.querySelector('img') : null;
    if (stageImg) stageImg.style.visibility = 'visible';

    wrap.appendChild(canvas);
    this.applyBackground(wrap);

    if (this.enabled) {
      canvas.style.display = 'block';
      requestAnimationFrame(() => this.fit(wrap, false));
      setTimeout(() => this.fit(wrap, false), 120);
    } else {
      canvas.style.display = 'none';
      const avatar = document.getElementById('mashiroAvatarDisplay');
      if (avatar) avatar.style.visibility = 'visible';
    }
  },

  async setEnabled(on) {
    const card = document.getElementById('mashiroRoomCard');
    const btn = document.getElementById('chatToggleLive2DBtn');

    if (on) {
      try {
        const ok = await this.init();
        if (!ok) return false;
        this.enabled = true;
        if (card) card.classList.add('live2d-mode');
        if (btn) btn.textContent = '🖼️ イラスト';
        localStorage.setItem('mashiro_render_mode', 'live2d');

        const zoomModal = document.getElementById('mashiroZoomModal');
        if (zoomModal && zoomModal.classList.contains('open')) {
          this.attachToZoom();
        } else {
          this.attachToChat();
        }
        return true;
      } catch (err) {
        alert('Live2D読み込みエラー: ' + (err && err.message ? err.message : err));
        console.error(err);
        return false;
      }
    } else {
      this.enabled = false;
      if (card) card.classList.remove('live2d-mode');
      if (btn) btn.textContent = '🎭 Live2D';
      localStorage.setItem('mashiro_render_mode', 'image');
      this.attachToChat();
      return true;
    }
  },

  async toggle() {
    return await this.setEnabled(!this.enabled);
  }
};

function toggleMashiroLive2D() {
  window.MashiroLive2D.toggle();
}

window.addEventListener('DOMContentLoaded', () => {
  const zoomModal = document.getElementById('mashiroZoomModal');
  if (zoomModal) {
    let lastOpen = zoomModal.classList.contains('open');
    const observer = new MutationObserver(() => {
      const isOpen = zoomModal.classList.contains('open');
      if (isOpen === lastOpen) return;
      lastOpen = isOpen;
      if (!window.MashiroLive2D.enabled) return;

      if (isOpen) {
        setTimeout(() => window.MashiroLive2D.attachToZoom(), 30);
      } else {
        window.MashiroLive2D.attachToChat();
      }
    });
    observer.observe(zoomModal, { attributes: true, attributeFilter: ['class'] });
  }

  if (localStorage.getItem('mashiro_render_mode') === 'live2d') {
    window.MashiroLive2D.setEnabled(true);
  }
});