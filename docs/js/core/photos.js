// The before and after photo of a batch: { id, batchId, moment, type, data },
// where data is an ArrayBuffer. Backup files hold the data as Base64 text.
export const MOMENTS = { before: 'Before', after: 'After' };
export const LONGEST_SIDE = 1400;
const TYPE = 'image/jpeg';
const PIECE = 0x8000;

export const photoId = (batchId, moment) => `${batchId}/${moment}`;
export const makePhoto = (batchId, moment, data) => ({ id: photoId(batchId, moment), batchId, moment, type: TYPE, data });

// Never enlarges.
export function fitSize(width, height) {
  const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function toText({ data, ...photo }) {
  const bytes = new Uint8Array(data);
  let letters = '';
  for (let at = 0; at < bytes.length; at += PIECE) letters += String.fromCharCode(...bytes.subarray(at, at + PIECE));
  return { ...photo, data: btoa(letters) };
}

// Checks a photo from a backup file. Returns null when something is wrong.
export function fromText(photo, batchIds) {
  const { id, batchId, moment, type, data } = photo ?? {};
  if (!batchIds.has(batchId) || !Object.hasOwn(MOMENTS, String(moment)) || id !== photoId(batchId, moment)) return null;
  if (type !== TYPE || typeof data !== 'string') return null;
  try {
    const bytes = Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0));
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
    return isJpeg ? makePhoto(batchId, moment, bytes.buffer) : null;
  } catch {
    return null;
  }
}
