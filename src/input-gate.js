// A soft gate reduces noise between notes without abruptly cutting the signal.
class PickupGate extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'threshold', defaultValue: -48, minValue: -80, maxValue: -20, automationRate: 'k-rate' }];
  }
  constructor() {
    super();
    this.energy = 0;
    this.gain = 1;
    this.hold = 0;
  }
  process(inputs, outputs, parameters) {
    const input = inputs[0], output = outputs[0];
    const threshold = 10 ** (parameters.threshold[0] / 20);
    const follow = 1 - Math.exp(-1 / (sampleRate * .01));
    const attack = 1 - Math.exp(-1 / (sampleRate * .003));
    const release = 1 - Math.exp(-1 / (sampleRate * .12));
    for (let i = 0; i < output[0].length; i++) {
      let power = 0;
      for (const channel of input) power += (channel[i] || 0) ** 2;
      this.energy += follow * (power / Math.max(1, input.length) - this.energy);
      const level = Math.sqrt(this.energy);
      if (level > threshold) this.hold = sampleRate * .08;
      else this.hold = Math.max(0, this.hold - 1);
      const target = this.hold ? 1 : Math.min(1, (level / threshold) ** 2);
      this.gain += (target > this.gain ? attack : release) * (target - this.gain);
      for (let c = 0; c < output.length; c++) output[c][i] = (input[c]?.[i] || 0) * this.gain;
    }
    return true;
  }
}
registerProcessor('pickup-gate', PickupGate);
