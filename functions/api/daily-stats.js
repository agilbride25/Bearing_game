import { MAX_GUESSES, DATE_RE } from '../_lib/puzzle.js';

// Today's totals for one mode: how many finished, how many solved,
// and how many solved in each number of guesses.
export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const mode = url.searchParams.get('mode');
  const date = url.searchParams.get('date');
  if (!MAX_GUESSES[mode] || !DATE_RE.test(date || '')) {
    return new Response('Bad request', { status: 400 });
  }

  const { results } = await env.DB.prepare(
    `SELECT guesses, won, COUNT(*) AS n FROM daily_results
     WHERE date = ? AND mode = ? GROUP BY guesses, won`
  ).bind(date, mode).all();

  let players = 0, solved = 0;
  const byGuesses = {};
  for (const r of results || []) {
    players += r.n;
    if (r.won) { solved += r.n; byGuesses[r.guesses] = r.n; }
  }

  return new Response(JSON.stringify({ players, solved, byGuesses }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=30' }
  });
}
