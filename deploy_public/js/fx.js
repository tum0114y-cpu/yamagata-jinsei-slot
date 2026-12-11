/* =====================================================================
   演出エンジン（Canvasパーティクル / Web Audio SE / 素材管理 / タイマー）
===================================================================== */
window.GAME_FX = (() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const rand = (n) => Math.floor(Math.random() * n);

  /* -------------------- タイマー管理 -------------------- */
  const Timer = (() => {
    const ids = new Set();
    return {
      setTimeout(fn, ms) {
        const id = window.setTimeout(() => { ids.delete(id); fn(); }, ms);
        ids.add(id);
        return id;
      },
      sleep(ms) { return new Promise((res) => this.setTimeout(res, ms)); },
      clearAll() { ids.forEach((id) => window.clearTimeout(id)); ids.clear(); }
    };
  })();

  /* -------------------- Canvas パーティクルエンジン -------------------- */
  const CanvasFX = (() => {
    let bgCv, bgCtx, fxCv, fxCtx;
    let W = 460, H = 800;
    const snowFlakes = [];
    const particles = [];

    function resize() {
      const shell = $('app-shell');
      if (!shell) return;
      const r = shell.getBoundingClientRect();
      W = Math.max(300, Math.floor(r.width));
      H = Math.max(500, Math.floor(r.height));
      if (bgCv) { bgCv.width = W; bgCv.height = H; }
      if (fxCv) { fxCv.width = W; fxCv.height = H; }
    }

    function init() {
      bgCv = $('bg-canvas');
      fxCv = $('fx-canvas');
      if (!bgCv || !fxCv) return;
      bgCtx = bgCv.getContext('2d');
      fxCtx = fxCv.getContext('2d');
      resize();
      window.addEventListener('resize', resize);
      for (let i = 0; i < 36; i++) {
        snowFlakes.push({
          x: Math.random() * W, y: Math.random() * H,
          r: 1.2 + Math.random() * 2.4, vy: 0.35 + Math.random() * 0.75,
          vx: -0.25 + Math.random() * 0.5, a: 0.16 + Math.random() * 0.38,
          phase: Math.random() * Math.PI * 2
        });
      }
      loop();
    }

    function spawnConfetti(count = 75, mode = 'rainbow') {
      const palettes = {
        rainbow: ['#FFE033', '#FF2E43', '#38BDF8', '#10B981', '#A855F7', '#FFFFFF'],
        gold: ['#FFE033', '#F59E0B', '#FEF08A', '#FFFFFF'],
        snow: ['#FFFFFF', '#E0F2FE', '#7DD3FC', '#BAE6FD'],
        red: ['#FF2E43', '#FFE033', '#FFFFFF', '#FB7185'],
        boom: ['#FF2E00', '#FF7A00', '#FFE033', '#FFFFFF', '#FF4D6D']
      };
      const cols = palettes[mode] || palettes.rainbow;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = mode === 'snow' ? (4 + Math.random() * 9) : (3 + Math.random() * 11);
        particles.push({
          type: mode === 'snow' ? 'snow' : 'confetti',
          x: mode === 'snow' ? -20 : W * 0.5 + (Math.random() - 0.5) * 60,
          y: mode === 'snow' ? Math.random() * H : H * 0.42 + (Math.random() - 0.5) * 40,
          vx: mode === 'snow' ? (7 + Math.random() * 11) : Math.cos(ang) * spd,
          vy: mode === 'snow' ? (1.5 + Math.random() * 4) : Math.sin(ang) * spd - 4.5,
          w: mode === 'snow' ? (3 + Math.random() * 4) : (6 + Math.random() * 6),
          h: mode === 'snow' ? (3 + Math.random() * 4) : (4 + Math.random() * 8),
          rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 0.25,
          color: cols[rand(cols.length)], life: 1,
          decay: 0.011 + Math.random() * 0.01
        });
      }
    }

    function spawnSparks(x, y, color = '#FFE033', count = 24) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.5 + Math.random() * 7;
        particles.push({
          type: 'spark', x, y,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          w: 2.5 + Math.random() * 2.5, h: 2.5, rot: 0, vrot: 0,
          color, life: 1, decay: 0.032 + Math.random() * 0.02
        });
      }
    }

    function loop() {
      if (bgCtx) {
        bgCtx.clearRect(0, 0, W, H);
        for (const f of snowFlakes) {
          f.phase += 0.018;
          f.x += f.vx + Math.sin(f.phase) * 0.35;
          f.y += f.vy;
          if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
          if (f.x < -6) f.x = W + 6;
          if (f.x > W + 6) f.x = -6;
          bgCtx.fillStyle = `rgba(224, 242, 254, ${f.a})`;
          bgCtx.beginPath();
          bgCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          bgCtx.fill();
        }
      }
      if (fxCtx) {
        fxCtx.clearRect(0, 0, W, H);
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx; p.y += p.vy;
          if (p.type === 'confetti') { p.vy += 0.24; p.vx *= 0.985; p.rot += p.vrot; }
          else if (p.type === 'spark') { p.vx *= 0.94; p.vy *= 0.94; }
          p.life -= p.decay;
          if (p.life <= 0) { particles.splice(i, 1); continue; }
          fxCtx.save();
          fxCtx.globalAlpha = clamp(p.life, 0, 1);
          fxCtx.translate(p.x, p.y);
          fxCtx.rotate(p.rot);
          fxCtx.fillStyle = p.color;
          if (p.type === 'spark' || p.type === 'snow') {
            fxCtx.beginPath(); fxCtx.arc(0, 0, p.w, 0, Math.PI * 2); fxCtx.fill();
          } else {
            fxCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          }
          fxCtx.restore();
        }
      }
      requestAnimationFrame(loop);
    }

    function setSideLed(mode = '') {
      const sh = $('app-shell');
      if (!sh) return;
      sh.classList.remove('led-tension', 'led-rainbow', 'led-gold');
      if (mode) sh.classList.add(`led-${mode}`);
    }

    return { init, spawnConfetti, spawnSparks, setSideLed };
  })();

  /* -------------------- Web Audio SE エンジン -------------------- */
  const AUDIO = (() => {
    let ctx = null;
    let enabled = true;
    function getCtx() {
      if (!enabled) return null;
      try {
        if (!ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) ctx = new AC();
        }
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
        return ctx;
      } catch (_) { return null; }
    }
    function tone(freq, dur, type = 'square', vol = 0.08, delay = 0, endFreq = null) {
      const c = getCtx();
      if (!c) return;
      try {
        const t = c.currentTime + delay;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g); g.connect(c.destination);
        osc.start(t); osc.stop(t + dur + 0.02);
      } catch (_) {}
    }
    function noise(dur, vol = 0.08, delay = 0, freq = 1200) {
      const c = getCtx();
      if (!c) return;
      try {
        const t = c.currentTime + delay;
        const len = Math.max(1, Math.floor(c.sampleRate * dur));
        const buf = c.createBuffer(1, len, c.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        const src = c.createBufferSource(); src.buffer = buf;
        const flt = c.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.setValueAtTime(freq, t);
        const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(flt); flt.connect(g); g.connect(c.destination);
        src.start(t);
      } catch (_) {}
    }
    // ==================== 緊迫感BGMエンジン（コンプレッサー＋先読みスケジュールでプツプツ完全解消） ====================
    let bgmTimer = null;
    let bgmGain = null;
    let bgmComp = null;
    let bgmMode = 'normal'; // 'normal' | 'climax'
    let bgmStep = 0;
    let bgmNextTime = 0;
    let bgmRunning = false;
    let hatBuf = null;

    function ensureBgmBus(c) {
      if (!bgmComp) {
        bgmComp = c.createDynamicsCompressor();
        bgmComp.threshold.setValueAtTime(-16, c.currentTime);
        bgmComp.knee.setValueAtTime(18, c.currentTime);
        bgmComp.ratio.setValueAtTime(6, c.currentTime);
        bgmComp.attack.setValueAtTime(0.005, c.currentTime);
        bgmComp.release.setValueAtTime(0.12, c.currentTime);
        bgmComp.connect(c.destination);
      }
      if (!bgmGain) {
        bgmGain = c.createGain();
        bgmGain.gain.setValueAtTime(0.45, c.currentTime);
        bgmGain.connect(bgmComp);
      }
      if (!hatBuf) {
        const len = Math.max(1, Math.floor(c.sampleRate * 0.032));
        hatBuf = c.createBuffer(1, len, c.sampleRate);
        const ch = hatBuf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const env = Math.sin(Math.min(1, i / 40) * Math.PI * 0.5) * Math.pow(1 - i / len, 2.2);
          ch[i] = (Math.random() * 2 - 1) * env;
        }
      }
      return bgmGain;
    }

    // 緊迫感マイナー音階（Aマイナー / リベンジ・サスペンス調）
    const NOTE = {
      E2: 82.41, F2: 87.31, G2: 98.00, Gs2: 103.83, A2: 110.00, B2: 123.47,
      C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, Gs3: 207.65, A3: 220.00, B3: 246.94,
      C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, Gs4: 415.30, A4: 440.00, B4: 493.88,
      C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, Gs5: 830.61, A5: 880.00
    };

    // 脈打つ16ビート・緊張ベースライン (Am -> F -> Dm -> E7)
    const BASS_SEQ = [
      'A2', 'A2', null, 'A2', 'E2', null, 'A2', null,
      'F2', 'F2', null, 'F2', 'C3', null, 'F2', null,
      'D3', 'D3', null, 'D3', 'A2', null, 'D3', null,
      'E2', 'E2', null, 'E2', 'Gs2', null, 'B2', null
    ];
    // スリリングなサスペンス・アルペジオ
    const ARP_SEQ = [
      'A3', 'E4', 'A4', 'C5', 'B4', 'A4', 'E4', 'C4',
      'F3', 'C4', 'F4', 'A4', 'G4', 'F4', 'C4', 'A3',
      'D3', 'A3', 'D4', 'F4', 'E4', 'D4', 'A3', 'F3',
      'E3', 'B3', 'E4', 'Gs4', 'B4', 'Gs4', 'E4', 'B3'
    ];
    // 通常：張り詰めた逆襲テーマ
    const MELODY_NORMAL = [
      'E5', null, null, 'C5', 'B4', null, 'A4', null,
      'A4', null, 'C5', null, 'E5', null, null, null,
      'F5', null, 'E5', 'D5', 'C5', null, 'A4', null,
      'B4', null, 'Gs4', null, 'E4', null, null, null
    ];
    // 35歳霞城セントラル決戦：超緊迫ボス戦テーマ
    const MELODY_CLIMAX = [
      'A5', null, 'G5', 'A5', 'E5', null, 'C5', 'E5',
      'F5', null, 'E5', 'F5', 'C5', null, 'A4', null,
      'D5', 'E5', 'F5', null, 'A5', null, 'F5', 'D5',
      'E5', null, 'Gs5', null, 'A5', null, 'E5', null
    ];
    const CHORDS = [
      ['A3', 'C4', 'E4'],
      ['F3', 'A3', 'C4'],
      ['D3', 'F3', 'A3'],
      ['E3', 'Gs3', 'B3']
    ];

    // クリック音ゼロの滑らかエンベロープ付き発音
    function bgmNoteAt(c, bus, t, freq, dur, type, vol, cutoff = 1600) {
      try {
        const osc = c.createOscillator();
        const flt = c.createBiquadFilter();
        const g = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(cutoff, t);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.018);
        g.gain.setTargetAtTime(0.0001, t + Math.max(0.02, dur * 0.45), Math.max(0.02, dur * 0.25));
        g.gain.linearRampToValueAtTime(0, t + dur);
        osc.connect(flt); flt.connect(g); g.connect(bus);
        osc.start(t);
        osc.stop(t + dur + 0.015);
      } catch (_) {}
    }

    function bgmKickAt(c, bus, t, vol = 0.16) {
      try {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118, t);
        osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.006);
        g.gain.linearRampToValueAtTime(0, t + 0.13);
        osc.connect(g); g.connect(bus);
        osc.start(t); osc.stop(t + 0.14);
      } catch (_) {}
    }

    function bgmHatAt(c, bus, t, vol = 0.03) {
      try {
        if (!hatBuf) return;
        const src = c.createBufferSource(); src.buffer = hatBuf;
        const flt = c.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.setValueAtTime(6200, t);
        const g = c.createGain(); g.gain.setValueAtTime(vol, t);
        src.connect(flt); flt.connect(g); g.connect(bus);
        src.start(t);
      } catch (_) {}
    }

    function scheduleBgmStep(c, bus, t, stepIdx) {
      const s = stepIdx % 32;
      const isClimax = bgmMode === 'climax';

      // 脈打つ緊張ベース
      const bNote = BASS_SEQ[s];
      if (bNote && NOTE[bNote]) {
        bgmNoteAt(c, bus, t, NOTE[bNote], 0.19, 'sawtooth', isClimax ? 0.08 : 0.062, isClimax ? 680 : 520);
      }

      // ダーク・ストリングスパッド（小節頭）
      if (s % 8 === 0) {
        const chord = CHORDS[Math.floor(s / 8) % 4];
        chord.forEach((n) => {
          if (NOTE[n]) bgmNoteAt(c, bus, t, NOTE[n], 0.92, 'triangle', isClimax ? 0.032 : 0.024, 980);
        });
      }

      // スリリング16ビート・アルペジオ
      const arp = ARP_SEQ[s];
      if (arp && NOTE[arp] && (isClimax || s % 2 === 0)) {
        bgmNoteAt(c, bus, t, NOTE[arp], 0.13, 'triangle', isClimax ? 0.042 : 0.03, isClimax ? 2100 : 1500);
      }

      // 緊迫リードメロディ
      const mel = (isClimax ? MELODY_CLIMAX : MELODY_NORMAL)[s];
      if (mel && NOTE[mel]) {
        bgmNoteAt(c, bus, t, NOTE[mel], 0.24, isClimax ? 'sawtooth' : 'triangle', isClimax ? 0.044 : 0.048, isClimax ? 2200 : 1650);
      }

      // タイトな緊迫リズム（心臓の鼓動のような変則キック＋チキチキハット）
      if (s % 4 === 0 || (isClimax && s % 8 === 6)) bgmKickAt(c, bus, t, isClimax ? 0.17 : 0.13);
      if (s % 2 === 1) bgmHatAt(c, bus, t, isClimax ? 0.034 : 0.022);
    }

    // 先読みスケジューラー（音声クロック基準でジッター＆プツプツを根絶）
    function bgmScheduler() {
      if (!enabled || !bgmRunning) return;
      const c = getCtx();
      if (!c) return;
      const bus = ensureBgmBus(c);
      const stepSec = bgmMode === 'climax' ? 0.118 : 0.135;
      if (bgmNextTime < c.currentTime) bgmNextTime = c.currentTime + 0.04;
      while (bgmNextTime < c.currentTime + 0.16) {
        scheduleBgmStep(c, bus, bgmNextTime, bgmStep);
        bgmNextTime += stepSec;
        bgmStep++;
      }
    }

    function startBgm(mode = 'normal') {
      bgmMode = mode;
      bgmRunning = true;
      if (!enabled) return;
      const c = getCtx();
      if (!c) return;
      ensureBgmBus(c);
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
      bgmNextTime = c.currentTime + 0.05;
      bgmTimer = setInterval(bgmScheduler, 40);
    }

    function stopBgm(clearRunning = true) {
      if (clearRunning) bgmRunning = false;
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
    }

    function setBgmMode(mode) {
      if (bgmMode === mode && bgmTimer) return;
      bgmMode = mode;
      if (bgmRunning && enabled && !bgmTimer) startBgm(mode);
    }

    // SE演出中にBGMを一瞬スッと下げるダッキング処理
    function duckBgm(durMs = 700) {
      const c = getCtx();
      if (!c || !bgmGain) return;
      try {
        const t = c.currentTime;
        bgmGain.gain.cancelScheduledValues(t);
        bgmGain.gain.setTargetAtTime(0.14, t, 0.04);
        bgmGain.gain.setTargetAtTime(0.45, t + durMs / 1000, 0.2);
      } catch (_) {}
    }

    // スマホでバックグラウンドへ回った時は自動一時停止・復帰で再開
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopBgm(false);
      } else if (bgmRunning && enabled) {
        startBgm(bgmMode);
      }
    });

    return {
      toggle() {
        enabled = !enabled;
        if (!enabled) stopBgm(false);
        else if (bgmRunning) startBgm(bgmMode);
        return enabled;
      },
      startBgm,
      stopBgm,
      setBgmMode,
      duckBgm,
      leverOn() { tone(140, 0.09, 'sawtooth', 0.14, 0, 68); noise(0.06, 0.08, 0, 1800); tone(480, 0.09, 'square', 0.06, 0.025, 680); },
      reelTick() { tone(740 + Math.random() * 160, 0.02, 'triangle', 0.045); },
      reelStop(idx = 0, isNeg = false) {
        if (isNeg) {
          tone(210, 0.11, 'sawtooth', 0.1, 0, 95); tone(85, 0.12, 'sine', 0.16, 0, 42); noise(0.04, 0.06, 0, 1200);
        } else {
          const base = 360 + idx * 58;
          tone(base, 0.08, 'square', 0.09, 0, base * 0.58);
          tone(base * 2, 0.09, 'triangle', 0.07, 0.02, base * 2.2);
          tone(115, 0.09, 'sine', 0.16, 0, 55); noise(0.035, 0.06, 0, 2600);
        }
      },
      blackout() { tone(90, 0.28, 'sine', 0.28, 0, 28); noise(0.09, 0.14, 0, 3200); tone(1980, 0.14, 'sine', 0.11, 0.04, 3100); },
      shatter() {
        noise(0.28, 0.2, 0, 4200); noise(0.22, 0.14, 0.04, 2400);
        tone(2400, 0.12, 'sawtooth', 0.11, 0, 620); tone(120, 0.24, 'sine', 0.24, 0.02, 42);
        [880, 1175, 1568, 2093].forEach((f, i) => tone(f, 0.18, 'triangle', 0.09, 0.1 + i * 0.035));
      },
      orbChange() { tone(1318, 0.08, 'sine', 0.12, 0, 2637); tone(2093, 0.16, 'triangle', 0.11, 0.07, 3136); },
      countTick() { tone(1180, 0.018, 'sine', 0.035); },
      heartbeat(strong) { tone(strong ? 66 : 54, 0.15, 'sine', strong ? 0.28 : 0.17, 0, 32); tone(strong ? 78 : 64, 0.12, 'triangle', strong ? 0.19 : 0.12, 0.11, 38); },
      cutinSlam() { noise(0.22, 0.14, 0, 2600); tone(1320, 0.14, 'sawtooth', 0.11, 0, 220); tone(105, 0.28, 'sine', 0.26, 0.04, 40); },
      // ドン・ドン・ドン・ドォォン！用インパクト音
      slamBeat(step = 0, isFinal = false) {
        const pitch = 115 + step * 18;
        tone(pitch, isFinal ? 0.28 : 0.14, 'sine', isFinal ? 0.34 : 0.24, 0, 38);
        tone(380 + step * 110, isFinal ? 0.18 : 0.09, 'sawtooth', isFinal ? 0.11 : 0.07, 0, 180 + step * 50);
        noise(isFinal ? 0.14 : 0.06, isFinal ? 0.14 : 0.09, 0, 2200 + step * 400);
      },
      // 霞城セントラル階層上昇（ヒュッ＋ダン！ / ダンダンダンダン！）
      floorWhoosh(floor = 1) {
        const startF = 320 + floor * 25;
        tone(startF, 0.075, 'sine', 0.08, 0, startF * 2.1);
        noise(0.06, 0.05, 0, 2600 + floor * 60);
      },
      floorClimb(floor = 1) {
        // ダンダンダンダン！と勢いよく階段を蹴り上げる打撃音
        const base = 115 + floor * 4;
        tone(base, 0.09, 'sine', 0.2, 0, 44);
        tone(320 + floor * 32, 0.06, 'sawtooth', 0.07, 0, 200 + floor * 20);
        noise(0.04, 0.06, 0, 1800 + floor * 70);
      },
      // 階層節目「突破！！」ダン！
      floorBreak(floor = 1) {
        tone(110 + floor * 2, 0.22, 'sine', 0.28, 0, 38);
        tone(420 + floor * 24, 0.14, 'sawtooth', 0.1, 0, 220);
        noise(0.11, 0.12, 0, 2000 + floor * 40);
      },
      // 24階大爆破「ドガーーーーーン！！！！」
      megaExplosion() {
        duckBgm(2000);
        tone(130, 0.95, 'sine', 0.38, 0, 24);
        tone(85, 1.1, 'sawtooth', 0.2, 0.02, 22);
        noise(1.15, 0.28, 0, 420);
        noise(0.65, 0.2, 0.06, 1600);
        noise(0.5, 0.16, 0.25, 900);
        // 爆破直後の勝利ブラス和音
        [523, 659, 784, 1046, 1318, 1568, 2093].forEach((f, i) => {
          tone(f, 0.48, 'triangle', 0.09, 0.45 + i * 0.055);
        });
      },
      ssrChime() {
        tone(130, 0.24, 'sine', 0.22, 0, 65);
        [523, 659, 784, 1046, 1318].forEach((f, i) => {
          tone(f, 0.28, 'triangle', 0.1, i * 0.055);
          tone(f * 1.5, 0.2, 'sine', 0.05, 0.02 + i * 0.055);
        });
      },
      urKyuin() {
        tone(1760, 0.13, 'sine', 0.16, 0, 3136); tone(2637, 0.16, 'triangle', 0.14, 0.09, 2093);
        tone(3136, 0.18, 'sine', 0.13, 0.16, 4186); tone(110, 0.36, 'sine', 0.3, 0.05, 42);
        noise(0.16, 0.11, 0.05, 2800);
        [523, 659, 784, 1046, 1318, 1568, 2093].forEach((f, i) => {
          tone(f, 0.32, 'sawtooth', 0.065, 0.22 + i * 0.05);
          tone(f, 0.36, 'triangle', 0.1, 0.22 + i * 0.05);
        });
        [523, 659, 784, 1046, 1568].forEach((f) => tone(f, 0.55, 'triangle', 0.09, 0.62));
      },
      badBuzz() { tone(195, 0.22, 'sawtooth', 0.12, 0, 140); tone(140, 0.38, 'sawtooth', 0.12, 0.18, 78); },
      whiteout() {
        noise(0.58, 0.16, 0, 880); tone(145, 0.48, 'sine', 0.14, 0, 62);
        [587, 740, 880, 1175, 1480, 1760].forEach((f, i) => tone(f, 0.24, 'triangle', 0.1, 0.52 + i * 0.055));
      },
      doorCreak() { noise(0.45, 0.1, 0, 340); tone(92, 0.48, 'sawtooth', 0.13, 0, 54); [261, 329, 392, 523, 659].forEach((f) => tone(f, 0.62, 'triangle', 0.08, 0.24)); },
      stampThud(perfect) {
        tone(110, 0.2, 'sine', 0.26, 0, 38); noise(0.09, 0.11, 0, 900);
        (perfect ? [523, 659, 784, 1046, 1318, 1568, 2093] : [523, 659, 784, 1046]).forEach((f, i) => tone(f, 0.26, 'triangle', 0.09, 0.12 + i * 0.065));
      },
      comboFanfare() { tone(110, 0.22, 'sine', 0.24, 0, 48); [440, 554, 659, 880, 1108].forEach((f, i) => tone(f, 0.26, 'sawtooth', 0.07, 0.04 + i * 0.04)); },
      click() { tone(860, 0.026, 'square', 0.05, 0, 540); },
      // タイムリープ渦巻き「シュイイイイン！！」SE
      rewind() {
        duckBgm(1000);
        noise(0.72, 0.13, 0, 2800);
        tone(1900, 0.42, 'sine', 0.11, 0, 320);
        tone(340, 0.45, 'sawtooth', 0.08, 0.18, 2200);
        tone(2200, 0.28, 'triangle', 0.11, 0.55, 680);
      },
      timeleap() {
        duckBgm(1600);
        noise(0.9, 0.11, 0, 2000);
        tone(1500, 0.65, 'sine', 0.1, 0, 240);
        tone(820, 0.75, 'triangle', 0.09, 0.2, 160);
        [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.09, 1.35 + i * 0.05));
      },
      // スカウター解析「ピッ！ピッ！ピッ！」電子音
      scanPip(step = 0) {
        const f = 1480 + step * 135;
        tone(f, 0.048, 'square', 0.06, 0, f * 1.06);
        tone(f * 2, 0.032, 'sine', 0.035, 0.01);
      },
      // スカウター解析完了・ロックオン「ピピピピッ・キィィン！」
      scanLock() {
        [1560, 1860, 2240, 2680].forEach((f, i) => tone(f, 0.045, 'square', 0.055, i * 0.045));
        tone(1760, 0.26, 'triangle', 0.1, 0.2, 2637);
        tone(130, 0.2, 'sine', 0.2, 0.2, 58);
      },
      // ジャンプ漫画風「ドクン...！！」重厚鼓動＋劇画インパクト音（1:序 2:強 3:極大）
      mangaDokun(level = 1) {
        const isMax = level >= 3;
        const isMid = level === 2;
        const f1 = isMax ? 84 : isMid ? 72 : 62;
        const f2 = isMax ? 102 : isMid ? 84 : 72;
        const g1 = isMax ? 0.4 : isMid ? 0.32 : 0.25;
        tone(f1, isMax ? 0.36 : 0.25, 'sine', g1, 0, 24);
        tone(f2, isMax ? 0.32 : 0.21, 'triangle', g1 * 0.7, 0.13, 28);
        noise(isMax ? 0.2 : 0.1, isMax ? 0.16 : 0.09, 0, isMax ? 620 : 400);
        if (isMid) {
          tone(1420, 0.14, 'sine', 0.05, 0.04, 1080);
        } else if (isMax) {
          tone(1980, 0.26, 'sine', 0.085, 0.04, 1240);
          tone(52, 0.46, 'sawtooth', 0.14, 0.12, 22);
        }
      },
      // 二次会転落・階層落ち打撃音
      floorDrop(step = 0) {
        const f = Math.max(70, 260 - step * 10);
        tone(f, 0.085, 'sawtooth', 0.12, 0, f * 0.55);
        tone(95, 0.09, 'sine', 0.18, 0, 36);
        noise(0.05, 0.07, 0, 900);
      },
      // 屋上から地下5階へ真っ逆さま転落＆着底衝撃SE
      fallPlunge() {
        duckBgm(1600);
        tone(1180, 0.72, 'sine', 0.13, 0, 140);
        tone(760, 0.65, 'sawtooth', 0.07, 0.05, 90);
        noise(0.55, 0.12, 0.08, 1200);
      },
      fallCrash() {
        tone(96, 0.58, 'sine', 0.36, 0, 24);
        tone(68, 0.65, 'sawtooth', 0.18, 0.02, 20);
        noise(0.5, 0.24, 0, 460);
        noise(0.32, 0.14, 0.1, 1400);
      }
    };
  })();

  /* -------------------- IndexedDB 素材管理 & 標準イラスト -------------------- */
  const ASSET_DEFS = [
    { key: 'bg_yamagata', label: '通常背景（山形の風景など）' },
    { key: 'bg_reunion', label: '同窓会背景（ホテル宴会場）' },
    { key: 'cutin_red', label: '転機カットイン赤' },
    { key: 'cutin_rainbow', label: '大当たりカットイン虹' },
    { key: 'cutin_snow', label: '雪国カットイン（4WD・豪雪）' }
  ];
  const DEFAULT_ASSETS = {
    bg_yamagata: 'assets/IMG_2279.JPG',
    bg_reunion: 'assets/IMG_2280.JPG',
    cutin_red: 'assets/IMG_2281.JPG',
    cutin_rainbow: 'assets/IMG_2282.JPG',
    cutin_snow: 'assets/IMG_2283.JPG'
  };
  const DEFAULT_CUTIN_VARIANTS = {
    cutin_red: ['assets/IMG_2281.JPG', 'assets/IMG_2273.JPG'],
    cutin_rainbow: ['assets/IMG_2282.JPG', 'assets/IMG_2274.JPG'],
    cutin_snow: ['assets/IMG_2283.JPG', 'assets/IMG_2275.JPG']
  };

  const ASSETS = (() => {
    const DB_NAME = 'YamagataSlotAssetsDB_v3';
    const STORE = 'images';
    const cache = {};
    let db = null;

    function preload() {
      const urls = new Set([
        ...Object.values(DEFAULT_ASSETS),
        ...Object.values(DEFAULT_CUTIN_VARIANTS).flat(),
        'assets/kajo/kajo_tower.jpg', 'assets/kajo/kajo_bully.jpg',
        'assets/kajo/kajo_fall.jpg', 'assets/kajo/kajo_leap.jpg', 'assets/kajo/kajo_boom.jpg',
        'assets/kajo/kajo_enter.jpg', 'assets/kajo/kajo_baby.jpg', 'assets/kajo/kajo_awaken.jpg',
        'assets/kajo/end_mid.jpg', 'assets/kajo/end_low.jpg', 'assets/kajo/end_basement.jpg',
        'assets/kajo/end_near.jpg', 'assets/kajo/end_boom.jpg'
      ]);
      urls.forEach((u) => { const im = new Image(); im.src = u; });
    }
    function openDB() {
      return new Promise((resolve) => {
        try {
          if (!window.indexedDB) return resolve(null);
          const req = indexedDB.open(DB_NAME, 1);
          req.onupgradeneeded = (e) => {
            const d = e.target.result;
            if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
          };
          req.onsuccess = (e) => { db = e.target.result; resolve(db); };
          req.onerror = () => resolve(null);
        } catch (_) { resolve(null); }
      });
    }
    async function loadAll() {
      preload();
      const d = await openDB();
      if (!d) return;
      return new Promise((resolve) => {
        try {
          const st = d.transaction(STORE, 'readonly').objectStore(STORE);
          let pending = ASSET_DEFS.length;
          ASSET_DEFS.forEach((def) => {
            const req = st.get(def.key);
            req.onsuccess = () => { if (req.result) cache[def.key] = req.result; if (--pending === 0) resolve(); };
            req.onerror = () => { if (--pending === 0) resolve(); };
          });
        } catch (_) { resolve(); }
      });
    }
    async function save(key, dataUrl) {
      cache[key] = dataUrl;
      try { if (!db) await openDB(); if (db) db.transaction(STORE, 'readwrite').objectStore(STORE).put(dataUrl, key); } catch (_) {}
      applyBg();
    }
    async function remove(key) {
      delete cache[key];
      try { if (!db) await openDB(); if (db) db.transaction(STORE, 'readwrite').objectStore(STORE).delete(key); } catch (_) {}
      applyBg();
    }
    async function clearAll() {
      ASSET_DEFS.forEach((d) => delete cache[d.key]);
      try { if (!db) await openDB(); if (db) db.transaction(STORE, 'readwrite').objectStore(STORE).clear(); } catch (_) {}
      applyBg();
    }
    function getResolved(key, allowVariant = false) {
      if (cache[key]) return cache[key];
      if (allowVariant && DEFAULT_CUTIN_VARIANTS[key]) {
        const list = DEFAULT_CUTIN_VARIANTS[key];
        return list[rand(list.length)];
      }
      return DEFAULT_ASSETS[key] || '';
    }
    function applyBg(isReunion = false) {
      const bg = $('bg-layer');
      if (!bg) return;
      const url = isReunion ? getResolved('bg_reunion') : getResolved('bg_yamagata');
      if (url) {
        bg.style.backgroundImage = `url('${url}')`;
        bg.classList.remove('bg-yamagata-fallback', 'bg-reunion-fallback');
      } else {
        bg.style.backgroundImage = '';
        bg.classList.toggle('bg-reunion-fallback', isReunion);
        bg.classList.toggle('bg-yamagata-fallback', !isReunion);
      }
    }
    return {
      DEFS: ASSET_DEFS, loadAll, save, remove, clearAll,
      get: (k) => getResolved(k, false),
      getCutin: (k) => getResolved(k, true),
      isCustom: (k) => !!cache[k],
      applyBg
    };
  })();

  /* -------------------- 画面エフェクトヘルパー -------------------- */
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} }
  function showToast(msg) {
    const el = $('toast-msg');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    Timer.setTimeout(() => el.classList.add('hidden'), 1900);
  }
  function flashScreen() {
    const f = $('fx-flash'); if (!f) return;
    f.classList.add('active');
    Timer.setTimeout(() => f.classList.remove('active'), 140);
  }
  function shakeCabinet() {
    const sh = $('app-shell'); if (!sh) return;
    sh.classList.remove('shaking'); void sh.offsetWidth; sh.classList.add('shaking');
    Timer.setTimeout(() => sh.classList.remove('shaking'), 350);
  }
  function megaShakeCabinet() {
    const sh = $('app-shell'); if (!sh) return;
    sh.classList.remove('shaking', 'mega-shaking'); void sh.offsetWidth; sh.classList.add('mega-shaking');
    Timer.setTimeout(() => sh.classList.remove('mega-shaking'), 900);
  }
  function pulseVignette(snow = false) {
    const v = $('fx-vignette'); if (!v) return;
    v.classList.toggle('snow', snow);
    v.classList.add('pulse');
    Timer.setTimeout(() => v.classList.remove('pulse', 'snow'), snow ? 460 : 220);
  }
  async function playBlackout(fastMode, ms = 340) {
    const b = $('fx-blackout'); if (!b) return;
    AUDIO.blackout(); vibrate(45);
    b.classList.add('active');
    await Timer.sleep(fastMode ? Math.round(ms * 0.65) : ms);
    b.classList.remove('active');
  }
  async function playShatterUpgrade(fastMode) {
    const sh = $('fx-shatter'); if (!sh) return;
    AUDIO.shatter(); flashScreen(); shakeCabinet(); vibrate(85);
    CanvasFX.spawnSparks(210, 360, '#FFFFFF', 42);
    sh.classList.add('active');
    await Timer.sleep(fastMode ? 320 : 480);
    sh.classList.remove('active');
  }
  async function playRewindFx() {
    const rw = $('fx-rewind');
    const sh = $('app-shell');
    if (!rw) return;
    AUDIO.rewind(); vibrate(55);
    if (sh) sh.classList.add('vortex-warp');
    rw.classList.add('active');
    await Timer.sleep(920);
    rw.classList.remove('active');
    if (sh) sh.classList.remove('vortex-warp');
  }
  // 最初の35歳->0歳巻き戻し（気持ち遅めで重みのある1.6秒タイムリープ）
  async function playTimeleap() {
    const tl = $('fx-timeleap');
    const ageEl = $('timeleap-age');
    if (!tl || !ageEl) return;
    AUDIO.timeleap(); vibrate(55);
    tl.classList.add('active');
    const steps = [35, 34, 32, 30, 27, 24, 22, 18, 15, 12, 10, 6, 3, 0];
    for (let i = 0; i < steps.length; i++) {
      ageEl.textContent = `${steps[i]}歳`;
      // 最初ゆったり -> 中盤加速 -> 0歳直前でグッとタメる
      const wait = i === 0 ? 180 : i >= steps.length - 2 ? 155 : i < 3 ? 130 : 92;
      await Timer.sleep(wait);
    }
    flashScreen();
    CanvasFX.spawnConfetti(60, 'gold');
    await Timer.sleep(420);
    tl.classList.remove('active');
  }

  return {
    Timer, CanvasFX, AUDIO, ASSETS,
    vibrate, showToast, flashScreen, shakeCabinet, megaShakeCabinet, pulseVignette,
    playBlackout, playShatterUpgrade, playRewindFx, playTimeleap
  };
})();
