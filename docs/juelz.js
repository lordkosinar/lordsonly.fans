'use strict';

/*
  Uptown cruise: the minigame behind the command "game juelz".
  A white four-door with coach doors rolls through Harlem in the evening, the driver has a leg out of the window.
  Three lanes: give way to the ladies, take the paper bags and the jewelry. Red and blue light comes from behind,
  but there is never a police car. site.js loads this file when the game is started for the first time.

  Everything is drawn pixel by pixel into a small picture, like the swords on the front page.
  We look at the left side of the car, so it drives to the left and the street moves to the right.
*/
window.uptownCruise = (() => {
  const BPM = 81.26;                // of juelz.mp3
  const FIRST_BEAT = 0.055;         // seconds from the start of the file
  const LENGTH = 119;               // seconds of the ride, the length of the beat
  const MUSIC = 0.34;               // the beat stays in the background
  const CAR = 132;                  // pixels
  const TILE = 1428;                // the street repeats after so many pixels

  const VALUES = { bag: 250, ring: 500, watch: 750, chain: 1000 };
  // [how many things in a row, by how much their value is multiplied]
  const CHAINS = [[0, 1], [10, 2], [20, 3], [35, 4]];
  const timesAt = (streak) => CHAINS.filter(([from]) => streak >= from).pop()[1];

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  // The same number for the same input, so that the picture does not flicker.
  const chance = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

  /* ---------- Colors ---------- */

  const pack = (hex) => (255 << 24 | parseInt(hex.slice(4, 6), 16) << 16 | parseInt(hex.slice(2, 4), 16) << 8 | parseInt(hex.slice(0, 2), 16)) >>> 0;
  const ramp = (text) => text.split(' ').map(pack);
  const C = {
    white: ramp('6d6788 9a94ae c4bfcd e2dedf f6f1ea ffffff'),
    chrome: ramp('2b2a3d 6b6d86 a9adc0 e4e8f2 ffffff'),
    gold: ramp('7a4a10 c98a1c ffcf3f fff3a8'),
    ice: ramp('5fa8d8 a9e4ff e6faff ffffff'),
    paper: ramp('5b3a1e 85592f ab7a45 cb9b62'),
    jeans: ramp('1f2f57 33508a 4f74b4 7c9fd6'),
    hoodie: ramp('2a2d38 434857 636a7c 858da0'),
    cap: ramp('10183a 1d2b63 30459a'),
    skin: ramp('2f1a14 4d2b1e 6d402c 8b573c'),
    road: ramp('14121d 1b1926 232131 2c2a3d 38364b'),
    walk: ramp('2a2636 393446 4a4458 5c556b'),
    hedge: ramp('07130f 0d2219 153325 204a31'),
    sky: ramp('0b0a24 15113a 261a52 412563 6a3268 9c4562 cc6a58'),
    warm: ramp('8a4a1c d98a34 ffc766 ffeebb'),
    black: pack('0a0912'), dark: pack('171322'), pure: pack('ffffff'), red: pack('ff4a55'), green: pack('39ff7a'), pink: pack('ff7fc0'),
    tan: ramp('7d6a52 b39d7c dccaa5'),
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  // A color between two steps of a ramp becomes a pattern of both.
  const shade = (colors, level, x, y) => colors[clamp(Math.floor(level * (colors.length - 1) + bayer(x, y) * 0.9), 0, colors.length - 1)];
  function blend(under, over, t) {
    const part = (s) => { const a = under >>> s & 255; return Math.round(a + ((over >>> s & 255) - a) * t) << s; };
    return (255 << 24 | part(16) | part(8) | part(0)) >>> 0;
  }

  /* ---------- A picture made of pixels ---------- */

  class Pic {
    constructor(w, h, data) { this.w = w; this.h = h; this.data = data || new Uint32Array(w * h); }

    dot(x, y, color) {
      x = Math.round(x); y = Math.round(y);
      if (color && x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = color;
    }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.data[y * this.w + x] : 0; }
    // fill is a color, or a function that gives the color of a pixel (0 leaves it as it is)
    area(x1, y1, x2, y2, fill) {
      const of = typeof fill === 'function' ? fill : () => fill;
      for (let y = Math.max(0, Math.floor(y1)); y < Math.min(this.h, y2); y++) {
        for (let x = Math.max(0, Math.floor(x1)); x < Math.min(this.w, x2); x++) {
          const color = of(x, y);
          if (color) this.data[y * this.w + x] = color;
        }
      }
    }
    rect(x, y, w, h, fill) { this.area(Math.round(x), Math.round(y), Math.round(x) + w, Math.round(y) + h, fill); }
    poly(points, fill) {
      const of = typeof fill === 'function' ? fill : () => fill;
      const xs = points.map((p) => p[0]);
      const ys = points.map((p) => p[1]);
      this.area(Math.min(...xs), Math.min(...ys), Math.ceil(Math.max(...xs)) + 1, Math.ceil(Math.max(...ys)) + 1, (x, y) => (inside(points, x + 0.5, y + 0.5) ? of(x, y) : 0));
    }
    // A round part from one place to another, lit from the upper left
    limb(ax, ay, bx, by, ra, rb, colors, light = 0.55) {
      const r = Math.max(ra, rb) + 1;
      const length = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
      this.area(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, (x, y) => {
        const px = x + 0.5; const py = y + 0.5;
        const t = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / length);
        const dx = px - mix(ax, bx, t); const dy = py - mix(ay, by, t);
        const rr = mix(ra, rb, t);
        if (dx * dx + dy * dy > rr * rr) return 0;
        return Array.isArray(colors) ? shade(colors, light - (dx * 0.6 + dy * 0.8) / rr * 0.4, x, y) : colors;
      });
    }
    blob(x, y, rx, ry, colors, light = 0.55) {
      this.area(x - rx - 1, y - ry - 1, x + rx + 1, y + ry + 1, (px, py) => {
        const dx = (px + 0.5 - x) / rx; const dy = (py + 0.5 - y) / ry;
        if (dx * dx + dy * dy > 1) return 0;
        return Array.isArray(colors) ? shade(colors, light - (dx * 0.6 + dy * 0.8) * 0.4, px, py) : colors;
      });
    }
    put(pic, x, y) {
      x = Math.round(x); y = Math.round(y);
      for (let j = Math.max(0, -y); j < pic.h && y + j < this.h; j++) {
        for (let i = Math.max(0, -x); i < pic.w && x + i < this.w; i++) {
          const color = pic.data[j * pic.w + i];
          if (color) this.data[(y + j) * this.w + x + i] = color;
        }
      }
    }
    tint(x, y, color, t) {
      x = Math.round(x); y = Math.round(y);
      if (x >= 0 && y >= 0 && x < this.w && y < this.h) { const i = y * this.w + x; if (this.data[i]) this.data[i] = blend(this.data[i], color, t); }
    }
    // Soft light in a circle, in steps, so that it stays a drawing
    glow(x, y, rx, ry, color, power) {
      for (let j = Math.floor(y - ry); j <= y + ry; j++) {
        for (let i = Math.floor(x - rx); i <= x + rx; i++) {
          const d = 1 - Math.hypot((i - x) / rx, (j - y) / ry);
          if (d <= 0) continue;
          const t = Math.floor(d * 4 + bayer(i, j)) / 4 * power;
          if (t > 0) this.tint(i, j, color, t);
        }
      }
    }
    outline(color) {
      const from = this.data.slice();
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          const i = y * this.w + x;
          if (!from[i] && ((x && from[i - 1]) || (x < this.w - 1 && from[i + 1]) || (y && from[i - this.w]) || (y < this.h - 1 && from[i + this.w]))) this.data[i] = color;
        }
      }
      return this;
    }
    write(text, x, y, color, size = 1) {
      for (const sign of text) {
        const rows = FONT[sign];
        if (!rows) { x += 3 * size; continue; }
        const w = rows[0].length;
        rows.forEach((row, j) => { for (let i = 0; i < w; i++) if (row[i] === '1') this.rect(x + i * size, y + j * size, size, size, color); });
        x += (w + 1) * size;
      }
    }
  }
  function inside(points, x, y) {
    let is = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[i]; const [bx, by] = points[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) is = !is;
    }
    return is;
  }

  const FONT = {};
  ('A 010 101 111 101 101|B 110 101 110 101 110|C 011 100 100 100 011|D 110 101 101 101 110|E 111 100 110 100 111|F 111 100 110 100 100|'
  + 'G 011 100 101 101 011|H 101 101 111 101 101|I 1 1 1 1 1|J 001 001 001 101 010|K 101 101 110 101 101|L 100 100 100 100 111|M 10001 11011 10101 10001 10001|'
  + 'N 1001 1101 1011 1001 1001|O 010 101 101 101 010|P 110 101 110 100 100|Q 010 101 101 111 011|R 110 101 110 101 101|S 011 100 010 001 110|T 111 010 010 010 010|'
  + 'U 101 101 101 101 111|V 101 101 101 101 010|W 10001 10001 10101 11011 10001|X 101 101 010 101 101|Y 101 101 010 010 010|Z 111 001 010 100 111|'
  + '0 111 101 101 101 111|1 01 11 01 01 01|2 110 001 010 100 111|3 110 001 010 001 110|4 101 101 111 001 001|5 111 100 110 001 110|6 011 100 111 101 111|'
  + '7 111 001 010 010 010|8 111 101 111 101 111|9 111 101 111 001 110|$ 011 110 011 110 010|+ 000 010 111 010 000|! 1 1 1 0 1|, 0 0 0 1 1|. 0 0 0 0 1|- 00 00 11 00 00')
    .split('|').forEach((s) => { const [sign, ...rows] = s.split(' '); FONT[sign] = rows; });
  const wide = (text, size = 1) => [...text].reduce((w, s) => w + (FONT[s] ? FONT[s][0].length + 1 : 3) * size, -size);

  /* ---------- The car ---------- */

  // Seen from its left side, the front is on the left. The ground is 46 pixels under the top of the picture.
  const FRONT_WHEEL = [25, 35];
  const REAR_WHEEL = [105, 35];
  const TIRE = 11;
  const BODY = [[3, 21], [4, 18.6], [9, 17.6], [24, 16.8], [48, 16.4], [52, 12], [57, 7], [60, 5.2], [66, 4.2], [76, 3.8], [88, 4.2], [97, 5.8], [104, 9], [110, 13.6], [114, 16],
    [123, 17.6], [129, 20], [131, 23], [131, 34], [129, 38], [118, 39.5], [94, 40], [36, 40], [14, 39.5], [4, 38], [2, 34]];
  const FRONT_WINDOW = [[52, 17], [55.5, 12.6], [60, 7.8], [64, 6.6], [73, 6.2], [73, 17]];
  const REAR_WINDOW = [[77, 6.2], [86, 6.6], [92, 7.8], [95, 17], [77, 17]];
  const SMALL_WINDOW = [[95, 8.8], [98, 10.4], [102, 17], [97, 17]];
  const DOORS = [[47, 74, 47], [76, 102, 102]];   // from, to, hinge: the rear one opens against the front one
  const inDoor = (x, y, [from, to]) => x >= from && x <= to && y >= 5 && y <= 37 && (x > 59 || y > 17 - (x - 48) * 1.05) && (x < 94 || y > 6 + (x - 94) * 1.3);

  function makeBody() {
    const p = new Pic(134, 48);
    p.poly(BODY, (x, y) => {
      let level = y < 17 ? 0.95 - (y - 4) * 0.012 : y < 21 ? 1 : 0.9 - (y - 21) * 0.027;
      if (y >= 27 && y <= 28) level -= 0.1;          // a fold along the side
      if (y > 35) level -= 0.14;
      level -= Math.max(0, x - 100) * 0.004;
      return shade(C.white, level, x, y);
    });
    // Windows. The front one is open, the driver is drawn behind it.
    const glass = (x, y) => ((x + y * 0.8) % 17 < 2 ? pack('363a5c') : y > 14 ? pack('1a1a2c') : pack('262842'));
    p.poly(REAR_WINDOW, glass);
    p.poly(SMALL_WINDOW, glass);
    p.blob(88, 14.4, 2.4, 2.8, C.tan, 0.3);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (inside(FRONT_WINDOW, x + 0.5, y + 0.5)) p.data[y * p.w + x] = 0;
    // Chrome around the windows and along the belt
    for (let x = 49; x <= 104; x++) p.dot(x, 17, C.chrome[x % 9 < 3 ? 4 : 3]);
    [[51, 16], [55, 11], [59, 6.8], [64, 5.4], [74, 4.9], [87, 5.4], [94, 6.9], [99, 9.8], [103.5, 16.4]].reduce((a, b) => { p.limb(a[0], a[1], b[0], b[1], 0.55, 0.55, C.chrome[2]); return b; });
    // Gaps of the doors. The handles sit side by side, the doors open like a cupboard.
    const gap = C.white[0];
    p.area(47, 18, 48, 38, gap); p.area(75, 6, 76, 38, gap); p.area(102, 18, 103, 25, gap);
    p.area(48, 37, 100, 38, gap);
    for (const x of [67, 77]) { p.area(x, 20, x + 7, 21, C.chrome[4]); p.area(x, 21, x + 7, 22, C.chrome[0]); }
    p.area(37, 38, 92, 39, C.chrome[2]);
    // Hood line, tall grille, lamps, bumpers
    p.area(8, 20, 46, 21, C.white[2]);
    p.area(1, 19, 6, 35, (x, y) => (y === 19 ? C.chrome[4] : x === 1 || x === 5 ? C.chrome[3] : C.chrome[y % 2 ? 1 : 2]));
    p.area(7, 23, 13, 27, (x, y) => (y === 23 || x === 12 ? C.chrome[2] : C.warm[3]));
    p.blob(9.5, 31.5, 1.9, 1.9, C.warm[2]);
    p.area(1, 36, 13, 38, (x, y) => C.chrome[y === 36 ? 4 : 2]);
    p.area(118, 36, 132, 38, (x, y) => C.chrome[y === 36 ? 3 : 1]);
    p.area(128, 23, 131, 31, (x, y) => (y === 23 ? C.chrome[3] : y < 29 ? C.red : pack('ffb060')));
    // A little crown on the hood
    p.area(5, 16, 10, 18, C.gold[2]); p.dot(5, 15, C.gold[3]); p.dot(7, 14, C.gold[3]); p.dot(9, 15, C.gold[3]);
    // A crown on the front fender
    p.dot(41, 25, C.gold[1]); p.dot(43, 25, C.gold[1]); p.dot(45, 25, C.gold[1]); p.area(41, 26, 46, 27, C.gold[1]);
    // Wheel arches
    for (const [x, y] of [FRONT_WHEEL, REAR_WHEEL]) p.blob(x, y, TIRE + 1.8, TIRE + 1.8, C.black);
    p.area(0, 41, 134, 48, 0);
    for (let y = 41; y < 48; y++) for (let x = 0; x < 134; x++) p.data[y * 134 + x] = 0;
    return p;
  }

  function wheel(to, x, y, turn) {
    to.area(x - 12, y - 12, x + 12, y + 12, (px, py) => {
      const dx = px + 0.5 - x; const dy = py + 0.5 - y;
      const r = Math.hypot(dx, dy);
      if (r > TIRE) return 0;
      if (r > 9) return dy < -4 && r > 10 ? pack('3a374a') : C.black;
      if (r > 7.9) return C.chrome[dx + dy < 0 ? 4 : 2];
      if (r < 1.8) return r < 0.9 ? C.gold[2] : C.chrome[4];
      const spoke = Math.abs(Math.sin((Math.atan2(dy, dx) - turn) * 2.5));
      const light = 3 - (dx + dy > 3 ? 1 : 0);
      return spoke > 0.86 - r * 0.02 ? C.chrome[light + 1] : spoke > 0.6 ? C.chrome[light - 1] : C.dark;
    });
  }

  // The driver leans back, the head goes with the beat.
  function driver(to, X, Y, nod, open) {
    to.poly([[X + 47, Y + 38], [X + 48, Y + 17], [X + 59, Y + 6], [X + 93, Y + 6], [X + 102, Y + 17], [X + 102, Y + 38]], (x, y) => (y > Y + 30 ? C.dark : pack('221b2b')));
    if (open) {
      // Seats, only seen with the doors open
      for (const s of [70, 92]) {
        to.limb(X + s, Y + 31, X + s + 4, Y + 15, 3.4, 2.6, C.tan, 0.6);
        to.limb(X + s - 11, Y + 32, X + s, Y + 32, 2.8, 3, C.tan, 0.6);
      }
      to.limb(X + 57, Y + 29, X + 68, Y + 30, 2.8, 3.2, C.jeans);
    }
    to.limb(X + 73, Y + 12, X + 74, Y + 20, 2.6, 3, C.tan, 0.35);
    to.limb(X + 67, Y + 19, X + 69, Y + 26, 4.6, 5, C.hoodie, 0.5);
    // Steering wheel and the hand on top of it
    to.limb(X + 55, Y + 19, X + 57.5, Y + 13.5, 0.8, 0.8, C.chrome[1]);
    to.limb(X + 65, Y + 18, X + 58, Y + 15, 1.7, 1.4, C.hoodie, 0.6);
    to.blob(X + 57.6, Y + 14.4, 1.5, 1.4, C.skin, 0.9);
    const hx = X + 68 + nod * 0.4; const hy = Y + 10.6 + nod * 0.8;
    to.blob(hx, hy, 3.9, 4.6, C.skin, 0.95);
    to.area(hx - 5, hy - 4.4, hx + 4, hy - 1, (x, y) => (y < hy - 2 ? (x > hx - 3.6 ? shade(C.cap, 0.8 - (x - hx) * 0.1, x, y) : 0) : C.cap[0]));
    to.area(hx - 4, hy - 1, hx + 1, hy + 0.6, C.black);
    to.dot(hx - 3, hy - 1, C.ice[2]);
    to.area(hx - 3, hy + 2, hx + 1, hy + 3, C.skin[0]);
    for (let i = 0; i < 5; i++) to.dot(X + 64 + i, Y + 17.4 + (i % 4 ? 0.8 : 0) + nod * 0.4, C.gold[i % 2 ? 3 : 2]);
  }

  // The left leg out of the window, the shoe over the hood
  function leg(to, X, Y, out, nod) {
    if (out <= 0) return;
    const away = (1 - out) * 19;
    const ax = X + 42 + away; const ay = Y + 12.6 + nod * 0.5 + (1 - out) * 5;
    if (out > 0.35) {
      // A white high-top, the sole looks forward: heel down, toe up
      const tip = -nod * 0.9;
      const heel = [ax - 1, ay + 2.6]; const toe = [ax - 6.4 + tip, ay - 9.6];
      to.limb(heel[0] - 1.8, heel[1], toe[0] - 1.2, toe[1], 2.6, 2.2, C.dark);
      to.limb(heel[0] - 1.1, heel[1], toe[0] - 0.5, toe[1], 2.6, 2.1, C.chrome[2]);
      to.limb(heel[0] + 0.8, heel[1] - 0.4, toe[0] + 1.4, toe[1] + 0.4, 2.9, 2, [C.white[4], C.white[5]], 0.8);
      to.limb(heel[0] + 1.6, heel[1] - 2, heel[0] + 3.6, heel[1] - 2.6, 3, 2.8, [C.white[3], C.white[5]], 0.7);
      to.limb(toe[0] + 2.6, toe[1] + 2.4, heel[0] + 1, heel[1] - 5.4, 0.8, 0.9, C.jeans[1]);
      to.limb(heel[0] - 0.4, heel[1] - 0.6, heel[0] + 1.8, heel[1] - 1.4, 0.8, 0.8, C.jeans[1]);
    }
    to.limb(X + 62, Y + 18.6, ax + 6.4, ay + 1.4, 2.5, 3.2, C.jeans, 0.6);
    to.limb(ax + 4.6, ay - 1.8, ax + 5, ay + 3.4, 1.1, 1.1, C.jeans[3]);
    for (const f of [9, 13, 16]) to.limb(ax + f, ay, ax + f - 1.4, ay + 3 + f * 0.1, 0.6, 0.6, C.jeans[0]);
  }

  let body = null;
  // open: 0 closed doors, 1 both open; out: how much of the leg is out
  function car(to, X, Y, { turn = 0, nod = 0, open = 0, out = 1, shine = -99 }) {
    body = body || makeBody();
    X = Math.round(X); Y = Math.round(Y);
    driver(to, X, Y, nod, open > 0);
    for (let y = 0; y < body.h; y++) {
      for (let x = 0; x < body.w; x++) {
        let color = body.data[y * body.w + x];
        if (!color || (open > 0 && DOORS.some((d) => inDoor(x, y, d)))) continue;
        // Street lamps run over the paint
        const s = x - shine + (y - 20) * 0.6;
        if (s > 0 && s < 9 && y < 36 && (color === C.white[3] || color === C.white[4] || color === C.white[2])) color = s > 2 && s < 6 ? C.white[5] : blend(color, C.warm[3], 0.5);
        to.dot(X + x, Y + y, color);
      }
    }
    if (open > 0) {
      // An open door is seen nearly from its edge: its columns move closer to the hinge.
      for (const d of DOORS) {
        const width = 1 - open * 0.62;
        const [from, to2, hinge] = d;
        const size = (to2 - from) * width;
        for (let i = 0; i <= size; i++) {
          const x = Math.round(hinge === from ? from + i / width : to2 - i / width);
          for (let y = 5; y <= 37; y++) {
            if (!inDoor(x, y, d)) continue;
            const color = body.get(x, y);
            if (color) to.dot(X + (hinge === from ? from + i : to2 - i), Y + y + Math.round(open * i / size * 1.4), hinge === from ? color : blend(color, C.white[1], 0.3 * open));
          }
        }
      }
    }
    leg(to, X, Y, out, nod);
    wheel(to, X + FRONT_WHEEL[0], Y + FRONT_WHEEL[1], turn);
    wheel(to, X + REAR_WHEEL[0], Y + REAR_WHEEL[1], turn + 0.5);
  }

  /* ---------- Ladies, bags and jewelry ---------- */

  const LADIES = [
    { skin: 'a5653f c98a5c e8b184', hair: '1a1016 35202a 5b3540', dress: '7d0f2a c81e3f ff4d62 ff9aa0', style: 'long' },
    { skin: '5e3524 87523a ad7350', hair: '140c12 2c1b22 4a2d33', dress: 'a86a10 e8a420 ffd257 fff0a8', style: 'afro' },
    { skin: '7a4a31 a56b48 cc9067', hair: '1c1014 3a2026 6b3b36', dress: '0a5a4c 11907a 2fd0a8 a4f7d8', style: 'braids' },
    { skin: 'c08a66 e2b48e f7d5b5', hair: '8a5a1e c98f36 f0c86a', dress: '4a1c86 7634c8 aa66f2 d9b0ff', style: 'long' },
    { skin: '6b3f2a 96603f bf8259', hair: '170d14 301c26 503040', dress: '8b8398 c9c2d2 efeaf2 ffffff', style: 'bob' },
  ].map((l) => ({ ...l, skin: ramp(l.skin), hair: ramp(l.hair), dress: ramp(l.dress) }));

  // One lady in one of four steps, feet at 17, 47
  function lady({ skin, hair, dress, style }, step) {
    const p = new Pic(34, 49);
    const swing = [1, 0, -1, 0][step];
    const hip = 17 + swing * 0.8;
    const y0 = step % 2 ? 0 : 0.6;
    if (style === 'long') p.limb(17, 9 + y0, 17 - swing * 0.6, 19 + y0, 5, 4, hair, 0.35);
    if (style === 'braids') for (const s of [-1, 1]) p.limb(17 + s * 3, 9 + y0, 17 + s * 4.6 - swing, 22 + y0, 1.6, 1.2, hair, 0.5);
    // Legs and heels
    for (const s of [-1, 1]) {
      const fx = 17 + s * 1.6 + swing * s * 2.2; const lift = s === swing ? 1.6 : 0;
      p.limb(hip + s * 1.9, 29, fx, 36 - lift, 2.4, 1.8, skin, s < 0 ? 0.7 : 0.5);
      p.limb(fx, 36 - lift, fx + s * 0.3, 44 - lift, 1.8, 1.1, skin, s < 0 ? 0.7 : 0.5);
      p.area(fx - 1.5, 44 - lift, fx + 2, 46 - lift, dress[1]);
      p.dot(fx + (s < 0 ? 1 : -1), 46 - lift, dress[0]);
    }
    // Dress: shoulders, waist, hips, hem
    p.poly([[12.8, 16.5], [21.2, 16.5], [20.4, 20.5], [19.8 + swing * 0.3, 23.5], [hip + 5, 28], [hip + 5.4, 34], [hip - 5.4, 34], [hip - 5, 28], [14.2 + swing * 0.3, 23.5], [13.6, 20.5]],
      (x, y) => shade(dress, 0.85 - (x - 12) * 0.05 - Math.max(0, y - 26) * 0.03 + ((x + y * 2) % 11 === 0 ? 0.35 : 0), x, y));
    p.limb(14, 17, 20, 17, 1.5, 1.5, skin, 0.7);
    p.limb(17, 13, 17, 17, 1.5, 1.6, skin, 0.35);
    p.dot(15, 17, C.gold[2]); p.dot(16, 18, C.gold[3]); p.dot(17, 18, C.gold[2]); p.dot(18, 17, C.gold[2]);
    // One hand on the hip, the other one with a purse
    p.limb(13, 17.5, 8.8, 22.5, 1.5, 1.2, skin, 0.7); p.limb(8.8, 22.5, 12.6, 26.5, 1.2, 1.1, skin, 0.6);
    p.limb(21, 17.5, 23.6, 23, 1.5, 1.2, skin, 0.6); p.limb(23.6, 23, 24.6 + swing * 0.8, 28, 1.2, 1.1, skin, 0.5);
    p.area(22.4 + swing * 0.8, 30, 28 + swing * 0.8, 34, (x, y) => (y === 30 ? C.gold[2] : dress[1]));
    // Head
    if (style === 'afro') p.blob(17, 7.4 + y0, 7.4, 6.8, hair, 0.55);
    else p.blob(17, 8 + y0, 5, 5.4, hair, 0.6);
    p.blob(17, 9.8 + y0, 3.5, 4, skin, 0.85);
    if (style === 'afro') p.area(13, 5 + y0, 21, 7 + y0, hair[1]);
    else if (style === 'bob') { p.area(13, 4 + y0, 21, 7.4 + y0, hair[1]); p.area(12, 6, 14, 14, hair[1]); p.area(20, 6, 22, 14, hair[0]); } else p.poly([[13, 9], [13.4, 4.6], [21, 4.6], [21.2, 9], [18, 6.4]], hair[1]);
    p.dot(15, 9 + y0, C.black); p.dot(18, 9 + y0, C.black);
    p.dot(14, 8 + y0, hair[0]); p.dot(19, 8 + y0, hair[0]);
    p.area(16, 12 + y0, 18, 13 + y0, pack('e0304e'));
    p.dot(13, 12 + y0, C.gold[3]); p.dot(20, 12 + y0, C.gold[3]);
    return p.outline(C.black);
  }

  const THINGS = {
    bag() {
      const p = new Pic(20, 26);
      const saw = (x) => (x % 2 ? 0 : 1);
      // The back of the open bag, the white powder in it, then the front
      p.area(4, 2, 18, 12, (x, y) => (y >= 2 + saw(x) ? C.paper[y < 4 ? 1 : 0] : 0));
      p.poly([[4, 11], [5.4, 7.6], [8.4, 6], [12, 5.6], [15, 7], [17, 11]], (x, y) => (x > 13 || (x + y) % 5 === 0 ? C.white[4] : C.white[5]));
      p.area(2, 9, 18, 26, (x, y) => {
        if (y < 9 + saw(x)) return 0;
        if (x >= 14) return C.paper[x === 14 || Math.abs((y - 10) * 0.5 - (x - 14)) < 0.6 ? 0 : 1];       // the folded side
        const crease = Math.abs(x - 5 - (y - 12) * 0.4) < 0.5 || Math.abs(x - 11 + (y - 14) * 0.5) < 0.5;
        return C.paper[crease ? 1 : y < 11 || x === 2 ? 3 : 2];
      });
      p.area(6, 11, 8, 12, C.white[5]); p.dot(10, 12, C.white[5]); p.dot(7, 13, C.white[4]);
      return p;
    },
    chain() {
      const p = new Pic(20, 24);
      for (let a = -0.25; a < Math.PI + 0.26; a += 0.21) p.blob(10 + Math.cos(a) * 7.2, 4 + Math.sin(a) * 9.4, 1.5, 1.5, C.gold, Math.round(a / 0.21) % 2 ? 0.9 : 0.5);
      p.poly([[5, 13], [7.4, 15], [10, 11.6], [12.6, 15], [15, 13], [14, 21], [6, 21]], (x, y) => shade(C.ice, (x + y) % 3 ? 0.9 : 0.4, x, y));
      p.area(6, 20, 14, 21, C.gold[2]);
      return p;
    },
    ring() {
      const p = new Pic(20, 24);
      p.area(2, 8, 18, 23, (x, y) => { const r = Math.hypot(x + 0.5 - 10, y + 0.5 - 16); return r < 6.4 && r > 4 ? shade(C.gold, 0.7 - (x - 10) * 0.05 - (y - 16) * 0.05, x, y) : 0; });
      p.poly([[4, 5], [7, 2], [13, 2], [16, 5], [10, 12]], (x, y) => (y < 5 ? C.ice[x % 3 ? 3 : 1] : shade(C.ice, 0.8 - (x - 7) * 0.07 + (x === 10 ? 0.3 : 0), x, y)));
      return p;
    },
    watch() {
      const p = new Pic(20, 24);
      p.area(7, 1, 13, 23, (x, y) => (y % 3 === 0 ? C.gold[0] : C.gold[x === 8 ? 3 : x > 11 ? 1 : 2]));
      p.blob(10, 12, 6.4, 6.4, C.gold, 0.6);
      p.area(3, 5, 17, 19, (x, y) => { const r = Math.hypot(x + 0.5 - 10, y + 0.5 - 12); return r < 5.6 && r > 4 ? C.ice[(x + y) % 2 ? 3 : 1] : r <= 4 ? pack('14305c') : 0; });
      p.area(10, 9, 11, 13, C.pure); p.area(10, 12, 13, 13, C.pure);
      return p;
    },
  };

  let sprites = null;
  function makeSprites() {
    sprites = { ladies: LADIES.map((l) => [0, 1, 2, 3].map((s) => lady(l, s))) };
    for (const [name, make] of Object.entries(THINGS)) sprites[name] = make().outline(name === 'bag' ? pack('2e1a0c') : pack('6a3c08'));
  }

  /* ---------- Harlem in the evening ---------- */

  const BRICKS = ['1f1220 3b1f2c 5a2f35 774340', '1d1524 372536 54394a 73505a', '22161e 47291f 6b4029 8d5a38', '161527 28284a 3c3f66 565b86', '20131d 422028 662f34 8a453f'].map(ramp);
  const SHOPS = [
    ['TRAX RECORDS', 'f2c14e'], ['SOUL FOOD', 'ff6a3d'], ['IGAINZ GYM', '10d99a'], ['BARBER', '5ad1ff'], ['LORDS ONLY', '39ff7a'], ['PAWN', 'ffd23f'],
    ['KODIFI TV', 'ff7a55'], ['JAZZ CLUB', 'ff5fae'], ['DELI', 'ffe27a'], ['WIGS', 'd48bff'], ['LAUNDRY', '7fe3ff'], ['CHICKEN', 'ff8a2b'], ['BEAUTY', 'ff7fc0'], ['HATS', 'e8ffee'],
  ].map(([name, color]) => [name, pack(color)]);

  // The far side of the street: houses, shops, lamps, the sidewalk. High is the room above the road.
  function makeStreet(high) {
    const p = new Pic(TILE, high);
    const ground = high - 13;
    const floor = 23;
    const most = clamp(Math.floor((high * 0.86 - 44) / floor), 1, 7);
    let x = 0;
    for (let n = 0; x < TILE; n++) {
      let w = 58 + Math.floor(chance(n) * 30);
      if (TILE - x - w < 58) w = TILE - x;
      const colors = BRICKS[Math.floor(chance(n + 40) * BRICKS.length)];
      const floors = clamp(Math.round(most * (0.35 + chance(n + 80) * 0.75)), 1, most);
      const top = ground - 31 - floors * floor;
      p.area(x, top, x + w, ground, (px, py) => {
        const i = px - x;
        const seam = py % 4 === 0 || (i + (py >> 2) * 3) % 7 === 0;
        return shade(colors, (i < 1 || i > w - 2 ? 0.05 : 0.46) - (seam ? 0.16 : 0) + (py - top) / high * 0.14, px, py);
      });
      // Cornice
      p.area(x - 1, top - 3, x + w + 1, top + 1, (px, py) => colors[py === top - 3 ? 3 : px % 5 < 2 && py === top ? 0 : 2]);
      // Windows
      const across = Math.floor((w - 8) / 15);
      const start = x + Math.round((w - across * 15 + 6) / 2);
      for (let f = 0; f < floors; f++) {
        for (let i = 0; i < across; i++) {
          const wx = start + i * 15; const wy = top + 6 + f * floor;
          const luck = chance(n * 31 + f * 7 + i * 3 + 200);
          const light = luck > 0.52 ? (luck > 0.93 ? ramp('3a2a78 6a4fc4 a690ff') : C.warm) : null;
          p.area(wx - 1, wy - 2, wx + 10, wy + 15, colors[0]);
          p.area(wx - 1, wy - 2, wx + 10, wy - 1, colors[3]);
          p.area(wx - 2, wy + 14, wx + 11, wy + 15, colors[3]);
          p.area(wx, wy, wx + 9, wy + 13, (px, py) => (py === wy + 6 || px === wx + 4 ? colors[0]
            : light ? shade(light, 0.35 + (py - wy) * 0.03 + (py - wy < 4 && luck < 0.7 ? -0.3 : 0), px, py) : shade(ramp('10122a 1b2044 2e3768'), 0.6 - (px - wx + py - wy) * 0.05, px, py)));
          // Somebody looks out
          if (light && luck > 0.7 && luck < 0.76) { p.blob(wx + 6, wy + 7, 1.8, 2, C.black); p.area(wx + 3, wy + 9, wx + 9, wy + 13, C.black); }
        }
      }
      // Fire escape
      if (chance(n + 120) > 0.45 && floors > 1) {
        const ex = start + 15 * Math.floor(across / 2) - 5; const iron = C.black;
        for (let f = 0; f < floors; f++) {
          const ey = top + 6 + f * floor + 14;
          p.area(ex, ey, ex + 26, ey + 1, iron); p.area(ex, ey - 6, ex + 26, ey - 5, iron);
          for (let i = 0; i <= 26; i += 3) p.area(ex + i, ey - 6, ex + i + 1, ey, iron);
          if (f) for (let i = 0; i < floor; i++) { const lx = ex + (f % 2 ? 4 + i * 0.7 : 21 - i * 0.7); p.dot(lx, ey - floor + i, iron); p.dot(lx + 2, ey - floor + i, iron); }
        }
      }
      // Ground floor: a shop, now and then the steps of a brownstone
      const base = ground - 31;
      if (n % 4 === 3) {
        p.area(x + 2, base + 1, x + w - 2, ground, (px, py) => shade(colors, 0.55 - (py % 6 === 0 ? 0.3 : 0), px, py));
        const d = x + Math.floor(w / 2);
        p.area(d - 7, base + 3, d + 7, ground - 9, colors[3]);
        p.area(d - 5, base + 5, d + 5, ground - 9, (px, py) => (py < base + 9 ? C.warm[2] : px === d ? C.black : pack('4a1d22')));
        for (let i = 0; i < 4; i++) p.area(d - 8 - i * 2, ground - 9 + i * 2.4, d + 8 + i * 2, ground - 9 + i * 2.4 + 3, (px, py) => (py === Math.floor(ground - 9 + i * 2.4) ? colors[3] : colors[2]));
        for (const s of [-1, 1]) p.limb(d + s * 8, ground - 14, d + s * 15, ground - 4, 0.6, 0.6, C.black);
        for (const s of [-1, 1]) { const wx = d + s * 20; if (wx - 6 > x + 1 && wx + 6 < x + w - 1) p.area(wx - 5, base + 7, wx + 5, base + 21, (px, py) => (px === wx || py === base + 13 ? colors[0] : C.warm[(px + py) % 5 ? 1 : 2])); }
        p.glow(d, base + 6, 13, 13, C.warm[2], 0.5);
      } else {
        const [name, color] = SHOPS[(n - Math.floor(n / 4)) % SHOPS.length];
        const dim = blend(color, C.black, 0.72);
        p.area(x + 1, base, x + w - 1, ground, C.dark);
        p.area(x + 3, base + 1, x + w - 3, base + 10, blend(color, C.black, 0.86));
        p.area(x + 3, base + 1, x + w - 3, base + 2, dim); p.area(x + 3, base + 9, x + w - 3, base + 10, dim);
        p.write(name, x + Math.round((w - wide(name)) / 2), base + 3, color);
        const awning = n % 2 === 0;
        if (awning) p.area(x + 2, base + 11, x + w - 2, base + 16, (px, py) => ((px >> 2) % 2 ? blend(color, C.black, 0.35) : C.white[py > base + 14 ? 1 : 2]));
        const doorX = x + (n % 3 ? w - 18 : 6);
        p.area(x + 4, base + (awning ? 17 : 12), x + w - 4, ground - 3, (px, py) => {
          if (px >= doorX && px < doorX + 12) return px === doorX || px === doorX + 11 ? C.dark : blend(shade(C.warm, 0.35, px, py), C.black, px === doorX + 9 && py > base + 20 && py < base + 24 ? 0 : 0.35);
          if (px === doorX - 1 || px === doorX + 12) return C.dark;
          return shade(C.warm, 0.95 - (py - base) * 0.022, px, py);
        });
        // Things in the window
        for (let sx = x + 7; sx < x + w - 8; sx += 6) {
          if (sx > doorX - 7 && sx < doorX + 13) continue;
          const tall = 3 + Math.floor(chance(sx + n) * 7);
          p.area(sx, ground - 3 - tall, sx + 4, ground - 3, chance(sx) > 0.6 ? dim : pack('5a2a1a'));
        }
        p.glow(x + w / 2, base + 5, w * 0.62, 15, color, 0.34);
      }
      x += w;
    }
    // Tall neon signs on the walls
    for (const [at, text, color] of [[150, 'HARLEM', pack('ff3f6e')], [640, 'LORDS', pack('39ff7a')], [1080, 'HOTEL', pack('5ad1ff')]]) {
      const h = text.length * 8 + 6; const y = ground - 36 - h;
      if (y < 4) continue;
      p.area(at, y, at + 13, y + h, (px, py) => (px === at || px === at + 12 || py === y || py === y + h - 1 ? color : C.black));
      [...text].forEach((s, i) => p.write(s, at + 6 - Math.floor(wide(s) / 2), y + 4 + i * 8, C.pure));
      p.glow(at + 6, y + h / 2, 24, h * 0.8, color, 0.42);
    }
    // Sidewalk and curb
    p.area(0, ground, TILE, high, (px, py) => (py >= high - 3 ? C.walk[py === high - 3 ? 3 : 0] : px % 24 === 0 ? C.walk[0] : shade(C.walk, 0.55 - (py - ground) * 0.03, px, py)));
    for (let i = 0; i < SHOPS.length + 5; i++) p.glow(35 + i * 76, ground + 4, 26, 7, C.warm[1], 0.35);
    // Lamps, hydrants, bins, street signs, trees
    for (let i = 0; i < 12; i++) {
      const lx = 40 + i * 119;
      const ly = Math.max(6, high - 74);
      p.area(lx, ly + 3, lx + 2, high - 4, pack('0f1a1a')); p.area(lx - 2, high - 8, lx + 4, high - 4, pack('0f1a1a'));
      p.area(lx - 9, ly + 1, lx + 2, ly + 3, pack('0f1a1a')); p.area(lx - 11, ly + 2, lx - 4, ly + 5, C.warm[3]);
      p.glow(lx - 7, ly + 5, 26, 22, C.warm[2], 0.55);
      const hx = lx + 34;
      if (i % 3 === 0) { p.area(hx, high - 13, hx + 5, high - 4, (px) => (px === hx ? pack('ff6a4a') : pack('b8261f'))); p.area(hx - 1, high - 10, hx + 6, high - 8, pack('d63a2c')); p.area(hx + 1, high - 15, hx + 4, high - 13, pack('b8261f')); }
      if (i % 3 === 1) { p.area(hx, high - 16, hx + 9, high - 4, (px) => (px % 2 ? pack('1c3a30') : pack('2c5a48'))); p.area(hx - 1, high - 17, hx + 10, high - 15, pack('3d7a62')); }
      if (i % 3 === 2) {
        p.limb(hx, high - 5, hx + 1, high - 40, 1.6, 1.2, pack('1d1218'));
        for (let k = 0; k < 7; k++) p.blob(hx + (chance(i * 9 + k) - 0.5) * 22, high - 46 + (chance(i * 9 + k + 50) - 0.5) * 18, 7, 6, C.hedge, 0.6);
      }
      if (i % 4 === 1) {
        const name = i % 8 === 1 ? 'W 125 ST' : 'LENOX AV';
        p.area(lx - 1, ly + 20, lx + 3 + wide(name), ly + 29, pack('0e6b3c')); p.write(name, lx + 1, ly + 22, C.pure);
      }
    }
    return p;
  }

  // The road with three lanes, the near sidewalk and the park fence. Wet asphalt mirrors the street.
  function makeRoad(street, lane, deep) {
    const p = new Pic(TILE, deep);
    const end = lane * 3;
    p.area(0, 0, TILE, end, (x, y) => {
      const n = chance(x * 0.37 + y * 57.3);
      let color = C.road[n > 0.965 ? 4 : n > 0.8 ? 3 : n > 0.25 ? 2 : 1];
      const mirrored = street.get(clamp(x + (y % 3 === 1 ? 1 : 0), 0, TILE - 1), street.h - 14 - Math.floor(y * 0.75));
      if (mirrored) {
        const bright = ((mirrored & 255) + (mirrored >>> 8 & 255) + (mirrored >>> 16 & 255)) / 765;
        const t = clamp(bright - 0.3) * 0.75 * (1 - y / end * 0.8) * (chance(Math.floor(x / 9) + (y >> 2) * 91) > 0.35 ? 1 : 0.45);
        color = blend(color, mirrored, Math.floor(t * 6 + bayer(x, y)) / 6);
      }
      return color;
    });
    for (const at of [1, 2]) p.area(0, at * lane - 1, TILE, at * lane + 1, (x, y) => (x % 34 < 19 && chance(x + y * 9) > 0.08 ? C.white[y === at * lane - 1 ? 3 : 2] : 0));
    p.area(0, 0, TILE, 2, C.black);
    p.area(0, end - 3, TILE, end - 2, pack('b98a2e'));
    // Manholes
    for (const [x, y] of [[210, 1.5], [700, 0.5], [1190, 2.5]]) {
      p.blob(x, y * lane, 11, 4, C.road[1]);
      p.area(x - 11, y * lane - 4, x + 11, y * lane + 4, (px, py) => { const r = Math.hypot((px + 0.5 - x) / 11, (py + 0.5 - y * lane) / 4); return r < 0.8 && (px + py) % 3 === 0 ? C.road[4] : r > 0.82 && r < 1 ? C.road[4] : 0; });
    }
    // Near sidewalk
    const walk = Math.min(22, deep - end);
    p.area(0, end, TILE, end + walk, (x, y) => (y < end + 3 ? C.walk[y === end ? 3 : 1] : (x + y) % 34 === 0 ? C.walk[0] : shade(C.walk, 0.32 - (y - end) * 0.012, x, y)));
    // Hedge and an iron fence, only where the screen is tall
    const park = end + walk;
    if (deep - park > 8) {
      p.area(0, park, TILE, deep, (x, y) => {
        const edge = park + 7 + Math.sin(x * 0.11) * 2 + chance(Math.floor(x / 4)) * 4;
        return y < edge ? C.walk[0] : shade(C.hedge, 0.75 - Math.min(0.4, (y - edge) * 0.007) + (chance(Math.floor(x / 2) * 13 + Math.floor(y / 2) * 71) - 0.5) * 0.5, x, y);
      });
      p.area(0, park, TILE, Math.min(deep, park + 44), (x, y) => {
        const i = x % 9; const j = y - park;
        if (j === 5 || j === 38) return C.black;
        return i === 0 ? pack('2b2a3d') : i === 1 || (i === 8 && j < 3 && j > 0) || (i === 2 && j < 3 && j > 0) ? C.black : 0;
      });
    }
    return p;
  }

  function makeFar(high) {
    const w = 714;
    const p = new Pic(w, high);
    for (let layer = 0; layer < 2; layer++) {
      let x = 0;
      for (let n = 0; x < w; n++) {
        let bw = 22 + Math.floor(chance(n + layer * 50) * 34);
        if (w - x - bw < 22) bw = w - x;
        const tall = Math.floor(high * (layer ? 0.42 : 0.55) + chance(n * 3 + layer * 9) * high * 0.3);
        const color = layer ? pack('1a1433') : pack('2a1b45');
        const top = high - tall;
        p.area(x, top, x + bw, high, color);
        for (let y = top + 4; y < high; y += 5) for (let i = 3; i < bw - 3; i += 4) if (chance(x + i * 7 + y * 13 + layer) > 0.72) p.area(x + i, y, x + i + 2, y + 2, layer ? pack('b8763a') : pack('7a4a52'));
        if (chance(n + layer * 20 + 7) > 0.6 && top > 16) {
          // Water tank on the roof
          const tx = x + Math.floor(bw / 2);
          p.area(tx - 5, top - 12, tx + 5, top - 4, color); p.poly([[tx - 6, top - 12], [tx, top - 17], [tx + 6, top - 12]], color);
          p.area(tx - 4, top - 4, tx - 3, top, color); p.area(tx + 3, top - 4, tx + 4, top, color);
        }
        x += bw;
      }
    }
    return p;
  }

  function makeSky(w, high) {
    const p = new Pic(w, high);
    p.area(0, 0, w, high, (x, y) => shade(C.sky, (y / high) ** 1.25, x, y));
    for (let i = 0; i < w * high / 700; i++) p.dot(chance(i) * w, chance(i + 500) * high * 0.6, i % 3 ? C.sky[4] : C.white[4]);
    const mx = Math.round(w * 0.24); const my = Math.round(Math.max(22, high * 0.13));
    p.glow(mx, my, 30, 30, pack('ffe9c0'), 0.3);
    p.blob(mx, my, 9, 9, ramp('d9b98c f3dcae fff6dc'), 0.75);
    p.blob(mx - 3, my + 2, 1.8, 1.6, pack('d9b98c')); p.blob(mx + 3, my - 3, 1.3, 1.3, pack('d9b98c'));
    return p;
  }

  /* ---------- The game ---------- */

  function text(root, id, className) {
    const p = document.createElement('p');
    p.id = id;
    if (className) p.className = className;
    root.appendChild(p);
    return p;
  }

  async function loadBeat(audio, music) {
    let bytes;
    if (music.startsWith('data:')) bytes = Uint8Array.from(atob(music.slice(music.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer;
    else {
      const answer = await fetch(music);
      if (!answer.ok) throw new Error('no music');
      bytes = await answer.arrayBuffer();
    }
    return new Promise((done, failed) => { const p = audio.decodeAudioData(bytes, done, failed); if (p) p.catch(failed); });
  }

  return function start({ audio, music = 'juelz.mp3', calm = false, letters = [], onReady, onEnd }) {
    const root = document.createElement('div');
    root.id = 'game';
    root.tabIndex = -1;
    root.setAttribute('role', 'application');
    root.setAttribute('aria-label', 'Uptown cruise. Up and down arrows change lanes, Escape ends the game.');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const fall = document.createElement('canvas');
    fall.id = 'game-fall';
    fall.setAttribute('aria-hidden', 'true');
    root.appendChild(canvas);
    root.appendChild(fall);
    const money = text(root, 'game-money');
    const chain = text(root, 'game-streak');
    const words = text(root, 'game-words');
    words.setAttribute('role', 'status');
    const close = document.createElement('button');
    close.id = 'game-close';
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'End the game');
    root.appendChild(close);
    document.documentElement.classList.add('playing');
    document.body.appendChild(root);
    const pen = canvas.getContext('2d');
    if (!sprites) makeSprites();

    let W; let H; let RY; let LANE; let carX; let scale;
    let image; let screen; let sky; let far; let street; let road; let glowRed; let glowBlue;

    function resize() {
      const dpr = devicePixelRatio || 1;
      const width = Math.max(1, Math.round(root.clientWidth * dpr));
      const height = Math.max(1, Math.round(root.clientHeight * dpr));
      const size = Math.max(1, Math.floor(Math.min(width / 288, height / 196)));
      const w = Math.ceil(width / size); const h = Math.ceil(height / size);
      if (w === W && h === H) return;
      [W, H] = [w, h];
      scale = size / dpr;
      canvas.width = W; canvas.height = H;
      canvas.style.width = `${W * scale}px`; canvas.style.height = `${H * scale}px`;
      const tall = H > W;
      LANE = tall ? 34 : clamp(Math.floor(H * 0.135), 26, 34);
      RY = tall ? Math.round(H * 0.62) : H - LANE * 3 - 15;
      carX = W - CAR - Math.round(clamp((W - 288) * 0.25, 5, 50));
      image = pen.createImageData(W, H);
      screen = new Pic(W, H, new Uint32Array(image.data.buffer));
      const high = Math.min(RY, 330);
      sky = makeSky(W, RY);
      far = makeFar(Math.min(RY, Math.round(high * 0.98)));
      street = makeStreet(high);
      road = makeRoad(street, LANE, H - RY);
      // How strong the light from behind is at every pixel, in 16 steps
      const light = (cx, cy) => {
        const map = new Uint8Array(W * H);
        for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
          const d = 1 - Math.hypot((cx - x) / (W * 1.02), (cy - y) / 230);
          map[i] = clamp(Math.floor(clamp(d) ** 1.5 * 15 + bayer(x, y)), 0, 15);
        }
        return map;
      };
      glowRed = light(W + 14, RY - 22);
      glowBlue = light(W + 14, RY + LANE * 2.2);
      if (state !== 'arriving') car1.y = laneY(car1.lane);
    }

    /* ----- What is on the road ----- */

    let state = 'arriving';         // arriving, intro, playing, paused, ending, over
    const laneY = (lane) => RY + LANE * (lane + 1) - 5;   // where the wheels stand
    const car1 = { lane: 1, from: 1, y: 0, change: 1, x: 0 };
    let things = [];
    let sparks = [];
    let floats = [];
    let time = 0;                   // seconds of the ride
    let phaseAt = 0;                // seconds in the intro or the ending
    let gone = 0;                   // pixels driven
    let speed = 0;
    let brake = 0;
    let safe = 0;                   // seconds in which nothing can happen after a mistake
    let nextGate = 120;
    let lastFree = 1;
    let moved = false;
    let whole = false;
    let wail = 1;                   // strength of the light from behind
    const score = { money: 0, bags: 0, bling: 0, streak: 0, best: 0, lives: 3 };

    const wanted = () => mix(92, 158, ease(time / 100));

    function gate() {
      const hard = clamp(time / 80);
      // One lane always stays free, next to the last free one, so that there is a way through.
      const free = clamp(lastFree + Math.floor(Math.random() * 3) - 1, 0, 2);
      lastFree = free;
      const others = [0, 1, 2].filter((l) => l !== free);
      const taken = Math.random() < 0.2 + hard * 0.55 ? others : [others[Math.floor(Math.random() * 2)]];
      for (const lane of taken) {
        const crossing = taken.length === 1 && time > 25 && Math.random() < 0.35;
        const to = crossing ? others.find((l) => l !== lane) : lane;
        things.push({ kind: 'lady', who: Math.floor(Math.random() * LADIES.length), lane, to: Math.abs(to - lane) === 1 ? to : lane, y: laneY(lane), x: -30 - Math.random() * 14, step: Math.random() * 4 });
      }
      const luck = Math.random();
      if (luck < 0.62) {
        const count = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) things.push({ kind: 'bag', lane: free, x: -30 - i * 27, y: laneY(free) });
      } else {
        const kind = ['ring', 'watch', 'chain'][Math.floor(Math.random() * 3)];
        things.push({ kind, lane: free, x: -34, y: laneY(free) });
      }
      // Something extra behind a lady, for those who dare to come back
      if (Math.random() < 0.45) {
        const lane = taken[0];
        things.push({ kind: Math.random() < 0.5 ? 'chain' : 'ring', lane, x: -30 - 104, y: laneY(lane) });
      }
      nextGate = mix(238, 214, hard) + Math.random() * 40;
    }

    function burst(x, y, count, colors, fast = 55) {
      if (calm) count = Math.ceil(count / 4);
      for (let i = 0; i < count; i++) {
        const way = Math.random() * Math.PI * 2; const v = fast * (0.3 + Math.random());
        sparks.push({ x, y, vx: Math.cos(way) * v, vy: Math.sin(way) * v - 30, age: 0, life: 0.3 + Math.random() * 0.5, colors });
      }
    }
    const float = (what, x, y, color, size = 1) => floats.push({ what, x, y, color, size, age: 0 });

    function status() {
      money.textContent = `$${score.money.toLocaleString('en-US')}`;
      const times = timesAt(score.streak);
      chain.textContent = `${'♥'.repeat(score.lives)}${'♡'.repeat(3 - score.lives)}${times > 1 ? `  x${times}` : ''}`;
      chain.setAttribute('aria-label', `${score.lives} chances left`);
    }

    const ahead = (t) => t.x + (t.kind === 'lady' ? 5 : 8);
    function move(way) {
      if (state !== 'playing') return;
      const lane = clamp(car1.lane + way, 0, 2);
      if (lane === car1.lane) return;
      moved = true;
      // Next to a lady the car does not turn in, the driver only honks.
      const beside = things.find((t) => t.kind === 'lady' && !t.hop && Math.abs(t.y - laneY(lane)) < LANE * 0.6 && t.x > carX - 4 && t.x < carX + CAR);
      if (beside) { float('HEY!', beside.x - 6, beside.y - 54, C.pink); horn(0.1); return; }
      car1.from = car1.y;
      car1.lane = lane;
      car1.change = 0;
    }

    function hit(lady) {
      score.lives--;
      score.streak = 0;
      safe = 1.8;
      brake = 0.9;
      lady.hop = 0.001;
      lady.away = lady.y < RY + LANE * 1.6 ? -1 : 1;
      float('WATCH IT!', clamp(lady.x - 14, 2, W - 60), lady.y - 56, C.red);
      horn(0.35);
      status();
      if (score.lives <= 0) end(false);
    }

    function take(t) {
      t.taken = true;
      score.streak++;
      score.best = Math.max(score.best, score.streak);
      if (t.kind === 'bag') score.bags++; else score.bling++;
      const value = VALUES[t.kind] * timesAt(score.streak);
      score.money += value;
      const bling = t.kind !== 'bag';
      float(`+$${value}`, t.x - 8, t.y - 34, bling ? C.gold[2] : C.pure, value >= 1000 ? 2 : 1);
      burst(t.x, t.y - 12, bling ? 14 : 9, bling ? [C.pure, C.gold[3], C.gold[2], C.gold[1]] : [C.pure, C.white[5], C.white[4], C.white[2]]);
      chime(bling);
      status();
    }

    function advance(dt) {
      const go = speed * dt;
      gone += go;
      if (car1.change < 1) car1.change = Math.min(1, car1.change + dt / 0.19);
      car1.y = car1.change < 1 ? mix(car1.from, laneY(car1.lane), ease(car1.change)) : laneY(car1.lane);
      safe = Math.max(0, safe - dt);
      brake = Math.max(0, brake - dt);
      for (const t of things) {
        t.x += go;
        if (t.kind === 'lady') {
          t.step += dt * 5;
          if (t.hop) {
            t.hop += dt * 2;
            t.y += t.away * LANE * 3.4 * dt;
            t.x -= go * 0.55;
          } else if (t.to !== t.lane) {
            const k = ease((t.x + 20) / Math.max(40, carX - 80));
            t.y = mix(laneY(t.lane), laneY(t.to), k);
          }
          if (!t.hop && !t.kissed && t.x > carX + 74 && Math.abs(t.y - car1.y) < LANE * 1.5) { t.kissed = true; if (Math.random() < 0.6) t.heart = 0.001; }
          if (t.heart) t.heart += dt;
        }
      }
      if (state === 'playing') {
        for (const t of things) {
          if (t.taken || t.hop) continue;
          const at = ahead(t) - 8;
          const near = Math.abs(t.y - car1.y);
          if (t.kind === 'lady') { if (!safe && at > carX - 3 && at < carX + 34 && near < LANE * 0.55) hit(t); } else if (at > carX - 6 && at < carX + 96 && near < LANE * 0.6) take(t);
          if (state !== 'playing') break;
        }
        nextGate -= go;
        if (nextGate <= 0 && time < LENGTH - 5) gate();
      }
      things = things.filter((t) => !t.taken && t.x < W + 40 && !(t.hop > 2.4));
    }

    /* ----- Drawing ----- */

    function ground(x, y, rx, ry, t) {
      for (let j = Math.floor(y - ry); j <= y + ry; j++) for (let i = Math.floor(x - rx); i <= x + rx; i++) if (Math.hypot((i - x) / rx, (j - y) / ry) < 1) screen.tint(i, j, C.black, t);
    }
    function drawThing(t, now) {
      if (t.kind === 'lady') {
        const up = t.hop ? Math.abs(Math.sin(t.hop * Math.PI * 1.6)) * 9 : 0;
        ground(t.x, t.y, 9, 3, 0.5);
        screen.put(sprites.ladies[t.who][Math.floor(t.step) & 3], t.x - 17, t.y - 47 - up);
        if (t.heart && t.heart < 1) heart(t.x + 6 + t.heart * 6, t.y - 48 - t.heart * 16);
        return;
      }
      const bob = Math.sin(now * 5 + t.x * 0.02) * 1.6;
      ground(t.x, t.y, 9, 3, 0.45);
      const bling = t.kind !== 'bag';
      screen.glow(t.x, t.y - 13, 17, 17, bling ? C.gold[2] : C.warm[3], 0.32);
      screen.put(sprites[t.kind], t.x - 10, t.y - 25 + bob);
      if (bling) {
        const k = (now * 1.6 + t.lane * 0.3) % 1;
        if (k < 0.45) star(t.x + (Math.floor(now * 1.6) % 2 ? 6 : -6), t.y - 20 + bob + (Math.floor(now * 1.6) % 3) * 4, k < 0.12 || k > 0.33 ? 1 : 3);
      }
    }
    function star(x, y, r) {
      for (let i = -r; i <= r; i++) { screen.dot(x + i, y, C.pure); screen.dot(x, y + i, C.pure); }
    }
    function heart(x, y) {
      ['01010', '11111', '11111', '01110', '00100'].forEach((row, j) => [...row].forEach((s, i) => { if (s === '1') screen.dot(x + i, y + j, j === 1 && i === 1 ? C.pure : C.pink); }));
    }
    function arrowSign(x, y, way) {
      for (let j = 0; j < 5; j++) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) screen.dot(x + s * j, y - way * (4 - j) * -1 + k, C.pure);
    }

    function strip(pic, shift, y) {
      const from = ((-Math.floor(shift) % pic.w) + pic.w) % pic.w;
      for (let j = Math.max(0, -y); j < pic.h && y + j < H; j++) {
        let at = from; let to = (y + j) * W;
        for (let i = 0; i < W; i++) {
          const color = pic.data[j * pic.w + at];
          if (color) screen.data[to] = color;
          to++;
          if (++at === pic.w) at = 0;
        }
      }
    }
    // The ground has no holes, whole lines are copied.
    function lines(pic, shift, y) {
      const from = ((-Math.floor(shift) % pic.w) + pic.w) % pic.w;
      for (let j = 0; j < pic.h && y + j < H; j++) {
        let done = 0; let at = from;
        while (done < W) {
          const n = Math.min(W - done, pic.w - at);
          screen.data.set(pic.data.subarray(j * pic.w + at, j * pic.w + at + n), (y + j) * W + done);
          done += n; at = 0;
        }
      }
    }

    // Red and blue take turns, slowly enough not to flash.
    function police(now) {
      const wave = (shift) => Math.max(0, Math.sin((now * 0.95 + shift) * Math.PI * 2)) ** 0.7;
      const power = (calm ? 0.35 : 0.56) * wail;
      if (power < 0.02) return;
      const r = (calm ? 0.6 : wave(0)) * power; const b = (calm ? 0.6 : wave(0.5)) * power;
      const red = new Uint16Array(16); const blue = new Uint16Array(16);
      for (let i = 0; i < 16; i++) { red[i] = i / 15 * r * 256; blue[i] = i / 15 * b * 256; }
      const data = screen.data;
      for (let i = 0; i < data.length; i++) {
        const a = red[glowRed[i]]; const c = blue[glowBlue[i]];
        if (!a && !c) continue;
        const v = data[i];
        let R = v & 255; let G = v >>> 8 & 255; let B = v >>> 16 & 255;
        if (a) { R += (255 - R) * a >> 8; G -= (G - 24) * a >> 8; B -= (B - 48) * a >> 8; }
        if (c) { R -= (R - 30) * c >> 8; G -= (G - 70) * c >> 8; B += (255 - B) * c >> 8; }
        data[i] = (255 << 24 | B << 16 | G << 8 | R) >>> 0;
      }
    }

    function beam(x, y) {
      for (let i = 0; i < 74; i++) {
        const half = 2 + i * 0.16;
        for (let j = -half; j <= half; j++) {
          const t = Math.floor((1 - i / 74) * (1 - Math.abs(j) / (half + 1)) * 5 + bayer(x - i, y + j)) / 5 * 0.55;
          if (t > 0) screen.tint(x - i, y + j, C.warm[3], t);
        }
      }
    }

    function draw(now, dt) {
      screen.data.set(sky.data);
      strip(far, gone * 0.12, RY - far.h);
      strip(street, gone, RY - street.h);
      lines(road, gone, RY);
      const at = (now - FIRST_BEAT) * BPM / 60;
      const beat = Math.exp(-(at - Math.floor(at)) * 4);
      const nod = state === 'paused' ? 0 : beat * 1.2;
      const X = carX + car1.x;
      const bounce = speed > 20 && (Math.floor(gone / 47) % 5 === 0 ? 1 : 0);
      const Y = car1.y - 46 + bounce - (Math.floor(at) % 2 && beat > 0.6 && !calm ? 1 : 0);
      let open = 0; let out = 1;
      if (state === 'arriving' || state === 'intro') { open = 1 - ease((phaseAt - 0.7) / 0.6); out = ease((phaseAt - 1.4) / 0.6); }
      if (state === 'ending') { out = 1 - ease((phaseAt - 1.5) / 0.5); open = ease((phaseAt - 2.1) / 0.6); }
      beam(X + 1, car1.y - 9);
      const drawCar = () => {
        ground(X + CAR / 2, car1.y - 1, CAR / 2 + 2, 5, 0.62);
        if (safe && state === 'playing' && Math.floor(safe * 7) % 2) return;
        const lamp = (gone + 60) % 119;
        car(screen, X, Y, { turn: -gone * 0.045, nod, open, out, shine: speed > 5 ? lamp * 1.7 - 40 : -99 });
      };
      let drawn = false;
      for (const t of [...things].sort((a, b) => a.y - b.y)) {
        if (!drawn && t.y > car1.y) { drawCar(); drawn = true; }
        drawThing(t, now);
      }
      if (!drawn) drawCar();
      police(now);
      for (const s of sparks) {
        s.age += dt; s.vy += 130 * dt; s.x += (s.vx + speed * 0.4) * dt; s.y += s.vy * dt;
        screen.dot(s.x, s.y, s.colors[Math.min(3, Math.floor(s.age / s.life * 4))]);
      }
      sparks = sparks.filter((s) => s.age < s.life);
      for (const f of floats) {
        f.age += dt;
        const y = f.y - f.age * 22;
        const x = clamp(f.x, 2, W - wide(f.what, f.size) - 2);
        screen.write(f.what, x + 1, y + 1, C.black, f.size);
        screen.write(f.what, x, y, f.color, f.size);
      }
      floats = floats.filter((f) => f.age < 0.95);
      if (state === 'playing' && !moved && Math.floor(now * 2.4) % 2) {
        arrowSign(X + 66, car1.y - 60, -1);
        arrowSign(X + 66, car1.y + 8, 1);
      }
      screen.rect(0, 0, Math.round(W * clamp(time / LENGTH)), 1, C.green);
      pen.putImageData(image, 0, 0);
    }

    /* ----- Sound ----- */

    let song = null;
    let source = null;
    let volume = null;
    let songStart = 0;
    const sounding = () => audio && audio.state === 'running';
    function playSong() {
      if (!song || !audio || source) return;
      source = audio.createBufferSource();
      volume = audio.createGain();
      volume.gain.value = MUSIC;
      source.buffer = song;
      source.connect(volume);
      volume.connect(audio.destination);
      songStart = audio.currentTime + 0.05;
      source.start(songStart);
    }
    // The nodding follows what is heard, wireless headphones play later.
    function beatTime() {
      if (source && sounding()) return Math.max(0, audio.currentTime - songStart - clamp(audio.outputLatency || 0, 0, 0.4));
      return time + phaseAt;
    }
    function tone(type, from, to, length, level, wait = 0) {
      if (!sounding()) return;
      const at = audio.currentTime + wait;
      const gain = audio.createGain(); const osc = audio.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, at);
      osc.frequency.exponentialRampToValueAtTime(to, at + length);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(level, at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, at + length);
      osc.connect(gain); gain.connect(audio.destination);
      osc.start(at); osc.stop(at + length + 0.02);
    }
    const chime = (bling) => { if (bling) [1568, 2093, 2637].forEach((f, i) => tone('triangle', f, f, 0.16, 0.07, i * 0.05)); else tone('triangle', 620, 930, 0.09, 0.1); };
    const horn = (length) => { tone('square', 349, 345, length, 0.035); tone('square', 440, 436, length, 0.035); };

    /* ----- The terminal is blown away ----- */

    function arrive() {
      const width = root.clientWidth; const height = root.clientHeight;
      const sharp = Math.min(devicePixelRatio || 1, 2);
      fall.width = width * sharp; fall.height = height * sharp;
      const ink = fall.getContext('2d');
      const bits = letters.map((l, i) => ({ ...l, wait: l.x / width * 260 + chance(i) * 260, lift: (chance(i + 90) - 0.5) * 90 }));
      const begin = performance.now();
      return new Promise((done) => {
        (function frame(now) {
          if (state === 'over') { done(); return; }
          const ms = Math.max(0, now - begin);
          ink.setTransform(sharp, 0, 0, sharp, 0, 0);
          ink.clearRect(0, 0, width, height);
          root.style.backgroundColor = `rgb(0 0 0 / ${ease(ms / 700)})`;
          canvas.style.opacity = Math.floor(ease((ms - 600) / 700) * 6) / 6;
          for (const b of bits) {
            const t = clamp((ms - b.wait) / 720);
            if (t >= 1) continue;
            const go = t * t * (width + 120);
            ink.font = b.font;
            ink.fillStyle = b.color;
            // Letters leave to the right with a tail, as if the page drove off to the left.
            for (let k = t > 0.15 ? 3 : 0; k >= 0; k--) { ink.globalAlpha = 1 - k * 0.28; ink.fillText(b.text, b.x + go - k * 9 * t * 2, b.y + Math.sin(t * Math.PI) * b.lift); }
          }
          ink.globalAlpha = 1;
          if (ms > 1350) { ink.clearRect(0, 0, width, height); done(); } else requestAnimationFrame(frame);
        })(begin);
      });
    }

    /* ----- Run ----- */

    const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
    let shown = null;
    const say = (what) => { if (what !== shown) { shown = what; words.textContent = what; } };
    const HOW = mouse ? 'Up and down arrows change lanes. Take the bags and the bling, give way to the ladies.' : 'Tap above or below the car to change lanes. Take the bags and the bling, give way to the ladies.';

    let before = performance.now();
    function loop(now) {
      if (state === 'over') return;
      requestAnimationFrame(loop);
      const dt = clamp((now - before) / 1000, 0, 0.05);
      before = now;
      if (state === 'paused') return;
      if (state === 'intro') {
        phaseAt += dt;
        speed = mix(0, wanted(), ease((phaseAt - 1.5) / 0.9));
        say(HOW);
        if (phaseAt > 2.4) { state = 'playing'; phaseAt = 0; playSong(); }
      } else if (state === 'playing') {
        time += dt;
        speed += ((brake ? 26 : wanted()) - speed) * Math.min(1, dt * (brake ? 9 : 2.6));
        say(time < 5 ? HOW : time > LENGTH - 5 ? 'Almost home.' : '');
        if (time >= LENGTH) end(true);
      } else if (state === 'ending') {
        phaseAt += dt;
        speed = Math.max(0, speed - dt * 120);
        wail = 1 - ease((phaseAt - 0.4) / 1.4);
        if (volume) volume.gain.value = MUSIC * (1 - ease((phaseAt - 1.6) / 2));
        if (phaseAt > 4.2) { finish(); return; }
      }
      advance(dt);
      draw(beatTime(), dt);
    }

    function end(made) {
      if (state !== 'playing') return;
      whole = made;
      state = 'ending';
      phaseAt = 0;
      say(made ? 'You made it uptown. Nobody was chasing you, it was only the vibe.' : 'Three ladies had enough. Park it and say sorry.');
    }

    let pausedFrom = null;
    function pause() {
      if (state !== 'playing') return;
      pausedFrom = state;
      state = 'paused';
      if (audio) audio.suspend().catch(() => {});
      say(mouse ? 'Paused. Space goes on.' : 'Paused. Tap to go on.');
    }
    function resume() {
      if (state !== 'paused') return;
      state = pausedFrom;
      before = performance.now();
      if (audio) audio.resume().catch(() => {});
    }

    function finish() {
      if (state === 'over') return;
      state = 'over';
      if (source) { try { source.stop(); } catch { /* it has not started */ } }
      removeEventListener('keydown', key, true);
      removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', hidden);
      if (audio) audio.close().catch(() => {});
      const leave = () => {
        root.remove();
        document.documentElement.classList.remove('playing');
        onEnd({ ...score, whole, seconds: Math.floor(time) });
      };
      if (calm || !root.animate) { leave(); return; }
      root.animate({ opacity: [1, 0] }, { duration: 380, easing: 'steps(6)', fill: 'forwards' }).finished.then(leave, leave);
    }

    const KEYS = { ArrowUp: -1, ArrowDown: 1, w: -1, s: 1, W: -1, S: 1 };
    function key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); finish(); return; }
      if (e.target === close && (e.key === 'Enter' || e.key === ' ')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === ' ' || e.key === 'p' || e.key === 'P') { if (state === 'paused') resume(); else pause(); return; }
      if (state === 'paused') resume();
      if (KEYS[e.key]) move(KEYS[e.key]);
    }
    const hidden = () => { if (document.hidden) pause(); };
    addEventListener('keydown', key, true);
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', hidden);
    root.addEventListener('pointerdown', (e) => {
      if (e.target === close) return;
      e.preventDefault();
      if (state === 'paused') { resume(); return; }
      move(e.clientY - root.getBoundingClientRect().top < (car1.y - 20) * scale ? -1 : 1);
    });
    root.addEventListener('click', (e) => e.stopPropagation());
    close.addEventListener('click', finish);

    resize();
    car1.y = laneY(1);
    status();
    canvas.style.opacity = 0;
    if (onReady) onReady();
    (async () => {
      const loaded = audio ? loadBeat(audio, music).then((buffer) => { song = buffer; }, () => {}) : null;
      requestAnimationFrame(loop);
      if (!calm && letters.length) await arrive();
      canvas.style.opacity = 1;
      root.style.backgroundColor = '#000';
      // A slow connection gets a while to bring the music, then the game goes on without it.
      if (loaded) await Promise.race([loaded, new Promise((done) => { setTimeout(done, 5000); })]);
      if (state !== 'over') state = 'intro';
    })();

    return { finish, move, pause, state: () => state, score, things: () => things, car: car1, info: () => ({ W, H, RY, LANE, carX, speed, time, scale }), jump(to) { time = to; } };
  };
})();
