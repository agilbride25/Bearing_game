export const MAX_GUESSES = { iter: 6, tri: 4 };
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function utcDateKey(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
}

// Results are accepted for today's puzzle, plus yesterday's so a game
// finished just after midnight UTC still counts.
export function isOpenPuzzleDate(date) {
  return date === utcDateKey(0) || date === utcDateKey(-1);
}
