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
  const colors = [[20, 225, 95], ...apps.map((a) => a.dataset.color.match(/\w\w/g).map((c) => parseInt(c, 16)))];
  const BEHIND_TEXT = 0.1;   // light left behind text, so that it stays readable

  let cell, cols, rows, scale;
  let light, glyph, tint, dim, drops;
  let atlas, glyphs, index;
  let words = null;
  let color = 0;             // 0 is the green rain, then one color for every app
  let hurry = 0;             // steps left in which the picture changes quickly
  let timer = 0;

  function buildAtlas() {
    const latin = new Set(apps.flatMap((a) => [...a.dataset.rain.replaceAll(' ', '')]));
    glyphs = [...new Set([...KANA, ...latin])];
    index = new Map(glyphs.map((g, i) => [g, i]));
    const size = Math.ceil(cell * scale);
    atlas = document.createElement('canvas');
    atlas.width = size * glyphs.length;
    atlas.height = size * (LEVELS + 1) * colors.length;
    const ink = atlas.getContext('2d');
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    for (let step = 0; step < (LEVELS + 1) * colors.length; step++) {
      const level = step % (LEVELS + 1);
      const rgb = colors[Math.floor(step / (LEVELS + 1))];
      const head = level === LEVELS;
      const power = (level + 1) / LEVELS;
      ink.fillStyle = `rgb(${rgb.map((c) => (head ? c + (255 - c) * 0.6 : c * power)).join(' ')})`;
      glyphs.forEach((g, i) => {
        const kana = KANA.includes(g);
        ink.font = kana ? `${size * 0.86}px "Rain Kana", monospace` : `700 ${size * 0.8}px ui-monospace, Menlo, Consolas, monospace`;
        ink.save();
        ink.translate((i + 0.5) * size, (step + 0.5) * size);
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
    row: anywhere ? Math.random() * rows * 2 - rows : -Math.random() * rows,
    speed: 0.25 + Math.random() * 0.5,
  });

  function step() {
    for (let i = 0; i < light.length; i++) {
      if (light[i] < 0.03) { light[i] = 0; continue; }
      light[i] *= FADE;
      // After a selection the whole picture takes the new words and color within a second.
      if (Math.random() < (hurry ? 0.14 : 0.015)) {
        glyph[i] = glyphAt(i % cols, Math.floor(i / cols));
        tint[i] = color;
      }
    }
    if (hurry) hurry--;
    for (const drop of drops) {
      const from = Math.floor(drop.row);
      drop.row += drop.speed;
      const to = Math.floor(drop.row);
      if (to !== from && to >= 0 && to < rows) {
        const i = to * cols + drop.col;
        light[i] = 1;
        glyph[i] = glyphAt(drop.col, to);
        tint[i] = color;
      }
      if (to > rows) Object.assign(drop, newDrop(drop.col, false));
    }
  }

  function draw() {
    const size = atlas.width / glyphs.length;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < light.length; i++) {
      if (!light[i] || glyph[i] < 0) continue;
      const shown = light[i] * dim[i];
      if (shown < 0.03) continue;
      const level = shown > 0.97 ? LEVELS : Math.min(LEVELS - 1, Math.floor(shown * LEVELS * 0.8));
      pen.drawImage(atlas, glyph[i] * size, (tint[i] * (LEVELS + 1) + level) * size, size, size,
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
    const old = same ? { light, glyph, tint } : null;
    [cell, scale, cols, rows] = [nextCell, nextScale, nextCols, nextRows];
    const size = Math.ceil(cell * scale);
    canvas.width = Math.round(width * size / cell);
    canvas.height = Math.round(height * size / cell);
    if (!same) buildAtlas();
    light = new Float32Array(cols * rows);
    glyph = new Int16Array(cols * rows);
    tint = new Uint8Array(cols * rows);
    dim = new Float32Array(cols * rows);
    if (old) {
      light.set(old.light.subarray(0, light.length));
      glyph.set(old.glyph.subarray(0, glyph.length));
      tint.set(old.tint.subarray(0, tint.length));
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
    // The rain takes the words and the color of an app, or goes back to green signs.
    show(app) {
      words = app ? app.dataset.rain.split(' ') : null;
      color = apps.indexOf(app) + 1;
      hurry = 45;
    },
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
let selected = null;   // the app under the mouse or chosen by the arrows, otherwise the printed one
let printed = null;    // the app whose description was printed last

function select(app) {
  app = app || printed;
  if (selected === app) return;
  selected = app;
  for (const a of apps) a.classList.toggle('selected', a === app);
  rain.show(app);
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
  if (!calm() && entry.animate) {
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
    log.lastElementChild.style.setProperty('--app', `#${app.dataset.color}`);
  }
  printed = app;
  select(app);
}

/* ---------- Commands ---------- */

const names = () => apps.map((a) => a.dataset.app).join(', ');

// The address is put together here, so that robots collecting addresses do not find it in the page.
const MAIL = ['adam.kosinar', 'gmail.com'].join('@');
const INSTAGRAM = 'https://www.instagram.com/lordkosinar/';
const GITHUB = 'https://github.com/lordkosinar';

// A line with a name on the left and a text, a link or a button on the right
// Some Safari extensions replace append() with their own, which breaks on plain strings. It gets only nodes here.
const node = (content) => (typeof content === 'string' ? document.createTextNode(content) : content);
function row(left, right) {
  const p = line('');
  const name = document.createElement('span');
  name.className = 'left';
  name.append(node(left));
  p.append(name, node(' '), node(right));
  return p;
}
function link(text, href) {
  const a = document.createElement('a');
  a.className = 'link';
  a.href = href;
  a.textContent = text;
  return a;
}
function button(command) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'link';
  b.textContent = command;
  b.addEventListener('click', () => run(command));
  return b;
}
function go(typed, what, href) {
  print(typed, [line(`Opening ${what}`)]);
  location.href = href;
}

/* ---------- The games ---------- */

// Every visible letter of the terminal with its place, the game blows them away.
function visibleLetters() {
  const found = [];
  const range = document.createRange();
  const walk = document.createTreeWalker(document.querySelector('.terminal'), NodeFilter.SHOW_TEXT);
  while (walk.nextNode() && found.length < 700) {
    const text = walk.currentNode;
    if (!text.data.trim() || text.parentElement.closest('.hidden')) continue;
    range.selectNodeContents(text);
    const all = range.getBoundingClientRect();
    if (!all.width || all.bottom < 0 || all.top > innerHeight) continue;
    const look = getComputedStyle(text.parentElement);
    for (let i = 0; i < text.length && found.length < 700; i++) {
      if (/\s/.test(text.data[i])) continue;
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const box = range.getBoundingClientRect();
      if (box.width) found.push({ text: text.data[i], x: box.left, y: box.bottom - box.height * 0.25, color: look.color, font: `${look.fontWeight} ${look.fontSize} ${look.fontFamily}` });
    }
  }
  return found;
}

const gameFiles = new Map();
function loadGame(file) {
  if (!gameFiles.has(file)) {
    gameFiles.set(file, new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = file;
      script.onload = resolve;
      script.onerror = () => { gameFiles.delete(file); script.remove(); reject(new Error('the game did not load, check the connection')); };
      document.head.appendChild(script);
    }));
  }
  return gameFiles.get(file);
}

let gameOn = false;
// begin gets the settings and starts the game, ended prints its result.
async function playGame(command, file, begin, ended) {
  if (gameOn) return;
  gameOn = true;
  const terminal = document.querySelector('.terminal');
  const rained = rain.running;
  let audio = null;
  // Browsers allow sound only when it starts right in the click or key press.
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(() => {});
  } catch { /* the game is silent */ }
  try {
    await loadGame(file);
    const letters = visibleLetters();
    input.blur();
    begin({
      audio,
      calm: calm(),
      letters,
      onReady() { terminal.inert = true; terminal.classList.add('gone'); rain.pause(); },
      onEnd(result) {
        gameOn = false;
        terminal.inert = false;
        terminal.classList.remove('gone');
        if (rained) rain.play();
        ended(result);
        if (mouse.matches) input.focus({ preventScroll: true });
      },
    });
  } catch (error) {
    gameOn = false;
    if (audio) audio.close().catch(() => {});
    print(command, [line(error.message)]);
  }
}
function playAgain(command) {
  const again = button(command);
  again.textContent = 'play again';
  return row('', again);
}

const gameJuelz = () => playGame('game juelz', 'juelz.js?v=1', (settings) => window.uptownCruise({ ...settings, music: 'juelz.mp3' }), parked);
const gameSosa = () => playGame('game sosa', 'sosa.js?v=58', (settings) => window.sosaChiraq({ ...settings, ladder: 'https://sosa-ladder.igainz.workers.dev' }), survived);

function survived(result) {
  if (!result) { print('game sosa', [line('You left before the Opps came.'), playAgain('game sosa')]); return; }
  const { points, seconds, snitches, feins, gang, police, level, record, isRecord } = result;
  const number = (n) => n.toLocaleString('en-US');
  print('game sosa', [
    line('Sosa 2: Chiraq. Your best round:'),
    row('score', number(points)),
    row('survived', `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`),
    row('snitches', number(snitches)),
    row('feins', number(feins)),
    row('gang members', number(gang)),
    row('police', number(police)),
    row('level', number(level)),
    row('your record', isRecord ? `${number(record)}, new` : number(record)),
    playAgain('game sosa'),
  ]);
}

function parked({ money, bags, bling, best, whole, lives }) {
  const dollars = (n) => `$${n.toLocaleString('en-US')}`;
  let record = 0;
  try {
    record = Number(localStorage.getItem('cruise')) || 0;
    if (money > record) localStorage.setItem('cruise', money);
  } catch { /* private window: no record */ }
  print('game juelz', [
    line(whole ? 'Parked uptown. There was never any police.' : lives ? 'You left before the ride was over.' : 'The ladies had the right of way.'),
    row('collected', dollars(money)),
    row('bags', String(bags)),
    row('bling', String(bling)),
    row('best streak', String(best)),
    row('your record', money > record ? `${dollars(money)}, new` : dollars(record)),
    playAgain('game juelz'),
  ]);
}

// [name, what help says about it, what it does]
const commands = [
  ['apps', 'list all apps', () => print('apps', apps.map((a) => row(button(a.dataset.app), a.querySelector('.what').textContent)))],
  ['open <app>', 'go straight to an app, for example: open trax'],
  ['about', 'what this place is', () => print('about', [
    line('Lords Only is the home of webapps made by @lordkosinar.'),
    line('They are built with AI and run in the browser, with no app store.'),
  ])],
  ['contact', 'Instagram and email', () => print('contact', [
    row('Instagram', link('@lordkosinar', INSTAGRAM)),
    row('Email', link(MAIL, `mailto:${MAIL}`)),
  ])],
  ['instagram', 'open my Instagram', () => go('instagram', 'Instagram', INSTAGRAM)],
  ['email', 'write me an email', () => go('email', `an email to ${MAIL}`, `mailto:${MAIL}`)],
  ['github', 'see the source code', () => go('github', 'GitHub', GITHUB)],
  ['share', 'copy the address of this page', async () => {
    const address = 'https://www.lordsonly.fans/';
    try {
      await navigator.clipboard.writeText(address);
      print('share', [line(`Copied: ${address}`)]);
    } catch { print('share', [line(address)]); }
  }],
  ['game juelz', 'drive the double R with Juelz through Harlem', gameJuelz],
  ['game sosa', 'Sosa 2: Chiraq, hold out against the Opps on O Block', gameSosa],
  ['games', 'list the games', () => print('games', commands.filter(([name]) => name.startsWith('game ')).map(([name, text]) => row(button(name), text)))],
  ['rain', 'stop or start the rain', () => { setRain(!rain.running); print('rain', [line(rain.running ? 'The rain is on.' : 'The rain is off.')]); }],
  ['clear', 'clean the screen', () => { log.textContent = ''; scrollTo(0, 0); rain.measureText(); }],
  ['help', 'show this list', () => print('help', [
    row(button(apps[0].dataset.app), `what an app does and how to install it, also ${apps.slice(1).map((a) => a.dataset.app).join(', ')}`),
    ...commands.map(([name, text]) => row(name.includes('<') ? name : button(name), text)),
    line('The up and down arrows choose an app, Enter shows it.', 'quiet'),
  ])],
];
const OTHER_NAMES = new Map([['?', 'help'], ['ls', 'apps'], ['mail', 'email'], ['ig', 'instagram'], ['cls', 'clear'], ['source', 'github'], ['game', 'games'], ['juelz', 'game juelz'], ['chiraq', 'game sosa']]);

// A command that breaks says so on the screen, otherwise it would only look dead.
function run(typed) {
  try { execute(typed); } catch (error) {
    const entry = line(`"${typed}" failed: ${error.message}`);
    entry.className = 'entry';
    log.append(entry);
  }
}
function execute(typed) {
  const text = typed.trim();
  // /help, help. and Help are all help
  const word = text.toLowerCase().replace(/^[./\\:>$-]+\s*/, '').replace(/[.!\s]+$/, '') || text;
  if (!text) { if (selected) show(selected); return; }
  const command = commands.find(([name]) => name === (OTHER_NAMES.get(word) || word));
  if (command) { printed = null; select(null); command[2](); return; }
  const target = /^(?:open|run|start|play|cd)\s+(.+)$/.exec(word);
  const app = find(target ? target[1] : word);
  if (!app) {
    printed = null;
    select(null);
    print(text, [line(`There is no app or command "${text}". Apps: ${names()}. Type help for commands.`)]);
  } else if (target) {
    const open = app.querySelector('.open');
    if (open.dataset.run) run(open.dataset.run); else go(text, app.dataset.app, open.href);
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

function enter(e) {
  e.preventDefault();
  const typed = input.value;
  input.value = '';
  run(typed);
}
// Enter is handled as a key, so it does not depend on how a browser submits a form with a single field.
input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) enter(e); });
$('console').addEventListener('submit', enter);
input.addEventListener('input', () => select(find(input.value.replace(/^\s*(open|run|start|play|cd)\s+/i, ''))));
input.addEventListener('keydown', (e) => {
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !input.value) {
    e.preventDefault();
    const down = e.key === 'ArrowDown';
    const at = apps.indexOf(selected);
    const next = at < 0 && !down ? apps.length - 1 : at + (down ? 1 : -1);
    select(apps[(next + apps.length) % apps.length]);
  } else if (e.key === 'Escape') { input.value = ''; select(null); }
});

