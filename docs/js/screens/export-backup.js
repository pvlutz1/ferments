import { backupFileName } from '../core/backup.js';
import { dayOf } from '../core/dates.js';

function download(file) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

// Opens the share sheet on the iPhone, and downloads on a computer. Must be
// called from a tap. Returns what to tell the owner.
export async function exportBackup(store) {
  let backup;
  try {
    backup = await store.backup();
  } catch (error) {
    console.error(error);
    return "Your data couldn't be read, so no backup was made. Close the site, open it again and try once more.";
  }
  const file = new File([JSON.stringify(backup)], backupFileName(dayOf(new Date())), { type: 'application/json' });
  const canShare = navigator.canShare?.({ files: [file] }) ?? false;
  if (canShare) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      return error.name === 'AbortError'
        ? 'Canceled. No backup was made.'
        : "The share sheet didn't open. Tap Export backup again.";
    }
  } else {
    download(file);
  }
  await store.noteBackup(backup.exportedAt).catch((error) => console.error(error)); // the backup itself is fine
  return canShare ? `Exported ${file.name}.` : `${file.name} is in your downloads.`;
}
