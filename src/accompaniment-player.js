import { SoundTouch, SimpleFilter } from 'soundtouchjs';

// Stream stereo audio with independent time stretching and pitch shifting.
export function playAccompaniment(context, buffer, target, { when, offset, tempo, semitones }, onended) {
  if (tempo === 1 && semitones === 0) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(target);
    source.onended = () => { source.disconnect(); onended(source); };
    source.start(when, offset);
    return source;
  }
  const stretch = new SoundTouch();
  stretch.stretch.setParameters(context.sampleRate, 0, 0, 8);
  stretch.rate = buffer.sampleRate / context.sampleRate;
  stretch.tempo = tempo;
  stretch.pitchSemitones = semitones;
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0);
  // SoundTouch needs lookahead, including padding to flush the last short phrase.
  const source = {
    extract(samples, frames, position) {
      const count = Math.max(0, Math.min(frames, buffer.length + 32768 - position));
      for (let i = 0; i < count; i++) {
        samples[i * 2] = left[position + i] || 0;
        samples[i * 2 + 1] = right[position + i] || 0;
      }
      return count;
    },
  };
  const filter = new SimpleFilter(source, stretch);
  filter.sourcePosition = Math.floor(offset * buffer.sampleRate);
  const node = context.createScriptProcessor(1024, 2, 2);
  const samples = new Float32Array(2048);
  const end = when + (buffer.duration - offset) / tempo;
  let stopped = false;
  const player = {
    stop() {
      if (stopped) return;
      stopped = true;
      node.onaudioprocess = null;
      node.disconnect();
      filter.clear();
      onended(player);
    },
  };
  node.onaudioprocess = event => {
    const outputL = event.outputBuffer.getChannelData(0);
    const outputR = event.outputBuffer.getChannelData(1);
    outputL.fill(0); outputR.fill(0);
    const blockTime = event.playbackTime;
    const first = Math.max(0, Math.min(outputL.length, Math.ceil((when - blockTime) * context.sampleRate)));
    const last = Math.max(first, Math.min(outputL.length, Math.ceil((end - blockTime) * context.sampleRate)));
    if (blockTime >= end) { player.stop(); return; }
    if (last <= first) return;
    const frames = filter.extract(samples, last - first);
    for (let i = 0; i < frames; i++) {
      outputL[first + i] = samples[i * 2];
      outputR[first + i] = samples[i * 2 + 1];
    }
  };
  node.connect(target);
  return player;
}
