window.MashiroLive2D = {
  app: null,
  model: null,
  enabled: false,
  modelUrl: './hiyori_free_t08.model3.json',

  // ★ ここで通常画面・おさわり画面それぞれの位置とサイズを調整できます
  chatScale: 0.65,
  chatY: 0.8,      // 数字が小さいほど上、大きいほど下
  zoomScale: 0.6,
  zoomY: 0.8,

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
        if (this.enabled && this.model) {
          this.model.focus(e.clientX, e.clientY);
        }
      });
    } else {
      this.refreshFit();
    }
    return true;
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

    const scale = Math.min(w / 800, h / 1200) * sRatio;
    this.model.scale.set(scale);
    this.model.anchor.set(0.5, 0.5);
    this.model.x = w * 0.5;
    this.model.y = h * yRatio;
  },

  attachToZoom() {
    const canvas = document.getElementById('mashiroLive2DCanvas');
    const stage = document.getElementById('mashiroZoomStage');
    if (!canvas || !stage) return;

    const img = stage.querySelector('img');
    if (!this.enabled) {
      canvas.style.display = 'none';
      if (img) img.style.visibility = 'visible';
      return;
    }

    stage.appendChild(canvas);
    canvas.style.display = 'block';
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.zIndex = '2';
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

    // インラインの display を消して、CSS と enabled の状態に正しく従わせる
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
