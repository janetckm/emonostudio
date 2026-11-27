// Soft struck tines: a rounded fundamental and quietly ringing upper partials.
export function createMusicBoxVoice(context, target) {
  return {
    play(midi, when, length, velocity = .6, onended = () => {}) {
      const start = Math.max(context.currentTime, when);
      const duration = Math.max(.025, Math.min(3, length));
      const end = start + duration + .12;
      const frequency = Math.min(context.sampleRate * .45, 440 * 2 ** ((midi - 69) / 12));
      const peak = .28 * Math.max(0, Math.min(1, velocity)) ** .8;
      const partials = [[1, 1, .7], [2, .18, .3], [3.97, .055, .14]]
        .filter(([ratio]) => frequency * ratio < context.sampleRate / 2)
        .map(([ratio, level, decay]) => {
          const source = context.createOscillator();
          const envelope = context.createGain();
          source.type = 'sine';
          source.frequency.value = frequency * ratio;
          envelope.gain.setValueAtTime(0, start);
          envelope.gain.linearRampToValueAtTime(peak * level, start + .006);
          envelope.gain.exponentialRampToValueAtTime(Math.max(.00001, peak * level * Math.exp(-duration / decay)), start + duration);
          envelope.gain.linearRampToValueAtTime(0, end);
          source.connect(envelope);
          envelope.connect(target);
          return { source, envelope };
        });
      let stopped = false;
      const voice = {
        stop() {
          if (stopped) return;
          stopped = true;
          const now = context.currentTime;
          partials.forEach(({ source, envelope }) => {
            envelope.gain.cancelAndHoldAtTime(now);
            envelope.gain.linearRampToValueAtTime(0, now + .015);
            source.stop(now + .02);
          });
        },
      };
      partials[0].source.onended = () => {
        stopped = true;
        partials.forEach(({ source, envelope }) => { source.disconnect(); envelope.disconnect(); });
        onended(voice);
      };
      partials.forEach(({ source }) => { source.start(start); source.stop(end + .005); });
      return voice;
    },
    silenceRoom() { /* No room tail: each ringing tine is stopped with its note. */ },
  };
}
