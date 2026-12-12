/* =====================================================================
   メインゲームエンジン（状態管理・スロット進行・判定・トレカPNG出力）
===================================================================== */
(() => {
  'use strict';

  const { DEFAULT_NAMES, STAT_DEFS, AREAS, COMBOS, ZUKAN_TITLES, STEPS, resolveStepOutcome } = window.GAME_DATA;
  const {
    Timer, CanvasFX: FX, AUDIO, ASSETS,
    vibrate, showToast, flashScreen, shakeCabinet, megaShakeCabinet, pulseVignette,
    playBlackout, playShatterUpgrade, playRewindFx, playTimeleap
  } = window.GAME_FX;

  const $ = (id) => document.getElementById(id);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const rand = (n) => Math.floor(Math.random() * n);

  /* -------------------- 図鑑 & 最高到達階ストレージ -------------------- */
  const ZUKAN = (() => {
    const KEY = 'yamagata_slot_zukan_v3';
    let unlocked = new Set();
    let playCount = 0;
    let bestFloor = 0;
    function load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const o = JSON.parse(raw);
          unlocked = new Set(o.ids || []);
          playCount = o.plays || 0;
          bestFloor = o.bestFloor || 0;
        }
      } catch (_) {}
    }
    function save() {
      try { localStorage.setItem(KEY, JSON.stringify({ ids: [...unlocked], plays: playCount, bestFloor })); } catch (_) {}
    }
    return {
      load,
      unlock(id) { if (!id) return; unlocked.add(id); save(); },
      incPlay() { playCount++; save(); return playCount; },
      recordFloor(f) { if (f > bestFloor) { bestFloor = f; save(); } return bestFloor; },
      bestFloor: () => bestFloor,
      has: (id) => unlocked.has(id),
      count: () => unlocked.size,
      plays: () => playCount
    };
  })();

  /* -------------------- 状態管理（初期テンプレート1本化） -------------------- */
  const NAME_STORAGE_KEY = 'yamagata_slot_player_name_v4';
  function resolvePlayerName() {
    const inp = $('input-player-name');
    const raw = inp ? inp.value.trim().slice(0, 8) : '';
    if (raw) {
      try { localStorage.setItem(NAME_STORAGE_KEY, raw); } catch (_) {}
      return raw;
    }
    return DEFAULT_NAMES[rand(DEFAULT_NAMES.length)];
  }

  function createInitialState() {
    return {
      phase: 'IDLE', stepIdx: 0, retries: 2, snapshot: null,
      playerName: 'タカシ', statsUnlocked: false,
      height: 50.0, study: 50, comm: 50, local: 50, qol: 50, income: 0,
      area: AREAS.murayama, highSchool: '',
      hsBonus: false, scholarship: false, residence: 'yamagata', isYamadai: false,
      career: null, workType: 'normal', married: false, bachelorType: 'none',
      equipName: '', hasHome: false, hasMeltHome: false, has4WD: false, hasZankure: false,
      ramenRisk: false, prepBad: false, prepUr: false,
      combosHit: [], verdict: null, nijikaiResult: '一次会で帰宅', nijikaiDone: false,
      reachedFloor: 1, baseFloor: 1, pushBonus: 0, finalCombatPower: 0, scoreSubmitted: false,
      pendingChoice: null,
      orbOverride: null, orbBoost: false,
      kiaiLeft: 1, kiaiArmed: false, kiaiActive: false,
      slumpCount: 0, revengeActive: false,
      lastOutcomeTitle: '', justRetried: false
    };
  }

  const STATE = { ...createInitialState(), phase: 'TITLE', fastMode: false };

  function resetState(keepName = false) {
    Timer.clearAll();
    slotSkipRequested = false;
    const fast = STATE.fastMode;
    const pName = keepName ? STATE.playerName : resolvePlayerName();
    Object.assign(STATE, createInitialState(), { fastMode: fast, playerName: pName });
    FX.setSideLed('');
    ASSETS.applyBg(false);
    AUDIO.setBgmMode('normal');
    renderAll();
  }

  function saveSnapshot() {
    const snap = { ...STATE, areaId: STATE.area.id };
    delete snap.snapshot;
    delete snap.area;
    delete snap.retries;
    delete snap.fastMode;
    delete snap.orbOverride;
    delete snap.orbBoost;
    delete snap.kiaiLeft;
    delete snap.kiaiArmed;
    delete snap.kiaiActive;
    delete snap.lastOutcomeTitle;
    delete snap.justRetried;
    STATE.snapshot = JSON.stringify(snap);
  }

  function loadSnapshot() {
    if (!STATE.snapshot) return;
    const prevTitle = STATE.lastOutcomeTitle;
    const keepRetries = STATE.retries;
    const keepKiaiLeft = STATE.kiaiLeft;
    const keepFast = STATE.fastMode;
    const s = JSON.parse(STATE.snapshot);
    Object.assign(STATE, s);
    STATE.area = AREAS[s.areaId] || AREAS.murayama;
    // 残りタイムリープ回数・気合残数・倍速設定は巻き戻さず現在値を維持する
    STATE.retries = keepRetries;
    STATE.kiaiLeft = keepKiaiLeft;
    STATE.kiaiArmed = false;
    STATE.kiaiActive = false;
    STATE.fastMode = keepFast;
    // タイムリープ発動後は同じターンへの連続空打ちを防止し、直前結果除外を有効化
    STATE.snapshot = null;
    STATE.orbOverride = null;
    STATE.orbBoost = false;
    STATE.lastOutcomeTitle = prevTitle;
    STATE.justRetried = true;
  }

  /* -------------------- 6パラメータパネル動的生成 -------------------- */
  function buildMeterGrid() {
    const grid = $('meter-grid');
    if (!grid) return;
    grid.innerHTML = STAT_DEFS.map((st) => `
      <div id="panel-${st.key}" class="stat-card" style="--accent: ${st.accent};">
        <div class="flex items-center justify-between border-b border-white/10 pb-1">
          <div class="flex items-center gap-1.5">
            <svg style="color:${st.accent}" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${st.icon}</svg>
            <span class="text-[11px] font-black text-slate-100 whitespace-nowrap">${st.label}</span>
          </div>
          <span class="text-[10px] font-bold whitespace-nowrap ${st.unitClass}">${st.unit}</span>
        </div>
        <div class="flex items-center justify-center my-auto">
          <span id="val-${st.key}" class="stat-num outline-md ${st.valClass}">${st.initVal}</span>
        </div>
        <div id="led-${st.key}" class="led-gauge"></div>
        <div id="drum-${st.key}" class="drum-overlay">
          <span class="drum-tag">${st.label}</span>
          <span id="drum-val-${st.key}" class="drum-val pos outline-lg">+0</span>
        </div>
      </div>
    `).join('');
  }

  /* -------------------- カットイン & UI描画 -------------------- */
  function spawnFloatDelta(panelId, text, pos) {
    const panel = $(panelId);
    if (!panel) return;
    const el = document.createElement('div');
    el.className = `float-delta outline-md ${pos ? 'pos' : 'neg'}`;
    el.textContent = text;
    panel.appendChild(el);
    Timer.setTimeout(() => el.remove(), 1100);
  }

  // カットイン（autoMs > 0 は自動抜け、slamChunks 指定時はドン！ドン！ドン！ドン！連打アニメ、customImgUrlで背景直接指定可）
  function showCutin(title, sub, theme = 'red', seType = 'slam', autoMs = 0, slamChunks = null, customImgUrl = '') {
    return new Promise((resolve) => {
      const ov = $('overlay-cutin');
      const ban = $('cutin-banner');
      const titleEl = $('cutin-title');
      const prompt = $('cutin-tap-prompt');
      $('cutin-sub').textContent = sub;
      ban.className = `cutin-slash cutin-theme-${theme === 'boom' ? 'red' : theme}`;
      ov.classList.remove('mode-rainbow', 'mode-gold');
      if (theme === 'rainbow' || theme === 'boom') ov.classList.add('mode-rainbow');
      else if (theme === 'gold') ov.classList.add('mode-gold');
      if (prompt) prompt.style.display = autoMs > 0 ? 'none' : 'inline-flex';

      const imgKey = (theme === 'rainbow' || theme === 'gold') ? 'cutin_rainbow' : theme === 'snow' ? 'cutin_snow' : theme === 'red' ? 'cutin_red' : '';
      const url = customImgUrl || (imgKey ? ASSETS.getCutin(imgKey) : '');
      ban.style.backgroundImage = url ? `url('${url}')` : '';

      if (slamChunks && slamChunks.length) {
        const cls = theme === 'boom' ? 'boom-text' : theme === 'rainbow' ? 'rainbow-text' : 'gold-text';
        titleEl.innerHTML = `<span class="slam-row">${slamChunks.map((ch) => `<span class="slam-chunk ${cls}" data-text="${ch}"><span class="slam-chunk-fill">${ch}</span></span>`).join('')}</span>`;
      } else {
        titleEl.textContent = title;
      }

      if (seType === 'ur' && !slamChunks) {
        AUDIO.urKyuin(); FX.setSideLed('rainbow'); FX.spawnConfetti(110, 'rainbow');
        Timer.setTimeout(() => FX.spawnConfetti(80, 'gold'), 280);
      } else if (seType === 'ssr' && !slamChunks) {
        AUDIO.ssrChime(); FX.setSideLed('gold'); FX.spawnConfetti(70, 'gold');
      } else if (seType === 'whiteout') {
        AUDIO.whiteout(); pulseVignette(true); FX.spawnConfetti(95, 'snow');
      } else if (seType === 'combo') {
        AUDIO.comboFanfare(); FX.setSideLed('rainbow'); FX.spawnConfetti(85, theme === 'snow' ? 'snow' : 'gold');
      } else if (seType === 'bad') {
        AUDIO.badBuzz(); FX.setSideLed('tension');
      } else if (!slamChunks) {
        AUDIO.cutinSlam(); FX.setSideLed(theme === 'rainbow' ? 'rainbow' : 'tension');
        FX.spawnConfetti(42, theme === 'rainbow' ? 'rainbow' : 'red');
      }

      if (slamChunks && slamChunks.length) {
        AUDIO.duckBgm(1600);
        FX.setSideLed(theme === 'rainbow' || theme === 'boom' ? 'rainbow' : 'gold');
        const nodes = titleEl.querySelectorAll('.slam-chunk');
        const stepGap = STATE.fastMode ? 105 : 165;
        nodes.forEach((node, idx) => {
          const isLast = idx === nodes.length - 1;
          Timer.setTimeout(() => {
            node.classList.add('hit');
            AUDIO.slamBeat(idx, isLast);
            if (theme === 'boom') megaShakeCabinet();
            else shakeCabinet();
            vibrate(isLast ? 110 : 38);
            if (isLast) {
              flashScreen();
              if (seType === 'boom') {
                AUDIO.megaExplosion();
                FX.spawnConfetti(140, 'boom');
                Timer.setTimeout(() => FX.spawnConfetti(110, 'rainbow'), 260);
              } else if (seType === 'ur') {
                AUDIO.urKyuin();
                FX.spawnConfetti(120, 'rainbow');
                Timer.setTimeout(() => FX.spawnConfetti(85, 'gold'), 260);
              } else {
                AUDIO.ssrChime();
                FX.spawnConfetti(80, 'gold');
              }
            }
          }, 80 + idx * stepGap);
        });
      } else {
        flashScreen(); shakeCabinet(); vibrate(seType === 'ur' ? 90 : 55);
      }

      ov.classList.add('active');

      let done = false;
      let armed = false;
      const finish = (clicked = false) => {
        if (done) return;
        done = true;
        ov.removeEventListener('click', onTap);
        if (clicked) AUDIO.click();
        ov.classList.remove('active', 'mode-rainbow', 'mode-gold');
        FX.setSideLed('');
        resolve();
      };
      const onTap = () => { if (armed) finish(true); };
      const armMs = slamChunks ? (STATE.fastMode ? 480 : 760) : (seType === 'ur' ? 420 : 220);
      Timer.setTimeout(() => { armed = true; }, armMs);
      ov.addEventListener('click', onTap);
      if (autoMs > 0) {
        Timer.setTimeout(() => finish(false), STATE.fastMode ? Math.round(autoMs * 0.72) : autoMs);
      }
    });
  }

  // 保留変化（発生率16%に絞って希少な激アツ前兆に）
  function maybeUpgradeNextOrb() {
    STATE.orbOverride = null;
    STATE.orbBoost = false;
    const nextStep = STEPS[STATE.stepIdx];
    if (!nextStep || nextStep.orb === 'rainbow') return;
    if (Math.random() < 0.16) {
      const toRainbow = Math.random() < 0.3;
      STATE.orbOverride = toRainbow ? 'rainbow' : 'red';
      STATE.orbBoost = true;
      renderAll();
      const firstOrb = $('orb-row') && $('orb-row').firstElementChild;
      if (firstOrb) {
        firstOrb.classList.add('orb-upgraded');
        AUDIO.orbChange();
        FX.spawnSparks(75, $('app-shell').getBoundingClientRect().height - 96, toRainbow ? '#FFE033' : '#FF2E43', 24);
        showToast(toRainbow ? '保留変化！ 虹オーブ降臨！！' : '保留変化！ 赤オーブに昇格！！');
      }
    }
  }

  function renderLed(id, ratio, cls) {
    const el = $(id); if (!el) return;
    const lit = clamp(Math.round(ratio * 10), 0, 10);
    let html = '';
    for (let i = 0; i < 10; i++) html += `<div class="led-seg ${i < lit ? cls : ''}"></div>`;
    el.innerHTML = html;
  }

  function getEffectiveStep(step) {
    if (!step) return { age: 35, label: '35歳・運命の同窓会', short: '同窓会', sub: '運命の同窓会' };
    if (step.id === 'job22' && STATE.hsBonus) {
      return {
        ...step,
        label: '22歳・社会人4年目の昇格戦',
        short: '昇格戦',
        cutinSub: '高卒4年目・出世の転機到来！！'
      };
    }
    return step;
  }

  let slotSkipRequested = false;

  // タイムリープ温存ボーナス（残1回ごとに 到達階+1F相当 / 戦闘力+2500 / 二次会勝率+5%）
  function getLeapBonusScore() { return Math.max(0, STATE.retries) * 6; }
  function getLeapBonusPower() { return Math.max(0, STATE.retries) * 2500; }
  function getLeapBonusNijikai() { return Math.max(0, STATE.retries) * 0.05; }

  // プレイ中のコンボ成立・リーチ・BAD警告を判定して最優先の1件を返す
  function getComboTacticalStatus() {
    if (!STATE.statsUnlocked) {
      return { kind: 'idle', text: 'コンボ狙い: 全18種の役を狙え！', reaches: [] };
    }
    const hits = evaluateCombos();
    const hitIds = new Set(hits.map((c) => c.id));
    const goodHits = hits.filter((c) => !c.bad);
    const badHits = hits.filter((c) => c.bad);

    const isYmg = STATE.residence === 'yamagata';
    const jName = STATE.career ? STATE.career.name : '';
    const isStable = (STATE.career && STATE.career.pub) || /銀行|東北電力|テレビ局/.test(jName);
    const isSnowArea = ['okitama', 'mogami', 'shonai'].includes(STATE.area.id);

    // BADコンボ成立・警告を最優先で伝える（タイムリープ判断に直結）
    if (badHits.length > 0) {
      return { kind: 'bad', text: `BAD発生中: ${badHits[0].name} (回避推奨！)`, reaches: [] };
    }
    if (STATE.hasZankure && STATE.income <= 500) {
      return { kind: 'bad', text: '警告: 残クレ地獄コンボの危険！', reaches: [] };
    }
    if (!isYmg && STATE.qol <= 42 && STATE.stepIdx >= 7) {
      return { kind: 'bad', text: '警告: 余裕低下で都会消耗BADの危険！', reaches: [] };
    }
    if (isSnowArea && isYmg && STATE.qol <= 42 && !STATE.has4WD && !STATE.hasMeltHome && STATE.stepIdx >= 9) {
      return { kind: 'bad', text: '警告: 雪の壁BADの危険！余裕か4WD必須', reaches: [] };
    }

    // 良コンボの「あと1条件」リーチ一覧を抽出
    const reaches = [];
    if (!hitIds.has('c_snow') && isYmg && STATE.stepIdx >= 9 && (STATE.hasMeltHome || STATE.has4WD || STATE.stepIdx <= 12)) {
      if (STATE.hasMeltHome && !STATE.has4WD) reaches.push({ id: 'c_snow', name: '雪国完全体', need: '4WD' });
      else if (STATE.has4WD && !STATE.hasMeltHome) reaches.push({ id: 'c_snow', name: '雪国完全体', need: '融雪マイホーム' });
    }
    if (!hitIds.has('c_hs') && STATE.hsBonus && !STATE.scholarship && !STATE.hasHome) {
      reaches.push({ id: 'c_hs', name: '高卒ジャイアントキリング', need: 'マイホーム' });
    }
    if (!hitIds.has('c_elite') && isYmg && isStable && !STATE.married && STATE.stepIdx <= 10) {
      reaches.push({ id: 'c_elite', name: '地元安定エリート', need: '結婚' });
    }
    if (!hitIds.has('c_yamadai') && STATE.isYamadai && isYmg && STATE.study < 62) {
      reaches.push({ id: 'c_yamadai', name: '地元最高峰・山大ブランド', need: `学力+${Math.ceil(62 - STATE.study)}` });
    }
    if (!hitIds.has('c_height_king')) {
      if (STATE.height >= 180 && STATE.comm >= 52 && STATE.comm < 70) {
        reaches.push({ id: 'c_height_king', name: '圧巻のハイスペック身長', need: `コミュ+${Math.ceil(70 - STATE.comm)}` });
      } else if (STATE.comm >= 70 && STATE.height >= 173 && STATE.height < 180 && STATE.stepIdx <= 4) {
        reaches.push({ id: 'c_height_king', name: '圧巻のハイスペック身長', need: '身長180cm' });
      }
    }
    if (!hitIds.has('c_onsen_master')) {
      if (STATE.qol >= 75 && STATE.local >= 52 && STATE.local < 70) {
        reaches.push({ id: 'c_onsen_master', name: '山形の湯けむり無双', need: `地元愛+${Math.ceil(70 - STATE.local)}` });
      } else if (STATE.local >= 70 && STATE.qol >= 58 && STATE.qol < 75) {
        reaches.push({ id: 'c_onsen_master', name: '山形の湯けむり無双', need: `余裕+${Math.ceil(75 - STATE.qol)}` });
      }
    }
    if (!hitIds.has('c_sakuranbo') && STATE.area.id === 'murayama' && STATE.local >= 75 && STATE.income >= 380 && STATE.income < 520) {
      reaches.push({ id: 'c_sakuranbo', name: 'サクランボ御殿の覇者', need: `年収+${Math.ceil(520 - STATE.income)}万` });
    }
    if (!hitIds.has('c_king') && STATE.bachelorType === 'king') {
      if (STATE.income < 480) reaches.push({ id: 'c_king', name: '最強の独身貴族', need: `年収+${Math.ceil(480 - STATE.income)}万` });
      else if (STATE.qol < 65) reaches.push({ id: 'c_king', name: '最強の独身貴族', need: `余裕+${Math.ceil(65 - STATE.qol)}` });
    }
    if (!hitIds.has('c_love_home') && STATE.married) {
      if (!STATE.hasHome && STATE.qol >= 65 && STATE.stepIdx <= 12) reaches.push({ id: 'c_love_home', name: '理想のマイホーム家庭', need: 'マイホーム' });
      else if (STATE.hasHome && STATE.qol < 70) reaches.push({ id: 'c_love_home', name: '理想のマイホーム家庭', need: `余裕+${Math.ceil(70 - STATE.qol)}` });
    }
    if (!hitIds.has('c_tokyo_ace') && !isYmg && STATE.income >= 560) {
      if (STATE.income < 700) reaches.push({ id: 'c_tokyo_ace', name: '大都会エリート凱旋', need: `年収+${Math.ceil(700 - STATE.income)}万` });
      else if (STATE.qol < 55) reaches.push({ id: 'c_tokyo_ace', name: '大都会エリート凱旋', need: `余裕+${Math.ceil(55 - STATE.qol)}` });
    }
    if (!hitIds.has('c_shonai') && STATE.area.id === 'shonai' && isYmg && !STATE.ramenRisk && STATE.stepIdx <= 12) {
      reaches.push({ id: 'c_shonai', name: '庄内プライド', need: '麺活覚醒' });
    }
    if (!hitIds.has('c_perfect_body') && STATE.height >= 175 && STATE.qol >= 65 && STATE.stepIdx >= 10 && STATE.stepIdx <= 13) {
      reaches.push({ id: 'c_perfect_body', name: '35歳・彫刻ボディ仕上げ', need: '34歳UR準備' });
    }

    if (reaches.length > 0) {
      const top = reaches[0];
      const prefix = goodHits.length > 0 ? `成立${goodHits.length} / ` : '';
      return { kind: 'reach', text: `${prefix}リーチ: ${top.name} (あと${top.need})`, reaches };
    }
    if (goodHits.length > 0) {
      return { kind: 'combo', text: `成立コンボ ${goodHits.length}個: ${goodHits[0].name}`, reaches: [] };
    }
    return { kind: 'idle', text: 'コンボ狙い: ステータスを伸ばして役を狙え！', reaches: [] };
  }

  function renderAll() {
    const isDone = STATE.stepIdx >= STEPS.length;
    const step = isDone
      ? { age: 35, label: '35歳・運命の同窓会', short: '同窓会' }
      : getEffectiveStep(STEPS[STATE.stepIdx]);
    $('hdr-age').textContent = `${step.age}歳`;
    $('hdr-area').textContent = STATE.stepIdx === 0 ? '山形' : STATE.area.name;
    $('hdr-turn').textContent = `${String(Math.min(STATE.stepIdx + 1, STEPS.length)).padStart(2, '0')}/${STEPS.length}`;
    $('stage-label').textContent = step.label;

    const track = $('life-track');
    if (track) {
      track.innerHTML = STEPS.map((_, i) => `<div class="life-node ${i < STATE.stepIdx ? 'passed' : i === STATE.stepIdx ? 'current' : ''}"></div>`).join('');
    }

    if (!STATE.statsUnlocked) {
      STAT_DEFS.forEach((st) => {
        const p = $(`panel-${st.key}`);
        if (p) p.classList.add('stat-locked');
        $(`val-${st.key}`).textContent = '--';
        renderLed(`led-${st.key}`, 0, st.ledClass);
      });
    } else {
      STAT_DEFS.forEach((st) => {
        const p = $(`panel-${st.key}`);
        if (p) p.classList.remove('stat-locked');
      });
      $('val-height').textContent = STATE.height.toFixed(1);
      $('val-study').textContent = Math.round(STATE.study);
      $('val-comm').textContent = Math.round(STATE.comm);
      $('val-local').textContent = Math.round(STATE.local);
      $('val-qol').textContent = Math.round(STATE.qol);
      $('val-income').textContent = Math.round(STATE.income);

      renderLed('led-height', (STATE.height - 50) / 140, 'on-sky');
      renderLed('led-study', (STATE.study - 25) / 50, 'on-indigo');
      renderLed('led-comm', STATE.comm / 99, 'on-amber');
      renderLed('led-local', STATE.local / 99, 'on-rose');
      renderLed('led-qol', STATE.qol / 99, 'on-emerald');
      renderLed('led-income', STATE.income / 750, 'on-gold');
    }

    const row = $('orb-row');
    let orbHtml = '';
    for (let i = 0; i < 5; i++) {
      const st = STEPS[STATE.stepIdx + i];
      const isNext = i === 0;
      const orbColor = (isNext && STATE.orbOverride) ? STATE.orbOverride : (st ? st.orb : (i === 0 ? 'rainbow' : ''));
      orbHtml += `<div class="orb-socket ${isNext ? 'next-orb' : ''}"><div class="orb-gem ${orbColor}"></div></div>`;
    }
    row.innerHTML = orbHtml;
    $('next-preview').textContent = isDone ? '次:35歳同窓会' : `次:${step.short}`;

    const canPush = STATE.phase === 'IDLE';
    $('btn-push').disabled = !canPush;
    $('btn-push-label').textContent = isDone
      ? '霞城セントラルへ！(PUSH)'
      : STATE.kiaiArmed ? '気合で回す！(PUSH)' : '回す！(PUSH)';
    $('retry-count').textContent = `(残${STATE.retries})`;
    $('btn-retry').disabled = !(canPush && STATE.retries > 0 && STATE.snapshot && STATE.stepIdx > 0);

    // 1回限りの「気合の一撃」ボタン状態更新
    const kiaiBtn = $('btn-kiai');
    const kiaiLbl = $('kiai-label');
    const kiaiCnt = $('kiai-count');
    if (kiaiBtn && kiaiLbl && kiaiCnt) {
      const canKiai = canPush && !isDone && STATE.kiaiLeft > 0;
      kiaiBtn.disabled = !canKiai;
      kiaiBtn.classList.toggle('kiai-armed', canKiai && STATE.kiaiArmed);
      kiaiLbl.textContent = STATE.kiaiArmed ? '気合ON!' : '気合';
      kiaiCnt.textContent = STATE.kiaiLeft > 0 ? `(残${STATE.kiaiLeft})` : '(済)';
    }

    // コンボ・リーチ＆逆襲の山形魂＆温存ボーナス帯を更新
    const reachPill = $('combo-reach-pill');
    const reachTxt = $('combo-reach-txt');
    if (reachPill && reachTxt) {
      const tac = getComboTacticalStatus();
      reachTxt.textContent = tac.text;
      reachPill.className = 'tactical-pill reach cursor-pointer text-left' + (
        tac.kind === 'bad' ? ' has-bad-warn'
        : tac.kind === 'reach' ? ' has-reach'
        : tac.kind === 'combo' ? ' has-combo' : ''
      );
    }

    const revPill = $('revenge-pill');
    if (revPill) {
      revPill.classList.toggle('hidden', !STATE.revengeActive || isDone);
    }

    const leapPill = $('leap-bonus-pill');
    if (leapPill) {
      if (STATE.retries >= 2) {
        leapPill.textContent = '温存 +2F';
        leapPill.className = 'tactical-pill leap';
      } else if (STATE.retries === 1) {
        leapPill.textContent = '温存 +1F';
        leapPill.className = 'tactical-pill leap';
      } else {
        leapPill.textContent = '温存なし';
        leapPill.className = 'tactical-pill leap spent';
      }
    }
  }

  /* -------------------- スロット回転 & カウントアップ -------------------- */
  async function tweenStatValues(before, after, activeKeys) {
    const frames = STATE.fastMode ? 7 : 12;
    for (let f = 1; f <= frames; f++) {
      const ease = 1 - Math.pow(1 - f / frames, 3);
      if (f % 3 === 1) AUDIO.countTick();
      activeKeys.forEach((k) => {
        const cur = before[k] + (after[k] - before[k]) * ease;
        $(`val-${k}`).textContent = k === 'height' ? cur.toFixed(1) : Math.round(cur);
      });
      await Timer.sleep(STATE.fastMode ? 16 : 24);
    }
  }

  // 1ターン目専用：身長から1項目ずつ「バン！バン！バン！」と埋まっていく初期ステータス確定演出
  async function animateBirthReveal(deltas) {
    if (deltas.height) STATE.height = clamp(+(STATE.height + deltas.height).toFixed(1), 45, 195);
    if (deltas.study) STATE.study = clamp(STATE.study + deltas.study, 30, 75);
    if (deltas.comm) STATE.comm = clamp(STATE.comm + deltas.comm, 5, 99);
    if (deltas.local) STATE.local = clamp(STATE.local + deltas.local, 5, 99);
    if (deltas.qol) STATE.qol = clamp(STATE.qol + deltas.qol, 5, 99);
    if (deltas.income) STATE.income = clamp(STATE.income + deltas.income, 0, 950);

    const shellRect = $('app-shell').getBoundingClientRect();
    const ratios = {
      height: (STATE.height - 50) / 140,
      study: (STATE.study - 25) / 50,
      comm: STATE.comm / 99,
      local: STATE.local / 99,
      qol: STATE.qol / 99,
      income: STATE.income / 750
    };

    for (let idx = 0; idx < STAT_DEFS.length; idx++) {
      const st = STAT_DEFS[idx];
      const k = st.key;
      const p = $(`panel-${k}`);
      const dr = $(`drum-${k}`);
      const dv = $(`drum-val-${k}`);
      const isLast = idx === STAT_DEFS.length - 1;

      p.classList.remove('stat-locked');
      p.classList.add('active-gold');
      dr.classList.add('active', 'spinning');

      const ticks = STATE.fastMode ? 3 : 5;
      for (let t = 0; t < ticks; t++) {
        AUDIO.reelTick();
        const rnd = k === 'height' ? (48 + rand(8)).toFixed(1) : k === 'income' ? rand(5) * 10 : (40 + rand(25));
        dv.className = 'drum-val outline-lg pos';
        dv.textContent = rnd;
        await Timer.sleep(STATE.fastMode ? 34 : 52);
      }

      // バン！！と確定してパネルに刻む
      dr.classList.remove('active', 'spinning');
      p.classList.remove('active-gold', 'reveal-bang');
      void p.offsetWidth;
      p.classList.add('reveal-bang');

      const finalStr = k === 'height' ? STATE.height.toFixed(1) : Math.round(STATE[k]);
      $(`val-${k}`).textContent = finalStr;
      renderLed(`led-${k}`, ratios[k], st.ledClass);

      AUDIO.slamBeat(idx, isLast);
      shakeCabinet();
      vibrate(isLast ? 65 : 28);
      const pr = p.getBoundingClientRect();
      FX.spawnSparks(pr.left - shellRect.left + pr.width / 2, pr.top - shellRect.top + pr.height / 2, st.accent, isLast ? 32 : 20);

      const d = deltas[k];
      if (d && d !== 0) {
        spawnFloatDelta(`panel-${k}`, `${d >= 0 ? '+' : ''}${k === 'height' ? d.toFixed(1) : Math.round(d)}${k === 'income' ? '万' : ''}`, d >= 0);
      }
      await Timer.sleep(STATE.fastMode ? 120 : 210);
      p.classList.remove('reveal-bang');
    }

    STATE.statsUnlocked = true;
    flashScreen();
    renderAll();
    await Timer.sleep(STATE.fastMode ? 360 : 680);
  }

  async function animateSlotRoll(deltas, onMidSpin = null, rarity = 'N') {
    const keys = STAT_DEFS.map((s) => s.key);
    const active = keys.filter((k) => deltas[k] && deltas[k] !== 0);
    if (!active.length) {
      if (onMidSpin) await onMidSpin();
      return;
    }

    slotSkipRequested = false;
    let skipArmed = false;
    const isHotRar = rarity === 'UR' || rarity === 'SSR';
    const onSkipTap = () => { if (skipArmed) slotSkipRequested = true; };
    const shellEl = $('app-shell');
    if (shellEl) shellEl.addEventListener('click', onSkipTap);
    Timer.setTimeout(() => { skipArmed = true; }, 120);

    try {
      const before = { height: STATE.height, study: STATE.study, comm: STATE.comm, local: STATE.local, qol: STATE.qol, income: STATE.income };
      keys.forEach((k) => {
        const p = $(`panel-${k}`);
        if (active.includes(k)) {
          p.classList.add(deltas[k] < 0 ? 'active-red' : 'active-gold');
          const dr = $(`drum-${k}`);
          dr.classList.add('active', 'spinning');
          dr.classList.remove('locked', 'locked-neg');
        } else {
          p.classList.add('dimmed');
        }
      });

      // 通常ターン(N/R)は軽快に短く、SSR/URは重厚にタメて緩急をつける
      const baseTicks = STATE.fastMode ? 4 : (isHotRar ? 8 : 6);
      const lockedSet = new Set();
      for (let i = 0; i < baseTicks; i++) {
        if (slotSkipRequested && !onMidSpin) break;
        if (slotSkipRequested && onMidSpin && i >= 2) break;
        AUDIO.reelTick();
        active.forEach((k) => {
          const dv = $(`drum-val-${k}`);
          const v = k === 'income' ? (rand(18) - 4) * 20 : (rand(18) - 4);
          dv.className = `drum-val outline-lg ${v >= 0 ? 'pos' : 'neg'}`;
          dv.textContent = `${v >= 0 ? '+' : ''}${v}${k === 'income' ? '万' : ''}`;
        });
        await Timer.sleep(STATE.fastMode ? 36 : (isHotRar ? 62 : 48));
      }

      // 回転中の隠し昇格フック（数値が確定する前にパリーン！！と画面割れ昇格 / 絶対に飛ばさない）
      if (onMidSpin) {
        await onMidSpin();
        slotSkipRequested = false;
      }

      const shellRect = $('app-shell').getBoundingClientRect();
      for (let idx = 0; idx < active.length; idx++) {
        const k = active[idx];
        lockedSet.add(k);
        const d = deltas[k];
        const dr = $(`drum-${k}`);
        const dv = $(`drum-val-${k}`);
        dr.classList.remove('spinning');
        dr.classList.add(d < 0 ? 'locked-neg' : 'locked');
        dv.className = `drum-val outline-lg ${d >= 0 ? 'pos' : 'neg'}`;
        dv.textContent = `${d >= 0 ? '+' : ''}${k === 'height' ? d.toFixed(1) : Math.round(d)}${k === 'income' ? '万' : ''}`;
        AUDIO.reelStop(idx, d < 0);
        vibrate(d < 0 ? 35 : 24);

        const pr = $(`panel-${k}`).getBoundingClientRect();
        FX.spawnSparks(pr.left - shellRect.left + pr.width / 2, pr.top - shellRect.top + pr.height / 2, d >= 0 ? '#FFE033' : '#FF2E43', 22);

        const remain = active.filter((rk) => !lockedSet.has(rk));
        if (remain.length && !slotSkipRequested) {
          const subTicks = STATE.fastMode ? 1 : (isHotRar ? 2 : 1);
          for (let t = 0; t < subTicks; t++) {
            if (slotSkipRequested) break;
            await Timer.sleep(STATE.fastMode ? 44 : (isHotRar ? 80 : 58));
            AUDIO.reelTick();
            remain.forEach((rk) => {
              const rdv = $(`drum-val-${rk}`);
              const v = rk === 'income' ? (rand(18) - 4) * 20 : (rand(18) - 4);
              rdv.className = `drum-val outline-lg ${v >= 0 ? 'pos' : 'neg'}`;
              rdv.textContent = `${v >= 0 ? '+' : ''}${v}${rk === 'income' ? '万' : ''}`;
            });
          }
        }
      }

      await Timer.sleep(slotSkipRequested ? 110 : (STATE.fastMode ? 260 : (isHotRar ? 520 : 360)));

      if (deltas.height) STATE.height = clamp(+(STATE.height + deltas.height).toFixed(1), 45, 195);
      if (deltas.study) STATE.study = clamp(STATE.study + deltas.study, 30, 75);
      if (deltas.comm) STATE.comm = clamp(STATE.comm + deltas.comm, 5, 99);
      if (deltas.local) STATE.local = clamp(STATE.local + deltas.local, 5, 99);
      if (deltas.qol) STATE.qol = clamp(STATE.qol + deltas.qol, 5, 99);
      if (deltas.income) STATE.income = clamp(STATE.income + deltas.income, 0, 950);

      const after = { height: STATE.height, study: STATE.study, comm: STATE.comm, local: STATE.local, qol: STATE.qol, income: STATE.income };
      keys.forEach((k) => $(`drum-${k}`).classList.remove('active', 'spinning', 'locked', 'locked-neg'));

      active.forEach((k) => {
        const d = deltas[k];
        const p = $(`panel-${k}`);
        p.classList.remove('pop-hit'); void p.offsetWidth; p.classList.add('pop-hit');
        spawnFloatDelta(`panel-${k}`, `${d >= 0 ? '+' : ''}${k === 'height' ? d.toFixed(1) : Math.round(d)}${k === 'income' ? '万' : ''}`, d >= 0);
      });

      if (slotSkipRequested) {
        active.forEach((k) => {
          $(`val-${k}`).textContent = k === 'height' ? after[k].toFixed(1) : Math.round(after[k]);
        });
      } else {
        await tweenStatValues(before, after, active);
      }
      renderAll();
      await Timer.sleep(slotSkipRequested ? 160 : (STATE.fastMode ? 320 : (isHotRar ? 740 : 480)));
      keys.forEach((k) => $(`panel-${k}`).classList.remove('dimmed', 'active-gold', 'active-red'));
    } finally {
      if (shellEl) shellEl.removeEventListener('click', onSkipTap);
      slotSkipRequested = false;
    }
  }

  /* -------------------- ゲーム進行 -------------------- */
  async function handlePush() {
    if (STATE.phase !== 'IDLE') return;
    if (STATE.stepIdx >= STEPS.length) { AUDIO.leverOn(); openKajoIntro(); return; }
    const step = STEPS[STATE.stepIdx];
    if (step.choice) { AUDIO.click(); openChoiceModal(step.choice); return; }
    await executeSpin(step);
  }

  function openChoiceModal(type) {
    STATE.phase = 'CHOICE';
    const list = $('choice-list');
    list.innerHTML = '';
    let badge = '人生の分岐', title = '', sub = '', opts = [];

    if (type === 'route18') {
      badge = '18歳・進路選択'; title = '高校卒業後の進路を選べ！';
      sub = `出身：${STATE.highSchool}（偏差値 ${Math.round(STATE.study)}）`;
      const stVal = Math.round(STATE.study);
      opts = [
        {
          id: 'out', tag: 'ハイリスク・高年収', name: '県外大学へ進学（東京・仙台）',
          desc: '都会で視野と年収上限を広げる。家賃や奨学金の負担あり。',
          synergy: stVal >= 60 ? '今の学力なら難関大＆都会エースの狙い目！' : '年収の上限を広げる勝負ルート',
          synergyHot: stVal >= 60,
          cls: 'border-[#38BDF8]'
        },
        {
          id: 'in', tag: '山大・県保大UR/SSR狙い', name: '山形から進学（県内大・専門・仙台通い）',
          desc: '学力次第で山形大(UR)・保健医療大(SSR)！芸工大・公益大・東北文教大・美容専門・自宅から仙台通学も。',
          synergy: stVal >= 60 ? '山形大UR・保健医療大SSRの大チャンス！' : (stVal >= 54 ? '県内大学＋山大コンボ狙い圏内' : '地元密着＆自宅通いルート'),
          synergyHot: stVal >= 60,
          cls: 'border-[#10B981]'
        },
        {
          id: 'hs', tag: '4年先行・奨学金ゼロ', name: '高卒で地元就職する',
          desc: '18歳から稼いでマイカー購入！逆転ジャイアントキリング狙い。',
          synergy: stVal <= 53 || STATE.local >= 62 ? '今のスペックと相性抜群！奨学金ゼロ＆高卒コンボ狙い！' : '4年先行の堅実リターン路線',
          synergyHot: stVal <= 53 || STATE.local >= 62,
          cls: 'border-[#F5C400]'
        }
      ];
    } else if (type === 'career27') {
      badge = '27歳・キャリア分岐'; title = '30代に向けた働き方を選べ！';
      sub = STATE.residence === 'yamagata' ? '山形在住：このまま堅実か、勝負に出るか' : '県外在住：Uターンか、都会で勝負か';
      opts = STATE.residence === 'yamagata'
        ? [
            {
              id: 'steady', tag: '安定路線', name: '今の職場で堅実に積み上げる',
              desc: 'リスクを抑えて着実に昇給・信用を築く。',
              synergy: STATE.qol <= 55 ? '心の余裕を守る安全策としておすすめ' : '安定コンボ＆24F堅実ルート',
              synergyHot: STATE.qol <= 55,
              cls: 'border-[#10B981]'
            },
            {
              id: 'gamble', tag: '勝負の転職', name: '年収アップを狙って勝負に出る',
              desc: '成功すれば大幅昇給、失敗すると消耗する2択。',
              synergy: STATE.comm >= 64 || STATE.study >= 60 ? '今のコミュ・学力なら高年収引き抜き期待大！' : '一発逆転のハイリスク勝負',
              synergyHot: STATE.comm >= 64 || STATE.study >= 60,
              cls: 'border-[#E60012]'
            }
          ]
        : [
            {
              id: 'uturn', tag: '山形へ凱旋', name: '山形へUターン転職する',
              desc: '年収は微減するが、地元愛と心の余裕が大きく回復！',
              synergy: STATE.qol <= 55 || STATE.local >= 62 ? '余裕回復＋地元愛コンボと好相性！' : '山形コスパ＋雪国最強装備ルートへ',
              synergyHot: STATE.qol <= 55 || STATE.local >= 62,
              cls: 'border-[#F5C400]'
            },
            {
              id: 'stay_out', tag: '都会で勝負', name: '県外（東京・仙台）で勝負を続ける',
              desc: '高年収を狙えるが、消耗戦のリスクも伴う。',
              synergy: STATE.income >= 480 && STATE.qol >= 55 ? '年収700万「都会の勝ち組エース」コンボ圏内！' : '高年収狙いだが余裕低下に注意',
              synergyHot: STATE.income >= 480 && STATE.qol >= 55,
              cls: 'border-[#38BDF8]'
            }
          ];
    } else if (type === 'nijikai') {
      const winPct = Math.round(calcNijikaiWinProb() * 100);
      const remainTo24 = 24 - STATE.reachedFloor;
      const leapNote = STATE.retries > 0 ? `（リープ温存+${STATE.retries * 5}%込）` : '';
      badge = '最終延長戦・二次会リベンジ'; title = `${STATE.area.nijikai}の二次会へ突入するか？`;
      sub = `現在：霞城セントラル ${STATE.reachedFloor}階（24階まであと${remainTo24}階！） 現在の逆転率 約${winPct}%${leapNote}`;
      opts = [
        { id: 'go_nijikai', tag: '成功で最大+5階 / 失敗で-5階転落！！', name: `${STATE.area.nijikai}の二次会へ殴り込む！`, desc: `成功(約${winPct}%)で一気に3から5階駆け上がり24階爆破のラストチャンス！失敗すると真っ逆さまにマイナス5階(-5F)へ転落...！！`, cls: 'border-[#E60012]' },
        { id: 'go_home', tag: '記録確定', name: `${STATE.reachedFloor}階でスマートに帰る`, desc: '今の到達階と評価をそのまま確定して、35歳トレカを作成する。', cls: 'border-[#38BDF8]' }
      ];
    }

    $('choice-badge').textContent = badge;
    $('choice-title').textContent = title;
    $('choice-sub').textContent = sub;

    opts.forEach((o) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `choice-card-btn border-2 ${o.cls} space-y-1.5`;
      const synHtml = o.synergy
        ? `<div><span class="choice-synergy-tag ${o.synergyHot ? 'hot' : ''}">${o.synergy}</span></div>`
        : '';
      btn.innerHTML = `
        <div class="flex items-center justify-between">
          <span class="inline-block px-2 py-0.5 rounded bg-black text-[10px] font-black text-[#FFE033] whitespace-nowrap">${o.tag}</span>
          <svg class="text-slate-400" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
        <div class="font-impact text-sm text-white">${o.name}</div>
        <div class="text-[11px] font-bold text-slate-300 leading-snug">${o.desc}</div>
        ${synHtml}
      `;
      btn.addEventListener('click', async () => {
        AUDIO.click();
        $('modal-choice').classList.remove('active');
        if (type === 'nijikai') await resolveNijikai(o.id === 'go_nijikai');
        else { STATE.pendingChoice = o.id; await executeSpin(STEPS[STATE.stepIdx]); }
      });
      list.appendChild(btn);
    });
    $('modal-choice').classList.add('active');
  }

  async function executeSpin(step) {
    const effStep = getEffectiveStep(step);
    const usedKiai = STATE.kiaiArmed && STATE.kiaiLeft > 0;
    const usedRevenge = STATE.revengeActive;
    STATE.phase = 'SPINNING';
    saveSnapshot();
    if (usedKiai) {
      STATE.kiaiLeft = Math.max(0, STATE.kiaiLeft - 1);
      STATE.kiaiArmed = false;
      STATE.kiaiActive = true;
    }
    renderAll();
    AUDIO.leverOn();

    if (usedKiai) {
      FX.setSideLed('tension');
      AUDIO.slamBeat(2, true);
      shakeCabinet();
      flashScreen();
      vibrate(65);
      showToast('気合の一撃 発動！！ハイリスク大勝負！！');
      await Timer.sleep(STATE.fastMode ? 200 : 340);
    }

    if (effStep.cutin) {
      await showCutin(effStep.label, effStep.cutinSub || '運命の転機到来！！', effStep.orb === 'rainbow' ? 'rainbow' : 'red', 'slam', 0);
    }

    if (step.hb) {
      FX.setSideLed('tension');
      const beats = STATE.fastMode ? 2 : 4;
      for (let i = 0; i < beats; i++) {
        const strong = i >= beats - 1;
        AUDIO.heartbeat(strong); pulseVignette(false); vibrate(strong ? 55 : 22);
        await Timer.sleep(STATE.fastMode ? 210 : 370);
      }
      FX.setSideLed('');
    }

    let outcome = resolveStepOutcome(step.id, STATE, (id) => ZUKAN.unlock(id));
    STATE.kiaiActive = false;
    STATE.revengeActive = false;
    STATE.lastOutcomeTitle = outcome.title || '';
    STATE.justRetried = false;

    // 逆襲の山形魂：不調(BAD=+2 / N=+1)の蓄積で次ターンに反発ゾーン発動
    if (usedRevenge) STATE.slumpCount = 0;
    if (outcome.rar === 'BAD') STATE.slumpCount += 2;
    else if (outcome.rar === 'N') STATE.slumpCount += 1;
    else STATE.slumpCount = 0;

    if (STATE.slumpCount >= 2 && STATE.stepIdx + 1 < STEPS.length) {
      STATE.revengeActive = true;
      STATE.slumpCount = 0;
    }

    let whiteoutTriggered = false;
    if (outcome.canWhiteout && Math.random() < 0.055) {
      whiteoutTriggered = true;
      ZUKAN.unlock('t_whiteout');
      await playBlackout(STATE.fastMode, 360);
      await showCutin('地吹雪ホワイトアウト逆転！！', 'ヘッドライトが絶望を切り裂く！！', 'snow', 'whiteout', 0);
      outcome = step.id === 'work22'
        ? { rar: 'UR', title: '【ホワイトアウト逆転】神上司の引き抜きで超ホワイト異動！！', desc: '絶望の地吹雪から奇跡の大逆転！年収も心の余裕も一気に回復！', deltas: { qol: 14, income: 40 } }
        : { rar: 'UR', title: '【ホワイトアウト逆転】親戚の土地＋融雪4WDで完全勝利装備！！', desc: '残クレの危機を回避し、雪国最強のマイホーム＆4WD SUVをゲット！', deltas: { qol: 14, local: 8 } };
      if (step.id === 'work22') STATE.workType = 'white';
      if (step.id === 'equip32') {
        STATE.equipName = '融雪マイホーム＋4WD SUV';
        STATE.hasHome = true; STATE.hasMeltHome = true; STATE.has4WD = true; STATE.hasZankure = false;
      }
    }

    // レアリティ演出ヘルパー（先演出メイン＋たまに回転中の画面割れ昇格）
    const playRarityReveal = async (forceShatter = false) => {
      if (outcome.rar === 'UR') {
        if (forceShatter || Math.random() < 0.45) await playShatterUpgrade(STATE.fastMode);
        else await playBlackout(STATE.fastMode, 360);
        await showCutin(
          '激アツ確定',
          forceShatter ? `回転中・画面割れ昇格！！ ${STATE.area.dialect}` : `UR 大当たり！ ${STATE.area.dialect}`,
          'rainbow', 'ur', 0, ['激', 'アツ', '確', '定']
        );
        FX.setSideLed('rainbow');
      } else if (outcome.rar === 'SSR') {
        if (forceShatter || Math.random() < 0.28) await playShatterUpgrade(STATE.fastMode);
        await showCutin(
          'SSR 好展開',
          forceShatter ? '回転中・画面割れ昇格！！' : '流れを引き寄せた！！',
          'gold', 'ssr', 1450, ['好', '展', '開', '！！']
        );
        FX.setSideLed('gold');
      } else if (outcome.rar === 'BAD') {
        AUDIO.badBuzz(); FX.setSideLed('tension'); pulseVignette(false); shakeCabinet(); vibrate(75);
        await Timer.sleep(STATE.fastMode ? 180 : 320);
      }
    };

    const isBirth = step.id === 'birth0' && !STATE.statsUnlocked;
    // 2ターン目以降のUR/SSRは22%の確率で「通常回転 -> 回転中パリーン昇格」の隠し味を混ぜる
    const useMidSpinUpgrade = !isBirth && !whiteoutTriggered && (outcome.rar === 'UR' || outcome.rar === 'SSR') && Math.random() < 0.22;

    if (!useMidSpinUpgrade) {
      // 基本：先にガチャ演出で期待を爆発させてからステータス爆伸び！
      await playRarityReveal(false);
    }

    if (isBirth) {
      await animateBirthReveal(outcome.deltas);
    } else {
      await animateSlotRoll(outcome.deltas, useMidSpinUpgrade ? () => playRarityReveal(true) : null, outcome.rar);
    }

    STATE.orbOverride = null;
    STATE.orbBoost = false;
    if (step.id === 'birth0') {
      await openBirthScouter(outcome);
    } else {
      openEventModal(effStep, outcome);
    }
  }

  // ウェーブ切替時の「10」「歳」バン！バン！年齢告知演出（画面タップで即スキップ可）
  async function playAgeBannerForCurrentStep() {
    const ov = $('overlay-age-banner');
    const numEl = $('age-banner-num');
    const unitEl = $('age-banner-unit');
    const subEl = $('age-banner-sub');
    if (!ov || !numEl || !unitEl || !subEl) return;

    const isDone = STATE.stepIdx >= STEPS.length;
    const eff = isDone
      ? { age: 35, label: '35歳・運命の同窓会', short: '運命の同窓会' }
      : getEffectiveStep(STEPS[STATE.stepIdx]);
    const subTxt = eff.label.includes('・') ? eff.label.split('・').slice(1).join('・') : eff.short;

    STATE.phase = 'BANNER';
    renderAll();
    numEl.textContent = String(eff.age);
    subEl.textContent = subTxt;
    numEl.classList.remove('hit');
    unitEl.classList.remove('hit');
    subEl.classList.remove('hit');
    ov.classList.add('active');
    void numEl.offsetWidth;

    let skipped = false;
    let wakeResolve = null;
    const waitCut = (ms) => new Promise((resolve) => {
      if (skipped) { resolve(); return; }
      wakeResolve = resolve;
      Timer.setTimeout(() => { wakeResolve = null; resolve(); }, ms);
    });
    const onTap = () => {
      skipped = true;
      if (wakeResolve) { const r = wakeResolve; wakeResolve = null; r(); }
    };
    ov.addEventListener('click', onTap);

    try {
      // 1拍目「バン！」：数字
      numEl.classList.add('hit');
      AUDIO.slamBeat(0, false);
      vibrate(25);
      await waitCut(STATE.fastMode ? 145 : 235);

      // 2拍目「バン！」：「歳」＋サブタイトル
      if (!skipped) {
        unitEl.classList.add('hit');
        subEl.classList.add('hit');
        AUDIO.slamBeat(2, true);
        shakeCabinet();
        vibrate(45);
        await waitCut(STATE.fastMode ? 360 : 620);
      }
    } finally {
      ov.removeEventListener('click', onTap);
      ov.classList.remove('active');
      numEl.classList.remove('hit');
      unitEl.classList.remove('hit');
      subEl.classList.remove('hit');
      STATE.phase = 'IDLE';
      renderAll();
    }
  }

  // 0歳・赤ちゃんスカウター＆タイムリープ体験モーダル
  let birthScouterSkip = false;
  let birthScouterRunning = false;

  async function openBirthScouter(outcome) {
    STATE.phase = 'MODAL';
    birthScouterSkip = false;
    birthScouterRunning = true;

    $('birth-scouter-rar').textContent = outcome.rar;
    $('birth-scouter-name').textContent = `${STATE.playerName} / 0YO`;
    $('birth-scouter-status').textContent = 'SCANNING...';
    $('birth-scouter-status').className = 'font-num text-[10px] font-bold text-[#38BDF8] tracking-wider';
    $('birth-scouter-reticle').classList.remove('locked');
    $('birth-scouter-scanline').classList.add('scanning');
    $('birth-scouter-title').textContent = outcome.title;
    $('birth-scouter-desc').textContent = outcome.desc;
    $('birth-leap-count').textContent = `(残${STATE.retries})`;

    const btnGo = $('btn-birth-go');
    const btnLeap = $('btn-birth-leap');
    btnGo.disabled = true;
    btnLeap.disabled = true;
    $('btn-birth-go-lbl').textContent = '解析中...';

    const items = [
      { k: '出身', v: STATE.area.full, hi: true },
      { k: '身長', v: `${STATE.height.toFixed(1)}cm`, hi: false },
      { k: '学力', v: `偏差値 ${Math.round(STATE.study)}`, hi: false },
      { k: 'コミュ', v: `${Math.round(STATE.comm)}`, hi: false },
      { k: '地元愛', v: `${Math.round(STATE.local)}`, hi: false },
      { k: '余裕', v: `${Math.round(STATE.qol)}`, hi: false }
    ];
    $('birth-scouter-rows').innerHTML = items.map((it, idx) => `
      <div id="birth-row-${idx}" class="scouter-row ${it.hi ? 'highlight' : ''}">
        <span class="scouter-row-k">${it.k}</span>
        <span class="scouter-row-v">${it.v}</span>
      </div>
    `).join('');

    $('modal-birth-scouter').classList.add('active');

    const stepWait = STATE.fastMode ? 75 : 135;
    await Timer.sleep(STATE.fastMode ? 100 : 180);
    for (let i = 0; i < items.length; i++) {
      const rEl = $(`birth-row-${i}`);
      if (rEl) rEl.classList.add('revealed');
      if (!birthScouterSkip) {
        AUDIO.scanPip(i);
        vibrate(14);
        await Timer.sleep(stepWait);
      }
    }

    $('birth-scouter-reticle').classList.add('locked');
    $('birth-scouter-scanline').classList.remove('scanning');
    $('birth-scouter-status').textContent = 'READY';
    $('birth-scouter-status').className = 'font-num text-[10px] font-bold text-[#FFE033] tracking-wider';
    AUDIO.scanLock();
    vibrate(35);

    $('btn-birth-go-lbl').textContent = 'この人生で始める！';
    btnGo.disabled = false;
    btnLeap.disabled = !(STATE.retries > 0 && STATE.snapshot);
    birthScouterRunning = false;
  }

  // 全10枚の専用シーンイラストをターン・結果・状態に応じてピンポイント出し分け
  function getEventSceneImage(stepId, outcome) {
    switch (stepId) {
      case 'birth0':
        return 'assets/scenes/scene_birth.jpg';
      case 'elem10':
      case 'mid14':
        return 'assets/scenes/scene_school.jpg';
      case 'exam15':
      case 'route18':
        return 'assets/scenes/scene_exam.jpg';
      case 'hs17':
        return outcome.rar === 'SSR' ? 'assets/scenes/scene_imoni.jpg' : 'assets/scenes/scene_school.jpg';
      case 'life20':
        return 'assets/scenes/scene_imoni.jpg';
      case 'job22':
        return outcome.rar === 'BAD' ? 'assets/scenes/scene_black.jpg' : 'assets/scenes/scene_job.jpg';
      case 'work22':
        return (outcome.rar === 'BAD' || STATE.workType === 'black' || STATE.workType === 'over')
          ? 'assets/scenes/scene_black.jpg'
          : 'assets/scenes/scene_job.jpg';
      case 'career27':
        return outcome.rar === 'BAD' || outcome.rar === 'N'
          ? 'assets/scenes/scene_black.jpg'
          : 'assets/scenes/scene_job.jpg';
      case 'love27':
        if (STATE.married) return 'assets/scenes/scene_wedding.jpg';
        return STATE.bachelorType === 'lonely' ? 'assets/scenes/scene_black.jpg' : 'assets/scenes/scene_bachelor.jpg';
      case 'winter30':
        return outcome.rar === 'BAD' ? 'assets/scenes/scene_zankure.jpg' : 'assets/scenes/scene_birth.jpg';
      case 'equip32':
        return (outcome.rar === 'BAD' || STATE.hasZankure)
          ? 'assets/scenes/scene_zankure.jpg'
          : 'assets/scenes/scene_home.jpg';
      case 'prep34':
        return outcome.rar === 'BAD' ? 'assets/scenes/scene_imoni.jpg' : 'assets/IMG_2280.JPG';
      default:
        return 'assets/scenes/scene_birth.jpg';
    }
  }

  // 全10枚のシーン画像をバックグラウンドで軽く先読み（表示チラつきゼロ）
  function preloadAllScenes() {
    [
      'scene_birth', 'scene_school', 'scene_exam', 'scene_imoni', 'scene_job',
      'scene_black', 'scene_wedding', 'scene_bachelor', 'scene_home', 'scene_zankure'
    ].forEach((n) => { const im = new Image(); im.src = `assets/scenes/${n}.jpg`; });
  }

  function openEventModal(step, outcome) {
    STATE.phase = 'MODAL';
    $('event-rar').textContent = outcome.rar;
    $('event-stage').textContent = step.label;
    $('event-title').textContent = outcome.title;
    $('event-desc').textContent = outcome.desc;

    const sceneUrl = getEventSceneImage(step.id, outcome);
    const sceneWrap = $('event-scene-wrap');
    const sceneImg = $('event-scene-img');
    if (sceneWrap && sceneImg) {
      if (sceneUrl) {
        sceneImg.src = sceneUrl;
        sceneWrap.classList.remove('hidden');
      } else {
        sceneWrap.classList.add('hidden');
      }
    }

    const panel = $('event-panel');
    const sheen = $('event-sheen');
    const note = $('event-rar-note');
    panel.className = 'cabinet-modal-panel border-[3px] overflow-hidden ' + (
      outcome.rar === 'UR' ? 'ev-panel-ur'
      : outcome.rar === 'SSR' ? 'ev-panel-ssr'
      : outcome.rar === 'BAD' ? 'ev-panel-bad'
      : outcome.rar === 'R' ? 'border-[#38BDF8]' : 'border-[#94A3B8]'
    );
    sheen.classList.toggle('hidden', !(outcome.rar === 'UR' || outcome.rar === 'SSR'));

    if (outcome.rar === 'UR') { note.textContent = 'UR 大当たり'; note.classList.remove('hidden'); FX.setSideLed('rainbow'); FX.spawnConfetti(65, 'rainbow'); }
    else if (outcome.rar === 'SSR') { note.textContent = 'SSR 好展開'; note.classList.remove('hidden'); FX.setSideLed('gold'); FX.spawnConfetti(40, 'gold'); }
    else if (outcome.rar === 'BAD') { note.textContent = '波乱'; note.classList.remove('hidden'); }
    else { note.classList.add('hidden'); }

    $('event-header').className = 'relative z-10 px-3.5 py-2.5 flex items-center justify-between gap-2 border-b-2 border-black ' + (
      outcome.rar === 'UR' ? 'bg-gradient-to-r from-[#CA8A04] via-[#F59E0B] to-[#9333EA]'
      : outcome.rar === 'SSR' ? 'bg-gradient-to-r from-[#B45309] via-[#EAB308] to-[#B45309]'
      : outcome.rar === 'BAD' ? 'bg-gradient-to-r from-[#7F1D1D] to-[#DC2626]'
      : 'bg-gradient-to-r from-[#1E3A8A] to-[#2563EB]'
    );

    const labels = { height: '身長', study: '学力', comm: 'コミュ', local: '地元愛', qol: '余裕', income: '年収' };
    $('event-deltas').innerHTML = Object.entries(outcome.deltas || {})
      .filter(([, v]) => v !== 0)
      .map(([k, v]) => {
        const pos = v > 0;
        const txt = `${labels[k]} ${pos ? '+' : ''}${k === 'height' ? v.toFixed(1) : Math.round(v)}${k === 'income' ? '万' : ''}`;
        return `<span class="px-2.5 py-0.5 rounded-md text-[11px] font-black whitespace-nowrap border ${pos ? 'bg-[#2E250B] border-[#FFE033] text-[#FFE033]' : 'bg-[#3B0D12] border-[#E60012] text-[#FCA5A5]'}">${txt}</span>`;
      }).join('');

    // イベントモーダル内の「即タイムリープ」ボタン状態更新
    const evLeapBtn = $('btn-event-leap');
    const evLeapCnt = $('event-leap-count');
    if (evLeapCnt) evLeapCnt.textContent = `(残${STATE.retries})`;
    if (evLeapBtn) evLeapBtn.disabled = !(STATE.retries > 0 && STATE.snapshot);

    $('modal-event').classList.add('active');
  }

  /* -------------------- 4枚ストーリー・プロローグ演出 -------------------- */
  const PROLOGUE_SCENES = [
    {
      img: 'assets/kajo/kajo_tower.jpg',
      caption: '霞城セントラル 24階の伝説',
      body: '山形県では35歳になると、全県一斉同窓会が霞城セントラル全24階で開かれる。カースト最上位の24階に上り詰めた者は、永遠の富と栄光を得ると言われている...'
    },
    {
      img: 'assets/kajo/kajo_bully.jpg',
      caption: '屈辱の最下層フロア',
      body: '俺は無職、童貞、スーツのマナーすらわからず35歳の同窓会に参加した。ボロボロの服で最下層に立ち尽くし、同級生たちから壮絶ないじめと嘲笑を浴びた...',
      se: 'bad'
    },
    {
      img: 'assets/kajo/kajo_fall.jpg',
      caption: '屋上からの決意',
      body: 'こんな人生...と思い、俺は霞城セントラルの屋上から飛び降りた。「もし...もう一度人生があれば、必ず24階まで到達して、絶対にこの同窓会をぶち壊してやる...！！！」',
      se: 'slam'
    },
    {
      img: 'assets/kajo/kajo_leap.jpg',
      caption: '0歳へのタイムリープ',
      body: 'そう強く願った瞬間、まばゆい白い光と時の渦に包まれた...気がつけば、俺は0歳になっていた...',
      se: 'leap'
    }
  ];

  let prologueIdx = 0;
  let typeTimer = null, typeFullText = '', isTyping = false;

  function startTypewriter(el, text) {
    if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
    typeFullText = text;
    if (STATE.fastMode) { el.textContent = text; isTyping = false; return; }
    el.textContent = ''; isTyping = true;
    let idx = 0;
    typeTimer = setInterval(() => {
      idx += 2;
      if (idx >= text.length) { el.textContent = text; clearInterval(typeTimer); typeTimer = null; isTyping = false; }
      else el.textContent = text.slice(0, idx);
    }, 24);
  }
  function finishTypewriter(el) {
    if (!isTyping) return false;
    if (typeTimer) { clearInterval(typeTimer); typeTimer = null; }
    el.textContent = typeFullText; isTyping = false;
    return true;
  }

  function renderPrologueSlide() {
    const sc = PROLOGUE_SCENES[prologueIdx];
    $('prologue-step-badge').textContent = `PROLOGUE ${prologueIdx + 1}/${PROLOGUE_SCENES.length}`;
    const dots = $('prologue-dots').children;
    for (let i = 0; i < dots.length; i++) dots[i].className = 'act-dot' + (i === prologueIdx ? ' active' : i < prologueIdx ? ' done' : '');

    const wrap = $('prologue-img-wrap');
    $('prologue-img').src = sc.img;
    wrap.classList.remove('fade-swap'); void wrap.offsetWidth; wrap.classList.add('fade-swap');

    $('prologue-caption').textContent = sc.caption;
    startTypewriter($('prologue-body'), sc.body);
    $('btn-prologue-next-lbl').textContent = prologueIdx < PROLOGUE_SCENES.length - 1 ? '次へ' : '0歳へタイムリープ！';

    if (sc.se === 'bad') { AUDIO.badBuzz(); shakeCabinet(); }
    else if (sc.se === 'slam') { AUDIO.cutinSlam(); shakeCabinet(); }
    else if (sc.se === 'leap') { AUDIO.timeleap(); flashScreen(); }
  }

  async function finishPrologue() {
    if (typeTimer) { clearInterval(typeTimer); typeTimer = null; isTyping = false; }
    $('screen-prologue').classList.add('hidden-screen');
    await playTimeleap();
    const howto = $('screen-howto');
    if (howto) howto.classList.remove('hidden-screen');
    else showToast(`${STATE.playerName}の人生リトライ開始！`);
  }

  /* -------------------- 35歳・霞城セントラル 縦型24階タワー突破＆爆破チャレンジ -------------------- */
  const TOWER_FLOORS = [
    24, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1,
    -1, -2, -3, -4, -5
  ];

  function getFloorName(f) {
    if (f >= 24) return '最上階・永遠の富と栄光';
    if (f >= 20) return 'VIP展望ラウンジ';
    if (f >= 18) return '展望勝ち組フロア';
    if (f >= 15) return '中堅エリートフロア';
    if (f >= 10) return '標準スタンダード層';
    if (f >= 5) return '下層フロア';
    if (f >= 1) return '最下層エントランス';
    if (f <= -5) return '奈落の底・二次会完全転落';
    if (f <= -3) return '地下暗黒ボイラー室';
    return '地下駐車場・転落ゾーン';
  }

  function formatFloorLabel(f) {
    if (f >= 24) return '霞城セントラル 24階 爆破達成！！';
    if (f < 0) return `霞城セントラル ${f}階（地下${Math.abs(f)}階）転落...`;
    return `霞城セントラル ${f}階 到達`;
  }

  function buildKajoTower() {
    const track = $('kajo-tower-track');
    if (!track) return;
    let html = '';
    for (const f of TOWER_FLOORS) {
      const topCls = f === 24 ? 'top-floor' : f < 0 ? 'basement-floor' : '';
      const tag = f === 24 ? '頂点・爆破目標'
        : f === 20 ? 'VIP展望'
        : f === 18 ? '勝ち組境界'
        : f === 10 ? '標準境界'
        : f === 1 ? 'START'
        : f === -5 ? '奈落の底'
        : f < 0 ? '転落' : '';
      const numTxt = f < 0 ? `${f}F` : `${String(f).padStart(2, '0')}F`;
      const numCls = f === 24 ? 'text-[#FFE033]' : f < 0 ? 'text-[#FCA5A5]' : 'text-white';
      const nameCls = f === 24 ? 'text-[#FFE033]' : f < 0 ? 'text-rose-200' : 'text-slate-200';
      const tagCls = f === 24 ? 'text-[#FFE033]' : f < 0 ? 'text-[#FF2E43]' : 'text-[#7DD3FC]';
      html += `
        <div id="tower-row-${f}" class="tower-row ${topCls}">
          <div class="flex items-center gap-2">
            <span class="font-num text-base font-bold ${numCls}">${numTxt}</span>
            <span class="text-[11px] font-black ${nameCls}">${getFloorName(f)}</span>
          </div>
          <span class="font-impact text-[10px] ${tagCls}">${tag}</span>
        </div>
      `;
    }
    track.innerHTML = html;
  }

  function focusKajoFloor(currentFloor) {
    const track = $('kajo-tower-track');
    if (!track) return;
    const rowStep = 50; // height 44px + gap 6px
    const idx = TOWER_FLOORS.indexOf(currentFloor);
    const safeIdx = idx >= 0 ? idx : TOWER_FLOORS.indexOf(1);
    const offset = 146 - (safeIdx * rowStep + 22);
    track.style.transform = `translateY(${offset}px)`;

    for (const f of TOWER_FLOORS) {
      const row = $(`tower-row-${f}`);
      if (!row) continue;
      row.classList.toggle('passed', currentFloor >= 1 && f >= 1 && f < currentFloor);
      row.classList.toggle('current', f === currentFloor);
    }
    const numEl = $('kajo-floor-num');
    numEl.textContent = currentFloor < 0 ? String(currentFloor) : String(currentFloor).padStart(2, '0');
    numEl.classList.toggle('floor-neg', currentFloor < 0);
    $('kajo-floor-tier').textContent = currentFloor < 0
      ? `地下${Math.abs(currentFloor)}階・${getFloorName(currentFloor)}`
      : `${currentFloor}階・${getFloorName(currentFloor)}`;
  }

  let scouterSkip = false;
  let scouterRunning = false;

  function calcCombatPower() {
    const isYmg = STATE.residence === 'yamagata';
    const effInc = isYmg ? STATE.income * 1.15 : STATE.income * 0.94;
    let p = 5000
      + Math.round(effInc * 36)
      + Math.round(STATE.qol * 180)
      + Math.round(STATE.comm * 110)
      + Math.round(STATE.study * 110)
      + Math.round(STATE.local * 90)
      + Math.round((STATE.height - 150) * 110);
    if (STATE.hasMeltHome && STATE.has4WD) p += 6500;
    if (STATE.bachelorType === 'king') p += 4200;
    if (STATE.hasZankure) p -= 6500;
    if (STATE.scholarship) p -= 3000;
    if (STATE.prepBad) p -= 4500;
    p += getLeapBonusPower();
    return clamp(p, 12000, 99999);
  }

  // 18種の成立コンボ判定（35歳スカウター画面＆霞城セントラル計算で共通使用）
  function evaluateCombos() {
    const isYmg = STATE.residence === 'yamagata';
    const jName = STATE.career ? STATE.career.name : '';
    const isStable = (STATE.career && STATE.career.pub) || /銀行|東北電力|テレビ局/.test(jName);
    const isSnowArea = ['okitama', 'mogami', 'shonai'].includes(STATE.area.id);
    const hits = [];
    const addCombo = (id) => {
      const c = COMBOS.find((x) => x.id === id);
      if (c && !hits.some((h) => h.id === id)) hits.push(c);
    };

    if (isYmg && STATE.hasMeltHome && STATE.has4WD) addCombo('c_snow');
    if (STATE.hsBonus && !STATE.scholarship && STATE.hasHome) addCombo('c_hs');
    if (STATE.area.id === 'shonai' && isYmg && STATE.ramenRisk) addCombo('c_shonai');
    if (STATE.bachelorType === 'king' && STATE.income >= 480 && STATE.qol >= 65) addCombo('c_king');
    if (isYmg && isStable && STATE.married) addCombo('c_elite');
    if (STATE.career && STATE.career.sendai && STATE.income >= 500 && STATE.qol >= 52) addCombo('c_sendai');
    if (STATE.area.id === 'murayama' && STATE.local >= 75 && STATE.income >= 520) addCombo('c_sakuranbo');
    if (STATE.isYamadai && STATE.study >= 62 && isYmg) addCombo('c_yamadai');
    if (STATE.height >= 180 && STATE.comm >= 70) addCombo('c_height_king');
    if (STATE.qol >= 75 && STATE.local >= 70) addCombo('c_onsen_master');
    if (STATE.prepUr && STATE.height >= 175 && STATE.qol >= 65) addCombo('c_perfect_body');
    if (!isYmg && STATE.income >= 700 && STATE.qol >= 55) addCombo('c_tokyo_ace');
    if (STATE.married && STATE.hasHome && STATE.qol >= 70) addCombo('c_love_home');
    if (STATE.ramenRisk && STATE.comm >= 72 && STATE.local >= 72) addCombo('c_gourmet');

    if (STATE.income <= 480 && STATE.hasZankure && (STATE.scholarship || STATE.qol <= 40)) addCombo('c_zankure');
    if (!isYmg && STATE.income >= 550 && STATE.qol <= 35 && (STATE.prepBad || STATE.workType === 'black' || STATE.workType === 'over')) addCombo('c_tokyo');
    if (isSnowArea && isYmg && STATE.qol <= 35 && !STATE.has4WD && !STATE.hasMeltHome) addCombo('c_wall');
    if (STATE.scholarship && STATE.prepBad && STATE.income <= 450) addCombo('c_metabo_debt');

    return hits;
  }

  async function openKajoIntro() {
    STATE.phase = 'KAJO_INTRO';
    scouterSkip = false;
    scouterRunning = true;
    FX.setSideLed('gold');
    ASSETS.applyBg(true);
    AUDIO.setBgmMode('climax');

    // 先に成立コンボを確定（図鑑登録も実施）
    const hits = evaluateCombos();
    STATE.combosHit = hits;
    hits.forEach((c) => ZUKAN.unlock(c.id));

    const nameLbl = $('scouter-name-lbl');
    if (nameLbl) nameLbl.textContent = `${STATE.playerName} / 35YO`;
    $('scouter-status-tag').textContent = 'SCANNING...';
    $('scouter-status-tag').className = 'font-num text-[10px] font-bold text-[#38BDF8] tracking-wider';
    $('scouter-reticle').classList.remove('locked');
    $('scouter-scanline').classList.add('scanning');
    $('scouter-power-box').classList.remove('locked');
    $('scouter-power-val').textContent = '-----';
    $('scouter-combo-list').innerHTML = '';
    $('scouter-combo-count').textContent = 'SCANNING...';

    const btn = $('btn-kajo-enter');
    btn.disabled = true;
    $('btn-kajo-enter-lbl').textContent = '最終ステータス解析中...';
    $('kajo-enter-housing').classList.remove('boom-housing');
    $('kajo-intro-msg').textContent = `${STATE.playerName}（35歳）の最終スペックとコンボを計測中...（画面タップでスキップ可）`;

    const items = [
      { k: '職種', v: STATE.career ? STATE.career.name : '地元企業', hi: false },
      { k: '身長', v: `${STATE.height.toFixed(1)}cm`, hi: false },
      { k: '学力', v: `偏差値 ${Math.round(STATE.study)}`, hi: false },
      { k: 'コミュ', v: `${Math.round(STATE.comm)}`, hi: false },
      { k: '地元愛', v: `${Math.round(STATE.local)}`, hi: false },
      { k: '余裕', v: `${Math.round(STATE.qol)}`, hi: false },
      { k: '年収', v: `${Math.round(STATE.income)}万円`, hi: true }
    ];
    const rowsWrap = $('scouter-rows');
    rowsWrap.innerHTML = items.map((it, idx) => `
      <div id="scouter-row-${idx}" class="scouter-row ${it.hi ? 'highlight' : ''}">
        <span class="scouter-row-k">${it.k}</span>
        <span class="scouter-row-v">${it.v}</span>
      </div>
    `).join('');

    $('modal-kajo-intro').classList.add('active');

    const stepWait = STATE.fastMode ? 75 : 135;
    await Timer.sleep(STATE.fastMode ? 100 : 190);

    // 7項目を「ピ！ピ！ピ！ピ！ピ！ピ！ピ！」と順次表示
    for (let i = 0; i < items.length; i++) {
      const rEl = $(`scouter-row-${i}`);
      if (rEl) rEl.classList.add('revealed');
      if (!scouterSkip) {
        AUDIO.scanPip(i);
        vibrate(14);
        await Timer.sleep(stepWait);
      }
    }

    // 基礎戦闘力を表示
    const basePower = calcCombatPower();
    const powerEl = $('scouter-power-val');
    if (!scouterSkip) {
      const frames = STATE.fastMode ? 4 : 6;
      for (let f = 1; f <= frames; f++) {
        if (scouterSkip) break;
        powerEl.textContent = Math.round((basePower * f) / frames).toLocaleString();
        if (f % 2 === 1) AUDIO.scanPip(5 + Math.floor(f / 2));
        await Timer.sleep(STATE.fastMode ? 40 : 55);
      }
    }
    let curPower = basePower;
    powerEl.textContent = curPower.toLocaleString();

    // 成立コンボを1つずつ「前面にバン！！ -> 下枠へ収まる」演出＋戦闘力増減！
    const comboList = $('scouter-combo-list');
    const goodCount = hits.filter((c) => !c.bad).length;
    const badCount = hits.filter((c) => c.bad).length;
    const countEl = $('scouter-combo-count');
    if (hits.length === 0) {
      countEl.textContent = '0 COMBO';
      countEl.className = 'font-num text-slate-400';
      comboList.innerHTML = '<span class="text-[10px] font-bold text-slate-400">成立コンボなし</span>';
    } else {
      if (goodCount > 0 && badCount === 0) {
        countEl.textContent = `${goodCount} COMBO!!`;
        countEl.className = 'font-num text-[#FFE033]';
      } else if (goodCount === 0 && badCount > 0) {
        countEl.textContent = `BAD COMBO x${badCount}`;
        countEl.className = 'font-num text-[#FF2E43]';
      } else {
        countEl.textContent = `GOOD ${goodCount} / BAD ${badCount}`;
        countEl.className = 'font-num text-[#7DD3FC]';
      }

      const popOv = $('overlay-combo-pop');
      const popCard = $('combo-pop-card');
      const popKicker = $('combo-pop-kicker');
      const popName = $('combo-pop-name');
      const popCond = $('combo-pop-cond');

      for (let idx = 0; idx < hits.length; idx++) {
        const c = hits[idx];
        if (!scouterSkip && popOv && popCard) {
          popCard.className = `combo-pop-card ${c.bad ? 'bad' : ''}`;
          popKicker.textContent = c.bad ? 'BAD COMBO...!!' : 'COMBO ACTIVATED!!';
          popKicker.className = `font-impact text-xs tracking-widest outline-sm ${c.bad ? 'text-[#FCA5A5]' : 'text-[#FFE033]'}`;
          popName.textContent = c.name;
          popCond.textContent = c.cond || '';
          popOv.classList.remove('bang', 'settle');
          popOv.classList.add('active');
          void popCard.offsetWidth;
          popOv.classList.add('bang');

          if (c.bad) AUDIO.badBuzz();
          else AUDIO.slamBeat(Math.min(3, idx), idx === hits.length - 1);
          shakeCabinet();
          vibrate(idx === hits.length - 1 ? 65 : 35);
          await Timer.sleep(STATE.fastMode ? 280 : 480);

          if (!scouterSkip) {
            popOv.classList.remove('bang');
            popOv.classList.add('settle');
            await Timer.sleep(STATE.fastMode ? 120 : 190);
          }
          popOv.classList.remove('active', 'bang', 'settle');
        }

        const pill = document.createElement('span');
        pill.className = `scouter-combo-pill ${c.bad ? 'bad' : ''}`;
        pill.textContent = c.name;
        comboList.appendChild(pill);
        curPower = clamp(curPower + c.score * 480, 10000, 99999);
        powerEl.textContent = curPower.toLocaleString();
        if (!scouterSkip) {
          AUDIO.countTick();
          await Timer.sleep(STATE.fastMode ? 80 : 140);
        }
      }
    }

    // タイムリープ温存ボーナスがある場合はスカウターにも明示
    if (STATE.retries > 0) {
      if (hits.length === 0) comboList.innerHTML = '';
      const leapPill = document.createElement('span');
      leapPill.className = 'scouter-combo-pill';
      leapPill.textContent = `リープ温存 x${STATE.retries} (+${STATE.retries}F / 二次会+${STATE.retries * 5}%)`;
      comboList.appendChild(leapPill);
    }

    $('scouter-power-box').classList.add('locked');
    STATE.finalCombatPower = curPower;
    $('scouter-reticle').classList.add('locked');
    $('scouter-scanline').classList.remove('scanning');
    $('scouter-status-tag').textContent = 'TARGET LOCKED';
    $('scouter-status-tag').className = 'font-num text-[10px] font-bold text-[#FFE033] tracking-wider';
    AUDIO.scanLock();
    flashScreen();
    vibrate(45);

    if (goodCount > 0 && badCount === 0) {
      $('kajo-intro-msg').textContent = `${goodCount}個のコンボが炸裂！！仕上がったこのスペックで霞城セントラル24階をぶち壊せ！！`;
    } else if (goodCount > 0 && badCount > 0) {
      $('kajo-intro-msg').textContent = `良コンボ${goodCount}個＆痛恨のBADコンボ${badCount}個が同時発動！！波乱のスペックで霞城セントラルへ乗り込め！！`;
    } else if (badCount > 0) {
      $('kajo-intro-msg').textContent = `痛恨のBADコンボが${badCount}個発動...！！逆境を跳ね返し、気合で霞城セントラルへ乗り込め！！`;
    } else {
      $('kajo-intro-msg').textContent = `解析完了！あの屈辱の夜から35年をやり直した${STATE.playerName}。このスペックで霞城セントラル24階をぶち壊せ！！`;
    }
    $('btn-kajo-enter-lbl').textContent = 'このまま同窓会に乗り込む...！';
    $('kajo-enter-housing').classList.add('boom-housing');
    btn.disabled = false;
    scouterRunning = false;
  }

  async function playMangaDokun(mode = 'kajo') {
    const ov = $('overlay-dokun');
    const sfxEl = $('dokun-sfx-text');
    const subEl = $('dokun-sub-text');
    if (!ov || !sfxEl) return;

    const isNijikai = mode === 'nijikai';
    AUDIO.duckBgm(isNijikai ? 1800 : 2500);
    ov.classList.remove('beat-1', 'beat-2', 'beat-3', 'show-sub');
    sfxEl.textContent = isNijikai ? 'ドクン...！！' : 'ドクン...！';
    subEl.textContent = isNijikai ? 'ここで、挽回だ...！！' : '';
    ov.classList.add('active');
    if (isNijikai) ov.classList.add('show-sub');
    await Timer.sleep(STATE.fastMode ? 90 : 140);

    // 1拍目
    ov.classList.add('beat-1');
    AUDIO.mangaDokun(1);
    shakeCabinet();
    vibrate(55);
    await Timer.sleep(STATE.fastMode ? 410 : 660);

    if (!isNijikai) {
      // 2拍目（同窓会突入は3連ドクン！）
      sfxEl.textContent = 'ドクン...！！';
      ov.classList.remove('beat-1');
      void ov.offsetWidth;
      ov.classList.add('beat-2');
      AUDIO.mangaDokun(2);
      shakeCabinet();
      vibrate(80);
      await Timer.sleep(STATE.fastMode ? 430 : 700);
    }

    // 最終拍（同窓会は3拍目、二次会は2拍目）：極大ドクン...！！！
    sfxEl.textContent = 'ドクン...！！！';
    subEl.textContent = isNijikai ? '運命の二次会・大勝負...！！' : 'いざ、霞城セントラル 24階へ...！！！';
    ov.classList.remove('beat-1', 'beat-2');
    void ov.offsetWidth;
    ov.classList.add('beat-3');
    AUDIO.mangaDokun(3);
    megaShakeCabinet();
    flashScreen();
    vibrate(120);
    await Timer.sleep(STATE.fastMode ? 500 : 820);

    flashScreen();
    ov.classList.remove('active', 'beat-1', 'beat-2', 'beat-3', 'show-sub');
  }

  async function handleKajoEnter() {
    const btn = $('btn-kajo-enter');
    if (btn && btn.disabled) return;
    if (btn) btn.disabled = true;
    AUDIO.leverOn();
    $('modal-kajo-intro').classList.remove('active');
    await playMangaDokun();
    openKajoChallenge();
    await runKajoClimb();
  }

  function calculateKajoChallenge() {
    const isYmg = STATE.residence === 'yamagata';
    const effInc = isYmg ? STATE.income * 1.07 : STATE.income * 1.03;
    let score = (effInc - 500) * 0.13 + (STATE.qol - 60) * 0.72 + (STATE.comm - 58) * 0.24 + (STATE.height - 173.0) * 0.32 + (STATE.study - 54) * 0.24 + (STATE.local - 58) * 0.14 + getLeapBonusScore();
    if (STATE.hasMeltHome && STATE.has4WD) score += 7;
    if (STATE.hasZankure) score -= 18;
    if (STATE.scholarship) score -= 7;
    if (STATE.hsBonus && STATE.qol >= 55) score += 2;
    if (STATE.bachelorType === 'king') score += 7;
    if (STATE.bachelorType === 'lonely') score -= 14;
    if (STATE.prepBad) score -= 10;

    const hits = STATE.combosHit && STATE.combosHit.length ? STATE.combosHit : evaluateCombos();
    hits.forEach((c) => {
      ZUKAN.unlock(c.id);
      score += Math.round(c.score * 0.72);
      if (c.qol) STATE.qol = clamp(STATE.qol + c.qol, 5, 99);
      if (c.local) STATE.local = clamp(STATE.local + c.local, 5, 99);
    });
    STATE.combosHit = hits;

    // リアル人口分布ベルカーブ（素回し10-17Fが約半数、リープ・気合・逆襲魂・コンボを活かせば24F直行！）
    const rawFloor = Math.round(10.8 + score * 0.145 + (Math.random() * 4.4 - 2.2));
    let finalFloor = clamp(rawFloor, 1, 24);
    let baseFloor = finalFloor;
    let pushBonus = 0;

    if (finalFloor >= 16 && Math.random() < 0.48) {
      pushBonus = Math.min(finalFloor - 12, 1 + rand(4));
      baseFloor = finalFloor - pushBonus;
    } else if (finalFloor >= 22 && finalFloor < 24 && Math.random() < 0.1) {
      baseFloor = finalFloor;
      pushBonus = 24 - finalFloor;
      finalFloor = 24;
    }

    STATE.baseFloor = clamp(baseFloor, 1, 24);
    STATE.pushBonus = pushBonus;
    STATE.reachedFloor = clamp(finalFloor, 1, 24);
    updateVerdictFromFloor();
  }

  function updateVerdictFromFloor() {
    const f = STATE.reachedFloor;
    let rank = 'lose';
    if (f >= 24) rank = 'perfect';
    else if (f >= 18) rank = 'win';
    else if (f >= 10) rank = 'draw';
    STATE.verdict = makeVerdictObj(rank);
  }

  function openKajoChallenge() {
    STATE.phase = 'KAJO';
    buildKajoTower();
    $('kajo-bg-img').src = 'assets/kajo/kajo_tower.jpg';
    $('kajo-tower-viewport').classList.remove('boom-glow', 'fall-glow');
    $('kajo-call-sub').textContent = '';
    $('kajo-call-main').textContent = '';
    $('kajo-log').textContent = '全県一斉35歳同窓会・霞城セントラル突入！！';
    if ($('kajo-push-wrap')) $('kajo-push-wrap').classList.add('hidden');
    $('kajo-boom-wrap').classList.add('hidden');
    $('btn-kajo-boom').disabled = false;
    $('btn-kajo-next').classList.add('hidden');
    focusKajoFloor(1);
    $('modal-kajo').classList.add('active');
  }

  function flashKajoCall(sub, main, colorClass = 'text-white') {
    const subEl = $('kajo-call-sub');
    const mainEl = $('kajo-call-main');
    subEl.textContent = sub;
    mainEl.className = `font-impact text-[clamp(26px,8vw,38px)] outline-lg kajo-pop ${colorClass}`;
    mainEl.textContent = main;
    void mainEl.offsetWidth;
  }

  // プレイヤー自身の指で「24階 爆破ボタン」を叩いた瞬間の大爆破シーケンス
  async function handleKajoBoomClick() {
    const btn = $('btn-kajo-boom');
    btn.disabled = true;
    $('kajo-boom-wrap').classList.add('hidden');

    await playBlackout(STATE.fastMode, 340);
    // 3枚目「霞城セントラル大爆破」に切替＋画面大揺れ＋ドガーーーーーン！！
    $('kajo-bg-img').src = 'assets/kajo/kajo_boom.jpg';
    $('kajo-tower-viewport').classList.add('boom-glow');
    flashKajoCall('霞城セントラル 24階', 'ドガーーーーーン！！', 'text-[#FFE033]');
    AUDIO.megaExplosion();
    megaShakeCabinet();
    flashScreen();
    vibrate(150);
    FX.spawnConfetti(150, 'boom');
    await Timer.sleep(STATE.fastMode ? 480 : 820);

    // 2回目の余震大揺れ＋特大カットイン「爆」「破」「達」「成」ダンダンダンダン！！
    megaShakeCabinet();
    await showCutin(
      '爆破達成',
      '霞城セントラル 24階 完全制覇！！',
      'boom',
      'boom',
      0,
      ['爆', '破', '達', '成'],
      'assets/kajo/kajo_boom.jpg'
    );

    $('kajo-log').textContent = `【24階 爆破達成！！】${STATE.playerName}が霞城セントラル最上階をぶち壊した！！同窓会の全員がひれ伏した！！`;
    $('btn-kajo-next-lbl').textContent = '伝説の35歳トレカを見る';
    $('btn-kajo-next').classList.remove('hidden');
  }

  // 限界突破：プレイヤー参加型 PUSH連打で押し込むチャレンジ（連打なしでも自動救済突破）
  function runKajoPushChallenge() {
    return new Promise((resolve) => {
      const wrap = $('kajo-push-wrap');
      const btn = $('btn-kajo-push');
      const bar = $('kajo-push-bar');
      const sub = $('kajo-push-sub');
      const vp = $('kajo-tower-viewport');
      if (!wrap || !btn || !bar) { resolve(); return; }

      let progress = 12;
      let taps = 0;
      let done = false;
      bar.style.width = `${progress}%`;
      if (sub) sub.textContent = '連打で押し込め！！';
      wrap.classList.remove('hidden');

      const finish = () => {
        if (done) return;
        done = true;
        clearInterval(autoTick);
        btn.removeEventListener('click', onHit);
        if (vp) vp.removeEventListener('click', onHit);
        bar.style.width = '100%';
        if (sub) sub.textContent = '限界突破 MAX！！';
        Timer.setTimeout(() => {
          wrap.classList.add('hidden');
          resolve();
        }, STATE.fastMode ? 120 : 190);
      };

      const onHit = () => {
        if (done) return;
        taps++;
        progress = Math.min(100, progress + 16);
        bar.style.width = `${progress}%`;
        if (sub) sub.textContent = progress >= 100 ? '限界突破 MAX！！' : `押し込み中... ${Math.round(progress)}%`;
        AUDIO.slamBeat(Math.min(3, taps % 4), progress >= 100);
        shakeCabinet();
        vibrate(progress >= 100 ? 70 : 28);
        FX.spawnSparks(215, 320, '#FFE033', 16);
        if (progress >= 100) finish();
      };

      btn.addEventListener('click', onHit);
      if (vp) vp.addEventListener('click', onHit);

      // ユニバーサル救済：連打しなくても約3.6秒（倍速2.0秒）で自動的に満タン突破
      const stepAmt = STATE.fastMode ? 4.8 : 2.6;
      const autoTick = setInterval(() => {
        if (done) return;
        progress = Math.min(100, progress + stepAmt);
        bar.style.width = `${progress}%`;
        if (progress >= 100) finish();
      }, 100);
    });
  }

  async function runKajoClimb() {
    calculateKajoChallenge();

    // 1階：「1階」ヒュッ -> ダン！『突破！！』
    focusKajoFloor(1);
    AUDIO.floorWhoosh(1);
    flashKajoCall('1階', 'ヒュッ...', 'text-[#7DD3FC]');
    await Timer.sleep(STATE.fastMode ? 120 : 180);
    AUDIO.floorBreak(1);
    shakeCabinet();
    vibrate(40);
    flashKajoCall('1階', '突破！！', 'text-[#FFE033]');
    $('kajo-log').textContent = '1階突破！！ タワーを一気に駆け上がる！！';
    await Timer.sleep(STATE.fastMode ? 280 : 480);

    // 2階からbaseFloorまで：序盤はヒュッ・ダン！、勢いに乗るとダンダンダンダンダンダン！！
    const baseF = STATE.baseFloor;
    for (let f = 2; f <= baseF; f++) {
      if (f <= 3) {
        AUDIO.floorWhoosh(f);
        await Timer.sleep(STATE.fastMode ? 65 : 110);
      }
      focusKajoFloor(f);
      const isMilestone = f === 5 || f === 10 || f === 15 || f === 20 || f === 24;
      if (isMilestone) {
        AUDIO.floorBreak(f);
        shakeCabinet();
        flashScreen();
        vibrate(50);
        FX.spawnSparks(220, 320, f >= 20 ? '#FFE033' : '#38BDF8', 30);
        flashKajoCall(`${f}階`, '突破！！', f >= 20 ? 'text-[#FFE033]' : 'text-white');
        $('kajo-log').textContent = `${f}階突破！！ さらに上を目指す！！`;
        await Timer.sleep(STATE.fastMode ? 210 : 350);
      } else {
        AUDIO.floorClimb(f);
        shakeCabinet();
        vibrate(18);
        flashKajoCall(f >= 4 ? 'ダンダンダンダン！！' : `${f}階`, `${f}階 突破！！`, f >= 18 ? 'text-[#FFE033]' : 'text-white');
        const stepDelay = STATE.fastMode ? 65 : (f <= 3 ? 210 : f >= 18 ? 145 : 108);
        await Timer.sleep(stepDelay);
      }
    }

    // 確率による限界突破（止まりかけて押し込む！プレイヤー参加型 PUSH連打！）
    if (STATE.pushBonus > 0) {
      FX.setSideLed('tension');
      flashKajoCall('ここで止まるのか...！？', `${baseF}階...`, 'text-[#FCA5A5]');
      $('kajo-log').textContent = '勢いが止まりかけた...！いや、まだだ！！PUSH連打で押し込め！！';
      for (let i = 0; i < 2; i++) {
        AUDIO.heartbeat(i === 1); pulseVignette(false); vibrate(40);
        await Timer.sleep(STATE.fastMode ? 170 : 290);
      }
      await runKajoPushChallenge();
      await playShatterUpgrade(STATE.fastMode);
      for (let f = baseF + 1; f <= STATE.reachedFloor; f++) {
        focusKajoFloor(f);
        AUDIO.floorBreak(f);
        shakeCabinet();
        vibrate(55);
        flashKajoCall('限界突破！！', `${f}階 突破！！`, 'text-[#FFE033]');
        await Timer.sleep(STATE.fastMode ? 190 : 310);
      }
    }

    // 24階到達時は覚醒カットイン後に「24階を爆破する！！(PUSH)」ボタンを表示してプレイヤー自身に押させる！
    if (STATE.reachedFloor >= 24) {
      await showCutin(
        '山形は、俺が変えるんだ...！！',
        '霞城セントラル 24階 到達！！',
        'red',
        'ur',
        0,
        null,
        'assets/kajo/kajo_awaken.jpg'
      );
      FX.setSideLed('rainbow');
      flashScreen();
      flashKajoCall('最上階 24階 到達！！', '爆破ボタンを押せ！！', 'text-[#FFE033]');
      $('kajo-log').textContent = 'ついに霞城セントラル24階に到達！！ 下の爆破ボタンで同窓会をぶち壊せ！！';
      $('kajo-boom-wrap').classList.remove('hidden');
      $('btn-kajo-boom').disabled = false;
    } else {
      AUDIO.badBuzz();
      FX.setSideLed('tension');
      shakeCabinet();
      flashKajoCall('ここでストップ...', `${STATE.reachedFloor}階 到達`, STATE.reachedFloor >= 18 ? 'text-[#FFE033]' : 'text-[#FCA5A5]');
      $('kajo-log').textContent = STATE.reachedFloor >= 18
        ? `${STATE.reachedFloor}階・展望フロア到達！だが最上階24階まではあと${24 - STATE.reachedFloor}階足りない...！`
        : `${STATE.reachedFloor}階でストップ...24階まであと${24 - STATE.reachedFloor}階！二次会で最後の大逆転を狙うか！？`;
      $('btn-kajo-next-lbl').textContent = '二次会ラストチャンスへ';
      $('btn-kajo-next').classList.remove('hidden');
    }
  }

  async function handleKajoNext() {
    AUDIO.click();
    $('modal-kajo').classList.remove('active');
    if (STATE.reachedFloor >= 24 || STATE.nijikaiDone) {
      await playVerdictCeremony();
    } else {
      openChoiceModal('nijikai');
    }
  }

  function buildDynamicGossip(rank) {
    const pName = STATE.playerName || 'あいつ';
    const f = STATE.reachedFloor;
    if (f < 0) {
      return `同級生「${pName}、二次会でやらかして霞城セントラルの${f}階まで真っ逆さまに落ちたってマジかよ...」`;
    }
    const parts = [];
    if (f >= 24) parts.push(`同級生「${pName}が霞城セントラル24階をぶち壊したぞ！！伝説すぎる！」`);
    if (STATE.hasMeltHome && STATE.has4WD) parts.push(`元マドンナ「${pName}の融雪の家と4WDって最強じゃない？一番賢い生き方だよね」`);
    else if (STATE.hsBonus && rank !== 'lose') parts.push(`同級生「${pName}、高卒で4年早く出たのが結局大正解だったな...」`);
    else if (STATE.bachelorType === 'king') parts.push(`既婚の同級生「${pName}みたいな独身貴族、正直うらやましすぎる」`);
    else if (STATE.hasZankure) parts.push(`同級生「${pName}、車だけは立派だったけど表情ちょっと疲れてたな...」`);
    if (parts.length) return parts.join(' / ');
    const fallback = {
      perfect: `元マドンナ「${pName}、最上階24階まで登り詰めるなんてカッコよすぎる！」`,
      win: `同級生「${pName}、${f}階フロアまで来るとは余裕あるな。正直うらやましいわ！」`,
      draw: `同級生「まあ${f}階なら俺らみんなこんなもんだよな！また盆に飲もうぜ！」`,
      lose: `同級生「${pName}、${f}階止まりか...次こそ24階を目指してやり直せよ！」`
    };
    return fallback[rank] || fallback.draw;
  }

  function makeVerdictObj(rank) {
    const isPlunge = STATE.reachedFloor < 0;
    const map = {
      perfect: { rank: 'perfect', rankLabel: '24F爆破制覇', title: '霞城セントラル24階を制した伝説', gossip: buildDynamicGossip('perfect'), zId: 't_perfect' },
      win: { rank: 'win', rankLabel: '勝利', title: '展望フロアの余裕あふれる勝ち組', gossip: buildDynamicGossip('win'), zId: 't_win' },
      draw: { rank: 'draw', rankLabel: '引き分け', title: '中層フロアの堅実スタンダード', gossip: buildDynamicGossip('draw'), zId: 't_draw' },
      lose: {
        rank: 'lose',
        rankLabel: isPlunge ? `大転落 (${STATE.reachedFloor}F)` : '惨敗',
        title: isPlunge ? '二次会で真っ逆さまに地下5階へ転落' : '最下層フロアで屈辱の即帰宅',
        gossip: buildDynamicGossip('lose'),
        zId: 't_lose'
      }
    };
    return map[rank] || map.draw;
  }

  async function playVerdictCeremony() {
    const ov = $('overlay-verdict'), st = $('verdict-stamp-big'), sub = $('verdict-sub-big');
    const v = STATE.verdict;
    if (!ov || !st || !v) { showFinalResult(); return; }

    st.classList.remove('revealed');
    sub.style.opacity = '0';
    st.textContent = v.rankLabel;
    sub.textContent = `${formatFloorLabel(STATE.reachedFloor)} / ${v.title}`;
    const colorMap = { perfect: 'text-[#FFE033] border-[#FFE033]', win: 'text-[#F5C400] border-[#F5C400]', draw: 'text-slate-200 border-slate-300', lose: 'text-[#FF2E43] border-[#E60012]' };
    st.className = `verdict-stamp-big outline-lg ${colorMap[v.rank] || colorMap.draw}`;

    ov.classList.add('active');
    FX.setSideLed('tension');
    const beats = STATE.fastMode ? 2 : 3;
    for (let i = 0; i < beats; i++) {
      AUDIO.heartbeat(i === beats - 1); pulseVignette(false); vibrate(i === beats - 1 ? 55 : 22);
      await Timer.sleep(STATE.fastMode ? 220 : 380);
    }
    await Timer.sleep(STATE.fastMode ? 140 : 280);

    flashScreen(); shakeCabinet(); st.classList.add('revealed'); sub.style.opacity = '1';
    if (v.rank === 'perfect') { AUDIO.stampThud(true); FX.setSideLed('rainbow'); FX.spawnConfetti(120, 'rainbow'); }
    else if (v.rank === 'win') { AUDIO.stampThud(false); FX.setSideLed('gold'); FX.spawnConfetti(80, 'gold'); }
    else if (v.rank === 'lose') { AUDIO.badBuzz(); FX.setSideLed('tension'); }
    else { AUDIO.reelStop(1, false); FX.setSideLed(''); }

    await Timer.sleep(STATE.fastMode ? 750 : 1250);
    ov.classList.remove('active');
    showFinalResult();
  }

  // 二次会大逆転の成功率（パラメータ＋リープ温存ボーナス連動 18%-70% レンジ）
  function calcNijikaiWinProb() {
    const c = ((STATE.comm - 58) / 30) * 0.14;
    const q = ((STATE.qol - 56) / 30) * 0.08;
    const i = ((STATE.income - 480) / 220) * 0.08;
    const h = ((STATE.height - 172) / 18) * 0.03;
    const s = ((STATE.study - 53) / 18) * 0.03;
    const l = ((STATE.local - 58) / 30) * 0.03;
    return clamp(0.36 + c + q + i + h + s + l + getLeapBonusNijikai(), 0.18, 0.70);
  }

  async function resolveNijikai(go) {
    STATE.nijikaiDone = true;
    if (!go) {
      STATE.nijikaiResult = `${STATE.reachedFloor}階でスマート帰宅`;
      await playVerdictCeremony();
      return;
    }
    // 二次会突入時：「ここで、挽回だ...！！」ドクン演出で溜めを作る！
    await playMangaDokun('nijikai');

    // コミュ力・余裕・年収など全ステータス補正で二次会大逆転率が変動 (25%-50%)
    const winProb = calcNijikaiWinProb();
    if (Math.random() < winProb) {
      const gain = 3 + rand(3); // +3から+5階ぶち抜き上昇！
      STATE.reachedFloor = clamp(STATE.reachedFloor + gain, 1, 24);
      updateVerdictFromFloor();
      ZUKAN.unlock('t_nijikai_up');
      await playShatterUpgrade(STATE.fastMode);
      await showCutin(
        '山形は、俺が変えるんだ...！！',
        '二次会・大逆転覚醒！！',
        'red',
        'ur',
        0,
        null,
        'assets/kajo/kajo_awaken.jpg'
      );
      if (STATE.reachedFloor >= 24) {
        STATE.nijikaiResult = `${STATE.area.nijikai}から24階逆転爆破！！`;
        // 縦型24階タワーへ戻って24階爆破ボタンを自分で押させる最高カタルシス！
        openKajoChallenge();
        focusKajoFloor(24);
        FX.setSideLed('rainbow');
        flashScreen();
        flashKajoCall('二次会大逆転・24階到達！！', '爆破ボタンを押せ！！', 'text-[#FFE033]');
        $('kajo-log').textContent = '二次会からの奇跡の逆転24階到達！！ 爆破ボタンで同窓会をぶち壊せ！！';
        $('kajo-boom-wrap').classList.remove('hidden');
        $('btn-kajo-boom').disabled = false;
        return;
      } else {
        STATE.nijikaiResult = `${STATE.area.nijikai}で+${gain}階大逆転（${STATE.reachedFloor}F）！`;
        await showCutin('二次会・大逆転！！', `${STATE.reachedFloor}階へ駆け上がった！！`, 'rainbow', 'ur', 0, ['大', '逆', '転', '！！']);
      }
    } else {
      // 二次会失敗：転落イラストを使い回し、真っ逆さまに-5階（地下5階）へ転落する演出！
      const startF = Math.max(1, STATE.reachedFloor);
      STATE.reachedFloor = -5;
      updateVerdictFromFloor();
      STATE.nijikaiResult = `${STATE.area.nijikai}で大惨事（-5階へ転落...）`;
      ZUKAN.unlock('t_nijikai_dn');

      await showCutin(
        '二次会・真っ逆さま転落...！！',
        `${STATE.area.nijikai}で大失態...奈落へ落ちていく！！`,
        'red',
        'bad',
        0,
        null,
        'assets/kajo/kajo_fall.jpg'
      );

      // 縦型タワーを転落背景に差し替え、現在階から1Fを突き抜けて-5Fまでガタガタ落下！
      openKajoChallenge();
      $('kajo-bg-img').src = 'assets/kajo/kajo_fall.jpg';
      $('kajo-tower-viewport').classList.add('fall-glow');
      FX.setSideLed('tension');
      focusKajoFloor(startF);
      flashKajoCall('二次会・痛恨の大失態！！', 'うわあああああ！！', 'text-[#FCA5A5]');
      $('kajo-log').textContent = `${STATE.area.nijikai}で大暴走...霞城セントラルを真っ逆さまに転落中！！`;
      AUDIO.fallPlunge();
      shakeCabinet();
      await Timer.sleep(STATE.fastMode ? 240 : 420);

      const startIdx = Math.max(0, TOWER_FLOORS.indexOf(startF));
      const endIdx = TOWER_FLOORS.indexOf(-5);
      for (let idx = startIdx + 1; idx <= endIdx; idx++) {
        const f = TOWER_FLOORS[idx];
        focusKajoFloor(f);
        if (f > 0) {
          // 地上階は高速でガガガガッと落下
          if (idx % 2 === 0 || f === 1) {
            AUDIO.floorDrop(idx - startIdx);
            vibrate(20);
          }
          if (f === 1) {
            flashKajoCall('1階を突き抜けた！！', '地下へ転落！！', 'text-[#FF2E43]');
            shakeCabinet();
          }
          await Timer.sleep(STATE.fastMode ? 45 : 78);
        } else {
          // 地下1階から地下5階は重くドスン！ドスン！と刻んで絶望感MAX
          AUDIO.floorDrop(16 + Math.abs(f) * 2);
          shakeCabinet();
          vibrate(45);
          flashKajoCall('奈落へ転落中...', `${f}階！！`, 'text-[#FF2E43]');
          await Timer.sleep(STATE.fastMode ? 140 : 230);
        }
      }

      // -5階へ着底！画面大揺れ＋ドスン！！
      AUDIO.fallCrash();
      megaShakeCabinet();
      flashScreen();
      vibrate(140);
      flashKajoCall('霞城セントラル 地下5階', '-5階 転落...！！', 'text-[#FF2E43]');
      $('kajo-log').textContent = `【-5階 転落...】二次会で大やらかし...${STATE.playerName}は霞城セントラル地下5階の奈落へ叩き落とされた...！！`;
      $('btn-kajo-next-lbl').textContent = '絶望の35歳トレカを見る';
      $('btn-kajo-next').classList.remove('hidden');
      return;
    }
    await playVerdictCeremony();
  }

  /* -------------------- トレカ・レーダー共通計算・PNG自動折り返し -------------------- */
  function getRadarCoords(cx, cy, R, ratios) {
    return ratios.map((p, i) => {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 6;
      return {
        label: p.label,
        x: cx + Math.cos(ang) * R * p.r,
        y: cy + Math.sin(ang) * R * p.r,
        ox: cx + Math.cos(ang) * R,
        oy: cy + Math.sin(ang) * R,
        lx: cx + Math.cos(ang) * (R + 17),
        ly: cy + Math.sin(ang) * (R + 14)
      };
    });
  }

  function getRadarRatios() {
    return [
      { label: '身長', r: clamp((STATE.height - 155) / 30, 0.15, 1) },
      { label: '学力', r: clamp((STATE.study - 35) / 35, 0.15, 1) },
      { label: 'コミュ', r: clamp(STATE.comm / 95, 0.15, 1) },
      { label: '地元愛', r: clamp(STATE.local / 95, 0.15, 1) },
      { label: '余裕', r: clamp(STATE.qol / 95, 0.15, 1) },
      { label: '年収', r: clamp(STATE.income / 700, 0.15, 1) }
    ];
  }

  function drawSvgRadar() {
    const svg = $('tc-radar');
    const cx = 90, cy = 90, R = 60;
    const pts = getRadarCoords(cx, cy, R, getRadarRatios());
    const hex = (scale) => pts.map((_, i) => {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 6;
      return `${(cx + Math.cos(ang) * R * scale).toFixed(1)},${(cy + Math.sin(ang) * R * scale).toFixed(1)}`;
    }).join(' ');
    const valPoly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const axes = pts.map((p) => `<line x1="${cx}" y1="${cy}" x2="${p.ox.toFixed(1)}" y2="${p.oy.toFixed(1)}" stroke="#334155" stroke-width="1"/>`).join('');
    const labels = pts.map((p) => `<text x="${p.lx.toFixed(1)}" y="${(p.ly + 3).toFixed(1)}" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="900">${p.label}</text>`).join('');
    svg.innerHTML = `<polygon points="${hex(1)}" fill="#141A24" stroke="#64748B" stroke-width="1.5"/><polygon points="${hex(0.66)}" fill="none" stroke="#475569" stroke-width="1"/><polygon points="${hex(0.33)}" fill="none" stroke="#334155" stroke-width="1"/>${axes}<polygon points="${valPoly}" fill="rgba(255,224,51,0.42)" stroke="#FFE033" stroke-width="2.5"/>${labels}`;
  }

  // Canvas テキスト自動折り返し描画（日本語対応）
  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
    let line = '';
    let lineCount = 0;
    for (let i = 0; i < text.length; i++) {
      const test = line + text[i];
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lineCount++;
        if (lineCount >= maxLines) {
          ctx.fillText(line.slice(0, -1) + '...', x, y);
          return;
        }
        ctx.fillText(line, x, y);
        line = text[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, y);
  }

  function initCardTilt() {
    const card = $('tc-card');
    if (!card) return;
    const applyTilt = (clientX, clientY, maxDeg) => {
      const r = card.getBoundingClientRect();
      const dx = (clientX - r.left) / r.width - 0.5;
      const dy = (clientY - r.top) / r.height - 0.5;
      card.style.transform = `rotateY(${(dx * maxDeg).toFixed(2)}deg) rotateX(${(-dy * maxDeg * 0.85).toFixed(2)}deg)`;
    };
    card.addEventListener('mousemove', (e) => applyTilt(e.clientX, e.clientY, 10));
    card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    // スマホでは縦スクロールを邪魔しない控えめな最大5度
    card.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches[0]) applyTilt(e.touches[0].clientX, e.touches[0].clientY, 5);
    }, { passive: true });
    card.addEventListener('touchend', () => { card.style.transform = ''; });
  }

  // 最終到達階に応じた5段階エンドビジュアル＆一言コメント
  function getEndingVisual(floor) {
    if (floor >= 24) {
      return { img: 'assets/kajo/end_boom.jpg', quote: '「この世にカーストなどいらない！」', accent: '#FFE033' };
    }
    if (floor >= 21) {
      return { img: 'assets/kajo/end_near.jpg', quote: '「あと...少しだった...！！」', accent: '#7DD3FC' };
    }
    if (floor >= 11) {
      return { img: 'assets/kajo/end_mid.jpg', quote: '「まあ、こんな人生もアリか...」', accent: '#FDE68A' };
    }
    if (floor >= 1) {
      return { img: 'assets/kajo/end_low.jpg', quote: '「....オドオド」', accent: '#FCA5A5' };
    }
    return { img: 'assets/kajo/end_basement.jpg', quote: '「こんなはずじゃ...」', accent: '#FF4D6D' };
  }

  function loadImageAsync(src) {
    return new Promise((resolve) => {
      try {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      } catch (_) { resolve(null); }
    });
  }

  function drawImageCover(ctx, img, x, y, w, h) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const ir = img.naturalWidth / img.naturalHeight;
    const br = w / h;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (ir > br) {
      sw = img.naturalHeight * br;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / br;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  // リザルト画面「24階への次の一手（攻略メモ）」を生成
  function buildResultAdvice() {
    const f = STATE.reachedFloor;
    const goodCombos = STATE.combosHit.filter((c) => !c.bad);
    const badCombos = STATE.combosHit.filter((c) => c.bad);

    if (f >= 24) {
      const keyFactors = [];
      if (goodCombos.length > 0) keyFactors.push(`コンボ「${goodCombos[0].name}」`);
      if (STATE.retries > 0) keyFactors.push(`リープ温存(残${STATE.retries})`);
      if (STATE.qol >= 72) keyFactors.push(`高い心の余裕(${Math.round(STATE.qol)})`);
      if (STATE.income >= 600) keyFactors.push(`高年収(${Math.round(STATE.income)}万)`);
      const reason = keyFactors.length ? `${keyFactors.slice(0, 2).join('と')}が大きな決め手！` : '見事なバランス育成が決め手！';
      return {
        mode: 'win',
        title: '24階爆破・勝因レポート',
        body: `${reason} 次はタイムリープ温存や別ルートで、さらに高い総合戦闘力と未解放コンボを狙おう！`
      };
    }

    if (f < 0) {
      const pct = Math.round(calcNijikaiWinProb() * 100);
      return {
        mode: 'bad',
        title: '次への一手（二次会リベンジ対策）',
        body: `二次会の勝率は約${pct}%だった...！次はコミュ力・心の余裕を上げるか、タイムリープを温存して勝率を底上げしてから勝負しよう！`
      };
    }

    const remain = 24 - f;
    const tips = [];
    if (STATE.hasZankure) tips.push('「残クレ」を32歳でタイムリープ回避できれば+3階相当アップ！');
    if (badCombos.length > 0) tips.push(`痛恨のBADコンボ「${badCombos[0].name}」回避が最優先！`);
    if (STATE.bachelorType === 'lonely') tips.push('27歳恋愛での孤立を回避できれば一気に+2階以上伸びる！');
    if (STATE.prepBad) tips.push('34歳・同窓会準備の失敗をタイムリープでやり直せば+2階近く改善！');
    if (STATE.qol < 62) tips.push(`「心の余裕」(${Math.round(STATE.qol)})は到達階への影響が最大！あと+${Math.ceil(68 - STATE.qol)}伸ばそう。`);
    if (STATE.income < 520) tips.push(`推定年収(${Math.round(STATE.income)}万)を550万以上に伸ばすと24階圏内が見えてくる！`);
    if (STATE.retries === 0) tips.push('タイムリープを1回でも温存して35歳へ持ち込めば+1階ボーナスが乗る！');
    if (goodCombos.length === 0) tips.push('画面上の「コンボリーチ」を頼りに役を1つ成立させると一気に伸びる！');

    const head = remain <= 3 ? `24階まであとわずか${remain}階！！ ` : `24階まであと${remain}階！ `;
    const picked = tips.slice(0, 2).join(' ');
    return {
      mode: remain <= 3 ? 'near' : 'normal',
      title: remain <= 3 ? 'あと一歩！24階突破への決定打' : '24階への次の一手',
      body: head + (picked || '好展開のターンでコンボを重ねて24階爆破を狙おう！')
    };
  }

  function showFinalResult() {
    STATE.phase = 'RESULT';
    const v = STATE.verdict;
    const endVis = getEndingVisual(STATE.reachedFloor);
    ZUKAN.unlock(v.zId);
    if (STATE.height >= 180) ZUKAN.unlock('t_tall');
    if (STATE.income >= 600) ZUKAN.unlock('t_rich');
    const playNo = ZUKAN.incPlay();
    const best = ZUKAN.recordFloor(STATE.reachedFloor);
    updateBestFloorBadge(best);

    $('tc-card').className = `tc-card-base rounded-2xl overflow-hidden tc-${v.rank}`;
    $('tc-caution').classList.toggle('hidden', v.rank !== 'lose');
    if ($('tc-bg-art')) $('tc-bg-art').src = endVis.img;
    if ($('tc-end-img')) $('tc-end-img').src = endVis.img;
    if ($('tc-end-stage')) $('tc-end-stage').style.borderColor = endVis.accent;
    if ($('tc-end-quote')) {
      $('tc-end-quote').textContent = endVis.quote;
      $('tc-end-quote').style.color = endVis.accent;
    }
    const badge = $('tc-rank-badge');
    badge.textContent = v.rankLabel;
    badge.classList.remove('stamp-anim'); void badge.offsetWidth; badge.classList.add('stamp-anim');

    $('tc-serial').textContent = `NO.${String(playNo).padStart(3, '0')} / ${STATE.area.name}エリア`;
    $('tc-player-name').textContent = `${STATE.playerName}（35歳）・最終称号`;
    $('tc-floor-banner').textContent = STATE.reachedFloor >= 24
      ? '霞城セントラル 24階 爆破達成！！'
      : STATE.reachedFloor < 0
        ? `霞城セントラル ${STATE.reachedFloor}階（地下${Math.abs(STATE.reachedFloor)}階）転落...`
        : `霞城セントラル ${STATE.reachedFloor}階 到達（最高記録 ${best}階）`;
    $('tc-title').textContent = v.title;
    $('tc-income').textContent = `${Math.round(STATE.income)}万円`;
    $('tc-tokyo-eq').textContent = STATE.residence === 'yamagata' ? `東京換算 約${Math.round(STATE.income * 1.25)}万` : `県外在住（${STATE.residence === 'tokyo' ? '東京' : '仙台'}）`;
    $('tc-qol').textContent = Math.round(STATE.qol);
    $('tc-study').textContent = Math.round(STATE.study);
    $('tc-gossip').textContent = v.gossip;

    const marital = STATE.married ? '既婚' : (STATE.bachelorType === 'king' ? '独身貴族' : '独身');
    const items = [
      { k: '出身エリア', v: STATE.area.full },
      { k: '出身校', v: STATE.highSchool || '地元高校' },
      { k: '職種', v: STATE.career ? STATE.career.name : '地元企業' },
      { k: '住まい・車', v: STATE.equipName || '標準' },
      { k: '私生活', v: marital },
      { k: '二次会', v: STATE.nijikaiResult }
    ];
    $('tc-resume-grid').innerHTML = items.map((it) => `
      <div class="bg-[#0B0F16]/90 border border-[#444E5E] rounded-lg px-2 py-1 overflow-hidden">
        <div class="text-[9px] font-black text-slate-400 leading-none">${it.k}</div>
        <div class="text-[11px] font-bold text-white whitespace-nowrap overflow-hidden text-ellipsis mt-0.5">${it.v}</div>
      </div>
    `).join('');

    $('tc-combos').innerHTML = STATE.combosHit.length
      ? STATE.combosHit.map((c) => `<span class="px-2 py-0.5 rounded text-[10px] font-impact whitespace-nowrap border ${c.bad ? 'bg-[#3B0D12] border-[#E60012] text-[#FCA5A5]' : 'bg-[#2E250B] border-[#FFE033] text-[#FFE033]'}">${c.name}</span>`).join('')
      : '<span class="text-[10px] font-bold text-slate-300">成立役：なし</span>';

    drawSvgRadar();

    // 次への一手（攻略メモ）を更新
    const advBox = $('result-advice-box');
    const advTitle = $('result-advice-title');
    const advBody = $('result-advice-body');
    if (advBox && advTitle && advBody) {
      const adv = buildResultAdvice();
      advTitle.textContent = adv.title;
      advBody.textContent = adv.body;
      advBox.className = 'result-advice-box' + (
        adv.mode === 'win' ? ' win-mode'
        : adv.mode === 'bad' ? ' bad-mode' : ''
      );
    }

    updateTitleStartButton();
    $('modal-result').classList.add('active');
    submitWeeklyScore();
  }

  /* -------------------- 週間ランキング＆4エリア対抗戦（D1 API + ローカル自動フォールバック） -------------------- */
  const RANKING_LOCAL_KEY = 'yamagata_slot_weekly_local_v1';
  let lastSubmittedId = '';
  let lastSubmittedRank = 0;

  function getJstWeekKeyLocal() {
    const jst = new Date(Date.now() + 9 * 60 * 60 * 1000);
    const day = jst.getUTCDay();
    const diff = day === 0 ? -6 : 1 - day;
    jst.setUTCDate(jst.getUTCDate() + diff);
    return `${jst.getUTCFullYear()}-${String(jst.getUTCMonth() + 1).padStart(2, '0')}-${String(jst.getUTCDate()).padStart(2, '0')}`;
  }

  function loadLocalWeeklyRows() {
    try {
      const weekKey = getJstWeekKeyLocal();
      const raw = localStorage.getItem(RANKING_LOCAL_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter((r) => r.weekKey === weekKey) : [];
    } catch (_) { return []; }
  }

  function saveLocalWeeklyRow(row) {
    try {
      const list = loadLocalWeeklyRows();
      list.push(row);
      localStorage.setItem(RANKING_LOCAL_KEY, JSON.stringify(list.slice(-200)));
    } catch (_) {}
  }

  function buildLocalRankingPayload() {
    const weekKey = getJstWeekKeyLocal();
    const rows = loadLocalWeeklyRows();
    const sorted = [...rows].sort((a, b) => (b.reachedFloor - a.reachedFloor) || (b.combatPower - a.combatPower) || (a.createdAt - b.createdAt));
    const totalPlays = rows.length;
    const boomCount = rows.filter((r) => r.reachedFloor >= 24).length;
    const basementCount = rows.filter((r) => r.reachedFloor < 0).length;
    const avgFloor = totalPlays > 0 ? Number((rows.reduce((s, r) => s + r.reachedFloor, 0) / totalPlays).toFixed(1)) : 0;
    const boomRate = totalPlays > 0 ? Number(((boomCount * 100) / totalPlays).toFixed(1)) : 0;

    const areaDefs = [
      { id: 'murayama', name: '村山' },
      { id: 'shonai', name: '庄内' },
      { id: 'okitama', name: '置賜' },
      { id: 'mogami', name: '最上' }
    ];
    const areas = areaDefs.map((ad) => {
      const sub = rows.filter((r) => r.areaId === ad.id);
      const plays = sub.length;
      const bCnt = sub.filter((r) => r.reachedFloor >= 24).length;
      const bsCnt = sub.filter((r) => r.reachedFloor < 0).length;
      return {
        areaId: ad.id,
        areaName: ad.name,
        plays,
        boomCount: bCnt,
        basementCount: bsCnt,
        boomRate: plays > 0 ? Number(((bCnt * 100) / plays).toFixed(1)) : 0,
        avgFloor: plays > 0 ? Number((sub.reduce((s, r) => s + r.reachedFloor, 0) / plays).toFixed(1)) : 0
      };
    }).sort((a, b) => (b.boomRate - a.boomRate) || (b.avgFloor - a.avgFloor) || (b.plays - a.plays));

    return {
      ok: true,
      mode: 'local',
      weekKey,
      top20: sorted.slice(0, 20),
      summary: { totalPlays, boomCount, boomRate, basementCount, avgFloor },
      areas
    };
  }

  async function submitWeeklyScore() {
    if (STATE.scoreSubmitted) return;
    STATE.scoreSubmitted = true;
    const power = STATE.finalCombatPower || calcCombatPower();
    const payload = {
      playerName: STATE.playerName || '山形県民',
      areaId: STATE.area.id,
      reachedFloor: STATE.reachedFloor,
      combatPower: power,
      income: Math.round(STATE.income),
      title: STATE.verdict ? STATE.verdict.title : '35歳の挑戦者'
    };
    const localId = `loc_${Date.now()}_${rand(9999)}`;
    saveLocalWeeklyRow({
      ...payload,
      id: localId,
      weekKey: getJstWeekKeyLocal(),
      areaName: STATE.area.name,
      createdAt: Date.now()
    });
    lastSubmittedId = localId;
    lastSubmittedRank = 0;

    try {
      if (typeof fetch !== 'function') return;
      const res = await fetch('/api/ranking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok) {
          lastSubmittedId = data.id || localId;
          lastSubmittedRank = Number(data.rank || 0);
          if (lastSubmittedRank > 0 && lastSubmittedRank <= 20) {
            showToast(`今週の全国ランキング ${lastSubmittedRank}位にランクイン！！`);
          }
        }
      }
    } catch (_) {
      // ローカル環境やオフライン時はそのままローカル記録で動作
    }
  }

  function renderRankingData(data) {
    const modeBadge = $('ranking-mode-badge');
    if (data.mode === 'live') {
      modeBadge.textContent = 'LIVE / 全国集計';
      modeBadge.className = 'px-2 py-0.5 rounded text-[9px] font-num font-bold bg-[#052E16] border border-[#22C55E] text-[#86EFAC]';
    } else {
      modeBadge.textContent = 'LOCAL / 端末記録';
      modeBadge.className = 'px-2 py-0.5 rounded text-[9px] font-num font-bold bg-[#1E293B] border border-[#64748B] text-slate-300';
    }

    $('ranking-week-label').textContent = `今週（${data.weekKey} から / 毎週月曜0時リセット）`;
    $('ranking-my-rank').textContent = lastSubmittedRank > 0 ? `直近: 全国 ${lastSubmittedRank}位` : '';

    const s = data.summary || { totalPlays: 0, boomCount: 0, boomRate: 0, basementCount: 0, avgFloor: 0 };
    $('rank-stat-plays').textContent = `${s.totalPlays}件`;
    $('rank-stat-avg').textContent = s.totalPlays > 0 ? `平均 ${s.avgFloor}F` : '平均 --F';
    $('rank-stat-boom').textContent = `${s.boomRate}%`;
    $('rank-stat-boom-cnt').textContent = `${s.boomCount}人達成`;
    $('rank-stat-base').textContent = `${s.basementCount}人`;
    renderTitleRankingWidget(data);

    const topPanel = $('ranking-panel-top');
    if (!data.top20 || !data.top20.length) {
      topPanel.innerHTML = '<div class="text-center py-6 text-xs font-bold text-slate-400">今週の記録はまだありません。1プレイ完走すると自動登録されます！</div>';
    } else {
      topPanel.innerHTML = data.top20.map((r, i) => {
        const rankNo = i + 1;
        const numCls = rankNo === 1 ? 'top1' : rankNo === 2 ? 'top2' : rankNo === 3 ? 'top3' : '';
        const isMe = r.id === lastSubmittedId;
        const floorStr = r.reachedFloor >= 24 ? '24F 爆破' : r.reachedFloor < 0 ? `${r.reachedFloor}F 転落` : `${r.reachedFloor}F`;
        const floorCls = r.reachedFloor >= 24 ? 'text-[#FFE033]' : r.reachedFloor < 0 ? 'text-[#FF2E43]' : 'text-[#7DD3FC]';
        return `
          <div class="rank-row ${isMe ? 'is-me' : ''}">
            <div class="flex items-center gap-2 min-w-0">
              <div class="rank-num ${numCls}">${rankNo}</div>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-xs font-black text-white truncate">${r.playerName}</span>
                  <span class="px-1.5 py-0.5 rounded bg-[#1A3152] text-[9px] font-bold text-[#7DD3FC] shrink-0">${r.areaName}</span>
                </div>
                <div class="text-[10px] font-bold text-slate-400 truncate">${r.title}</div>
              </div>
            </div>
            <div class="text-right shrink-0">
              <div class="font-num text-xs font-bold ${floorCls}">${floorStr}</div>
              <div class="font-num text-[10px] font-bold text-slate-300">戦闘力 ${Number(r.combatPower).toLocaleString()}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    const areaPanel = $('ranking-panel-area');
    const areas = data.areas || [];
    areaPanel.innerHTML = areas.map((a, idx) => {
      const barW = Math.min(100, Math.max(a.plays > 0 ? 6 : 0, Math.round(a.boomRate * 2.2)));
      return `
        <div class="p-2.5 rounded-xl bg-[#0D121A] border ${idx === 0 && a.plays > 0 ? 'border-[#FFE033]' : 'border-[#2D3646]'} space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="rank-num ${idx === 0 ? 'top1' : idx === 1 ? 'top2' : idx === 2 ? 'top3' : ''}">${idx + 1}</span>
              <span class="font-impact text-sm text-white">${a.areaName}エリア</span>
              <span class="text-[10px] font-bold text-slate-400">(${a.plays}件)</span>
            </div>
            <span class="font-num text-xs font-bold text-[#FFE033]">爆破率 ${a.boomRate}%</span>
          </div>
          <div class="area-bar-track"><div class="area-bar-fill" style="width:${barW}%;"></div></div>
          <div class="flex items-center justify-between text-[10px] font-bold text-slate-300">
            <span>平均到達: ${a.plays > 0 ? a.avgFloor + 'F' : '--F'}</span>
            <span>24F爆破: ${a.boomCount}人 / 地下転落: <span class="text-[#FCA5A5]">${a.basementCount}人</span></span>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderTitleRankingWidget(data) {
    const playsEl = $('title-rank-plays');
    const boomEl = $('title-rank-boom');
    const baseEl = $('title-rank-base');
    const listEl = $('title-top3-list');
    if (!playsEl || !listEl) return;

    const s = data.summary || { totalPlays: 0, boomRate: 0, basementCount: 0 };
    playsEl.textContent = `${s.totalPlays}件`;
    boomEl.textContent = `${s.boomRate}%`;
    baseEl.textContent = `${s.basementCount}人`;

    const top3 = (data.top20 || []).slice(0, 3);
    if (!top3.length) {
      listEl.innerHTML = '<div class="text-[10px] font-bold text-slate-300 text-center py-1">今週の記録はまだゼロ！初代24階爆破者を目指せ！！</div>';
      return;
    }
    listEl.innerHTML = top3.map((r, i) => {
      const rankNo = i + 1;
      const numCls = rankNo === 1 ? 'top1' : rankNo === 2 ? 'top2' : 'top3';
      const floorStr = r.reachedFloor >= 24 ? '24F爆破' : r.reachedFloor < 0 ? `${r.reachedFloor}F` : `${r.reachedFloor}F`;
      const floorCls = r.reachedFloor >= 24 ? 'text-[#FFE033]' : r.reachedFloor < 0 ? 'text-[#FF2E43]' : 'text-[#7DD3FC]';
      return `
        <div class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[#0B0F16]/85 border border-[#2D3646]">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="rank-num ${numCls}" style="width:18px;height:18px;font-size:10px;border-radius:5px;">${rankNo}</span>
            <span class="text-[11px] font-black text-white truncate">${r.playerName}</span>
            <span class="text-[9px] font-bold text-[#7DD3FC] shrink-0">${r.areaName}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0 font-num text-[10px] font-bold">
            <span class="${floorCls}">${floorStr}</span>
            <span class="text-slate-300">${Number(r.combatPower).toLocaleString()}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  async function refreshTitleRankingWidget() {
    try {
      if (typeof fetch !== 'function') throw new Error('no fetch');
      const res = await fetch('/api/ranking', { cache: 'no-store' });
      if (!res.ok) throw new Error('api unavailable');
      const data = await res.json();
      if (!data || !data.ok) throw new Error('invalid');
      renderTitleRankingWidget(data);
    } catch (_) {
      renderTitleRankingWidget(buildLocalRankingPayload());
    }
  }

  async function openRanking(defaultTab = 'top') {
    AUDIO.click();
    $('modal-ranking').classList.add('active');
    switchRankingTab(defaultTab);
    $('ranking-mode-badge').textContent = 'LOADING';
    try {
      if (typeof fetch !== 'function') throw new Error('no fetch');
      const res = await fetch('/api/ranking', { cache: 'no-store' });
      if (!res.ok) throw new Error('api unavailable');
      const data = await res.json();
      if (!data || !data.ok) throw new Error('invalid payload');
      renderRankingData(data);
    } catch (_) {
      renderRankingData(buildLocalRankingPayload());
    }
  }

  function switchRankingTab(tab) {
    const isTop = tab === 'top';
    $('tab-rank-top').classList.toggle('active', isTop);
    $('tab-rank-area').classList.toggle('active', !isTop);
    $('ranking-panel-top').classList.toggle('hidden', !isTop);
    $('ranking-panel-area').classList.toggle('hidden', isTop);
  }

  async function exportTradingCardPNG() {
    AUDIO.click();
    try {
      const W = 900, H = 1860;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const c = cv.getContext('2d');
      const v = STATE.verdict;
      const endVis = getEndingVisual(STATE.reachedFloor);
      const endImg = await loadImageAsync(endVis.img);

      // ベースグラデーション
      const g = c.createLinearGradient(0, 0, W, H);
      if (v.rank === 'perfect') { g.addColorStop(0, '#272068'); g.addColorStop(0.5, '#4E1B70'); g.addColorStop(1, '#732C12'); }
      else if (v.rank === 'win') { g.addColorStop(0, '#522205'); g.addColorStop(0.5, '#801219'); g.addColorStop(1, '#1C2330'); }
      else if (v.rank === 'lose') { g.addColorStop(0, '#4A0B10'); g.addColorStop(1, '#181116'); }
      else { g.addColorStop(0, '#334155'); g.addColorStop(1, '#1B222D'); }
      c.fillStyle = g; c.fillRect(0, 0, W, H);

      // 全面裏絵（エンドイラストをうっすら背景に敷く）
      if (endImg) {
        c.save();
        c.globalAlpha = 0.22;
        drawImageCover(c, endImg, 0, 0, W, H);
        c.restore();
        c.fillStyle = 'rgba(8, 12, 20, 0.45)';
        c.fillRect(0, 0, W, H);
      }

      const sheen = c.createLinearGradient(0, 0, W, H * 0.6);
      sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0.08)');
      sheen.addColorStop(0.55, 'rgba(255,224,51,0.08)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sheen; c.fillRect(0, 0, W, H);

      c.strokeStyle = v.rank === 'lose' ? '#E60012' : v.rank === 'draw' ? '#94A3B8' : '#FFE033';
      c.lineWidth = 18; c.strokeRect(24, 24, W - 48, H - 48);
      c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 3; c.strokeRect(44, 44, W - 88, H - 88);

      // ヘッダー
      c.fillStyle = '#FFE033'; c.font = 'bold 46px "Dela Gothic One", sans-serif';
      c.fillText(`【${v.rankLabel}】`, 68, 118);
      c.fillStyle = '#E2E8F0'; c.font = 'bold 30px "Chakra Petch", sans-serif'; c.textAlign = 'right';
      c.fillText(`NO.${String(ZUKAN.plays()).padStart(3, '0')} / ${STATE.area.name}エリア`, W - 68, 114);

      c.textAlign = 'center'; c.fillStyle = '#FDE68A'; c.font = 'bold 28px "Noto Sans JP", sans-serif';
      const floorLine = formatFloorLabel(STATE.reachedFloor);
      c.fillText(`${STATE.playerName}（35歳） / ${floorLine}`, W / 2, 174);
      c.fillStyle = '#FFFFFF'; c.font = 'bold 40px "Dela Gothic One", sans-serif';
      c.fillText(v.title, W / 2, 228);

      // 主役エンドイラスト＋大きめ一言セリフ帯
      const imgX = 58, imgY = 260, imgW = W - 116, imgH = 440;
      c.save();
      c.fillStyle = '#070A10';
      c.fillRect(imgX, imgY, imgW, imgH);
      if (endImg) drawImageCover(c, endImg, imgX, imgY, imgW, imgH);
      const qGrad = c.createLinearGradient(0, imgY + imgH - 170, 0, imgY + imgH);
      qGrad.addColorStop(0, 'rgba(0,0,0,0)');
      qGrad.addColorStop(0.55, 'rgba(0,0,0,0.68)');
      qGrad.addColorStop(1, 'rgba(0,0,0,0.92)');
      c.fillStyle = qGrad;
      c.fillRect(imgX, imgY + imgH - 170, imgW, 170);
      c.strokeStyle = endVis.accent;
      c.lineWidth = 6;
      c.strokeRect(imgX, imgY, imgW, imgH);

      // 大きめ一言コメント（太黒フチ付きで視認性MAX）
      c.textAlign = 'center';
      c.font = 'bold 42px "Dela Gothic One", "Noto Sans JP", sans-serif';
      c.lineJoin = 'round';
      c.lineWidth = 11;
      c.strokeStyle = '#000000';
      c.strokeText(endVis.quote, W / 2, imgY + imgH - 34, imgW - 36);
      c.fillStyle = endVis.accent;
      c.fillText(endVis.quote, W / 2, imgY + imgH - 34, imgW - 36);
      c.restore();

      // レーダー＆年収ボックス
      const pts = getRadarCoords(270, 895, 136, getRadarRatios());
      c.strokeStyle = '#64748B'; c.lineWidth = 3; c.beginPath();
      pts.forEach((p, i) => (i === 0 ? c.moveTo(p.ox, p.oy) : c.lineTo(p.ox, p.oy)));
      c.closePath(); c.stroke();

      c.fillStyle = 'rgba(255,224,51,0.42)'; c.strokeStyle = '#FFE033'; c.lineWidth = 5; c.beginPath();
      pts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
      c.closePath(); c.fill(); c.stroke();

      c.textAlign = 'center';
      c.fillStyle = '#FFFFFF'; c.font = 'bold 25px "Noto Sans JP", sans-serif';
      pts.forEach((p, i) => {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / 6;
        c.fillText(p.label, 270 + Math.cos(ang) * 172, 895 + Math.sin(ang) * 166 + 8);
      });

      c.textAlign = 'left';
      c.fillStyle = '#94A3B8'; c.font = 'bold 26px "Noto Sans JP", sans-serif'; c.fillText('35歳・推定年収', 500, 815);
      c.fillStyle = '#FFE033'; c.font = 'bold 62px "Chakra Petch", sans-serif'; c.fillText(`${Math.round(STATE.income)}万円`, 500, 888);
      c.fillStyle = '#6EE7B7'; c.font = 'bold 28px "Noto Sans JP", sans-serif'; c.fillText(`心の余裕: ${Math.round(STATE.qol)} / 偏差値: ${Math.round(STATE.study)}`, 500, 950);
      c.fillStyle = '#7DD3FC'; c.fillText(`身長: ${STATE.height.toFixed(1)}cm`, 500, 998);

      // 経歴ボックス
      c.fillStyle = 'rgba(13, 17, 23, 0.92)'; c.fillRect(68, 1085, W - 136, 345);
      c.strokeStyle = '#4B5565'; c.lineWidth = 3; c.strokeRect(68, 1085, W - 136, 345);
      const rows = [
        `出身校：${STATE.highSchool || '地元高校'}`,
        `職　種：${STATE.career ? STATE.career.name : '地元企業'}`,
        `装　備：${STATE.equipName || '標準'}`,
        `私生活：${STATE.married ? '既婚' : (STATE.bachelorType === 'king' ? '独身貴族' : '独身')}`,
        `二次会：${STATE.nijikaiResult}`
      ];
      c.fillStyle = '#FFFFFF'; c.font = 'bold 30px "Noto Sans JP", sans-serif';
      rows.forEach((r, idx) => c.fillText(r, 100, 1148 + idx * 62));

      c.fillStyle = '#FFE033'; c.font = 'bold 28px "Dela Gothic One", sans-serif';
      const comboStr = STATE.combosHit.length ? STATE.combosHit.map((x) => x.name).join(' ') : '成立役：なし';
      drawWrappedText(c, comboStr, 68, 1480, W - 136, 36, 2);

      // 裏評価ボックス（3行自動折り返しで見切れ防止）
      c.fillStyle = 'rgba(13, 17, 23, 0.92)'; c.fillRect(68, 1550, W - 136, 200);
      c.strokeStyle = '#F5C400'; c.lineWidth = 3; c.strokeRect(68, 1550, W - 136, 200);
      c.fillStyle = '#FFE033'; c.font = 'bold 24px "Noto Sans JP", sans-serif'; c.fillText('二次会での裏評価（同級生の声）', 96, 1595);
      c.fillStyle = '#FFFFFF'; c.font = 'bold 27px "Noto Sans JP", sans-serif';
      drawWrappedText(c, v.gossip, 96, 1640, W - 192, 37, 3);

      c.textAlign = 'center'; c.fillStyle = '#CBD5E1'; c.font = 'bold 24px "Noto Sans JP", sans-serif';
      c.fillText('山形県民 人生リトライ  #山形人生リトライ  yamagata-jinsei-slot.pages.dev', W / 2, 1800);

      const url = cv.toDataURL('image/png');
      $('png-preview-img').src = url;
      $('modal-png').classList.add('active');
      const a = document.createElement('a'); a.href = url; a.download = `yamagata-retry-35yo-${v.rank}.png`; a.click();
    } catch (_) {
      showToast('画像の生成に失敗しました');
    }
  }

  function copyShareText() {
    AUDIO.click();
    const v = STATE.verdict;
    const endVis = getEndingVisual(STATE.reachedFloor);
    const combos = STATE.combosHit.map((c) => c.name).join(' ');
    const floorTag = formatFloorLabel(STATE.reachedFloor);
    const text = `【山形県民 人生リトライ】${STATE.playerName}(35歳)は【${floorTag}】\n${endVis.quote}\n出身:${STATE.area.name}/${STATE.highSchool} | 職種:${STATE.career ? STATE.career.name : ''} | 年収:${Math.round(STATE.income)}万 ${combos}\n${v.gossip}\n#山形人生リトライ\nhttps://yamagata-jinsei-slot.pages.dev/`;
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
      showToast('シェア文をコピーしました！');
    } catch (_) { showToast('コピーに失敗しました'); }
  }

  /* -------------------- コンボ攻略・リーチ一覧モーダル -------------------- */
  function openComboGuide() {
    AUDIO.click();
    const listEl = $('combo-guide-list');
    const sumEl = $('combo-guide-summary');
    if (!listEl) return;

    const hits = STATE.statsUnlocked ? evaluateCombos() : [];
    const hitIds = new Set(hits.map((c) => c.id));
    const tac = getComboTacticalStatus();
    const reachMap = new Map((tac.reaches || []).map((r) => [r.id, r.need]));

    const goodHits = hits.filter((c) => !c.bad);
    const badHits = hits.filter((c) => c.bad);
    const reachList = COMBOS.filter((c) => !c.bad && !hitIds.has(c.id) && reachMap.has(c.id));
    const otherGood = COMBOS.filter((c) => !c.bad && !hitIds.has(c.id) && !reachMap.has(c.id));
    const otherBad = COMBOS.filter((c) => c.bad && !hitIds.has(c.id));

    if (sumEl) {
      sumEl.textContent = `成立 ${goodHits.length} / ${COMBOS.filter((c) => !c.bad).length}${badHits.length ? ` (BAD ${badHits.length})` : ''}`;
    }

    const renderCard = (c, cls, badgeHtml) => `
      <div class="combo-guide-card ${cls}">
        <div class="flex items-center justify-between gap-2">
          <div class="text-xs font-black ${c.bad ? 'text-[#FCA5A5]' : 'text-[#FFE033]'}">${c.name}</div>
          ${badgeHtml}
        </div>
        <div class="text-[10px] font-bold text-slate-200 mt-0.5 leading-snug">${c.cond}</div>
      </div>
    `;

    let html = '';
    if (badHits.length > 0) {
      html += `<div><span class="combo-guide-sec bg-[#450A0A] text-[#FCA5A5] border border-[#E60012]">発動中のBADコンボ（要注意）</span><div class="space-y-1.5">`;
      html += badHits.map((c) => renderCard(c, 'is-bad', '<span class="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#E60012] text-white shrink-0">BAD発動</span>')).join('');
      html += '</div></div>';
    }
    if (goodHits.length > 0) {
      html += `<div><span class="combo-guide-sec bg-[#0E2A47] text-[#7DD3FC] border border-[#38BDF8]">発動確定コンボ (${goodHits.length})</span><div class="space-y-1.5">`;
      html += goodHits.map((c) => renderCard(c, 'is-hit', '<span class="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#0284C7] text-white shrink-0">成立済</span>')).join('');
      html += '</div></div>';
    }
    if (reachList.length > 0) {
      html += `<div><span class="combo-guide-sec bg-[#422E08] text-[#FFE033] border border-[#F5C400]">リーチ中！あと少し (${reachList.length})</span><div class="space-y-1.5">`;
      html += reachList.map((c) => renderCard(c, 'is-reach', `<span class="text-[9px] font-black px-1.5 py-0.5 rounded bg-[#CA8A04] text-black shrink-0">あと ${reachMap.get(c.id)}</span>`)).join('');
      html += '</div></div>';
    }
    html += `<div><span class="combo-guide-sec bg-[#1E293B] text-slate-300 border border-[#475569]">未成立の良コンボ (${otherGood.length})</span><div class="space-y-1.5">`;
    html += otherGood.map((c) => renderCard(c, '', `<span class="text-[9px] font-num font-bold text-slate-400 shrink-0">+${c.score}pt</span>`)).join('');
    html += '</div></div>';

    if (otherBad.length > 0) {
      html += `<div><span class="combo-guide-sec bg-[#2B1014] text-[#FCA5A5] border border-[#7F1D1D]">要注意BADコンボ (${otherBad.length})</span><div class="space-y-1.5">`;
      html += otherBad.map((c) => renderCard(c, '', `<span class="text-[9px] font-num font-bold text-[#FCA5A5] shrink-0">${c.score}pt</span>`)).join('');
      html += '</div></div>';
    }

    listEl.innerHTML = html;
    $('modal-combo-guide').classList.add('active');
  }

  /* -------------------- 図鑑 & 素材設定モーダル -------------------- */
  function openZukan() {
    AUDIO.click();
    const all = [...ZUKAN_TITLES, ...COMBOS.map((c) => ({ id: c.id, name: c.name, desc: c.cond }))];
    $('zukan-count').textContent = `${ZUKAN.count()} / ${all.length}`;
    $('zukan-list').innerHTML = all.map((it) => {
      const ok = ZUKAN.has(it.id);
      return `
        <div class="p-2.5 rounded-xl border ${ok ? 'bg-[#19202B] border-[#F5C400]' : 'bg-[#0E1219] border-[#2C3340] opacity-65'}">
          <div class="flex items-center justify-between gap-2">
            <div class="text-xs font-black ${ok ? 'text-[#FFE033]' : 'text-slate-500'}">${ok ? it.name : '未解放の称号'}</div>
            ${ok ? '<span class="text-[9px] font-num font-bold px-1.5 py-0.5 rounded bg-[#3B2E0D] text-[#FFE033]">GET</span>' : ''}
          </div>
          <div class="text-[10px] font-bold text-slate-300 mt-0.5">${it.desc}</div>
        </div>
      `;
    }).join('');
    $('modal-zukan').classList.add('active');
  }

  function openAssets() {
    AUDIO.click();
    const wrap = $('asset-slots');
    wrap.innerHTML = '';
    ASSETS.DEFS.forEach((def) => {
      const cur = ASSETS.get(def.key);
      const custom = ASSETS.isCustom(def.key);
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#11161F] border border-[#3E4756]';
      row.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
          <div class="w-10 h-10 rounded-lg bg-[#202733] border border-[#566275] overflow-hidden shrink-0 flex items-center justify-center text-[9px] text-slate-400">
            ${cur ? `<img src="${cur}" class="w-full h-full object-cover" />` : '未設定'}
          </div>
          <div class="min-w-0">
            <div class="text-xs font-bold text-white truncate">${def.label}</div>
            <div class="text-[9px] font-bold ${custom ? 'text-[#FFE033]' : 'text-[#7DD3FC]'}">${custom ? 'カスタム画像適用中' : '標準イラスト適用中'}</div>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <label class="steel-btn text-[#7DD3FC] cursor-pointer">変更<input type="file" accept="image/*" class="hidden" /></label>
          ${custom ? '<button type="button" class="steel-btn text-[#FCA5A5] btn-del">戻す</button>' : ''}
        </div>
      `;
      row.querySelector('input').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const rd = new FileReader();
        rd.onload = async () => { await ASSETS.save(def.key, rd.result); showToast('素材を保存しました！'); openAssets(); };
        rd.readAsDataURL(file);
      });
      const del = row.querySelector('.btn-del');
      if (del) del.addEventListener('click', async () => { await ASSETS.remove(def.key); openAssets(); });
      wrap.appendChild(row);
    });
    $('modal-assets').classList.add('active');
  }

  function updateBestFloorBadge(best) {
    const el = $('title-best-floor');
    if (!el) return;
    const span = el.querySelector('span');
    if (span) span.textContent = best >= 24 ? 'BEST: 24F 爆破制覇' : best > 0 ? `BEST: ${best}F / 24F` : 'BEST: --F / 24F';
  }

  function updateTitleStartButton() {
    const lbl = $('btn-start-game-lbl');
    if (!lbl) return;
    lbl.textContent = ZUKAN.plays() >= 1 ? '0歳から即リトライ！' : '0歳から人生をやり直す';
  }

  /* -------------------- 初期化 -------------------- */
  function init() {
    try {
      buildMeterGrid();
      FX.init();
      initCardTilt();
      ZUKAN.load();
      updateBestFloorBadge(ZUKAN.bestFloor());
      updateTitleStartButton();
      refreshTitleRankingWidget();
      ASSETS.loadAll().then(() => ASSETS.applyBg(false));
      preloadAllScenes();
      try {
        const savedName = localStorage.getItem(NAME_STORAGE_KEY);
        if (savedName && $('input-player-name')) $('input-player-name').value = savedName;
      } catch (_) {}

      const startWithPrologue = () => {
        AUDIO.leverOn();
        AUDIO.startBgm('normal');
        resetState(false);
        $('screen-title').classList.add('hidden-screen');
        prologueIdx = 0;
        $('screen-prologue').classList.remove('hidden-screen');
        renderPrologueSlide();
      };

      const bind = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
      bind('btn-start-game', async () => {
        if (ZUKAN.plays() >= 1) {
          // 2周目以降はプロローグ＆遊び方を自動スキップして即0歳スタート！
          AUDIO.leverOn();
          AUDIO.startBgm('normal');
          resetState(false);
          $('screen-title').classList.add('hidden-screen');
          $('screen-prologue').classList.add('hidden-screen');
          $('screen-howto').classList.add('hidden-screen');
          showToast(`${STATE.playerName}の人生リトライ開始！`);
          await playAgeBannerForCurrentStep();
        } else {
          startWithPrologue();
        }
      });
      bind('btn-title-story', startWithPrologue);
      bind('btn-prologue-next', async () => {
        if (finishTypewriter($('prologue-body'))) return;
        AUDIO.click();
        if (prologueIdx < PROLOGUE_SCENES.length - 1) {
          prologueIdx++;
          renderPrologueSlide();
        } else {
          await finishPrologue();
        }
      });
      bind('prologue-text-box', () => finishTypewriter($('prologue-body')));
      bind('btn-prologue-skip', async () => {
        AUDIO.click();
        await finishPrologue();
      });
      bind('btn-howto-start', async () => {
        AUDIO.leverOn();
        FX.spawnConfetti(40, 'gold');
        const howto = $('screen-howto');
        if (howto) howto.classList.add('hidden-screen');
        showToast(`${STATE.playerName}の人生リトライ開始！`);
        await playAgeBannerForCurrentStep();
      });
      bind('btn-push', handlePush);
      bind('btn-kiai', () => {
        if (STATE.phase !== 'IDLE' || STATE.kiaiLeft <= 0 || STATE.stepIdx >= STEPS.length) return;
        STATE.kiaiArmed = !STATE.kiaiArmed;
        if (STATE.kiaiArmed) {
          AUDIO.orbChange();
          FX.setSideLed('tension');
          vibrate(35);
          showToast('気合の一撃セット！ UR/SSR大幅UP（ただしBAD率も上昇！）');
        } else {
          AUDIO.click();
          FX.setSideLed(STATE.revengeActive ? 'tension' : '');
          showToast('気合の一撃を解除しました');
        }
        renderAll();
      });
      bind('combo-reach-pill', openComboGuide);
      bind('btn-combo-guide-close', () => { AUDIO.click(); $('modal-combo-guide').classList.remove('active'); });
      bind('btn-retry', async () => {
        if (STATE.phase !== 'IDLE' || STATE.retries <= 0 || !STATE.snapshot) return;
        STATE.phase = 'SPINNING';
        renderAll();
        await playRewindFx();
        loadSnapshot();
        STATE.retries = Math.max(0, STATE.retries - 1);
        STATE.phase = 'IDLE';
        renderAll();
        showToast(`タイムリープ発動！直前のターンへ時を戻した（残${STATE.retries}回）`);
      });
      bind('birth-scouter-stage', () => { if (birthScouterRunning) birthScouterSkip = true; });
      bind('btn-birth-go', async () => {
        if ($('btn-birth-go').disabled) return;
        AUDIO.leverOn();
        $('modal-birth-scouter').classList.remove('active');
        FX.setSideLed('');
        STATE.stepIdx++;
        await playAgeBannerForCurrentStep();
        maybeUpgradeNextOrb();
        if (STATE.revengeActive && STATE.stepIdx < STEPS.length) {
          FX.setSideLed('tension');
          AUDIO.orbChange();
          shakeCabinet();
          showToast('逆襲の山形魂 覚醒！！ 次ターンUR/SSR率大幅UP！！');
          renderAll();
        }
      });
      bind('btn-birth-leap', async () => {
        if ($('btn-birth-leap').disabled || STATE.retries <= 0 || !STATE.snapshot) return;
        $('modal-birth-scouter').classList.remove('active');
        STATE.phase = 'SPINNING';
        renderAll();
        await playRewindFx();
        loadSnapshot();
        STATE.retries = Math.max(0, STATE.retries - 1);
        STATE.phase = 'IDLE';
        renderAll();
        showToast(`タイムリープ発動！0歳からやり直せる！（残${STATE.retries}回）`);
      });
      bind('btn-event-leap', async () => {
        if ($('btn-event-leap').disabled || STATE.retries <= 0 || !STATE.snapshot) return;
        $('modal-event').classList.remove('active');
        FX.setSideLed('');
        STATE.phase = 'SPINNING';
        renderAll();
        await playRewindFx();
        loadSnapshot();
        STATE.retries = Math.max(0, STATE.retries - 1);
        STATE.phase = 'IDLE';
        renderAll();
        showToast(`タイムリープ発動！今のターンをやり直せる！（残${STATE.retries}回）`);
      });
      bind('btn-event-next', async () => {
        AUDIO.click(); $('modal-event').classList.remove('active'); FX.setSideLed('');
        STATE.stepIdx++;
        await playAgeBannerForCurrentStep();
        maybeUpgradeNextOrb();
        if (STATE.revengeActive && STATE.stepIdx < STEPS.length) {
          FX.setSideLed('tension');
          AUDIO.orbChange();
          shakeCabinet();
          showToast('逆襲の山形魂 覚醒！！ 次ターンUR/SSR率大幅UP！！');
          renderAll();
        }
      });
      bind('scouter-stage', () => { if (scouterRunning) scouterSkip = true; });
      bind('btn-kajo-enter', handleKajoEnter);
      bind('btn-kajo-boom', handleKajoBoomClick);
      bind('btn-kajo-next', handleKajoNext);
      bind('btn-export-png', exportTradingCardPNG);
      bind('btn-copy-share', copyShareText);
      bind('btn-play-again', async () => {
        AUDIO.leverOn();
        $('modal-result').classList.remove('active');
        resetState(true);
        await playAgeBannerForCurrentStep();
      });
      bind('btn-back-title', () => {
        AUDIO.click();
        AUDIO.stopBgm();
        Timer.clearAll();
        $('modal-result').classList.remove('active');
        $('screen-prologue').classList.add('hidden-screen');
        $('screen-howto').classList.add('hidden-screen');
        FX.setSideLed('');
        ASSETS.applyBg(false);
        STATE.phase = 'TITLE';
        updateBestFloorBadge(ZUKAN.bestFloor());
        updateTitleStartButton();
        refreshTitleRankingWidget();
        $('screen-title').classList.remove('hidden-screen');
      });
      bind('btn-fast', () => {
        AUDIO.click(); STATE.fastMode = !STATE.fastMode;
        $('lbl-fast').textContent = STATE.fastMode ? '倍速' : '標準';
        $('btn-fast').classList.toggle('active-toggle', STATE.fastMode);
      });
      bind('btn-sound', () => {
        const on = AUDIO.toggle();
        $('lbl-sound').textContent = on ? 'ON' : 'OFF';
        $('ico-sound').style.opacity = on ? '1' : '0.4';
      });
      bind('btn-zukan', openZukan);
      bind('btn-title-zukan', openZukan);
      bind('btn-result-zukan', openZukan);
      bind('btn-zukan-close', () => { AUDIO.click(); $('modal-zukan').classList.remove('active'); });
      bind('btn-title-ranking', () => openRanking('top'));
      bind('title-ranking-widget', () => openRanking('top'));
      bind('btn-result-ranking', () => openRanking('top'));
      bind('btn-ranking-refresh', () => openRanking($('tab-rank-top').classList.contains('active') ? 'top' : 'area'));
      bind('tab-rank-top', () => { AUDIO.click(); switchRankingTab('top'); });
      bind('tab-rank-area', () => { AUDIO.click(); switchRankingTab('area'); });
      bind('btn-ranking-close', () => { AUDIO.click(); $('modal-ranking').classList.remove('active'); });
      bind('btn-assets', openAssets);
      bind('btn-title-assets', openAssets);
      bind('btn-assets-close', () => { AUDIO.click(); $('modal-assets').classList.remove('active'); });
      bind('btn-assets-reset', async () => { AUDIO.click(); await ASSETS.clearAll(); showToast('素材をリセットしました'); openAssets(); });
      bind('btn-png-close', () => { AUDIO.click(); $('modal-png').classList.remove('active'); });

      renderAll();
    } catch (err) {
      console.error('Init error:', err);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
