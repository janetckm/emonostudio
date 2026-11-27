import assignmentRecordingUrl from '../archive_emo/20261121_record.mp3?url';

const audioKey = 'assignment-recording-20261121';
export const archiveAudio = { [audioKey]: assignmentRecordingUrl };

// Sample reflections share the supplied recording, rather than inventing recordings.
export const archiveSeeds = [
  { id: 'archive-assignment-20261121', name: 'Relief after assignments', date: '2026-11-21T12:00:00', emotion: 'relief', reflection: 'working on assignments', bestMoment: 127 },
  { id: 'archive-sample-20261120', name: 'A quiet reset', date: '2026-11-20T12:00:00', emotion: 'calm', reflection: 'A few minutes of music helped me settle after a busy day.', bestMoment: 47, sample: true },
  { id: 'archive-sample-20261118', name: 'Finding my focus', date: '2026-11-18T12:00:00', emotion: 'focused', reflection: 'Kept the practice short and listened carefully to each phrase.', bestMoment: 93, sample: true },
  { id: 'archive-sample-20261116', name: 'One more try', date: '2026-11-16T12:00:00', emotion: 'hopeful', reflection: 'The difficult passage felt smoother today. I want to remember this little step forward.', bestMoment: 181, sample: true },
  { id: 'archive-sample-20261114', name: 'A moment to breathe', date: '2026-11-14T12:00:00', emotion: 'grateful', reflection: 'Made space for music between tasks. This phrase was my favourite moment.', bestMoment: 224, sample: true },
].map(entry => ({ ...entry, audioKey, length: 290.88, dateOnly: true }));

export function mergeArchiveSeeds(entries) {
  const existing = new Set(entries.map(entry => entry.id));
  return [...entries, ...archiveSeeds.filter(entry => !existing.has(entry.id))]
    .sort((a, b) => new Date(a.date) - new Date(b.date));
}
