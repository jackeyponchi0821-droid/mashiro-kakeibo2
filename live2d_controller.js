window.MashiroLive2D = {
  app: null,
  model: null,
  enabled: false,
  modelUrl: './hiyori_free_t08.model3.json', // ひびき試用後、本人の希望でひよりに戻した（hibiki/ のファイルは残してある）
  fallbackModelUrl: './hiyori_free_t08.model3.json',
  _paramStyle: 'camel', // 'camel' = ParamMouthForm型（ひより）、'upper' = PARAM_MOUTH_FORM型（ひびき）
  _paramIds: {
    camel: { eyeLSmile:'ParamEyeLSmile', eyeRSmile:'ParamEyeRSmile', browLForm:'ParamBrowLForm', browRForm:'ParamBrowRForm', browLY:'ParamBrowLY', browRY:'ParamBrowRY', browLAngle:'ParamBrowLAngle', browRAngle:'ParamBrowRAngle', mouthForm:'ParamMouthForm', mouthOpen:'ParamMouthOpenY', cheek:'ParamCheek', eyeLOpen:'ParamEyeLOpen', eyeROpen:'ParamEyeROpen', hairFront:'ParamHairFront', hairSide:'ParamHairSide', hairBack:'ParamHairBack', ribbon:'ParamRibbon', skirt:'ParamSkirt' },
    upper: { browLForm:'PARAM_BROW_L_FORM', browRForm:'PARAM_BROW_R_FORM', browLY:'PARAM_BROW_L_Y', browRY:'PARAM_BROW_R_Y', browLAngle:'PARAM_BROW_L_ANGLE', browRAngle:'PARAM_BROW_R_ANGLE', mouthForm:'PARAM_MOUTH_FORM', mouthOpen:'PARAM_MOUTH_OPEN_Y', cheek:'PARAM_TERE', eyeLOpen:'PARAM_EYE_L_OPEN', eyeROpen:'PARAM_EYE_R_OPEN', hairFront:'PARAM_HAIR_FRONT', hairBack:'PARAM_HAIR_BACK', ribbon:'PARAM_RIBBON' }
  },
  _expressionByMood: { normal:'Normal', happy:'f01', shy:'Blushing', love:'Blushing', proud:'f01', panic:'Surprised', worried:'Sad', cry:'Sad' },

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

  _lipSyncRaf: null,
  _currentMood: 'normal',
  _tapReactStart: 0,
  _lastFlickAt: 0,
  _baseScale: 1,
  _display: {},

  // 感情ごとのLive2Dパラメータ設定
  _emotionPresets: {
    normal:  { eyeLSmile: 0,   eyeRSmile: 0,   browLY: 0,    browRY: 0,    browLAngle: 0,    browRAngle: 0,    mouthForm: 0,    cheek: 0 },
    happy:   { eyeLSmile: 1,   eyeRSmile: 1,   browLY: 0.5,  browRY: 0.5,  browLAngle: 0.1,  browRAngle: 0.1,  mouthForm: 1,    cheek: 0.6 },
    shy:     { eyeLSmile: 0.7, eyeRSmile: 0.7, browLY: -0.3, browRY: -0.3, browLAngle: -0.4, browRAngle: -0.4, mouthForm: 0.6,  cheek: 1 },
    love:    { eyeLSmile: 1,   eyeRSmile: 1,   browLY: 0.3,  browRY: 0.3,  browLAngle: -0.2, browRAngle: -0.2, mouthForm: 1,    cheek: 1 },
    proud:   { eyeLSmile: 0.6, eyeRSmile: 0.6, browLY: 0.4,  browRY: 0.4,  browLAngle: 0.2,  browRAngle: 0.2,  mouthForm: 0.8,  cheek: 0.2 },
    panic:   { eyeLSmile: 0,   eyeRSmile: 0,   browLY: 0.6,  browRY: 0.6,  browLAngle: -0.5, browRAngle: -0.5, mouthForm: -0.8, cheek: 0.4 },
    worried: { eyeLSmile: 0,   eyeRSmile: 0,   browLY: -0.5, browRY: -0.5, browLAngle: -0.6, browRAngle: -0.6, mouthForm: -0.6, cheek: 0 },
    cry:     { eyeLSmile: 0,   eyeRSmile: 0,   browLY: -0.8, browRY: -0.8, browLAngle: -0.9, browRAngle: -0.9, mouthForm: -1,   cheek: 0.6 }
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
      try { if (PIXI.live2d.config) PIXI.live2d.config.sound = false; } catch (e) {}
      try {
        this.model = await PIXI.live2d.Live2DModel.from(this.modelUrl);
      } catch (err) {
        // 試用モデルが読めないときは、元のひよりに戻す
        this.model = await PIXI.live2d.Live2DModel.from(this.fallbackModelUrl);
      }
      try {
        const core = this.model.internalModel.coreModel;
        this._paramStyle = core.getParameterIndex('PARAM_MOUTH_FORM') >= 0 ? 'upper' : 'camel';
      } catch (e) { this._paramStyle = 'camel'; }
      this.app.stage.addChild(this.model);
      this.fit(wrap, false);
      // 待機モーション（Idle）を再生する。終わるたびに次のIdleが自動で選ばれる
      try { this.model.motion('Idle'); } catch (e) {}

      // 毎フレームの描画直前に現在の表情を維持する
      this.app.ticker.add(() => {
        if (!this.enabled || !this.model) return;
        try {
          const core = this.model.internalModel.coreModel;
          const now = performance.now(); const t = now / 1000;
          const mood = this._currentMood;
          const energy = (mood==='happy'||mood==='love') ? 1.7 : mood==='panic' ? 2.2 : (mood==='cry'||mood==='worried') ? 0.55 : 1.15;
          // tap bounce decays over 0.9s
          const tapAge = this._tapReactStart ? (now - this._tapReactStart)/1000 : 99;
          const tap = tapAge < 0.9 ? Math.sin(tapAge*Math.PI*3) * (1-tapAge/0.9) : 0;
          if (this._baseScale) this.model.scale.set(this._baseScale * (1 + Math.abs(tap)*0.035));
          // smooth expression interpolation
          const preset = this._emotionPresets[mood] || this._emotionPresets.normal;
          const lerp=(k,target)=>{ const cur=(k in this._display)?this._display[k]:target; const v=cur+(target-cur)*0.12; this._display[k]=v; return v; };
          const set=(key,v)=>{ const id=this._paramIds[this._paramStyle][key]; if(!id) return; try{core.setParameterValueById(id,v);}catch(e){} };
          set('eyeLSmile', lerp('eyeLSmile', preset.eyeLSmile));
          set('eyeRSmile', lerp('eyeRSmile', preset.eyeRSmile));
          set('browLForm', lerp('browL', preset.browLAngle*1.4 + preset.browLY*0.4));
          set('browRForm', lerp('browR', preset.browRAngle*1.4 + preset.browRY*0.4));
          set('mouthForm', lerp('mouthForm', preset.mouthForm) + tap*0.25);
          set('cheek', lerp('cheek', preset.cheek));
          // blink every ~3.4s
          const blinkPhase = t % 3.4;
          const blink = blinkPhase < 0.16 ? Math.sin(blinkPhase/0.16*Math.PI) : 0;
          const eyeOpen = Math.max(0.05, 1 - blink - ((mood==='happy'||mood==='love'||mood==='shy')?0.18:0));
          set('eyeLOpen', eyeOpen); set('eyeROpen', eyeOpen);
          // 頭・体・腕・呼吸・視線はモーションファイル（motion/）が動かすので、ここでは上書きしない。
          // モーションに無い髪・リボン・スカートだけ、そっと揺らす
          set('hairFront', Math.sin(t*1.8+0.5)*0.7*energy + tap*0.5);
          set('hairSide', Math.sin(t*1.6)*0.8*energy + tap*0.6);
          set('hairBack', Math.sin(t*1.35+1.2)*0.8*energy);
          set('ribbon', Math.sin(t*1.9+0.8)*0.7*energy + tap*0.6);
          set('skirt', Math.sin(t*1.4+0.3)*0.55*energy + tap*0.4);
        } catch (e) {}
      });

      window.addEventListener('resize', () => this.refreshFit());
      window.addEventListener('pointermove', (e) => {
        if (this.enabled && this.model && !this._touchState.active) {
          this.model.focus(e.clientX, e.clientY);
        }
      });

      this.loadTransform();
      this.setupTouchControls();
      this.setupVisibilityHandler();
    } else {
      this.refreshFit();
    }

    this.applyBackground();
    return true;
  },

  // 感情に合わせた表情変更
  setEmotion(mood = 'normal') {
    this._currentMood = mood || 'normal';
    if (!this.enabled || !this.model || !this.model.internalModel) return;
    const core = this.model.internalModel.coreModel;
    if (!core) return;

    const p = this._emotionPresets[this._currentMood] || this._emotionPresets.normal;
    const setParam = (key, val) => {
      const id = this._paramIds[this._paramStyle][key];
      if (!id) return;
      try {
        core.setParameterValueById(id, val);
      } catch (e) {}
    };

    setParam('eyeLSmile', p.eyeLSmile);
    setParam('eyeRSmile', p.eyeRSmile);
    setParam('browLY', p.browLY);
    setParam('browRY', p.browRY);
    setParam('browLAngle', p.browLAngle);
    setParam('browRAngle', p.browRAngle);
    setParam('mouthForm', p.mouthForm);
    setParam('cheek', p.cheek);

    // 表情ファイルがあるモデル（ひびき）は、感情に合わせて表情も切り替える
    if (typeof this.model.expression === 'function') {
      const name = this._expressionByMood[this._currentMood];
      if (name) {
        try {
          const r = this.model.expression(name);
          if (r && typeof r.catch === 'function') r.catch(() => {});
        } catch (e) {}
      }
    }
  },

  // 指定グループのモーションを再生する（終わったら待機モーションに戻る）
  playMotion(group) {
    if (!this.enabled || !this.model || typeof this.model.motion !== 'function') return false;
    try {
      const priority = (window.PIXI && PIXI.live2d && PIXI.live2d.MotionPriority)
        ? PIXI.live2d.MotionPriority.FORCE : 3;
      const p = this.model.motion(group, undefined, priority);
      if (p && typeof p.catch === 'function') p.catch(() => {});
      return true;
    } catch (e) { return false; }
  },

  reactTap() {
    this._tapReactStart = performance.now();
    // フリック直後のタップ判定では、フリックモーションを上書きしない
    if (this._lastFlickAt && performance.now() - this._lastFlickAt < 700) return;
    this.playMotion('Tap');
  },

  // フリックの向きと開始位置から、再生するモーションを選ぶ
  flickMotionGroup(dx, dy, startedOnBody) {
    let group = 'Flick';
    if (Math.abs(dy) >= Math.abs(dx) && dy > 0) group = 'FlickDown';
    else if (startedOnBody) group = 'Flick@Body';
    // そのグループが無いモデル（ひびき等）は Flick に寄せる
    try {
      const defs = this.model.internalModel.motionManager.definitions;
      if (defs && !defs[group] && defs['Flick']) return 'Flick';
    } catch (e) {}
    return group;
  },

  // セリフの長さ（文字数）に合わせて口パク
  startLipSync(text = '') {
    this.stopLipSync();
    if (!this.enabled || !this.model || !this.model.internalModel) return;

    const len = String(text || '').length;
    if (len === 0) return;

    const duration = Math.min(3000, Math.max(500, len * 45));
    const startTime = performance.now();

    const updateMouth = (now) => {
      if (!this.enabled || !this.model || !this.model.internalModel) {
        this.stopLipSync();
        return;
      }

      const elapsed = now - startTime;
      if (elapsed >= duration) {
        this.stopLipSync();
        return;
      }

      const openVal = Math.abs(Math.sin(elapsed * 0.004)) * 0.9;
      try {
        this.model.internalModel.coreModel.setParameterValueById(this._paramIds[this._paramStyle].mouthOpen, openVal);
      } catch (e) {}

      this._lipSyncRaf = requestAnimationFrame(updateMouth);
    };

    this._lipSyncRaf = requestAnimationFrame(updateMouth);
  },

  stopLipSync() {
    if (this._lipSyncRaf) {
      cancelAnimationFrame(this._lipSyncRaf);
      this._lipSyncRaf = null;
    }
    if (this.model && this.model.internalModel) {
      try {
        this.model.internalModel.coreModel.setParameterValueById(this._paramIds[this._paramStyle].mouthOpen, 0);
      } catch (e) {}
    }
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

  resetTransform() {
    this.userZoom = 1;
    this.userX = 0;
    this.userY = 0;
    this.saveTransform();
    this.refreshFit();
  },

  saveTransform() {
    try { localStorage.setItem('mashiro_live2d_transform', JSON.stringify({ zoom: this.userZoom, x: this.userX, y: this.userY })); } catch (e) {}
  },

  loadTransform() {
    try {
      const d = JSON.parse(localStorage.getItem('mashiro_live2d_transform') || 'null');
      if (d) { this.userZoom = d.zoom || 1; this.userX = d.x || 0; this.userY = d.y || 0; }
    } catch (e) {}
  },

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
        this._touchState.flickStart = null;
        this._touchState.active = true;
        this._touchState.startDist = getDist(e.touches[0], e.touches[1]);
        this._touchState.startZoom = this.userZoom;
        const mid = getMid(e.touches[0], e.touches[1]);
        this._touchState.startMidX = mid.x;
        this._touchState.startMidY = mid.y;
        this._touchState.startUserX = this.userX;
        this._touchState.startUserY = this.userY;
      } else if (e.touches.length === 1) {
        // フリック判定用に開始位置を覚える（下半分から始めたら体へのフリック扱い）
        const touch = e.touches[0];
        const container = this.getCurrentContainer();
        const rect = container ? container.getBoundingClientRect() : null;
        this._touchState.flickStart = {
          x: touch.clientX,
          y: touch.clientY,
          t: performance.now(),
          onBody: Boolean(rect && touch.clientY > rect.top + rect.height * 0.55)
        };
        if (!isZoomModalOpen()) {
          const now = Date.now();
          if (now - this._touchState.lastTapTime < 280) {
            this.resetTransform();
            this._touchState.lastTapTime = 0;
          } else {
            this._touchState.lastTapTime = now;
          }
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
        if (this._touchState.active) this.saveTransform();
        this._touchState.active = false;
      }
      // 1本指フリック判定：速く・大きく払ったらフリックモーションを再生する
      const start = this._touchState.flickStart;
      if (e.type === 'touchend' && start && e.touches.length === 0 && e.changedTouches.length === 1) {
        const touch = e.changedTouches[0];
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        const dt = performance.now() - start.t;
        const dist = Math.hypot(dx, dy);
        if (dist >= 60 && dt <= 600 && dist / Math.max(dt, 1) >= 0.25) {
          this._lastFlickAt = performance.now();
          this._tapReactStart = performance.now();
          this.playMotion(this.flickMotionGroup(dx, dy, start.onBody));
        }
      }
      if (e.touches.length === 0) this._touchState.flickStart = null;
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true, capture: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true, capture: true });
  },

  setupVisibilityHandler() {
    document.addEventListener('visibilitychange', () => {
      if (!this.app) return;
      if (document.hidden) {
        this.stopLipSync();
        this.app.stop();
      } else if (this.enabled) {
        this.app.start();
        this.refreshFit();
        this.setEmotion(this._currentMood);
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
    this._baseScale = scale;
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

    if (on) {
      try {
        updateRenderModeSwitch('live2d', true);
        await loadMashiroLive2DLibs();
        const ok = await this.init();
        if (!ok) {
          localStorage.setItem('mashiro_render_mode', 'image');
          updateRenderModeSwitch('image');
          return false;
        }
        this.enabled = true;
        if (this.app) this.app.start();
        this.setEmotion(this._currentMood);
        if (card) card.classList.add('live2d-mode');
        updateRenderModeSwitch('live2d');
        localStorage.setItem('mashiro_render_mode', 'live2d');

        const zoomModal = document.getElementById('mashiroZoomModal');
        if (zoomModal && zoomModal.classList.contains('open')) {
          this.attachToZoom();
        } else {
          this.attachToChat();
        }
        return true;
      } catch (err) {
        localStorage.setItem('mashiro_render_mode', 'image');
        updateRenderModeSwitch('image');
        alert('Live2D読み込みエラー: ' + (err && err.message ? err.message : err));
        console.error(err);
        return false;
      }
    } else {
      this.enabled = false;
      this.stopLipSync();
      if (this.app) this.app.stop();
      if (card) card.classList.remove('live2d-mode');
      updateRenderModeSwitch('image');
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

function updateRenderModeSwitch(mode, loading = false) {
  const imageBtn = document.getElementById('renderModeImageBtn');
  const live2dBtn = document.getElementById('renderModeLive2DBtn');
  if (imageBtn) imageBtn.classList.toggle('active', mode === 'image');
  if (live2dBtn) {
    live2dBtn.classList.toggle('active', mode === 'live2d');
    live2dBtn.textContent = loading ? '⏳ Live2D' : 'Live2D';
  }
}

function setMashiroRenderMode(mode) {
  if (mode === 'live2d') {
    if (window.MashiroLive2D.enabled) { updateRenderModeSwitch('live2d'); return; }
    window.MashiroLive2D.setEnabled(true);
  } else {
    if (!window.MashiroLive2D.enabled) {
      localStorage.setItem('mashiro_render_mode', 'image');
      updateRenderModeSwitch('image');
      return;
    }
    window.MashiroLive2D.setEnabled(false);
  }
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
    updateRenderModeSwitch('live2d');
    window.MashiroLive2D.setEnabled(true);
  } else {
    updateRenderModeSwitch('image');
  }
});

let mashiroLive2DLibsPromise = null;
function loadMashiroLive2DLibs() {
  if (window.PIXI && window.Live2DCubismCore) return Promise.resolve();
  if (mashiroLive2DLibsPromise) return mashiroLive2DLibsPromise;
  const urls = [
    'https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js',
    'https://cdn.jsdelivr.net/npm/pixi.js@6.5.10/dist/browser/pixi.min.js',
    'https://cdn.jsdelivr.net/npm/pixi-live2d-display@0.4.0/dist/cubism4.min.js'
  ];
  mashiroLive2DLibsPromise = urls.reduce((chain, url) => chain.then(() => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = resolve;
    script.onerror = () => reject(new Error('Live2Dライブラリの読み込みに失敗しました'));
    document.head.appendChild(script);
  })), Promise.resolve());
  return mashiroLive2DLibsPromise;
}
