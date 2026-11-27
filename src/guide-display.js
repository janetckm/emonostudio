import './guide-display.css';

export function initGuideDisplay(panel, transport) {
  panel.tabIndex = -1;
  const toolbar = panel.querySelector('.guide-toolbar');
  const fullscreen = document.createElement('button');
  fullscreen.id = 'fullscreen-guide';
  fullscreen.className = 'guide-fullscreen-button';
  fullscreen.type = 'button';
  fullscreen.textContent = '⛶ Full screen';
  fullscreen.setAttribute('aria-pressed', 'false');
  toolbar.append(fullscreen);
  panel.querySelector('.now-note .small-eyebrow').id = 'guide-cue';
  panel.insertAdjacentHTML('beforeend', `
    <div class="center-finger-cue" aria-label="Finger guidance">
      <span>FINGER</span><strong id="center-finger">—</strong>
    </div>`);
  panel.querySelector('.now-note').insertAdjacentHTML('afterend', `
    <section class="upcoming-guide" aria-label="Upcoming notes">
      <div class="upcoming-heading"><span>COMING NEXT</span><small>Read from left to right →</small></div>
      <ol id="upcoming-notes"></ol>
      <p class="guide-reading-tip"><strong>0 = open string</strong> · 1–4 = finger · L = lower placement · H = higher placement</p>
    </section>`);
  const next = panel.querySelector('.next-note');
  next.insertAdjacentHTML('beforeend', '<span id="next-direction"></span>');
  const marker = document.createComment('transport home');
  transport.before(marker);
  let active = false, previousFocus, previousOverflow, cacheKey = '';
  const target = document.getElementById('app');

  function leave() {
    if (!active) return;
    active = false;
    target.classList.remove('aetheria-fullscreen');
    document.body.style.overflow = previousOverflow;
    marker.after(transport);
    fullscreen.textContent = '⛶ Full screen';
    fullscreen.setAttribute('aria-pressed', 'false');
    previousFocus?.focus({ preventScroll: true });
    window.dispatchEvent(new Event('resize'));
  }
  async function close() {
    if (document.fullscreenElement === target) {
      try { await document.exitFullscreen(); } catch { /* keep the close button usable */ }
    }
    leave();
  }
  fullscreen.onclick = async () => {
    if (active) return close();
    active = true;
    previousFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    target.classList.add('aetheria-fullscreen');
    document.querySelectorAll('.shell-dialog[open]').forEach(dialog => dialog.close());
    fullscreen.textContent = '↙ Exit full screen';
    fullscreen.setAttribute('aria-pressed', 'true');
    // The expanded view remains usable if native fullscreen is unavailable.
    try { await target.requestFullscreen?.(); } catch { /* use the expanded page view */ }
    panel.focus({ preventScroll: true });
    window.dispatchEvent(new Event('resize'));
  };
  document.addEventListener('fullscreenchange', () => {
    if (active && document.fullscreenElement !== target) leave();
  });
  document.addEventListener('keydown', event => {
    if (!active) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key === 'Tab') {
      const focusRoot = target.querySelector('dialog[open]') || target;
      const controls = [...focusRoot.querySelectorAll('button, input, select, a[href], [tabindex="0"]')]
        .filter(element => !element.disabled && element.getClientRects().length);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && (document.activeElement === panel || document.activeElement === first || !panel.contains(document.activeElement))) {
        event.preventDefault(); last?.focus();
      } else if (!event.shiftKey && (document.activeElement === panel || document.activeElement === last || !panel.contains(document.activeElement))) {
        event.preventDefault(); first?.focus();
      }
    }
  });
  return {
    close,
    update(notes, index, fingering, noteName, position, playing) {
      const current = notes[index];
      const complete = current && position >= notes.at(-1).time + notes.at(-1).duration;
      const finger = current && !complete ? fingering(current.midi) : null;
      panel.querySelector('#center-finger').textContent = finger?.finger ?? '—';
      panel.querySelector('#guide-cue').textContent = complete ? 'MELODY COMPLETE' : playing && current && position >= current.time ? 'PLAY NOW' : 'GET READY';
      const nextNote = notes[index + 1], nextFinger = nextNote && fingering(nextNote.midi);
      panel.querySelector('#next-direction').textContent = nextNote
        ? nextFinger ? `${nextFinger.name} string · ${nextFinger.delta === 0 ? 'open' : `finger ${nextFinger.finger}`}` : 'Shift / transpose'
        : 'End of melody';
      const upcoming = notes.slice(index + 1, index + 6);
      const key = JSON.stringify(upcoming.map(note => [note.midi, note.time, fingering(note.midi)]));
      if (key === cacheKey) return;
      cacheKey = key;
      const list = panel.querySelector('#upcoming-notes');
      list.replaceChildren();
      for (const [i, note] of upcoming.entries()) {
        const info = fingering(note.midi);
        const card = document.createElement('li');
        card.className = `upcoming-note${i === 0 ? ' is-next' : ''}`;
        // Note names and finger labels are derived from numeric MIDI pitches.
        card.innerHTML = `<span class="upcoming-order">${i === 0 ? 'NEXT' : `THEN ${i + 1}`}</span>
          <strong>${noteName(note.midi)}</strong>
          <span class="upcoming-string">${info ? `${info.name} string` : 'Out of range'}</span>
          <span class="upcoming-finger">${info ? info.delta === 0 ? '0 · Open' : `Finger ${info.finger}` : 'Shift'}</span>`;
        list.append(card);
      }
      if (!upcoming.length) {
        const end = document.createElement('li');
        end.className = 'guide-end'; end.textContent = 'End of melody · restart to practise again.';
        list.append(end);
      }
    },
  };
}
