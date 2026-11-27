import gateUrl from './input-gate.js?url';

export function inputErrorMessage(error) {
  const messages = {
    NotAllowedError: 'Microphone access is blocked. Open this site’s permissions, allow Microphone, and try again. Also check Windows Settings → Privacy & security → Microphone.',
    NotFoundError: 'No audio input was found. Connect your USB audio interface and check that Windows lists it as a recording device.',
    NotReadableError: 'The audio device could not be opened. Close other apps using it, disable exclusive mode in Windows sound settings, and reconnect the interface.',
    OverconstrainedError: 'The selected input is no longer available. Select Default input and reconnect.',
    SecurityError: 'Audio input requires localhost or HTTPS. Open the localhost address printed by start.bat.',
  };
  return messages[error.name] || `Could not connect audio (${error.name || 'Error'}): ${error.message || 'Try reconnecting your audio interface.'}`;
}

export async function createInputProcessing(context, destination) {
  const inlet = context.createGain();
  const dry = context.createGain(), wet = context.createGain();
  dry.gain.value = 0;
  const highpass = context.createBiquadFilter();
  highpass.type = 'highpass'; highpass.frequency.value = 85; highpass.Q.value = .707;
  const hum = context.createBiquadFilter(), harmonic = context.createBiquadFilter();
  hum.type = harmonic.type = 'notch'; hum.Q.value = harmonic.Q.value = 20;
  const lowpass = context.createBiquadFilter();
  lowpass.type = 'lowpass'; lowpass.frequency.value = 6500; lowpass.Q.value = .707;
  let gate = null;
  try {
    await context.audioWorklet.addModule(gateUrl);
    gate = new AudioWorkletNode(context, 'pickup-gate');
  } catch (error) {
    console.warn('Noise gate unavailable; pickup filters and limiter remain available.', error);
  }
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -6; limiter.knee.value = 3; limiter.ratio.value = 12;
  limiter.attack.value = .003; limiter.release.value = .15;
  inlet.connect(dry); dry.connect(destination);
  inlet.connect(highpass); highpass.connect(hum); hum.connect(harmonic); harmonic.connect(lowpass);
  lowpass.connect(gate || limiter);
  if (gate) gate.connect(limiter);
  limiter.connect(wet); wet.connect(destination);
  return {
    inlet, gateAvailable: Boolean(gate),
    update({ enabled, threshold, humHz, toneHz }) {
      const now = context.currentTime;
      dry.gain.setTargetAtTime(enabled ? 0 : 1, now, .015);
      wet.gain.setTargetAtTime(enabled ? 1 : 0, now, .015);
      hum.frequency.setTargetAtTime(Number(humHz) || 50, now, .015);
      harmonic.frequency.setTargetAtTime((Number(humHz) || 50) * 2, now, .015);
      hum.Q.value = harmonic.Q.value = humHz ? 20 : .0001;
      // An allpass setting bypasses the hum filters without breaking the graph.
      hum.type = harmonic.type = humHz ? 'notch' : 'allpass';
      lowpass.frequency.setTargetAtTime(toneHz, now, .015);
      gate?.parameters.get('threshold').setTargetAtTime(threshold, now, .015);
    },
  };
}
