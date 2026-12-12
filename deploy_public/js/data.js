/* =====================================================================
   山形マスタデータ & 全14回転イベント定義
===================================================================== */
window.GAME_DATA = (() => {
  'use strict';

  // 空欄時に自動設定されるリアルな35歳ネーム
  const DEFAULT_NAMES = ['タカシ', 'ユウキ', 'ケンタ', 'ダイスケ', 'ショウタ', 'マサト', 'リョウ', 'コウジ'];

  // 6パラメータ定義（HTML自動生成＋LED描画で共用）
  const STAT_DEFS = [
    {
      key: 'height', label: '身長', unit: 'cm', unitClass: 'font-num text-[#7DD3FC]',
      accent: '#38BDF8', ledClass: 'on-sky', initVal: '50.0', valClass: 'text-white',
      icon: '<path d="M12 3v18"/><polyline points="8 7 12 3 16 7"/><polyline points="8 17 12 21 16 17"/>'
    },
    {
      key: 'study', label: '学力', unit: '偏差値', unitClass: 'text-[#A5B4FC]',
      accent: '#818CF8', ledClass: 'on-indigo', initVal: '50', valClass: 'text-white',
      icon: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>'
    },
    {
      key: 'comm', label: 'コミュ力', unit: '/99', unitClass: 'font-num text-[#FCD34D]',
      accent: '#F59E0B', ledClass: 'on-amber', initVal: '50', valClass: 'text-white',
      icon: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
    },
    {
      key: 'local', label: '地元愛', unit: '/99', unitClass: 'font-num text-[#FDA4AF]',
      accent: '#F43F5E', ledClass: 'on-rose', initVal: '50', valClass: 'text-white',
      icon: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'
    },
    {
      key: 'qol', label: '心の余裕', unit: '/99', unitClass: 'font-num text-[#6EE7B7]',
      accent: '#10B981', ledClass: 'on-emerald', initVal: '50', valClass: 'text-white',
      icon: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>'
    },
    {
      key: 'income', label: '推定年収', unit: '万円', unitClass: 'text-[#FFE033]',
      accent: '#FFD400', ledClass: 'on-gold', initVal: '0', valClass: 'text-[#FFE033]',
      icon: '<circle cx="12" cy="12" r="9"/><path d="M9 8l3 4 3-4M12 12v5M9 14h6"/>'
    }
  ];

  const AREAS = {
    murayama: {
      id: 'murayama', w: 43, name: '村山', full: '村山エリア（山形・天童）',
      cityHall: '山形市役所職員', bank: '山形銀行', venue: '山形グランドホテル', nijikai: '七日町',
      dialect: 'んだず！！', mall: 'イオンモール天童', imoni: '牛肉醤油の芋煮', winterPen: 0,
      schools: {
        top: ['山形東高校'], high: ['山形南高校', '山形西高校', '山形北高校'],
        mid: ['山形中央高校', '寒河江高校', '東海大山形高校'], base: ['山形工業高校', '山形商業高校']
      },
      th: [62, 56, 49], bonus: { comm: 3, local: 3 }
    },
    shonai: {
      id: 'shonai', w: 25, name: '庄内', full: '庄内エリア（鶴岡・酒田）',
      cityHall: '鶴岡・酒田市役所職員', bank: '荘内銀行', venue: '東京第一ホテル鶴岡', nijikai: '鶴岡駅前',
      dialect: 'もっけだの！！', mall: 'イオンモール三川', imoni: '豚肉味噌の芋煮', winterPen: -4,
      schools: {
        top: ['鶴岡南高校'], high: ['酒田東高校', '鶴岡北高校'],
        mid: ['酒田西高校', '酒田光陵高校'], base: ['鶴岡工業高校']
      },
      th: [60, 54, 48], bonus: { local: 6, qol: 2 }
    },
    okitama: {
      id: 'okitama', w: 21, name: '置賜', full: '置賜エリア（米沢・南陽）',
      cityHall: '米沢市役所職員', bank: 'きらやか銀行', venue: 'ホテルモントビュー米沢', nijikai: '米沢・大町',
      dialect: 'おしょうしな！！', mall: 'イオン米沢店', imoni: '牛肉醤油の芋煮', winterPen: -5,
      schools: {
        top: ['米沢興譲館高校'], high: ['長井高校', '米沢東高校'],
        mid: ['九里学園高校'], base: ['米沢工業高校']
      },
      th: [60, 54, 47], bonus: { study: 2, local: 4 }
    },
    mogami: {
      id: 'mogami', w: 11, name: '最上', full: '最上エリア（新庄・真室川）',
      cityHall: '新庄市役所職員', bank: '山形銀行', venue: 'ニューグランドホテル新庄', nijikai: '新庄駅前',
      dialect: 'あんべいいな！！', mall: '新庄のロードサイド店', imoni: '牛肉醤油の芋煮', winterPen: -5,
      schools: {
        top: ['新庄北高校'], high: ['新庄南高校'],
        mid: ['新庄神室産業高校'], base: ['新庄神室産業高校']
      },
      th: [57, 50, 45], bonus: { local: 7, qol: 2 }
    }
  };

  const JOBS_LOCAL = [
    { w: 5, rar: 'UR', name: '山形県庁', pub: true, base: 465, qol: 7, local: 10 },
    { w: 6, rar: 'UR', name: '__CITY_HALL__', pub: true, base: 455, qol: 7, local: 10 },
    { w: 5, rar: 'R', name: '山形県警・消防', pub: true, base: 455, qol: -2, local: 10 },
    { w: 5, rar: 'R', name: '公立学校教員', pub: true, base: 450, qol: -6, local: 8 },
    { w: 5, rar: 'SSR', name: '__BANK__', pub: false, base: 470, qol: -2, local: 8 },
    { w: 5, rar: 'R', name: 'JAやまがた', pub: false, base: 410, qol: 4, local: 11 },
    { w: 4, rar: 'UR', name: '山形新聞・地元テレビ局', pub: false, base: 510, qol: 2, local: 10 },
    { w: 5, rar: 'UR', name: '東北電力', pub: false, base: 495, qol: 7, local: 6 },
    { w: 6, rar: 'SSR', name: '地元優良精密メーカー', pub: false, base: 455, qol: 7, local: 6 },
    { w: 5, rar: 'SSR', name: '電気工事士・設備施工', pub: false, base: 440, qol: 5, local: 6 },
    { w: 5, rar: 'R', name: '地元大手建設・土木', pub: false, base: 445, qol: -4, local: 6 },
    { w: 5, rar: 'R', name: 'カーディーラー営業', pub: false, base: 430, qol: -4, local: 5 },
    { w: 5, rar: 'R', name: '地元IT企業', pub: false, base: 425, qol: 4, local: 4 },
    { w: 5, rar: 'SSR', name: '実家農業・果樹園継承', pub: false, base: 440, qol: 5, local: 12 },
    { w: 4, rar: 'SSR', name: '人気ラーメン店独立', pub: false, base: 475, qol: 0, local: 12 },
    { w: 5, rar: 'N', name: '地元食品製造', pub: false, base: 385, qol: 2, local: 6 },
    { w: 5, rar: 'N', name: '地元運送・ドライバー', pub: false, base: 405, qol: -3, local: 5 },
    { w: 5, rar: 'BAD', name: 'ブラック中小営業', pub: false, base: 350, qol: -16, local: -2 },
    { w: 5, rar: 'BAD', name: '工場派遣・交代勤務', pub: false, base: 320, qol: -12, local: 0 },
    { w: 4, rar: 'N', name: '地元飲食店店長', pub: false, base: 380, qol: -6, local: 8 },
    { w: 3, rar: 'R', name: 'フリーランス・自営業', pub: false, base: 420, qol: 4, local: 4 }
  ];

  const JOBS_OUT = [
    { w: 24, rar: 'SSR', name: '仙台大手東北支社', pub: false, base: 540, qol: 6, local: 4, sendai: true },
    { w: 12, rar: 'UR', name: '東京大手商社・外資', pub: false, base: 720, qol: -6, local: -6 },
    { w: 10, rar: 'UR', name: '東京外資ITエンジニア', pub: false, base: 700, qol: 0, local: -5 },
    { w: 20, rar: 'SSR', name: '東京メガベンチャー', pub: false, base: 610, qol: -3, local: -4 },
    { w: 14, rar: 'R', name: '仙台大手メーカー営業', pub: false, base: 500, qol: 1, local: 3, sendai: true },
    { w: 20, rar: 'R', name: '東京中堅SIer', pub: false, base: 495, qol: -3, local: -4 }
  ];

  const COMBOS = [
    { id: 'c_snow', name: '【雪国完全体】', bad: false, theme: 'snow', score: 11, qol: 5, cond: '山形在住＋融雪マイホーム＋4WD SUV' },
    { id: 'c_hs', name: '【高卒ジャイアントキリング】', bad: false, theme: 'rainbow', score: 10, cond: '高卒地元就職＋奨学金ゼロ＋マイホーム' },
    { id: 'c_shonai', name: '【庄内プライド】', bad: false, theme: 'gold', score: 9, local: 6, cond: '庄内出身＋地元就職＋麺活覚醒' },
    { id: 'c_king', name: '【最強の独身貴族】', bad: false, theme: 'rainbow', score: 10, cond: '独身貴族＋年収480万以上＋心の余裕65以上' },
    { id: 'c_elite', name: '【地元安定エリート】', bad: false, theme: 'gold', score: 9, cond: '山形在住＋公務員/地銀/東北電力/テレビ局＋既婚' },
    { id: 'c_sendai', name: '【仙台・山形ハイブリッド勝ち組】', bad: false, theme: 'gold', score: 10, qol: 4, cond: '仙台大手＋年収500万以上＋心の余裕52以上' },
    { id: 'c_sakuranbo', name: '【サクランボ御殿の覇者】', bad: false, theme: 'gold', score: 9, cond: '村山出身＋地元愛75以上＋年収520万以上' },
    { id: 'c_yamadai', name: '【地元最高峰・山大ブランド】', bad: false, theme: 'rainbow', score: 10, cond: '山形大または県保大へ進学＋偏差値62以上＋山形在住' },
    { id: 'c_height_king', name: '【圧巻のハイスペック身長】', bad: false, theme: 'gold', score: 8, cond: '身長180cm以上＋コミュ力70以上' },
    { id: 'c_onsen_master', name: '【山形の湯けむり無双】', bad: false, theme: 'snow', score: 8, cond: '心の余裕75以上＋地元愛70以上' },
    { id: 'c_perfect_body', name: '【35歳・彫刻ボディ仕上げ】', bad: false, theme: 'rainbow', score: 9, cond: '34歳でUR仕上げ＋身長175cm以上＋心の余裕65以上' },
    { id: 'c_tokyo_ace', name: '【大都会エリート凱旋】', bad: false, theme: 'rainbow', score: 11, cond: '県外在住＋年収700万以上＋心の余裕55以上' },
    { id: 'c_love_home', name: '【理想のマイホーム家庭】', bad: false, theme: 'gold', score: 9, cond: '既婚＋マイホーム所有＋心の余裕70以上' },
    { id: 'c_gourmet', name: '【山形麺活のカリスマ】', bad: false, theme: 'gold', score: 8, cond: '麺活覚醒＋コミュ力72以上＋地元愛72以上' },
    { id: 'c_zankure', name: '【残クレの末路】', bad: true, theme: 'danger', score: -12, cond: '年収480万以下＋残クレ地獄＋(奨学金あり or 心の余裕40以下)' },
    { id: 'c_tokyo', name: '【東京消耗戦】', bad: true, theme: 'danger', score: -12, cond: '県外残留＋年収550万以上＋心の余裕35以下＋メタボ/過労・ブラック' },
    { id: 'c_wall', name: '【除雪車の壁に折れた男】', bad: true, theme: 'danger', score: -12, cond: '豪雪エリア(置賜/最上/庄内)在住＋心の余裕35以下＋雪装備なし' },
    { id: 'c_metabo_debt', name: '【奨学金＆メタボの現実】', bad: true, theme: 'danger', score: -10, cond: '奨学金あり＋34歳メタボ/むくみ＋年収450万以下' }
  ];

  const ZUKAN_TITLES = [
    { id: 't_perfect', name: '完全勝利：雪国を制した伝説の35歳', desc: '35歳同窓会で完全勝利を達成' },
    { id: 't_win', name: '勝利：余裕あふれる地元勝ち組', desc: '35歳同窓会で勝利を達成' },
    { id: 't_draw', name: '引き分け：堅実な山形スタンダード', desc: '35歳同窓会で引き分け' },
    { id: 't_lose', name: '惨敗：二次会に行けず即帰宅', desc: '35歳同窓会で惨敗を経験' },
    { id: 't_top_hs', name: '名門進学校のエース', desc: 'エリアトップ高校に合格' },
    { id: 't_hs_pro', name: '高卒4年先行の現実主義者', desc: '高卒地元就職ルートを選択' },
    { id: 't_whiteout', name: '地吹雪からの奇跡生還', desc: 'ホワイトアウト逆転フリーズを発動' },
    { id: 't_ramen', name: '麺活マスター（消費量日本一）', desc: '山形ラーメンイベントを経験' },
    { id: 't_osuso', name: 'つや姫30kgの恩恵', desc: '実家のおすそ分け覚醒を引く' },
    { id: 't_nijikai_up', name: '二次会・繁華街の大逆転劇', desc: '二次会ギャンブルでランク昇格' },
    { id: 't_nijikai_dn', name: '二次会・黒歴史暴露の悲劇', desc: '二次会ギャンブルでランク転落' },
    { id: 't_tall', name: '180cm超えのモデル体型', desc: '最終身長180cm以上を達成' },
    { id: 't_rich', name: '年収600万プレイヤー', desc: '35歳推定年収600万円以上を達成' },
    { id: 't_bachelor', name: '自由を謳歌する独身貴族', desc: '独身貴族ルートを引く' }
  ];

  const STEPS = [
    { id: 'birth0', age: 0, short: '誕生', label: '0歳・山形に生まれる', cutin: false, hb: false, orb: 'gold' },
    { id: 'elem10', age: 10, short: '小学生', label: '10歳・放課後の記憶', cutin: false, hb: false, orb: 'blue' },
    { id: 'mid14', age: 14, short: '中学生', label: '14歳・部活と成長期', cutin: false, hb: false, orb: 'blue' },
    { id: 'exam15', age: 15, short: '高校受験', label: '15歳・高校受験とライバル', cutin: true, hb: true, orb: 'red' },
    { id: 'hs17', age: 17, short: '高校生活', label: '17歳・青春と芋煮会', cutin: false, hb: false, orb: 'blue' },
    { id: 'route18', age: 18, short: '進路決定', label: '18歳・運命の進路選択', cutin: false, hb: false, orb: 'gold', choice: 'route18' },
    { id: 'life20', age: 20, short: '二十歳', label: '20歳・成人と山形の日常', cutin: false, hb: false, orb: 'blue' },
    { id: 'job22', age: 22, short: '初内定', label: '22歳・運命の初内定', cutin: true, hb: true, orb: 'red' },
    { id: 'work22', age: 22, short: '職場の現実', label: '22歳・配属先と職場のリアル', cutin: false, hb: true, orb: 'rainbow' },
    { id: 'career27', age: 27, short: 'キャリア', label: '27歳・キャリアの分岐点', cutin: false, hb: false, orb: 'gold', choice: 'career27' },
    { id: 'love27', age: 27, short: '結婚査定', label: '27歳・結婚か、自由か', cutin: true, hb: true, orb: 'red' },
    { id: 'winter30', age: 30, short: '冬の洗礼', label: '30歳・山形の冬と実家便', cutin: false, hb: false, orb: 'blue' },
    { id: 'equip32', age: 32, short: '住まいと車', label: '32歳・マイホームと愛車', cutin: true, hb: true, orb: 'rainbow' },
    { id: 'prep34', age: 34, short: '直前仕上げ', label: '34歳・同窓会前夜の仕上げ', cutin: false, hb: false, orb: 'gold' }
  ];

  // 重み付き抽選ヘルパー
  function pickWeighted(list) {
    const total = list.reduce((s, it) => s + (it.w || 1), 0);
    let r = Math.random() * total;
    for (const it of list) {
      r -= (it.w || 1);
      if (r <= 0) return it;
    }
    return list[list.length - 1];
  }

  // パラメータ値から緩やかな抽選補正(-0.25から+0.45)を算出
  function statFactor(val, base, span) {
    const raw = (val - base) / span;
    return Math.max(-0.25, Math.min(0.45, raw * 0.35));
  }

  // 全ステータスの総合底上げ微補正（どの能力を伸ばしても全イベントの引きやすさにプラスに働く）
  function allStatBoost(state, age = 22) {
    const hBase = age <= 10 ? 51.5 : age <= 14 ? 134 : 170;
    const hSpan = age <= 10 ? 4 : 14;
    const parts = [
      statFactor(state.height, hBase, hSpan),
      statFactor(state.study, 53, 12),
      statFactor(state.comm, 56, 16),
      statFactor(state.local, 58, 18),
      statFactor(state.qol, 56, 18)
    ];
    if (age >= 22 && state.income > 0) parts.push(statFactor(state.income, 450, 160));
    const avg = parts.reduce((s, v) => s + v, 0) / parts.length;
    return Math.max(-0.12, Math.min(0.16, avg * 0.45));
  }

  function pickOutcome(list, state, bonus = 0) {
    // やり直し直後は前回と同一タイトル・同一装備/職種の結果を除外して必ず別の結果へ
    let pool = list;
    if (state.justRetried && state.lastOutcomeTitle && list.length > 1) {
      const filtered = list.filter((it) => {
        const key = it.title || it.name || '';
        return !key || !state.lastOutcomeTitle.includes(key);
      });
      if (filtered.length > 0) pool = filtered;
    }

    const totalBoost = bonus + (state.orbBoost ? 0.32 : 0);
    const hasKiai = !!state.kiaiActive;
    const hasRevenge = !!state.revengeActive;
    if (Math.abs(totalBoost) < 0.01 && !hasKiai && !hasRevenge) return pickWeighted(pool);

    const adjusted = pool.map((it) => {
      let mult = 1;
      if (it.rar === 'UR') mult = 1 + totalBoost * 0.9;
      else if (it.rar === 'SSR') mult = 1 + totalBoost * 0.65;
      else if (it.rar === 'BAD') mult = 1 - totalBoost * 0.55;
      else if (it.rar === 'N') mult = 1 - totalBoost * 0.25;

      // 逆襲の山形魂（ピンチからの反発：UR/SSR大幅UP・BAD/N大幅DOWN）
      if (hasRevenge) {
        if (it.rar === 'UR') mult *= 1.65;
        else if (it.rar === 'SSR') mult *= 1.5;
        else if (it.rar === 'BAD') mult *= 0.4;
        else if (it.rar === 'N') mult *= 0.5;
      }

      // 1回限りの「気合の一撃」（ハイリスク・ハイリターン：UR/SSR激増、BAD/Nも増加、R減少）
      if (hasKiai) {
        if (it.rar === 'UR') mult *= 2.35;
        else if (it.rar === 'SSR') mult *= 1.75;
        else if (it.rar === 'BAD') mult *= 2.15;
        else if (it.rar === 'N') mult *= 1.35;
        else if (it.rar === 'R') mult *= 0.55;
      }

      return { ...it, w: Math.max(0.4, (it.w || 1) * Math.max(0.25, mult)) };
    });
    return pickWeighted(adjusted);
  }

  // 全14回転のイベント解決（全6パラメータ連動＋やり直し再抽選保証）
  function resolveStepOutcome(stepId, state, unlockZukan) {
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const rand = (n) => Math.floor(Math.random() * n);
    const pick = (list, bonus = 0) => pickOutcome(list, state, bonus);
    const a = state.area;

    switch (stepId) {
      case 'birth0': {
        const area = pickWeighted(Object.values(AREAS));
        state.area = area;
        const fam = pick([
          { w: 3, rar: 'UR', title: `${area.full}の優良農園・地主の家に誕生！`, desc: `「蔵も田んぼも全部お前の代まで守るからな」...産声と同時に${area.imoni}の湯気が香る、恵まれたスタート！`, d: { height: 3.0, study: 3, comm: 4, local: 8, qol: 6 } },
          { w: 3, rar: 'UR', title: `${area.full}の佐藤錦・特秀品サクランボ御殿に誕生！`, desc: '桐箱入りの宝石のような実りに囲まれて育つ超エリート幼少期！親戚じゅうが祝福に駆けつける！', d: { height: 2.5, study: 4, comm: 5, local: 8, qol: 6 } },
          { w: 8, rar: 'SSR', title: `${area.full}の老舗商店・愛され家庭に誕生！`, desc: '「おっ、跡取りが産まれたな！」と商店街じゅうから祝福の声。人脈と地元愛に恵まれた温かいスタート！', d: { height: 2.0, study: 2, comm: 5, local: 7, qol: 4 } },
          { w: 8, rar: 'SSR', title: `${area.full}の老舗温泉旅館の跡取り候補に誕生！`, desc: '生まれた瞬間から源泉かけ流しの湯けむりの中。おもてなし精神と愛嬌が自然と身についていく！', d: { height: 2.0, study: 2, comm: 6, local: 7, qol: 4 } },
          { w: 20, rar: 'R', title: `${area.full}の温かい共働き家庭に誕生！`, desc: '玄関には軽自動車とミニバンが2台。「大きくなれよ」と笑う両親のもと、等身大の山形ライフが始まる。', d: { height: 0.5, study: 0, comm: 2, local: 5, qol: 2 } },
          { w: 17, rar: 'R', title: `${area.full}の公務員パパと堅実ママの家庭に誕生`, desc: 'ルールと礼儀にちょっと厳しいが安心感は抜群。リビングには常に地元新聞が置かれている。', d: { height: 0.5, study: 2, comm: 1, local: 4, qol: 2 } },
          { w: 17, rar: 'R', title: `${area.full}の三世代同居・漬物が絶品の家に誕生`, desc: 'じいちゃんばあちゃんの愛情と自家製ナス漬けを浴びて育つ。方言のネイティブ度だけ異常に高い！', d: { height: 1.0, study: -1, comm: 3, local: 7, qol: 2 } },
          { w: 9, rar: 'N', title: `${area.full}の豪雪地帯・大家族に誕生！`, desc: '冬は朝5時の除雪車の轟音が目覚まし代わり。「雪に負けんなよ！」と鍛えられるタフな幼少期。', d: { height: 1.5, study: -1, comm: 4, local: 8, qol: -4 } },
          { w: 8, rar: 'N', title: `${area.full}の坂の上の古民家・雪かき毎日スタート`, desc: '冬の朝は家族総出でスコップ片手に雪との戦い。体力はついたが、暖かい南国に憧れる日々。', d: { height: 1.5, study: 0, comm: 2, local: 6, qol: -4 } },
          { w: 7, rar: 'N', title: `${area.full}の山あい・コンビニまで車で25分の家に誕生`, desc: '夜は星が降るほど綺麗だが、遊びに行くのも一苦労。だが静かな環境で集中力だけは育まれた。', d: { height: 0.5, study: 1, comm: -2, local: 7, qol: -3 } }
        ]);
        const d = { ...fam.d };
        Object.entries(area.bonus).forEach(([k, v]) => { d[k] = (d[k] || 0) + v; });
        return { rar: fam.rar, title: fam.title, desc: fam.desc, deltas: d };
      }
      case 'elem10': {
        // 0歳で確定した全5ステータスが10歳の引きやすさに連動
        const b = statFactor(state.study, 51, 6) * 0.28
          + statFactor(state.comm, 53, 8) * 0.24
          + statFactor(state.qol, 52, 8) * 0.24
          + statFactor(state.local, 56, 10) * 0.12
          + statFactor(state.height, 51.5, 4) * 0.12;
        const ev = pick([
          { w: 3, rar: 'UR', title: '神童覚醒！学力＆体力テストWトップ', desc: '「あの子、本当に同じ小学生なの！？」職員室でも噂になる圧倒的ポテンシャル！身長も学力も頭ひとつ抜け出す！', d: { height: 87.5, study: 10, comm: 7, qol: 5 } },
          { w: 2, rar: 'UR', title: '蔵王スキー教室で伝説の滑り！全校の英雄に', desc: 'インストラクターすら絶句する神ターンを披露！クラス中の人気者になり、運動神経も身長も爆発成長！', d: { height: 88.0, study: 8, comm: 9, local: 6, qol: 5 } },
          { w: 8, rar: 'SSR', title: 'ミニバス＆塾通いで文武両道覚醒！', desc: '「あいつ足も速いしテストも100点かよ！」クラスの中心で脚光を浴び、身長もグングン伸びる。', d: { height: 85.5, study: 7, comm: 5, qol: 3 } },
          { w: 8, rar: 'SSR', title: '夏休みの自由研究で県知事賞を獲る天才児！', desc: '地元の川と昆虫を徹底調査した力作が新聞に掲載！親戚からお小遣いが殺到し自信がみなぎる！', d: { height: 84.5, study: 8, comm: 4, local: 6, qol: 4 } },
          { w: 19, rar: 'R', title: '放課後は田んぼ道でチャリ爆走の日々', desc: '夕焼けの畦道を立ち漕ぎで駆け抜ける毎日。「また明日な！」と叫んだ声がいまも耳に残る。', d: { height: 82.0, study: 1, comm: 3, local: 5, qol: 2 } },
          { w: 17, rar: 'R', title: '夏はベニバナ、冬はスキー授業！体育だけ無双', desc: '山形ならではの行事と雪国体育で基礎体力バッチリ！勉強はそこそこだが元気だけは誰にも負けない。', d: { height: 83.5, study: 0, comm: 4, local: 5, qol: 2 } },
          { w: 17, rar: 'R', title: '地元スポ少で汗だく＆帰りに玉こんにゃく', desc: '土日は親の車出しで遠征三昧。帰りに頬張る熱々の玉こんにゃくが最高のご褒美だった。', d: { height: 82.5, study: 1, comm: 5, local: 5, qol: 1 } },
          { w: 10, rar: 'N', title: 'こたつとゲームに籠もるインドア小学生', desc: '外は吹雪、中はこたつとみかん。「たまには外で遊べ」と言われつつ、知識だけは妙に増えていく。', d: { height: 79.0, study: 4, comm: -4, qol: 0 } },
          { w: 8, rar: 'N', title: '虫取りと川遊びに全振り！8月31日に泣く', desc: 'ドリルが真っ白なまま夏休み最終日へ突入...だが自然の中で培った度胸と愛嬌は残った。', d: { height: 81.0, study: -2, comm: 3, local: 6, qol: -1 } },
          { w: 8, rar: 'N', title: '給食の山形牛カレーの日だけ異常に元気になる', desc: '普段はおとなしいのに、ご当地給食の日だけおかわりジャンケンで鬼の強さを発揮する謎の小学生。', d: { height: 80.5, study: 1, comm: 0, local: 4, qol: 1 } }
        ], b);
        return { rar: ev.rar, title: ev.title, desc: ev.desc, deltas: ev.d };
      }
      case 'mid14': {
        // 身長・コミュ力（主軸）＋全ステータス総合底上げ
        const b = statFactor(state.height, 134, 10) * 0.5 + statFactor(state.comm, 54, 15) * 0.35 + allStatBoost(state, 14);
        const ev = pick([
          { w: 3, rar: 'UR', title: '成長期爆発！部活キャプテンで県大会へ', desc: 'ひと夏でユニフォームがつんつるてんに。「あいつ頼りになるな」と後輩からも慕われ、地元で一目置かれる存在に！', d: { height: 32.0, study: 5, comm: 8, qol: 3 } },
          { w: 2, rar: 'UR', title: '蔵王の樹氷の前で謎の覚醒！全能力が限界突破', desc: '吹雪の中でふと悟りを開いた瞬間、なぜか勉強も運動もスッと頭に入る覚醒状態へ！同級生も驚愕！', d: { height: 31.0, study: 7, comm: 6, local: 7, qol: 4 } },
          { w: 8, rar: 'SSR', title: '地区大会で大活躍＆クラスのムードメーカー！', desc: '「お前がいれば安心だな！」仲間からの信頼と自信がグッと高まり、青春が輝き始める！', d: { height: 29.5, study: 3, comm: 6, qol: 2 } },
          { w: 8, rar: 'SSR', title: '吹奏楽・駅伝の県代表で地元紙に掲載！', desc: '「おっ、新聞に載ってたな！」近所じゅうから声をかけられ、誇らしさで背筋がピンと伸びる！', d: { height: 28.5, study: 5, comm: 5, local: 6, qol: 3 } },
          { w: 18, rar: 'R', title: '部活帰りの買い食いとテスト前の焦り', desc: '「今回の数学ヤバくね？」と笑い合いながらコンビニ前で日が暮れる。王道の青春を駆け抜ける。', d: { height: 27.5, study: 0, comm: 3, qol: 0 } },
          { w: 17, rar: 'R', title: '真冬のチャリ通学で吹雪に耐え抜きフィジカル強化', desc: '向かい風と雪まみれの通学路を毎日突破！気づけば足腰とメンタルが鋼のように鍛えられていた。', d: { height: 29.0, study: 0, comm: 2, local: 4, qol: -1 } },
          { w: 16, rar: 'R', title: '体育祭の応援団で喉が枯れるまで叫んだ青春', desc: '衣装づくりから本番の演舞まで全力投球！クラスの結束が深まり、忘れられない思い出になる。', d: { height: 27.0, study: 1, comm: 5, local: 3, qol: 1 } },
          { w: 10, rar: 'N', title: '思春期の伸び悩み＆テスト赤点危機', desc: '返ってきた答案をそっと鞄の奥へ押し込む。「なんであいつらばっか上手くいくんだよ...」と唇を噛む夜。', d: { height: 23.5, study: -5, comm: -4, qol: -6 } },
          { w: 9, rar: 'N', title: '中二病がこじれて黒歴史ノートを量産する夜', desc: '「俺の右目が疼く...」深夜の自室で独自設定を書き連ねた結果、成績は落ちたが想像力は広がった。', d: { height: 25.0, study: -3, comm: -3, qol: -3 } },
          { w: 9, rar: 'N', title: 'スマホ没収＆期末テスト前の絶望徹夜', desc: '親にスマホを取り上げられ泣く泣く机に向かう。睡眠不足でフラフラだが、なんとか赤点だけは回避した。', d: { height: 24.5, study: -1, comm: -2, qol: -5 } }
        ], b);
        return { rar: ev.rar, title: ev.title, desc: ev.desc, deltas: ev.d };
      }
      case 'exam15': {
        // 学力（主軸）＋全ステータス総合メンタル補正＋本番の揺らぎ
        const [tTop, tHigh, tMid] = a.th;
        const examSwing = state.justRetried ? (3 + rand(3)) : (rand(4) - 1);
        const mentalAdj = Math.round(allStatBoost(state, 15) * 8);
        const effStudy = state.study + examSwing + mentalAdj;
        let tier = 'base', rar = 'N', d = { height: 7.5, study: -1, qol: -2 };
        if (effStudy >= tTop) { tier = 'top'; rar = 'UR'; d = { height: 8.5, study: 4, comm: 4, qol: 4 }; unlockZukan('t_top_hs'); }
        else if (effStudy >= tHigh) { tier = 'high'; rar = 'SSR'; d = { height: 8.0, study: 2, comm: 3, qol: 2 }; }
        else if (effStudy >= tMid) { tier = 'mid'; rar = 'R'; d = { height: 7.5, study: 0, comm: 2, qol: 0 }; }
        const list = a.schools[tier];
        state.highSchool = list[rand(list.length)];
        const retryNote = state.justRetried ? '（やり直しの集中力で本番力が炸裂！）' : '';
        return {
          rar,
          title: `${state.highSchool} 合格！！`,
          desc: `合格発表の掲示板の前で拳を握る。${retryNote}ここから35歳・霞城セントラル24階を目指す青春が本格的に始まる！！`,
          deltas: d
        };
      }
      case 'hs17': {
        // 身長・コミュ力・地元愛（主軸）＋全ステータス総合底上げ
        const b = statFactor(state.height, 168, 12) * 0.35 + statFactor(state.comm, 58, 16) * 0.35 + statFactor(state.local, 58, 16) * 0.2 + allStatBoost(state, 17);
        const ev = pick([
          { w: 3, rar: 'UR', title: '文化祭の伝説＆模試A判定の無双モード！', desc: '青春も勉強もぜんぶトップクラス。「あいつ、高校生活すべて勝ち取ってるよな...」と羨望の眼差し！', d: { height: 5.5, study: 6, comm: 8, local: 6, qol: 4 } },
          { w: 2, rar: 'UR', title: 'モンテディオ山形の奇跡のゴールを目撃し勝負運カンスト！', desc: 'NDソフトスタジアムで劇的勝利に熱狂！「俺の人生も逆転できる！」と胸に炎が灯り全能力が覚醒！', d: { height: 5.0, study: 5, comm: 9, local: 9, qol: 5 } },
          { w: 6, rar: 'SSR', title: `河川敷の${a.imoni}で神仕切り＆青春満喫`, desc: '「この味付け、マジで店出せるぞ！」薪の火加減まで完璧に捌き、クラスの記憶に刻まれる最高の秋。', d: { height: 5.0, study: 4, comm: 7, local: 7, qol: 3 } },
          { w: 5, rar: 'SSR', title: '花笠まつりのセンターで踊り狂いスカウト殺到！', desc: '「ヤッショ、マカショ！」キレッキレの笠さばきがSNSでバズり、学校の有名人に一気に躍り出る！', d: { height: 4.5, study: 3, comm: 9, local: 8, qol: 4 } },
          { w: 5, rar: 'SSR', title: '定期テスト学年一桁＆憧れの相手と急接近！', desc: '放課後の図書室で一緒に勉強したあの日。「教えてくれてありがとう！」の一言でモチベが天井突破！', d: { height: 4.0, study: 6, comm: 6, local: 3, qol: 4 } },
          { w: 18, rar: 'R', title: '部活引退、模試判定と免許意識の夏', desc: '「卒業したらすぐ車校行こうな」と語り合いつつ、机の上の参考書と静かに向き合う日々。', d: { height: 3.5, study: 1, comm: 2, qol: -2 } },
          { w: 17, rar: 'R', title: '放課後の駅ビル＆ファミレスで進路を語り合う日々', desc: 'ドリンクバーで3時間粘りながら「東京行く？山形残る？」と未来を語り合った青春の1ページ。', d: { height: 3.5, study: 2, comm: 4, local: 3, qol: 0 } },
          { w: 17, rar: 'R', title: '最後の大会で涙の引退！仲間と焼肉食べ放題', desc: '悔しさも達成感も全部カルビと一緒に飲み込んだ夜。一生付き合える仲間との絆が深まった。', d: { height: 4.0, study: 0, comm: 5, local: 4, qol: 1 } },
          { w: 14, rar: 'N', title: '進路迷子＆バイトと遊びに全振り', desc: '「まあ何とかなるっしょ！」と深夜までカラオケ。成績は落ちたが、世渡りの勘だけは少し磨かれた。', d: { height: 2.5, study: -5, comm: 4, qol: 0 } },
          { w: 13, rar: 'N', title: '模試E判定から現実逃避、夜な夜なラーメン屋巡り', desc: '「まずは腹ごしらえだ...」と背脂をすすり続けた結果、偏差値は下がったがラーメンの知識だけはプロ級に。', d: { height: 3.0, study: -4, comm: 2, local: 5, qol: -1 } }
        ], b);
        return { rar: ev.rar, title: ev.title, desc: ev.desc, deltas: ev.d };
      }
      case 'route18': {
        if (state.pendingChoice === 'hs') {
          state.hsBonus = true; state.scholarship = false; state.residence = 'yamagata';
          unlockZukan('t_hs_pro');
          const b = statFactor(state.study, 50, 12) * 0.45 + statFactor(state.comm, 55, 16) * 0.45 + allStatBoost(state, 18);
          const hsEv = pick([
            { w: 7, rar: 'UR', title: '高卒・地元超優良企業へ学校推薦で一発合格！！', desc: '「枠1名の超人気企業に即決！？」18歳からボーナス満額＆奨学金ゼロで最強のスタートダッシュ！', d: { income: 235, local: 7, qol: 3 } },
            { w: 23, rar: 'SSR', title: '高卒・地元就職ルート確定！（奨学金ゼロ）', desc: '「大卒が初任給をもらう頃、俺はもう4年目のベテランだ。」18歳で即マイカー納車＆貯金スタート！', d: { income: 210, local: 6, qol: 0 } },
            { w: 70, rar: 'R', title: '高卒・現場叩き上げ就職！18歳から自力で稼ぐ', desc: '朝は早いが手取りはしっかり。同級生より4年早く社会のリアルに飛び込む！', d: { income: 195, local: 5, qol: -2 } }
          ], b);
          return { rar: hsEv.rar, title: hsEv.title, desc: hsEv.desc, deltas: hsEv.d };
        }
        if (state.pendingChoice === 'out') {
          state.residence = Math.random() < 0.48 ? 'sendai' : 'tokyo';
          const city = state.residence === 'tokyo' ? '東京' : '仙台';
          const b = statFactor(state.study, 55, 10) * 0.7 + statFactor(state.comm, 58, 18) * 0.2 + allStatBoost(state, 18);
          const ev = pick([
            { w: 3, rar: 'UR', sch: false, title: '東北大・東京の難関国立大へ現役合格！！', desc: '「県外の難関大に現役合格！？」親戚じゅうから祝儀が飛び交い、仕送りあり＆奨学金ゼロで堂々の旅立ち！', d: { study: 7, comm: 5, local: -5, qol: 3 } },
            { w: 3, rar: 'UR', sch: false, title: '東京の超名門私大へ特待生合格！！', desc: '学費免除の特待枠を勝ち取る快挙！山形新幹線のグリーン車で都会へ乗り込む最強エリート！', d: { study: 6, comm: 7, local: -5, qol: 4 } },
            { w: 8, rar: 'SSR', sch: false, title: `${city}の有名大学へ進学決定！（奨学金ゼロ）`, desc: '新幹線ホームで両親に手を振る。「絶対ビッグになって帰ってくるからな！」親の仕送りありで勉強も遊びも全力投球！', d: { study: 5, comm: 6, local: -6, qol: 2 } },
            { w: 8, rar: 'SSR', sch: false, title: `${city}の国際・情報系人気大学へ進学！（仕送りあり）`, desc: '最先端キャンパスで人脈とスキルを一気に広げるチャンス！新しい都会生活に胸が高鳴る！', d: { study: 5, comm: 7, local: -6, qol: 2 } },
            { w: 26, rar: 'R', sch: true, title: `${city}の大学へ進学決定！（奨学金あり）`, desc: '新幹線ホームで胸を張る。「奨学金は背負うけど、都会で絶対チャンスを掴む！」期待と不安の新生活が始まる。', d: { study: 3, comm: 5, local: -6, qol: -3 } },
            { w: 22, rar: 'R', sch: true, title: `${city}の私大へ進学＆即バイト掛け持ちスタート`, desc: '仕送りに頼らず自分の力で都会を生き抜く決意。大変だが確実に社会経験が積み上がる！', d: { study: 2, comm: 6, local: -5, qol: -3 } },
            { w: 16, rar: 'N', sch: true, title: `${city}の私立大へ奨学金フルローンで進学`, desc: '家賃と奨学金の返済予定表に胃がキリキリ...バイト漬けの日々だが、都会を生き抜くタフさだけは鍛えられた。', d: { study: 1, comm: 4, local: -7, qol: -6 } },
            { w: 14, rar: 'N', sch: true, title: `${city}の専門学校へ奨学金で上京！夢追いルート`, desc: '「ビッグになって帰る！」と意気込むも、初月から家賃と光熱費のリアルに直面する。', d: { study: 0, comm: 5, local: -6, qol: -5 } }
          ], b);
          state.scholarship = ev.sch;
          return { rar: ev.rar, title: ev.title, desc: ev.desc, deltas: ev.d };
        }
        // 山形から進学：地元感覚のレアリティで学力・地元愛連動抽選（リアル分布）
        state.residence = 'yamagata';
        const b = statFactor(state.study, 54, 10) * 0.65 + statFactor(state.local, 58, 18) * 0.25 + allStatBoost(state, 18);
        const ev = pick([
          { w: 4, rar: 'UR', sch: false, yamadai: true, title: '山形大学（国立） 合格！！', desc: '「山大受かったの！？親戚じゅうに電話すっぞ！」地元最高峰の国立大に実家通い＆奨学金ゼロで進学する圧倒的エリートコース！', d: { study: 6, comm: 3, local: 7, qol: 5 } },
          { w: 2, rar: 'UR', sch: false, yamadai: true, title: '山形大学・看板学部へ首席クラス合格！！', desc: '「地元の星だべ！」と新聞沙汰レベルの快挙！実家通い＆奨学金ゼロで文句なしの最強スタート！', d: { study: 7, comm: 4, local: 7, qol: 5 } },
          { w: 14, rar: 'SSR', sch: false, yamadai: true, title: '山形県立保健医療大学 合格！！', desc: '「県保大！？国家資格で将来安泰だべ！」県内屈指の高倍率を突破し、実家通い＆奨学金ゼロで盤石の地元勝ち組ルートへ！', d: { study: 5, comm: 4, local: 7, qol: 4 } },
          { w: 14, rar: 'R', sch: false, title: '東北芸術工科大学（芸工大）へ進学！', desc: '蔵王を望むスタイリッシュなキャンパスでデザインと感性を磨く日々。「山形で一番おしゃれな学生生活だ...！」', d: { study: 2, comm: 6, local: 5, qol: 3 } },
          { w: 14, rar: 'R', sch: false, title: '東北公益文科大学・東北文教大学へ進学！', desc: '地元密着のキャンパスで資格と人脈を着実に積み上げる堅実ルート。実家通いで出費も少なく心の余裕たっぷり！', d: { study: 2, comm: 4, local: 6, qol: 2 } },
          { w: 13, rar: 'R', sch: false, title: '自宅から仙台の私立大学へ通学！', desc: '毎朝、仙山線や高速バスで県境を越えるガッツ通学！家賃ゼロで仙台の都会の空気も吸収するハイブリッド進学！', d: { study: 2, comm: 5, local: 2, qol: 0 } },
          { w: 11, rar: 'R', sch: false, title: '米沢栄養大・県内短大へ実家通い進学！', desc: '2年から4年で着実に資格を狙う堅実ルート。学費も抑えて地元でしっかり基盤を作る！', d: { study: 2, comm: 4, local: 6, qol: 2 } },
          { w: 14, rar: 'N', sch: true, title: '山形美容専門学校へ奨学金で進学！', desc: '奨学金を借りながら国家試験とトレンド技術を猛特訓！手先の器用さとトーク力を武器に現場デビューを目指す！', d: { study: -1, comm: 6, local: 4, qol: -3 } },
          { w: 14, rar: 'N', sch: true, title: '県内私大・専門学校へ奨学金で進学', desc: '奨学金を背負ってのキャンパスライフ。バイトと課題に追われながらも、地元で一歩ずつ未来を切り拓く！', d: { study: 0, comm: 3, local: 4, qol: -4 } }
        ], b);
        state.scholarship = ev.sch;
        if (ev.yamadai) state.isYamadai = true;
        return { rar: ev.rar, title: ev.title, desc: ev.desc, deltas: ev.d };
      }
      case 'life20': {
        // 地元愛（主軸）＋全ステータス総合底上げ
        const b = statFactor(state.local, 60, 18) * 0.8 + allStatBoost(state, 20);
        const isOut = state.residence !== 'yamagata';
        if (state.hsBonus) {
          const hsEv = pick([
            { w: 5, rar: 'UR', title: '高卒2年目・難関国家資格を一発取得＆特別昇給！', desc: '「20歳でもうこの資格取ったのかよ！」職場の評価が爆上がりし、同世代をぶっちぎる！', d: { income: 55, comm: 5, qol: 5 } },
            { w: 15, rar: 'SSR', title: `高卒社会人2年目・${a.mall}で週末デート＆マイカー満喫`, desc: '同級生がバイトのシフトに追われる中、自分の車のキーを回して駐車場へ。「早めに出て正解だったな。」', d: { income: 40, comm: 5, qol: 3 } },
            { w: 28, rar: 'R', title: '高卒社会人2年目・現場の仕事を覚え昇給！', desc: '先輩に鍛えられつつ着実にスキルを習得。毎月の貯金通帳を見るのが密かな楽しみになる。', d: { income: 25, comm: 3, local: 3, qol: 0 } },
            { w: 24, rar: 'R', title: '成人式でスーツ＆愛車デビュー！同級生と乾杯', desc: '「もう車買ったの！？」と驚かれる優越感。地元の仲間と朝まで語り合った最高の夜。', d: { income: 20, comm: 5, local: 5, qol: 1 } },
            { w: 15, rar: 'N', title: '高卒社会人2年目・現場の厳しさと休日出勤', desc: '「大学生の同級生、楽しそうだな...」スマホを閉じて作業着を洗う夜。だが踏ん張りが確実に力になる。', d: { income: 15, comm: 1, qol: -5 } },
            { w: 13, rar: 'N', title: '愛車の初車検＆スタッドレス購入で貯金が大打撃', desc: '「車維持すんのってこんな金かかるのかよ...！」雪国社会人の洗礼を20歳で早くも浴びる。', d: { income: 5, comm: 2, local: 3, qol: -4 } }
          ], b);
          return { rar: hsEv.rar, title: hsEv.title, desc: hsEv.desc, deltas: hsEv.d };
        }
        const ev = isOut
          ? pick([
              { w: 5, rar: 'UR', title: '都会のインターンで大抜擢＆山形愛トークがバズる！', desc: '「山形出身？面白いね！」素朴さとガッツが逆に都会でウケまくり、就活の強力パイプをゲット！', d: { study: 4, comm: 8, local: 5, qol: 4 } },
              { w: 12, rar: 'SSR', ramen: true, title: '都会で山形ラーメンの名店を発見！', desc: 'ひと口すすった瞬間、夏の山形が脳裏に蘇る。「やっぱこれだよな...！」ホームシックが完全回復！', d: { qol: 3, local: 6, comm: 3 } },
              { w: 8, rar: 'SSR', title: '都会のサークル＆人脈作りで垢抜け大成功！', desc: '「山形弁ちょっと抜けた？」洗練されたファッションとトーク力を手に入れ、自信がぐんぐん漲る！', d: { comm: 8, qol: 3, local: -1 } },
              { w: 32, rar: 'R', title: `お盆帰省で${a.mall}に寄ったら同級生と遭遇！`, desc: '「おっ、都会の垢抜けた顔になったな！」駐車場の広さと空のデカさに、思わず深呼吸がこぼれる。', d: { comm: 5, local: 3, qol: 0 } },
              { w: 23, rar: 'R', title: '深夜バス帰省で腰バキバキ、でも実家の飯は神', desc: '帰省代をケチって夜行バス。実家で食べたつや姫と味噌汁の美味さに思わず涙がこぼれた。', d: { local: 5, qol: 1, comm: 2 } },
              { w: 20, rar: 'N', title: '都会の満員電車＆バイト漬けでホームシック', desc: '「山形の広い空が恋しい...」狭い1Kでカップ麺をすすりながら、24階への野望だけは捨てずに耐える。', d: { qol: -4, local: 4, comm: 1 } }
            ], b)
          : pick([
              { w: 5, rar: 'UR', title: '地元ローカル番組の街頭インタビューで大バズり！', desc: '「あのコメント面白すぎ！」県内じゅうで話題になり、地元企業やサークルからスカウトが殺到する！', d: { comm: 9, local: 8, qol: 5 } },
              { w: 12, rar: 'SSR', ramen: true, title: 'ラーメン消費量日本一・休日の麺活覚醒！', desc: '「次は赤湯か、酒田か？」愛車で県内の名店をハシゴする至福の休日。地元を愛する心が燃え上がる。', d: { qol: 4, local: 7, comm: 4 } },
              { w: 8, rar: 'SSR', title: '冷やしラーメン＆玉こんにゃく聖地巡礼で人脈爆増！', desc: 'グルメ発信がバズって県内に仲間が急増！「山形のうまい店なら任せろ」と一目置かれる存在に！', d: { comm: 7, local: 7, qol: 4 } },
              { w: 30, rar: 'R', title: `週末の${a.mall}＆河川敷の${a.imoni}を満喫`, desc: '「山形は車があれば天国だな。」仲間と笑い合う時間が、何よりの財産になっていく。', d: { comm: 4, local: 5, qol: 2 } },
              { w: 22, rar: 'R', title: '教習所を一発卒業！念願のマイカーで蔵王ドライブ', desc: '初心者マークを貼ってエコーラインへ！山形県民としての真の自由を手に入れた瞬間だった。', d: { comm: 4, local: 5, qol: 2 } },
              { w: 12, rar: 'N', title: '行列ラーメン屋に2時間並んだのに目の前でスープ切れ', desc: '「本日の営業は終了しました」の札に膝から崩れ落ちる...だが次こそはとリベンジ魂に火がついた！', d: { local: 4, qol: -2, comm: 1 } },
              { w: 11, rar: 'N', title: '単位ギリギリ＆バイト代が全部ガソリン代に消える', desc: '「車社会、維持費エグいな...」通帳とにらめっこしながら、なんとかレポートを提出し切った。', d: { study: -1, qol: -3, local: 3 } }
            ], b);
        if (ev.ramen) { state.ramenRisk = true; unlockZukan('t_ramen'); }
        return { rar: ev.rar, title: ev.title, desc: ev.desc, deltas: ev.d };
      }
      case 'job22': {
        // 学力・コミュ力・地元愛（主軸）＋全ステータス総合底上げ
        const b = statFactor(state.study, 54, 12) * 0.45 + statFactor(state.comm, 60, 18) * 0.28 + statFactor(state.local, 60, 20) * 0.17 + allStatBoost(state, 22);
        const resolveName = (j) => ({
          ...j,
          name: j.name === '__CITY_HALL__' ? a.cityHall : j.name === '__BANK__' ? a.bank : j.name
        });
        if (state.hsBonus) {
          const job = resolveName(pick(JOBS_LOCAL, b));
          state.career = job;
          const up = pick([
            { w: 6, rar: 'UR', title: `社会人4年目・最年少主任へ大抜擢（${job.name}）`, desc: '「22歳で主任かよ！」大卒の新入社員が配属される横で、現場を仕切る頼れるエースへ昇り詰める！', d: { income: Math.max(95, job.base - state.income + 25), qol: 5, comm: 6 } },
            { w: 5, rar: 'UR', title: `社会人4年目・社長賞＆特別ボーナス獲得（${job.name}）`, desc: '大型案件をひとりで完遂！社内報の表紙を飾り、高卒キャリアの圧倒的な底力を見せつけた！', d: { income: Math.max(90, job.base - state.income + 20), qol: 6, local: 5 } },
            { w: 20, rar: 'SSR', title: `社会人4年目・中堅リーダーへ昇格（${job.name}）`, desc: '後輩の指導も任され、資格手当もバッチリ！大卒組より一歩先の貯金と信用を着実に積み上げる。', d: { income: Math.max(70, job.base - state.income + 5), qol: 3, comm: 4, local: 4 } },
            { w: 45, rar: 'R', title: `社会人4年目・堅実キャリア（${job.name}）`, desc: '派手さはないが安定感抜群。地元で腰を据えて働く基盤がしっかり固まっていく。', d: { income: Math.max(55, job.base - state.income), qol: 2, local: 4 } },
            { w: 12, rar: 'BAD', title: '社会人4年目・職場不和で無念の転職', desc: '「もう限界だ...」人間関係に疲れ果てて退職届を提出。一時的に収入が落ち込む。', d: { income: -30, qol: -14 } },
            { w: 12, rar: 'BAD', title: '社会人4年目・昇給ストップ＆サービス残業地獄', desc: '「大卒の同期の方が給料高いのか...」明細を見て唇を噛む。ここから巻き返してやる！', d: { income: -15, qol: -15 } }
          ], b);
          return { rar: up.rar, title: up.title, desc: up.desc, deltas: up.d };
        }
        const pool = state.residence === 'yamagata' ? JOBS_LOCAL : JOBS_OUT;
        const job = resolveName(pick(pool, b));
        state.career = job;
        const studyAdj = Math.round((state.study - 50) * 1.8);
        const startInc = clamp(job.base + studyAdj, 260, 780);
        return {
          rar: job.rar, title: `${job.name} に内定決定！！`,
          desc: job.rar === 'UR'
            ? '「内定おめでとう！」スマホの通知を見た瞬間、実家の居間でガッツポーズが炸裂した！'
            : job.rar === 'BAD'
              ? '「即戦力として期待してるよ」...やけに早すぎる内定に、ほんの少し胸騒ぎを覚えながらスーツに袖を通す。'
              : '真新しいスーツの襟を正し、22歳の社会人生活が幕を開ける。ここからの踏ん張りが35歳を決める！',
          deltas: { income: startInc - state.income, qol: job.qol, local: job.local }
        };
      }
      case 'work22': {
        // コミュ力・心の余裕（主軸）＋全ステータス総合底上げ
        const b = statFactor(state.comm, 60, 18) * 0.52 + statFactor(state.qol, 56, 18) * 0.36 + allStatBoost(state, 22);
        const ev = pick([
          { w: 4, rar: 'UR', wt: 'white', title: '超ホワイト神職場に配属！！', desc: '17時30分、定時チャイムと同時に上司が「お先！」と帰っていく。金曜夜はそのまま温泉へ直行。これが勝ち組の呼吸か...', d: { qol: 12, income: 30 } },
          { w: 3, rar: 'UR', wt: 'white', title: '神メンター上司と出会い1年目で新人MVP！', desc: '「お前の提案、すぐ採用だ！」才能を引き出してくれる最高の上司に恵まれ、収入も評価も爆伸び！', d: { qol: 10, income: 35, comm: 5 } },
          { w: 9, rar: 'SSR', wt: 'good', title: '優良職場（ワークライフ良好）', desc: '「無理すんなよ、有給ちゃんと取れな。」先輩の気遣いに救われ、休日も心からリフレッシュできる当たり環境！', d: { qol: 5, income: 15 } },
          { w: 9, rar: 'SSR', wt: 'good', title: '社食＆住宅手当が手厚すぎる隠れ優良部署！', desc: '昼飯はワンコインで山形米食べ放題、しかも家賃補助あり！手取り以上に貯金がモリモリ貯まる！', d: { qol: 6, income: 15, local: 3 } },
          { w: 23, rar: 'R', wt: 'normal', title: 'ごく普通の標準的な職場', desc: '繁忙期は少し残業もあるが、金曜の缶ビールが美味い。まあ、リアルな社会人ってこんなもんだ。', d: { qol: -2 } },
          { w: 18, rar: 'R', wt: 'normal', title: 'ちょい昭和気質だが居心地は悪くない職場', desc: '飲み会の酌マナーには少しうるさいが、困ったときは親身に助けてくれる人情派の先輩たち。', d: { qol: -1, comm: 3, local: 3 } },
          { w: 11, rar: 'BAD', wt: 'over', canWo: true, title: '慢性的な残業過多の部署...', desc: '気づけばオフィスの時計は22時。「これ明日朝イチね」のひと言に、じわじわと笑顔が消えていく。', d: { qol: -14, income: 10 } },
          { w: 9, rar: 'BAD', wt: 'over', canWo: true, title: '人手不足で新人なのに3人分の業務を丸投げ...', desc: '「気合で回してくれ！」と先輩が次々退職。経験値は増えたがメンタルがゴリゴリ削られる。', d: { qol: -15, income: 5 } },
          { w: 7, rar: 'BAD', wt: 'black', canWo: true, title: '完全ブラック職場に配属...！', desc: '鳴り止まない電話と飛んでくる怒号。帰りの車の中でハンドルを握ったまま、しばらく動けなくなった。', d: { qol: -24, income: -25 } },
          { w: 7, rar: 'BAD', wt: 'black', canWo: true, title: 'パワハラ気質の古株と毎日バチバチ消耗戦...', desc: '理不尽な説教と休日連絡の嵐。「こんなところで俺の人生終わらせねえ...！」と拳を握りしめる。', d: { qol: -22, income: -20 } }
        ], b);
        state.workType = ev.wt;
        return { rar: ev.rar, title: ev.title, desc: ev.desc, deltas: ev.d, canWhiteout: !!ev.canWo };
      }
      case 'career27': {
        // 心の余裕・学力・コミュ力＋全ステータス総合底上げが転職成功率に連動
        const ch = state.pendingChoice;
        const qBoost = statFactor(state.qol, 55, 20) * 0.2 + statFactor(state.study, 54, 15) * 0.18 + statFactor(state.comm, 60, 18) * 0.15 + allStatBoost(state, 27) * 0.5 + (state.justRetried ? 0.14 : 0);
        if (ch === 'uturn') {
          state.residence = 'yamagata';
          const uEv = pick([
            { w: 22, rar: 'UR', title: '県外スキルで好条件ヘッドハント凱旋！！', desc: '「都会の実績をぜひ山形で！」年収ダウン最小限＋管理職候補で地元へ堂々の凱旋！', d: { income: -35, local: 12, qol: 12, comm: 5 } },
            { w: 48, rar: 'SSR', title: '27歳・山形へUターン転職成功！', desc: '「都会の経験、うちで活かしてくれ！」満員電車に別れを告げ、澄んだ空気の地元へ凱旋！心の余裕が爆回復！', d: { income: -95, local: 12, qol: 10 } },
            { w: 30, rar: 'SSR', title: '山形在住＋フルリモート／仙台二拠点ワーク実現！', desc: '都会水準の給与をキープしつつ山形で暮らす最強ハイブリッド！通勤ストレスゼロの天国ライフ！', d: { income: -55, local: 10, qol: 11 } }
          ], qBoost);
          return { rar: uEv.rar, title: uEv.title, desc: uEv.desc, deltas: uEv.d };
        }
        if (ch === 'stay_out') {
          const prob = clamp((state.orbBoost ? 0.66 : 0.46) + qBoost, 0.25, 0.85);
          if (Math.random() < prob) {
            return Math.random() < 0.5
              ? { rar: 'UR', title: '県外残留・キャリアアップ転職大成功！', desc: '「ぜひこの条件で！」オファー面談の数字に目が眩む。都会で踏みとどまった意地が実を結んだ！', deltas: { income: 95, qol: -2 } }
              : { rar: 'UR', title: '都内プロジェクト大成功でスピード昇進！！', desc: '大型案件のリーダーとして評価爆上がり！年収も人脈も一気に東京トップクラスへ駆け上がる！', deltas: { income: 85, comm: 6, qol: 1 } };
          }
          return Math.random() < 0.5
            ? { rar: 'N', title: '県外残留・激務の消耗戦へ...', desc: '家賃と物価だけが上がり続け、金曜の終電で窓に映る疲れた自分の顔から目を逸らす。', deltas: { income: 20, qol: -11 } }
            : { rar: 'N', title: '都会の同期と年収格差を感じて焦る27歳', desc: '「俺、何のために東京残ったんだっけ...」高層ビルの隙間から山形の空を思い出す夜。', deltas: { income: 15, qol: -10, local: 3 } };
        }
        if (ch === 'gamble') {
          const prob = clamp((state.orbBoost ? 0.6 : 0.4) + qBoost, 0.22, 0.82);
          if (Math.random() < prob) {
            const winEv = pick([
              { w: 42, rar: 'UR', title: '勝負の転職・スキルアップ大成功！', desc: '「山形にこんな人材がいたのか！」希少な専門性が評価され、地元にいながら年収が跳ね上がる！', d: { income: 75, comm: 6, qol: 4 } },
              { w: 33, rar: 'UR', title: '副業の地域SNS発信が伸びて本業並みの収入源に！', desc: '山形のグルメと暮らしを綴ったアカウントが大バズり！企業案件が殺到して年収が爆増！', d: { income: 70, comm: 8, local: 8, qol: 5 } },
              { w: 25, rar: 'UR', title: '巨大芋煮鍋のショベルカー操縦士に抜擢され県内の英雄に！', desc: '「あの神ワザ操縦士！」地元メディアに引っ張りだこになり、なぜか本業の昇給と人脈も爆伸び！', d: { income: 65, comm: 9, local: 12, qol: 6 } }
            ]);
            return { rar: winEv.rar, title: winEv.title, desc: winEv.desc, deltas: winEv.d };
          }
          const loseEv = pick([
            { w: 55, rar: 'BAD', title: '勝負の裏目...転職先が合わず消耗', desc: '「話が違うじゃないか...」理想と現実のギャップに苦しみ、夜な夜な転職サイトを眺める羽目に。', d: { income: -25, qol: -14 } },
            { w: 45, rar: 'BAD', title: '怪しい副業セミナーに引っかかり貯金蒸発...', desc: '「誰でも月収100万！」の甘い言葉に乗ってしまった痛い授業料。だが転んでもタダでは起きない！', d: { income: -30, qol: -13, comm: -2 } }
          ]);
          return { rar: loseEv.rar, title: loseEv.title, desc: loseEv.desc, deltas: loseEv.d };
        }
        const stEv = pick([
          { w: 22, rar: 'SSR', title: '堅実路線の実力開花！係長昇格＆特別手当', desc: '「お前が現場の要だ！」コツコツ積み上げた信頼がついに形になり、年収も余裕もワンランク上へ！', d: { income: 45, qol: 5, local: 5 } },
          { w: 56, rar: 'R', title: '堅実路線・中堅社員として信頼獲得', desc: '「お前に任せれば安心だな。」派手さはなくとも、地元での確かな信用と昇給を手に入れる。', d: { income: 30, qol: 2, local: 4 } },
          { w: 22, rar: 'N', title: '毎月の奨学金・車検代が重なり静かにため息をつく春', desc: '真面目に働いているのに出費がかさむリアルな27歳。それでも一歩ずつ着実に前へ進む。', d: { income: 20, qol: -3, local: 2 } }
        ], qBoost);
        return { rar: stEv.rar, title: stEv.title, desc: stEv.desc, deltas: stEv.d };
      }
      case 'love27': {
        // コミュ力・身長・年収が結婚率＆最強婚に、心の余裕が独身貴族覚醒に連動
        const marryProb = clamp(0.6 + statFactor(state.comm, 60, 20) * 0.25 + statFactor(state.income, 460, 160) * 0.2 + statFactor(state.height, 173, 12) * 0.15, 0.42, 0.82);
        const bMarry = statFactor(state.comm, 60, 18) * 0.4 + statFactor(state.income, 470, 150) * 0.3 + statFactor(state.height, 173, 12) * 0.18 + allStatBoost(state, 29);
        if (Math.random() < marryProb) {
          state.married = true;
          const m = pick([
            { w: 5, rar: 'UR', title: '共働き最強婚！！世帯パワー爆増', desc: '「二人ならどこでも楽しくやっていけるね。」価値観も金銭感覚も完璧なパートナーと結ばれ、人生が盤石に！', d: { income: 45, qol: 10, comm: 6 } },
            { w: 4, rar: 'UR', title: '理想の相手と価値観完全一致！運命の神婚！！', desc: '穏やかで笑顔が絶えない最高の家庭を築く。「この人と結婚して本当に良かった」と心から思える日々。', d: { income: 35, qol: 12, comm: 7, local: 5 } },
            { w: 13, rar: 'SSR', title: '地元婚・温かい家庭を築く！', desc: '両家の親戚からも祝福され、山形で腰を据えて暮らす決意が固まる。家に灯りがともる幸福感。', d: { income: 15, qol: 6, local: 8 } },
            { w: 12, rar: 'SSR', title: `河川敷の${a.imoni}がきっかけで運命の出会い婚！`, desc: '同じ鍋をつつきながら意気投合！食の好みも地元愛もピタッと合う最高のパートナーとゴールイン！', d: { income: 15, qol: 7, local: 9, comm: 4 } },
            { w: 35, rar: 'R', title: '職場婚・慌ただしい子育てスタート', desc: '夜泣きと家計簿に追われる毎日。大変だけど、小さな寝顔を見ると疲れが吹き飛ぶ。', d: { qol: -2, comm: 4 } },
            { w: 31, rar: 'R', title: 'アプリ婚・週末は二人で道の駅ドライブ生活', desc: '今どきの出会いでサクッと結婚！休日にソフトクリームを食べ歩くささやかな幸せが心地いい。', d: { qol: 1, comm: 4, local: 4 } }
          ], bMarry);
          return { rar: m.rar, title: m.title, desc: m.desc, deltas: m.d };
        }
        state.married = false;
        const bBach = statFactor(state.qol, 56, 18) * 0.48 + statFactor(state.income, 460, 150) * 0.4 + allStatBoost(state, 29);
        const b = pick([
          { w: 6, rar: 'UR', bt: 'king', title: '投資＆趣味が完全開花！伝説の独身貴族！！', desc: '「金曜夜は銀山温泉、土曜は仙台でショッピング。」自由と財力を極めた圧倒的ソロ勝ち組！', d: { qol: 12, income: 35, comm: 4 } },
          { w: 16, rar: 'SSR', bt: 'king', title: '最強の独身貴族ルート覚醒！', desc: '「週末は蔵王の貸切露天にでも行くか。」時間も収入も100%自分だけのもの。誰にも縛られない圧倒的自由！', d: { qol: 10, income: 20 } },
          { w: 26, rar: 'R', bt: 'normal', title: 'マイペース独身ライフ', desc: '気楽な一人暮らし。好きな時間に起きて好きなラーメンを食べる、穏やかな日々。', d: { qol: 2 } },
          { w: 20, rar: 'R', bt: 'normal', title: 'サウナ＆温泉巡りに目覚めた快適ソロ生活', desc: '「整った...！」県内の名湯をマイペースに巡り、誰にも邪魔されない休日を満喫中。', d: { qol: 4, local: 5 } },
          { w: 18, rar: 'BAD', bt: 'lonely', title: '孤独と焦りの消耗独身...', desc: 'また届いた同級生の結婚報告。「おめでとう」と返信したあと、静かな部屋でスマホを伏せた。', d: { qol: -14, comm: -4 } },
          { w: 14, rar: 'BAD', bt: 'lonely', title: '親戚の「まだ結婚しないの？」攻撃でメンタル崩壊', desc: '盆と正月の食卓が針のむしろ。「ほっといてくれ...！」と夜道へ飛び出し缶コーヒーを飲み干す。', d: { qol: -13, local: -3, comm: -3 } }
        ], bBach);
        state.bachelorType = b.bt;
        if (b.bt === 'king') unlockZukan('t_bachelor');
        return { rar: b.rar, title: b.title, desc: b.desc, deltas: b.d };
      }
      case 'winter30': {
        // 地元愛・心の余裕・年収＋全ステータス総合底上げが冬の乗り切りに連動
        const b = statFactor(state.local, 66, 18) * 0.55 + statFactor(state.qol, 58, 18) * 0.2 + statFactor(state.income, 480, 160) * 0.15 + allStatBoost(state, 30);
        const isOut = state.residence !== 'yamagata';
        if (isOut) {
          const ev = pick([
            { w: 5, rar: 'UR', title: '山形アンテナショップ＆ふるさと納税で故郷愛が奇跡の縁を呼ぶ！', desc: '職場で配った佐藤錦と玉こんにゃくが大好評！取引先とも一気に距離が縮まり評価アップ！', d: { qol: 9, local: 8, comm: 6 } },
            { w: 20, rar: 'SSR', title: '実家からつや姫＆ラ・フランスの仕送り便！', desc: '「ちゃんと食ってっか？」段ボールを開けた瞬間、新米の香りと母のメモに思わず目頭が熱くなる。', d: { qol: 8, local: 6 } },
            { w: 15, rar: 'SSR', title: '都会で山形県人会を発見！最高の仲間と意気投合', desc: '「えっ、隣の中学じゃん！」方言丸出しで語り合った夜、心のバッテリーが100%充電された！', d: { qol: 7, local: 7, comm: 5 } },
            { w: 32, rar: 'BAD', title: '都会の物価高＆家賃更新で貯金が削られる...', desc: '家賃更新の請求書を見てため息。「額面は悪くないのに、なんで手元に全然残らないんだ...」', d: { qol: -9 } },
            { w: 28, rar: 'BAD', title: '年末帰省の新幹線代＆お年玉ラッシュで財布が瀕死...', desc: '往復運賃と親戚への出費に白目。「でも手ぶらじゃ帰れねえしな...」とカード決済を押す。', d: { qol: -8, income: -10 } }
          ], b);
          return { rar: ev.rar, title: ev.title, desc: ev.desc, deltas: ev.d };
        }
        const wPen = a.winterPen || 0;
        const ev = pick([
          { w: 5, rar: 'UR', title: '道の駅スタンプラリー全制覇！伝説の山形マスター覚醒', desc: '県内すべての道の駅と名湯を制覇した圧倒的行動力！「山形のことなら何でも聞け！」と人望カンスト！', d: { qol: 10, local: 12, comm: 6 } },
          { w: 17, rar: 'SSR', osuso: true, title: '実家・親戚のおすそ分け無双（新米30kg！）', desc: '「余ったから持ってけ！」つや姫・だだちゃ豆・ラ・フランスが玄関に積み上がり、食費がほぼ消滅する山形チート！', d: { qol: 8, local: 8 } },
          { w: 15, rar: 'SSR', title: '銀山・蔵王・赤湯を制覇する温泉ソムリエ覚醒！', desc: '仕事終わりのひとっ風呂で疲れを毎日リセット！肌のツヤも心の余裕も30歳にして全盛期へ！', d: { qol: 9, local: 7, comm: 3 } },
          { w: 17, rar: 'N', title: '雪かきで腰を痛めつつ近所のおばちゃんから漬物をもらう', desc: '「若いのに偉いね！」と渡された赤かぶ漬けが染みる。腰は痛いが、やっぱり地元は温かい。', d: { qol: -2, local: 5 } },
          { w: 25, rar: 'BAD', title: `冬の洗礼：${a.name}の除雪車が置いた固い雪の壁`, desc: wPen < 0 ? `早朝5時半、${a.name}の地吹雪の中、除雪車が置いた膝丈の氷の壁。スコップが曲がった瞬間、心の中で何かがポキッと折れた。` : '早朝5時半、出勤前の雪かきで腰に激痛。「毎年これと戦うのか...」と白い息を吐く。', d: { qol: -10 + wPen } },
          { w: 21, rar: 'BAD', title: '冬タイヤ交換をサボって初雪の朝に縁石へスリップ！', desc: '「まだ降らないっしょ」の油断が命取り！バンパー修理費と遅刻のダブルパンチに震える朝...。', d: { qol: -11, income: -15 } }
        ], b);
        if (ev.osuso) unlockZukan('t_osuso');
        return { rar: ev.rar, title: ev.title, desc: ev.desc, deltas: ev.d };
      }
      case 'equip32': {
        // 推定年収・心の余裕（主軸）＋全ステータス総合底上げ
        const b = statFactor(state.income, 500, 150) * 0.55 + statFactor(state.qol, 58, 18) * 0.32 + allStatBoost(state, 32);
        const isYmg = state.residence === 'yamagata';
        const equipPools = {
          ymg_m: [
            { w: 5, rar: 'UR', name: '融雪マイホーム＋4WD SUV', home: true, melt: true, fwd: true, desc: '「朝起きても駐車場に雪ゼロ！」暖かいリビングから珈琲片手に雪景色を眺める、雪国最強の勝ち組フル装備！', d: { qol: 12, local: 8 } },
            { w: 4, rar: 'UR', name: '親の土地＋融雪デザイナーズ戸建', home: true, melt: true, fwd: true, desc: '土地代ゼロで理想の断熱・融雪ハウスを建築！ローン負担も軽く、雪国の人生イージーモード突入！', d: { qol: 13, local: 9 } },
            { w: 18, rar: 'SSR', name: '新築戸建＋ファミリーカー', home: true, fwd: true, desc: '広い庭と駐車場2台分。「やっぱ一戸建ては最高だな！」地元で絵に描いたような理想の暮らし。', d: { qol: 7, local: 6 } },
            { w: 12, rar: 'SSR', name: '床暖房リノベ戸建＋ハイブリッド4WD', home: true, fwd: true, desc: '冬でも裸足で歩ける快適リノベ空間！燃費も雪道性能も完璧な賢い選択！', d: { qol: 7, local: 5 } },
            { w: 37, rar: 'R', name: '中古戸建＋軽＆コンパクト', home: true, desc: '「見栄よりキャッシュフロー。」ローンを最小限に抑えた堅実スタイルで、家計の余裕はバッチリ。', d: { qol: 2 } },
            { w: 13, rar: 'BAD', name: '残クレ地獄（見栄の高級車）', zan: true, canWo: true, desc: '「同窓会にこれで乗り付けたい...！」背伸びして組んだ残クレの引き落とし通知に、毎月胃がキリキリ痛む。', d: { qol: -18, income: -30 } },
            { w: 11, rar: 'BAD', name: '見栄の高級車ローン＋急な転勤辞令', zan: true, canWo: true, desc: '頭金ゼロで契約した直後に単身赴任辞令が直撃！二重生活とローンの板挟みに絶望する...。', d: { qol: -18, income: -25 } }
          ],
          ymg_s: [
            { w: 5, rar: 'UR', name: '融雪ガレージハウス＋4WD SUV', home: true, melt: true, fwd: true, desc: 'シャッターを開ければ愛車と趣味の秘密基地。「これぞ男のロマン...！」雪国の独身貴族として完全覚醒！', d: { qol: 12, local: 6 } },
            { w: 4, rar: 'UR', name: '蔵王ビュー新築戸建＋スポーツ4WD', home: true, melt: true, fwd: true, desc: '窓から蔵王連峰を独り占めする最強拠点！愛車も雪道無敵で人生の満足度MAX！', d: { qol: 12, local: 8 } },
            { w: 17, rar: 'SSR', name: '快適戸建賃貸＋4WD SUV', fwd: true, desc: '雪道もグイグイ走る頼れる4WD！週末は温泉もスキーも思いのままの自由な山形ライフ。', d: { qol: 7, local: 6 } },
            { w: 12, rar: 'SSR', name: '実家リフォーム拠点＋一括購入SUV', home: true, fwd: true, desc: '家賃ゼロ＆ローンゼロの最強コスパ布陣！浮いたお金は全部資産運用と趣味へ投入！', d: { qol: 8, local: 7 } },
            { w: 38, rar: 'R', name: '快適1LDK賃貸＋軽自動車', desc: '維持費最小のミニマル山形ライフ。身軽さと貯蓄ペースは意外と悪くない。', d: { qol: 2 } },
            { w: 13, rar: 'BAD', name: '残クレ地獄（見栄のランクル）', zan: true, canWo: true, desc: '「ランクルさえ乗っていれば勝てる...」無理なローンが生活を圧迫し、ガソリン代すらヒヤヒヤする毎日。', d: { qol: -18, income: -30 } },
            { w: 11, rar: 'BAD', name: '残クレ輸入車＋雪道スタック連発', zan: true, canWo: true, desc: '「FR車でも気合でいける！」と買った見栄の高級車が冬の朝に大スリップ。修理費で口座が凍る...。', d: { qol: -18, income: -25 } }
          ],
          out_m: [
            { w: 6, rar: 'UR', name: '仙台駅近/都内タワマン購入', home: true, desc: '窓から広がる夜景にグラスを掲げる。「ここまで来たか...！」同級生も羨む圧倒的ステータスを獲得！', d: { qol: 12, income: 30 } },
            { w: 5, rar: 'UR', name: '人気沿線・新築戸建＆カーシェア無双', home: true, desc: '資産価値バッチリの好立地マイホーム！都会の利便性と家族の笑顔を両立した勝ち組布陣！', d: { qol: 11, income: 25 } },
            { w: 34, rar: 'R', name: '郊外マンション賃貸暮らし', desc: '家賃は高いが利便性は良好。新幹線で年2回山形へ帰省するバランス生活。', d: { qol: 2 } },
            { w: 23, rar: 'R', name: '仙台泉エリア・ファミリーマンション', desc: '山形まで車で1時間ちょいの絶妙ポジション！週末は気軽に実家へ顔を出せる安心感。', d: { qol: 3, local: 4 } },
            { w: 32, rar: 'BAD', name: '高家賃＆教育費の二重苦', canWo: true, desc: '「また家賃と塾代が飛んでいく...」額面は高いのに、通帳の残高が増えない都会のリアル。', d: { qol: -13 } }
          ],
          out_s: [
            { w: 6, rar: 'UR', name: '都心/仙台駅近・高級賃貸', desc: 'エントランスを抜けるたび背筋が伸びる。仕事もプライベートも洗練された都会の独身エリート！', d: { qol: 12, income: 20 } },
            { w: 5, rar: 'UR', name: '資産運用成功・投資用マンション所有', home: true, desc: '家賃収入まで手に入れた32歳の若きオーナー！同窓会で語るエピソードが異次元すぎる！', d: { qol: 11, income: 30 } },
            { w: 34, rar: 'R', name: '駅徒歩10分・1K賃貸', desc: '車なしで身軽だが、たまに山形の広い空と実家の飯が恋しくなる。', d: { qol: 0 } },
            { w: 23, rar: 'R', name: '築浅デザイナーズ賃貸＋ミニマル生活', desc: '部屋はおしゃれで快適。身の丈に合ったスマートな都会暮らしを続けている。', d: { qol: 2 } },
            { w: 32, rar: 'BAD', name: '物価高＆家賃で貯金ゼロ', canWo: true, desc: '固定費に吸い尽くされ、同窓会へ帰る新幹線代すらカード分割がよぎる厳しい現実。', d: { qol: -13 } }
          ]
        };
        const poolKey = `${isYmg ? 'ymg' : 'out'}_${state.married ? 'm' : 's'}`;
        const eq = pick(equipPools[poolKey], b);
        state.equipName = eq.name; state.hasHome = !!eq.home; state.hasMeltHome = !!eq.melt;
        state.has4WD = !!eq.fwd; state.hasZankure = !!eq.zan;
        return { rar: eq.rar, title: `住まい＆愛車：${eq.name}`, desc: eq.desc, deltas: eq.d, canWhiteout: !!eq.canWo };
      }
      case 'prep34': {
        // 心の余裕・身長（主軸）＋全ステータス総合底上げ
        const b = statFactor(state.qol, 60, 18) * 0.5 + statFactor(state.height, 173, 12) * 0.35 + allStatBoost(state, 34);
        const ev = pick([
          { w: 5, rar: 'UR', ur: true, title: 'オーダースーツ＆筋トレで完璧仕上げ！', desc: '鏡に映る精悍な35歳の自分。「よし、誰に会っても胸を張れる。」最高の仕上がりで決戦の地へ！', d: { comm: 8, qol: 6 } },
          { w: 4, rar: 'UR', ur: true, title: '蔵王温泉湯治＆パーソナルジムで10歳若返り仕上げ！', desc: '「えっ、学生時代よりカッコよくなってね！？」肌ツヤも姿勢もキレッキレの完全体で35歳へ！', d: { comm: 8, qol: 7, local: 4 } },
          { w: 30, rar: 'R', title: '美容室＆スーツ新調で無難に仕上げ', desc: '清潔感はバッチリ。「まあ、久しぶりにみんなと楽しく飲めればいいか。」', d: { comm: 4, qol: 1 } },
          { w: 27, rar: 'R', title: '靴磨き＆名刺ケース新調で堅実に決戦準備', desc: '細部の身だしなみは完璧！あの頃のボロボロだった自分とはもう別人だ！', d: { comm: 4, qol: 2 } },
          { w: 18, rar: 'BAD', bad: true, title: 'ラーメン食べ過ぎ＆運動不足でメタボ判定...', desc: 'スーツのズボンのホックが閉まらない！「うそだろ、去年の秋まで入ったのに...！」焦りが募る同窓会前夜。', d: { comm: -6, qol: -10 } },
          { w: 16, rar: 'BAD', bad: true, title: '直前の徹夜続き＆深酒で顔がパンパンにむくむ...', desc: '鏡を見て絶句。「よりによって同窓会の直前に...！」冷やしたスプーンを目に当てながら会場へ向かう。', d: { comm: -6, qol: -9 } }
        ], b);
        if (ev.bad) state.prepBad = true;
        if (ev.ur) state.prepUr = true;
        return { rar: ev.rar, title: ev.title, desc: ev.desc, deltas: ev.d };
      }
      default:
        return { rar: 'R', title: '平穏な日々', desc: '', deltas: {} };
    }
  }

  return { DEFAULT_NAMES, STAT_DEFS, AREAS, JOBS_LOCAL, JOBS_OUT, COMBOS, ZUKAN_TITLES, STEPS, resolveStepOutcome };
})();
