export function nearestNote(notes, seconds) {
  if (!notes.length || !Number.isFinite(seconds)) return null;
  return notes.reduce((nearest, note) => Math.abs(note.time - seconds) < Math.abs(nearest.time - seconds) ? note : nearest);
}

export function chorusTimestamp(seconds) {
  const milliseconds = Math.round(Math.max(0, seconds) * 1000);
  return `${Math.floor(milliseconds / 60000)}:${((milliseconds % 60000) / 1000).toFixed(3).padStart(6, '0')}`;
}

export function parseChorusTimestamp(value) {
  const match = /^(\d+):([0-5]\d(?:\.\d{1,3})?)$/.exec(value.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function chorusStorageKey(notes) {
  let hash = 2166136261;
  for (const note of notes) {
    hash = Math.imul(hash ^ Math.round(note.time * 1000), 16777619);
    hash = Math.imul(hash ^ note.midi, 16777619);
  }
  return `emostudio-chorus:${notes.length}:${hash >>> 0}`;
}
