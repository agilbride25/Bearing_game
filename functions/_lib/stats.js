export async function updateStreak(env, playerId, mode, date, won) {
  const existing = await env.DB.prepare(
    `SELECT * FROM player_stats WHERE player_id = ? AND mode = ?`
  ).bind(playerId, mode).first();

  const isConsecutive = existing?.last_played_date && isYesterday(existing.last_played_date, date);
  const played = (existing?.played || 0) + 1;
  const wins = (existing?.wins || 0) + (won ? 1 : 0);
  const streak = won ? ((isConsecutive ? (existing?.streak || 0) : 0) + 1) : 0;
  const maxStreak = Math.max(existing?.max_streak || 0, streak);

  await env.DB.prepare(
    `INSERT INTO player_stats (player_id, mode, played, wins, streak, max_streak, last_played_date)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(player_id, mode) DO UPDATE SET
       played = excluded.played, wins = excluded.wins, streak = excluded.streak,
       max_streak = excluded.max_streak, last_played_date = excluded.last_played_date`
  ).bind(playerId, mode, played, wins, streak, maxStreak, date).run();

  return { played, wins, streak, maxStreak };
}

export function isYesterday(prevStr, curStr) {
  const prev = new Date(prevStr + 'T00:00:00Z');
  const cur = new Date(curStr + 'T00:00:00Z');
  return (cur - prev) / 86400000 === 1;
}