// The button of a game starts it right here.
document.addEventListener('click', (e) => {
  const start = e.target.closest?.('[data-run]');
  if (start) { e.preventDefault(); run(start.dataset.run); }
});
$('help').addEventListener('click', () => run('help'));
$('toggle').addEventListener('click', () => setRain(!rain.running));

// As in a terminal, a click anywhere returns to the prompt. Not on a phone, where the keyboard would jump out.
document.addEventListener('click', (e) => {
  if (mouse.matches && e.detail && !e.target.closest('a[href^="http"], a[href^="mailto"]') && getSelection().isCollapsed) input.focus({ preventScroll: true });
});

/* ---------- Two swords clash, once when the page opens ---------- */

(function swords() {
  const canvas = $('swords');
  const pen = canvas.getContext('2d');
  const { width: W, height: H } = canvas;
  const REST = Math.PI / 4;
  const CROSS = { x: W / 2, y: 18 };   // where the blades meet
  const REACH = 20;                    // from the end of the handle to that place
  const hilt = { x: REACH * Math.sin(REST), y: CROSS.y + REACH * Math.cos(REST) };
  const FIRST = 380;                   // ms of the two strikes
  const SECOND = 860;
  const END = 2100;
  let sparks = [];

  // The color of a sword: u goes from the handle to the tip, v across the blade.
  function sword(u, v) {
    const side = Math.abs(v);
    if (u < 0 || u > 33) return null;
    if (u < 2) return side < 1.4 ? '#39ff7a' : null;
    if (u < 7) return side < 1 ? '#0f7a35' : null;
    if (u < 9) return side < 4.6 ? '#39ff7a' : null;
    if (side > Math.min(1.6, (33 - u) * 0.5)) return null;
    return v < 0 ? '#f2fff5' : '#8fc7a2';
  }

  // Every pixel asks which part of the sword it shows, so the swords stay made of pixels at any angle.
  function drawSword(angle, mirrored) {
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dx = (mirrored ? W - 1 - x : x) + 0.5 - (CROSS.x - hilt.x);
        const dy = y + 0.5 - hilt.y;
        const color = sword(dx * sin - dy * cos, dx * cos + dy * sin);
        if (color) { pen.fillStyle = color; pen.fillRect(x, y, 1, 1); }
      }
    }
  }

  const mix = (from, to, t) => from + (to - from) * Math.min(1, Math.max(0, t));
  function angleAt(ms) {
    if (ms < FIRST) return mix(-0.75, REST, (ms / FIRST) ** 3);
    if (ms < 600) return mix(REST, 0.15, 1 - (1 - (ms - FIRST) / 220) ** 2);
    if (ms < SECOND) return mix(0.15, REST, ((ms - 600) / 260) ** 3);
    const after = ms - SECOND;
    return REST - 0.12 * Math.exp(-after / 90) * Math.abs(Math.sin(after / 45));
  }

  function strike(count) {
    for (let i = 0; i < count; i++) {
      const way = Math.random() * Math.PI * 2;
      const speed = 12 + Math.random() * 48;
      sparks.push({ x: CROSS.x, y: CROSS.y, vx: Math.cos(way) * speed, vy: Math.sin(way) * speed - 16, life: 0.35 + Math.random() * 0.65, age: 0 });
    }
  }

  function draw(ms) {
    pen.clearRect(0, 0, W, H);
    drawSword(angleAt(ms), true);
    drawSword(angleAt(ms), false);
    const flash = Math.min(...[FIRST, SECOND].map((t) => (ms >= t ? ms - t : Infinity)));
    if (flash < 110) {
      const r = flash < 50 ? 5 : 3;
      pen.fillStyle = '#fff';
      pen.fillRect(CROSS.x - r, CROSS.y - 1, r * 2, 2);
      pen.fillRect(CROSS.x - 1, CROSS.y - r, 2, r * 2);
      pen.fillRect(CROSS.x - 2, CROSS.y - 2, 4, 4);
    }
    for (const s of sparks) {
      const t = s.age / s.life;
      pen.fillStyle = t < 0.25 ? '#fffbe0' : t < 0.55 ? '#ffd34d' : t < 0.8 ? '#ff8a2b' : '#a3380f';
      pen.fillRect(Math.floor(s.x), Math.floor(s.y), 1, 1);
    }
  }

  if (calm()) { draw(1e6); return; }
  let start = 0;
  let before = 0;
  let strikes = 0;
  function frame(now) {
    // In a background tab this waits, so the clash starts when the page is really seen.
    if (!start) { start = now + 350; before = start; }
    const ms = Math.max(0, now - start);
    const dt = Math.min(0.05, Math.max(0, now - before) / 1000);
    before = Math.max(before, now);
    if (strikes === 0 && ms >= FIRST) { strikes = 1; strike(26); }
    if (strikes === 1 && ms >= SECOND) { strikes = 2; strike(44); }
    for (const s of sparks) { s.age += dt; s.vy += 70 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    sparks = sparks.filter((s) => s.age < s.life);
    draw(ms);
    if (ms < END || sparks.length) requestAnimationFrame(frame); else draw(1e6);
  }
  requestAnimationFrame(frame);
})();

/* ---------- Start ---------- */

$('console').hidden = false;
if (mouse.matches) input.focus({ preventScroll: true });
rain.start().then(() => {
  setRain(!calm());
  // lordsonly.fans/#trax shows the app straight away
  const app = apps.find((a) => a.querySelector('.name').hash === location.hash.toLowerCase());
  if (app) show(app);
});
