window.MashiroLive2D = {
  app: null,
  model: null,
  enabled: false,
  modelUrl: './hiyori_free_t08.model3.json',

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
        backgroundAlpha: 0
      });
    }

    if (!this.model) {
      this.model = await PIXI.live2d.Live2DModel.from(this.modelUrl);
      this.app.stage.addChild(this.model);
      this.fit();
      window.addEventListener('resize', () => this.fit());
      window.addEventListener('pointermove', (e) => {
        if (this.enabled && this.model) {
          this.model.focus(e.clientX, e.clientY);
        }
      });
    }
    return true;
  },

  fit(targetEl) {
    const container = targetEl || document.querySelector('#tab-chat .mashiro-avatar-wrap');
    if (!this.model || !container) return;
    if (this.app) this.app.resizeTo = container;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const scale = Math.min(w / 800, h / 1200) * 0.65;
    this.model.scale.set(scale);
    this.model.anchor.set(0.5, 0.5);
    this.model.x = w * 0.5;
    this.model.y = h * 0.9;
  },

  attachToZoom() {
    const canvas = document.getElementById('mashiroLive2DCanvas');
    const stage = document.getElementById('mashiroZoomStage');
    if (!this.enabled || !canvas || !stage) return;
    stage.appendChild(canvas);
    canvas.style.display = 'block';
    const img = stage.querySelector('img');
    if (img) img.style.visibility = 'hidden';
    this.fit(stage);
  },

  attachToChat() {
    const canvas = document.getElementById('mashiroLive2DCanvas');
    const wrap = document.querySelector('#tab-chat .mashiro-avatar-wrap');
    if (!canvas || !wrap) return;
    wrap.appendChild(canvas);
    if (this.enabled) {
      canvas.style.display = 'block';
      this.fit(wrap);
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
        this.fit();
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
  if (localStorage.getItem('mashiro_render_mode') === 'live2d') {
    window.MashiroLive2D.setEnabled(true);
  }

  // おさわりモードの開閉に自動で連動させる
  if (typeof window.openMashiroZoomModal === 'function') {
    const origOpen = window.openMashiroZoomModal;
    window.openMashiroZoomModal = function(...args) {
      const res = origOpen.apply(this, args);
      setTimeout(() => window.MashiroLive2D.attachToZoom(), 30);
      return res;
    };
  }
  if (typeof window.closeMashiroZoomModal === 'function') {
    const origClose = window.closeMashiroZoomModal;
    window.closeMashiroZoomModal = function(...args) {
      window.MashiroLive2D.attachToChat();
      return origClose.apply(this, args);
    };
  }
});