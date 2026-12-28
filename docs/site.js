'use strict';

const KANA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789';
const stillWanted = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => stillWanted.matches;
const apps = [...document.querySelectorAll('[data-app]')];
const $ = (id) => document.getElementById(id);

/* ---------- Rain ---------- */

const rain = (() => {
  const canvas = $('rain');
  const pen = canvas.getContext('2d');
  const LEVELS = 14;         // brightness steps drawn ahead into the atlas
  const STEP = 55;           // ms between two steps of the rain
  const FADE = 0.93;         // how much light a cell keeps after a step
  const BEHIND_TEXT = 0.1;   // light left behind text, so that it stays readable

  let cell, cols, rows, scale;
  let light, glyph, dim, drops;
  let atlas, glyphs, index;
  let words = null;
  let timer = 0;

  function buildAtlas() {
    const latin = new Set(apps.flatMap((a) => [...a.dataset.rain.replaceAll(' ', '')]));
    glyphs = [...new Set([...KANA, ...latin])];
    index = new Map(glyphs.map((g, i) => [g, i]));
    const size = Math.ceil(cell * scale);
    atlas = document.createElement('canvas');
    atlas.width = size * glyphs.length;
    atlas.height = size * (LEVELS + 1);
    const ink = atlas.getContext('2d');
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    for (let level = 0; level <= LEVELS; level++) {
      const head = level === LEVELS;
      const power = (level + 1) / LEVELS;
      ink.fillStyle = head ? '#e8ffee' : `rgb(${20 * power} ${225 * power} ${95 * power})`;
      glyphs.forEach((g, i) => {
        const kana = KANA.includes(g);
        ink.font = kana ? `${size * 0.86}px "Rain Kana", monospace` : `700 ${size * 0.8}px ui-monospace, Menlo, Consolas, monospace`;
        ink.save();
        ink.translate((i + 0.5) * size, (level + 0.5) * size);
        // Mirrored signs, as in the film. Words stay readable.
        if (kana) ink.scale(-1, 1);
        ink.fillText(g, 0, 0);
        ink.restore();
      });
    }
  }

  function glyphAt(col, row) {
    if (!words) return Math.floor(Math.random() * KANA.length);
    // Every column spells one word from top to bottom, over and over, with a gap.
    const word = words[(col * col + (col >> 2)) % words.length];
    const letter = word[(row + col * 5) % (word.length + 1)];
    return letter ? index.get(letter) : -1;
  }

  const newDrop = (col, anywhere) => ({
    col,
    row: anywhere ? Math.random() * rows * 1.4 - rows * 0.4 : -Math.random() * rows * 0.5,
    speed: 0.35 + Math.random() * 0.65,
  });

  function step() {
    for (let i = 0; i < light.length; i++) {
      if (light[i] < 0.03) { light[i] = 0; continue; }
      light[i] *= FADE;
      // After a selection the whole picture turns into words within a second.
      if (Math.random() < (words ? 0.12 : 0.015)) glyph[i] = glyphAt(i % cols, Math.floor(i / cols));
    }
    for (const drop of drops) {
      const from = Math.floor(drop.row);
      drop.row += drop.speed;
      const to = Math.floor(drop.row);
      if (to !== from && to >= 0 && to < rows) {
        const i = to * cols + drop.col;
        light[i] = 1;
        glyph[i] = glyphAt(drop.col, to);
      }
      if (to > rows) Object.assign(drop, newDrop(drop.col, false));
    }
  }

  function draw() {
    const size = atlas.height / (LEVELS + 1);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < light.length; i++) {
      if (!light[i] || glyph[i] < 0) continue;
      const shown = light[i] * dim[i];
      if (shown < 0.03) continue;
      const level = shown > 0.97 ? LEVELS : Math.min(LEVELS - 1, Math.floor(shown * LEVELS * 0.8));
      pen.drawImage(atlas, glyph[i] * size, level * size, size, size,
        (i % cols) * size, Math.floor(i / cols) * size, size, size);
    }
  }

  function measureText() {
    if (!dim) return;
    dim.fill(1);
    for (const part of document.querySelectorAll('[data-dim]')) {
      const box = part.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const left = Math.max(0, Math.floor(box.left / cell - 0.5));
      const right = Math.min(cols - 1, Math.floor(box.right / cell + 0.5));
      const top = Math.max(0, Math.floor(box.top / cell));
      const bottom = Math.min(rows - 1, Math.floor(box.bottom / cell));
      for (let r = top; r <= bottom; r++) dim.fill(BEHIND_TEXT, r * cols + left, r * cols + right + 1);
    }
    if (!timer) draw();
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const nextCell = width < 768 ? 16 : 20;
    const nextScale = Math.min(devicePixelRatio || 1, 2);
    const nextCols = Math.ceil(width / nextCell);
    const nextRows = Math.ceil(height / nextCell);
    // iOS changes the height all the time while its toolbar hides. Keep the picture then.
    const same = atlas && nextCell === cell && nextScale === scale && nextCols === cols;
    if (same && nextRows === rows) return measureText();
    const old = same ? { light, glyph } : null;
    [cell, scale, cols, rows] = [nextCell, nextScale, nextCols, nextRows];
    const size = Math.ceil(cell * scale);
    canvas.width = Math.round(width * size / cell);
    canvas.height = Math.round(height * size / cell);
    if (!same) buildAtlas();
    light = new Float32Array(cols * rows);
    glyph = new Int16Array(cols * rows);
    dim = new Float32Array(cols * rows);
    if (old) {
      light.set(old.light.subarray(0, light.length));
      glyph.set(old.glyph.subarray(0, glyph.length));
    } else {
      drops = Array.from({ length: cols }, (_, col) => newDrop(col, true));
      for (let i = 0; i < 60; i++) step();
    }
    measureText();
    draw();
  }

  function play() {
    if (timer) return;
    timer = setInterval(() => {
      if (document.hidden) return;
      step();
      draw();
    }, STEP);
  }
  function pause() { clearInterval(timer); timer = 0; }

  return {
    async start() {
      try {
        await document.fonts.load('16px "Rain Kana"', KANA);
      } catch { /* the rain falls in the system font */ }
      resize();
      new ResizeObserver(resize).observe(canvas);
      new ResizeObserver(measureText).observe(document.querySelector('.terminal'));
      addEventListener('scroll', measureText, { passive: true });
    },
    say(text) { words = text ? text.split(' ') : null; },
    measureText,
    play,
    pause,
    get running() { return Boolean(timer); },
  };
})();

