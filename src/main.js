import './style.css';
import './input-processing.css';
import { Midi } from '@tonejs/midi';
import defaultMidiUrl from '../ref_midi/beyond.mid?url';
import orchestralAudioUrl from '../ref_midi/beyond_orchestral-withMelody.mp3?url';
import pureInstrumentalUrl from '../ref_midi/beyond_pure_instrumental.mp3?url';
import originalInstrumentalUrl from '../ref_midi/beyond_original_instrument.mp3?url';
import ABCJS from 'abcjs';
import { midiNotation } from './midi-notation.js';
import { Mp3Encoder } from '@breezystack/lamejs';
import { createAnnotationScene } from './scene.js';
import { initSplitTool } from './split.js';
import { createInputProcessing, inputErrorMessage } from './input-processing.js';
import { initGuideDisplay } from './guide-display.js';
import { createParticleField } from './particle-field.js';
import { initTheme } from './theme.js';
import { loadArchive, saveArchiveEntry } from './emotion-archive.js';
import { archiveAudio, mergeArchiveSeeds } from './archive-seeds.js';
import { momentLabel, parseMoment, playArchiveMoment } from './archive-moments.js';
import { emotionKey, emotionFilters } from './archive-filters.js';
import { nearestNote, chorusTimestamp, parseChorusTimestamp, chorusStorageKey } from './chorus-marker.js';
import { initPlaybackPanel } from './playback-panel.js';
import { createExpressiveVoice } from './expressive-voice.js';
import { createMusicBoxVoice } from './music-box-voice.js';
import { playAccompaniment } from './accompaniment-player.js';
import { strings, noteName, fingering, setInstrument, defaultTuning, fitLowerPitch } from './instrument.js';
import { estimateBufferTempo } from './tempo-estimation.js';
import './aetheria-shell.css';

const defaultScoreTitle = 'Beyond - 海闊天空 Boundless Oceans, Vast Skies (1993)';
const bundledAccompaniments = {
  orchestral: { url: orchestralAudioUrl, name: 'beyond_orchestral-withMelody.mp3', label: 'Beyond · Orchestral with melody' },
  pure: { url: pureInstrumentalUrl, name: 'beyond_pure_instrumental.mp3', label: 'Beyond · Pure instrumental' },
  original: { url: originalInstrumentalUrl, name: 'beyond_original_instrument.mp3', label: 'Beyond · Original instrumental' },
};
let accompanimentRequest = 0, selectedAccompaniment = 'orchestral', customAccompaniment;

const icons = {
  bow: '<path d="M5 19 19 5M4 16l4 4M16 4l4 4M8 16 16 8"/>',
  studio: '<path d="M4 21V9m5 12V3m5 18V7m5 14V12"/>',
  music: '<path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
  mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>',
  folder: '<path d="M3 7h18v13H3V4h7l3 3"/>',
  arrow: '<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  down: '<path d="M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  play: '<path d="m8 4 12 8-12 8Z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  back: '<path d="M5 5v14m14-14L7 12l12 7Z"/>',
  volume: '<path d="M11 5 6 9H3v6h3l5 4ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3v.1"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  headphones: '<path d="M4 14v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/>',
  layers: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.music}</svg>`;
const $ = (id) => document.getElementById(id);
try { setInstrument(JSON.parse(localStorage.getItem('emostudio-instrument'))); } catch { /* use CGDA */ }
const timeLabel = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let notes = [], tracks = [], duration = 0, position = 0, playing = false, startedAt = 0, scheduled = [], accompaniment, ctx, leadGain, backingGain, playbackBus, recordBus, inputGain, monitorGain, processor, stream, analyser;
let recording = false, recordedL = [], recordedR = [], recordedSamples = 0, takes = [], pitchFrame = 0, midiAccess, midiPort, pendingSeek = 0;
let scoreBpm = 84, speed = 1, previousNote = -1, loopEnabled = false, metronome = false, lastBeat = -1;
let midiTranspose = 0, accompanimentSpeed = 1, accompanimentTranspose = 0;
let midiOnlyPlaying = false;
let instrumentalSeeking = false, resumeInstrumentalSeek = false;
let instrumentalSource, instrumentalOnly = false, instrumentalPosition = 0, instrumentalStartedAt = 0;
let resumeSoloSeek = false, accompanimentKey = '', syncPoint = null;
let autoSync = true, autoFit = true, instrumentalBpm = null, beatMessage = 'Load an instrumental to detect its beat.';
const tempoCache = new WeakMap();
let lastPitchAt = 0, pitchBuffer, scheduledUntil = 0, lastGuideAt = 0, splitTool;
let inputProcessing, inputSource, inputSplitter, rawAnalyser, rawBuffer, connectingAudio = false;
let guideDisplay, particleField;
let scoreHeader, scoreAbc = '', sheetCacheKey = '';
let midiSoundMuted = false, midiPlaybackGain, expressiveVoice;
let musicBoxVoice, midiSound = 'music-box';
try {
  if (localStorage.getItem('emostudio-midi-sound') === 'expressive-strings') midiSound = 'expressive-strings';
} catch { /* Use the default sound when storage is unavailable. */ }
let recordingDate, recordingTitle, encodingRecording = false;
let selectedArchiveEmotion = null;
let chorusNote = null, bundledChorusTime = null;
const archiveReady = restoreArchive();
function playbackControls(location) {
  const pitchOptions = range => Array.from({ length: range * 2 + 1 }, (_, i) => i - range).map(value => `<option value="${value}"${value === 0 ? ' selected' : ''}>${value === 0 ? 'Original' : `${value > 0 ? '+' : '−'}${Math.abs(value)} st`}</option>`).join('');
  const pitches = pitchOptions(12);
  return `<section class="playback-settings ${location}-playback-settings" aria-label="Independent MIDI and instrumental controls">
    <div class="stream-controls"><h3>${icon('music')} MIDI melody</h3><label for="${location}-midi-tempo">Tempo · BPM</label><input id="${location}-midi-tempo" data-playback-control="midi-tempo" type="number" min="20" max="330" step="any" value="77"><label for="${location}-midi-pitch">Pitch · semitones</label><select id="${location}-midi-pitch" data-playback-control="midi-pitch">${pitchOptions(36)}</select>
      <label for="${location}-midi-sound">MIDI sound</label><select id="${location}-midi-sound" data-midi-sound><option value="music-box"${midiSound === 'music-box' ? ' selected' : ''}>Soft music box</option><option value="expressive-strings"${midiSound === 'expressive-strings' ? ' selected' : ''}>Expressive strings</option></select>
      ${location === 'main' ? `<div class="midi-chorus-controls"><div class="instrumental-start-row"><label for="midi-chorus-time">First chorus · m:ss</label><input id="midi-chorus-time" type="text" inputmode="decimal" placeholder="Not marked" maxlength="12" aria-describedby="midi-chorus-status" disabled></div><div class="chorus-actions"><button id="mark-midi-chorus" type="button" disabled>Mark current note</button><button id="jump-midi-chorus" type="button" disabled>Go to chorus</button></div><small id="midi-chorus-status" role="status">Mark the first chorus note to align your instrumental.</small></div>` : ''}
    </div>
    <div class="stream-controls instrumental-controls"><h3>${icon('headphones')} Instrumental</h3><label for="${location}-instrumental-tempo">Tempo · %</label><input id="${location}-instrumental-tempo" data-playback-control="instrumental-tempo" type="number" min="50" max="150" step="any" value="100" disabled><label for="${location}-instrumental-pitch">Pitch · semitones</label><select id="${location}-instrumental-pitch" data-playback-control="instrumental-pitch" disabled>${pitches}</select>
      ${location === 'main' ? `<div class="instrumental-transport">
        <div class="instrumental-start-row"><label for="main-instrumental-start">Start timestamp · m:ss</label><input id="main-instrumental-start" type="text" inputmode="decimal" value="0:00" placeholder="0:00" maxlength="12" disabled aria-describedby="instrumental-start-hint"></div>
        <small id="instrumental-start-hint">Align this time with the current MIDI position.</small>
        <div class="chorus-actions"><button id="sync-both-zero" type="button" disabled>Sync both from 0:00</button></div>
        <div class="instrumental-start-row"><label for="main-audio-offset">Offset · seconds</label><input id="main-audio-offset" type="number" value="0" step="0.1" min="-600" max="600" disabled aria-describedby="main-offset-hint"></div>
        <small id="main-offset-hint">Positive delays audio · negative skips ahead.</small>
        <label for="main-backing-volume">Volume <output id="main-backing-value">70%</output></label>
        <input id="main-backing-volume" type="range" min="0" max="100" value="70" disabled aria-label="Instrumental volume">
      </div>` : ''}
    </div>
  </section>`;
}

$('app').innerHTML = `
  <aside class="sidebar">
    <a class="brand" href="#" aria-label="EMONO home"><span class="brand-mark">${icon('bow')}</span>EMONO<span class="brand-dot">.</span></a>
    <div class="sidebar-label">YOUR CREATIVE SPACE</div>
    <nav>
      <button class="nav-item active" data-section="studio">${icon('studio')} Express Studio <span class="nav-dot"></span></button>
      <button class="nav-item" data-section="split">${icon('layers')} Split stems</button>
      <button class="nav-item" data-section="library">${icon('folder')} Emotion archive <span id="take-count" class="nav-count">0</span></button>
      <button class="nav-item" data-section="setup">${icon('mic')} Instrument setup</button>
    </nav>
    <div class="sidebar-bottom">
      <div class="tuning-card"><span class="small-eyebrow">MADE FOR YOUR VIOLA</span><div class="tuning-notes"><span>C</span><span>G</span><span>D</span><span>A</span></div><p>Four strings. Endless expression.</p></div>
      <button id="help" class="nav-item">${icon('help')} A little help</button>
      <div class="local-note"><span class="status-dot"></span> Your music stays on this device</div>
    </div>
  </aside>
  <div class="workspace">
    <header class="topbar"><div><span class="breadcrumb">Your workspace</span>${icon('chevron')}<span id="breadcrumb-current">Express Studio</span></div><span class="topbar-note">${icon('headphones')} POETIC ARCHIVE</span></header>
    <main>
      <section id="studio-view">
        <div class="hero">
          <div class="hero-copy">
            <div class="eyebrow"><span></span> YOUR STRINGS, YOUR STORY</div>
            <h1>Find your own <em>rhythm.</em></h1>
            <p>A familiar melody. A new way to make it yours.</p>
            <button id="load-demo" class="button light">${icon('music')} Try a demo</button>
          </div>
          <div class="hero-art">
            <canvas id="viola-canvas" aria-label="Hand-drawn viola illustration"></canvas>
            <span class="hero-hint">Move your pointer — the instrument shifts with you</span>
          </div>
        </div>
        <div class="session-strip"><div class="session-icon">${icon('music')}</div><div><span class="small-eyebrow">ON YOUR MUSIC STAND</span><h2 id="score-title">Loading Beyond…</h2></div><div class="session-meta"><span id="score-key">F major</span><span id="score-tempo">77 BPM</span><span>Viola · CGDA</span></div><button id="import-score" class="button ghost">${icon('arrow')} Import score</button><input type="file" id="score-file" accept=".mid,.midi,.abc" hidden></div>
        <div class="studio-grid">
          <section class="panel guide-panel">
            <div class="panel-heading"><div><span class="section-number">01</span><h2>Follow the melody</h2></div><span class="badge">No score reading needed</span></div>
            <div class="guide-toolbar"><div class="segmented" id="notation-mode" aria-label="Melody view"><button class="selected" data-mode="strings" aria-pressed="true">String guide</button><button data-mode="score" aria-pressed="false">Sheet music</button><button data-mode="particles" aria-pressed="false">Particle field</button></div><button id="expand-guide" class="text-button" title="Show finger placement guide">${icon('help')}</button></div>
            <div class="now-note"><div><span class="small-eyebrow">PLAY THIS NOTE</span><div class="current-pitch" id="current-pitch">D<span>4</span></div></div><div class="note-directions"><span id="current-string" class="string-pill">D STRING</span><div><span id="current-finger" class="finger-number">0</span><span id="finger-description">Open string<br><small>No finger needed</small></span></div></div><div class="next-note"><span class="small-eyebrow">UP NEXT</span><strong id="next-pitch">E4</strong>${icon('chevron')}</div></div>
            <div id="guide-visual" class="guide-visual scene-guide"><canvas id="annotation-canvas" aria-label="Three dimensional score ribbon"></canvas><canvas id="particle-canvas" hidden aria-label="Aetheria perspective strings C, G, D, A. Glowing note orbs fall along curved strings to the PLAY line, with note names, finger labels, and duration trails."></canvas><div class="scene-legend"><span id="legend-label"><i class="legend-dot"></i> Finger number</span><span id="legend-open"><b>0</b> = open string</span><span id="range-status">${icon('check')} Within first position</span></div></div>
            <div id="sheet-music" role="region" aria-label="Sheet music, scroll to read the full score" tabindex="0" hidden><div id="sheet-score"></div></div>
            <div class="track-settings"><label>Melody track<select id="track-select"><option>Loading melody…</option></select></label></div>
            ${playbackControls('tools')}
          </section>
          <div class="right-stack">
            <section class="panel accompaniment-panel"><div class="panel-heading"><div><span class="section-number">02</span><h2>Your accompaniment</h2></div>${icon('music')}</div><div id="audio-drop" class="dropzone" tabindex="0" role="button" aria-label="Upload accompaniment audio"><div class="upload-circle">${icon('arrow')}</div><strong>Drop your instrumental here</strong><span>or <u>browse files</u></span><small>MP3, WAV, M4A, OGG · up to 100 MB</small></div><input id="audio-file" type="file" accept="audio/*" hidden><div id="audio-loaded" hidden><div class="audio-file-row"><div class="file-icon">${icon('music')}</div><div><strong id="audio-name"></strong><small id="audio-length"></small></div><button id="replace-audio" class="text-button">Replace</button></div><canvas id="waveform" height="65"></canvas><label class="offset-label">Accompaniment starts at <input id="audio-offset" type="number" value="0" step="0.1" min="-600" max="600"> s <span title="Positive values delay the accompaniment. Negative values start inside the file.">ⓘ</span></label></div><div class="mixer-row"><span>${icon('volume')} Accompaniment</span><input type="range" id="backing-volume" min="0" max="100" value="70" aria-label="Accompaniment volume"><output id="backing-value">70%</output></div><div class="mixer-row"><span>${icon('music')} Guide melody</span><input type="range" id="lead-volume" min="0" max="100" value="35" aria-label="Guide melody volume"><output id="lead-value">35%</output></div></section>
            <section class="panel input-panel"><div class="panel-heading"><div><span class="section-number">03</span><h2>Bring your strings in</h2></div><span id="input-status" class="connection-status"><i></i> Not connected</span></div><p>Connect your pickup through an audio interface,<br>then let your instrument join the music.</p><div class="input-actions"><button id="connect-audio" class="button light">${icon('mic')} Connect audio</button><button id="connect-midi" class="button ghost">MIDI input ${icon('chevron')}</button></div><div id="input-controls" hidden><select id="input-device" aria-label="Audio input device"></select><div class="live-input"><div class="level-meter"><div id="level-fill"></div></div><span id="live-pitch">Listening…</span></div><div class="input-options"><label><input type="checkbox" id="monitor"> Hear my instrument</label><label>Gain <input type="range" id="input-volume" min="0" max="200" value="100" aria-label="Input gain"></label></div></div><div id="midi-controls" hidden><select id="midi-device" aria-label="MIDI input device"></select></div><div class="input-footnote">${icon('headphones')} Use headphones when monitoring your input.</div></section>
          </div>
        </div>
        <div class="practice-tip"><span class="tip-symbol">✦</span><p><strong>Start slow. Feel each note.</strong> Lower the tempo and follow the finger numbers. Your expression matters more than perfection.</p><span>MAKE IT YOURS</span></div>
      </section>
      <section id="library-view" hidden><div class="page-heading"><div><div class="eyebrow"><span></span> LITTLE MOMENTS, KEPT</div><h1>Your <em>emotion archive.</em></h1><p>A date, a feeling, a melody. Keep a little of yourself in every recording.</p></div></div><datalist id="emotion-options"><option value="Relief"><option value="Calm"><option value="Focused"><option value="Joyful"><option value="Hopeful"><option value="Reflective"><option value="Melancholy"><option value="Anxious"><option value="Frustrated"><option value="Grateful"></datalist><div class="archive-filter-bar" id="archive-filter-bar" hidden><span class="small-eyebrow">FIND A FEELING</span><div id="archive-filters" role="group" aria-label="Filter recordings by emotion"></div><p id="archive-filter-summary" role="status" aria-live="polite"></p></div><div class="panel library-panel" id="takes-list"></div></section>
      <section id="split-view" hidden></section>
      <section id="setup-view" hidden><div class="page-heading"><div><div class="eyebrow"><span></span> FOUR STRINGS, ONE VOICE</div><h1>Meet your <em>instrument.</em></h1><p>A simple guide to your DIY viola.</p></div></div><div class="panel setup-panel"><h2>Start with CGDA tuning</h2><p>From your lowest string to your highest: C3 (130.81 Hz), G3 (196.00 Hz), D4 (293.66 Hz), A4 (440.00 Hz). Select a string to hear its reference tone.</p><div id="tuning-buttons"></div><h2>Follow fingers, not notation</h2><p>0 means play the open string. Fingers 1–4 stop the string at the marked position. L and H mean a lower or higher finger placement. Position depends on your instrument’s vibrating string length; the guide below shows the distance from the nut as a percentage.</p><div id="finger-chart"></div><h2>Connect your pickup</h2><p>Plug the pickup into an audio interface’s instrument input, then connect the interface by USB. Choose “Connect audio” in the studio and allow microphone access. A passive pickup may need a preamp; a computer headphone socket is usually not an instrument input.</p><p>Use headphones for monitoring. You can leave monitoring off if your interface provides direct monitoring; your input will still be included in recordings.</p><h2>Match your accompaniment</h2><p>Import the main melody MIDI or ABC file, choose its track, then add your orchestral instrumental. MIDI melody and Instrumental each have independent tempo and pitch controls on the main interface and in Studio tools. MIDI tempo is in BPM; instrumental tempo is a percentage of its original speed. Changing tempo preserves pitch. Set both streams to matching tempos, then use the accompaniment start offset to align the first notes. Use a negative offset to skip an introduction.</p></div></section>
    </main>
    <footer class="transport">
      <div class="main-transport-row" aria-label="MIDI and instrumental playback">
      <div class="transport-main"><button id="restart" class="icon-button" aria-label="Restart">${icon('back')}</button><button id="play" class="play-button" aria-label="Play MIDI and instrumental" title="Play MIDI and instrumental">${icon('play')}</button><button id="play-midi" class="midi-play-button" aria-label="Play MIDI only" title="Play MIDI only" disabled>${icon('play')}<span>MIDI</span></button><div class="transport-time"><strong id="time-current">0:00</strong><span>/ <span id="time-total">0:23</span></span></div></div>
      <div class="progress-area"><input type="range" id="progress" min="0" max="1000" value="0" aria-label="Playback position"><div><span id="transport-title">${defaultScoreTitle}</span><span id="playing-status">Ready when you are</span></div></div>
      <button id="loop" class="toggle-button" aria-label="Loop playback" aria-pressed="false">↻<small>Loop</small></button><button id="metronome" class="toggle-button" aria-label="Metronome" aria-pressed="false">${icon('studio')}<small>Click</small></button>
      <div class="record-actions"><button id="record" class="button record-button"><span class="record-dot"></span> Record</button><button id="export" class="icon-button export-button" aria-label="Export latest recording as MP3" disabled>${icon('down')}</button></div>
      </div>
      <div class="instrumental-transport-row" role="group" aria-label="Instrumental playback and synchronization">
        <button id="play-instrumental" class="instrumental-play-button" aria-label="Play instrumental only" title="Play instrumental only" disabled>${icon('play')}<span>Instrumental</span></button>
        <div class="instrumental-progress-area">
          <label for="main-instrumental-position"><span>Instrumental position</span><output id="main-instrumental-time">0:00 / 0:00</output></label>
          <input id="main-instrumental-position" type="range" min="0" max="0" step="0.1" value="0" disabled aria-label="Instrumental start and play position" aria-describedby="instrumental-sync-hint">
          <small id="instrumental-sync-hint">Drag to align with MIDI · saved automatically</small>
        </div>
      </div>
    </footer>
    ${playbackControls('main')}
  </div>
  <div id="toast" class="toast" role="status"></div>
  <dialog id="help-dialog"><button id="close-help" class="dialog-close" aria-label="Close help">×</button><span class="eyebrow">A LITTLE GUIDANCE</span><h2>Make room for your music.</h2><ol><li><strong>Import a melody.</strong> Drop a MIDI or ABC file onto the melody panel, or try the demo. Choose the main melody track.</li><li><strong>Add the orchestra.</strong> Drop your instrumental audio into the accompaniment box. Adjust its volume and start offset.</li><li><strong>Connect your viola.</strong> Use a USB audio interface and grant microphone access. MIDI devices are also supported.</li><li><strong>Follow the strings.</strong> The note label tells you which string and finger to use. Lower the tempo to practice.</li><li><strong>Keep a feeling.</strong> Record your mix, then visit Emotion archive. Each take keeps its date. Choose or type an emotion, write a reflection, and press Save reflection.</li></ol><p>Space: play / pause · R: start / stop recording. The emotion archive is saved in this browser on this device. Download MP3s for a separate copy; clearing site data removes the archive. Imported scores and accompaniment stay in the current tab.</p></dialog>
