// Taking, showing and changing the before and after photo of a batch.
import { fitSize, makePhoto, MOMENTS } from '../core/photos.js';
import { button, make } from '../dom.js';
import { nextId } from './fields.js';
import { once, trySave } from './parts.js';

const QUALITY = 0.8;
const FAILED = "That photo couldn't be read. Try another one.";

// Addresses of the photos on the screen. The ones of the screen before are
// given back, or they would stay in the phone's memory.
let addresses = [];
function forgetAddresses() {
  addresses.forEach((address) => URL.revokeObjectURL(address));
  addresses = [];
}
function addressOf(blob) {
  const address = URL.createObjectURL(blob);
  addresses.push(address);
  return address;
}

// Makes a smaller copy, which also leaves out the place where it was taken.
async function shrink(file) {
  const address = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const { width, height } = fitSize(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width, height });
    canvas.getContext('2d').drawImage(image, 0, 0, width, height);
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', QUALITY); });
    canvas.width = 0; // iPhones keep the memory of a canvas for a while
    if (!blob) throw new Error('No picture was made');
    return await blob.arrayBuffer();
  } finally {
    URL.revokeObjectURL(address);
  }
}

// A button that opens the iPhone's choice of camera or photo library.
function pickButton(text, label, onpick, onfail) {
  const id = nextId();
  const input = make('input', {
    id, class: 'visually-hidden', type: 'file', accept: 'image/*', 'aria-label': label,
    oninput: (event) => event.stopPropagation(), // it isn't part of a form's draft
    onchange: once(async () => {
      const [file] = input.files;
      if (!file) return;
      onfail('');
      try {
        await onpick(await shrink(file));
      } catch (error) {
        console.warn(error);
        onfail(FAILED);
      } finally {
        input.value = '';
      }
    }),
  });
  return [input, make('label', { class: 'small-button', for: id }, text)];
}

function picture(data, moment) {
  const address = addressOf(new Blob([data], { type: 'image/jpeg' }));
  const text = `${MOMENTS[moment]} photo`;
  const large = make('dialog', { class: 'large-photo', 'aria-label': text, onclick: () => large.close() },
    make('img', { src: address, alt: text }), button('Close', () => {}, 'small-button'));
  return [make('button', { type: 'button', class: 'photo', 'aria-label': `Show the ${moment} photo larger`, onclick: () => large.showModal() },
    make('img', { src: address, alt: '' })), large];
}

// A photo in a form. It is kept only when the form is saved. read() returns
// the data or null.
export function photoField(moment) {
  forgetAddresses();
  let data = null;
  const place = make('div', { class: 'photo-field' });
  const message = make('p', { class: 'error', role: 'status' });
  function show() {
    const pick = pickButton(data ? 'Change photo' : 'Add a photo', `${MOMENTS[moment]} photo`, (picked) => {
      data = picked;
      show();
    }, (text) => { message.textContent = text; });
    place.replaceChildren(...(data ? picture(data, moment) : []), make('div', { class: 'photo-buttons' }, pick,
      data ? button('Remove', () => { data = null; show(); }, 'small-button') : null));
  }
  show();
  return {
    element: make('fieldset', {}, make('legend', {}, `${MOMENTS[moment]} photo`), place, message),
    read: () => data,
  };
}

// Both photos of a batch, side by side. An active one has no after photo yet.
export function photosSection(store, batch, photos) {
  forgetAddresses();
  const isPast = batch.finishedOn !== null;
  const place = make('div', { class: 'photos' });
  const message = make('p', { class: 'error', role: 'status' });
  const problem = make('div');
  const notice = make('div');
  const current = Object.fromEntries(photos.map(({ moment, data }) => [moment, data]));

  async function change(moment, data) {
    const save = () => (data ? store.savePhoto(makePhoto(batch.id, moment, data)) : store.deletePhoto(batch.id, moment));
    if (!(await trySave(store, problem, save))) return;
    const old = current[moment];
    current[moment] = data;
    notice.replaceChildren(old ? make('p', { class: 'removed', role: 'status' }, data ? 'Photo changed. ' : 'Photo removed. ',
      button('Undo', once(() => change(moment, old)), 'link')) : '');
    show();
  }

  function show() {
    const moments = Object.keys(MOMENTS).filter((moment) => moment === 'before' || isPast || current[moment]);
    place.replaceChildren(...moments.map((moment) => {
      const data = current[moment];
      return make('div', {},
        make('h3', {}, MOMENTS[moment]),
        data ? picture(data, moment) : null,
        make('div', { class: 'photo-buttons' },
          pickButton(data ? 'Change' : 'Add a photo', `${MOMENTS[moment]} photo`, (picked) => change(moment, picked),
            (text) => { message.textContent = text; }),
          data ? make('button', {
            type: 'button', class: 'small-button', 'aria-label': `Remove the ${moment} photo`, onclick: once(() => change(moment, null)),
          }, 'Remove') : null));
    }));
  }
  show();
  return make('section', {}, make('h2', {}, isPast ? 'Before and after' : 'Photo'), place, message, notice, problem);
}
