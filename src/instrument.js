export const FINGERS = ['0', '1L', '1', '2L', '2', '3', '3H', '4'];
export const noteName = n => ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
export const strings = [];
export let STRING_ORDER = [], LANES = [], STRING_COLORS = {}, LANE_LABELS = {};
const colors = ['#9a7953', '#739381', '#b28a3e', '#a17787', '#6596ae', '#b68c6a', '#80925a', '#9b83ab'];
export const defaultTuning = [48, 55, 62, 69, 76, 83, 90, 96];

export function setInstrument(tuning) {
  if (!Array.isArray(tuning) || tuning.length < 1 || tuning.length > 8 ||
      tuning.some(n => !Number.isInteger(n) || n < 24 || n > 96)) return false;
  strings.splice(0, strings.length, ...tuning.map((midi, index) => ({
    id: `string-${index}`, name: noteName(midi).replace(/\d+$/, ''), midi, color: colors[index], index,
  })));
  STRING_ORDER = strings.map(s => s.id);
  LANES = [...STRING_ORDER].reverse().concat('—');
  STRING_COLORS = Object.fromEntries(strings.map(s => [s.id, s.color]));
  STRING_COLORS['—'] = '#a6a294';
  LANE_LABELS = Object.fromEntries(strings.map(s => [s.id, noteName(s.midi)]));
  LANE_LABELS['—'] = 'out';
  return true;
}
setInstrument(defaultTuning.slice(0, 4));

export function fingering(midi) {
  // Prefer the highest playable open pitch, even for a custom string order.
  const s = strings.filter(s => midi >= s.midi && midi - s.midi <= 7)
    .sort((a, b) => b.midi - a.midi || a.index - b.index)[0];
  if (!s) return null;
  const delta = midi - s.midi;
  return { ...s, delta, finger: FINGERS[delta] };
}

export function fitLowerPitch(notes) {
  const outside = shift => notes.reduce((sum, n) => sum + Number(!fingering(n.midi + shift)), 0);
  let shift = 0, remaining = outside(0);
  for (let candidate = -1; candidate >= -36 && remaining; candidate--) {
    const count = outside(candidate);
    if (count < remaining) { shift = candidate; remaining = count; }
  }
  return { shift, remaining };
}
