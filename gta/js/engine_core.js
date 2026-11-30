/* ============================================================================
   VICE LEONIDA: CORE STATE, SAVE SYSTEM, SEQUENTIAL DIALOGUE QUEUE,
   JUMPSCARE & RAGE-BAIT ENGINE, AND PROCEDURAL WEB AUDIO ENGINE
   ============================================================================ */

(function (global) {
  'use strict';

  const SAVE_KEY = 'vice_leonida_save_v2';

  // --- GLOBAL GAME STATE ---
  const GameState = {
    act: 'intro', // 'intro' (Act 1 before evening), 'minecraft' (30s voxel), 'portal' (drop/parachute), 'leonida' (Real GTA VI)
    cash: 500,
    health: 100,
    maxHealth: 100,
    armor: 0,
    wantedLevel: 0,
    wantedTimer: 0,
    character: 'Lucia',
    inVehicle: false,
    currentVehicle: null,
    currentMission: 1,
    leonidaChapter: 1,
    leonidaStep: 0,
    radioPlaying: true,
    inMenu: true,
    isPaused: false,
    modalCount: 0,
    hasKilledFirstPerson: false,
    hasStolenFirstPlane: false,
    hasAnsweredExamQuestion: false,
    hasTriggeredIntroDino: false,
    creeperTriggered: false,
    creeperActive: false,
    timeOfDay: 11.5, // Hours [0..24]. Starts 11:30 AM -> reaches Evening ~17:15 smoothly!
    dayTimeSpeed: 0.26, // In Act 1: ~22s active exploration from 11:30 AM to 17:15 PM Evening!
    leonidaTimeSpeed: 0.26, // Speedy ~1.5-min full Day -> Evening -> Night -> Dawn cycle in Leonida!
    activeCheckpoint: { id: 'safehouse', name: 'Ocean View Safehouse', x: -55, z: -112 },
    currentWeapon: 'fists', // 'fists', 'knife', 'pistol', 'smg', 'shotgun', 'rifle', 'rpg', 'grenade'
    ammo: { pistol: 60, smg: 180, shotgun: 40, rifle: 150, rpg: 12, grenade: 10 },
    isAiming: false,
    isSprinting: false,
    cheatSpeed: false,
    isBusted: false,
    isDead: false,
    isSwimming: false,
    isParachuting: false,
    parachuteDeployed: false,
    dockHeistDone: false,
    vigilanteActive: false,
    vigilanteKills: 0,
    malibuAmbushActive: false,
    malibuGoonsRemaining: 6,
    pizzaStep: 0,
    // Saveable story flags for Leonida
    unlockedRegions: ['Vice City'],
    copsAttackedCount: 0
  };

  // --- SAVE / LOAD SYSTEM ---
  const SaveManager = {
    hasSave() {
      try {
        return !!localStorage.getItem(SAVE_KEY);
      } catch (e) {
        return false;
      }
    },
    saveGame(playerRef, customNote = '') {
      try {
        const pos = (GameState.inVehicle && GameState.currentVehicle)
          ? GameState.currentVehicle.group.position
          : (playerRef ? playerRef.group.position : { x: 250, y: 0, z: 220 });

        const payload = {
          version: 2,
          savedAt: new Date().toISOString(),
          note: customNote || (GameState.act === 'leonida' ? `Chapter ${GameState.leonidaChapter}` : 'Act 1 Intro'),
          act: GameState.act,
          cash: GameState.cash,
          health: GameState.health,
          armor: GameState.armor,
          character: GameState.character,
          currentMission: GameState.currentMission,
          leonidaChapter: GameState.leonidaChapter,
          leonidaStep: GameState.leonidaStep,
          timeOfDay: GameState.timeOfDay,
          currentWeapon: GameState.currentWeapon,
          ammo: Object.assign({}, GameState.ammo),
          activeCheckpoint: GameState.activeCheckpoint,
          unlockedRegions: GameState.unlockedRegions,
          pos: { x: Math.round(pos.x * 10) / 10, y: Math.round(pos.y * 10) / 10, z: Math.round(pos.z * 10) / 10 }
        };
        localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
        ToastManager.show('💾 GAME SAVED! Progress stored safely.');
        try { Sound.playCash(); } catch (e) {}
        return true;
      } catch (e) {
        ToastManager.show('⚠️ Unable to save to storage.');
        return false;
      }
    },
    loadData() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    },
    clearSave() {
      try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    }
  };

  // --- TOAST NOTIFICATION MANAGER (Never gets cut off early or overlapped!) ---
  const ToastManager = {
    _timer: null,
    show(msg, duration = 2900) {
      const toast = document.getElementById('toast');
      if (!toast) return;
      clearTimeout(this._timer);
      toast.innerText = msg;
      toast.style.opacity = '1';
      toast.style.transform = 'translateX(-50%) translateY(0)';
      this._timer = setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(8px)';
      }, duration);
    },
    hide() {
      clearTimeout(this._timer);
      const toast = document.getElementById('toast');
      if (toast) toast.style.opacity = '0';
    }
  };

  // --- SEQUENTIAL DIALOGUE & EVENT QUEUE ---
  // Guarantees every comment/roast stays readable for its full reading time before executing next action!
  const DialogueQueue = {
    _queue: [],
    _current: null,
    _openedAt: 0,
    _minGraceMs: 1400, // Ignore accidental taps in first 1.4s
    _timer: null,

    /**
     * Enqueues a dialog message and optional post-read callback.
     * @param {Object} opts { speaker, message, subtext, duration, onStart, onComplete, priority }
     */
    enqueue(opts) {
      const text = opts.message || '';
      const words = text.trim().split(/\s+/).filter(Boolean).length;
      // Scale read time cleanly: minimum 4.5s, ~420ms per word, or caller-specified duration
      const autoMs = Math.max(4500, Math.min(16000, words * 450 + 2500));
      const item = {
        speaker: opts.speaker || 'Game Dev',
        message: text,
        subtext: opts.subtext || null,
        duration: opts.duration || autoMs,
        onStart: opts.onStart || null,
        onComplete: opts.onComplete || null
      };

      // Avoid queueing duplicate identical consecutive messages
      const last = this._queue.length ? this._queue[this._queue.length - 1] : this._current;
      if (last && last.message === item.message) {
        if (item.onComplete) item.onComplete();
        return;
      }

      this._queue.push(item);
      if (!this._current) {
        this._next();
      }
    },

    _next() {
      clearTimeout(this._timer);
      if (this._queue.length === 0) {
        this._current = null;
        return;
      }
      const item = this._queue.shift();
      this._current = item;
      this._openedAt = performance.now();

      const el = document.getElementById('narrative-dialog');
      const speakerEl = document.getElementById('narrative-speaker-text');
      const iconEl = document.getElementById('narrative-speaker-icon');
      const msgEl = document.getElementById('narrative-message-text');
      const promptEl = document.getElementById('narrative-prompt-text');

      if (speakerEl) speakerEl.innerText = item.speaker;
      if (iconEl) {
        iconEl.innerText = item.speaker.includes('Lucia') ? '👩' : (item.speaker.includes('Jason') ? '🧑' : '👨‍💻');
      }
      if (msgEl) {
        msgEl.innerHTML = `${item.message}${item.subtext ? `<span class="highlight">${item.subtext}</span>` : ''}`;
      }
      if (promptEl) {
        promptEl.innerText = this._queue.length > 0 ? `TAP TO READ NEXT (${this._queue.length} MORE) ▶` : 'TAP TO CONTINUE ▶';
      }

      if (el) {
        el.style.animation = 'narrativeSlideDownIn 0.28s cubic-bezier(0.175, 0.885, 0.32, 1.15) forwards';
        el.style.display = 'block';
      }

      if (item.onStart) {
        try { item.onStart(); } catch (e) { console.error(e); }
      }
      try { Sound.playWhistle(0.035); } catch (e) {}

      this._timer = setTimeout(() => {
        this.dismiss(true);
      }, item.duration);
    },

    dismiss(force = false) {
      if (!this._current) return;
      if (!force && (performance.now() - this._openedAt < this._minGraceMs)) {
        return; // Anti-accidental touch grace period!
      }
      clearTimeout(this._timer);
      const finished = this._current;
      this._current = null;

      const el = document.getElementById('narrative-dialog');
      if (this._queue.length === 0 && el) {
        el.style.animation = 'narrativeSlideOutUp 0.2s ease-in forwards';
        setTimeout(() => {
          if (!this._current && el) {
            el.style.display = 'none';
            el.style.animation = '';
          }
        }, 190);
      }

      if (finished.onComplete) {
        try { finished.onComplete(); } catch (e) { console.error(e); }
      }

      if (this._queue.length > 0) {
        setTimeout(() => this._next(), 180);
      }
    },

    clear() {
      clearTimeout(this._timer);
      this._queue.length = 0;
      this._current = null;
      const el = document.getElementById('narrative-dialog');
      if (el) el.style.display = 'none';
    }
  };

  // --- JUMPSCARE & RAGE-BAIT ENGINE ---
  const JumpscareEngine = {
    _active: false,
    trigger(kind = 'horror', onAfter = null) {
      if (this._active || GameState.inMenu) return;
      this._active = true;
      const overlay = document.getElementById('jumpscare-overlay');
      const faceEl = document.getElementById('jumpscare-face');
      const captionEl = document.getElementById('jumpscare-caption');

      if (faceEl) {
        if (kind === 'creeper') {
          faceEl.innerHTML = this._buildCreeperSVG();
          if (captionEl) captionEl.innerText = 'SSSSSS...!';
        } else if (kind === 'muzan') {
          faceEl.innerHTML = this._buildMuzanSVG();
          if (captionEl) captionEl.innerText = 'INFINITY CASTLE!';
        } else {
          faceEl.innerHTML = this._buildHorrorSVG();
          if (captionEl) captionEl.innerText = 'LOOK BEHIND YOU!!';
        }
      }

      if (overlay) {
        overlay.style.display = 'flex';
        overlay.classList.add('active');
      }

      try { Sound.playJumpscare(); } catch (e) {}

      // Camera intense shake hook
      GameState._jumpscareShake = 0.75;

      setTimeout(() => {
        if (overlay) {
          overlay.classList.remove('active');
          overlay.style.display = 'none';
        }
        GameState._jumpscareShake = 0;
        this._active = false;
        if (onAfter) onAfter();
      }, 780);
    },
    _buildHorrorSVG() {
      return `<svg viewBox="0 0 240 240" width="85vmin" height="85vmin">
        <defs>
          <radialGradient id="hg" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#3a0000"/>
            <stop offset="80%" stop-color="#050000"/>
            <stop offset="100%" stop-color="#000"/>
          </radialGradient>
        </defs>
        <ellipse cx="120" cy="120" rx="92" ry="112" fill="url(#hg)" stroke="#ff0033" stroke-width="3"/>
        <ellipse cx="78" cy="92" rx="22" ry="26" fill="#000"/>
        <ellipse cx="162" cy="92" rx="22" ry="26" fill="#000"/>
        <circle cx="78" cy="92" r="9" fill="#ff0033"/>
        <circle cx="78" cy="92" r="3" fill="#ffffff"/>
        <circle cx="162" cy="92" r="9" fill="#ff0033"/>
        <circle cx="162" cy="92" r="3" fill="#ffffff"/>
        <path d="M110 124 L120 108 L130 124 Z" fill="#000"/>
        <path d="M62 152 Q120 225 178 152 Q120 178 62 152 Z" fill="#000" stroke="#990000" stroke-width="2"/>
        <path d="M72 158 L78 182 L86 162 L94 186 L102 163 L112 188 L120 164 L128 188 L138 163 L146 186 L154 162 L162 182 L168 158" stroke="#f8fafc" stroke-width="4" fill="none"/>
      </svg>`;
    },
    _buildCreeperSVG() {
      return `<svg viewBox="0 0 160 160" width="80vmin" height="80vmin">
        <rect x="0" y="0" width="160" height="160" fill="#22aa33"/>
        <rect x="10" y="10" width="30" height="30" fill="#188024"/>
        <rect x="120" y="20" width="25" height="25" fill="#32cc44"/>
        <rect x="28" y="34" width="34" height="34" fill="#090909"/>
        <rect x="98" y="34" width="34" height="34" fill="#090909"/>
        <rect x="62" y="68" width="36" height="26" fill="#090909"/>
        <rect x="44" y="88" width="72" height="44" fill="#090909"/>
        <rect x="62" y="114" width="36" height="24" fill="#22aa33"/>
      </svg>`;
    },
    _buildMuzanSVG() {
      return `<svg viewBox="0 0 240 240" width="85vmin" height="85vmin">
        <rect x="0" y="0" width="240" height="240" fill="#0c0204"/>
        <circle cx="120" cy="120" r="95" fill="none" stroke="#ff1144" stroke-width="4" stroke-dasharray="14 8"/>
        <rect x="45" y="45" width="150" height="150" fill="none" stroke="#dc2626" stroke-width="3" transform="rotate(45 120 120)"/>
        <ellipse cx="86" cy="108" rx="18" ry="11" fill="#ff0044"/>
        <ellipse cx="154" cy="108" rx="18" ry="11" fill="#ff0044"/>
        <rect x="83" y="100" width="6" height="16" fill="#000"/>
        <rect x="151" y="100" width="6" height="16" fill="#000"/>
      </svg>`;
    }
  };

  // --- PROCEDURAL AUDIO ENGINE ---
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.initialized = false;
      this._whistleInterval = null;
      this._radioTimer = null;
      this._lastStepSound = 0;
    }

    init() {
      if (this.initialized) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext();
      this.startRadio();
      this.initialized = true;
    }

    startRadio() {
      if (!this.ctx || this._radioTimer) return;
      // Soft atmospheric Vice City / Leonida ambient progression (sine + lowpass)
      const notes = [261.63, 329.63, 392.00, 493.88, 293.66, 349.23, 440.00, 523.25];
      let step = 0;
      this._radioTimer = setInterval(() => {
        if (!GameState.radioPlaying || !this.ctx || this.ctx.state !== 'running' || GameState.isPaused || GameState.inMenu) return;
        if (GameState.act === 'minecraft') return; // Quiet ambient in Minecraft realm
        try {
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(680, now);

          osc.type = 'sine';
          osc.frequency.setValueAtTime(notes[step % notes.length], now);
          gain.gain.setValueAtTime(0.005, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.74);
          step++;
        } catch (e) {}
      }, 780);
    }

    playCash() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(987.77, now);
        osc.frequency.setValueAtTime(1318.51, now + 0.08);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.34);
      } catch (e) {}
    }

    playPunch() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 0.13);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.14);
      } catch (e) {}
    }

    playGunshot(kind = 'pistol') {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const dur = kind === 'shotgun' ? 0.22 : (kind === 'rifle' ? 0.14 : 0.11);
        const bufSize = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(kind === 'shotgun' ? 950 : 2100, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(kind === 'shotgun' ? 0.26 : 0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    }

    playShotgun() {
      this.playGunshot('shotgun');
    }

    playExplosion() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const dur = 0.72;
        const bufSize = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.34));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.004, now + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    }

    playCrash() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(110, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + 0.18);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 0.2);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.22);
      } catch (e) {}
    }

    playHelicopter() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(72, now);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
      } catch (e) {}
    }

    playWhistle(vol = 0.04) {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1750, now);
        osc.frequency.setValueAtTime(2150, now + 0.06);
        osc.frequency.setValueAtTime(1950, now + 0.12);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.2);
      } catch (e) {}
    }

    playHorn() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc1.type = 'triangle';
        osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(420, now);
        osc2.frequency.setValueAtTime(340, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.linearRampToValueAtTime(0.0, now + 0.28);
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.3);
        osc2.stop(now + 0.3);
      } catch (e) {}
    }

    playOof() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.exponentialRampToValueAtTime(130, now + 0.22);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 0.24);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      } catch (e) {}
    }

    // Minecraft Creeper Ssssss... fuse sound!
    playCreeperFuse() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const dur = 1.45;
        const bufSize = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          data[i] = (Math.random() * 2 - 1);
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(3200, now);
        filter.frequency.exponentialRampToValueAtTime(5800, now + dur);
        filter.Q.value = 1.8;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.linearRampToValueAtTime(0.28, now + dur * 0.85);
        gain.gain.exponentialRampToValueAtTime(0.005, now + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    }

    // Minecraft block pop/place sound
    playBlockPop(pitch = 420) {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(pitch, now);
        osc.frequency.exponentialRampToValueAtTime(pitch * 1.45, now + 0.06);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.002, now + 0.07);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
      } catch (e) {}
    }

    // Muzan Infinity Castle dramatic Biwa string strum!
    playBiwa() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const freqs = [110, 164.81, 220, 311.13];
        freqs.forEach((f, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sawtooth';
          const t = now + idx * 0.025;
          osc.frequency.setValueAtTime(f * 1.03, t);
          osc.frequency.exponentialRampToValueAtTime(f, t + 0.08);
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1600, t);
          filter.frequency.exponentialRampToValueAtTime(220, t + 1.1);
          gain.gain.setValueAtTime(0.11, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(t);
          osc.stop(t + 1.25);
        });
      } catch (e) {}
    }

    // Horror Jumpscare Sting
    playJumpscare() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        [240, 255, 620, 655, 1180].forEach(freq => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.65);
          gain.gain.setValueAtTime(0.075, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.72);
        });
      } catch (e) {}
    }

    // Parachute canopy deploy snap
    playParachute() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const dur = 0.4;
        const bufSize = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.25));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(420, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    }

    playSplash(vol = 0.14) {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const dur = 0.26;
        const bufSize = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900, now);
        filter.frequency.exponentialRampToValueAtTime(320, now + dur);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.004, now + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    }

    playSkywind(vol = 0.22) {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const dur = 0.85;
        const bufSize = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          data[i] = (Math.random() * 2 - 1);
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(780, now);
        filter.frequency.exponentialRampToValueAtTime(220, now + dur);
        filter.Q.value = 1.2;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(Math.min(0.24, vol * 0.25), now + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.004, now + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(now);
      } catch (e) {}
    }

    updateSiren(active) {
      if (!this.ctx) return;
      if (active) {
        if (!this._whistleInterval) {
          this.playWhistle(0.035);
          this._whistleInterval = setInterval(() => {
            if (GameState.wantedLevel > 0 && !GameState.isPaused && this.ctx && this.ctx.state === 'running') {
              this.playWhistle(0.035);
            } else if (GameState.wantedLevel <= 0) {
              this.updateSiren(false);
            }
          }, 3600);
        }
      } else {
        if (this._whistleInterval) {
          clearInterval(this._whistleInterval);
          this._whistleInterval = null;
        }
      }
    }

    playSiren() {
      this.playWhistle(0.04);
    }
  }

  const Sound = new SoundEngine();

  // Menu Cat Meme Audio (plays once on menu page)
  const menuCatAudio = new Audio('menu_sound.mp3');
  menuCatAudio.volume = 0.85;
  menuCatAudio.loop = false;
  let _menuCatPlayed = false;
  function tryPlayMenuCatOnce() {
    if (_menuCatPlayed) return;
    _menuCatPlayed = true;
    menuCatAudio.play().catch(() => {
      _menuCatPlayed = false;
    });
  }

  // Police Catch Despair Audio
  const policeCatchAudio = new Audio('police_catch.mp3');
  policeCatchAudio.volume = 0.95;

  // Act 1 Surprise Dinosaur Roar Audio (~2s clip)
  const dinoScreamAudio = new Audio('dino_scream.m4a');
  dinoScreamAudio.volume = 0.92;
  dinoScreamAudio.loop = false;

  // Export globals
  global.GameState = GameState;
  global.SaveManager = SaveManager;
  global.ToastManager = ToastManager;
  global.DialogueQueue = DialogueQueue;
  global.JumpscareEngine = JumpscareEngine;
  global.Sound = Sound;
  global.tryPlayMenuCatOnce = tryPlayMenuCatOnce;
  global.policeCatchAudio = policeCatchAudio;
  global.dinoScreamAudio = dinoScreamAudio;

  // Preserve convenient compatibility aliases
  global.showToast = (msg, dur) => ToastManager.show(msg, dur);
  global.showNarrativeDialog = (speaker, message, subtext, duration, onComplete) => {
    DialogueQueue.enqueue({ speaker, message, subtext, duration, onComplete });
  };
  global.closeNarrativeDialog = (force) => DialogueQueue.dismiss(force);
})(window);