/* ---------- Rain switch ---------- */

function setRain(on) {
  if (on) rain.play(); else rain.pause();
  $('toggle').textContent = on ? 'rain on' : 'rain off';
  rain.measureText();
}
stillWanted.addEventListener('change', () => setRain(!calm()));

/* ---------- Selecting an app ---------- */

const input = $('command');
const log = $('log');
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
let selected = null;
let quietTimer = 0;

function select(app, forMs = 0) {
  clearTimeout(quietTimer);
  if (forMs) quietTimer = setTimeout(() => select(null), forMs);
  if (selected === app) return;
  selected = app;
  for (const a of apps) a.classList.toggle('selected', a === app);
  rain.say(app?.dataset.rain);
}

const find = (text) => {
  const name = text.trim().toLowerCase().replace(/^\.?\/+/, '');
  return name ? apps.find((a) => a.dataset.app.toLowerCase().startsWith(name)) ?? null : null;
};

/* ---------- Printing ---------- */

const line = (text, className) => {
  const p = document.createElement('p');
  p.textContent = text;
  if (className) p.className = className;
  return p;
};

// Prints the typed command and the lines of its answer, one after another.
function print(typed, nodes) {
  const entry = document.createElement('div');
  entry.className = 'entry';
  entry.append(line(`> ${typed}`, 'typed'), ...nodes);
  const lines = [...entry.querySelectorAll('p, h2, ol li')];
  lines.forEach((l) => { l.dataset.dim = ''; });
  log.append(entry);
  if (!calm()) {
    lines.forEach((l, i) => l.animate({ visibility: ['hidden', 'visible'] },
      { duration: i * 45, easing: 'step-end', fill: 'none' }));
  }
  entry.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  rain.measureText();
}

