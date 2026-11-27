export function initPlaybackPanel(panel) {
  const cards = [...panel.querySelectorAll('.stream-controls')];
  const body = document.createElement('div');
  body.id = 'main-playback-body'; body.className = 'playback-panel-body';
  body.append(...cards);
  const heading = document.createElement('div');
  heading.className = 'playback-panel-heading';
  const title = document.createElement('span'); title.textContent = 'Playback controls';
  const toggle = document.createElement('button'); toggle.type = 'button';
  heading.append(title, toggle);
  panel.append(heading, body);

  function disclosure(button, content, key, label, defaultCollapsed = false) {
    let collapsed = defaultCollapsed;
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) collapsed = saved === 'true';
    } catch { /* Controls still work without storage. */ }
    button.setAttribute('aria-controls', content.id);
    const update = () => {
      content.hidden = collapsed;
      button.textContent = collapsed ? 'Expand' : 'Minimize';
      button.setAttribute('aria-expanded', String(!collapsed));
      button.setAttribute('aria-label', `${collapsed ? 'Expand' : 'Minimize'} ${label}`);
      if (content === body) panel.classList.toggle('is-minimized', collapsed);
    };
    button.onclick = () => {
      collapsed = !collapsed; update();
      try { localStorage.setItem(key, String(collapsed)); } catch { /* Keep it for this tab. */ }
    };
    update();
  }
  cards.forEach((card, index) => {
    const cardHeading = card.querySelector('h3');
    const content = document.createElement('div');
    content.className = 'stream-control-body'; content.id = `main-stream-body-${index}`;
    content.append(...[...card.children].filter(child => child !== cardHeading));
    const button = document.createElement('button'); button.type = 'button';
    const label = cardHeading.textContent.trim();
    cardHeading.append(button); card.append(content);
    disclosure(button, content, `emostudio-controls:${index}`, `${label} controls`);
  });
  disclosure(toggle, body, 'emostudio-controls:panel', 'playback controls', matchMedia('(max-width: 700px)').matches);

  // Reserve room for the transport as its rows wrap or the viewport changes.
  const transport = document.querySelector('.transport');
  const updateClearance = () => {
    const rect = transport.getBoundingClientRect();
    document.documentElement.style.setProperty('--transport-clearance', `${Math.ceil(innerHeight - rect.top)}px`);
  };
  const observer = new ResizeObserver(updateClearance);
  observer.observe(transport);
  window.addEventListener('resize', updateClearance);
  updateClearance();
}
