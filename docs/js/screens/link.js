// Filling in a new recipe from a web page.
import { readLink, readRecipe } from '../core/import-recipe.js';
import { button, make } from '../dom.js';
import { HELPER_ADDRESS } from '../helper-address.js';
import { goBack, goInstead } from '../router.js';
import { errorPlace, textField } from './fields.js';
import { once, title } from './parts.js';

const TIMEOUT_MS = 20_000;
export const LINK_DRAFT = 'recipe-link';
export const hasHelper = HELPER_ADDRESS !== '';

// Returns the fields of the recipe, or throws an Error with what to tell the owner.
async function fetchRecipe(link) {
  let response;
  let body;
  try {
    response = await fetch(`${HELPER_ADDRESS}/recipe?url=${encodeURIComponent(link)}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS), referrerPolicy: 'no-referrer', credentials: 'omit',
    });
    body = await response.json();
  } catch (error) {
    console.warn(error);
    throw new Error(navigator.onLine ? "The page couldn't be read just now. Try again in a minute." : "You're offline. Reading a link needs a connection.");
  }
  if (!response.ok) {
    throw new Error(body.error === 'address' ? "That address can't be read. Copy the link of the recipe page itself."
      : "That website didn't let the page be read. You can still copy the recipe over by hand.");
  }
  const recipe = readRecipe(body.data, link);
  if (!recipe) throw new Error("No recipe was found on that page in a form that can be read. You can still copy it over by hand.");
  return recipe;
}

export const linkScreen = (drafts) => async () => {
  const link = textField('Link to the recipe', '', {
    type: 'url', inputmode: 'url', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Paste it here',
  });
  const error = errorPlace();
  const submit = make('button', { type: 'submit', class: 'button' }, 'Read recipe');
  const read = once(async () => {
    const address = readLink(link.input.value);
    error.show(address ? '' : 'Paste a web address, such as https://example.com/pickles.');
    if (!address) return;
    submit.disabled = true;
    submit.textContent = 'Reading…';
    try {
      const recipe = await fetchRecipe(address);
      if (!submit.isConnected) return; // canceled in the meantime
      drafts.write(LINK_DRAFT, recipe);
      goInstead('recipes/new?from=link');
    } catch (problem) {
      error.show(problem.message);
    } finally {
      submit.disabled = false;
      submit.textContent = 'Read recipe';
    }
  });
  return {
    tabs: false,
    content: make('form', { novalidate: true, onsubmit: (event) => { event.preventDefault(); read(); } },
      button('Cancel', () => goBack('recipes'), 'back'),
      title('Add from a link'),
      make('p', {}, 'The recipe is filled in for you to check and change before you save it.'),
      link.element, error.element, submit,
      make('a', { class: 'button secondary', href: '#recipes/new' }, 'Type it in instead')),
  };
};
