import { detectTempo } from './tempo-detection.js';
self.onmessage = ({ data }) => self.postMessage(detectTempo(data.windows, data.rate, data.reference));
