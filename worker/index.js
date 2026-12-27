// The site's online helper. It reads recipes from links and sends reminders.
//
// Recipes: browsers don't let one website read another, so
// this fetches a recipe page and hands back the recipe data hidden in it for
// search engines, or else the parts under its Ingredients and Instructions
// headings. It returns nothing else of the page and stores nothing.
//
// Reminders: each phone has an object of its own (reminders.js), found by a
// random id that only the phone knows.
import { recipeFromHeadings } from './headings.js';
import { isPlan, Reminders } from './reminders.js';

export { Reminders };

const SITE = 'https://pvlutz1.github.io';
const MAX_BYTES = 4_000_000;
const TIMEOUT_MS = 10_000;
const MAX_PLAN = 100_000;

const answer = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': SITE,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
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

const HAS_RECIPE = /"@type"\s*:\s*(?:\[[^\]]*)?"(?:https?:\\?\/\\?\/schema\.org\\?\/)?Recipe"/;

export function recipeData(html) {
  const scripts = html.matchAll(/<script\b[^>]*\btype\s*=\s*["']?application\/ld\+json\b[^>]*>([^]*?)<\/script>/gi);
  const data = [...scripts].map(([, text]) => text).filter((text) => HAS_RECIPE.test(text));
  if (data.length > 0) return data;
  const recipe = recipeFromHeadings(html);
  return recipe ? [JSON.stringify(recipe)] : [];
}

async function readRecipe(address) {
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
}

const ACTIONS = { 'POST /key': 'key', 'PUT /reminders': 'save', 'DELETE /reminders': 'remove', 'POST /test': 'test' };
const isDevice = (value) => typeof value === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(value);

async function remind(action, request, env) {
  const text = await request.text();
  let body;
  try {
    body = text.length <= MAX_PLAN ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!isDevice(body?.device) || (action === 'save' && !isPlan(body))) return answer(400, { error: 'request' });
  const { device, subscription, timeZone, items } = body;
  const reminders = env.REMINDERS.get(env.REMINDERS.idFromName(device));
  const reply = await reminders.fetch('https://reminders/', {
    method: 'POST', body: JSON.stringify({ subscription, timeZone, items, action }),
  });
  return reply.ok ? answer(200, await reply.json()) : answer(502, { error: 'reminders' });
}

export default {
  async fetch(request, env) {
    if (request.headers.get('Origin') !== SITE) return answer(403, { error: 'refused' });
    const { pathname, searchParams } = new URL(request.url);
    if (request.method === 'OPTIONS') return answer(200, {});
    if (request.method === 'GET' && pathname === '/recipe') return readRecipe(readAddress(searchParams.get('url')));
    const action = ACTIONS[`${request.method} ${pathname}`];
    return action ? remind(action, request, env) : answer(404, { error: 'unknown' });
  },
};
