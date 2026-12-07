-- BEARING database schema (Cloudflare D1).
-- Safe to run more than once: nothing is dropped or overwritten.
--   npx wrangler d1 execute bearing_game_db --remote --file=schema.sql

-- One row per Google account (id = Google's "sub").
CREATE TABLE IF NOT EXISTS players (
  id           TEXT PRIMARY KEY,
  display_name TEXT,
  created_at   INTEGER NOT NULL          -- ms since epoch
);

-- A player's guesses for one puzzle day in one mode ('iter' or 'tri').
CREATE TABLE IF NOT EXISTS daily_state (
  player_id    TEXT NOT NULL REFERENCES players(id),
  mode         TEXT NOT NULL,
  date         TEXT NOT NULL,            -- YYYY-MM-DD (UTC)
  guesses_json TEXT NOT NULL,
  finished     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player_id, mode, date)
);

-- Running totals and streaks per player per mode.
CREATE TABLE IF NOT EXISTS player_stats (
  player_id        TEXT NOT NULL REFERENCES players(id),
  mode             TEXT NOT NULL,
  played           INTEGER NOT NULL DEFAULT 0,
  wins             INTEGER NOT NULL DEFAULT 0,
  streak           INTEGER NOT NULL DEFAULT 0,
  max_streak       INTEGER NOT NULL DEFAULT 0,
  last_played_date TEXT,                 -- YYYY-MM-DD (UTC)
  PRIMARY KEY (player_id, mode)
);

-- One anonymous result per player per puzzle, used for the daily "% solved" stat.
-- solver_key is "p:<player id>" when signed in, otherwise "c:<random browser id>".
CREATE TABLE IF NOT EXISTS daily_results (
  date        TEXT NOT NULL,             -- YYYY-MM-DD (UTC)
  mode        TEXT NOT NULL,             -- 'iter' or 'tri'
  solver_key  TEXT NOT NULL,
  guesses     INTEGER NOT NULL,
  won         INTEGER NOT NULL,
  created_at  INTEGER NOT NULL,          -- ms since epoch
  PRIMARY KEY (date, mode, solver_key)
);