function show(app, typed = app.dataset.app.toLowerCase()) {
  const last = log.lastElementChild;
  if (last?.dataset.shows === app.dataset.app) {
    last.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  } else {
    print(typed, [...app.querySelector('.sheet').children].map((n) => n.cloneNode(true)));
    log.lastElementChild.dataset.shows = app.dataset.app;
  }
  select(app, 5000);
}

/* ---------- Commands ---------- */

const names = () => apps.map((a) => a.dataset.app).join(', ');
const commands = {
  help: () => print('help', [
    line(`${names()}: what it does and how to install it`),
    line('open <app>: go straight to the app'),
    line('rain: stop or start the rain'),
    line('clear: clean the screen'),
    line('The up and down arrows choose an app, Enter shows it.', 'quiet'),
  ]),
  apps: () => print('apps', apps.map((a) => line(`${a.dataset.app}: ${a.querySelector('.what').textContent}`))),
  rain: () => { setRain(!rain.running); print('rain', [line(rain.running ? 'The rain is on.' : 'The rain is off.')]); },
  clear: () => { log.replaceChildren(); scrollTo(0, 0); rain.measureText(); },
};
commands['?'] = commands.help;
commands.ls = commands.apps;

function run(typed) {
  const text = typed.trim();
  const word = text.toLowerCase();
  if (!text) { if (selected) show(selected); return; }
  if (Object.hasOwn(commands, word)) { select(null); commands[word](); return; }
  const target = /^(?:open|run|start|cd)\s+(.+)$/.exec(word);
  const app = find(target ? target[1] : word);
  if (!app) {
    select(null);
    print(text, [line(`There is no app or command "${text}". Apps: ${names()}. Type help for commands.`)]);
  } else if (target) {
    print(text, [line(`Opening ${app.dataset.app}`)]);
    location.href = app.querySelector('.open').href;
  } else show(app, text);
}

/* ---------- Mouse, touch and keyboard ---------- */

for (const app of apps) {
  const row = app.querySelector('p');
  const name = app.querySelector('.name');
  row.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') select(app); });
  row.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') select(null); });
  name.addEventListener('focus', () => { if (name.matches(':focus-visible')) select(app); });
  row.addEventListener('click', (e) => { e.preventDefault(); show(app); });
}

$('console').addEventListener('submit', (e) => {
  e.preventDefault();
  const typed = input.value;
  input.value = '';
  run(typed);
});
input.addEventListener('input', () => select(find(input.value.replace(/^\s*(open|run|start|cd)\s+/i, ''))));
input.addEventListener('keydown', (e) => {
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !input.value) {
    e.preventDefault();
    const down = e.key === 'ArrowDown';
    const at = apps.indexOf(selected);
    select(apps.at(at < 0 ? (down ? 0 : -1) : (at + (down ? 1 : -1)) % apps.length));
  } else if (e.key === 'Escape') { input.value = ''; select(null); }
});

$('help').addEventListener('click', () => commands.help());
$('toggle').addEventListener('click', () => setRain(!rain.running));

// As in a terminal, a click anywhere returns to the prompt. Not on a phone, where the keyboard would jump out.
document.addEventListener('click', (e) => {
  if (mouse.matches && e.detail && !e.target.closest('.open') && getSelection().isCollapsed) input.focus({ preventScroll: true });
});

/* ---------- Start ---------- */

$('console').hidden = false;
if (mouse.matches) input.focus({ preventScroll: true });
rain.start().then(() => {
  setRain(!calm());
  // lordsonly.fans/#trax shows the app straight away
  const app = apps.find((a) => `#${a.dataset.app.toLowerCase()}` === location.hash.toLowerCase());
  if (app) show(app);
});
