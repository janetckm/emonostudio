export const emotionKey = emotion => (emotion || '').trim().toLowerCase();

export function emotionFilters(entries) {
  const groups = new Map();
  for (const entry of entries) {
    const key = emotionKey(entry.emotion);
    if (!groups.has(key)) groups.set(key, {
      key, label: key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Untagged',
      count: 0,
    });
    groups.get(key).count++;
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}
