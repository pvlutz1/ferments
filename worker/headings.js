// Finds a recipe on a page without recipe data, by its headings. The result
// has the same form as the recipe data of other pages. Its texts may still
// hold HTML entities, which the site turns into plain text.
const INGREDIENTS = /^ingredients?(?: list)?$/i;
const METHOD = /^(?:instructions?|directions?|methods?|steps|preparation|procedure|how to make (?:it|this))$/i;
const MAX_LINES = 80;

const plain = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ').trim();
const label = (html) => plain(html).replace(/:$/, '').trim();

// The lines after a heading, until the box around it ends, or a heading of the
// same or a higher level comes, or `end` is reached.
function linesAfter(html, { start, level }, end) {
  const lines = [];
  let text = '';
  let depth = 0;
  const finishLine = () => {
    const line = plain(text);
    if (line) lines.push(line);
    text = '';
  };
  const part = html.slice(start, end)
    .replace(/<!--[^]*?-->|<(script|style|noscript|svg|iframe|button|form|nav)\b[^]*?<\/\1>/gi, ' ');
  for (const [piece, close, tag] of part.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>|[^<]+|</gi)) {
    if (!tag) {
      text += piece;
      continue;
    }
    const name = tag.toLowerCase();
    if (/^(?:p|li|ul|ol|br|tr|h[1-6]|div|section|article|main|aside|footer)$/.test(name)) finishLine();
    const isHeading = /^h[1-6]$/.test(name) && !close;
    if (isHeading && lines.length > 0 && Number(name[1]) <= level) break;
    if (/^(?:div|section|article|main|aside|footer)$/.test(name)) {
      depth += close ? -1 : 1;
      if (depth < 0) {
        if (lines.length > 0) break;
        depth = 0; // only the heading was in that box
      }
    }
    if (lines.length >= MAX_LINES) break;
  }
  finishLine();
  return lines.slice(0, MAX_LINES);
}

function pageName(html) {
  const top = label(/<h1\b[^>]*>([^]*?)<\/h1>/i.exec(html)?.[1] ?? '');
  const tag = /<meta\b[^>]*\bproperty=["']og:title["'][^>]*>/i.exec(html)?.[0] ?? '';
  const shared = plain(/\bcontent=(["'])([^]*?)\1/i.exec(tag)?.[2] ?? '');
  return top && (!shared || shared.toLowerCase().includes(top.toLowerCase())) ? top : shared;
}

export function recipeFromHeadings(html) {
  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([^]*?)<\/h\1>/gi)].map((match) => ({
    level: Number(match[1]), text: label(match[2]), at: match.index, start: match.index + match[0].length,
  }));
  for (const [index, heading] of headings.entries()) {
    if (!INGREDIENTS.test(heading.text)) continue;
    const method = headings.slice(index + 1).find(({ text }) => METHOD.test(text));
    if (!method) return null;
    const recipeIngredient = linesAfter(html, heading, method.at);
    const recipeInstructions = linesAfter(html, method, html.length);
    if (recipeIngredient.length > 0 && recipeInstructions.length > 0) {
      return { '@type': 'Recipe', name: pageName(html), recipeIngredient, recipeInstructions };
    }
  }
  return null;
}
