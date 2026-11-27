export async function estimateBufferTempo(buffer, reference) {
  if (buffer.duration < 8) return null;
  const rate = 200, length = Math.min(24, buffer.duration);
  const starts = [...new Set([0, Math.max(0, (buffer.duration - length) / 2), Math.max(0, buffer.duration - length)])];
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const windows = [];
  for (const start of starts) {
    const envelope = new Float32Array(Math.floor(length * rate));
    const step = buffer.sampleRate / rate;
    for (let frame = 0; frame < envelope.length; frame++) {
      const from = Math.floor(start * buffer.sampleRate + frame * step);
      const to = Math.min(buffer.length, Math.floor(from + step));
      let sum = 0;
      for (let i = from; i < to; i += 4) {
        // Channel energies avoid cancellation in stereo mixes.
        for (const channel of channels) sum += channel[i] ** 2;
      }
      envelope[frame] = Math.sqrt(sum / Math.max(1, (to - from) / 4 * channels.length));
    }
    windows.push(envelope);
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  const worker = new Worker(new URL('./tempo-worker.js', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { worker.terminate(); reject(new Error('Beat analysis timed out.')); }, 20000);
    worker.onmessage = ({ data }) => { clearTimeout(timeout); worker.terminate(); resolve(data); };
    worker.onerror = () => { clearTimeout(timeout); worker.terminate(); reject(new Error('Beat analysis is unavailable.')); };
    worker.postMessage({ windows, rate, reference }, windows.map(w => w.buffer));
  });
}
