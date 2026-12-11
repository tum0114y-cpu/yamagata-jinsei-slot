// 山形県民 人生リトライ - 週間ハイスコア＆リアルタイム集計 API (Cloudflare Pages Functions + D1)

const AREA_LABELS = {
  murayama: '村山',
  shonai: '庄内',
  okitama: '置賜',
  mogami: '最上'
};

// 日本時間（JST）でその週の月曜日 YYYY-MM-DD を返す（毎週月曜 0:00 JST に自動リセット）
function getJstWeekKey(nowMs = Date.now()) {
  const jst = new Date(nowMs + 9 * 60 * 60 * 1000);
  const day = jst.getUTCDay(); // 0:日, 1:月 ... 6:土
  const diffToMon = day === 0 ? -6 : 1 - day;
  jst.setUTCDate(jst.getUTCDate() + diffToMon);
  const y = jst.getUTCFullYear();
  const m = String(jst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(jst.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function sanitizeText(raw, maxLen, fallback) {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

// GET /api/ranking : 今週のTOP20・全体集計・4エリア対抗戦を取得
export async function onRequestGet(context) {
  const { env } = context;
  if (!env || !env.DB) {
    return jsonResponse({ ok: false, error: 'DB_NOT_CONFIGURED' }, 503);
  }
  const weekKey = getJstWeekKey();
  try {
    const [topRes, statRes, areaRes] = await env.DB.batch([
      env.DB.prepare(
        `SELECT id, player_name, area_id, area_name, reached_floor, combat_power, income, title, created_at
         FROM weekly_scores
         WHERE week_key = ?
         ORDER BY reached_floor DESC, combat_power DESC, created_at ASC
         LIMIT 20`
      ).bind(weekKey),
      env.DB.prepare(
        `SELECT
           COUNT(*) AS total_plays,
           SUM(CASE WHEN reached_floor >= 24 THEN 1 ELSE 0 END) AS boom_count,
           SUM(CASE WHEN reached_floor < 0 THEN 1 ELSE 0 END) AS basement_count,
           AVG(reached_floor) AS avg_floor
         FROM weekly_scores
         WHERE week_key = ?`
      ).bind(weekKey),
      env.DB.prepare(
        `SELECT
           area_id,
           COUNT(*) AS plays,
           SUM(CASE WHEN reached_floor >= 24 THEN 1 ELSE 0 END) AS boom_count,
           SUM(CASE WHEN reached_floor < 0 THEN 1 ELSE 0 END) AS basement_count,
           AVG(reached_floor) AS avg_floor
         FROM weekly_scores
         WHERE week_key = ?
         GROUP BY area_id`
      ).bind(weekKey)
    ]);

    const sRow = (statRes.results && statRes.results[0]) || {};
    const totalPlays = Number(sRow.total_plays || 0);
    const boomCount = Number(sRow.boom_count || 0);
    const basementCount = Number(sRow.basement_count || 0);
    const avgFloor = totalPlays > 0 ? Number(Number(sRow.avg_floor || 0).toFixed(1)) : 0;
    const boomRate = totalPlays > 0 ? Number(((boomCount * 100) / totalPlays).toFixed(1)) : 0;

    const areaMap = {};
    (areaRes.results || []).forEach((r) => {
      areaMap[r.area_id] = r;
    });
    const areas = Object.entries(AREA_LABELS).map(([id, name]) => {
      const r = areaMap[id] || {};
      const plays = Number(r.plays || 0);
      const bCnt = Number(r.boom_count || 0);
      const bsCnt = Number(r.basement_count || 0);
      return {
        areaId: id,
        areaName: name,
        plays,
        boomCount: bCnt,
        basementCount: bsCnt,
        boomRate: plays > 0 ? Number(((bCnt * 100) / plays).toFixed(1)) : 0,
        avgFloor: plays > 0 ? Number(Number(r.avg_floor || 0).toFixed(1)) : 0
      };
    }).sort((a, b) => (b.boomRate - a.boomRate) || (b.avgFloor - a.avgFloor) || (b.plays - a.plays));

    return jsonResponse({
      ok: true,
      mode: 'live',
      weekKey,
      top20: (topRes.results || []).map((r) => ({
        id: r.id,
        playerName: r.player_name,
        areaId: r.area_id,
        areaName: r.area_name,
        reachedFloor: Number(r.reached_floor),
        combatPower: Number(r.combat_power),
        income: Number(r.income),
        title: r.title,
        createdAt: Number(r.created_at)
      })),
      summary: { totalPlays, boomCount, boomRate, basementCount, avgFloor },
      areas
    });
  } catch (err) {
    console.error(JSON.stringify({ event: 'ranking_get_error', message: String(err) }));
    return jsonResponse({ ok: false, error: 'DB_QUERY_FAILED' }, 500);
  }
}

// POST /api/ranking : リザルトスコアを登録（簡易バリデーション付き）
export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env || !env.DB) {
    return jsonResponse({ ok: false, error: 'DB_NOT_CONFIGURED' }, 503);
  }
  try {
    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > 2048) {
      return jsonResponse({ ok: false, error: 'PAYLOAD_TOO_LARGE' }, 413);
    }
    const body = await request.json();
    const areaId = typeof body.areaId === 'string' && AREA_LABELS[body.areaId] ? body.areaId : null;
    if (!areaId) {
      return jsonResponse({ ok: false, error: 'INVALID_AREA' }, 400);
    }
    const reachedFloor = Math.trunc(Number(body.reachedFloor));
    if (!Number.isFinite(reachedFloor) || reachedFloor < -5 || reachedFloor > 24 || reachedFloor === 0) {
      return jsonResponse({ ok: false, error: 'INVALID_FLOOR' }, 400);
    }
    const combatPower = Math.trunc(Number(body.combatPower));
    if (!Number.isFinite(combatPower) || combatPower < 10000 || combatPower > 99999) {
      return jsonResponse({ ok: false, error: 'INVALID_POWER' }, 400);
    }
    const income = Math.trunc(Number(body.income));
    if (!Number.isFinite(income) || income < 0 || income > 950) {
      return jsonResponse({ ok: false, error: 'INVALID_INCOME' }, 400);
    }

    const playerName = sanitizeText(body.playerName, 8, '山形県民');
    const title = sanitizeText(body.title, 32, '35歳の挑戦者');
    const weekKey = getJstWeekKey();
    const id = crypto.randomUUID();
    const createdAt = Date.now();

    await env.DB.prepare(
      `INSERT INTO weekly_scores
        (id, week_key, player_name, area_id, area_name, reached_floor, combat_power, income, title, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, weekKey, playerName, areaId, AREA_LABELS[areaId], reachedFloor, combatPower, income, title, createdAt).run();

    const rankRes = await env.DB.prepare(
      `SELECT COUNT(*) + 1 AS my_rank
       FROM weekly_scores
       WHERE week_key = ?
         AND (reached_floor > ? OR (reached_floor = ? AND combat_power > ?))`
    ).bind(weekKey, reachedFloor, reachedFloor, combatPower).first();

    return jsonResponse({
      ok: true,
      id,
      weekKey,
      rank: Number((rankRes && rankRes.my_rank) || 1)
    }, 201);
  } catch (err) {
    console.error(JSON.stringify({ event: 'ranking_post_error', message: String(err) }));
    return jsonResponse({ ok: false, error: 'DB_WRITE_FAILED' }, 500);
  }
}
