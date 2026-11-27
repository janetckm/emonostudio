export function momentLabel(seconds) {
  seconds = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function parseMoment(value) {
  const match = /^(\d+):([0-5]\d)$/.exec(value.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export async function playArchiveMoment(audio, seconds) {
  if (audio.readyState < 1) {
    await new Promise((resolve, reject) => {
      const cleanup = () => {
        audio.removeEventListener('loadedmetadata', loaded);
        audio.removeEventListener('error', failed);
      };
      const loaded = () => { cleanup(); resolve(); };
      const failed = () => { cleanup(); reject(new Error('This recording could not be opened.')); };
      audio.addEventListener('loadedmetadata', loaded);
      audio.addEventListener('error', failed);
      if (audio.error) failed();
      else audio.load();
    });
  }
  if (!Number.isFinite(seconds) || seconds < 0 || seconds >= audio.duration) throw new Error('Choose a best moment within the recording.');
  audio.currentTime = seconds;
  await audio.play();
}
