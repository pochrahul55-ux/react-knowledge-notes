import seedNotes from '../data/seedNotes.json';

const STORAGE_KEY = 'fieldnotes-react-library-v1';

function cloneSeedNotes() {
  const now = new Date().toISOString();
  return seedNotes.map((note, index) => ({
    ...note,
    isFavorite: false,
    createdAt: now,
    updatedAt: now,
    sortOrder: index,
  }));
}

export function readLocalNotes() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (error) {
    console.error('Could not read local notes:', error);
  }

  const initial = cloneSeedNotes();
  writeLocalNotes(initial);
  return initial;
}

export function readExistingLocalNotes() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : null;
  } catch (error) {
    console.error('Could not read the local notes backup:', error);
    return null;
  }
}

export function writeLocalNotes(notes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch (error) {
    console.error('Could not save notes in this browser:', error);
    throw new Error('Your browser could not save this note. Check available storage space.');
  }
}

export function makeLocalNoteId() {
  return globalThis.crypto?.randomUUID?.() ?? `note-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function exportNotes(notes) {
  const file = new Blob([JSON.stringify({
    exportedAt: new Date().toISOString(),
    format: 'fieldnotes-backup-v1',
    notes,
  }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `fieldnotes-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}