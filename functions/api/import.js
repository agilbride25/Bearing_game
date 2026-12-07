import { getPlayerId, json } from '../_lib/session.js';
import { updateStreak } from '../_lib/stats.js';

const MODES = new Set(['iter', 'tri']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 60;

// Moves progress a player made as a guest (kept in localStorage) onto their account.
// - Per-day game state is inserted only where the account has none for that day.
// - If the account has no stats yet for a mode, the guest stats are taken as-is.
//   Otherwise, finished guest days newer than the account's last played day
//   are counted through the normal streak update.
export async function onRequestPost(context) {
  const { request, env } = context;
  const playerId = await getPlayerId(request, env);
  if (!playerId) return new Response('Not signed in', { status: 401 });

  let body;
  try { body = await request.json(); } catch { return new Response('Bad request', { status: 400 }); }

  const days = (Array.isArray(body?.days) ? body.days : [])
    .filter(d => MODES.has(d?.mode) && DATE_RE.test(d?.date) && Array.isArray(d?.guesses))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-MAX_DAYS);
  const stats = body?.stats && typeof body.stats === 'object' ? body.stats : {};

  for (const mode of MODES) {
    const existing = await env.DB.prepare(
      `SELECT last_played_date FROM player_stats WHERE player_id = ? AND mode = ?`
    ).bind(playerId, mode).first();

    const guestStats = stats[mode];
    const hadStats = !!existing;
    if (!hadStats && guestStats && Number(guestStats.played) > 0) {
      const n = v => Math.max(0, Math.floor(Number(v) || 0));
      const played = n(guestStats.played);
      const wins = Math.min(n(guestStats.wins), played);
      const streak = Math.min(n(guestStats.streak), played);
      const maxStreak = Math.max(Math.min(n(guestStats.maxStreak), played), streak);
      const last = DATE_RE.test(guestStats.lastPlayed) ? guestStats.lastPlayed : null;
      await env.DB.prepare(
        `INSERT INTO player_stats (player_id, mode, played, wins, streak, max_streak, last_played_date)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(player_id, mode) DO NOTHING`
      ).bind(playerId, mode, played, wins, streak, maxStreak, last).run();
    }

    let lastPlayed = existing?.last_played_date || null;
    for (const d of days.filter(d => d.mode === mode)) {
      const res = await env.DB.prepare(
        `INSERT INTO daily_state (player_id, mode, date, guesses_json, finished)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(player_id, mode, date) DO NOTHING`
      ).bind(playerId, mode, d.date, JSON.stringify(d.guesses), d.finished ? 1 : 0).run();

      const inserted = (res?.meta?.changes || 0) > 0;
      if (hadStats && inserted && d.finished && (!lastPlayed || d.date > lastPlayed)) {
        await updateStreak(env, playerId, mode, d.date, d.guesses.some(g => g?.exact));
        lastPlayed = d.date;
      }
    }
  }

  return json({ ok: true });
}
