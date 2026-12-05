(function () {
  'use strict';

  // Compare onset-envelope repetitions across short sections. The score's tempo
  // only resolves common half/double-time ambiguity; it is not the detected BPM.
  function detectTempo(windows, rate = 200, reference = 120) {
    const curves = [];
    let onsetCount = 0;
    for (const envelope of windows) {
      const onset = new Float64Array(envelope.length);
      let baseline = 0;
      for (let i = 0; i < envelope.length; i++) {
        baseline = baseline * .9 + envelope[i] * .1;
        onset[i] = Math.max(0, envelope[i] - baseline);
      }
      const peak = Math.max(...onset);
      if (peak < 1e-6) continue;
      for (let i = 1; i < onset.length - 1; i++) {
        if (onset[i] > peak * .2 && onset[i] > onset[i - 1] && onset[i] >= onset[i + 1]) onsetCount++;
      }
      // Remove the DC component so random energy fluctuations do not count as
      // a repeating beat merely because every onset value is positive.
      const mean = onset.reduce((sum, value) => sum + value, 0) / onset.length;
      for (let i = 0; i < onset.length; i++) onset[i] -= mean;
      const curve = new Map();
      for (let lag = Math.floor(rate * 60 / 220) - 1; lag <= Math.ceil(rate * 60 / 40) + 1; lag++) {
        let dot = 0, a = 0, b = 0;
        for (let i = lag; i < onset.length; i++) {
          dot += onset[i] * onset[i - lag]; a += onset[i] ** 2; b += onset[i - lag] ** 2;
        }
        curve.set(lag, dot / (Math.sqrt(a * b) || 1));
      }
      curves.push(curve);
    }
    if (!curves.length || onsetCount < 8) return null;
    const scores = [...curves[0].keys()].map(lag => ({
      lag, score: curves.reduce((sum, curve) => sum + curve.get(lag), 0) / curves.length,
    }));
    const peaks = scores.filter((p, i) => i > 0 && i < scores.length - 1 &&
      p.score > scores[i - 1].score && p.score >= scores[i + 1].score);
    if (!peaks.length) return null;
    const strongest = Math.max(...peaks.map(p => p.score));
    if (strongest < .16) return null;
    const candidates = peaks.filter(p => p.score >= Math.max(.16, strongest * .7));
    candidates.sort((a, b) => {
      const rank = p => p.score - .2 * Math.abs(Math.log2((rate * 60 / p.lag) / reference));
      return rank(b) - rank(a);
    });
    const winner = candidates[0], index = scores.findIndex(p => p.lag === winner.lag);
    const left = scores[index - 1].score, right = scores[index + 1].score;
    const denominator = left - 2 * winner.score + right;
    const correction = denominator ? Math.max(-0.5, Math.min(.5, .5 * (left - right) / denominator)) : 0;
    return { bpm: Number(Math.max(40, Math.min(220, rate * 60 / (winner.lag + correction))).toFixed(1)), confidence: winner.score };
  }

  self.onmessage = ({ data }) => self.postMessage(detectTempo(data.windows, data.rate, data.reference));

})();
