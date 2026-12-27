// The site's online helper. Browsers don't let one website read another, so
// this fetches a recipe page and hands back the recipe data hidden in it for
// search engines. It returns nothing else of the page and stores nothing.
const SITE = 'https://pvlutz1.github.io';
const MAX_BYTES = 4_000_000;
const TIMEOUT_MS = 10_000;

const answer = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': SITE,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  },
});

export function readAddress(text) {
  try {
    const url = new URL(text);
    const isPublic = /^https?:$/.test(url.protocol) && url.hostname.includes('.') && !url.username && !url.port &&
      !/^[\d.]+$/.test(url.hostname);
    return isPublic ? url.href : null;
  } catch {
    return null;
  }
}

async function readText(response) {
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for await (const part of response.body) {
    size += part.length;
    if (size > MAX_BYTES) break; // the recipe data is near the top
    text += decoder.decode(part, { stream: true });
  }
  return text;
}

export function recipeData(html) {
  const scripts = html.matchAll(/<script\b[^>]*\btype\s*=\s*["']?application\/ld\+json\b[^>]*>([^]*?)<\/script>/gi);
  return [...scripts].map(([, data]) => data).filter((data) => data.includes('Recipe'));
}

export default {
  async fetch(request) {
    if (request.method !== 'GET' || request.headers.get('Origin') !== SITE) return answer(403, { error: 'refused' });
    const { pathname, searchParams } = new URL(request.url);
    if (pathname !== '/recipe') return answer(404, { error: 'unknown' });
    const address = readAddress(searchParams.get('url'));
    if (!address) return answer(400, { error: 'address' });
    try {
      const page = await fetch(address, {
        headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (compatible; personal recipe reader)' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!page.ok || !page.body) return answer(502, { error: 'page' });
      return answer(200, { data: recipeData(await readText(page)) });
    } catch {
      return answer(502, { error: 'page' });
    }
  },
};
