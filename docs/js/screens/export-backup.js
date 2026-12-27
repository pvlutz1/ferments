import { backupFileName } from '../core/backup.js';
import { dayOf } from '../core/dates.js';

function download(file) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

// A backup that is ready to be shared. With many photos, making it can take so
// long that the iPhone no longer counts the tap. The next tap then uses it.
let waiting = null;
const WAIT_MS = 60_000;

async function prepare(store) {
  if (waiting && Date.now() - waiting.at < WAIT_MS && waiting.changedAt === (await store.status()).changedAt) return waiting;
  const { changedAt } = await store.status();
  const backup = await store.backup();
  const file = new File([JSON.stringify(backup)], backupFileName(dayOf(new Date())), { type: 'application/json' });
  return { file, changedAt, exportedAt: backup.exportedAt, at: Date.now() };
}

// Opens the share sheet on the iPhone, and downloads on a computer. Must be
// called from a tap. Returns what to tell the owner.
export async function exportBackup(store) {
  let ready;
  try {
    ready = await prepare(store);
    waiting = null;
  } catch (error) {
    console.error(error);
    return "Your data couldn't be read, so no backup was made. Close the site, open it again and try once more.";
  }
  const { file, exportedAt } = ready;
  const canShare = navigator.canShare?.({ files: [file] }) ?? false;
  if (canShare) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name === 'AbortError') return 'Canceled. No backup was made.';
      waiting = ready;
      return 'The backup is ready. Tap Export backup once more to save it.';
    }
  } else {
    download(file);
  }
  await store.noteBackup(exportedAt).catch((error) => console.error(error)); // the backup itself is fine
  return canShare ? `Exported ${file.name}.` : `${file.name} is in your downloads.`;
}
