// A warm bowed-string voice, generated locally without sample downloads.
export function createExpressiveVoice(context, target) {
  const input = context.createGain();
  const room = context.createConvolver();
  const roomLevel = context.createGain();
  roomLevel.gain.value = .12;
  input.connect(target);
  input.connect(room);
  room.connect(roomLevel);
  roomLevel.connect(target);

  const impulse = context.createBuffer(2, Math.ceil(context.sampleRate * .65), context.sampleRate);
  let seed = 5510;
  for (let channel = 0; channel < 2; channel++) {
    const samples = impulse.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      smooth = .65 * smooth + .35 * (seed / 2147483648 - 1);
      const seconds = i / context.sampleRate;
      samples[i] = seconds < .018 ? 0 : smooth * Math.exp(-seconds * 9) * (1 - i / samples.length);
    }
  }
  room.buffer = impulse;

  const real = new Float32Array(17), imaginary = new Float32Array(17);
  for (let harmonic = 1; harmonic < imaginary.length; harmonic++) {
    imaginary[harmonic] = 1 / harmonic ** 1.35 * (harmonic % 2 ? 1 : .7);
  }
  const wave = context.createPeriodicWave(real, imaginary);

  return {
    play(midi, when, length, velocity = .6, onended = () => {}) {
      const start = Math.max(context.currentTime, when);
      const duration = Math.max(.025, length);
      const strength = Math.max(0, Math.min(1, velocity));
      const frequency = 440 * 2 ** ((midi - 69) / 12);
      const attack = Math.min(.065, duration * .3);
      const settle = Math.min(.16, duration * .3);
      const release = Math.max(.07, Math.min(.18, duration * .2));
      const end = start + duration + release;
      const peak = .28 * strength ** .8;
      const envelope = context.createGain();
      const filter = context.createBiquadFilter();
      const carrier = context.createOscillator();
      const body = context.createOscillator();
      const bodyLevel = context.createGain();
      const vibrato = context.createOscillator();
      const vibratoDepth = context.createGain();
      carrier.setPeriodicWave(wave);
      carrier.frequency.value = body.frequency.value = frequency;
      body.type = 'sine';
      body.detune.value = -2;
      bodyLevel.gain.value = .16;
      filter.type = 'lowpass';
      filter.Q.value = .55;
      const brightness = Math.min(6000, frequency * (2.8 + strength * 2.2) + 450);
      filter.frequency.setValueAtTime(brightness * .65, start);
      filter.frequency.linearRampToValueAtTime(brightness, start + attack);
      filter.frequency.linearRampToValueAtTime(brightness * .78, start + duration);
      envelope.gain.setValueAtTime(0, start);
      envelope.gain.linearRampToValueAtTime(peak, start + attack);
      envelope.gain.linearRampToValueAtTime(peak * .78, start + attack + settle);
      envelope.gain.linearRampToValueAtTime(peak * .72, start + duration);
      envelope.gain.setTargetAtTime(0, start + duration, release / 4);
      envelope.gain.setValueAtTime(0, end);

      // Vibrato blooms into longer notes, leaving short notes and pitch onsets clear.
      vibrato.frequency.value = 4.8 + (midi % 5) * .12;
      vibratoDepth.gain.setValueAtTime(0, start);
      vibratoDepth.gain.setValueAtTime(0, start + .18);
      vibratoDepth.gain.linearRampToValueAtTime(6, start + .65);
      vibrato.connect(vibratoDepth);
      vibratoDepth.connect(carrier.detune);
      vibratoDepth.connect(body.detune);
      carrier.connect(filter);
      body.connect(bodyLevel);
      bodyLevel.connect(filter);
      filter.connect(envelope);
      envelope.connect(input);

      let stopped = false;
      const voice = {
        stop() {
          if (stopped) return;
          stopped = true;
          const now = context.currentTime;
          envelope.gain.cancelAndHoldAtTime(now);
          envelope.gain.linearRampToValueAtTime(0, now + .015);
          [carrier, body, vibrato].forEach(source => source.stop(now + .02));
        },
      };
      carrier.onended = () => {
        stopped = true;
        [carrier, body, vibrato, vibratoDepth, bodyLevel, filter, envelope].forEach(node => node.disconnect());
        onended(voice);
      };
      [carrier, body, vibrato].forEach(source => { source.start(start); source.stop(end + .005); });
      return voice;
    },
    silenceRoom() {
      // Drop the old room tail when pausing or seeking, rather than carrying it into the next phrase.
      input.disconnect(room);
      room.disconnect();
      room.buffer = null;
      room.buffer = impulse;
      input.connect(room);
      room.connect(roomLevel);
    },
  };
}
