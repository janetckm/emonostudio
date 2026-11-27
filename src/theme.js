import './theme.css';

const nightColors = {
  blue: { label: 'Blue', accent: '#00e5ff', ink: '#dffaff', muted: '#89bdca', surface: '#040f1c', background: '#000409', atmosphere: '#002342' },
  violet: { label: 'Violet', accent: '#bc96ff', ink: '#f0e8ff', muted: '#b6a5cc', surface: '#140c22', background: '#08040e', atmosphere: '#362052' },
  rose: { label: 'Rose', accent: '#ff9ac7', ink: '#ffe8f2', muted: '#cba5b7', surface: '#200d18', background: '#0e0409', atmosphere: '#4c2037' },
  emerald: { label: 'Emerald', accent: '#66e5ae', ink: '#e2fff1', muted: '#97c4ae', surface: '#082019', background: '#030c08', atmosphere: '#164a35' },
  amber: { label: 'Amber', accent: '#f5c56b', ink: '#fff3de', muted: '#cbbb9c', surface: '#21190c', background: '#0c0802', atmosphere: '#4c3614' },
};

export function initTheme() {
  const key = 'emostudio-theme';
  const colorKey = 'emostudio-night-color';
  const backgroundKey = 'emostudio-night-background';
  let saved, savedColor, savedBackground;
  try { saved = localStorage.getItem(key); savedColor = localStorage.getItem(colorKey); savedBackground = localStorage.getItem(backgroundKey); } catch { /* storage may be blocked */ }
  let theme = saved === 'night' || saved === 'light' ? saved : 'night';
  let nightColor = Object.hasOwn(nightColors, savedColor) ? savedColor : 'blue';
  let nightBackground = savedBackground === 'black' ? 'black' : 'atmospheric';
  const buttons = [];
  const actions = document.createElement('div');
  actions.className = 'topbar-actions';
  const note = document.querySelector('.topbar-note');
  note.before(actions); actions.append(note);
  for (const [parent, id] of [[actions, 'theme-toggle'], [document.querySelector('.guide-toolbar'), 'guide-theme-toggle']]) {
    const button = document.createElement('button');
    button.type = 'button'; button.id = id; button.className = 'theme-toggle';
    button.onclick = () => {
      theme = theme === 'night' ? 'light' : 'night';
      try { localStorage.setItem(key, theme); } catch { /* keep the switch usable */ }
      apply();
    };
    parent.append(button); buttons.push(button);
  }
  const colorLabel = document.createElement('div');
  colorLabel.className = 'night-color-control';
  const colorCaption = document.createElement('span');
  colorCaption.textContent = 'Dark mode color';
  colorLabel.append(colorCaption);
  const colorDots = document.createElement('div');
  colorDots.className = 'night-color-dots';
  colorDots.setAttribute('role', 'group');
  colorDots.setAttribute('aria-label', 'Dark mode color');
  const colorButtons = [];
  for (const [value, palette] of Object.entries(nightColors)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'night-color-dot';
    button.dataset.color = value;
    button.style.setProperty('--dot-color', palette.accent);
    button.title = palette.label;
    button.setAttribute('aria-label', `${palette.label} dark mode`);
    button.onclick = () => {
      nightColor = value;
      try { localStorage.setItem(colorKey, nightColor); } catch { /* keep the choice for this session */ }
      apply();
    };
    colorDots.append(button);
    colorButtons.push(button);
  }
  colorLabel.append(colorDots);
  document.querySelector('.guide-toolbar').append(colorLabel);
  const backgroundControl = document.createElement('div');
  backgroundControl.className = 'night-background-control';
  const backgroundCaption = document.createElement('span');
  backgroundCaption.textContent = 'Dark mode background';
  backgroundControl.append(backgroundCaption);
  const backgroundChoices = document.createElement('div');
  backgroundChoices.className = 'night-background-choices';
  backgroundChoices.setAttribute('role', 'group');
  backgroundChoices.setAttribute('aria-label', 'Dark mode background');
  const backgroundButtons = [];
  for (const [value, label] of [['atmospheric', 'Atmospheric'], ['black', 'Full black']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'night-background-choice';
    button.dataset.background = value;
    button.textContent = label;
    button.title = `${label} background with floating stars`;
    button.onclick = () => {
      nightBackground = value;
      try { localStorage.setItem(backgroundKey, nightBackground); } catch { /* keep the choice for this session */ }
      apply();
    };
    backgroundChoices.append(button);
    backgroundButtons.push(button);
  }
  backgroundControl.append(backgroundChoices);
  document.querySelector('.guide-toolbar').append(backgroundControl);
  function apply() {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.nightColor = nightColor;
    root.dataset.nightBackground = nightBackground;
    for (const [name, value] of Object.entries(nightColors[nightColor])) {
      if (name !== 'label') root.style.setProperty(`--night-${name}`, value);
    }
    for (const button of colorButtons) button.setAttribute('aria-pressed', String(button.dataset.color === nightColor));
    const background = nightBackground === 'black' ? '#000000' : nightColors[nightColor].background;
    root.style.setProperty('--night-background', background);
    for (const button of backgroundButtons) button.setAttribute('aria-pressed', String(button.dataset.background === nightBackground));
    colorLabel.hidden = theme !== 'night';
    backgroundControl.hidden = theme !== 'night';
    document.querySelector('meta[name="theme-color"]').content = theme === 'night' ? background : '#f3eee4';
    for (const button of buttons) {
      button.textContent = theme === 'night' ? '☀ Light mode' : '☾ Dark mode';
      button.setAttribute('aria-label', `Switch to ${theme === 'night' ? 'light' : 'dark'} mode`);
      button.setAttribute('aria-pressed', String(theme === 'night'));
    }
    window.dispatchEvent(new Event('themechange'));
  }
  apply();
}
