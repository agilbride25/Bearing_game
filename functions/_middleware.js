// Link-preview scrapers (iMessage, Slack, Discord, X, Facebook) need absolute URLs
// in og:image / og:url. This rewrites the relative ones in index.html using the
// domain the request came in on, so previews work on any domain the site runs on.
const ABSOLUTE = new Set(['og:image', 'og:url', 'twitter:image']);

class AbsoluteMeta {
  constructor(origin) { this.origin = origin; }
  element(el) {
    const key = el.getAttribute('property') || el.getAttribute('name');
    const content = el.getAttribute('content');
    if (ABSOLUTE.has(key) && content && content.startsWith('/')) {
      el.setAttribute('content', this.origin + content);
    }
  }
}

export async function onRequest(context) {
  const response = await context.next();
  const type = response.headers.get('Content-Type') || '';
  if (!type.includes('text/html')) return response;
  const { origin } = new URL(context.request.url);
  return new HTMLRewriter().on('meta', new AbsoluteMeta(origin)).transform(response);
}
