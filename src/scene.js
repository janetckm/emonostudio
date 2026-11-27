import * as THREE from 'three';
import { STRING_ORDER, LANES, STRING_COLORS, LANE_LABELS, fingering } from './instrument.js';

const UNIT_W = 1200, UNIT_H = 600;
const INK = '#1b1a17';
const OUT_COLOR = '#a6a294';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  return canvas;
}

function traceBody(ctx) {
  ctx.beginPath();
  ctx.moveTo(600, 190);
  ctx.bezierCurveTo(620, 172, 638, 168, 656, 168);
  ctx.bezierCurveTo(706, 170, 760, 196, 806, 213);
  ctx.bezierCurveTo(860, 222, 930, 168, 987, 136);
  ctx.bezierCurveTo(1040, 130, 1086, 200, 1090, 300);
  ctx.bezierCurveTo(1086, 400, 1040, 470, 987, 464);
  ctx.bezierCurveTo(930, 432, 860, 378, 806, 387);
  ctx.bezierCurveTo(760, 404, 706, 430, 656, 432);
  ctx.bezierCurveTo(638, 432, 618, 426, 600, 410);
  ctx.bezierCurveTo(505, 400, 552, 222, 600, 190);
  ctx.closePath();
}

function traceNeck(ctx) {
  ctx.beginPath();
  ctx.moveTo(606, 264);
  ctx.lineTo(298, 285);
  ctx.lineTo(298, 311);
  ctx.lineTo(598, 340);
  ctx.closePath();
}

function traceFingerboard(ctx) {
  ctx.beginPath();
  ctx.moveTo(596, 271);
  ctx.lineTo(306, 288);
  ctx.lineTo(306, 307);
  ctx.lineTo(592, 331);
  ctx.closePath();
}

function tracePegbox(ctx) {
  ctx.beginPath();
  ctx.moveTo(306, 280);
  ctx.lineTo(216, 288);
  ctx.bezierCurveTo(200, 290, 198, 306, 214, 309);
  ctx.lineTo(302, 314);
  ctx.closePath();
}

function traceTailpiece(ctx) {
  ctx.beginPath();
  ctx.moveTo(898, 268);
  ctx.lineTo(1038, 290);
  ctx.bezierCurveTo(1054, 293, 1054, 307, 1038, 310);
  ctx.lineTo(898, 332);
  ctx.closePath();
}

function traceBridge(ctx) {
  ctx.beginPath();
  ctx.moveTo(862, 272);
  ctx.lineTo(894, 272);
  ctx.lineTo(890, 328);
  ctx.lineTo(866, 328);
  ctx.closePath();
}

function drawSpiral(ctx, cx, cy, rInner, rOuter, turns) {
  const steps = 72;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * Math.PI * 2 * turns - Math.PI * .5;
    const r = rInner + (rOuter - rInner) * t;
    const x = cx + Math.cos(angle) * r, y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawFhole(ctx, cx, cy, flip = 1) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(1, flip);
  ctx.beginPath(); ctx.arc(-62, 0, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(62, 0, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-62, 0);
  ctx.bezierCurveTo(-32, -5, -12, -15, 6, -13);
  ctx.bezierCurveTo(28, -11, 42, -5, 62, 0);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, -14); ctx.lineTo(-16, -5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -13); ctx.lineTo(-5, -3); ctx.stroke();
  ctx.restore();
}

function paintBody(ctx) {
  const gradient = ctx.createLinearGradient(600, 120, 1060, 470);
  gradient.addColorStop(0, '#d8b264');
  gradient.addColorStop(.5, '#cba452');
  gradient.addColorStop(1, '#b88d3a');
  traceBody(ctx);
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.save();
  traceBody(ctx); ctx.clip();
  const sheen = ctx.createLinearGradient(600, 120, 1010, 460);
  sheen.addColorStop(0, 'rgba(255,238,186,.55)');
  sheen.addColorStop(.45, 'rgba(255,238,186,.06)');
  sheen.addColorStop(1, 'rgba(112,78,26,.2)');
  ctx.fillStyle = sheen;
  ctx.fillRect(480, 110, 640, 380);
  ctx.translate(800, 300); ctx.scale(.93, .93); ctx.translate(-800, -300);
  traceBody(ctx);
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(27,26,23,.45)';
  ctx.stroke();
  ctx.restore();

  ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  traceBody(ctx);
  ctx.stroke();

  ctx.lineWidth = 5.5; ctx.strokeStyle = INK; ctx.lineCap = 'round';
  drawFhole(ctx, 858, 235, 1);
  drawFhole(ctx, 858, 365, -1);

  traceTailpiece(ctx);
  ctx.fillStyle = '#54432a'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();

  traceBridge(ctx);
  ctx.fillStyle = '#e6d2a4'; ctx.fill();
  ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();
}

