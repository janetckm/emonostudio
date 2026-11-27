import { DemucsProcessor, CONSTANTS } from 'demucs-web';
import { Mp3Encoder } from '@breezystack/lamejs';

const MODEL_URL = CONSTANTS.DEFAULT_MODEL_URL;
const MODEL_CACHE = 'emostudio-stem-model-v1';
const MODEL_RATE = CONSTANTS.SAMPLE_RATE;
const MAX_SECONDS = 360;
const MAX_BYTES = 100 * 1024 * 1024;
const MP3_BITRATE = 192;
const ORT_PATH = `${import.meta.env.BASE_URL}ort/`;

let ortPromise = null;

// ONNX Runtime is loaded from public/ort at run time rather than bundled, so
// the build does not carry a second copy of its 42 MB of WebAssembly.
function loadRuntime() {
  if (!ortPromise) {
    ortPromise = import(/* @vite-ignore */ `${ORT_PATH}ort.bundle.min.mjs`).then((module) => {
      const runtime = module.env ? module : module.default;
      runtime.env.logLevel = 'error';
      runtime.env.wasm.wasmPaths = ORT_PATH;
      if (globalThis.crossOriginIsolated) {
        runtime.env.wasm.numThreads = Math.min(8, Math.max(2, navigator.hardwareConcurrency || 4));
      }
      return runtime;
    });
  }
  return ortPromise;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const slug = (text) => text.replace(/\.[^.]+$/, '').replace(/[^\w\s.-]/g, '').trim() || 'stem';

export function initSplitTool(root, { icon, onUseAccompaniment }) {
  root.innerHTML = `
    <div class="page-heading">
      <div>
        <div class="eyebrow"><span></span> TAKE THE SONG APART</div>
        <h1>Split into <em>vocals</em> and <em>instrumental.</em></h1>
        <p>Drop a finished track. Get the two parts back, ready to play along with.</p>
      </div>
    </div>
    <div class="panel split-panel">
      <div id="stem-drop" class="dropzone" tabindex="0" role="button" aria-label="Upload an audio track to split">
        <div class="upload-circle">${icon('arrow')}</div>
        <strong>Drop your audio track here</strong>
        <span>or <u>browse files</u></span>
        <small>FLAC, MP3, WAV, M4A, OGG · up to 100 MB and 6 minutes</small>
      </div>
      <input id="stem-file" type="file" accept="audio/*,.flac,.mp3,.wav,.m4a,.ogg" hidden>
      <div id="stem-loaded" hidden>
        <div class="split-file">
          <div class="audio-file-row">
            <div class="file-icon">${icon('music')}</div>
            <div><strong id="stem-name"></strong><small id="stem-length"></small></div>
            <button id="stem-replace" class="text-button">Replace</button>
          </div>
          <canvas id="stem-waveform" height="65"></canvas>
        </div>
        <div class="split-run">
          <button id="run-split" class="split-button">${icon('layers')} Separate into two parts</button>
          <span class="split-hint" id="stem-backend"></span>
        </div>
      </div>
      <div class="split-progress" id="stem-progress" hidden>
        <div class="split-bar"><i id="stem-bar"></i></div>
        <span class="split-status" id="stem-status"></span>
      </div>
      <div class="stem-grid" id="stem-results" hidden></div>
      <p class="split-note" id="stem-note">
        Separation runs entirely in this browser using HTDemucs. The first run downloads a
        172 MB model once and keeps it, so later splits work offline. Nothing is uploaded.
      </p>
    </div>`;

  const $ = (id) => root.querySelector(`#${id}`);
  const drop = $('stem-drop');
  const progress = $('stem-progress');
  const results = $('stem-results');
  const runButton = $('run-split');

  let context = null;
  let processor = null;
  let track = null;
  let stems = null;
  let busy = false;
  let playing = null;

  function nameOf() {
    return $('stem-name').textContent || 'track';
  }

  function setBackend() {
    const gpu = Boolean(navigator.gpu);
    $('stem-backend').textContent = gpu
      ? 'Runs on your graphics card · nothing is uploaded'
      : 'No WebGPU in this browser, so this will be slow. Chrome or Edge is faster.';
  }

  function setStatus(text, progressValue) {
    progress.hidden = false;
    $('stem-status').textContent = text;
    $('stem-bar').style.width = `${Math.round(Math.min(1, Math.max(0, progressValue || 0)) * 100)}%`;
  }

  function resetStems() {
    stopPlayback();
    stems = null;
    results.hidden = true;
    results.replaceChildren();
    progress.hidden = true;
  }

  function stopPlayback() {
    if (playing) { playing.stop(); playing = null; }
  }

  /* ---------- audio in ---------- */

  function audioContext() {
    if (!context) {
      try { context = new AudioContext({ sampleRate: MODEL_RATE, latencyHint: 'playback' }); }
      catch { context = new AudioContext(); }
    }
    return context;
  }

  async function decode(file) {
    const decoded = await audioContext().decodeAudioData(await file.arrayBuffer());
    if (decoded.sampleRate === MODEL_RATE) return decoded;
    // Safety net: the model only accepts 44.1 kHz, so resample if the browser
    // ignored the requested rate.
    const frames = Math.ceil(decoded.duration * MODEL_RATE);
    const offline = new OfflineAudioContext(2, frames, MODEL_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    return offline.startRendering();
  }

  async function loadFile(file) {
    if (!file) return;
    if (file.size > MAX_BYTES) return window.alert('Please choose an audio file smaller than 100 MB.');
    drop.classList.add('loading');
    drop.querySelector('strong').textContent = 'Opening your track…';
    try {
      const decoded = await decode(file);
      if (decoded.duration > MAX_SECONDS + .5) {
        return window.alert(`This tool separates tracks of up to six minutes. That file is ${clock(decoded.duration)}, so trim it first.`);
      }
      track = { name: file.name, buffer: decoded };
      resetStems();
      $('stem-name').textContent = file.name;
      $('stem-length').textContent = `${clock(decoded.duration)} · ${decoded.numberOfChannels > 1 ? 'stereo' : 'mono'}`;
      drop.hidden = true;
      $('stem-loaded').hidden = false;
      drawWave($('stem-waveform'), decoded, '#cfc7ae', 65);
      setBackend();
      $('stem-note').textContent = 'Separation runs entirely in this browser using HTDemucs. The first run downloads a 172 MB model once and keeps it, so later splits work offline. Nothing is uploaded.';
    } catch {
      window.alert('That audio could not be opened. Try a WAV, MP3, or FLAC file.');
    } finally {
      drop.classList.remove('loading');
      drop.querySelector('strong').textContent = 'Drop your audio track here';
      $('stem-file').value = '';
    }
  }

  /* ---------- the model ---------- */

  async function modelBytes(onProgress) {
    let store = null;
    try { store = await caches.open(MODEL_CACHE); } catch { store = null; }
    if (store) {
      const hit = await store.match(MODEL_URL).catch(() => null);
      if (hit) { onProgress({ cached: true }); return hit.arrayBuffer(); }
    }
    const response = await fetch(MODEL_URL);
    if (!response.ok) throw new Error(`the model download failed (HTTP ${response.status})`);
    const total = Number(response.headers.get('Content-Length')) || 0;
    const [forCache, forRead] = response.body.tee();
    let cacheTask = Promise.resolve();
    if (store) cacheTask = store.put(MODEL_URL, new Response(forCache)).catch(() => { forCache.cancel().catch(() => {}); });
    else forCache.cancel().catch(() => {});
    const reader = forRead.getReader();
    let loaded = 0;
    if (total) {
      const bytes = new Uint8Array(total);
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes.set(value, loaded);
        loaded += value.length;
        onProgress({ loaded, total });
      }
      await cacheTask;
      return bytes.buffer;
    }
    const chunks = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.length;
      onProgress({ loaded, total });
    }
    await cacheTask;
    const bytes = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    return bytes.buffer;
  }

  async function createProcessor(providers, proxy) {
    const runtime = await loadRuntime();
    runtime.env.wasm.proxy = proxy;
    return new DemucsProcessor({
      ort: runtime,
      sessionOptions: { executionProviders: providers, graphOptimizationLevel: 'basic' },
    });
  }

  async function ensureProcessor() {
    if (processor) return;
    setStatus('Downloading the separation model…', 0);
    const bytes = await modelBytes(({ loaded = 0, total = 0, cached }) => {
      if (cached) setStatus('Using the model already saved in this browser…', 0);
      else setStatus(`Downloading the separation model… ${Math.round((loaded / total) * 100)}%`, total ? loaded / total : 0);
    });
    setStatus('Waking the model up…', 0);
    // WebGPU keeps the page responsive and the clip runs on the CPU otherwise,
    // in a worker so the interface does not freeze mid-separation.
    processor = await createProcessor(navigator.gpu ? ['webgpu', 'wasm'] : ['wasm'], !navigator.gpu);
    await processor.loadModel(bytes);
  }

  /* ---------- separation ---------- */

  function sumTracks(tracks, frames, rate) {
    const buffer = audioContext().createBuffer(2, frames, rate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    for (const part of tracks) {
      const partLeft = part.left;
      const partRight = part.right;
      for (let i = 0; i < frames; i++) { left[i] += partLeft[i]; right[i] += partRight[i]; }
    }
    return buffer;
  }

  async function runSeparation() {
    if (!track || busy) return;
    busy = true;
    stopPlayback();
    resetStems();
    runButton.disabled = true;
    try {
      await ensureProcessor();
      const input = track.buffer;
      const left = input.getChannelData(0);
      const right = input.numberOfChannels > 1 ? input.getChannelData(1) : left;
      processor.onProgress = ({ progress: part }) => setStatus(`Separating the track… ${Math.round(part * 100)}%`, part);
      setStatus('Separating the track…', 0);
      const parts = await processor.separate(left, right);
      const frames = parts.vocals.left.length;
      setStatus('Putting the two parts together…', 1);
      stems = {
        vocals: sumTracks([parts.vocals], frames, MODEL_RATE),
        instrumental: sumTracks([parts.drums, parts.bass, parts.other], frames, MODEL_RATE),
      };
      renderStems();
      progress.hidden = true;
    } catch (error) {
      progress.hidden = true;
      window.alert(`The track could not be separated: ${error.message}. Check your connection for the first run, then try again.`);
    } finally {
      busy = false;
      runButton.disabled = false;
    }
  }

  function renderStems() {
    results.hidden = false;
    results.replaceChildren();
    playing = null;
    const cards = [
      { key: 'instrumental', label: 'Instrumental', color: '#bfa76a' },
      { key: 'vocals', label: 'Vocals', color: '#c99a92' },
    ];
    for (const card of cards) card.element = buildCard(card);
    for (const card of cards) results.append(card.element);
    // draw after appending, once the cards have a real width on screen
    for (const card of cards) drawWave(card.element.querySelector('canvas'), stems[card.key], card.color, 52);
    results.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function buildCard({ key, label }) {
    const buffer = stems[key];
    const element = document.createElement('article');
    element.className = 'stem-card';
    element.innerHTML = `
      <header><h3>${label}</h3><span>${clock(buffer.duration)}</span></header>
      <canvas></canvas>
      <div class="stem-transport">
        <button class="stem-play" aria-label="Play ${label}">${icon('play')}</button>
        <input class="stem-seek" type="range" min="0" max="1000" value="0" aria-label="Seek within ${label}">
        <span class="stem-time">0:00</span>
      </div>
      <div class="stem-exports">
        <button class="stem-button stem-wav">${icon('down')} WAV</button>
        <button class="stem-button stem-mp3">${icon('down')} MP3</button>
      </div>
      <button class="stem-button stem-use">Send the ${label.toLowerCase()} to Express Studio ${icon('chevron')}</button>`;

    const playButton = element.querySelector('.stem-play');
    const seek = element.querySelector('.stem-seek');
    const time = element.querySelector('.stem-time');
    let node = null;
    let startedAt = 0;
    let offset = 0;

    const tick = () => {
      if (!node) return;
      const at = Math.min(buffer.duration, offset + audioContext().currentTime - startedAt);
      seek.value = String(Math.round((at / buffer.duration) * 1000));
      time.textContent = clock(at);
      if (at >= buffer.duration) return play.stop();
      play.frame = requestAnimationFrame(tick);
    };
    const play = {
      frame: 0,
      stop() {
        if (node) { try { node.stop(); } catch { /* already stopped */ } node.disconnect(); }
        node = null;
        cancelAnimationFrame(play.frame);
        playButton.innerHTML = icon('play');
        playButton.setAttribute('aria-label', `Play ${label}`);
        if (playing === play) playing = null;
      },
      start() {
        const context = audioContext();
        if (context.state === 'suspended') context.resume();
        if (playing && playing !== play) playing.stop();
        node = context.createBufferSource();
        node.buffer = buffer;
        node.connect(context.destination);
        startedAt = context.currentTime;
        node.start(0, offset);
        node.onended = () => play.stop();
        playButton.innerHTML = icon('pause');
        playButton.setAttribute('aria-label', `Pause ${label}`);
        playing = play;
        cancelAnimationFrame(play.frame);
        play.frame = requestAnimationFrame(tick);
      },
    };

    playButton.onclick = () => (node ? play.stop() : play.start());
    seek.oninput = () => {
      offset = (Number(seek.value) / 1000) * buffer.duration;
      time.textContent = clock(offset);
      if (node) play.start();
    };
    element.querySelector('.stem-wav').onclick = () => download(key, label, 'wav', element);
    element.querySelector('.stem-mp3').onclick = () => download(key, label, 'mp3', element);
    element.querySelector('.stem-use').onclick = () => {
      stopPlayback();
      onUseAccompaniment(buffer, `${slug(nameOf())} · ${label.toLowerCase()}`);
    };
    return element;
  }

  function toInt16(channel) {
    const out = new Int16Array(channel.length);
    for (let i = 0; i < channel.length; i++) {
      const sample = channel[i] < -1 ? -1 : channel[i] > 1 ? 1 : channel[i];
      out[i] = sample * 32767;
    }
    return out;
  }

  async function encodeWav(buffer, onProgress) {
    const left = toInt16(buffer.getChannelData(0));
    const right = toInt16(buffer.getChannelData(1));
    const frames = left.length;
    const bytes = new ArrayBuffer(44 + frames * 4);
    const view = new DataView(bytes);
    const tag = (offset, text) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
    tag(0, 'RIFF'); view.setUint32(4, 36 + frames * 4, true); tag(8, 'WAVE');
    tag(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
    view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * 4, true);
    view.setUint16(32, 4, true); view.setUint16(34, 16, true);
    tag(36, 'data'); view.setUint32(40, frames * 4, true);
    let offset = 44;
    for (let i = 0; i < frames; i++) {
      view.setInt16(offset, left[i], true);
      view.setInt16(offset + 2, right[i], true);
      offset += 4;
      if (i % 500000 === 0) { onProgress(i / frames); await wait(0); }
    }
    return new Blob([bytes], { type: 'audio/wav' });
  }

  async function encodeMp3(buffer, onProgress) {
    const left = toInt16(buffer.getChannelData(0));
    const right = toInt16(buffer.getChannelData(1));
    const encoder = new Mp3Encoder(2, buffer.sampleRate, MP3_BITRATE);
    const parts = [];
    for (let i = 0; i < left.length; i += 1152) {
      const data = encoder.encodeBuffer(left.subarray(i, i + 1152), right.subarray(i, i + 1152));
      if (data.length) parts.push(new Uint8Array(data));
      if ((i / 1152) % 400 === 0) { onProgress(i / left.length); await wait(0); }
    }
    const flush = encoder.flush();
    if (flush.length) parts.push(new Uint8Array(flush));
    return new Blob(parts, { type: 'audio/mpeg' });
  }

  async function download(key, label, format, element) {
    const button = element.querySelector(`.stem-${format}`);
    const original = button.innerHTML;
    button.disabled = true;
    try {
      const buffer = stems[key];
      const blob = format === 'wav'
        ? await encodeWav(buffer, (part) => { button.textContent = `WAV ${Math.round(part * 100)}%`; })
        : await encodeMp3(buffer, (part) => { button.textContent = `MP3 ${Math.round(part * 100)}%`; });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${slug(nameOf())} - ${label.toLowerCase()}.${format}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      window.alert(`Could not save the ${format.toUpperCase()}: ${error.message}`);
    } finally {
      button.innerHTML = original;
      button.disabled = false;
    }
  }

  function drawWave(canvas, buffer, color, height) {
    const ratio = window.devicePixelRatio || 1;
    const cssWidth = canvas.clientWidth || canvas.parentElement.clientWidth || 320;
    const width = Math.max(240, cssWidth) * ratio;
    canvas.width = width;
    canvas.height = height * ratio;
    const paint = canvas.getContext('2d');
    paint.clearRect(0, 0, width, canvas.height);
    paint.fillStyle = color;
    const samples = buffer.getChannelData(0);
    const step = Math.max(1, Math.floor(samples.length / width));
    for (let x = 0; x < width; x++) {
      let peak = 0;
      const start = x * step;
      for (let i = 0; i < step; i += 16) peak = Math.max(peak, Math.abs(samples[start + i] || 0));
      const bar = Math.max(2 * ratio, peak * canvas.height * .86);
      paint.fillRect(x, (canvas.height - bar) / 2, ratio, bar);
    }
  }

  /* ---------- wiring ---------- */

  $('stem-file').onchange = (event) => loadFile(event.target.files[0]);
  $('stem-replace').onclick = () => $('stem-file').click();
  drop.onclick = () => $('stem-file').click();
  drop.onkeydown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); $('stem-file').click(); }
  };
  ['dragenter', 'dragover'].forEach((type) => drop.addEventListener(type, (event) => {
    event.preventDefault();
    drop.classList.add('dragover');
  }));
  drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('dragover');
    loadFile(event.dataTransfer.files[0]);
  });
  runButton.onclick = runSeparation;

  return { leaving() { stopPlayback(); } };
}
