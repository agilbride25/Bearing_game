import { getPlayerId, json } from '../_lib/session.js';
import { MAX_GUESSES, DATE_RE, isOpenPuzzleDate } from '../_lib/puzzle.js';

const CLIENT_ID_RE = /^[A-Za-z0-9-]{8,64}$/;

// Records one finished game for the daily "% solved" stat. Works for guests.
export async function onRequestPost(context) {
  const { request, env } = context;
  let body;
  try { body = await request.json(); } catch { return new Response('Bad request', { status: 400 }); }

  const { mode, date, guesses, won, clientId } = body || {};
  const max = MAX_GUESSES[mode];
  if (!max || !DATE_RE.test(date) || !isOpenPuzzleDate(date)) {
    return new Response('Bad request', { status: 400 });
  }
  const n = Number(guesses);
  if (!Number.isInteger(n) || n < 1 || n > max || typeof won !== 'boolean') {
    return new Response('Bad request', { status: 400 });
  }
  if (!won && n !== max) return new Response('Bad request', { status: 400 }); // a loss uses every try

  const playerId = await getPlayerId(request, env);
  let solverKey;
  if (playerId) solverKey = `p:${playerId}`;
  else if (typeof clientId === 'string' && CLIENT_ID_RE.test(clientId)) solverKey = `c:${clientId}`;
  else return new Response('Bad request', { status: 400 });

  await env.DB.prepare(
    `INSERT INTO daily_results (date, mode, solver_key, guesses, won, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(date, mode, solver_key) DO NOTHING`
  ).bind(date, mode, solverKey, n, won ? 1 : 0, Date.now()).run();

  return json({ ok: true });
}
