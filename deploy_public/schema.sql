-- 山形県民 人生リトライ - 週間ハイスコア＆4エリア対抗戦 D1テーブル
CREATE TABLE IF NOT EXISTS weekly_scores (
  id TEXT PRIMARY KEY,
  week_key TEXT NOT NULL,
  player_name TEXT NOT NULL,
  area_id TEXT NOT NULL,
  area_name TEXT NOT NULL,
  reached_floor INTEGER NOT NULL,
  combat_power INTEGER NOT NULL,
  income INTEGER NOT NULL,
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- 今週のTOP20高速取得用（到達階降順 -> 総合戦闘力降順 -> 達成時刻昇順）
CREATE INDEX IF NOT EXISTS idx_weekly_rank
  ON weekly_scores (week_key, reached_floor DESC, combat_power DESC, created_at ASC);

-- 4エリア対抗戦＆統計集計用
CREATE INDEX IF NOT EXISTS idx_weekly_area
  ON weekly_scores (week_key, area_id);
