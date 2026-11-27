import { describeNote } from './scene.js';
import './particle-field.css';
import { strings, noteName } from './instrument.js';

const APPROACH_SECONDS = 4, TARGET = .85;
const wrap = value => ((value % 1) + 1) % 1;
const seed = value => wrap(Math.sin(value * 127.1 + 311.7) * 43758.5453);

// Aetheria's perspective strings, light rays and white orbs use the studio's
// score clock, rather than the reference game's random notes and separate audio.
export function createParticleField(canvas, getState) {
  const ctx = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const overlay = document.createElement('div');
  overlay.className = 'aetheria-overlay';
  overlay.innerHTML = `
    <div class="aetheria-heading"><div><strong>EMONO</strong><span>POETIC ARCHIVE</span></div><span class="aetheria-status">GET READY</span></div>
    <div class="aetheria-strings" aria-label="Instrument strings"></div>`;
  canvas.after(overlay);
  let cards = [], stringSignature = '';
  function updateStrings() {
    const signature = strings.map(s => s.midi).join(',');
    if (signature === stringSignature) return;
    stringSignature = signature;
    const container = overlay.querySelector('.aetheria-strings');
    container.style.setProperty('--string-count', strings.length);
    container.innerHTML = strings.map((s, lane) => `
      <div class="aetheria-string"><strong>${s.name}</strong><span>${noteName(s.midi)} · STRING ${lane + 1}</span><small>Open string</small></div>`).join('');
    cards = [...container.children];
    canvas.setAttribute('aria-label', `${strings.length} instrument strings: ${strings.map(s => noteName(s.midi)).join(', ')}. Notes fall to the play line.`);
  }
  updateStrings();
  const status = overlay.querySelector('.aetheria-status');
  const stars = Array.from({ length: 220 }, (_, i) => ({
    x: seed(i + 1), y: seed(i + 301), depth: .2 + seed(i + 601) * .8,
    radius: .4 + seed(i + 901) * 1.8, phase: seed(i + 1201) * Math.PI * 2,
  }));
  const rays = Array.from({ length: 45 }, (_, i) => ({
    x: seed(i + 1601), y: seed(i + 1901),
    length: .15 + seed(i + 2201) * .4, width: .5 + seed(i + 2501) * 1.5,
  }));
  let width = 1, height = 1, fieldTop = 110, fieldBottom = 300, frame, last = 0;
  let nightAccent, nightBackground, nightAtmosphere;
  function updatePalette() {
    const style = getComputedStyle(document.documentElement);
    nightAccent = style.getPropertyValue('--night-accent').trim() || '#00e5ff';
    nightBackground = style.getPropertyValue('--night-background').trim() || '#000409';
    nightAtmosphere = style.getPropertyValue('--night-atmosphere').trim() || '#002342';
    last = -Infinity;
  }
  updatePalette();
  window.addEventListener('themechange', updatePalette);
  function layout() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width = rect.width; height = rect.height;
    const labels = overlay.querySelector('.aetheria-strings').getBoundingClientRect();
    // String labels have their own dock beneath every incoming-note lane.
    fieldBottom = Math.max(64, Math.min(height - 24, labels.height ? labels.top - rect.top - 24 : height - 110));
    fieldTop = Math.min(width <= 700 ? 132 : 110, Math.max(16, fieldBottom - 80));
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * dpr), pixelHeight = Math.round(height * dpr);
    // Assigning either canvas dimension clears its bitmap, even at the same size.
    // Label/transport layout notifications must preserve the rendered frame.
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth; canvas.height = pixelHeight;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      last = -Infinity;
    }
  }
  const observer = new ResizeObserver(layout);
  observer.observe(canvas);
  observer.observe(overlay.querySelector('.aetheria-strings'));
  observer.observe(document.querySelector('.transport'));
  layout();
  function circle(x, y, radius, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  }
  function halo(x, y, radius, color) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color + '80'); gradient.addColorStop(1, color + '00');
    ctx.fillStyle = gradient; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function trace(lane, from, to, point) {
    ctx.beginPath();
    for (let step = 0; step <= 60; step++) {
      const p = point(lane, from + (to - from) * step / 60);
      if (!step) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
  }
  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (document.hidden || !canvas.getClientRects().length || now - last < 33) return;
    last = now;
    const { notes, position, playing } = getState();
    updateStrings();
    const night = document.documentElement.dataset.theme === 'night';
    const cyan = night ? nightAccent : '#856c48', white = night ? '#ffffff' : '#65543c';
    const time = motion.matches ? 0 : position;
    const top = fieldTop, bottom = fieldBottom, span = bottom - top;
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = night ? nightBackground : '#f3eee4'; ctx.fillRect(0, 0, width, height);
    if (!night || document.documentElement.dataset.nightBackground !== 'black') {
      const atmosphere = ctx.createRadialGradient(width * .5, height * .55, 0, width * .5, height * .55, width * .65);
      atmosphere.addColorStop(0, night ? nightAtmosphere + '80' : '#d8c7a833');
      atmosphere.addColorStop(1, night ? '#00000000' : '#d8c7a800');
      ctx.fillStyle = atmosphere; ctx.fillRect(0, 0, width, height);
    }
    ctx.globalCompositeOperation = night ? 'lighter' : 'source-over';

    // The reference's vertical beams and drifting micro-particle cloud.
    for (const ray of rays) {
      const x = ray.x * width, y = wrap(ray.y - time * .025) * (height * 1.4);
      const gradient = ctx.createLinearGradient(x, y, x, y - height * ray.length);
      gradient.addColorStop(0, cyan + '00'); gradient.addColorStop(.5, cyan + (night ? '40' : '12')); gradient.addColorStop(1, cyan + '00');
      ctx.strokeStyle = gradient; ctx.lineWidth = ray.width;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - height * ray.length); ctx.stroke();
    }
    for (const star of stars) {
      ctx.globalAlpha = (.5 + Math.sin(time * 2 + star.phase) * .3) * (night ? .7 : .18);
      circle(wrap(star.x + time * .002 * star.depth) * width, wrap(star.y - time * .015 * star.depth) * height, star.radius * star.depth, cyan);
    }
    ctx.globalAlpha = 1;

    const longest = notes.reduce((max, note) => Math.max(max, note.duration), 0);
    let low = 0, high = notes.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (notes[mid].time < position - Math.max(longest, .7) - .5) low = mid + 1; else high = mid;
    }
    const visible = [], sounding = new Map(), amplitudes = strings.map(() => 0);
    for (let i = low; i < notes.length; i++) {
      const note = notes[i];
      if (note.time > position + APPROACH_SECONDS) break;
      if (note.time + note.duration < position - .7) continue;
      const info = describeNote(note.midi), lane = info.lane;
      if (lane === undefined) continue; // Keep unsupported pitches in the main warning.
      const active = position >= note.time && position < note.time + note.duration;
      const age = position - note.time;
      if (active) sounding.set(lane, info);
      if (playing && age >= 0) amplitudes[lane] = Math.max(amplitudes[lane], Math.exp(-age * 4) * (note.velocity ?? .6));
      visible.push({ note, info, lane, active, age });
    }
    // Adapted from getLanePoint in the user's Aetheria reference.
    function point(lane, progress) {
      const spread = width * (.18 + progress * .5);
      const sway = motion.matches ? 0 : Math.sin(progress * Math.PI * 1.8 + time * .8 + lane * .5) * Math.min(18, width * .025) * progress;
      const vibration = motion.matches ? 0 : Math.sin(progress * Math.PI * 10 + time * 35) * amplitudes[lane] * Math.min(14, width * .025) * (1 - progress * .3);
      return {
        x: width * .5 + (lane - (strings.length - 1) / 2) * spread / Math.max(1, strings.length - 1) + sway + vibration,
        y: top + progress * span, scale: .35 + progress * .65,
      };
    }
    for (let lane = 0; lane < strings.length; lane++) {
      trace(lane, 0, 1, point);
      ctx.strokeStyle = cyan + (sounding.has(lane) && playing ? 'ee' : '85');
      ctx.lineWidth = 1.5 + amplitudes[lane] * 3;
      ctx.shadowColor = cyan; ctx.shadowBlur = night ? 12 : 4; ctx.stroke(); ctx.shadowBlur = 0;
      for (let step = 0; step <= 60; step += 3) {
        const progress = step / 60, p = point(lane, progress);
        ctx.globalAlpha = .45 + Math.sin(progress * 10 + time * 3) * .25;
        circle(p.x, p.y, (1.2 + progress * 1.5) * p.scale, white);
      }
      ctx.globalAlpha = 1;
      const p = point(lane, TARGET);
      halo(p.x, p.y, sounding.has(lane) && playing ? 36 : 19, cyan);
      ctx.strokeStyle = cyan + 'b0'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 16 * p.scale, 0, Math.PI * 2); ctx.stroke();
      circle(p.x, p.y, 3 * p.scale, white);
      const info = sounding.get(lane), active = !!info && playing;
      cards[lane].classList.toggle('is-sounding', active);
      const label = info ? `${info.name} · ${info.finger === '0' ? 'Open' : `Finger ${info.finger}`}` : 'Open string';
      if (cards[lane].lastElementChild.textContent !== label) {
        cards[lane].lastElementChild.textContent = label;
        cards[lane].lastElementChild.title = label;
      }
    }
    const left = point(0, TARGET), right = point(strings.length - 1, TARGET);
    const targetGlow = ctx.createLinearGradient(left.x - 30, left.y, right.x + 30, right.y);
    targetGlow.addColorStop(0, cyan + '00'); targetGlow.addColorStop(.15, cyan + 'b0');
    targetGlow.addColorStop(.5, white); targetGlow.addColorStop(.85, cyan + 'b0'); targetGlow.addColorStop(1, cyan + '00');
    ctx.strokeStyle = targetGlow; ctx.lineWidth = 2.5; ctx.shadowColor = cyan; ctx.shadowBlur = night ? 15 : 3;
    ctx.beginPath(); ctx.moveTo(left.x - 30, left.y); ctx.lineTo(right.x + 30, right.y); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = cyan;
    ctx.font = '600 9px "DM Sans", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PLAY LINE', width * .5, left.y + 27);

    visible.sort((a, b) => Number(a.active) - Number(b.active) || b.note.time - a.note.time);
    ctx.save(); ctx.beginPath(); ctx.rect(0, top - 14, width, span + 22); ctx.clip();
    for (const { note, info, lane, active, age } of visible) {
      const ended = position >= note.time + note.duration;
      const progress = active ? TARGET : ended
        ? TARGET + (position - note.time - note.duration) * TARGET / APPROACH_SECONDS
        : TARGET - (note.time - position) * TARGET / APPROACH_SECONDS;
      if (progress < 0 || progress > 1.05) continue;
      const p = point(lane, progress);
      ctx.globalAlpha = ended ? Math.max(0, 1 - (position - note.time - note.duration) / .7) : 1;
      // Keep the actual sustain length, bending the tail along the string.
      const tail = Math.max(0, TARGET - (note.time + note.duration - position) * TARGET / APPROACH_SECONDS);
      if (!ended && tail < progress) {
        const tailPoint = point(lane, tail);
        const gradient = ctx.createLinearGradient(p.x, p.y, p.x, tailPoint.y);
        gradient.addColorStop(0, cyan + 'e0'); gradient.addColorStop(.5, cyan + '65'); gradient.addColorStop(1, cyan + '00');
        trace(lane, tail, progress, point); ctx.strokeStyle = gradient; ctx.lineWidth = 5 * p.scale; ctx.stroke();
      }
      halo(p.x, p.y, 25 * p.scale, cyan);
      ctx.shadowColor = cyan; ctx.shadowBlur = night ? 18 : 5;
      circle(p.x, p.y, 7 * p.scale, night ? '#ffffff' : '#faf7f0'); ctx.shadowBlur = 0;
      ctx.strokeStyle = cyan; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(p.x, p.y, 13 * p.scale, 0, Math.PI * 2); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      // Side labels leave Aetheria's white orb visible while keeping guidance.
      const side = lane === strings.length - 1 ? -1 : 1;
      const labelX = p.x + side * (18 * p.scale + 2);
      ctx.font = `700 ${Math.max(10, 12 * p.scale)}px "DM Sans", sans-serif`;
      ctx.textAlign = side < 0 ? 'right' : 'left';
      ctx.fillStyle = night ? '#e0f7fc' : '#423b32'; ctx.fillText(info.name, labelX, p.y - 2);
      ctx.font = '600 9px "DM Sans", sans-serif'; ctx.fillStyle = cyan;
      ctx.fillText(info.finger === '0' ? 'OPEN' : `F${info.finger}`, labelX, p.y + 10);
      if (playing && !motion.matches && age >= 0 && age < .65) {
        // Deterministic bursts follow each note onset, including after seeking.
        const hit = point(lane, TARGET);
        ctx.globalCompositeOperation = night ? 'lighter' : 'source-over';
        for (let spark = 0; spark < 24; spark++) {
          const angle = seed(spark + note.midi * 31) * Math.PI * 2;
          const distance = age * (35 + seed(spark + 400) * 80);
          ctx.globalAlpha = (1 - age / .65) * .8;
          circle(hit.x + Math.cos(angle) * distance, hit.y + Math.sin(angle) * distance - age * 22, .7 + seed(spark + 700) * 1.7, spark % 4 ? cyan : white);
        }
        ctx.globalAlpha = 1;
        const beam = ctx.createLinearGradient(hit.x, hit.y, hit.x, Math.max(top, hit.y - span * .7));
        beam.addColorStop(0, cyan + '80'); beam.addColorStop(1, cyan + '00');
        ctx.globalAlpha = (1 - age / .65) * .6;
        ctx.strokeStyle = beam; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(hit.x, hit.y); ctx.lineTo(hit.x, Math.max(top, hit.y - span * .7)); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const stateLabel = playing ? 'RESONATING' : position > 0 ? 'PAUSED' : 'GET READY';
    if (status.textContent !== stateLabel) status.textContent = stateLabel;
  }
  frame = requestAnimationFrame(draw);
  return { destroy() { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('themechange', updatePalette); overlay.remove(); } };
}
