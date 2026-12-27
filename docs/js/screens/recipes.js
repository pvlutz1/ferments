import { findRecipes, KINDS, timeText } from '../core/recipes.js';
import { make } from '../dom.js';
import { icon } from '../icons.js';
import { choiceField } from './fields.js';
import { kindTag, title } from './parts.js';

export function recipesScreen(store) {
  const looking = { text: '', kind: '' }; // kept while the site is open
  return async () => {
    const recipes = await store.recipes();
    const list = make('ul', { class: 'rows' });
    const nothing = make('p', { class: 'muted empty', role: 'status' }, 'No recipe matches.');
    function show() {
      const found = findRecipes(recipes, looking);
      nothing.hidden = found.length > 0;
      list.replaceChildren(...found.map((recipe) => make('li', {},
        make('a', { href: `#recipes/${recipe.id}` },
          make('span', { class: 'row-text' },
            make('span', { class: 'row-name' }, recipe.name),
            make('span', { class: 'row-detail' }, timeText(recipe))),
          kindTag(recipe.kind), icon('forward')))));
    }
    const search = make('input', {
      type: 'search', 'aria-label': 'Search recipes', placeholder: 'Search name or ingredient', autocomplete: 'off',
      oninput: () => { looking.text = search.value; show(); },
    });
    search.value = looking.text;
    const kinds = choiceField('Show', { '': 'All', ferment: `${KINDS.ferment}s`, cure: `${KINDS.cure}s` }, looking.kind,
      (kind) => { looking.kind = kind; show(); });
    show();
    return {
      keepScroll: true,
      content: make('div', {},
        make('div', { class: 'title-row' }, title('Recipes'),
          make('a', { class: 'small-button main', href: '#recipes/new' }, icon('plus'), 'New')),
        recipes.length > 0
          ? [make('div', { class: 'finder' }, search, kinds.element), list, nothing]
          : make('div', { class: 'panel' },
            make('p', {}, 'No recipes yet.'),
            make('p', { class: 'muted' }, 'Add your first one, such as dill pickles or a sourdough starter.'),
            make('a', { class: 'button', href: '#recipes/new' }, 'Add a recipe'))),
    };
  };
}