function paintNeck(ctx) {
  traceNeck(ctx);
  const gradient = ctx.createLinearGradient(0, 264, 0, 340);
  gradient.addColorStop(0, '#c39a4e');
  gradient.addColorStop(1, '#94712f');
  ctx.fillStyle = gradient; ctx.fill();
  ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();

  traceFingerboard(ctx);
  ctx.fillStyle = '#3b2f21'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();

  tracePegbox(ctx);
  ctx.fillStyle = '#b28c43'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();

  ctx.fillStyle = '#5a4526';
  [[252, 275], [286, 270], [252, 319], [286, 324]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.ellipse(x, y, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  });

  ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.lineCap = 'round';
  drawSpiral(ctx, 196, 297, 4, 27, 1.9);

  ctx.beginPath();
  ctx.rect(300, 287, 9, 21);
  ctx.fillStyle = '#efe4c6'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
}

function paintShadow(ctx) {
  ctx.save();
  ctx.translate(13, 17);
  traceBody(ctx);
  ctx.fillStyle = 'rgba(122,98,50,.2)';
  ctx.fill();
  ctx.restore();
}

function paintWash(ctx) {
  ctx.clearRect(0, 0, UNIT_W, UNIT_H);
  const glow = ctx.createRadialGradient(830, 300, 30, 830, 300, 520);
  glow.addColorStop(0, 'rgba(190,155,84,.28)');
  glow.addColorStop(.5, 'rgba(190,155,84,.11)');
  glow.addColorStop(1, 'rgba(190,155,84,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, UNIT_W, UNIT_H);
}

const STRING_NUT = [305, 299, 293, 287];
const STRING_BRIDGE = [326, 308, 292, 274];
const STRING_TAIL = [310, 304, 298, 292];

function paintString(ctx, index) {
  const nut = STRING_NUT[index], bridge = STRING_BRIDGE[index], tail = STRING_TAIL[index];
  ctx.beginPath();
  ctx.moveTo(306, nut);
  ctx.quadraticCurveTo(600, (nut + bridge) / 2, 878, bridge);
  ctx.lineTo(1034, tail);
  ctx.lineWidth = 4.2 - index * .7;
  ctx.strokeStyle = 'rgba(44,39,29,.66)';
  ctx.lineCap = 'round';
  ctx.stroke();
}

/* a note bead: coloured disc threaded onto its string rail */
function beadTexture(finger, noteLabel, color, mode) {
  const canvas = makeCanvas(160, 160);
  const ctx = canvas.getContext('2d');
  const cx = 80, cy = 80, r = 68;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fffdf6'; ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = color; ctx.stroke();

  const main = mode === 'notes' ? noteLabel : finger;
  const sub = mode === 'notes' ? finger : noteLabel;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#35362f';
  ctx.font = `700 ${main.length > 2 ? 44 : 60}px Arial, sans-serif`;
  ctx.fillText(main, cx, cy - 12);
  ctx.font = '600 28px Arial, sans-serif';
  ctx.fillText(sub, cx, cy + 30);
  return canvas;
}

function labelSprite(text, { color = '#8a8474', size = 74, weight = '600', font = 'Georgia, serif', background = null } = {}) {
  const canvas = makeCanvas(220, 110);
  const ctx = canvas.getContext('2d');
  if (background) {
    ctx.beginPath(); ctx.arc(110, 55, 44, 0, Math.PI * 2);
    ctx.fillStyle = background; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(27,26,23,.75)'; ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 110, 58);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(.62, .31, 1);
  return sprite;
}

function glowTexture(inner, outer) {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  glow.addColorStop(0, inner);
  glow.addColorStop(.34, outer);
  glow.addColorStop(1, 'rgba(214,175,96,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 256, 256);
  return canvas;
}

function noteNameOf(midi) {
  const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  return names[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}

export function describeNote(midi) {
  const info = fingering(midi);
  if (!info) return { finger: '–', name: noteNameOf(midi), string: '—', color: '#a6a294' };
  return { finger: info.finger, name: noteNameOf(midi), string: info.id, lane: info.index, color: info.color };
}

function findCurrentIndex(list, time) {
  let low = 0, high = list.length - 1, result = 0;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (list[mid].time <= time) { result = mid; low = mid + 1; } else high = mid - 1;
  }
  return result;
}

/* the note that is sounding right now (not the last one that started) */
function findActiveIndex(list, time) {
  let low = 0, high = list.length - 1, start = 0;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (list[mid].time <= time) { start = mid; low = mid + 1; } else high = mid - 1;
  }
  for (let i = Math.max(0, start - 4); i < list.length; i++) {
    const note = list[i];
    if (note.time > time) break;
    if (note.time + (note.duration || 0) > time) return i;
  }
  return start;
}

function attachPointer(canvas, pointer) {
  const move = event => {
    const rect = canvas.getBoundingClientRect();
    pointer.targetX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.targetY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerleave', () => { pointer.targetX = 0; pointer.targetY = 0; });
  return () => canvas.removeEventListener('pointermove', move);
}

function supportsWebGL() {
  try {
    const probe = document.createElement('canvas');
    return !!(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch (error) {
    return false;
  }
}

function createRenderer(canvas) {
  if (!supportsWebGL()) return null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch (error) {
    console.warn('WebGL unavailable:', error);
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

/* --------------------------------------------------- flat fallback (no WebGL) */

/* a canvas that already handed out a WebGL context can no longer give a 2D one */
function usableCanvas(canvas) {
  if (canvas.getContext('2d')) return canvas;
  const fresh = canvas.cloneNode(false);
  canvas.replaceWith(fresh);
  return fresh;
}

function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round((rect.width || canvas.clientWidth || UNIT_W) * dpr));
  const height = Math.max(1, Math.round((rect.height || canvas.clientHeight || UNIT_H) * dpr));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  return { width, height };
}

function paintStaticViola(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = fitCanvas(canvas);
  ctx.clearRect(0, 0, width, height);
  const scale = Math.max(width / UNIT_W, height / UNIT_H);
  ctx.save();
  ctx.translate((width - UNIT_W * scale) / 2, (height - UNIT_H * scale) / 2);
  ctx.scale(scale, scale);
  paintWash(ctx); paintShadow(ctx); paintBody(ctx); paintNeck(ctx);
  STRING_ORDER.forEach((_, index) => paintString(ctx, index));
  ctx.restore();
}

function paintStaticAnnotation(canvas, getState) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const state = (getState && getState()) || {};
  const notes = state.notes || [];
  const position = state.position || 0;
  const mode = state.mode || 'strings';
  const { width, height } = fitCanvas(canvas);
  ctx.clearRect(0, 0, width, height);

  const laneGap = height / (LANES.length + 1.1);
  const left = 40;
  const top = height / 2 - ((LANES.length - 1) * laneGap) / 2;
  LANES.forEach((name, index) => {
    const y = top + index * laneGap;
    ctx.strokeStyle = STRING_COLORS[name] || OUT_COLOR;
    ctx.globalAlpha = .32;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(width - 14, y); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = STRING_COLORS[name] || OUT_COLOR;
    ctx.font = name === '—' ? '600 11px Georgia, serif' : '600 14px Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(LANE_LABELS[name] || name, 12, y);
  });

  if (!notes.length) return;
  const current = findCurrentIndex(notes, position);
  const bead = Math.max(24, laneGap * .78);
  let lastX = -Infinity;
  for (let i = current; i < Math.min(notes.length, current + 9); i++) {
    const note = notes[i];
    const info = describeNote(note.midi);
    const lane = Math.max(0, LANES.indexOf(info.string));
    const x = Math.max(left + 40 + (note.time - position) * 90, lastX + bead + 8);
    if (x > width - bead) break;
    lastX = x;
    const y = top + lane * laneGap;
    ctx.drawImage(beadTexture(info.finger, info.name, info.color, mode), x - bead / 2, y - bead / 2, bead, bead);
  }
}

/* ---------------------------------------------------------------- hero viola */

export function createViolaScene(canvas) {
  const renderer = createRenderer(canvas);
  if (!renderer) {
    const target = usableCanvas(canvas);
    const paint = () => paintStaticViola(target);
    paint();
    window.addEventListener('resize', paint);
    return { destroy() { window.removeEventListener('resize', paint); } };
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.set(0, 0, 9.2);

  const root = new THREE.Group();
  scene.add(root);

  const washGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const neckGroup = new THREE.Group();
  const stringGroup = new THREE.Group();
  root.add(washGroup, bodyGroup, neckGroup, stringGroup);

  function layer(group, draw, z, opacity = 1) {
    const textureCanvas = makeCanvas(UNIT_W * 2, UNIT_H * 2);
    const ctx = textureCanvas.getContext('2d');
    ctx.scale(2, 2);
    draw(ctx);
    const texture = new THREE.CanvasTexture(textureCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 6),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity, depthWrite: false })
    );
    mesh.position.z = z;
    mesh.renderOrder = Math.round((z + 3) * 10);
    group.add(mesh);
    return mesh;
  }

  layer(washGroup, paintWash, -2.8);
  const shadowMesh = layer(bodyGroup, paintShadow, -1.2, .95);
  shadowMesh.renderOrder = 8;
  layer(bodyGroup, paintBody, -0.6);
  layer(neckGroup, paintNeck, 0.2);

  const stringMeshes = [];
  STRING_ORDER.forEach((name, index) => {
    const textureCanvas = makeCanvas(UNIT_W * 2, UNIT_H * 2);
    const ctx = textureCanvas.getContext('2d');
    ctx.scale(2, 2);
    paintString(ctx, index);
    const texture = new THREE.CanvasTexture(textureCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 6),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
    );
    mesh.position.z = .55 + index * .04;
    mesh.renderOrder = 60 + index;
    stringGroup.add(mesh);
    stringMeshes.push(mesh);
  });

  const moteTexture = new THREE.CanvasTexture((() => {
    const c = makeCanvas(64, 64); const ctx = c.getContext('2d');
    ctx.beginPath(); ctx.arc(32, 32, 20, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(178,140,62,.7)'; ctx.fill();
    return c;
  })());
  moteTexture.colorSpace = THREE.SRGBColorSpace;
  const motes = [];
  for (let i = 0; i < 18; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTexture, transparent: true, opacity: .3, depthWrite: false }));
    const size = .05 + Math.random() * .1;
    sprite.scale.set(size, size, 1);
    sprite.position.set(-5 + Math.random() * 10, -2.3 + Math.random() * 5, -2 + Math.random() * 3.6);
    sprite.userData = { phase: Math.random() * 6.28, speed: .25 + Math.random() * .5, baseY: sprite.position.y };
    root.add(sprite);
    motes.push(sprite);
  }

  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const detachPointer = attachPointer(canvas, pointer);

  let width = 1, height = 1;
  const layout = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width); height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const wide = camera.aspect > 1.3;
    camera.position.z = wide ? 8.6 : 11.6;
    camera.position.y = wide ? 0 : .25;
    bodyGroup.scale.setScalar(wide ? 1 : .82);
    neckGroup.scale.setScalar(wide ? 1 : .82);
    stringGroup.scale.setScalar(wide ? 1 : .82);
    root.position.x = wide ? 0 : 0;
    root.scale.setScalar(wide ? 1 : 1);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(layout);
  observer.observe(canvas);
  layout();

  let last = performance.now();
  const clock = new THREE.Clock();
  let frame = 0;
  const groups = [
    { group: washGroup, depth: 1.5 },
    { group: bodyGroup, depth: 1.1 },
    { group: neckGroup, depth: .7 },
    { group: stringGroup, depth: .45 },
  ];

  function animate() {
    frame = requestAnimationFrame(animate);
    if (document.hidden || !canvas.getClientRects().length) return;
    const now = performance.now();
    const delta = Math.min(.05, (now - last) / 1000);
    last = now;
    const elapsed = clock.getElapsedTime();

    pointer.x += (pointer.targetX - pointer.x) * Math.min(1, delta * 4);
    pointer.y += (pointer.targetY - pointer.y) * Math.min(1, delta * 4);

    camera.rotation.y = pointer.x * .09;
    camera.rotation.x = -pointer.y * .06;

    groups.forEach(({ group, depth }) => {
      group.position.x = pointer.x * depth * .5;
      group.position.y = -pointer.y * depth * .3 + Math.sin(elapsed * .55 + depth * 2) * .035;
    });

    motes.forEach(mote => {
      mote.position.y = mote.userData.baseY + Math.sin(elapsed * mote.userData.speed + mote.userData.phase) * .24;
      mote.position.x += pointer.x * .14 * delta;
      if (mote.position.x > 5.4) mote.position.x = -5.4;
      if (mote.position.x < -5.4) mote.position.x = 5.4;
    });

    stringMeshes.forEach((mesh, index) => {
      mesh.position.y = Math.sin(elapsed * 3 + index) * .008;
    });

    renderer.render(scene, camera);
  }
  animate();

  return {
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      detachPointer();
      renderer.dispose();
    },
  };
}

