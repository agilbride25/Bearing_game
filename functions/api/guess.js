import { getPlayerId, json } from '../_lib/session.js';
import { updateStreak } from '../_lib/stats.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  const playerId = await getPlayerId(request, env);
  if (!playerId) return json(null);

  const url = new URL(request.url);
  const mode = url.searchParams.get('mode');
  const date = url.searchParams.get('date');
  if (!mode || !date) return new Response('Missing mode/date', { status: 400 });

  const row = await env.DB.prepare(
    `SELECT guesses_json, finished FROM daily_state WHERE player_id = ? AND mode = ? AND date = ?`
  ).bind(playerId, mode, date).first();

  return json(row ? { guesses: JSON.parse(row.guesses_json), finished: !!row.finished } : null);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const playerId = await getPlayerId(request, env);
  if (!playerId) return new Response('Not signed in', { status: 401 });

  const { mode, date, guesses, finished, won } = await request.json();
  if (!mode || !date || !Array.isArray(guesses)) {
    return new Response('Bad request', { status: 400 });
  }

  const prior = await env.DB.prepare(
    `SELECT finished FROM daily_state WHERE player_id = ? AND mode = ? AND date = ?`
  ).bind(playerId, mode, date).first();
  const alreadyFinished = !!prior?.finished;

  await env.DB.prepare(
    `INSERT INTO daily_state (player_id, mode, date, guesses_json, finished)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(player_id, mode, date) DO UPDATE SET
       guesses_json = excluded.guesses_json, finished = excluded.finished`
  ).bind(playerId, mode, date, JSON.stringify(guesses), finished ? 1 : 0).run();

  let stats = null;
  if (finished && !alreadyFinished) {
    stats = await updateStreak(env, playerId, mode, date, !!won);
  }

  return json({ ok: true, stats });
}
