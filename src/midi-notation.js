// A readable melody transcription on a sixteenth-note grid.
// MIDI performance timing remains unchanged; overlaps use the highest lead note.
export function midiNotation(track, header, { title = 'Melody', transpose = 0, bpm = 120 } = {}) {
  const ppq = header.ppq || 480;
  const meter = header.timeSignatures?.[0]?.timeSignature || [4, 4];
  const barLength = Math.round(meter[0] * 16 / meter[1]);
  if (barLength < 1 || barLength > 128) throw new Error('Unsupported score meter.');
  const onsets = new Map();
  for (const note of track.notes) {
    const start = Math.max(0, Math.round(note.ticks / ppq * 4));
    const length = Math.max(1, Math.round(note.durationTicks / ppq * 4));
    const previous = onsets.get(start);
    if (!previous || note.midi > previous.midi) onsets.set(start, { start, length, midi: note.midi });
  }
  const melody = [...onsets.values()].sort((a, b) => a.start - b.start);
  if (!melody.length) return '';
  if (melody.at(-1).start + melody.at(-1).length > 200000) throw new Error('This melody is too long to display as sheet music.');
  const pitchName = midi => {
    const pitch = Math.round(midi);
    const names = ['=C', '^C', '=D', '^D', '=E', '=F', '^F', '=G', '^G', '=A', '^A', '=B'];
    const octave = Math.floor(pitch / 12) - 1;
    let name = names[((pitch % 12) + 12) % 12];
    if (octave >= 5) name = name.toLowerCase();
    return name + (octave < 4 ? ','.repeat(4 - octave) : "'".repeat(Math.max(0, octave - 5)));
  };
  const bars = [], tokens = [];
  let cursor = 0;
  function append(name, length) {
    while (length > 0) {
      const available = Math.min(length, barLength - cursor % barLength);
      const chunk = [16, 12, 8, 6, 4, 3, 2, 1].find(value => value <= available);
      length -= chunk;
      tokens.push(`${name}${chunk === 1 ? '' : chunk}${length && name !== 'z' ? '-' : ''}`);
      cursor += chunk;
      if (cursor % barLength === 0) { bars.push(tokens.join(' ')); tokens.length = 0; }
    }
  }
  for (const [i, note] of melody.entries()) {
    if (note.start > cursor) append('z', note.start - cursor);
    const length = Math.min(note.length, (melody[i + 1]?.start ?? Infinity) - note.start);
    append(pitchName(note.midi + transpose), length);
  }
  if (tokens.length) bars.push(tokens.join(' '));
  const lines = [];
  for (let i = 0; i < bars.length; i += 4) lines.push(bars.slice(i, i + 4).join(' | ') + (i + 4 >= bars.length ? ' |]' : ' |'));
  const safeTitle = title.replace(/[\r\n]/g, ' ');
  return `X:1\nT:${safeTitle}\nM:${meter[0]}/${meter[1]}\nL:1/16\nQ:1/4=${Math.round(bpm)}\nK:C clef=treble\n${lines.join('\n')}`;
}
