// Form fields. Each returns { element, input }, with the label above the input.
import { make } from '../dom.js';

let count = 0;
export const nextId = () => `field-${++count}`;

function labelled(label, hint, input) {
  const hintId = `${input.id}-hint`;
  if (hint) input.setAttribute('aria-describedby', hintId);
  return {
    input,
    element: make('div', { class: 'field' },
      make('label', { for: input.id }, label), input,
      hint ? make('p', { class: 'hint', id: hintId }, hint) : null),
  };
}

export function textField(label, value, { hint, ...properties } = {}) {
  const input = make('input', { id: nextId(), type: 'text', autocomplete: 'off', ...properties });
  input.value = value;
  return labelled(label, hint, input);
}

export function areaField(label, value, { hint, rows = '5' } = {}) {
  const input = make('textarea', { id: nextId(), rows });
  input.value = value;
  return labelled(label, hint, input);
}

export const dayField = (label, value, limits = {}) =>
  textField(label, value, { type: 'date', required: true, ...limits });

// Buttons of which one is chosen. choices is { value: text }.
export function choiceField(legend, choices, value, onchange = () => {}) {
  const name = nextId();
  const element = make('fieldset', { class: 'choices' }, make('legend', {}, legend),
    Object.entries(choices).map(([key, text]) => make('label', {},
      make('input', { type: 'radio', name, value: key, checked: key === value, onchange: () => onchange(key) }),
      make('span', {}, text))));
  return { element, read: () => element.querySelector('input:checked')?.value ?? null };
}

// The usual time: a switch for "ongoing" and a range of days.
export function timeFields({ ongoing, minDays, maxDays }) {
  const number = (label, value) => textField(label, value ?? '', { inputmode: 'numeric', maxlength: '4' });
  const min = number('From (days)', minDays);
  const max = number('To (days)', maxDays);
  const range = make('div', { class: 'pair' }, min.element, max.element);
  const box = make('input', { type: 'checkbox', checked: Boolean(ongoing), onchange: () => { range.hidden = box.checked; } });
  range.hidden = box.checked;
  return {
    element: make('fieldset', {}, make('legend', {}, 'Usual time'),
      make('label', { class: 'check' }, box, make('span', {}, 'Ongoing, like a sourdough starter')), range),
    read: () => ({ ongoing: box.checked, minDays: min.input.value, maxDays: max.input.value }),
  };
}

// A message above the save button when something typed can't be used.
export function errorPlace() {
  const element = make('p', { class: 'error', role: 'alert', hidden: true });
  return {
    element,
    show(text) {
      element.textContent = text;
      element.hidden = !text;
      if (text) element.scrollIntoView({ block: 'center' });
    },
  };
}
