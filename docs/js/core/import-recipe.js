// Turns the recipe data that websites publish for search engines (schema.org
// Recipe, as JSON-LD) into the fields of the recipe form.
import { emptyRecipe, MAX_DAYS } from './recipes.js';

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', times: '×', eacute: 'é', ntilde: 'ñ' };

const decode = (text) => text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]+\d*));/gi, (all, number, hex, name) => {
  if (name) return NAMED[name] ?? NAMED[name.toLowerCase()] ?? all;
  const code = number ? Number(number) : parseInt(hex, 16);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
});

// Lines of plain text. Some sites leave HTML, or HTML written as text, inside.
function lines(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return [];
  return decode(decode(String(value)))
    .replace(/<\/?(?:p|li|ol|ul|div|br|h\d)\b[^>]*>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}
const oneLine = (value) => lines(value).join(' ');
const asList = (value) => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
const isType = (item, type) => asList(item['@type']).some((name) => String(name).replace(/^.*[/:]/, '') === type);

function findRecipe(value, depth = 0) {
  if (typeof value !== 'object' || value === null || depth > 8) return null;
  if (!Array.isArray(value) && isType(value, 'Recipe')) return value;
  for (const part of Object.values(value)) {
    const found = findRecipe(part, depth + 1);
    if (found) return found;
  }
  return null;
}

function parse(text) {
  try {
    // Line breaks inside a text are not allowed in JSON, but sites have them.
    return JSON.parse(text.replace(/[\u0000-\u001f]+/g, ' '));
  } catch {
    return null;
  }
}

// Steps come as text, a list of texts, or steps in named sections.
function steps(value) {
  return asList(value).flatMap((step) => {
    if (typeof step !== 'object' || step === null) return lines(step);
    const inner = steps(step.itemListElement);
    if (inner.length > 0) return isType(step, 'HowToSection') && step.name ? [`${oneLine(step.name)}:`, ...inner] : inner;
    return [oneLine(step.text ?? step.name)].filter(Boolean);
  });
}

// Whole days in a time such as P7D or PT168H, or null below one day.
export function daysIn(duration) {
  const match = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:[\d.]+S)?)?$/i.exec(String(duration ?? '').trim());
  if (!match) return null;
  const [years, months, weeks, days, hours, minutes] = match.slice(1).map((part) => Number(part ?? 0));
  const total = years * 365 + months * 30 + weeks * 7 + days + hours / 24 + minutes / 1440;
  return total >= 1 && total <= MAX_DAYS ? Math.round(total) : null;
}

const CURE = /\b(?:cured?|curing|insta ?cure|prague powder|salami|salumi|soppressata|bacon|prosciutto|pancetta|guanciale|bresaola|coppa|capicola|lonza|gravlax|biltong|jerky|chorizo|charcuterie)\b/i;

// data is the list of texts from the helper. Returns the form's fields, or
// null when the page has no recipe that can be read.
export function readRecipe(data, address) {
  const found = asList(data).filter((text) => typeof text === 'string').map((text) => findRecipe(parse(text))).find(Boolean);
  if (!found) return null;
  const name = oneLine(found.name).slice(0, 100);
  const ingredients = asList(found.recipeIngredient ?? found.ingredients).flatMap(lines).join('\n');
  const method = steps(found.recipeInstructions).join('\n');
  if (!name || (!ingredients && !method)) return null;
  const days = daysIn(found.totalTime) ?? daysIn(found.cookTime) ?? daysIn(found.prepTime);
  const makes = oneLine(asList(found.recipeYield).at(-1));
  return {
    ...emptyRecipe(),
    name,
    kind: CURE.test(`${name}\n${ingredients}`) ? 'cure' : 'ferment',
    ingredients,
    method,
    minDays: days,
    maxDays: days,
    notes: [makes ? `Makes: ${makes}` : '', `From: ${address}`].filter(Boolean).join('\n'),
  };
}

// What was typed or pasted as a web address, or null. Text shared from an app
// often has words around the link.
export function readLink(text) {
  const typed = text.trim();
  const link = /https?:\/\/\S+/i.exec(typed)?.[0] ?? (/^[^\s/]+\.[a-z]{2,}(?:\/\S*)?$/i.test(typed) ? `https://${typed}` : null);
  try {
    return link ? new URL(link).href : null;
  } catch {
    return null;
  }
}