`;

document.querySelector('.now-note').insertAdjacentHTML('beforeend', '<span id="current-chorus-cue" class="current-chorus-cue" hidden>FIRST CHORUS</span>');
initPlaybackPanel(document.querySelector('.main-playback-settings'));
$('input-controls').insertAdjacentHTML('beforeend', `
  <div class="pickup-cleanup">
    <label>Pickup channel <select id="input-channel"><option value="0">Input 1 / left</option><option value="1">Input 2 / right</option><option value="stereo">Both / stereo</option></select></label>
    <label class="cleanup-toggle"><input type="checkbox" id="input-cleanup" checked> Clean up pickup sound</label>
    <div id="cleanup-settings">
      <label>Electrical hum <select id="input-hum"><option value="50">50 Hz</option><option value="60">60 Hz</option><option value="0">Off</option></select></label>
      <label>Noise gate <input type="range" id="input-gate" min="-70" max="-25" value="-48"><output id="input-gate-value">−48 dB</output></label>
      <label>Hiss filter <select id="input-tone"><option value="6500">Gentle · 6.5 kHz</option><option value="4500">Stronger · 4.5 kHz</option><option value="12000">Bright · 12 kHz</option></select></label>
    </div>
    <p id="cleanup-description">Reduces rumble, hum and hiss; softens noise between notes and limits loud peaks. Applies to headphones and recordings.</p>
    <p>Raise the gate toward −25 dB until idle noise fades. Lower it if quiet notes disappear. Choose the channel your pickup is plugged into.</p>
    <span id="input-level-status" role="status">Play a note to check your level.</span>
    <button id="disconnect-audio" class="text-button">Disconnect audio</button>
  </div>`);
$('input-controls').insertAdjacentHTML('beforebegin', '<p id="input-error" class="input-error" role="alert" hidden></p>');

function toast(message) { $('toast').textContent = message; $('toast').classList.add('visible'); clearTimeout(toast.timer); toast.timer = setTimeout(() => $('toast').classList.remove('visible'), 4500); }
function applyAutomaticSettings() {
  if (autoSync && instrumentalBpm && notes.length) speed = instrumentalBpm * accompanimentSpeed / scoreBpm;
  if (autoFit && notes.length) midiTranspose = fitLowerPitch(notes).shift;
}
function updateAutomaticStatus() {
  if (!$('auto-sync')) return;
  $('auto-sync').checked = autoSync; $('auto-fit').checked = autoFit;
  $('instrumental-bpm').value = instrumentalBpm ?? '';
  $('instrumental-bpm').disabled = !accompaniment;
  $('beat-status').textContent = beatMessage + (autoSync && instrumentalBpm && notes.length ? ` MIDI follows at ${Number((scoreBpm * speed).toFixed(2))} BPM.` : '');
  const remaining = notes.filter(n => !fingering(n.midi + midiTranspose)).length;
  $('fit-status').textContent = notes.length
    ? `MIDI pitch: ${midiTranspose === 0 ? 'original' : `${midiTranspose} semitones`}. ${remaining ? `${remaining} notes still need a shift; change tuning or pitch manually.` : 'All notes fit your strings in first position.'}`
    : 'Load a melody to check its range.';
}
function changeAutomaticSettings() {
  const state = captureTransport(); stopPlayback();
  applyAutomaticSettings(); position = Math.min(position, fullDuration());
  updateTempo(); renderGuide(); refreshTime();
  resumeTransport(state);
}
async function analyseAccompaniment(buffer, request) {
  try {
    let result;
    if (tempoCache.has(buffer)) result = tempoCache.get(buffer);
    else { result = await estimateBufferTempo(buffer, scoreBpm); tempoCache.set(buffer, result); }
    if (request !== accompanimentRequest || buffer !== accompaniment) return;
    instrumentalBpm = result?.bpm ?? null;
    beatMessage = result ? `Estimated instrumental beat: ${result.bpm} BPM. Correct it below if needed.`
      : 'No clear steady beat found. Enter the instrumental BPM below to sync.';
    changeAutomaticSettings();
  } catch {
    if (request !== accompanimentRequest || buffer !== accompaniment) return;
    beatMessage = 'Beat analysis is unavailable. Enter the instrumental BPM below to sync.';
    updateAutomaticStatus();
  }
}
function activeNotes() { return notes.map(n => ({ ...n, midi: n.midi + midiTranspose, time: n.time / speed, duration: n.duration / speed })); }
function audioOffset() { return Math.max(-Math.max(600, (accompaniment?.duration || 0) / accompanimentSpeed), Math.min(600, Number($('audio-offset').value) || 0)); }
function syncStorageKey() { return `emostudio-accompaniment-sync:${accompanimentKey}`; }
function identifyAccompaniment(buffer, name, selection) {
  if (selection !== 'custom') return `bundled:${selection}`;
  // Sample the decoded content so reimporting the same audio restores its alignment.
  const samples = buffer.getChannelData(0);
  let hash = 2166136261;
  for (let i = 0; i < 1024; i++) hash = Math.imul(hash ^ Math.round(samples[Math.floor(i * samples.length / 1024)] * 32767), 16777619);
  return `imported:${name}:${buffer.length}:${buffer.sampleRate}:${hash >>> 0}`;
}
function restoreSyncPoint() {
  syncPoint = null;
  try {
    const saved = JSON.parse(localStorage.getItem(syncStorageKey()));
    if (saved && Number.isFinite(saved.midiSeconds) && Number.isFinite(saved.audioSeconds)) syncPoint = saved;
  } catch { /* Timing remains usable when browser storage is unavailable. */ }
}
function applySyncPoint() {
  if (syncPoint) $('audio-offset').value = Number((syncPoint.midiSeconds / speed - syncPoint.audioSeconds / accompanimentSpeed).toFixed(6));
  $('main-audio-offset').value = $('audio-offset').value;
}
function rememberSyncPoint(filePosition, midiSeconds = position * speed) {
  syncPoint = { midiSeconds, audioSeconds: filePosition };
  applySyncPoint();
  try { localStorage.setItem(syncStorageKey(), JSON.stringify(syncPoint)); } catch { /* Keep the alignment for this tab. */ }
}
function currentInstrumentalPosition() {
  if (instrumentalOnly) return Math.max(0, Math.min(accompaniment?.duration || 0, instrumentalPosition + (instrumentalSource ? (ctx.currentTime - instrumentalStartedAt) * accompanimentSpeed : 0)));
  return Math.max(0, Math.min(accompaniment?.duration || 0, (position - audioOffset()) * accompanimentSpeed));
}
function updateChorusMarker() {
  const input = $('midi-chorus-time');
  input.disabled = $('mark-midi-chorus').disabled = !notes.length;
  $('jump-midi-chorus').disabled = !chorusNote;
  if (document.activeElement !== input) input.value = chorusNote ? chorusTimestamp(chorusNote.time / speed) : '';
  $('midi-chorus-status').textContent = chorusNote ? `${noteName(chorusNote.midi + midiTranspose)} · ${chorusTimestamp(chorusNote.time / speed)} at this tempo. Clear the time to remove.` : 'Mark the first chorus note to align your instrumental.';
  $('instrumental-start-hint').textContent = chorusNote ? `Align this time with MIDI first chorus · ${chorusTimestamp(chorusNote.time / speed)}.` : 'Align this time with the current MIDI position.';
  if (syncPoint?.midiSeconds === 0 && syncPoint.audioSeconds === 0) $('instrumental-start-hint').textContent = 'Both aligned at 0:00. Enter a timestamp to choose another alignment.';
}
function restoreChorusMarker(defaultSeconds = bundledChorusTime) {
  let seconds = defaultSeconds;
  try {
    const stored = localStorage.getItem(chorusStorageKey(notes));
    if (stored !== null) seconds = JSON.parse(stored);
  } catch { /* Use the bundled marker when storage is unavailable. */ }
  chorusNote = Number.isFinite(seconds) && seconds >= 0 && seconds < duration ? nearestNote(notes, seconds) : null;
  updateChorusMarker();
}
function saveChorusMarker(note) {
  chorusNote = note;
  try { localStorage.setItem(chorusStorageKey(notes), JSON.stringify(note?.time ?? null)); } catch { /* Keep the marker in this tab. */ }
  updateChorusMarker();
  renderGuide();
}
function captureTransport() {
  return { main: playing, midiOnly: midiOnlyPlaying, solo: instrumentalOnly, running: !!instrumentalSource, filePosition: currentInstrumentalPosition() };
}
function resumeTransport(state) {
  if (state.main) startPlayback(!state.midiOnly);
  else if (state.solo) {
    instrumentalOnly = true; instrumentalPosition = state.filePosition;
    if (state.running) startInstrumentalPlayback(state.filePosition);
    else refreshTime();
  }
}
function fullDuration() { return Math.max(duration / speed, accompaniment ? accompaniment.duration / accompanimentSpeed + audioOffset() : 0, .01); }
async function loadDemo() {
  $('load-demo').disabled = true;
  const firstLoad = !tracks.length;
  if (firstLoad) { $('play').disabled = true; $('record').disabled = true; }
  try {
    const response = await fetch(defaultMidiUrl);
    if (!response.ok) throw new Error(`MIDI request failed (${response.status}).`);
    return await importScore(new File([await response.arrayBuffer()], 'beyond.mid', { type: 'audio/midi' }), { title: defaultScoreTitle, notify: false });
  } catch (error) {
    toast(`Could not load Beyond: ${error.message}`);
    return false;
  } finally {
    $('load-demo').disabled = false;
    if (firstLoad) { $('play').disabled = !tracks.length; $('record').disabled = !tracks.length; }
  }
}
function updateTempo() {
  applySyncPoint();
  // Keep decimal settings visible without floating-point conversion noise.
  const midiTempo = Number((scoreBpm * speed).toFixed(6));
  const instrumentalTempo = Number((accompanimentSpeed * 100).toFixed(6));
  $('score-tempo').textContent = `${midiTempo} BPM`;
  const values = { 'midi-tempo': midiTempo, 'midi-pitch': midiTranspose, 'instrumental-tempo': instrumentalTempo, 'instrumental-pitch': accompanimentTranspose };
  document.querySelectorAll('[data-playback-control]').forEach(control => {
    control.value = values[control.dataset.playbackControl];
    control.disabled = control.dataset.playbackControl.startsWith('instrumental') && !accompaniment;
  });
  document.querySelectorAll('.instrumental-controls').forEach(card => { card.title = accompaniment ? (autoSync ? 'MIDI follows instrumental tempo while sync is enabled. Pitch controls remain independent.' : 'Instrumental tempo and pitch are independent of the MIDI melody.') : 'Import an instrumental in Studio tools to enable these controls.'; });
  $('main-instrumental-position').disabled = $('main-instrumental-start').disabled = $('main-backing-volume').disabled = !accompaniment;
  $('play-instrumental').disabled = !accompaniment;
  $('play-midi').disabled = !notes.length;
  $('sync-both-zero').disabled = !notes.length || !accompaniment;
  $('audio-offset').min = -Math.max(600, (accompaniment?.duration || 0) / accompanimentSpeed);
  $('main-audio-offset').min = $('audio-offset').min;
  $('main-audio-offset').disabled = !accompaniment;
  updateChorusMarker();
  updateAutomaticStatus();
}
function refreshTime() {
  $('time-current').textContent = timeLabel(position); $('time-total').textContent = timeLabel(fullDuration()); $('progress').value = position / fullDuration() * 1000;
  const length = accompaniment?.duration || 0;
  const filePosition = Number(currentInstrumentalPosition().toFixed(6));
  $('main-instrumental-position').max = length;
  if (!instrumentalSeeking) $('main-instrumental-position').value = filePosition;
  $('main-instrumental-time').textContent = `${timeLabel(filePosition)} / ${timeLabel(length)}`;
  $('main-instrumental-position').setAttribute('aria-valuetext', `${timeLabel(filePosition)} of ${timeLabel(length)}`);
  if (document.activeElement !== $('main-instrumental-start')) $('main-instrumental-start').value = chorusTimestamp(syncPoint?.audioSeconds ?? 0);
}
function renderGuide() {
  const all = activeNotes(); let index = all.findIndex(n => n.time + n.duration > position); if (index < 0) index = Math.max(0, all.length - 1);
  const current = all[index], next = all[index + 1]; const f = current && fingering(current.midi);
  const atChorus = !!chorusNote && !!current && Math.abs(current.time * speed - chorusNote.time) < .001 && position >= current.time;
  document.querySelector('.now-note').classList.toggle('at-chorus', atChorus);
  $('current-chorus-cue').hidden = !atChorus;
  if (current) { const name = noteName(current.midi); $('current-pitch').innerHTML = `${name.slice(0, -1)}<span>${name.slice(-1)}</span>`; $('current-string').textContent = f ? `${f.name} STRING` : 'OUT OF RANGE'; $('current-string').style.background = f ? f.color + '20' : '#f7dbd2'; $('current-string').style.color = f?.color || '#b34d32'; $('current-finger').textContent = f?.finger || '—'; $('finger-description').innerHTML = f ? (f.delta === 0 ? 'Open string<br><small>No finger needed</small>' : `Finger ${f.finger}<br><small>${f.finger.includes('L') ? 'Low placement' : f.finger.includes('H') ? 'High placement' : 'First position'}</small>`) : 'Shift or transpose<br><small>Outside this guide</small>'; }
  $('next-pitch').textContent = next ? noteName(next.midi) : '—';
  const out = all.filter(n => !fingering(n.midi)).length;
  $('range-status').innerHTML = out ? `${out} notes need a shift / transpose` : `${icon('check')} Within first position`;
  $('range-status').classList.toggle('range-warning', !!out);
  const mode = document.querySelector('#notation-mode .selected')?.dataset.mode;
  if (mode === 'score') renderSheetMusic();
  $('legend-label').innerHTML = `<i class="legend-dot"></i> ${mode === 'particles' ? 'Dots fall to PLAY · tails = duration' : 'Finger number'}`;
  $('legend-open').hidden = mode === 'particles';
  guideDisplay?.update(all, index, fingering, noteName, position, playing);
}
function renderSheetMusic() {
  const trackIndex = Number($('track-select').value) || 0;
  if (!tracks[trackIndex] || !scoreHeader) return;
  const key = `${trackIndex}:${midiTranspose}:${scoreBpm * speed}`;
  if (key === sheetCacheKey) return;
  try {
    const abc = scoreAbc || midiNotation(tracks[trackIndex], scoreHeader, {
      title: $('score-title').textContent, transpose: midiTranspose, bpm: scoreBpm * speed,
    });
    $('sheet-score').replaceChildren();
    ABCJS.renderAbc('sheet-score', abc, {
      responsive: 'resize', add_classes: true, staffwidth: 900,
      foregroundColor: 'currentColor',
      visualTranspose: scoreAbc ? midiTranspose : 0,
    });
    sheetCacheKey = key;
  } catch (error) {
    $('sheet-score').textContent = `Could not display sheet music: ${error.message}`;
    sheetCacheKey = key;
  }
}
async function ensureAudio() {
  if (!ctx) {
    ctx = new AudioContext(); playbackBus = ctx.createGain(); playbackBus.gain.value = .85; playbackBus.connect(ctx.destination); recordBus = ctx.createGain(); recordBus.gain.value = .85;
    midiPlaybackGain = ctx.createGain(); midiPlaybackGain.gain.value = midiSoundMuted ? 0 : 1; midiPlaybackGain.connect(playbackBus);
    leadGain = ctx.createGain(); leadGain.gain.value = Number($('lead-volume').value) / 100; leadGain.connect(midiPlaybackGain); leadGain.connect(recordBus);
    expressiveVoice = createExpressiveVoice(ctx, leadGain);
    musicBoxVoice = createMusicBoxVoice(ctx, leadGain);
    backingGain = ctx.createGain(); backingGain.gain.value = Number($('backing-volume').value) / 100; backingGain.connect(playbackBus); backingGain.connect(recordBus);
    inputGain = ctx.createGain(); inputGain.gain.value = Number($('input-volume').value) / 100; inputGain.connect(recordBus); monitorGain = ctx.createGain(); monitorGain.gain.value = $('monitor').checked ? 1 : 0; inputGain.connect(monitorGain); monitorGain.connect(playbackBus);
    processor = ctx.createScriptProcessor(4096, 2, 2); recordBus.connect(processor); const silent = ctx.createGain(); silent.gain.value = 0; processor.connect(silent); silent.connect(ctx.destination);
    processor.onaudioprocess = (event) => {
      if (!recording) return;
      recordedL.push(new Float32Array(event.inputBuffer.getChannelData(0))); recordedR.push(new Float32Array(event.inputBuffer.getChannelData(1))); recordedSamples += event.inputBuffer.length;
      $('record').innerHTML = `<span class="record-dot"></span> Stop · ${timeLabel(recordedSamples / ctx.sampleRate)}`;
      if (recordedSamples / ctx.sampleRate >= 600) finishRecording();
    };
  }
  await ctx.resume();
}
function tone(midi, when, length, velocity = .6, target = leadGain) {
  if (target !== leadGain) return referenceTone(midi, when, length, velocity, target);
  const instrumentVoice = midiSound === 'expressive-strings' ? expressiveVoice : musicBoxVoice;
  const voice = instrumentVoice.play(midi, when, length, velocity, ended => { scheduled = scheduled.filter(node => node !== ended); });
  scheduled.push(voice);
}
function referenceTone(midi, when, length, velocity = .6, target = leadGain) {
  const oscillator = ctx.createOscillator(), envelope = ctx.createGain(); oscillator.type = 'triangle'; oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  envelope.gain.setValueAtTime(0, when); envelope.gain.linearRampToValueAtTime(velocity * .28, when + .015); envelope.gain.setValueAtTime(velocity * .22, when + Math.max(.02, length - .05)); envelope.gain.linearRampToValueAtTime(0, when + Math.max(.06, length));
  oscillator.connect(envelope); envelope.connect(target); oscillator.start(when); oscillator.stop(when + Math.max(.06, length) + .02); scheduled.push(oscillator); oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); scheduled = scheduled.filter(n => n !== oscillator); };
}
function scheduleMelody() {
  if (!playing || !ctx) return;
  const horizon = position + .3;
  activeNotes().filter(n => n.time >= scheduledUntil && n.time < horizon && n.time + n.duration > position).forEach(n => tone(n.midi, ctx.currentTime + Math.max(0, n.time - position), n.duration, n.velocity));
  scheduledUntil = horizon;
}
async function startPlayback(withAccompaniment = true) {
  await ensureAudio(); if (playing) return;
  stopInstrumentalPlayback(); instrumentalOnly = false;
  midiOnlyPlaying = !withAccompaniment;
  if (position >= (withAccompaniment ? fullDuration() : duration / speed) - .01) position = 0;
  playing = true; startedAt = ctx.currentTime - position; scheduledUntil = position; lastBeat = -1; scheduleMelody();
  activeNotes().filter(n => n.time < position && n.time + n.duration > position).forEach(n => tone(n.midi, ctx.currentTime, n.time + n.duration - position, n.velocity));
  if (withAccompaniment && accompaniment) {
    const start = audioOffset(), filePosition = Math.max(0, (position - start) * accompanimentSpeed);
    if (filePosition < accompaniment.duration) {
      launchInstrumental(filePosition, ctx.currentTime + Math.max(0, start - position));
    }
  }
  updateMelodyButtons();
  $('playing-status').textContent = midiOnlyPlaying ? 'MIDI melody playing' : 'A little music in motion';
}
function updateMelodyButtons() {
  const together = playing && !midiOnlyPlaying, solo = playing && midiOnlyPlaying;
  $('play').innerHTML = icon(together ? 'pause' : 'play');
  $('play').setAttribute('aria-label', together ? 'Pause MIDI and instrumental' : 'Play MIDI and instrumental');
  $('play').title = together ? 'Pause MIDI and instrumental' : 'Play MIDI and instrumental';
  $('play-midi').innerHTML = `${icon(solo ? 'pause' : 'play')}<span>MIDI</span>`;
  $('play-midi').setAttribute('aria-label', solo ? 'Pause MIDI' : 'Play MIDI only');
  $('play-midi').title = solo ? 'Pause MIDI' : 'Play MIDI only';
  $('play-midi').classList.toggle('on', solo);
}
function toggleMainPlayback() {
  if (playing && !midiOnlyPlaying) stopPlayback();
  else { stopPlayback(); startPlayback(); }
}
function updateInstrumentalButton() {
  const active = !!instrumentalSource;
  $('play-instrumental').innerHTML = `${icon(active ? 'pause' : 'play')}<span>Instrumental</span>`;
  $('play-instrumental').setAttribute('aria-label', active ? 'Pause instrumental' : 'Play instrumental only');
  $('play-instrumental').title = active ? 'Pause instrumental' : 'Play instrumental only';
  $('play-instrumental').classList.toggle('on', active);
}
function launchInstrumental(offset, when = ctx.currentTime) {
  instrumentalPosition = offset; instrumentalStartedAt = when;
  instrumentalSource = playAccompaniment(ctx, accompaniment, backingGain, { when, offset, tempo: accompanimentSpeed, semitones: accompanimentTranspose }, ended => {
    if (instrumentalSource !== ended) return;
    instrumentalPosition = accompaniment.duration; instrumentalSource = null;
    updateInstrumentalButton(); refreshTime();
  });
  updateInstrumentalButton();
}
function stopInstrumentalPlayback() {
  if (instrumentalOnly) instrumentalPosition = currentInstrumentalPosition();
  const source = instrumentalSource; instrumentalSource = null;
  try { source?.stop(); } catch { /* Already ended. */ }
  updateInstrumentalButton();
}
async function startInstrumentalPlayback(filePosition = currentInstrumentalPosition()) {
  if (!accompaniment) return;
  await ensureAudio();
  stopPlayback();
  instrumentalOnly = true;
  if (filePosition >= accompaniment.duration - .01) filePosition = 0;
  launchInstrumental(filePosition);
  refreshTime();
}
function stopPlayback(reset = false) {
  if (playing && ctx) position = Math.min(fullDuration(), ctx.currentTime - startedAt);
  stopInstrumentalPlayback(); instrumentalOnly = false;
  playing = false; [...scheduled].forEach(s => { try { s.stop(); } catch {} }); scheduled = []; if (reset) position = 0;
  midiOnlyPlaying = false;
  expressiveVoice?.silenceRoom();
  updateMelodyButtons(); $('playing-status').textContent = 'Ready when you are'; refreshTime(); renderGuide();
}
function tick() {
  if (playing) {
    position = ctx.currentTime - startedAt; scheduleMelody(); const beat = Math.floor(position / (60 / (scoreBpm * speed)));
    if (metronome && beat !== lastBeat) { tone(beat % 4 === 0 ? 96 : 89, ctx.currentTime, .055, .4, playbackBus); lastBeat = beat; }
    if (position >= (midiOnlyPlaying ? duration / speed : fullDuration())) { const withAccompaniment = !midiOnlyPlaying; stopPlayback(); if (loopEnabled) { position = 0; startPlayback(withAccompaniment); } else if (recording) finishRecording(); }
    if (performance.now() - lastGuideAt > 40) { lastGuideAt = performance.now(); refreshTime(); renderGuide(); }
  }
  else if (instrumentalOnly && instrumentalSource) refreshTime();
  requestAnimationFrame(tick);
}
async function importScore(file, { title: scoreTitle, notify = true } = {}) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) return toast('Please choose a score smaller than 20 MB.');
  try {
    let midi, abcText;
    if (/\.abc$/i.test(file.name)) {
      abcText = await file.text();
      const binary = ABCJS.synth.getMidiFile(abcText, { midiOutputType: 'binary' });
      midi = new Midi(binary[0]);
    } else if (/\.midi?$/i.test(file.name)) midi = new Midi(await file.arrayBuffer());
    else throw new Error('Choose a .mid, .midi, or .abc score.');
    const available = midi.tracks.filter(t => t.notes.length && !t.instrument.percussion);
    if (!available.length) throw new Error('No pitched notes found in this score.');
    if (available.reduce((total, track) => total + track.notes.length, 0) > 100000) throw new Error('This score is too large. Export the lead melody as a smaller MIDI file.');
    stopPlayback(); tracks = available; notes = tracks[0].notes.map(n => ({ midi: n.midi, time: n.time, duration: n.duration, velocity: n.velocity }));
    scoreBpm = midi.header.tempos[0]?.bpm || 120; speed = 1; duration = notes.reduce((end, n) => Math.max(end, n.time + n.duration), 0); position = 0;
    // First pickup note of “原谅我这一生…” in the bundled vocal melody.
    bundledChorusTime = scoreTitle === defaultScoreTitle ? midi.header.ticksToSeconds(43920) : null;
    restoreChorusMarker();
    $('track-select').replaceChildren(...tracks.map((t, i) => new Option(t.name || `Track ${i + 1} · ${t.instrument.name}`, i)));
    const title = scoreTitle || file.name.replace(/\.[^.]+$/, ''); $('score-title').textContent = title; $('transport-title').textContent = title; $('score-key').textContent = midi.header.keySignatures[0] ? `${midi.header.keySignatures[0].key} ${midi.header.keySignatures[0].scale}` : 'Imported melody';
    $('transport-title').title = title;
    midiTranspose = 0; scoreHeader = midi.header; scoreAbc = abcText || ''; sheetCacheKey = ''; $('sheet-score').replaceChildren();
    applyAutomaticSettings(); updateTempo(); renderGuide(); refreshTime();
    $('play').disabled = false; if (!recording) $('record').disabled = false;
    if (notify) toast(`Loaded ${notes.length} notes. Choose your lead melody track.`);
    return true;
  } catch (e) { toast(`Could not load score: ${e.message}`); return false; }
  finally { $('score-file').value = ''; }
}
function useAccompaniment(buffer, name, { selection = 'custom', openStudio = true } = {}) {
  accompanimentRequest++;
  stopPlayback();
  accompaniment = buffer;
  selectedAccompaniment = selection;
  if (selection === 'custom') {
    customAccompaniment = { buffer, name };
    $('accompaniment-custom').hidden = false;
    $('accompaniment-custom').textContent = `Imported · ${name}`;
  }
  $('accompaniment-select').value = selection;
  $('accompaniment-status').textContent = '';
  $('accompaniment-select').removeAttribute('aria-busy');
  accompanimentSpeed = 1; accompanimentTranspose = 0;
  accompanimentKey = identifyAccompaniment(buffer, name, selection);
  restoreSyncPoint();
  instrumentalBpm = null; beatMessage = 'Checking the instrumental beat…';
  $('audio-name').textContent = name;
  $('audio-length').textContent = `${timeLabel(buffer.duration)} · Instrumental accompaniment`;
  $('audio-drop').hidden = true; $('audio-loaded').hidden = false; $('audio-offset').value = '0';
  if (openStudio) navigate('studio');
  drawWaveform(); updateTempo(); refreshTime();
  analyseAccompaniment(buffer, accompanimentRequest);
}
async function decodeAccompaniment(data) {
  // Decode preloaded music without opening or resuming the playback AudioContext.
  const decoder = new OfflineAudioContext(2, 1, 48000);
  return decoder.decodeAudioData(data);
}
async function selectAccompaniment(selection) {
  if (selection === 'custom' && customAccompaniment) {
    useAccompaniment(customAccompaniment.buffer, customAccompaniment.name, { openStudio: false });
    return;
  }
  const preset = bundledAccompaniments[selection];
  if (!preset) return;
  const request = ++accompanimentRequest;
  $('accompaniment-select').setAttribute('aria-busy', 'true');
  $('accompaniment-status').textContent = `Loading ${preset.label}…`;
  try {
    const response = await fetch(preset.url);
    if (!response.ok) throw new Error(`Audio request failed (${response.status}).`);
    const data = await response.arrayBuffer();
    if (request !== accompanimentRequest) return;
    const decoded = await decodeAccompaniment(data);
    if (request !== accompanimentRequest) return;
    useAccompaniment(decoded, preset.name, { selection, openStudio: false });
  } catch (error) {
    if (request !== accompanimentRequest) return;
    $('accompaniment-select').value = accompaniment ? selectedAccompaniment : selection;
    $('accompaniment-status').textContent = 'Could not load accompaniment. Choose an option to retry or import an audio file.';
    toast(`Could not load ${preset.label}: ${error.message}`);
  } finally {
    if (request === accompanimentRequest) $('accompaniment-select').removeAttribute('aria-busy');
  }
}
async function importAudio(file) {
  if (!file) return;
  if (file.size > 100 * 1024 * 1024) return toast('Choose an audio file smaller than 100 MB.');
  const request = ++accompanimentRequest;
  $('accompaniment-select').setAttribute('aria-busy', 'true');
  $('accompaniment-status').textContent = 'Opening your accompaniment…';
  $('audio-drop').classList.add('loading'); $('audio-drop').querySelector('strong').textContent = 'Opening your accompaniment…';
  try {
    const decoded = await decodeAccompaniment(await file.arrayBuffer());
    if (request !== accompanimentRequest) return;
    useAccompaniment(decoded, file.name);
    toast('Your accompaniment is ready. Adjust its start offset if needed.');
  } catch {
    if (request !== accompanimentRequest) return;
    $('accompaniment-select').value = selectedAccompaniment;
    $('accompaniment-select').removeAttribute('aria-busy');
    $('accompaniment-status').textContent = 'Could not open the imported audio. Try a WAV or MP3 file.';
    toast('This audio could not be decoded. Try a WAV or MP3 file.');
  }
  finally { $('audio-drop').classList.remove('loading'); $('audio-drop').querySelector('strong').textContent = 'Drop your instrumental here'; $('audio-file').value = ''; }
}
function drawWaveform() {
  if (!accompaniment) return; const canvas = $('waveform'); canvas.width = Math.max(300, canvas.clientWidth * devicePixelRatio); canvas.height = 65 * devicePixelRatio; const c = canvas.getContext('2d'), samples = accompaniment.getChannelData(0); c.clearRect(0, 0, canvas.width, canvas.height); c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--aether-accent').trim() || '#b99a58';
  for (let x = 0; x < canvas.width; x += 5 * devicePixelRatio) { const i = Math.floor(x / canvas.width * samples.length); let peak = 0; for (let j = 0; j < Math.floor(samples.length / canvas.width) * 4; j += 16) peak = Math.max(peak, Math.abs(samples[Math.min(samples.length - 1, i + j)])); const h = Math.max(3, peak * canvas.height * .85); c.fillRect(x, (canvas.height - h) / 2, 2 * devicePixelRatio, h); }
}
async function connectAudio(deviceId) {
  if (connectingAudio) return;
  connectingAudio = true;
  $('connect-audio').disabled = $('input-device').disabled = true;
  $('input-error').hidden = true;
  let pendingStream;
  try {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw Object.assign(new Error('Open the app on localhost or HTTPS in Chrome or Edge.'), { name: 'SecurityError' });
    }
    await ensureAudio();
    pendingStream = await navigator.mediaDevices.getUserMedia({ audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), channelCount: { ideal: 2 }, echoCancellation: { ideal: false }, noiseSuppression: { ideal: false }, autoGainControl: { ideal: false } }, video: false });
    inputProcessing ||= await createInputProcessing(ctx, inputGain);
    updateInputProcessing();
    const nextSource = ctx.createMediaStreamSource(pendingStream);
    releaseInput();
    stream = pendingStream; pendingStream = null; inputSource = nextSource;
    rawAnalyser = ctx.createAnalyser(); rawAnalyser.fftSize = 4096; rawBuffer = new Float32Array(rawAnalyser.fftSize);
    analyser = ctx.createAnalyser(); analyser.fftSize = 4096; inputGain.connect(analyser); pitchBuffer = new Float32Array(analyser.fftSize);
    const track = stream.getAudioTracks()[0];
    $('input-channel').querySelector('[value="1"]').disabled = track.getSettings().channelCount === 1;
    if ($('input-channel').value === '1' && track.getSettings().channelCount === 1) $('input-channel').value = '0';
    routeInput();
    // Device enumeration may be restricted even when recording permission works.
    try {
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
      $('input-device').replaceChildren(new Option('Default input', ''), ...devices.map((d, i) => new Option(d.label || `Input ${i + 1}`, d.deviceId)));
      $('input-device').value = track.getSettings().deviceId || '';
    } catch { $('input-device').replaceChildren(new Option('Connected input (default)', '')); }
    $('input-controls').hidden = false; $('connect-audio').innerHTML = `${icon('check')} Audio connected`; $('input-status').innerHTML = '<i></i> Connected'; $('input-status').classList.add('connected');
    cancelAnimationFrame(pitchFrame); detectPitch(); toast('Audio connected. Your instrument will be included in recordings.');
    track.onended = () => {
      disconnectInput();
      $('input-error').textContent = 'The input disconnected. Check the USB cable, then press Connect audio again.';
      $('input-error').hidden = false;
    };
  } catch (e) {
    pendingStream?.getTracks().forEach(t => t.stop());
    $('input-error').textContent = inputErrorMessage(e); $('input-error').hidden = false;
    if (!stream) { $('input-status').textContent = 'Connection failed'; $('input-status').classList.remove('connected'); }
    toast(inputErrorMessage(e));
  } finally {
    connectingAudio = false; $('connect-audio').disabled = $('input-device').disabled = false;
  }
}
function updateInputProcessing() {
  const enabled = $('input-cleanup').checked;
  $('cleanup-settings').hidden = !enabled;
  $('input-gate-value').textContent = `${$('input-gate').value} dB`;
  inputProcessing?.update({ enabled, threshold: Number($('input-gate').value), humHz: Number($('input-hum').value), toneHz: Number($('input-tone').value) });
  if (inputProcessing && !inputProcessing.gateAvailable) {
    $('input-gate').disabled = true;
    $('cleanup-description').textContent = 'Rumble, hum and hiss filters and peak limiting are available. The noise gate could not load; restart the app and retry in Chrome or Edge.';
  }
}
function routeInput() {
  if (!inputSource) return;
  inputSource.disconnect(); inputSplitter?.disconnect();
  const channel = $('input-channel').value;
  if (channel === 'stereo') {
    inputSource.connect(inputProcessing.inlet); inputSource.connect(rawAnalyser);
  } else {
    inputSplitter = ctx.createChannelSplitter(2);
    inputSource.connect(inputSplitter);
    inputSplitter.connect(inputProcessing.inlet, Number(channel), 0);
    inputSplitter.connect(rawAnalyser, Number(channel), 0);
  }
}
function releaseInput() {
  cancelAnimationFrame(pitchFrame);
  stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null;
  inputSource?.disconnect(); inputSource = null; inputSplitter?.disconnect(); inputSplitter = null;
  if (analyser) inputGain.disconnect(analyser);
  analyser = null; rawAnalyser = null;
}
function disconnectInput() {
  releaseInput();
  $('input-status').innerHTML = '<i></i> Disconnected'; $('input-status').classList.remove('connected');
  $('connect-audio').innerHTML = `${icon('mic')} Connect audio`; $('input-controls').hidden = true;
  $('level-fill').style.width = '0%';
}
function detectPitch() {
  if (!analyser) return;
  if (performance.now() - lastPitchAt > 100) {
    lastPitchAt = performance.now(); analyser.getFloatTimeDomainData(pitchBuffer); let sum = 0; for (const v of pitchBuffer) sum += v * v; const rms = Math.sqrt(sum / pitchBuffer.length);
    $('level-fill').style.width = `${Math.min(100, rms * 350)}%`;
    rawAnalyser.getFloatTimeDomainData(rawBuffer);
    let peak = 0; for (const value of rawBuffer) peak = Math.max(peak, Math.abs(value));
    $('input-level-status').textContent = peak >= .98 ? 'Input is clipping. Lower the gain on your audio interface.' : peak < .003 ? 'Very low signal. Check the pickup channel, cable and interface gain.' : 'Input level OK. Use headphones to listen.';
    if (rms > .008) {
      const min = Math.floor(ctx.sampleRate / 1000), max = Math.floor(ctx.sampleRate / 100); let best = 0, bestLag = 0, rising = false, prev = 1;
      for (let lag = min; lag <= max; lag++) {
        let correlation = 0, energy1 = 0, energy2 = 0;
        for (let i = 0; i < 2048; i += 2) { correlation += pitchBuffer[i] * pitchBuffer[i + lag]; energy1 += pitchBuffer[i] ** 2; energy2 += pitchBuffer[i + lag] ** 2; }
        const value = correlation / Math.sqrt(energy1 * energy2 || 1); if (value < .3) rising = true;
        if (rising && value > best) { best = value; bestLag = lag; }
        if (best > .9 && value < prev) break; prev = value;
      }
      if (best > .75 && bestLag) { const midiFloat = 69 + 12 * Math.log2(ctx.sampleRate / bestLag / 440); const midi = Math.round(midiFloat); const cents = Math.round((midiFloat - midi) * 100); $('live-pitch').textContent = `${noteName(midi)} · ${cents > 0 ? '+' : ''}${cents}¢`; } else $('live-pitch').textContent = 'Listening…';
    } else $('live-pitch').textContent = 'Play a note…';
  }
  pitchFrame = requestAnimationFrame(detectPitch);
}
async function connectMidi() {
  if (!navigator.requestMIDIAccess) return toast('Web MIDI is available in Chrome or Edge. You can use audio input in this browser.');
  try { midiAccess ||= await navigator.requestMIDIAccess(); const refresh = () => { const ports = [...midiAccess.inputs.values()]; $('midi-device').replaceChildren(...ports.map(p => new Option(p.name, p.id))); if (!ports.length) { $('midi-device').replaceChildren(new Option('No MIDI device found', '')); midiPort?.close(); midiPort = null; } else attachMidi(ports[0].id); }; refresh(); midiAccess.onstatechange = refresh; $('midi-controls').hidden = false; toast(midiAccess.inputs.size ? 'MIDI connected. Play your device to hear and record notes.' : 'Connect a USB MIDI device; it will appear here.'); }
  catch (e) { toast(`Could not connect MIDI: ${e.message}`); }
}
function attachMidi(id) {
  if (midiPort) midiPort.onmidimessage = null; midiPort = midiAccess.inputs.get(id);
  if (midiPort) midiPort.onmidimessage = async event => { const [status, midi, velocity] = event.data; if ((status & 0xf0) === 0x90 && velocity) { await ensureAudio(); tone(midi + midiTranspose, ctx.currentTime, .5, velocity / 127); $('live-pitch').textContent = `${noteName(midi + midiTranspose)} · MIDI`; } };
}
async function toggleRecording() {
  if ($('record').disabled) return;
  if (recording) return finishRecording();
  await archiveReady;
  await ensureAudio(); recordedL = []; recordedR = []; recordedSamples = 0; recordingDate = new Date(); recordingTitle = $('transport-title').textContent; recording = true; $('record').classList.add('recording'); $('record').innerHTML = '<span class="record-dot"></span> Stop · 0:00';
  if (!playing) await startPlayback(); toast('Recording your mix. Press Stop on the record button to keep this take.');
}
async function finishRecording() {
  if (!recording) return; recording = false; $('record').classList.remove('recording'); $('record').disabled = true; $('record').textContent = 'Encoding…';
  if (recordedSamples < ctx.sampleRate * .25) { $('record').disabled = false; $('record').innerHTML = '<span class="record-dot"></span> Record'; return toast('That take was very short. Record for at least a second.'); }
  const leftChunks = recordedL, rightChunks = recordedR, sampleCount = recordedSamples; recordedL = []; recordedR = [];
  encodingRecording = true;
  try {
    const encoder = new Mp3Encoder(2, ctx.sampleRate, 192), parts = [];
    for (let c = 0; c < leftChunks.length; c++) {
      const l = Int16Array.from(leftChunks[c], v => Math.max(-1, Math.min(1, v)) * 32767), r = Int16Array.from(rightChunks[c], v => Math.max(-1, Math.min(1, v)) * 32767);
      for (let i = 0; i < l.length; i += 1152) { const data = encoder.encodeBuffer(l.subarray(i, i + 1152), r.subarray(i, i + 1152)); if (data.length) parts.push(new Uint8Array(data)); }
      if (c % 20 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }
    const flush = encoder.flush(); if (flush.length) parts.push(new Uint8Array(flush));
    const blob = new Blob(parts, { type: 'audio/mpeg' });
    const take = { id: crypto.randomUUID(), url: URL.createObjectURL(blob), blob, name: `${recordingTitle} · Take ${takes.length + 1}`, length: sampleCount / ctx.sampleRate, date: recordingDate, emotion: '', reflection: '', bestMoment: 0, saved: false };
    takes.push(take); $('export').disabled = false;
    await persistTake(take); renderTakes();
    toast(take.saved ? 'Recording saved to Emotion archive. Add a feeling and reflection there.' : 'Recording ready, but browser storage failed. Download the MP3 and retry saving in Emotion archive.');
  } catch (e) { toast(`Could not encode MP3: ${e.message}. Keep this tab open and try another take.`); }
  finally { encodingRecording = false; $('record').disabled = false; $('record').innerHTML = '<span class="record-dot"></span> Record'; }
}
async function restoreArchive() {
  let entries = [];
  try {
    entries = await loadArchive();
  } catch { toast('Browser storage is unavailable. Download recordings to keep them.'); }
  const existing = new Set(entries.map(entry => entry.id));
  takes = mergeArchiveSeeds(entries).map(entry => ({
    ...entry, bestMoment: entry.bestMoment ?? 0, date: new Date(entry.date),
    url: entry.blob ? URL.createObjectURL(entry.blob) : archiveAudio[entry.audioKey], saved: existing.has(entry.id),
  }));
  await Promise.all(takes.filter(take => !take.saved).map(persistTake));
  renderTakes(); $('export').disabled = !takes.length;
}
async function persistTake(take) {
  try {
    await saveArchiveEntry({ id: take.id, blob: take.blob, audioKey: take.audioKey, name: take.name, length: take.length, date: take.date, dateOnly: take.dateOnly, emotion: take.emotion, reflection: take.reflection, bestMoment: take.bestMoment ?? 0, sample: take.sample });
    take.saved = true;
  } catch { take.saved = false; }
}
function downloadTake(take) { const a = document.createElement('a'); a.href = take.url; a.download = `${take.name.replace(/[^\w\s-]/g, '').trim()}.mp3`; a.click(); }
function applyArchiveFilter() {
  let visible = 0;
  document.querySelectorAll('#takes-list .archive-entry').forEach(row => {
    row.hidden = selectedArchiveEmotion !== null && row.dataset.emotion !== selectedArchiveEmotion;
    if (row.hidden) row.querySelector('audio').pause();
    else visible++;
  });
  $('archive-filters').querySelectorAll('button').forEach(button => {
    const selected = button.archiveEmotion === selectedArchiveEmotion;
    button.setAttribute('aria-pressed', String(selected));
  });
  const label = selectedArchiveEmotion === null ? 'All emotions' : emotionFilters(takes).find(filter => filter.key === selectedArchiveEmotion)?.label;
  $('archive-filter-summary').textContent = `${visible} of ${takes.length} ${takes.length === 1 ? 'recording' : 'recordings'} · ${label || 'Emotion'}`;
}
function refreshArchiveFilters() {
  const filters = emotionFilters(takes);
  if (selectedArchiveEmotion !== null && !filters.some(filter => filter.key === selectedArchiveEmotion)) selectedArchiveEmotion = null;
  $('archive-filter-bar').hidden = !takes.length;
  const container = $('archive-filters');
  const hadFilterFocus = container.contains(document.activeElement);
  container.replaceChildren();
  [{ key: null, label: 'All', count: takes.length }, ...filters].forEach(filter => {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'archive-filter';
    button.archiveEmotion = filter.key;
    const label = document.createElement('span'); label.textContent = filter.label;
    const count = document.createElement('span'); count.className = 'filter-count'; count.textContent = filter.count;
    button.append(label, count);
    button.setAttribute('aria-controls', 'takes-list');
    button.setAttribute('aria-label', `${filter.label}, ${filter.count} ${filter.count === 1 ? 'recording' : 'recordings'}`);
    button.onclick = () => { selectedArchiveEmotion = filter.key; applyArchiveFilter(); };
    container.append(button);
  });
  applyArchiveFilter();
  if (hadFilterFocus || document.activeElement.closest?.('.archive-entry[hidden]')) container.querySelector('[aria-pressed="true"]')?.focus();
}
function renderTakes() {
  $('take-count').textContent = takes.length; $('takes-list').replaceChildren();
  $('archive-filter-bar').hidden = !takes.length;
  if (!takes.length) { $('takes-list').innerHTML = `<div class="empty-library">${icon('mic')}<h2>What does today sound like?</h2><p>Record a moment in the studio. Then give it an emotion and a few words to remember it by.</p><button class="button light" id="back-to-studio">Go to the studio</button><small>Your recordings and saved reflections stay in this browser on this device.</small></div>`; $('back-to-studio').onclick = () => navigate('studio'); return; }
  [...takes].reverse().forEach((take, i) => {
    const row = document.createElement('article'); row.className = 'take-row archive-entry'; row.dataset.archiveId = take.id; row.dataset.emotion = emotionKey(take.emotion);
    row.innerHTML = `<header class="archive-heading"><span class="take-index">${String(takes.length - i).padStart(2, '0')}</span><div class="take-info"><h3></h3><p><time></time> · ${timeLabel(take.length)} · MP3</p></div><span class="emotion-badge"></span></header>
      <p class="archive-sample-note"${take.sample ? '' : ' hidden'}>Sample entry · audio from the 21 November recording</p>
      <button type="button" class="archive-moment">${icon('play')}<span>Best moment <strong></strong></span></button>
      <div class="archive-playback"><button type="button" class="button light archive-play-song">${icon('play')} Play song</button><audio controls preload="metadata"></audio><button type="button" class="button light archive-download">${icon('down')} Download MP3</button></div>
      <form class="archive-reflection"><label>Emotion tag<input class="archive-emotion" type="text" list="emotion-options" maxlength="60" placeholder="Choose or write a feeling" autocomplete="off"></label><label class="reflection-label">Personal reflection<textarea rows="3" maxlength="5000" placeholder="How did you feel? What would you like to remember?"></textarea></label>
      <div class="archive-moment-editor"><label>Best moment · m:ss<input class="archive-moment-input" type="text" inputmode="numeric" pattern="[0-9]+:[0-5][0-9]" maxlength="9" placeholder="2:07" required></label><button type="button" class="button ghost archive-mark-moment">Mark current time</button><small>Play song starts at your saved best moment.</small></div>
      <div class="archive-save"><span class="archive-status" role="status"></span><button type="submit" class="button light">Save reflection</button></div></form>`;
    row.querySelector('h3').textContent = take.name;
    const date = row.querySelector('time'); date.dateTime = take.date.toISOString(); date.textContent = take.dateOnly ? take.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : take.date.toLocaleString();
    const emotion = row.querySelector('.archive-emotion'), reflection = row.querySelector('textarea'), badge = row.querySelector('.emotion-badge'), status = row.querySelector('.archive-status'), save = row.querySelector('[type="submit"]');
    const moment = row.querySelector('.archive-moment-input'), marker = row.querySelector('.archive-mark-moment'), playSong = row.querySelector('.archive-play-song'), audio = row.querySelector('audio');
    const bestMomentButton = row.querySelector('.archive-moment');
    moment.value = take.bestMomentDraft ?? momentLabel(take.bestMoment);
    const updateMoment = () => {
      row.querySelector('.archive-moment strong').textContent = momentLabel(take.bestMoment);
      bestMomentButton.title = `Play from ${momentLabel(take.bestMoment)}`;
      bestMomentButton.setAttribute('aria-label', `Play best moment from ${momentLabel(take.bestMoment)}`);
      playSong.title = `Play song from ${momentLabel(take.bestMoment)}`;
      playSong.setAttribute('aria-label', `Play song from best moment ${momentLabel(take.bestMoment)}`);
    };
    updateMoment();
    emotion.value = take.emotionDraft ?? take.emotion; reflection.value = take.reflectionDraft ?? take.reflection;
    badge.textContent = take.emotion || 'Feeling not tagged';
    status.textContent = take.dirty ? 'Unsaved reflection' : take.saved ? 'Saved on this device' : 'Not saved — download your MP3 or retry';
    const edited = () => { take.dirty = true; take.emotionDraft = emotion.value; take.reflectionDraft = reflection.value; take.bestMomentDraft = moment.value; status.textContent = 'Unsaved reflection'; };
    emotion.oninput = edited; reflection.oninput = edited;
    moment.oninput = () => { moment.setCustomValidity(''); edited(); };
    marker.onclick = () => { moment.value = momentLabel(Math.min(audio.currentTime, Math.max(0, take.length - .01))); moment.setCustomValidity(''); edited(); };
    row.querySelector('form').onsubmit = async event => {
      event.preventDefault();
      const bestMoment = parseMoment(moment.value);
      const length = Number.isFinite(audio.duration) ? audio.duration : take.length;
      if (bestMoment === null || bestMoment >= length) { moment.setCustomValidity(`Enter m:ss before ${momentLabel(length)}.`); moment.reportValidity(); return; }
      save.disabled = true; emotion.disabled = true; reflection.disabled = true; moment.disabled = true; marker.disabled = true; status.textContent = 'Saving…';
      take.emotion = emotion.value.trim(); take.reflection = reflection.value; take.bestMoment = bestMoment;
      await persistTake(take);
      if (take.saved) { take.dirty = false; delete take.emotionDraft; delete take.reflectionDraft; delete take.bestMomentDraft; emotion.value = take.emotion; badge.textContent = take.emotion || 'Feeling not tagged'; moment.value = momentLabel(take.bestMoment); updateMoment(); }
      status.textContent = take.saved ? 'Saved on this device' : 'Could not save — download your MP3 and retry';
      save.disabled = false; emotion.disabled = false; reflection.disabled = false; moment.disabled = false; marker.disabled = false;
      row.dataset.emotion = emotionKey(take.emotion);
      refreshArchiveFilters();
    };
    row.querySelector('.archive-download').onclick = () => downloadTake(take);
    audio.src = take.url;
    const playFromBestMoment = async () => {
      playSong.disabled = true; bestMomentButton.disabled = true;
      try { await playArchiveMoment(audio, take.bestMoment); }
      catch (error) { toast(`Could not play recording: ${error.message}`); }
      finally { playSong.disabled = false; bestMomentButton.disabled = false; }
    };
    bestMomentButton.onclick = playFromBestMoment;
    playSong.onclick = () => {
      if (!audio.paused) { audio.pause(); return; }
      return playFromBestMoment();
    };
    const updatePlaySong = () => {
      playSong.innerHTML = `${icon(audio.paused ? 'play' : 'pause')} ${audio.paused ? 'Play song' : 'Pause song'}`;
      if (audio.paused) updateMoment();
      else playSong.setAttribute('aria-label', 'Pause song');
    };
    audio.addEventListener('play', updatePlaySong); audio.addEventListener('pause', updatePlaySong); audio.addEventListener('ended', updatePlaySong);
    audio.onplay = () => { stopPlayback(); document.querySelectorAll('.take-row audio').forEach(a => { if (a !== audio) a.pause(); }); };
    $('takes-list').append(row);
  });
  const hint = document.createElement('p'); hint.className = 'library-hint'; hint.textContent = 'Reflections and best moments are saved in this browser. Sample entries share the included 21 November recording. Download your recordings for a separate copy.'; $('takes-list').append(hint);
  refreshArchiveFilters();
}
function navigate(section) {
  closeShellDialogs();
  ['library', 'split', 'setup'].forEach(s => $(`${s}-view`).hidden = s !== section);
  document.querySelectorAll('[data-section]').forEach(b => b.classList.toggle('active', b.dataset.section === section));
  $('breadcrumb-current').textContent = { studio: 'Express Studio', library: 'Emotion archive', split: 'Split stems', setup: 'Instrument setup' }[section];
  if (section !== 'studio') $('workspace-dialog').showModal();
  if (section !== 'split') splitTool?.leaving();
}
function dropTarget(element, handler) { ['dragenter', 'dragover'].forEach(type => element.addEventListener(type, e => { e.preventDefault(); element.classList.add('dragover'); })); element.addEventListener('dragleave', () => element.classList.remove('dragover')); element.addEventListener('drop', e => { e.preventDefault(); element.classList.remove('dragover'); handler(e.dataTransfer.files[0]); }); }
function changePlaybackControl(control) {
  const value = Number(control.value);
  if (control.value === '' || !Number.isFinite(value)) { updateTempo(); return; }
  const state = captureTransport(); stopPlayback();
  const type = control.dataset.playbackControl;
  if (type === 'midi-tempo') { autoSync = false; speed = Math.max(20, Math.min(330, value)) / scoreBpm; }
  if (type === 'midi-pitch') { autoFit = false; midiTranspose = Math.max(-36, Math.min(36, Math.round(value))); }
  if (type === 'instrumental-tempo') {
    accompanimentSpeed = Math.max(.5, Math.min(1.5, value / 100));
    if (autoSync && instrumentalBpm) speed = instrumentalBpm * accompanimentSpeed / scoreBpm;
  }
  if (type === 'instrumental-pitch') accompanimentTranspose = Math.max(-12, Math.min(12, Math.round(value)));
  position = Math.min(position, fullDuration());
  updateTempo(); refreshTime(); renderGuide();
  resumeTransport(state);
}
document.querySelectorAll('[data-section]').forEach(b => b.onclick = () => navigate(b.dataset.section));
$('help').onclick = () => $('help-dialog').showModal(); $('close-help').onclick = () => $('help-dialog').close(); $('expand-guide').onclick = () => navigate('setup');
$('help-dialog').onclick = e => { if (e.target === $('help-dialog')) { const r = $('help-dialog').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $('help-dialog').close(); } };
$('load-demo').onclick = loadDemo; $('import-score').onclick = () => $('score-file').click(); $('score-file').onchange = e => importScore(e.target.files[0]); dropTarget(document.querySelector('.guide-panel'), importScore);
document.querySelector('.accompaniment-panel .panel-heading').insertAdjacentHTML('afterend', `
  <div class="accompaniment-choice"><label for="accompaniment-select">Instrumental version</label>
    <select id="accompaniment-select">
      ${Object.entries(bundledAccompaniments).map(([value, preset]) => `<option value="${value}">${preset.label}</option>`).join('')}
      <option id="accompaniment-custom" value="custom" hidden>Imported audio</option>
    </select>
    <span id="accompaniment-status" role="status" aria-live="polite"></span>
  </div>`);
$('accompaniment-select').onchange = event => selectAccompaniment(event.target.value);
document.querySelector('.tools-playback-settings').insertAdjacentHTML('afterend', `
  <section id="automatic-settings" class="automatic-settings" aria-label="Automatic music matching">
    <label><input id="auto-sync" type="checkbox" checked> Sync MIDI tempo to instrumental beat</label>
    <p id="beat-status" role="status"></p>
    <label class="bpm-correction" for="instrumental-bpm">Instrumental BPM · original speed
      <input id="instrumental-bpm" type="number" min="40" max="220" step="any" placeholder="Detecting…" disabled></label>
    <button id="original-midi-tempo" type="button" class="button ghost">Original MIDI tempo</button>
    <label><input id="auto-fit" type="checkbox" checked> Automatically lower MIDI pitch to fit my strings</label>
    <p id="fit-status" role="status"></p>
    <p>Manual MIDI tempo or pitch changes turn off that automatic setting. Beat detection estimates a steady tempo; use the accompaniment start offset to align the introduction.</p>
  </section>`);
$('auto-sync').onchange = event => { autoSync = event.target.checked; changeAutomaticSettings(); };
$('auto-fit').onchange = event => { autoFit = event.target.checked; changeAutomaticSettings(); };
$('instrumental-bpm').onchange = event => {
  if (!accompaniment) { updateAutomaticStatus(); return; }
  const value = Number(event.target.value);
  if (!Number.isFinite(value) || value < 40 || value > 220) { updateAutomaticStatus(); return; }
  // A manual correction also cancels an in-flight estimate.
  accompanimentRequest++;
  instrumentalBpm = value; tempoCache.set(accompaniment, { bpm: value });
  beatMessage = `Instrumental beat set to ${value} BPM.`;
  changeAutomaticSettings();
};
$('original-midi-tempo').onclick = () => {
  autoSync = false;
  const state = captureTransport(); stopPlayback(); speed = 1;
  position = Math.min(position, fullDuration());
  updateTempo(); renderGuide(); refreshTime();
  resumeTransport(state);
};
$('audio-drop').onclick = () => $('audio-file').click(); $('audio-drop').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('audio-file').click(); } }; $('replace-audio').onclick = () => $('audio-file').click(); $('audio-file').onchange = e => importAudio(e.target.files[0]); dropTarget(document.querySelector('.accompaniment-panel'), importAudio);
$('play').onclick = toggleMainPlayback;
$('play-midi').onclick = () => {
  const pause = playing && midiOnlyPlaying;
  stopPlayback();
  if (!pause) startPlayback(false);
};
$('restart').onclick = () => { const state = captureTransport(); stopPlayback(true); if (state.main) startPlayback(!state.midiOnly); };
$('play-instrumental').onclick = () => {
  if (instrumentalSource) { stopInstrumentalPlayback(); refreshTime(); }
  else startInstrumentalPlayback();
};
$('progress').oninput = e => { const requested = Number(e.target.value); if (playing) { pendingSeek = midiOnlyPlaying ? 2 : 1; stopPlayback(); } else if (instrumentalOnly) stopPlayback(); position = requested / 1000 * fullDuration(); refreshTime(); renderGuide(); };
$('progress').onchange = () => { if (pendingSeek) { const withAccompaniment = pendingSeek === 1; pendingSeek = 0; startPlayback(withAccompaniment); } };
$('main-instrumental-position').oninput = event => {
  if (!accompaniment) return;
  const requested = Math.max(0, Math.min(accompaniment.duration, Number(event.target.value) || 0));
  if (!instrumentalSeeking) {
    instrumentalSeeking = true; resumeInstrumentalSeek = playing ? (midiOnlyPlaying ? 'midi' : 'both') : false;
    resumeSoloSeek = instrumentalOnly && !!instrumentalSource;
    stopPlayback();
  }
  instrumentalPosition = requested;
  rememberSyncPoint(requested);
  refreshTime();
};
$('main-instrumental-position').onchange = () => {
  const resume = resumeInstrumentalSeek, resumeSolo = resumeSoloSeek;
  instrumentalSeeking = false; resumeInstrumentalSeek = false; resumeSoloSeek = false;
  refreshTime();
  if (resume) startPlayback(resume !== 'midi');
  else if (resumeSolo) startInstrumentalPlayback(instrumentalPosition);
};
$('main-instrumental-start').oninput = event => event.target.setCustomValidity('');
$('main-instrumental-start').onchange = event => {
  if (!accompaniment) return;
  const input = event.target, requested = parseChorusTimestamp(input.value);
  if (requested === null || requested >= accompaniment.duration) {
    input.setCustomValidity(`Enter m:ss before ${momentLabel(accompaniment.duration)}.`);
    input.reportValidity();
    return;
  }
  input.setCustomValidity('');
  const state = captureTransport();
  stopPlayback();
  instrumentalPosition = requested;
  rememberSyncPoint(requested, chorusNote?.time ?? position * speed);
  input.value = chorusTimestamp(requested);
  refreshTime();
  resumeTransport({ ...state, filePosition: requested });
};
$('main-instrumental-start').onkeydown = event => {
  if (event.key === 'Enter') { event.preventDefault(); event.target.blur(); }
};
$('midi-chorus-time').oninput = event => event.target.setCustomValidity('');
$('midi-chorus-time').onchange = event => {
  const input = event.target;
  if (!input.value.trim()) { input.setCustomValidity(''); saveChorusMarker(null); return; }
  const seconds = parseChorusTimestamp(input.value);
  if (seconds === null || seconds >= duration / speed) {
    input.setCustomValidity(`Enter m:ss or m:ss.sss before ${chorusTimestamp(duration / speed)}.`);
    input.reportValidity(); return;
  }
  input.setCustomValidity('');
  saveChorusMarker(nearestNote(notes, seconds * speed));
  input.value = chorusNote ? chorusTimestamp(chorusNote.time / speed) : '';
};
$('midi-chorus-time').onkeydown = event => {
  if (event.key === 'Enter') { event.preventDefault(); event.target.blur(); }
};
$('mark-midi-chorus').onclick = () => {
  const seconds = (playing && ctx ? Math.min(fullDuration(), ctx.currentTime - startedAt) : position) * speed;
  const note = notes.find(note => note.time + note.duration > seconds) || notes.at(-1);
  if (note) saveChorusMarker(note);
};
$('jump-midi-chorus').onclick = () => {
  if (!chorusNote) return;
  const state = captureTransport(); stopPlayback();
  position = chorusNote.time / speed;
  const filePosition = Math.max(0, Math.min(accompaniment?.duration || 0, (position - audioOffset()) * accompanimentSpeed));
  instrumentalPosition = filePosition;
  refreshTime(); renderGuide();
  resumeTransport({ ...state, filePosition });
};
$('sync-both-zero').onclick = () => {
  if (!notes.length || !accompaniment) return;
  const state = captureTransport();
  stopPlayback(true);
  instrumentalPosition = 0;
  rememberSyncPoint(0, 0);
  $('main-instrumental-start').setCustomValidity('');
  $('main-instrumental-start').value = chorusTimestamp(0);
  updateChorusMarker();
  refreshTime(); renderGuide();
  resumeTransport({ ...state, filePosition: 0 });
  toast('MIDI and instrumental aligned from 0:00.');
};
document.querySelectorAll('[data-playback-control]').forEach(control => { control.onchange = () => changePlaybackControl(control); });
document.querySelectorAll('[data-midi-sound]').forEach(control => {
  control.onchange = () => {
    const state = captureTransport();
    stopPlayback();
    midiSound = control.value === 'expressive-strings' ? 'expressive-strings' : 'music-box';
    document.querySelectorAll('[data-midi-sound]').forEach(select => { select.value = midiSound; });
    try { localStorage.setItem('emostudio-midi-sound', midiSound); } catch { /* Keep the choice for this tab. */ }
    resumeTransport(state);
  };
});
$('loop').onclick = () => { loopEnabled = !loopEnabled; $('loop').classList.toggle('on', loopEnabled); $('loop').setAttribute('aria-pressed', loopEnabled); };
$('metronome').onclick = () => { metronome = !metronome; $('metronome').classList.toggle('on', metronome); $('metronome').setAttribute('aria-pressed', metronome); };
$('record').onclick = toggleRecording; $('export').onclick = () => takes.length && downloadTake(takes.at(-1));
function setBackingVolume(value) {
  value = Math.max(0, Math.min(100, Number(value) || 0));
  $('backing-volume').value = $('main-backing-volume').value = value;
  $('backing-value').textContent = $('main-backing-value').textContent = `${value}%`;
  if (backingGain) backingGain.gain.setTargetAtTime(value / 100, ctx.currentTime, .03);
}
$('backing-volume').oninput = $('main-backing-volume').oninput = event => setBackingVolume(event.target.value);
$('lead-volume').oninput = event => {
  const value = Number(event.target.value); $('lead-value').textContent = `${value}%`;
  if (leadGain) leadGain.gain.setTargetAtTime(value / 100, ctx.currentTime, .03);
};
$('connect-audio').onclick = () => connectAudio(); $('input-device').onchange = e => connectAudio(e.target.value); $('monitor').onchange = e => { if (monitorGain) monitorGain.gain.setTargetAtTime(e.target.checked ? 1 : 0, ctx.currentTime, .03); }; $('input-volume').oninput = e => { if (inputGain) inputGain.gain.value = Number(e.target.value) / 100; };
$('disconnect-audio').onclick = disconnectInput;
$('input-channel').onchange = routeInput;
['input-cleanup', 'input-gate', 'input-hum', 'input-tone'].forEach(id => $(id).oninput = updateInputProcessing);
$('connect-midi').onclick = connectMidi; $('midi-device').onchange = e => attachMidi(e.target.value);
$('audio-offset').oninput = $('main-audio-offset').oninput = event => event.target.setCustomValidity('');
$('audio-offset').onchange = $('main-audio-offset').onchange = event => {
  const input = event.target, value = Number(input.value);
  if (!input.value.trim() || !Number.isFinite(value) || value < Number(input.min) || value > Number(input.max)) {
    input.setCustomValidity(`Enter seconds between ${input.min} and ${input.max}.`);
    input.reportValidity(); return;
  }
  input.setCustomValidity('');
  $('audio-offset').value = value;
  const state = captureTransport(); stopPlayback();
  rememberSyncPoint((position - audioOffset()) * accompanimentSpeed);
  updateChorusMarker();
  refreshTime(); resumeTransport(state);
};
$('track-select').onchange = e => { stopPlayback(true); notes = tracks[Number(e.target.value)].notes.map(n => ({ midi: n.midi, time: n.time, duration: n.duration, velocity: n.velocity })); duration = notes.reduce((end, n) => Math.max(end, n.time + n.duration), 0); restoreChorusMarker(Number(e.target.value) === 0 ? bundledChorusTime : null); applyAutomaticSettings(); updateTempo(); refreshTime(); renderGuide(); };
document.querySelectorAll('#notation-mode button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#notation-mode button').forEach(x => {
    x.classList.toggle('selected', x === b);
    x.setAttribute('aria-pressed', String(x === b));
  });
  const particles = b.dataset.mode === 'particles';
  document.querySelector('.guide-panel').classList.toggle('traditional-guide', !particles);
  $('guide-visual').hidden = b.dataset.mode === 'score';
  $('sheet-music').hidden = b.dataset.mode !== 'score';
  $('annotation-canvas').hidden = particles;
  $('particle-canvas').hidden = !particles;
  $('guide-visual').classList.toggle('particle-view', particles);
  if (particles && !particleField) particleField = createParticleField($('particle-canvas'), () => ({ notes: activeNotes(), position, playing }));
  const particleOverlay = document.querySelector('.aetheria-overlay');
  if (particleOverlay) particleOverlay.hidden = !particles;
  document.querySelector('.center-finger-cue').hidden = b.dataset.mode === 'score';
  renderGuide();
  $('studio-dialog')?.close();
  if (b.dataset.mode === 'score') $('sheet-music').focus({ preventScroll: true });
  window.dispatchEvent(new Event('resize'));
});
document.addEventListener('keydown', e => { if (e.repeat || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; if (e.code === 'Space') { e.preventDefault(); toggleMainPlayback(); } if (e.key.toLowerCase() === 'r') toggleRecording(); });
window.addEventListener('beforeunload', e => { if (recording || encodingRecording || takes.some(take => !take.saved || take.dirty)) { e.preventDefault(); e.returnValue = ''; } });
function renderInstrumentSettings() {
  $('string-count').value = strings.length;
  $('string-tunings').innerHTML = strings.map((s, i) => `<label>String ${i + 1} · open note<select data-string-index="${i}" aria-label="String ${i + 1} open note">${Array.from({ length: 73 }, (_, n) => n + 24).map(n => `<option value="${n}"${n === s.midi ? ' selected' : ''}>${noteName(n)}</option>`).join('')}</select></label>`).join('');
  $('tuning-buttons').innerHTML = strings.map(s => `<button class="tuning-button" data-midi="${s.midi}" style="--note-color:${s.color}"><strong>${s.name}</strong><span>${noteName(s.midi)} · open string</span>${icon('play')}</button>`).join('');
  document.querySelectorAll('.tuning-button').forEach(b => b.onclick = async () => { await ensureAudio(); referenceTone(Number(b.dataset.midi), ctx.currentTime, 2, .8); });
  document.querySelector('.tuning-notes').innerHTML = strings.map(s => `<span>${s.name}</span>`).join('');
  document.querySelector('.tuning-card p').textContent = `${strings.length} strings. Your own expression.`;
  document.querySelector('.session-meta > span:last-child').textContent = `${strings.length} strings · ${strings.map(s => noteName(s.midi)).join(' / ')}`;
  const intro = document.querySelector('.experience-intro');
  if (intro) intro.textContent = `A melody. ${strings.length} strings. Your own resonance. Choose your music and bring your instrument into the light.`;
}
function updateInstrument(tuning) {
  if (!setInstrument(tuning)) return;
  try { localStorage.setItem('emostudio-instrument', JSON.stringify(tuning)); } catch { toast('Instrument updated for this session; browser storage is unavailable.'); }
  renderInstrumentSettings(); changeAutomaticSettings();
  window.dispatchEvent(new Event('resize'));
}
const setupPanel = document.querySelector('.setup-panel');
setupPanel.querySelector('h2').textContent = 'Your strings and tuning';
setupPanel.querySelector('p').textContent = 'Set your string count and each open note, in the order you want to see them from left to right. The preset is CGDA. Select a reference tone below to tune your instrument.';
setupPanel.querySelector('h2:last-of-type').nextElementSibling.textContent = 'Load your MIDI melody and instrumental. The studio estimates the instrumental beat and matches MIDI tempo automatically. You can correct the estimated BPM, turn automatic sync off, or restore the original MIDI tempo in Studio tools. Use the accompaniment start offset to align the introduction; a negative offset skips into the audio.';
document.querySelector('#setup-view .eyebrow').textContent = 'YOUR STRINGS, ONE VOICE';
setupPanel.querySelector('h2').insertAdjacentHTML('afterend', `
  <div class="instrument-settings"><label for="string-count">Number of strings<select id="string-count">${Array.from({ length: 8 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('')}</select></label>
  <button id="reset-instrument" class="button ghost" type="button">Restore CGDA · 4 strings</button>
  <div id="string-tunings"></div><p>Your tuning is saved in this browser. Finger guidance covers 0–7 semitones above each open string.</p></div>`);
$('string-count').onchange = event => updateInstrument(Array.from({ length: Number(event.target.value) }, (_, i) => strings[i]?.midi ?? defaultTuning[i]));
$('string-tunings').onchange = event => {
  if (!event.target.matches('[data-string-index]')) return;
  updateInstrument(strings.map((s, i) => i === Number(event.target.dataset.stringIndex) ? Number(event.target.value) : s.midi));
};
$('reset-instrument').onclick = () => updateInstrument(defaultTuning.slice(0, 4));
renderInstrumentSettings();
$('finger-chart').innerHTML = `<table><thead><tr><th>Finger</th><th>Semitones above open</th><th>Distance from nut</th><th>D string example</th></tr></thead><tbody>${[0, 1, 2, 3, 4, 5, 6, 7].map(d => `<tr><td>${['0 (open)', '1L', '1', '2L', '2', '3', '3H', '4'][d]}</td><td>${d}</td><td>${(100 * (1 - 2 ** (-d / 12))).toFixed(1)}% of string length</td><td>${noteName(62 + d)}</td></tr>`).join('')}</tbody></table>`;

createAnnotationScene($('annotation-canvas'), {
  getState: () => ({
    notes: activeNotes(),
    position,
    playing,
    mode: document.querySelector('#notation-mode .selected').dataset.mode,
  }),
});

guideDisplay = initGuideDisplay(document.querySelector('.guide-panel'), document.querySelector('.transport'));
initTheme();
initAetheriaShell();
loadDemo(); selectAccompaniment('orchestral'); renderTakes(); tick();
splitTool = initSplitTool($('split-view'), { icon, onUseAccompaniment: useAccompaniment });
document.querySelector('[data-mode="particles"]').click();

function closeShellDialogs() {
  document.querySelectorAll('.shell-dialog[open]').forEach(dialog => dialog.close());
}

function initAetheriaShell() {
  document.body.classList.add('aetheria-app');
  const header = document.querySelector('.topbar');
  header.querySelector(':scope > div').innerHTML = `<a class="aetheria-brand" href="#" aria-label="EMONO Express Studio"><strong><i></i>EMONO</strong><span>POETIC ARCHIVE</span></a><span id="breadcrumb-current" hidden>Express Studio</span>`;
  header.querySelector('a').onclick = event => { event.preventDefault(); navigate('studio'); };
  document.querySelector('.topbar-note').hidden = true;
  const actions = header.querySelector('.topbar-actions');
  actions.insertAdjacentHTML('afterbegin', `<button id="sound-toggle" class="button ghost" aria-pressed="false" aria-label="Mute MIDI sound" title="Mute MIDI playback">${icon('volume')}<span>MIDI sound on</span></button>`);
  actions.insertAdjacentHTML('afterbegin', `<button id="studio-tools" class="button ghost">${icon('music')}<span>Studio tools</span></button>`);
  actions.insertAdjacentHTML('beforeend', `<button id="menu-toggle" class="button ghost" aria-label="Open experience menu">☰</button>`);
  actions.append($('theme-toggle'));
  $('sound-toggle').onclick = () => {
    midiSoundMuted = !midiSoundMuted;
    if (midiPlaybackGain) midiPlaybackGain.gain.setTargetAtTime(midiSoundMuted ? 0 : 1, ctx.currentTime, .03);
    $('sound-toggle').setAttribute('aria-pressed', String(midiSoundMuted));
    $('sound-toggle').setAttribute('aria-label', midiSoundMuted ? 'Turn MIDI sound on' : 'Mute MIDI sound');
    $('sound-toggle').title = midiSoundMuted ? 'Turn MIDI playback on' : 'Mute MIDI playback';
    $('sound-toggle').querySelector('span').textContent = midiSoundMuted ? 'MIDI sound off' : 'MIDI sound on';
  };
  $('app').insertAdjacentHTML('beforeend', `
    <dialog id="experience-dialog" class="shell-dialog experience-dialog" aria-labelledby="experience-title">
      <button class="dialog-close" aria-label="Close experience menu">×</button>
      <h2 id="experience-title">EMONO</h2>
      <p class="experience-intro">A melody. Four strings. Your own resonance.<br>Choose your music and bring your viola into the light.</p>
      <span class="small-eyebrow">SELECT EXPERIENCE</span>
      <div id="experience-nav"></div>
      <button id="begin-practice" class="button light">Enter the strings ${icon('chevron')}</button>
      <p class="experience-footnote">MIDI & ABC scores · live pickup · local recordings</p>
    </dialog>
    <dialog id="studio-dialog" class="shell-dialog studio-dialog" aria-labelledby="studio-tools-title">
      <button class="dialog-close" aria-label="Close studio tools">×</button>
      <span class="eyebrow">YOUR MUSIC, YOUR RESONANCE</span><h2 id="studio-tools-title">Express Studio</h2>
      <div class="studio-dialog-content"></div>
    </dialog>
    <dialog id="workspace-dialog" class="shell-dialog workspace-dialog" aria-label="Studio workspace">
      <button class="dialog-close" aria-label="Return to strings">×</button>
    </dialog>`);
  const menu = $('experience-dialog');
  $('experience-nav').append(document.querySelector('.sidebar nav'));
  menu.querySelector('#begin-practice').before(document.querySelector('.sidebar-bottom'));
  document.querySelector('.sidebar').remove();
  const content = document.querySelector('.studio-dialog-content');
  content.append(document.querySelector('.session-strip'), $('load-demo'), document.querySelector('.track-settings'), document.querySelector('.tools-playback-settings'), $('automatic-settings'), document.querySelector('.guide-toolbar'), document.querySelector('.right-stack'));
  dropTarget(document.querySelector('.session-strip'), importScore);
  const workspace = $('workspace-dialog');
  ['library', 'split', 'setup'].forEach(section => workspace.append($(`${section}-view`)));
  document.querySelector('.hero').remove();
  document.querySelector('.practice-tip').remove();
  $('menu-toggle').onclick = () => menu.showModal();
  $('studio-tools').onclick = () => { $('studio-dialog').showModal(); if (accompaniment) drawWaveform(); };
  $('begin-practice').onclick = () => menu.close();
  document.querySelectorAll('.shell-dialog').forEach(dialog => {
    dialog.querySelector('.dialog-close').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => window.dispatchEvent(new Event('resize')));
  });
  window.addEventListener('themechange', () => { if (accompaniment) drawWaveform(); });
  $('load-demo').innerHTML = `${icon('music')} Load Beyond`;
  $('score-title').textContent = 'Loading Beyond…';
  $('transport-title').textContent = defaultScoreTitle;
  $('transport-title').title = defaultScoreTitle;
  $('track-select').replaceChildren(new Option('Loading melody…', ''));
  $('load-demo').onclick = async () => { if (await loadDemo()) $('studio-dialog').close(); };
  $('help').onclick = () => { menu.close(); $('help-dialog').showModal(); };
  renderInstrumentSettings();
  menu.showModal();
}