/* ------------------------------------------------------- live score ribbon */

export function createAnnotationScene(canvas, { getState } = {}) {
  const renderer = createRenderer(canvas);
  if (!renderer) {
    const target = usableCanvas(canvas);
    let frame = 0;
    const paint = () => { if (!document.hidden && target.getClientRects().length) paintStaticAnnotation(target, getState); frame = requestAnimationFrame(paint); };
    paint();
    return { destroy() { cancelAnimationFrame(frame); } };
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
  camera.position.set(0, 0, 10);

  const root = new THREE.Group();
  scene.add(root);

  const railGroup = new THREE.Group();
  const beadGroup = new THREE.Group();
  root.add(railGroup, beadGroup);

  const rails = [];
  const labels = [];
  let railSignature = '';
  function rebuildRails() {
    for (const child of [...railGroup.children]) {
      railGroup.remove(child);
      child.geometry?.dispose();
      child.material.map?.dispose();
      child.material.dispose();
    }
    rails.length = 0; labels.length = 0;
    LANES.forEach((name, index) => {
    const rail = new THREE.Mesh(
      new THREE.PlaneGeometry(12, .018),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(STRING_COLORS[name]), transparent: true, opacity: .3, depthWrite: false })
    );
    rail.renderOrder = 70;
    railGroup.add(rail);
    rails.push(rail);

    const label = labelSprite(LANE_LABELS[name] || name, { color: STRING_COLORS[name], size: name === '—' ? 50 : 78 });
    label.renderOrder = 92;
    railGroup.add(label);
    labels.push(label);
    });
    railSignature = JSON.stringify(LANE_LABELS);
  }
  rebuildRails();

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(glowTexture('rgba(255,238,196,.95)', 'rgba(214,175,96,.4)')),
    transparent: true, opacity: .5, depthWrite: false,
  }));
  glow.scale.set(1.1, 1.1, 1);
  glow.renderOrder = 76;
  beadGroup.add(glow);

  const playhead = new THREE.Mesh(
    new THREE.PlaneGeometry(.028, 1),
    new THREE.MeshBasicMaterial({ color: 0x8a6d2c, transparent: true, opacity: .55, depthWrite: false })
  );
  playhead.renderOrder = 78;
  beadGroup.add(playhead);

  const pool = [];
  const cache = new Map();
  function textureFor(info, mode) {
    const key = `${info.finger}|${info.name}|${info.string}|${mode}`;
    if (!cache.has(key)) {
      const texture = new THREE.CanvasTexture(beadTexture(info.finger, info.name, info.color, mode));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      cache.set(key, texture);
    }
    return cache.get(key);
  }

  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const detachPointer = attachPointer(canvas, pointer);

  let LANE_GAP = Math.min(.8, 4 / LANES.length);
  let halfW = 5, halfH = 2.6, spacing = 1.15, nowX = -3.6, visible = 16, beadSize = .54;

  const laneY = (index) => ((LANES.length - 1) / 2 - index) * LANE_GAP;
  const laneZ = (index) => (index - (LANES.length - 1) / 2) * .22;

  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  /* lane labels are pinned to the same spot on screen whatever their depth */
  const LABEL_NDC = -.93;
  const labelWorldX = (z) => LABEL_NDC * (camera.position.z - z) * tanHalf * camera.aspect;

  const layout = () => {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width), height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = 5.2 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateProjectionMatrix();
    const visH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    halfH = visH / 2;
    halfW = (visH * camera.aspect) / 2;
    spacing = 1.15;
    nowX = -halfW + 1.3;
    beadSize = Math.min(.74, LANE_GAP * .88);
    visible = Math.max(6, Math.min(40, Math.round((halfW * 2 - 1.2) / (beadSize * 1.35))));
  };
  const observer = new ResizeObserver(layout);
  observer.observe(canvas);
  layout();

  let last = performance.now();
  const clock = new THREE.Clock();
  let frame = 0;

  function animate() {
    frame = requestAnimationFrame(animate);
    if (document.hidden || !canvas.getClientRects().length) return;
    const now = performance.now();
    const delta = Math.min(.05, (now - last) / 1000);
    last = now;
    const elapsed = clock.getElapsedTime();

    pointer.x += (pointer.targetX - pointer.x) * Math.min(1, delta * 4);
    pointer.y += (pointer.targetY - pointer.y) * Math.min(1, delta * 4);

    railGroup.position.x = pointer.x * .22;
    railGroup.position.y = -pointer.y * .1;
    beadGroup.position.x = pointer.x * .15;
    beadGroup.position.y = -pointer.y * .05;
    root.rotation.y = pointer.x * .015;
    root.rotation.x = -.025 - pointer.y * .01;

    const state = (getState && getState()) || {};
    if (railSignature !== JSON.stringify(LANE_LABELS)) {
      rebuildRails();
      LANE_GAP = Math.min(.8, 4 / LANES.length);
      layout();
    }
    const notes = state.notes || [];
    const position = state.position || 0;
    const playing = !!state.playing;
    const mode = state.mode || 'strings';

    const activeIndex = notes.length ? findActiveIndex(notes, position) : -1;
    const active = activeIndex >= 0 ? notes[activeIndex] : null;
    const activeInfo = active ? describeNote(active.midi) : null;
    const activeLane = activeInfo ? Math.max(0, LANES.indexOf(activeInfo.string)) : 0;

    rails.forEach((rail, index) => {
      rail.position.set(0, laneY(index), laneZ(index));
      rail.scale.x = 1;
      rail.material.opacity = activeInfo && index === activeLane ? .62 : .24;
      const label = labels[index];
      const z = laneZ(index) + .05;
      label.position.set(labelWorldX(z), laneY(index), z);
      const depth = (camera.position.z - z) / camera.position.z;
      label.scale.set(.62 * depth, .31 * depth, 1);
      label.material.opacity = .9;
    });

    if (active) {
      glow.position.set(nowX, laneY(activeLane), laneZ(activeLane) + .16);
      glow.material.opacity = playing ? .5 + Math.sin(elapsed * 7) * .12 : .28;
      playhead.position.set(nowX, laneY(activeLane), laneZ(activeLane) + .1);
      playhead.scale.y = LANE_GAP * LANES.length * .95;
    } else {
      glow.material.opacity = .14;
      playhead.position.set(nowX, 0, .2);
      playhead.scale.y = LANE_GAP * LANES.length * .95;
    }

    let used = 0;
    if (activeIndex >= 0) {
      const laneCursor = LANES.map(() => -Infinity);
      for (let i = activeIndex; i < notes.length && used < visible; i++) {
        const note = notes[i];
        const info = describeNote(note.midi);
        const lane = Math.max(0, LANES.indexOf(info.string));
        const deltaTime = note.time - position;
        const isNow = i === activeIndex;
        let x = isNow ? nowX : nowX + deltaTime * spacing;
        if (x < -halfW - .6) continue;
        const minX = laneCursor[lane] + beadSize * 1.16;
        if (x < minX) x = minX;
        laneCursor[lane] = x;
        if (x > halfW + .6) break;

        let sprite = pool[used];
        if (!sprite) {
          sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
          sprite.renderOrder = 90 + pool.length;
          beadGroup.add(sprite);
          pool.push(sprite);
        }
        used++;
        sprite.visible = true;
        sprite.material.map = textureFor(info, mode);
        sprite.material.needsUpdate = true;
        const bob = Math.sin(elapsed * 2.4 + i) * .012;
        sprite.position.set(x, laneY(lane) + bob, laneZ(lane) + .22);
        const size = beadSize * (isNow ? 1.22 : 1) * (1 + Math.min(deltaTime, 6) * .012);
        sprite.scale.set(size, size, 1);
        sprite.material.opacity = isNow ? 1 : .92;
      }
    }
    for (let i = used; i < pool.length; i++) pool[i].visible = false;

    renderer.render(scene, camera);
  }
  animate();

  return {
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      detachPointer();
      renderer.dispose();
    },
  };
}
