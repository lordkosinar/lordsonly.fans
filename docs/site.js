'use strict';

const KANA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789';
const stillWanted = matchMedia('(prefers-reduced-motion: reduce)');
const links = [...document.querySelectorAll('[data-app]')];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/* ---------- Rain ---------- */

const rain = (() => {
  const canvas = document.getElementById('rain');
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
    const latin = new Set(links.flatMap((a) => [...a.dataset.rain.replaceAll(' ', '')]));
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
        ink.font = kana ? `${size * 0.86}px "Rain Kana", monospace` : `700 ${size * 0.8}px "Martian Mono", monospace`;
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
        await Promise.all([document.fonts.load('16px "Rain Kana"', KANA), document.fonts.load('700 16px "Martian Mono"')]);
      } catch { /* the rain falls in the system font */ }
      resize();
      new ResizeObserver(resize).observe(canvas);
      new ResizeObserver(measureText).observe(document.querySelector('.screen'));
      addEventListener('scroll', measureText, { passive: true });
    },
    say(text) { words = text ? text.split(' ') : null; },
    measureText,
    play,
    pause,
    get running() { return Boolean(timer); },
  };
})();

/* ---------- Pause button ---------- */

const pauseButton = document.getElementById('pause');
function setRain(on) {
  if (on) rain.play(); else rain.pause();
  pauseButton.textContent = on ? 'Pause rain' : 'Start rain';
  rain.measureText();
}
pauseButton.addEventListener('click', () => setRain(!rain.running));
stillWanted.addEventListener('change', () => setRain(!stillWanted.matches));

/* ---------- App names appear out of the rain, once ---------- */

function decode(link, delay) {
  const target = link.firstElementChild;
  const name = link.dataset.app;
  const letters = [...name];
  link.setAttribute('aria-label', name);
  const started = performance.now() + delay;
  const frame = (now) => {
    const done = Math.floor((now - started) / 110);
    if (done >= letters.length) { target.textContent = name; link.removeAttribute('aria-label'); return; }
    target.textContent = letters.map((l, i) => (i < done ? l : pick('01<>/=+*#%$&{}[]'))).join('');
    setTimeout(() => requestAnimationFrame(frame), 45);
  };
  requestAnimationFrame(frame);
}

/* ---------- Selecting an app ---------- */

let selected = null;
function select(link) {
  if (selected === link) return;
  selected = link;
  for (const l of links) l.closest('li').classList.toggle('match', l === link);
  rain.say(link?.dataset.rain);
}
for (const link of links) {
  // A touch also sends these, and then the selection would stay on after the tap.
  link.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') select(link); });
  link.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') select(null); });
  link.addEventListener('focus', () => select(link));
  link.addEventListener('blur', () => select(null));
}

/* ---------- Console ---------- */

const form = document.getElementById('console');
const input = document.getElementById('command');
const reply = document.getElementById('reply');
const names = links.map((l) => l.dataset.app).join(', ');

const clean = (text) => text.trim().toLowerCase().replace(/^(open|cd|run|start)\s+/, '').replace(/^\.?\/+/, '');
function find(text) {
  const name = clean(text);
  return name ? links.find((l) => l.dataset.app.toLowerCase().startsWith(name)) ?? null : null;
}
function answer(text) { reply.textContent = text; rain.measureText(); }

input.addEventListener('input', () => { select(find(input.value)); answer(''); });
input.addEventListener('blur', () => select(null));
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const command = input.value.trim().toLowerCase();
  if (!command) return;
  const link = find(command);
  if (command === 'help') answer('Type a name to open the app, or: ls, pause, play.');
  else if (command === 'ls') answer(names);
  else if (command === 'pause' || command === 'play') { setRain(command === 'play'); answer(''); }
  else if (link) { answer(`Opening ${link.dataset.app}`); location.href = link.href; }
  else { answer(`No app called ${clean(command)}. There is ${names}.`); return; }
  input.value = '';
});

/* ---------- Start ---------- */

pauseButton.hidden = false;
form.hidden = false;
if (!stillWanted.matches) links.forEach((link, i) => decode(link, 250 + i * 220));
rain.start().then(() => setRain(!stillWanted.matches));
// Coming back with the Back button
addEventListener('pageshow', (event) => { if (event.persisted) { select(null); answer(''); } });
