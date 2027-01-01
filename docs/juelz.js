'use strict';

/*
  GAME JUELZ: the game behind the command "game juelz".
  A long white four-door with coach doors rolls through New York without an end, the driver has a leg out of the window.
  The camera is behind the car. Map 1 is Harlem. Keep out of the traffic, the bullets and the way of the ladies,
  take the cash, the points and the bricks, and build the car up in the garage between the rides.
  site.js loads this file when the game is started for the first time.

  Everything is made here: the textures are drawn pixel by pixel (Pic), the models are built from boxes and
  rounded parts (Mesh), and WebGL shows them on a small picture that the browser enlarges, so it stays pixel art.
  One unit is a meter. The road runs along s, x goes to the right, y goes up. On the screen ahead is -z.
*/
window.uptownCruise = (() => {
  const BPM = 81.26;                // of juelz.mp3
  const FIRST_BEAT = 0.055;         // seconds from the start of the file
  const LOOP = 160;                 // beats, after them the song starts again without a gap
  const MUSIC = 0.4;                // volume

  /* ---------- Settings of the game ---------- */

  const CASH = 100;                 // dollars in one bundle
  const CROWN = 250;                // points for one crown
  const CLOSE = 150;                // points for passing a car closely
  const PER_METER = 2;              // points for the way, twice as much against the traffic
  const LOSS = { points: 0.12, cash: 0.25, bricks: 0.3 };   // what a full crash takes away
  const DAMAGE = { rear: 21, head: 40, side: 8, bullet: 4 };  // of 100, before the armor
  const LADY = 1000;                // points lost when a lady has to jump
  const LEVELS = 5;
  // What a level costs and what it does. Paint costs points.
  const UPGRADES = [
    { id: 'speed', name: 'Engine', about: 'top speed', does: (l) => `${Math.round(topSpeed(l) * 2.237)} mph`, cost: (l) => ({ cash: [1000, 2500, 5000, 9000, 15000][l], bricks: [1, 3, 6, 10, 16][l] }) },
    { id: 'grip', name: 'Handling', about: 'steering', does: (l) => `${Math.round(grip(l) / grip(0) * 100)}%`, cost: (l) => ({ cash: [800, 2000, 4500, 8000, 13000][l], points: [2000, 5000, 12000, 22000, 40000][l] }) },
    { id: 'armor', name: 'Armor', about: 'damage from bullets and crashes', does: (l) => `${Math.round(armor(l) * 100)}%`, cost: (l) => ({ cash: [1000, 2800, 5500, 10000, 16000][l], bricks: [2, 4, 8, 12, 18][l] }) },
  ];
  const topSpeed = (l) => 33 + l * 4;       // meters per second with the gas down
  const grip = (l) => 7.6 + l * 1.35;       // meters per second to the side
  const armor = (l) => 1 - l * 0.125;
  // [name, body, roof and hood, price in points]
  const PAINTS = [
    ['Ghost White', 'f4f1ec', 'f4f1ec', 0], ['Tuxedo', '17161f', 'd9dce6', 4000], ['Jet Black', '15141c', '15141c', 6000], ['Cherry', 'b3122c', 'b3122c', 10000],
    ['Powder Blue', '7fc4ea', 'f2f6fb', 15000], ['Money Green', '0f7a45', '0b4a2c', 20000], ['Killa Pink', 'ff7fc0', 'ff7fc0', 30000],
    ['Purple Haze', '5a2bb0', '2a1458', 40000], ['Champagne', 'd8b070', '5a3a22', 45000], ['All Gold', 'f2b92c', 'f2b92c', 60000],
  ];

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const near = (from, to, rate, dt) => mix(from, to, 1 - Math.exp(-rate * dt));
  const roll = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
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


  const SHOPS = [
    ['TRAX RECORDS', 'f2c14e'], ['SOUL FOOD', 'ff6a3d'], ['IGAINZ GYM', '10d99a'], ['BARBER', '5ad1ff'], ['LORDS ONLY', '39ff7a'], ['PAWN', 'ffd23f'],
    ['KODIFI TV', 'ff7a55'], ['JAZZ CLUB', 'ff5fae'], ['DELI', 'ffe27a'], ['WIGS', 'd48bff'], ['LAUNDRY', '7fe3ff'], ['CHICKEN', 'ff8a2b'], ['BEAUTY', 'ff7fc0'], ['HATS', 'e8ffee'],
  ];
  /* ---------- The drawn pictures ---------- */

  // The street: five lanes, two of them come towards us, and parking on both sides
  const LANE = 3.5;
  const LANES = [-7, -3.5, 0, 3.5, 7];
  const EDGE = 8.75;                // where the lanes end
  const CURB = 11.2;
  const HOUSE = 15.6;               // where the houses start
  const BLOCK = 200;                // from one cross street to the next one
  const CROSS = 24;                 // width of a cross street
  const LOT = 11;                   // width of a house
  const LAMP = 25;                  // from one street lamp to the next one

  // Windows and signs that shine keep how much in the alpha: 255 is not at all.
  const lit = (color, power = 0.8) => ((color & 0xffffff) | Math.round(255 - power * 230) << 24) >>> 0;
  const WHITE = [0.004, 0.004];     // a white spot in the corner of every texture, for parts without a picture

  class Sheet {
    constructor(w, h) { this.pic = new Pic(w, h); this.pic.area(0, 0, w / 32, h / 32, C.pure); this.x = Math.ceil(w / 32) + 2; this.y = 0; this.row = Math.ceil(h / 32); }
    // Puts a picture where there is room and says where it is
    add(pic) {
      if (this.x + pic.w > this.pic.w) { this.x = 0; this.y += this.row + 1; this.row = 0; }
      const x = this.x; const y = this.y;
      for (let j = 0; j < pic.h; j++) this.pic.data.set(pic.data.subarray(j * pic.w, (j + 1) * pic.w), (y + j) * this.pic.w + x);
      this.x += pic.w + 1;
      this.row = Math.max(this.row, pic.h);
      return { u0: (x + 0.1) / this.pic.w, v0: (y + 0.1) / this.pic.h, u1: (x + pic.w - 0.1) / this.pic.w, v1: (y + pic.h - 0.1) / this.pic.h, w: pic.w, h: pic.h };
    }
  }

  const NIGHT_GLASS = ramp('10122a 1b2044 2e3768');
  const LIGHT_BRICKS = ['5a2c2a 7d4038 9c5646 bd7560', '4b3540 6a4c56 876672 a88792', '5d3a26 84553a a56f4c c8936b', '3d4060 565b80 7379a0 98a0c4', '5e2f2a 8a4438 ab5f46 cf8660', '6e5a48 94795f b59a7a d8c19c'].map(ramp);

  function window_(p, x, y, w, h, colors, luck, arch) {
    const light = luck > 0.55 ? (luck > 0.94 ? ramp('5a46b0 8f74e8 c4b4ff') : luck > 0.9 ? ramp('2c6a78 58b4bc b4f4ee') : C.warm) : null;
    p.area(x - 2, y - 3, x + w + 2, y, colors[3]);
    p.area(x - 1, y - 1, x + w + 1, y + h + 1, colors[0]);
    p.area(x - 2, y + h, x + w + 2, y + h + 2, colors[3]);
    p.area(x, y, x + w, y + h, (px, py) => {
      if (arch && Math.hypot((px + 0.5 - x - w / 2) / (w / 2), Math.min(0, py - y - w / 2) / (w / 2)) > 1) return colors[1];
      if (py === y + (h >> 1) || px === x + (w >> 1)) return colors[0];
      if (!light) return shade(NIGHT_GLASS, 0.65 - (px - x + py - y) * 0.03, px, py);
      const curtain = luck < 0.75 && (px - x < 3 || x + w - px < 4);
      return lit(shade(light, 0.4 + (py - y) * 0.02 - (curtain ? 0.25 : 0), px, py), 0.75);
    });
    if (light && luck > 0.7 && luck < 0.78) { p.blob(x + w * 0.6, y + h * 0.5, 2.6, 3, lit(C.dark, 0)); p.area(x + w * 0.6 - 4, y + h * 0.5 + 3, x + w * 0.6 + 4, y + h, lit(C.dark, 0)); }
  }

  const HOUSE_W = 128; const PX = HOUSE_W / LOT;
  const center = (p, text, x, y, color, size) => p.write(text, Math.round(x - wide(text, size) / 2), y, color, size);

  // One house from the front, 11 meters wide. floors above the ground floor.
  function facade(n, { shop, color, floors, kind = 'shop' }) {
    const high = 48 + floors * 38 + 8;
    const p = new Pic(HOUSE_W, high);
    const colors = LIGHT_BRICKS[n % LIGHT_BRICKS.length];
    const ground = high - 48;
    p.area(0, 0, HOUSE_W, high, (x, y) => {
      const seam = y % 4 === 0 || (x + (y >> 2) * 4) % 9 === 0;
      return shade(colors, (x < 2 || x > 125 ? 0.15 : 0.5) - (seam ? 0.2 : 0) + chance(x * 3 + y * 57) * 0.06, x, y);
    });
    p.area(0, 0, HOUSE_W, 3, colors[3]); p.area(0, 3, HOUSE_W, 8, (x) => (x % 8 < 3 ? colors[0] : colors[2]));
    const across = kind === 'stoop' ? 3 : 4;
    const gap = HOUSE_W / across;
    for (let f = 0; f < floors; f++) for (let i = 0; i < across; i++) window_(p, Math.round(gap * (i + 0.5) - 7), 16 + f * 38, 14, 23, colors, chance(n * 31 + f * 7 + i * 3 + 5), kind === 'stoop' && f === 0);
    if (kind === 'church') {
      p.area(0, 0, HOUSE_W, high, (x, y) => shade(LIGHT_BRICKS[5], 0.5 - ((y % 8 === 0 || (x + (y >> 3) * 8) % 18 === 0) ? 0.2 : 0), x, y));
      p.blob(64, 52, 25, 25, LIGHT_BRICKS[5][0]);
      p.area(38, 26, 92, 80, (x, y) => { const r = Math.hypot(x - 64, y - 52); const a = Math.atan2(y - 52, x - 64); return r > 22 ? 0 : Math.abs(Math.sin(a * 4)) < 0.16 || Math.abs(r - 11) < 1 ? LIGHT_BRICKS[5][0] : lit(pack(['ff5a7a', '5ad1ff', 'ffd257', '7cf0a0'][(Math.floor((a + 4) * 1.3) + (r > 11)) & 3]), 0.7); });
      for (const x of [16, 104]) window_(p, x - 2, 30, 12, 56, LIGHT_BRICKS[5], 0.8, true);
      for (const x of [44, 64]) p.area(x + 1, ground - 2, x + 19, high, (px, py) => (Math.hypot((px - 64) / 20, Math.min(0, py - ground - 16) / 18) > 1 ? 0 : px % 6 ? pack('5a2420') : pack('35120f')));
      center(p, 'HARLEM', 64, ground - 16, C.gold[2], 2);
      return p;
    }
    if (kind === 'stoop') {
      p.area(0, ground - 3, HOUSE_W, ground, colors[3]);
      window_(p, 14, ground + 8, 15, 26, colors, chance(n + 300), true);
      window_(p, 42, ground + 8, 15, 26, colors, chance(n + 301), true);
      p.area(78, ground - 2, 112, high, colors[3]); p.area(82, ground + 2, 108, high, colors[0]);
      p.area(85, ground + 12, 105, high, (x) => (x === 95 ? C.black : pack('5b2a1c'))); p.area(85, ground + 4, 105, ground + 11, lit(C.warm[2], 0.9));
      return p;
    }
    // Shop: a sign, windows full of light, a door
    const col = pack(color);
    p.area(0, ground - 4, HOUSE_W, ground + 16, C.dark);
    p.area(1, ground - 3, HOUSE_W - 1, ground - 1, lit(col, 1)); p.area(1, ground + 13, HOUSE_W - 1, ground + 15, lit(col, 1));
    center(p, shop, 64, ground + 1, lit(col, 1), 2);
    p.area(0, ground + 16, HOUSE_W, high, C.dark);
    if (chance(n + 90) > 0.86) p.area(3, ground + 18, 125, high, (x, y) => (y % 3 ? pack('59586e') : pack('35344a')));
    else {
      for (const [a, b] of [[4, 50], [78, 124]]) {
        p.area(a, ground + 18, b, high - 6, (x, y) => lit(shade(C.warm, 0.95 - (y - ground - 18) * 0.02, x, y), 0.85));
        for (let i = a + 3; i < b - 5; i += 9) { const t = 5 + Math.floor(chance(i + n * 9) * 9); p.area(i, high - 7 - t, i + 6, high - 7, lit(pack(['c8402f', '3b6fd1', '2f9e62', 'f0c040', 'e8e4ff'][Math.floor(chance(i * 3 + n) * 5)]), 0.35)); }
        p.area(a, ground + 27, b, ground + 28, C.dark);
      }
      p.area(55, ground + 18, 73, high, (x, y) => (x === 55 || x === 72 || y === ground + 18 ? C.chrome[1] : lit(C.warm[1], 0.7)));
      p.area(58, ground + 24, 70, ground + 29, lit(C.red, 1)); center(p, 'OPEN', 64, ground + 24, lit(C.pure, 1), 1);
    }
    return p;
  }

  function theater() {
    const p = facade(4, { shop: '', color: 'ff5fae', floors: 4 });
    const g = p.h - 48;
    p.area(0, g - 10, HOUSE_W, g + 18, C.dark);
    p.area(0, g - 10, HOUSE_W, g + 18, (x, y) => ((x + y) % 4 === 0 && (y < g - 7 || y > g + 14 || x < 3 || x > 124) ? lit(C.warm[3], 1) : 0));
    p.area(5, g - 6, 123, g + 13, lit(C.white[4], 0.8));
    center(p, 'AMATEUR NIGHT', 64, g - 4, lit(pack('c01838'), 0.5), 2);
    center(p, 'EVERY WEDNESDAY', 64, g + 8, lit(C.dark, 0), 1);
    return p;
  }

  function wall(n) {
    const colors = LIGHT_BRICKS[n % LIGHT_BRICKS.length];
    const p = new Pic(128, 248);
    p.area(0, 0, 128, 248, (x, y) => shade(colors, 0.3 - (y % 4 === 0 || (x + (y >> 2) * 4) % 9 === 0 ? 0.15 : 0) + chance(x * 3 + y * 57) * 0.06, x, y));
    for (let f = 0; f < 6; f++) for (let i = 0; i < 3; i++) if (chance(n * 17 + f * 5 + i) > 0.35) window_(p, 20 + i * 38, 14 + f * 38, 13, 21, colors, chance(n * 13 + f * 3 + i * 11));
    return p;
  }

  // A sign that stands out from a house, the letters are under each other
  function blade(text, color) {
    const col = pack(color);
    const p = new Pic(18, text.length * 13 + 7);
    p.area(0, 0, p.w, p.h, (x, y) => (x < 1 || y < 1 || x > 16 || y > p.h - 2 ? lit(col, 1) : x < 2 || y < 2 || x > 15 || y > p.h - 3 ? lit(C.pure, 1) : pack('1c1024')));
    [...text].forEach((s, i) => p.write(s, Math.round(9 - wide(s, 2) / 2), 4 + i * 13, lit(col, 1), 2));
    return p;
  }

  function billboard(top, bottom, a, b) {
    const p = new Pic(96, 44);
    p.area(0, 0, 96, 44, (x, y) => lit(shade(ramp(a), 0.2 + y / 50 + ((x + y) % 23 < 3 ? 0.2 : 0), x, y), 0.55));
    center(p, top, 49, 9, lit(C.dark, 0), 3); center(p, top, 48, 8, lit(pack(b), 1), 3);
    center(p, bottom, 48, 31, lit(C.pure, 1), 1);
    p.area(0, 0, 96, 2, C.dark); p.area(0, 42, 96, 44, C.dark); p.area(0, 0, 2, 44, C.dark); p.area(94, 0, 96, 44, C.dark);
    return p;
  }

  const HOUSES = [
    ...SHOPS.map(([shop, color], i) => ({ shop, color, floors: [4, 5, 3, 5, 4, 3, 5, 4, 2, 5, 4, 3][i % 12] })).slice(0, 11),
    { kind: 'stoop', floors: 3 }, { kind: 'stoop', floors: 4 }, { kind: 'church', floors: 4 },
  ];

  let city = null;
  function makeCity() {
    const sheet = new Sheet(2048, 512);
    city = { sheet: sheet.pic, houses: HOUSES.map((h, i) => ({ ...h, uv: sheet.add(facade(i, h)) })) };
    city.houses.push({ kind: 'theater', floors: 4, uv: sheet.add(theater()) });
    city.walls = [0, 1, 2, 4].map((n) => sheet.add(wall(n)));
    city.blades = [['HOTEL', 'ff4a55'], ['JAZZ', '5ad1ff'], ['HARLEM', 'ffcf3f'], ['SOUL', 'ff7fc0'], ['BAR', '39ff7a'], ['LIQUOR', 'ff8a2b'], ['LOANS', 'd48bff']].map(([t, c]) => sheet.add(blade(t, c)));
    city.boards = [['SOSA 2', 'CHIRAQ. OUT NOW', '1c2c5c 35589c 6a9ae0', 'ffffff'], ['TRAX', 'PLAYS YOUR OWN RECORDINGS', '5a3a10 b07a20 f2c14e', 'fff6d0'], ['IGAINZ', 'LIFT. LOG. REPEAT.', '063a2a 0c7a55 10b981', 'e8ffee'], ['JUELZ', 'UPTOWN ALL NIGHT', '3a0a2a 9a1c58 ff5fae', 'ffe27a']].map((b) => sheet.add(billboard(...b)));
    const walk = new Pic(64, 64);
    walk.area(0, 0, 64, 64, (x, y) => (x % 32 === 0 || y % 32 === 0 ? pack('6c6878') : shade(ramp('8a8698 9a96a8 a8a4b6'), 0.4 + (chance(x * 7 + y * 91) - 0.5) * 0.9, x, y)));
    city.walk = sheet.add(walk);
    const steel = new Pic(64, 32);
    steel.area(0, 0, 64, 32, (x, y) => (y < 4 || y > 27 ? pack('5d7a6a') : x % 32 < 3 || Math.abs((x % 32) - y) < 2 || Math.abs((x % 32) - (32 - y)) < 2 ? pack('4a6456') : pack('20302c')));
    city.steel = sheet.add(steel);
    const train = new Pic(128, 32);
    train.area(0, 0, 128, 32, (x, y) => (y < 3 ? pack('7a7f92') : y > 24 && y < 27 ? pack('2b5fd0') : x % 32 > 3 && x % 32 < 28 && y > 7 && y < 19 ? lit(C.warm[x % 8 === 0 ? 1 : 3], 1) : shade(C.chrome, 0.7 - y * 0.008, x, y)));
    city.train = sheet.add(train);
    const mural = new Pic(128, 96);
    mural.area(0, 0, 128, 96, (x, y) => shade(ramp('3a1458 a02878 ff6a4a ffcf3f'), y / 96, x, y));
    mural.blob(64, 52, 30, 30, ramp('ffcf3f fff3a8'), 0.8);
    center(mural, 'HARLEM', 66, 34, C.dark, 5); center(mural, 'HARLEM', 64, 32, C.pure, 5);
    center(mural, 'UPTOWN FOREVER', 64, 70, C.dark, 2);
    mural.data.forEach((c, i) => { mural.data[i] = lit(c, 0.25); });
    city.mural = sheet.add(mural);
    city.sheet.data.forEach((c, i) => { city.sheet.data[i] = ((c & 0xffffff) | (c ? 255 - (c >>> 24) : 0) << 24) >>> 0; });
  }

  let road = null;
  function makeRoad() {
    // Left half: 25 meters of the street, right half: a cross street
    const p = new Pic(512, 256);
    const m = 256 / (CURB * 2);
    const grain = (x, y) => shade(ramp('3a3846 454352 504e5e'), 0.45 + (chance(x * 13 + y * 71) - 0.5) * 0.75 + (chance(Math.floor(x / 23) + Math.floor(y / 31) * 7) - 0.5) * 0.35, x, y);
    p.area(0, 0, 512, 256, grain);
    const paint = (x, y, color) => (chance(x * 5 + y * 3) > 0.12 ? color : 0);
    const at = (x) => Math.round((x + CURB) * m);
    const white = pack('d8d6de'); const yellow = pack('e8b030');
    for (const x of [-5.25, 1.75, 5.25]) p.area(at(x) - 1, 0, at(x) + 1, 256, (px, py) => (py % 128 < 46 ? paint(px, py, white) : 0));
    p.area(at(-1.75) - 3, 0, at(-1.75) - 1, 256, (x, y) => paint(x, y, yellow)); p.area(at(-1.75) + 1, 0, at(-1.75) + 3, 256, (x, y) => paint(x, y, yellow));
    for (const x of [-EDGE, EDGE]) p.area(at(x) - 1, 0, at(x) + 1, 256, (px, py) => paint(px, py, white));
    for (const x of [-1, 1]) for (let i = 0; i < 4; i++) p.area(x < 0 ? 2 : at(EDGE), i * 64, x < 0 ? at(-EDGE) : 254, i * 64 + 2, white);
    for (const [x, y] of [[80, 60], [168, 180]]) { p.blob(x, y, 5, 5, pack('2a2834')); p.area(x - 4, y - 4, x + 4, y + 4, (px, py) => (Math.hypot(px + 0.5 - x, py + 0.5 - y) < 4 && (px + py) % 2 ? pack('5a5868') : 0)); }
    for (const y of [6, 220]) p.area(260, y, 508, y + 30, (px, py) => ((px - 260) % 16 < 9 ? paint(px, py, white) : 0));
    p.data.forEach((c, i) => { p.data[i] = c & 0xffffff; });   // nothing on the road shines
    road = { sheet: p, way: { u0: 1 / 512, u1: 255 / 512 }, cross: { u0: 257 / 512, u1: 511 / 512 }, plain: { u0: 270 / 512, u1: 500 / 512, v0: 50 / 256, v1: 200 / 256 } };
  }

  function cop(step) {
    const p = new Pic(34, 49);
    const blue = ramp('101a3c 1c2c62 2c4490 4a68bc'); const skin = ramp('8a5a42 b57c5c d8a27e');
    for (const s of [-1, 1]) { p.limb(17 + s * 2.4, 28, 17 + s * 4, 44, 2.9, 2.2, blue, 0.3); p.area(17 + s * 4 - 3, 44, 17 + s * 4 + 3, 47, C.black); }
    p.poly([[10.5, 16], [23.5, 16], [22.5, 30], [11.5, 30]], (x, y) => shade(blue, 0.75 - (x - 11) * 0.04, x, y));
    p.area(11, 27, 23, 30, C.black); p.dot(17, 28, C.gold[2]); p.area(20, 19, 22, 21, C.gold[2]);
    for (const s of [-1, 1]) p.limb(17 + s * 6, 18, 17 + s * 1.5, 21, 2, 1.7, blue, 0.7);
    p.blob(17, 21, 2.4, 2, skin, 0.8); p.area(16, 17, 19, 21, C.black); p.area(16, 16, 18, 18, C.chrome[2]);
    if (step) { p.blob(17, 15, 4.5, 4.5, C.warm[2]); p.blob(17, 15, 2.5, 2.5, C.pure); }
    p.blob(17, 9.5, 4, 4.8, skin, 0.8);
    p.area(12, 3, 22, 7, blue[1]); p.area(11, 6, 23, 8, C.black); p.dot(17, 4, C.gold[3]); p.dot(16, 4, C.gold[2]);
    p.area(13, 9, 21, 11, C.black);
    return p.outline(C.black);
  }

  let small = null;
  function makeSmall() {
    const sheet = new Sheet(512, 512);
    const label = (text, back, ink, size = 1, pad = 2) => { const p = new Pic(wide(text, size) + pad * 2, 5 * size + pad * 2); p.area(0, 0, p.w, p.h, pack(back)); p.write(text, pad, pad, pack(ink), size); return p; };
    small = { ladies: LADIES.map((l) => [0, 1, 2, 3].map((s) => sheet.add(lady(l, s)))) };
    small.cops = [0, 1].map((s) => sheet.add(cop(s)));
    small.plate = sheet.add(label('JUELZ', 'f6c542', '1a1c50'));
    small.police = sheet.add(label('POLICE', 'f2f4fa', '1c3aa0'));
    small.taxi = sheet.add(label('TAXI', 'ffe9a0', '201808'));
    small.taxiSide = sheet.add(label('NYC TAXI', 'f2b41c', '201808'));
    small.bus = sheet.add(label('M7 HARLEM', '100c18', 'ffb02e'));
    small.truck = sheet.add(label('FRESH CHICKEN', 'f4f0e4', 'c02828', 2, 4));
    small.truck2 = sheet.add(label('UPTOWN MOVERS', 'f4f0e4', '2040a0', 2, 4));
    small.streets = [];
    for (let i = 110; i < 156; i++) small.streets.push(sheet.add(label(`W ${i} ST`, '0d6b3c', 'ffffff')));
    small.lenox = sheet.add(label('MALCOLM X BLVD', '0d6b3c', 'ffffff'));
    const crown = new Pic(16, 16);
    crown.blob(8, 8, 8, 8, C.gold, 0.55); crown.blob(8, 8, 6, 6, C.gold[1]);
    crown.poly([[3, 12], [3, 5], [6, 8], [8, 4], [10, 8], [13, 5], [13, 12]], C.gold[3]);
    small.crown = sheet.add(crown);
    const stamp = new Pic(20, 12);
    stamp.area(0, 0, 20, 12, (x, y) => shade(C.white, 0.9 - y * 0.02, x, y)); stamp.poly([[5, 10], [5, 3], [8, 6], [10, 2], [12, 6], [15, 3], [15, 10]], pack('c01838'));
    small.stamp = sheet.add(stamp);
    const bill = new Pic(20, 12);
    bill.area(0, 0, 20, 12, (x, y) => (x === 0 || y === 0 || x === 19 || y === 11 ? pack('d8ffd0') : pack('3fae5c'))); bill.area(8, 0, 12, 12, pack('f4f0dc')); bill.write('$', 9, 3, pack('1a6a34'));
    small.bill = sheet.add(bill);
    small.sheet = sheet.pic;
  }

  /* ---------- Models ---------- */

  const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    add: (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    norm: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  };

  // Corners: place, direction of the surface, color with its own light in the alpha, place in the texture
  class Mesh {
    constructor() { this.v = []; }
    corner(p, n, c, glow, uv) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], glow, uv[0], uv[1]); }
    quad(a, b, c, d, color, { glow = 0, uv = null, n = null } = {}) {
      n = n || V.norm(V.cross(V.sub(b, a), V.sub(d, a)));
      if (!Number.isFinite(n[0]) || (!n[0] && !n[1] && !n[2])) n = V.norm(V.cross(V.sub(c, a), V.sub(d, b)));
      const t = uv ? [[uv.u0, uv.v1], [uv.u1, uv.v1], [uv.u1, uv.v0], [uv.u0, uv.v0]] : [WHITE, WHITE, WHITE, WHITE];
      const all = [a, b, c, d];
      for (const i of [0, 1, 2, 0, 2, 3]) this.corner(all[i], n, color, glow, t[i]);
      return this;
    }
    box(x0, y0, z0, x1, y1, z1, color, glow = 0, faces = 'xXyYzZ') {
      const o = { glow };
      if (faces.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color, o);
      if (faces.includes('X')) this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], color, o);
      if (faces.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color, o);
      if (faces.includes('Y')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], color, o);
      if (faces.includes('z')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], color, o);
      if (faces.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color, o);
      return this;
    }
    // A round part from one point to another, with closed ends
    limb(a, b, ra, rb, color, sides = 8, glow = 0) {
      const way = V.norm(V.sub(b, a));
      const u = V.norm(V.cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); const w = V.cross(way, u);
      const dir = (i) => { const t = i / sides * Math.PI * 2; return V.add([u[0] * Math.cos(t), u[1] * Math.cos(t), u[2] * Math.cos(t)], w, Math.sin(t)); };
      for (let i = 0; i < sides; i++) {
        const d = dir(i); const e = dir(i + 1);
        this.quad(V.add(a, d, ra), V.add(a, e, ra), V.add(b, e, rb), V.add(b, d, rb), color, { glow, n: V.norm(V.add(d, e)) });
        this.quad(a, V.add(a, d, ra), V.add(a, e, ra), a, color, { glow, n: way.map((k) => -k) });
        this.quad(b, V.add(b, d, rb), V.add(b, e, rb), b, color, { glow, n: way });
      }
      return this;
    }
    ball(c, r, color, { squash = [1, 1, 1], glow = 0, rings = 5, sides = 8 } = {}) {
      const at = (i, j) => { const a = i / rings * Math.PI; const b = j / sides * Math.PI * 2; return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; };
      const put = (d) => [c[0] + d[0] * r * squash[0], c[1] + d[1] * r * squash[1], c[2] + d[2] * r * squash[2]];
      for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
        const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
        this.quad(...q.map(put), color, { glow, n: V.norm(V.add(V.add(q[0], q[1]), V.add(q[2], q[3]))) });
      }
      return this;
    }
    // A body from cuts along z. Every cut: [z, [[x, y], ...]] from the bottom up, the other side is its mirror.
    hull(cuts, colors) {
      for (let i = 0; i < cuts.length - 1; i++) {
        const [za, a] = cuts[i]; const [zb, b] = cuts[i + 1];
        for (let j = 0; j < a.length - 1; j++) {
          const color = Array.isArray(colors[0]) ? colors[Math.min(j, colors.length - 1)] : colors;
          for (const s of [-1, 1]) this.quad([a[j][0] * s, a[j][1], za], [b[j][0] * s, b[j][1], zb], [b[j + 1][0] * s, b[j + 1][1], zb], [a[j + 1][0] * s, a[j + 1][1], za], color);
        }
      }
      for (const [z, c] of [cuts[0], cuts[cuts.length - 1]]) for (let j = 0; j < c.length - 1; j++) {
        this.quad([-c[j][0], c[j][1], z], [c[j][0], c[j][1], z], [c[j + 1][0], c[j + 1][1], z], [-c[j + 1][0], c[j + 1][1], z], Array.isArray(colors[0]) ? colors[Math.min(j, colors.length - 1)] : colors, { n: [0, 0, 1] });
      }
      return this;
    }
    add(mesh, x = 0, y = 0, z = 0, turn = 0) {
      const c = Math.cos(turn); const s = Math.sin(turn); const v = mesh.v;
      for (let i = 0; i < v.length; i += 12) this.v.push(v[i] * c + v[i + 2] * s + x, v[i + 1] + y, v[i + 2] * c - v[i] * s + z, v[i + 3] * c + v[i + 5] * s, v[i + 4], v[i + 5] * c - v[i + 3] * s, v[i + 6], v[i + 7], v[i + 8], v[i + 9], v[i + 10], v[i + 11]);
      return this;
    }
  }

  const K = {
    black: rgb('100e18'), rubber: rgb('1c1a26'), glass: rgb('1e2238'), chrome: rgb('c4cad8'), steel: rgb('7a8094'), tan: rgb('b98d5c'), red: rgb('ff2a38'), amber: rgb('ffae3c'), lamp: rgb('fff2cc'),
    gold: rgb('ffc93a'), skin: rgb('6d402c'), jeans: rgb('4a70b4'), cuff: rgb('a8c4ec'), hoodie: rgb('6a7184'), cap: rgb('24408c'), white: rgb('ffffff'), sole: rgb('d8dce8'), iron: rgb('2a2a38'), wood: rgb('5b3a2a'),
  };

  const WHEELS = [[-1, -1.95], [1, -1.95], [-1, 1.82], [1, 1.82]];     // side, place along the car
  const WHEEL = 0.45;
  function makeWheel() {
    const m = new Mesh();
    m.limb([-0.13, 0, 0], [0.13, 0, 0], WHEEL, WHEEL, K.rubber, 14);
    for (const s of [-1, 1]) {
      m.limb([s * 0.13, 0, 0], [s * 0.145, 0, 0], 0.31, 0.3, K.steel, 14);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; m.limb([s * 0.15, 0, 0], [s * 0.15, Math.cos(a) * 0.29, Math.sin(a) * 0.29], 0.045, 0.06, K.chrome, 4); }
      m.limb([s * 0.14, 0, 0], [s * 0.17, 0, 0], 0.09, 0.07, K.gold, 8);
    }
    return m;
  }

  // The side of the long car at a place along it
  const LONG = [[-2.95, 0.86, 1.1], [-2.8, 0.93, 1.17], [-2.3, 0.985, 1.2], [-1.1, 1, 1.23], [0, 1, 1.23], [1.4, 1, 1.22], [2.0, 0.985, 1.17], [2.6, 0.93, 1.06], [2.88, 0.85, 0.98]];
  const sideOf = (w, top) => [[w * 0.9, 0.28], [w, 0.42], [w, 0.84], [w * 0.975, top - 0.05], [w * 0.88, top], [0, top + 0.035]];

  // The long four-door. Doors, trunk lid, wheels, driver and leg are models of their own, because they move.
  function makeLong(main, second) {
    const body = new Mesh();
    const low = main.map((k) => k * 0.82);
    body.hull(LONG.map(([z, w, top]) => [z, sideOf(w, top)]), [low, main, main, second, second]);
    for (const s of [-1, 1]) {
      const x = s * 1.006;
      // What the open doors show: seats and wood
      body.quad([x, 0.42, -0.98], [x, 0.42, 1.24], [x, 1.16, 1.24], [x, 1.16, -0.98], rgb('2a1c1a'));
      for (const z of [-0.5, 0.62]) { body.quad([s * 1.01, 0.5, z], [s * 1.01, 0.5, z + 0.52], [s * 1.01, 0.72, z + 0.5], [s * 1.01, 0.72, z], K.tan); body.quad([s * 1.01, 0.7, z + 0.34], [s * 1.01, 0.7, z + 0.52], [s * 1.01, 1.13, z + 0.6], [s * 1.01, 1.13, z + 0.44], K.tan); }
      for (const [, z] of WHEELS) for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2; const b = (i + 1) / 10 * Math.PI * 2; const r = 0.535; const o = [s * 1.004, WHEEL, z];
        body.quad(o, [o[0], WHEEL + Math.cos(a) * r, z + Math.sin(a) * r], [o[0], WHEEL + Math.cos(b) * r, z + Math.sin(b) * r], o, K.black, { n: [s, 0, 0] });
      }
      body.box(s * 1.0, 0.3, -1.4, s * 1.03, 0.36, 1.3, K.chrome);
      // Lamps
      body.box(s * 0.5, 0.82, -2.975, s * 0.85, 0.99, -2.85, K.lamp, 1); body.box(s * 0.56, 0.48, -2.96, s * 0.76, 0.58, -2.85, K.lamp, 0.7);
      body.box(s * 0.68, 0.64, 2.7, s * 0.86, 0.93, 2.9, K.red, 0.75); body.box(s * 0.66, 0.6, 2.7, s * 0.88, 0.64, 2.92, K.chrome); body.box(s * 0.66, 0.93, 2.7, s * 0.88, 0.96, 2.9, K.chrome);
      body.box(s * 0.5, 0.27, 2.75, s * 0.74, 0.35, 2.95, K.chrome); body.box(s * 0.53, 0.285, 2.94, s * 0.71, 0.335, 2.96, K.black);
    }
    // The tall grille with a crown, bumpers, plate
    body.box(-0.42, 0.46, -3.02, 0.42, 1.21, -2.85, K.chrome);
    for (let i = -5; i <= 5; i++) body.box(i * 0.07 - 0.018, 0.5, -3.03, i * 0.07 + 0.018, 1.12, -3.015, K.iron);
    body.box(-0.06, 1.2, -2.98, 0.06, 1.27, -2.88, K.gold, 0.2); for (const i of [-1, 0, 1]) body.limb([i * 0.05, 1.25, -2.93], [i * 0.085, 1.38 + (i ? 0 : 0.03), -2.93], 0.03, 0.008, K.gold, 4, 0.2);
    body.box(-0.88, 0.3, -2.99, 0.88, 0.4, -2.8, K.chrome); body.box(-0.9, 0.38, 2.78, 0.9, 0.5, 2.93, K.chrome);
    body.box(-0.38, 0.6, 2.84, 0.38, 0.86, 2.895, K.black);
    body.quad([-0.3, 0.63, 2.9], [0.3, 0.63, 2.9], [0.3, 0.83, 2.9], [-0.3, 0.83, 2.9], K.white, { uv: small.plate, glow: 0.35 });
    body.box(-0.5, 0.9, 2.86, 0.5, 0.94, 2.91, K.chrome);
    // Under the trunk lid
    body.box(-0.72, 0.9, 2.02, 0.72, 1.13, 2.5, K.black);
    // Cabin: a dark floor, glass, a roof on wide pillars. The driver's window is open.
    const B = 0.875; const R = 0.7; const base = 1.225; const top = 1.8;
    body.quad([-B, base + 0.03, -1.05], [B, base + 0.03, -1.05], [B, base + 0.03, 1.5], [-B, base + 0.03, 1.5], K.black);
    const g = { glow: 0 };
    body.quad([-B, base, -1.15], [B, base, -1.15], [R, top, -0.42], [-R, top, -0.42], K.glass, g);
    body.quad([-B, base, 1.9], [B, base, 1.9], [R, top, 1.38], [-R, top, 1.38], second);
    body.quad([-B * 0.68, base + 0.12, 1.806], [B * 0.68, base + 0.12, 1.806], [R * 0.72, top - 0.09, 1.478], [-R * 0.72, top - 0.09, 1.478], K.glass, g);
    for (const s of [-1, 1]) {
      const low_ = (z) => [s * B, base, z]; const up = (z) => [s * R, top, z];
      body.quad(low_(-1.15), low_(-0.95), up(-0.34), up(-0.42), second);
      if (s > 0) body.quad(low_(-0.95), low_(0.08), up(0.02), up(-0.34), K.glass, g);
      else body.quad([0.1, base, 0.3], [-B, base, 0.3], [-R, top, 0.24], [0.1, top, 0.24], K.black);
      body.quad(low_(0.08), low_(0.22), up(0.16), up(0.02), second);
      body.quad(low_(0.22), low_(1.18), up(0.95), up(0.16), K.glass, g);
      body.quad(low_(1.18), low_(1.9), up(1.38), up(0.95), second);
      body.box(s * (B + 0.005), base - 0.02, -1.1, s * (B + 0.05), base + 0.025, 1.8, K.chrome);
      body.box(s * 0.99, 1.24, -0.92, s * 1.18, 1.4, -0.78, second);
    }
    body.hull([[-0.45, [[R, top], [R * 0.9, top + 0.05], [0, top + 0.07]]], [0.3, [[R, top], [R * 0.92, top + 0.07], [0, top + 0.1]]], [1.4, [[R, top], [R * 0.9, top + 0.04], [0, top + 0.055]]]], second);
    // Doors: the front one turns at its front, the rear one at its rear. Their hinge is at 0.
    const door = (s, from, to, hinge) => {
      const d = new Mesh();
      const a = [[1.012, 0.4], [1.018, 0.84], [0.992, 1.18]]; const cut = (z) => a.map(([x, y]) => [s * (x - 1), y, z - hinge]);
      const [p, q] = [cut(from), cut(to)];
      d.quad(p[0], q[0], q[1], p[1], main); d.quad(p[1], q[1], q[2], p[2], main);
      const inn = (c) => [c[0] - s * 0.07, c[1], c[2]];
      d.quad(inn(p[0]), inn(q[0]), inn(q[2]), inn(p[2]), K.tan);
      for (const c of [p, q]) d.quad(c[0], c[2], inn(c[2]), inn(c[0]), low);
      d.quad(p[2], q[2], inn(q[2]), inn(p[2]), K.chrome);
      const h = hinge === from ? to - 0.34 : from + 0.1;
      d.box(s * 0.018, 0.92, h - hinge, s * 0.045, 0.96, h + 0.24 - hinge, K.chrome);
      for (const c of [from, to]) d.box(s * 0.017, 0.4, c - hinge - 0.008, s * 0.021, 1.16, c - hinge + 0.008, low.map((k) => k * 0.6));
      return d;
    };
    const lid = new Mesh();
    lid.hull([[0, [[0.8, 0], [0.76, 0.05], [0, 0.07]]], [0.85, [[0.76, -0.17], [0.72, -0.12], [0, -0.095]]]], second);
    lid.box(-0.05, -0.1, 0.8, 0.05, -0.07, 0.87, K.chrome);
    return { body, lid, doors: [[-1, -0.98, 0.14, -0.98], [1, -0.98, 0.14, -0.98], [-1, 0.16, 1.24, 1.24], [1, 0.16, 1.24, 1.24]].map((d) => ({ side: d[0], hinge: d[3], rear: d[3] > 0, mesh: door(...d) })) };
  }

  function makeDriver() {
    const m = new Mesh();
    m.limb([-0.45, 0.9, 0.06], [-0.46, 1.24, 0.02], 0.2, 0.17, K.hoodie, 8);
    m.ball([-0.52, 1.43, -0.06], 0.125, K.skin, { squash: [0.92, 1.15, 1] });
    m.ball([-0.52, 1.49, -0.05], 0.135, K.cap, { squash: [0.95, 0.85, 1.02] });
    m.box(-0.62, 1.46, 0.04, -0.42, 1.49, 0.2, K.cap);
    m.box(-0.645, 1.42, -0.18, -0.4, 1.455, -0.06, K.black);
    for (let i = 0; i < 7; i++) m.ball([-0.56 + Math.cos(i / 6 * Math.PI) * 0.13, 1.25 - Math.sin(i / 6 * Math.PI) * 0.12, -0.16], 0.03, K.gold, { glow: 0.5, rings: 3, sides: 5 });
    m.limb([-0.64, 1.2, -0.02], [-0.5, 1.16, -0.42], 0.075, 0.06, K.hoodie, 6); m.ball([-0.48, 1.18, -0.48], 0.07, K.skin, { rings: 4, sides: 6 });
    return m;
  }

  // The left leg hangs over the sill of the window. Its joint is on the sill.
  function makeLeg() {
    const m = new Mesh();
    m.limb([0.42, -0.1, 0.1], [-0.16, 0.1, -0.02], 0.13, 0.115, K.jeans, 8);
    m.ball([-0.17, 0.1, -0.02], 0.12, K.jeans, { rings: 4, sides: 7 });
    m.limb([-0.17, 0.1, -0.02], [-0.56, -0.12, -0.16], 0.11, 0.09, K.jeans, 8);
    m.limb([-0.53, -0.1, -0.15], [-0.6, -0.14, -0.175], 0.105, 0.1, K.cuff, 8);
    m.limb([-0.58, -0.13, -0.17], [-0.68, -0.19, -0.2], 0.075, 0.08, K.white, 7);
    // A white high-top, the toe looks up
    m.limb([-0.69, -0.21, -0.17], [-0.8, 0.05, -0.28], 0.1, 0.075, K.white, 7);
    m.limb([-0.73, -0.24, -0.17], [-0.85, 0.04, -0.29], 0.085, 0.065, K.sole, 6);
    m.limb([-0.66, -0.15, -0.19], [-0.72, -0.02, -0.25], 0.07, 0.05, K.cap, 5);
    return m;
  }

  // All the other cars. Every kind: [length, width, height of the side, height of the roof, from and to of the cabin, how much the roof is narrower]
  const KINDS = {
    sedan: { l: 4.7, w: 1.84, side: 0.92, top: 1.42, cab: [-0.95, 1.55], rake: 0.55 },
    taxi: { l: 4.9, w: 1.9, side: 0.95, top: 1.5, cab: [-1.0, 1.6], rake: 0.5 },
    police: { l: 5, w: 1.94, side: 0.95, top: 1.48, cab: [-1.0, 1.6], rake: 0.5 },
    suv: { l: 5.0, w: 2.0, side: 1.1, top: 1.85, cab: [-1.05, 2.35], rake: 0.35 },
    van: { l: 5.4, w: 2.05, side: 1.15, top: 2.2, cab: [-1.9, 2.66], rake: 0.3 },
    truck: { l: 7.6, w: 2.3, side: 1.2, top: 2.3, cab: [-3.3, -1.7], rake: 0.25 },
    bus: { l: 10.5, w: 2.5, side: 1.3, top: 3.0, cab: [-5.1, 5.15], rake: 0.1 },
  };
  function makeCar(kind, hex) {
    const { l, w, side, top, cab, rake } = KINDS[kind];
    const m = new Mesh();
    const paint = rgb(hex); const low = paint.map((k) => k * 0.72);
    const h = l / 2; const W = w / 2;
    const cut = (k, y) => [[W * k * 0.92, 0.28], [W * k, 0.45], [W * k, y * 0.78], [W * k * 0.96, y - 0.03], [0, y + 0.02]];
    const nose = kind === 'bus' || kind === 'van' || kind === 'truck' ? side : side - 0.14;
    m.hull([[-h, cut(0.9, nose - 0.06)], [-h + 0.25, cut(0.98, nose)], [cab[0], cut(1, side)], [Math.min(h - 0.5, cab[1]), cut(1, side)], [h - 0.15, cut(0.98, side - 0.02)], [h, cut(0.9, side - 0.1)]], [low, paint, paint, paint]);
    // Cabin
    const B = W * 0.95; const R = W * (kind === 'bus' || kind === 'van' || kind === 'truck' ? 0.92 : 0.76);
    const [a, b] = cab; const e = kind === 'suv' || kind === 'van' || kind === 'bus' || kind === 'truck' ? 0.1 : rake;
    m.quad([-B, side, a], [B, side, a], [R, top, a + rake], [-R, top, a + rake], K.glass);
    m.quad([-B, side, b], [B, side, b], [R, top, b - e], [-R, top, b - e], kind === 'van' ? paint : K.glass);
    for (const s of [-1, 1]) {
      const sideAt = (t0, t1, color, o) => m.quad([s * B, side, mix(a, b, t0)], [s * B, side, mix(a, b, t1)], [s * R, top, mix(a + rake, b - e, t1)], [s * R, top, mix(a + rake, b - e, t0)], color, o);
      if (kind === 'van') { sideAt(0, 0.28, K.glass); sideAt(0.28, 1, paint); } else if (kind === 'bus') {
        for (let i = 0; i < 9; i++) { sideAt(i / 9, i / 9 + 0.09, rgb('ffdf9a'), { glow: 0.55 }); sideAt(i / 9 + 0.09, (i + 1) / 9, paint); }
      } else { sideAt(0, 0.05, paint); sideAt(0.05, 0.47, K.glass); sideAt(0.47, 0.53, paint); sideAt(0.53, 0.93, K.glass); sideAt(0.93, 1, paint); }
      for (const z of [-h * 0.62, h * 0.62]) { m.limb([s * (W - 0.2), 0.34, z], [s * (W + 0.02), 0.34, z], 0.35, 0.35, K.rubber, 9); m.limb([s * (W + 0.02), 0.34, z], [s * (W + 0.03), 0.34, z], 0.2, 0.2, K.steel, 7); }
      m.box(s * W * 0.5, nose * 0.62, -h - 0.02, s * W * 0.85, nose * 0.82, -h + 0.1, K.lamp, 1);
      m.box(s * W * 0.55, side * 0.62, h - 0.1, s * W * 0.87, side * 0.8, h + 0.02, K.red, 0.7);
    }
    m.box(-R, top, a + rake, R, top + 0.05, b - e, paint);
    m.box(-W * 0.9, 0.34, -h - 0.04, W * 0.9, 0.48, -h + 0.1, K.steel); m.box(-W * 0.9, 0.34, h - 0.1, W * 0.9, 0.48, h + 0.04, K.steel);
    m.box(-0.22, 0.52, h, 0.22, 0.64, h + 0.03, rgb('f0c040'), 0.2);
    const sign = (uv, y0, y1, z, wide_, glow) => m.quad([-wide_, y0, z], [wide_, y0, z], [wide_, y1, z], [-wide_, y1, z], K.white, { uv, glow });
    const sides = (uv, y0, y1, z0, z1, x, glow = 0) => { m.quad([-x, y0, z0], [-x, y0, z1], [-x, y1, z1], [-x, y1, z0], K.white, { uv, glow }); m.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], K.white, { uv, glow }); };
    if (kind === 'taxi') { m.box(-0.34, top + 0.05, 0.1, 0.34, top + 0.28, 0.32, rgb('ffe9a0'), 0.9); sign(small.taxi, top + 0.07, top + 0.27, 0.33, 0.32, 1); sides(small.taxiSide, 0.55, 0.78, -0.7, 0.9, W + 0.012); }
    if (kind === 'police') {
      for (const s of [-1, 1]) m.box(s * (W + 0.005), 0.42, -h + 0.5, s * (W + 0.014), 0.52, h - 0.5, rgb('1c3aa0'));
      sides(small.police, 0.56, 0.84, -0.75, 0.85, W + 0.016, 0.3);
      sign(small.police, 0.6, 0.8, h + 0.03, 0.42, 0.4);
      m.box(-0.62, top + 0.05, 0, 0.62, top + 0.1, 0.3, K.black); m.box(-0.6, top + 0.1, 0.02, -0.08, top + 0.24, 0.28, K.red, 1); m.box(0.08, top + 0.1, 0.02, 0.6, top + 0.24, 0.28, rgb('2a62ff'), 1);
    }
    if (kind === 'truck') {
      const box = rgb('f4f0e4');
      m.box(-W - 0.06, 0.95, -1.55, W + 0.06, 3.35, h, box); const uv = hex === '2f5fb0' ? small.truck2 : small.truck;
      sides(uv, 1.7, 2.4, -1.2, h - 0.4, W + 0.07); sign(uv, 2.2, 2.75, h + 0.01, W * 0.92, 0);
      m.box(-W * 0.9, 1.0, h, W * 0.9, 1.06, h + 0.02, K.steel);
      for (const s of [-1, 1]) m.box(s * W * 0.8, 3.1, h, s * W * 0.95, 3.2, h + 0.03, K.red, 0.8);
    }
    if (kind === 'bus') { sign(small.bus, 2.55, 2.9, h + 0.02, 0.9, 1); sign(small.bus, 2.55, 2.9, -h - 0.02, 0.9, 1); m.box(-0.8, 0.7, h, 0.8, 1.2, h + 0.03, K.steel); for (const s of [-1, 1]) m.box(s * (W + 0.004), 0.9, -h + 0.3, s * (W + 0.012), 1.15, h - 0.3, rgb('2b5fd0')); }
    return m;
  }

  // An officer leans out of the window and looks back
  function makeShooter() {
    const m = new Mesh(); const blue = rgb('2c4490');
    m.limb([0, 0, 0], [0.34, 0.34, 0.06], 0.2, 0.17, blue, 7); m.ball([0.42, 0.6, 0.08], 0.13, rgb('d8a27e')); m.box(0.29, 0.66, -0.06, 0.55, 0.76, 0.2, rgb('101a3c'));
    m.limb([0.4, 0.4, 0.12], [0.44, 0.44, 0.6], 0.07, 0.06, blue, 6); m.box(0.4, 0.42, 0.58, 0.48, 0.5, 0.92, K.black);
    return m;
  }

  const makeSprite = (uv, high) => { const w = high * uv.w / uv.h / 2; return new Mesh().quad([-w, 0, 0], [w, 0, 0], [w, high, 0], [-w, high, 0], K.white, { uv, glow: 0.3, n: [0, 0.3, 0.95] }); };

  function makeThings() {
    const cash = new Mesh(); const green = rgb('3fae5c');
    for (let i = 0; i < 3; i++) {
      const y = i * 0.15; cash.box(-0.42, y, -0.24, 0.42, y + 0.13, 0.24, green, 0.45); cash.box(-0.1, y - 0.004, -0.246, 0.1, y + 0.136, 0.246, rgb('f6f0d6'), 0.5);
    }
    cash.quad([-0.42, 0.436, 0.24], [0.42, 0.436, 0.24], [0.42, 0.436, -0.24], [-0.42, 0.436, -0.24], K.white, { uv: small.bill, glow: 0.5 });
    const brick = new Mesh(); brick.box(-0.44, 0, -0.27, 0.44, 0.34, 0.27, rgb('eef0f6'), 0.4);
    for (const z of [-0.275, 0.275]) brick.quad([-0.42, 0.02, z], [0.42, 0.02, z], [0.42, 0.32, z], [-0.42, 0.32, z], K.white, { uv: small.stamp, glow: 0.45 });
    brick.box(-0.45, -0.005, -0.06, 0.45, 0.346, 0.06, rgb('b58a50'), 0.3);
    const crown = new Mesh(); crown.limb([0, 0.4, -0.05], [0, 0.4, 0.05], 0.42, 0.42, rgb('e8a420'), 12, 0.5);
    for (const z of [-0.06, 0.06]) crown.quad([-0.4, 0, z], [0.4, 0, z], [0.4, 0.8, z], [-0.4, 0.8, z], K.white, { uv: small.crown, glow: 0.65 });
    return { cash, brick, crown };
  }

  /* ---------- Harlem, block by block ---------- */

  // One block: a cross street, then sixteen houses on both sides. Ahead is -z.
  function makeBlock(seed, parked) {
    const m = new Mesh(); const way = new Mesh(); let n = seed * 100;
    const luck = () => chance(n++);
    const shadeOf = (k) => [k, k, k];
    // The road
    const strip = (z0, z1, part) => way.quad([-CURB, 0, -z0], [CURB, 0, -z0], [CURB, 0, -z1], [-CURB, 0, -z1], K.white, { uv: { ...part, v0: 0.002, v1: 0.998 }, n: [0, 1, 0] });
    strip(0, CROSS, road.cross);
    const part = (BLOCK - CROSS) / 7;
    for (let i = 0; i < 7; i++) strip(CROSS + i * part, CROSS + (i + 1) * part, road.way);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) way.quad([s * (CURB + i * 20), 0, 0], [s * (CURB + i * 20 + 20), 0, 0], [s * (CURB + i * 20 + 20), 0, -CROSS], [s * (CURB + i * 20), 0, -CROSS], K.white, { uv: road.plain, n: [0, 1, 0] });
    for (const s of [-1, 1]) {
      // Sidewalk
      const tiles = 40; const t = (BLOCK - CROSS) / tiles;
      for (let i = 0; i < tiles; i++) m.quad([s * CURB, 0.16, -(CROSS + i * t)], [s * HOUSE, 0.16, -(CROSS + i * t)], [s * HOUSE, 0.16, -(CROSS + (i + 1) * t)], [s * CURB, 0.16, -(CROSS + (i + 1) * t)], K.white, { uv: city.walk, n: [0, 1, 0] });
      m.quad([s * CURB, 0, -CROSS], [s * CURB, 0, -BLOCK], [s * CURB, 0.16, -BLOCK], [s * CURB, 0.16, -CROSS], shadeOf(0.62));
      m.quad([s * CURB, 0, -CROSS], [s * 60, 0, -CROSS], [s * 60, 0.16, -CROSS], [s * CURB, 0.16, -CROSS], shadeOf(0.6));
      // Houses
      let last = -1;
      for (let i = 0; i < 16; i++) {
        let k = Math.floor(luck() * city.houses.length);
        if (k === last) k = (k + 1) % city.houses.length;
        last = k;
        const h = city.houses[k]; const uv = h.uv;
        const z0 = -(CROSS + i * LOT); const z1 = z0 - LOT; const high = uv.h / PX; const x = s * HOUSE; const deep = s * (HOUSE + 14);
        // From the street the picture must not be mirrored
        const [a, b] = s < 0 ? [z0, z1] : [z1, z0];
        m.quad([x, 0.16, a], [x, 0.16, b], [x, high, b], [x, high, a], K.white, { uv, n: [-s, 0, 0] });
        const w = city.walls[Math.floor(luck() * 4)];
        for (const z of [z0, z1]) m.quad([x, 0.16, z], [deep, 0.16, z], [deep, high, z], [x, high, z], K.white, { uv: { ...w, v0: w.v1 - (w.v1 - w.v0) * Math.min(1, high / 21.3) }, n: [0, 0, 1] });
        m.quad([x, high, z0], [deep, high, z0], [deep, high, z1], [x, high, z1], shadeOf(0.25), { n: [0, 1, 0] });
        m.box(x - s * 0.45, high - 0.5, z1 + 0.05, x + s * 0.1, high + 0.25, z0 - 0.05, rgb(['8a6a50', '6a4a44', '7a7890'][k % 3]));
        if (h.kind === 'stoop') {
          for (let j = 0; j < 4; j++) m.box(x, 0.16, (s < 0 ? z0 - 6.7 : z1 + 6.7) - (s < 0 ? 2.9 : -2.9), x - s * (1.9 - j * 0.45), 0.4 + j * 0.28, s < 0 ? z0 - 6.7 : z1 + 6.7, rgb('9a7660'));
        } else if (h.kind === 'church') {
          m.box(x - s * 0.1, high, z0 - 3.7, x + s * 4, high + 4, z1 + 3.7, rgb('94795f')); const o = [x + s * 1.9, high + 10, (z0 + z1) / 2];
          for (const [p, q] of [[[x - s * 0.1, z0 - 3.7], [x + s * 4, z0 - 3.7]], [[x + s * 4, z0 - 3.7], [x + s * 4, z1 + 3.7]], [[x + s * 4, z1 + 3.7], [x - s * 0.1, z1 + 3.7]], [[x - s * 0.1, z1 + 3.7], [x - s * 0.1, z0 - 3.7]]]) m.quad([p[0], high + 4, p[1]], [q[0], high + 4, q[1]], o, o, rgb('4a5a66'));
        } else {
          const color = rgb(h.color || 'ff5fae');
          if (h.kind === 'theater') m.box(x - s * 3, 4, z1 + 0.6, x, 5.5, z0 - 0.6, rgb('c8a060'), 0.3);
          else if (luck() > 0.35) {
            // Awning in stripes
            for (let j = 0; j < 8; j++) { const c0 = z0 - 0.6 - j * 1.22; m.quad([x - s * 0.05, 2.95, c0], [x - s * 0.05, 2.95, c0 - 1.22], [x - s * 1.5, 2.35, c0 - 1.22], [x - s * 1.5, 2.35, c0], j % 2 ? rgb('f0ead8') : color, { glow: 0.12 }); }
          }
          if (luck() > 0.45 || h.kind === 'theater') {
            const uvb = h.kind === 'theater' ? city.blades[2] : city.blades[Math.floor(luck() * city.blades.length)]; const bh = h.kind === 'theater' ? 9 : 5.6; const bw = bh * uvb.w / uvb.h; const z = z0 - 1.2; const y = 5.9;
            for (const dz of [0.12, -0.12]) { const [p, q] = s < 0 ? [x + 0.15, x + 0.15 + bw] : [x - 0.15 - bw, x - 0.15]; m.quad([p, y, z + dz], [q, y, z + dz], [q, y + bh, z + dz], [p, y + bh, z + dz], K.white, { uv: uvb, glow: 0.2 }); }
          }
          if (luck() > 0.5 && h.floors > 2) for (let f = 1; f <= h.floors - 1; f++) {
            // Fire escape
            const y = 4.1 + f * 3.28 - 0.3; const c = (z0 + z1) / 2;
            m.box(x, y, c - 2.3, x - s * 1.1, y + 0.09, c + 2.3, K.iron); m.box(x - s * 1.06, y + 0.85, c - 2.3, x - s * 1.12, y + 0.93, c + 2.3, K.iron);
            for (let j = -2; j <= 2; j++) m.box(x - s * 1.06, y, c + j * 1.13 - 0.03, x - s * 1.12, y + 0.9, c + j * 1.13 + 0.03, K.iron);
            m.quad([x - s * 0.5, y, c + (f % 2 ? 2 : -2)], [x - s * 0.9, y, c + (f % 2 ? 2 : -2)], [x - s * 0.9, y + 3.28, c - (f % 2 ? 1.4 : -1.4)], [x - s * 0.5, y + 3.28, c - (f % 2 ? 1.4 : -1.4)], K.iron);
          }
        }
        const roof = luck();
        if (roof > 0.72 && h.kind !== 'church') {
          // Water tank
          const o = [x + s * 4, high, (z0 + z1) / 2];
          for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.limb([o[0] + dx, high, o[2] + dz], [o[0] + dx * 0.9, high + 2.2, o[2] + dz * 0.9], 0.1, 0.1, K.iron, 4);
          m.limb([o[0], high + 2.2, o[2]], [o[0], high + 5, o[2]], 1.6, 1.5, rgb('6b4a36'), 9); m.limb([o[0], high + 5, o[2]], [o[0], high + 6.3, o[2]], 1.75, 0.05, rgb('3c2c2a'), 9);
        } else if (roof < 0.13) {
          const b_ = city.boards[Math.floor(luck() * 4)]; const c = z1 + 2; const [p, q] = s < 0 ? [x - 8, x + 0.4] : [x - 0.4, x + 8];
          m.quad([p, high + 1.2, c], [q, high + 1.2, c], [q, high + 5, c], [p, high + 5, c], K.white, { uv: b_, glow: 0.2 });
          for (const t_ of [0.15, 0.85]) m.box(mix(p, q, t_) - 0.1, high, c - 0.3, mix(p, q, t_) + 0.1, high + 4.6, c - 0.1, K.iron);
        }
      }
      // Houses along the cross street
      for (const z of [-CROSS, -BLOCK]) for (let i = 0; i < 3; i++) {
        const w = i === 0 && z === -CROSS && seed === 1 ? city.walls[0] : city.walls[(i + seed) % 4]; const x0 = s * (HOUSE + 14 + i * 11); const x1 = x0 + s * 11; const high = 14 + luck() * 8;
        m.quad([x0, 0, z - (z === -BLOCK ? 0 : 0.02)], [x1, 0, z], [x1, high, z], [x0, high, z], K.white, { uv: w, n: [0, 0, 1] });
      }
      if (seed % 2) { const x0 = s * (HOUSE + 0.8); const x1 = s * (HOUSE + 13); const [p, q] = s < 0 ? [x1, x0] : [x0, x1]; m.quad([p, 2, -BLOCK + 0.04], [q, 2, -BLOCK + 0.04], [q, 11, -BLOCK + 0.04], [p, 11, -BLOCK + 0.04], K.white, { uv: city.mural, glow: 0, n: [0, 0, 1] }); }
      // Lamps, trees, hydrants, cans
      for (let d = LAMP; d <= BLOCK; d += LAMP) {
        const x = s * (CURB + 0.55); const z = -d + 0.3;
        m.limb([x, 0.16, z], [x, 7.6, z], 0.1, 0.07, K.iron, 5); m.limb([x, 7.6, z], [x - s * 2.3, 8.1, z], 0.06, 0.05, K.iron, 4);
        m.box(x - s * 2.9, 7.98, z - 0.14, x - s * 2.1, 8.14, z + 0.14, K.iron); m.box(x - s * 2.85, 7.9, z - 0.12, x - s * 2.15, 7.98, z + 0.12, rgb('ffd9a0'), 1);
      }
      for (let d = CROSS + 14; d < BLOCK - 8; d += 12.5) {
        const x = s * (CURB + 1.1); const t_ = luck();
        if (t_ > 0.5) {
          const z = -d; const leaf = [rgb('3f7a45'), rgb('4d8a3e'), rgb('8a7a34')][Math.floor(luck() * 3)]; const r = 1.3 + luck() * 0.5;
          m.limb([x, 0.16, z], [x + 0.1, 3.4, z], 0.13, 0.09, K.wood, 5);
          m.ball([x, 4.3, z], r, leaf, { rings: 4, sides: 6 }); m.ball([x + 0.6, 3.8, z + 0.7], r * 0.7, leaf.map((c) => c * 0.8), { rings: 4, sides: 6 }); m.ball([x - 0.5, 5, z - 0.5], r * 0.72, leaf.map((c) => c * 1.15), { rings: 4, sides: 6 });
        } else if (t_ > 0.34) { m.limb([x, 0.16, -d], [x, 0.75, -d], 0.15, 0.13, rgb('d03a2a'), 7); m.ball([x, 0.78, -d], 0.15, rgb('d03a2a'), { rings: 4, sides: 6 }); m.limb([x - 0.24, 0.55, -d], [x + 0.24, 0.55, -d], 0.07, 0.07, rgb('e8c040'), 5); } else if (t_ > 0.18) m.limb([x, 0.16, -d], [x, 1, -d], 0.26, 0.32, rgb('3c5a48'), 7);
        else { m.box(x - 0.35, 0.16, -d - 0.3, x + 0.35, 1.25, -d + 0.3, rgb('c03028')); m.quad([x - 0.3, 0.6, -d + 0.31], [x + 0.3, 0.6, -d + 0.31], [x + 0.3, 1.15, -d + 0.31], [x - 0.3, 1.15, -d + 0.31], rgb('ffe9b0'), { glow: 0.5 }); }
      }
      // Parked cars
      for (let d = CROSS + 10; d < BLOCK - 8; d += 7.4) if (luck() > 0.42) m.add(parked[Math.floor(luck() * parked.length)], s * (EDGE + 1.28), 0, -d, s < 0 ? Math.PI : 0);
      // Traffic lights over the crossing
      const x = s * (CURB + 0.5); const z = s > 0 ? -CROSS - 0.6 : -0.6 + 1.2;
      if (s > 0) { m.limb([x, 0.16, z], [x, 6.4, z], 0.13, 0.1, K.iron, 6); m.limb([x, 6.2, z], [1.6, 6.7, z], 0.09, 0.06, K.iron, 5); for (const lx of [7, 3.2]) { m.box(lx - 0.2, 5.4, z - 0.15, lx + 0.2, 6.5, z + 0.15, rgb('d8a020')); m.box(lx - 0.13, 5.5, z + 0.14, lx + 0.13, 5.76, z + 0.17, rgb('3cff8a'), 1); m.box(lx - 0.13, 5.82, z + 0.14, lx + 0.13, 6.08, z + 0.17, rgb('5a4a18')); m.box(lx - 0.13, 6.14, z + 0.14, lx + 0.13, 6.4, z + 0.17, rgb('5a1c1c')); } }
    }
    return { m, way };
  }

  // The railway over the street, as on 125th Street
  function makeBridge() {
    const m = new Mesh(); const green = rgb('ffffff');
    for (let i = -5; i < 5; i++) for (const z of [-3.6, 3.6]) m.quad([i * 6, 7.2, z], [i * 6 + 6, 7.2, z], [i * 6 + 6, 8.9, z], [i * 6, 8.9, z], green, { uv: city.steel, n: [0, 0, 1] });
    m.box(-30, 7.1, -3.6, 30, 7.25, 3.6, rgb('20302c')); m.box(-30, 8.3, -3.5, 30, 8.4, 3.5, rgb('3a3a44'));
    for (const s of [-1, 1]) for (const z of [-3, 3]) { m.box(s * (CURB + 0.3), 0, z - 0.3, s * (CURB + 0.95), 7.2, z + 0.3, rgb('4a6456')); for (let i = 0; i < 4; i++) m.limb([s * (CURB + 0.6 - i * 0.9), 5.4 + Math.sqrt(i) * 0.95, z], [s * (CURB - 0.3 - i * 0.9), 5.4 + Math.sqrt(i + 1) * 0.95, z], 0.16, 0.16, rgb('4a6456'), 4); }
    return m;
  }
  function makeTrain() {
    const m = new Mesh();
    for (let i = 0; i < 5; i++) { const x = (i - 2.5) * 13; for (const z of [-1.5, 1.5]) m.quad([x, 8.7, z], [x + 12.6, 8.7, z], [x + 12.6, 12, z], [x, 12, z], K.white, { uv: city.train, n: [0, 0, 1] }); m.box(x, 11.9, -1.5, x + 12.6, 12.1, 1.5, K.steel); }
    return m;
  }

  /* ---------- Light and sky ---------- */

  // The sun never stands high: sunset, night, sunrise, and again.
  const SKIES = [
    { name: 'sunset', zenith: '3a2470', middle: 'c04a7c', horizon: 'ff9a4a', sun: 'ffe08a', high: 0.085, up: '9c8cbc', down: '74586a', beam: 'ffb070', power: 0.85, lamp: 0.35, fog: 'e0805c', stars: 0.15, wet: 0.3, glow: 0.75 },
    { name: 'night', zenith: '070920', middle: '141a44', horizon: '3a2c62', sun: 'f4ecd8', high: 0.27, up: '4a5290', down: '302c4c', beam: '7a8ad0', power: 0.25, lamp: 1, fog: '2a2450', stars: 1, wet: 0.5, glow: 1 },
    { name: 'sunrise', zenith: '3a5aa8', middle: 'e890a8', horizon: 'ffd08a', sun: 'fff4c8', high: 0.07, up: '92a0d0', down: '7a6a7c', beam: 'ffd0a0', power: 0.8, lamp: 0.22, fog: 'f0a890', stars: 0.05, wet: 0.24, glow: 0.65 },
  ].map((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, typeof v === 'string' && k !== 'name' ? rgb(v) : v])));
  const SKY_TIME = 70;              // seconds of one sky
  const SKY_FADE = 16;              // seconds from one to the next one
  function skyAt(time) {
    const at = time / SKY_TIME; const i = Math.floor(at);
    const a = SKIES[i % 3]; const b = SKIES[(i + 1) % 3]; const t = ease(1 - (1 - (at - i)) * SKY_TIME / SKY_FADE);
    const out = {};
    for (const k of Object.keys(a)) out[k] = k === 'name' ? a.name : Array.isArray(a[k]) ? a[k].map((v, j) => mix(v, b[k][j], t)) : mix(a[k], b[k], t);
    return out;
  }

  const DITHER = `
    float bayer(vec2 p) {
      p = mod(floor(p), 4.0);
      vec2 a = mod(p, 2.0); vec2 b = floor(p / 2.0);
      float x = a.x + a.y - 2.0 * a.x * a.y; float y = b.x + b.y - 2.0 * b.x * b.y;
      return (8.0 * x + 4.0 * a.y + 2.0 * y + b.y + 0.5) / 16.0;
    }
    vec3 pixel(vec3 c) { return floor(clamp(c, 0.0, 1.0) * 21.0 + bayer(gl_FragCoord.xy) * 0.96) / 21.0; }`;

  const SOLID_V = `
    attribute vec3 place; attribute vec3 normal; attribute vec4 color; attribute vec2 uv;
    uniform mat4 model; uniform mat4 view; uniform float flip;
    varying vec3 at; varying vec3 n; varying vec4 col; varying vec2 tex;
    void main() {
      vec4 p = model * vec4(place, 1.0);
      at = p.xyz; n = mat3(model[0].xyz, model[1].xyz, model[2].xyz) * normal; col = color; tex = uv;
      gl_Position = view * vec4(p.x, p.y * flip, p.z, 1.0);
    }`;
  const SOLID_F = `
    precision highp float;
    varying vec3 at; varying vec3 n; varying vec4 col; varying vec2 tex;
    uniform sampler2D picture; uniform vec3 eye; uniform float cut; uniform float gloss; uniform float wet; uniform float phase;
    uniform vec3 up; uniform vec3 down; uniform vec3 beam; uniform vec3 sunWay; uniform float lamp; uniform vec3 fog; uniform vec3 horizon; uniform vec3 zenith; uniform float glow; uniform vec3 head; uniform vec3 tint; uniform float burnt; uniform float fade;
    uniform vec4 lights[4]; uniform vec3 lightColor[4];
    ${DITHER}
    void main() {
      vec4 t = texture2D(picture, tex);
      if (cut > 0.5 && (t.a < 0.5 || fade > bayer(gl_FragCoord.xy))) discard;
      vec3 base = t.rgb * col.rgb * tint;
      float shine = max(col.a, cut > 0.5 ? 0.0 : t.a);
      vec3 to = eye - at; float far = length(to); vec3 v = to / far;
      vec3 m = normalize(n); if (dot(m, v) < 0.0) m = -m;
      vec3 light = mix(down, up, 0.5 + 0.5 * m.y) * 0.95;
      light += beam * max(dot(m, sunWay), 0.0) + vec3(0.16, 0.15, 0.2) * max(dot(m, v), 0.0);
      // Street lamps stand every ${LAMP} meters on both sides, so their light is only counted
      float dz = mod(phase - at.z + ${(LAMP / 2).toFixed(2)}, ${LAMP}.0) - ${(LAMP / 2).toFixed(2)};
      vec3 l = vec3(sign(at.x) * 8.9 - at.x, 7.8 - at.y, dz); float d2 = dot(l, l);
      float pool = lamp * 26.0 / (14.0 + d2 * 1.25) * (0.35 + 0.65 * max(dot(m, l) / sqrt(d2), 0.0)) * (1.0 - smoothstep(7.0, 13.0, at.y));
      light += vec3(1.0, 0.72, 0.42) * pool;
      for (int i = 0; i < 4; i++) {
        vec3 p = lights[i].xyz - at; float d = dot(p, p);
        light += lightColor[i] * (lights[i].w / (1.0 + d * 0.16)) * (0.4 + 0.6 * max(dot(m, p) / sqrt(d + 0.01), 0.0));
      }
      // The two lamps of our car
      float ahead = head.z - at.z;
      if (ahead > 0.0) { float w = (at.x - head.x) / (1.1 + ahead * 0.17); light += vec3(1.0, 0.93, 0.72) * head.y * exp(-w * w) * smoothstep(0.0, 4.0, ahead) * 7.0 / (7.0 + ahead) * (1.0 - smoothstep(0.0, 5.0, at.y)); }
      vec3 c = base * light;
      if (gloss > 0.0) {
        vec3 r = reflect(-v, m); float f = gloss * (0.25 + 0.75 * pow(1.0 - max(dot(m, v), 0.0), 3.0));
        c = mix(c, mix(horizon, zenith, clamp(r.y * 1.6, 0.0, 1.0)) * (0.6 + 0.5 * length(base)), f * step(shine, 0.3));
      }
      c = mix(c, base * (0.55 + 0.6 * glow), shine);
      c = mix(c, vec3(0.05, 0.04, 0.05) * (0.5 + length(light) * 0.4), burnt);
      float mist = 1.0 - exp(-pow(far / 185.0, 2.0) * 1.35);
      mist = max(mist, smoothstep(230.0, 290.0, far));
      vec3 haze = mix(fog, horizon, pow(max(dot(-v, vec3(0.0, 0.05, -1.0)), 0.0), 18.0));
      c = mix(c, haze, mist * (1.0 - shine * 0.35 * (1.0 - step(0.9, mist))));
      float alpha = 1.0;
      if (wet > 0.0) alpha = 1.0 - wet * (0.35 + 0.65 * pow(1.0 - max(v.y, 0.0), 3.0)) * (1.0 - mist);
      gl_FragColor = vec4(pixel(c), alpha);
    }`;

  const SKY_V = 'attribute vec2 place; varying vec2 p; void main() { p = place; gl_Position = vec4(place, 0.9999, 1.0); }';
  const SKY_F = `
    precision highp float;
    varying vec2 p; uniform vec3 right; uniform vec3 top; uniform vec3 front; uniform vec2 lens; uniform vec2 shift;
    uniform vec3 zenith; uniform vec3 middle; uniform vec3 horizon; uniform vec3 sun; uniform float high; uniform float stars; uniform float moon; uniform float time; uniform vec3 fog;
    ${DITHER}
    float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 q) { vec2 i = floor(q); vec2 f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec3 d = normalize(front + right * (p.x + shift.x) * lens.x + top * (p.y + shift.y) * lens.y);
      float h = max(d.y, 0.0);
      vec3 c = mix(horizon, middle, smoothstep(0.0, 0.24, h)); c = mix(c, zenith, smoothstep(0.16, 0.62, h));
      float az = atan(d.x, -d.z);
      vec2 s = vec2(az - mix(0.0, -0.3, moon), d.y - high); float r = length(s);
      c += sun * (0.34 * exp(-r * 7.0) * (1.0 - moon * 0.55));
      float star = step(0.9965, hash(floor(vec2(az, d.y) * 190.0))) * stars * smoothstep(0.08, 0.3, h) * step(0.0, -d.z); c += star * (0.6 + 0.4 * sin(time * 3.0 + az * 90.0));
      // Long flat clouds, lit from below
      vec2 q = vec2(az * 3.0 + time * 0.006, d.y * 15.0); float cloud = noise(q) * 0.6 + noise(q * 2.3 + 7.0) * 0.4;
      cloud = smoothstep(0.52, 0.72, cloud) * smoothstep(0.03, 0.12, h) * (1.0 - smoothstep(0.3, 0.7, h)) * 0.65;
      c = mix(c, mix(middle * 0.72, sun, clamp(0.5 - r * 0.9, 0.0, 0.5)), cloud * (1.0 - moon * 0.5));
      float size = mix(0.058, 0.034, moon);
      if (r < size) { c = mix(sun, vec3(1.0, 0.72, 0.35), (1.0 - moon) * (1.0 - smoothstep(-0.055, 0.02, s.y)) * 0.75); if (moon > 0.5 && noise(s * 90.0 + 3.0) > 0.66) c *= 0.84; }
      // Midtown at the end of the avenue
      for (int i = 0; i < 2; i++) {
        float k = float(i); float w = mix(70.0, 44.0, k); float id = floor(az * w + k * 9.0); float e = hash(vec2(id, 3.0 + k));
        float tall = (0.02 + 0.055 * e * e) * mix(1.25, 0.72, k); float f = fract(az * w + k * 9.0);
        if (e > 0.86 && abs(f - 0.5) < 0.09) tall += 0.022;
        if (d.y < tall) {
          vec3 b = mix(fog, zenith * 0.55, (0.2 + 0.2 * k) * smoothstep(0.0, 0.05, d.y)); vec2 g = vec2(az * w * 5.0, d.y * 260.0);
          if (hash(floor(g) + k) > 0.72 && fract(g.x) > 0.4 && fract(g.y) > 0.4) b = mix(b, vec3(1.0, 0.8, 0.45), (0.12 + 0.4 * moon) * smoothstep(0.02, 0.05, d.y));
          c = b;
        }
      }
      if (d.y < 0.0) c = fog * 0.6;
      gl_FragColor = vec4(pixel(c), 1.0);
    }`;

  const DUST_V = `
    attribute vec3 place; attribute vec4 color; attribute vec2 uv; uniform mat4 view; uniform vec3 eye; varying vec4 col; varying vec2 q; varying float far;
    void main() { col = color; q = uv; far = length(place - eye); gl_Position = view * vec4(place, 1.0); }`;
  const DUST_F = `
    precision highp float; varying vec4 col; varying vec2 q; varying float far; uniform float soft; uniform vec3 fog;
    ${DITHER}
    void main() {
      float r = length(q); float mist = 1.0 - exp(-pow(far / 185.0, 2.0) * 1.35);
      if (soft > 0.5) { float a = clamp(1.0 - r, 0.0, 1.0); a = floor(a * a * 7.0 + bayer(gl_FragCoord.xy)) / 7.0; gl_FragColor = vec4(col.rgb, a * col.a * (1.0 - mist * 0.7)); return; }
      if (r > 1.0 || col.a * 1.05 < bayer(gl_FragCoord.xy)) discard;
      gl_FragColor = vec4(pixel(mix(col.rgb, fog, mist)), 1.0);
    }`;

  /* ---------- Numbers for the camera ---------- */

  function times(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
    return o;
  }
  // Turned around y, then x, then z
  function stand(x, y, z, yaw = 0, pitch = 0, tilt = 0, size = 1) {
    const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(tilt), Math.sin(tilt)];
    return new Float32Array([
      (cy * cr + sy * sp * sr) * size, cp * sr * size, (-sy * cr + cy * sp * sr) * size, 0,
      (-cy * sr + sy * sp * cr) * size, cp * cr * size, (sy * sr + cy * sp * cr) * size, 0,
      sy * cp * size, -sp * size, cy * cp * size, 0, x, y, z, 1]);
  }

  /* ---------- The screen ---------- */

  let models = null;
  function makeAll() {
    makeCity(); makeRoad(); makeSmall();
    const cars = { sedan: ['b8bcc8', '30466e', '8a2030', '2c2c38', '3f6a5a'], taxi: ['f2b41c'], suv: ['20202a', 'd8d8e0', '5a3040'], van: ['e8e8f0', '3b5a8a'], truck: ['c83a2a', '2f5fb0'], bus: ['e8ecf4'], police: ['f2f4fa'] };
    models = { cars: {} };
    for (const [kind, list] of Object.entries(cars)) models.cars[kind] = list.map((c) => makeCar(kind, c));
    const parked = [...models.cars.sedan, ...models.cars.suv, models.cars.van[1]];
    // Parked cars belong to the street, whose picture has no plates or signs
    models.blocks = [0, 1, 2, 3].map((i) => makeBlock(i + 1, parked));
    Object.assign(models, { bridge: makeBridge(), train: makeTrain(), wheel: makeWheel(), driver: makeDriver(), leg: makeLeg(), shooter: makeShooter(), ...makeThings() });
    models.ladies = small.ladies.map((steps) => steps.map((uv) => makeSprite(uv, 1.95)));
    models.cops = small.cops.map((uv) => makeSprite(uv, 1.95));
    models.streets = small.streets.map((uv) => { const m = new Mesh(); m.box(-1.55, -0.3, -0.03, 1.55, 0.3, 0, rgb('0d6b3c')); return m.quad([-1.45, -0.26, 0.02], [1.45, -0.26, 0.02], [1.45, 0.26, 0.02], [-1.45, 0.26, 0.02], K.white, { uv, glow: 0.55 }); });
    models.bit = new Mesh().box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, K.white);
    models.paints = new Map();
  }
  function longIn(paint) {
    if (!models.paints.has(paint)) models.paints.set(paint, makeLong(rgb(PAINTS[paint][1]), rgb(PAINTS[paint][2])));
    return models.paints.get(paint);
  }

  function makeScreen(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const program = (v, f) => {
      const p = gl.createProgram();
      for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`the graphics did not start: ${gl.getShaderInfoLog(s)}`);
        gl.attachShader(p, s);
      }
      ['place', 'normal', 'color', 'uv'].forEach((name, i) => gl.bindAttribLocation(p, i, name));
      gl.linkProgram(p);
      const u = {}; const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < count; i++) { const { name } = gl.getActiveUniform(p, i); u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
      return { p, u };
    };
    const solid = program(SOLID_V, SOLID_F); const sky = program(SKY_V, SKY_F); const dust = program(DUST_V, DUST_F);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    const texture = (pic, far) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pic.w, pic.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(pic.data.buffer));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, far ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (far) { gl.generateMipmap(gl.TEXTURE_2D); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
      return t;
    };
    const pictures = { city: texture(city.sheet, true), road: texture(road.sheet, true), small: texture(small.sheet, false) };
    const buffers = new Map();
    function buffer(mesh) {
      let b = buffers.get(mesh);
      if (!b) { b = { at: gl.createBuffer(), count: mesh.v.length / 12 }; gl.bindBuffer(gl.ARRAY_BUFFER, b.at); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.v), gl.STATIC_DRAW); buffers.set(mesh, b); }
      return b;
    }
    const triangle = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, triangle); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const cloud = gl.createBuffer();
    const on = (count) => { for (let i = 0; i < 4; i++) if (i < count) gl.enableVertexAttribArray(i); else gl.disableVertexAttribArray(i); };

    let view = null; let cam = null; let bound = null; let picture = null;
    const screen = {
      gl,
      // eye and target are places, wide the vertical angle, shift moves the picture on the screen
      begin(eye, target, wide_, shift, light, time) {
        const aspect = canvas.width / canvas.height; const t = Math.tan(wide_ / 2);
        const back = V.norm(V.sub(eye, target)); const right = V.norm(V.cross([0, 1, 0], back)); const top = V.cross(back, right);
        const n = 0.3; const f = 420;
        const lens = new Float32Array([1 / (t * aspect), 0, 0, 0, 0, 1 / t, 0, 0, -shift[0], -shift[1], (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
        const look = new Float32Array([right[0], top[0], back[0], 0, right[1], top[1], back[1], 0, right[2], top[2], back[2], 0, -V.dot(right, eye), -V.dot(top, eye), -V.dot(back, eye), 1]);
        view = times(lens, look); cam = { eye, right, top, back };
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
        // Sky
        gl.useProgram(sky.p); on(1); gl.bindBuffer(gl.ARRAY_BUFFER, triangle); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        const moon = light.moon;
        for (const [k, v] of Object.entries({ right, top, front: back.map((b) => -b), zenith: light.zenith, middle: light.middle, horizon: light.horizon, sun: light.sun, fog: light.fog })) gl.uniform3fv(sky.u[k], v);
        gl.uniform2f(sky.u.lens, t * aspect, t); gl.uniform2f(sky.u.shift, -shift[0], -shift[1]);
        gl.uniform1f(sky.u.high, light.high); gl.uniform1f(sky.u.stars, light.stars); gl.uniform1f(sky.u.moon, moon); gl.uniform1f(sky.u.time, time);
        gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
        // What is the same for all the solid parts
        gl.useProgram(solid.p); const { u } = solid;
        gl.uniformMatrix4fv(u.view, false, view); gl.uniform3fv(u.eye, eye);
        for (const k of ['up', 'down', 'fog', 'horizon', 'zenith']) gl.uniform3fv(u[k], light[k]);
        gl.uniform3fv(u.beam, light.beam.map((b) => b * light.power)); gl.uniform3fv(u.sunWay, V.norm([moon * -0.5, 0.42, -1]));
        gl.uniform1f(u.lamp, light.lamp); gl.uniform1f(u.glow, light.glow); gl.uniform1f(u.phase, light.phase); gl.uniform3fv(u.head, light.head);
        gl.uniform4fv(u.lights, light.lights); gl.uniform3fv(u.lightColor, light.colors);
        gl.uniform1i(u.picture, 0); bound = null; picture = null;
        this.mirror(false); this.wet(0);
      },
      solids() { gl.useProgram(solid.p); on(4); bound = null; },
      mirror(is) { gl.uniform1f(solid.u.flip, is ? -1 : 1); },
      wet(power) { gl.uniform1f(solid.u.wet, power); if (power) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND); },
      draw(mesh, model, { pic = 'small', gloss = 0, tint = K.white, burnt = 0, fade = 0 } = {}) {
        const b = buffer(mesh);
        if (bound !== b) { gl.bindBuffer(gl.ARRAY_BUFFER, b.at); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 48, 12); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 48, 24); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 48, 40); bound = b; }
        if (picture !== pic) { gl.bindTexture(gl.TEXTURE_2D, pictures[pic]); picture = pic; gl.uniform1f(solid.u.cut, pic === 'small' ? 1 : 0); if (pic === 'road') gl.uniform1f(solid.u.cut, 0); }
        gl.uniformMatrix4fv(solid.u.model, false, model); gl.uniform1f(solid.u.gloss, gloss); gl.uniform3fv(solid.u.tint, tint); gl.uniform1f(solid.u.burnt, burnt); gl.uniform1f(solid.u.fade, fade);
        gl.drawArrays(gl.TRIANGLES, 0, b.count);
      },
      // how: solid (smoke, sparks), light (added) or shadow
      dust(list, how, fog) {
        if (!list.length) return;
        gl.useProgram(dust.p); on(4); gl.disableVertexAttribArray(1);
        gl.bindBuffer(gl.ARRAY_BUFFER, cloud); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 36, 28);
        gl.uniformMatrix4fv(dust.u.view, false, view); gl.uniform3fv(dust.u.eye, cam.eye); gl.uniform3fv(dust.u.fog, fog); gl.uniform1f(dust.u.soft, how === 'solid' ? 0 : 1);
        if (how !== 'solid') { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, how === 'light' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
        gl.drawArrays(gl.TRIANGLES, 0, list.length / 9);
        gl.disable(gl.BLEND); gl.depthMask(true); bound = null;
      },
      camera: () => cam,
      // A place in the world on the screen, from 0 to 1
      project(x, y, z) {
        const w = view[3] * x + view[7] * y + view[11] * z + view[15]; if (w < 0.1) return null;
        return [(view[0] * x + view[4] * y + view[8] * z + view[12]) / w / 2 + 0.5, 0.5 - (view[1] * x + view[5] * y + view[9] * z + view[13]) / w / 2];
      },
      close() { const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); },
    };
    return screen;
  }

  /* ---------- Parts of the page over the picture ---------- */

  const LOOK = `
    #game.jz { background: #000; font-size: 0.8125rem; line-height: 1.45; }
    #game.jz button { font: inherit; color: inherit; }
    .jz-hud { position: absolute; inset: 0; pointer-events: none; text-shadow: 0 1px 2px #000, 0 0 5px #000; transition: opacity 0.3s; }
    .jz-hud[data-off] { opacity: 0; }
    .jz-left { position: absolute; top: max(0.75rem, env(safe-area-inset-top)); left: max(1rem, env(safe-area-inset-left)); }
    .jz-points { font-size: 1.5rem; line-height: 1.15; font-weight: 700; color: #ffcf3f; font-variant-numeric: tabular-nums; }
    .jz-loot { display: flex; gap: 1.2ch; align-items: center; margin-top: 0.3rem; font-weight: 700; font-variant-numeric: tabular-nums; }
    .jz-loot span, .jz-cost span { display: inline-flex; align-items: center; gap: 0.6ch; white-space: nowrap; }
    #game.jz canvas.jz-icon { position: static; width: 20px; height: 20px; image-rendering: pixelated; }
    .jz-meter { width: 11rem; margin-top: 0.5rem; }
    .jz-meter div { height: 10px; border: 1px solid #e8ffee; background: rgb(0 0 0 / 0.6); }
    .jz-meter i { display: block; height: 100%; width: 0; background: #39ff7a; }
    .jz-right { position: absolute; top: max(0.75rem, env(safe-area-inset-top)); right: calc(max(0.5rem, env(safe-area-inset-right)) + 2.75rem); text-align: right; }
    .jz-street { display: inline-block; padding: 0.1rem 1ch; background: #0d6b3c; color: #fff; border: 1px solid #fff; font-weight: 700; text-shadow: none; }
    .jz-stars { margin-top: 0.3rem; font-size: 1.1rem; letter-spacing: 0.1em; color: #ff4a55; }
    .jz-speed { position: absolute; right: max(1rem, env(safe-area-inset-right)); bottom: max(0.75rem, env(safe-area-inset-bottom)); text-align: right; font-weight: 700; }
    .jz-speed b { font-size: 1.75rem; line-height: 1; font-variant-numeric: tabular-nums; }
    .jz-say { position: absolute; left: 50%; top: 24%; transform: translateX(-50%); width: max-content; max-width: min(calc(100% - 2rem), 52ch); text-align: center; font-weight: 700; }
    .jz-pop { position: absolute; left: 0; top: 0; font-weight: 700; white-space: nowrap; will-change: transform; }
    .jz-hurt { position: absolute; inset: 0; box-shadow: inset 0 0 5rem 1rem #ff2030; opacity: 0; pointer-events: none; }
    .jz-stick { position: absolute; width: 120px; height: 120px; margin: -60px 0 0 -60px; border: 2px solid rgb(232 255 238 / 0.55); border-radius: 50%; background: rgb(0 0 0 / 0.22); pointer-events: none; }
    .jz-stick i { position: absolute; left: 50%; top: 50%; width: 52px; height: 52px; margin: -26px 0 0 -26px; border-radius: 50%; background: rgb(232 255 238 / 0.7); }
    .jz-panel { position: absolute; display: flex; flex-direction: column; gap: 0.7rem; right: max(1rem, env(safe-area-inset-right)); top: 50%; transform: translateY(-50%); width: min(25rem, 46%); max-height: calc(100% - 1.5rem); overflow: auto; overscroll-behavior: contain; touch-action: pan-y; padding: 1rem; border: 1px solid #1a6b38; background: rgb(3 8 6 / 0.88); }
    .jz-panel h2 { color: #39ff7a; font-size: 1rem; }
    .jz-panel .jz-quiet { color: #7fce98; }
    .jz-panel .jz-loot { margin: 0; flex-wrap: wrap; font-size: 0.9375rem; }
    .jz-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 1ch; align-items: center; }
    .jz-row p, #game.jz .jz-panel p { position: static; text-shadow: none; }
    .jz-pips { color: #ffcf3f; letter-spacing: 0.12em; white-space: nowrap; }
    .jz-cost { display: inline-flex; flex-direction: column; align-items: flex-start; justify-content: center; min-width: 11ch; min-height: 2.75rem; padding: 0.15rem 1ch; border: 1px solid #39ff7a; background: #0a2a16; cursor: pointer; font-variant-numeric: tabular-nums; }
    .jz-cost:disabled { border-color: #2c4a38; background: none; color: #7f9a88; cursor: default; }
    .jz-cost:disabled canvas { opacity: 0.55; }
    .jz-paints { display: flex; flex-wrap: wrap; gap: 0.3rem; }
    .jz-paints button { position: relative; width: 2.75rem; height: 2.75rem; border: 2px solid #3a4a40; cursor: pointer; }
    .jz-paints button[aria-pressed=true] { border-color: #fff; outline: 2px solid #39ff7a; }
    .jz-paints button[data-locked]::after { content: ''; position: absolute; right: 2px; bottom: 2px; width: 9px; height: 9px; background: #ffcf3f; border: 2px solid #000; }
    .jz-go { min-height: 3rem; border: 0; background: #39ff7a; color: #000 !important; font-weight: 700 !important; font-size: 1rem !important; cursor: pointer; }
    .jz-go:hover, .jz-cost:not(:disabled):hover { background: #e8ffee; color: #000; }
    .jz-plain { min-height: 2.75rem; border: 1px solid #1a6b38; background: none; cursor: pointer; }
    .jz-foot { position: sticky; bottom: -1rem; margin: 0 -1rem -1rem; padding: 0.5rem 1rem 1rem; display: grid; background: rgb(3 8 6); }
    .jz-pause { top: 50%; left: 50%; right: auto; transform: translate(-50%, -50%); width: min(20rem, calc(100% - 2rem)); }
    @media (orientation: portrait) { .jz-panel:not(.jz-pause) { top: auto; left: 0; right: 0; bottom: 0; transform: none; width: auto; max-height: 62%; border-width: 1px 0 0; padding-bottom: max(1rem, env(safe-area-inset-bottom)); } }
    @media (max-width: 30rem) { .jz-meter { width: 8.5rem; } .jz-points { font-size: 1.25rem; } .jz-loot { flex-wrap: wrap; } .jz-hud .jz-left { max-width: 52%; } }
  `;

  const make = (tag, className, inside, words) => {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (words !== undefined) e.textContent = words;
    if (inside) inside.appendChild(e);
    return e;
  };
  const number = (n) => Math.floor(n).toLocaleString('en-US');

  function icon(kind, inside) {
    const c = make('canvas', 'jz-icon', inside); c.width = 16; c.height = 16; c.setAttribute('aria-hidden', 'true');
    const p = new Pic(16, 16);
    if (kind === 'cash') { p.area(0, 4, 16, 12, pack('2f9e52')); p.area(1, 5, 15, 11, pack('7ee08a')); p.area(6, 4, 10, 12, pack('f6f0d6')); p.write('$', 7, 6, pack('14602c')); } else if (kind === 'bricks') { p.area(0, 3, 16, 13, pack('9a7a4a')); p.area(1, 4, 15, 12, C.pure); p.area(6, 3, 9, 13, pack('b58a50')); } else { p.blob(8, 8, 8, 8, C.gold, 0.6); p.poly([[3, 12], [3, 5], [6, 8], [8, 3], [10, 8], [13, 5], [13, 12]], C.gold[3]); }
    const pen = c.getContext('2d'); const image = pen.createImageData(16, 16); new Uint32Array(image.data.buffer).set(p.data); pen.putImageData(image, 0, 0);
    return c;
  }
  const KINDS_OF_LOOT = ['points', 'cash', 'bricks'];
  const worth = (kind, n) => (kind === 'cash' ? `$${number(n)}` : number(n));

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

  // What is kept in the browser between the rides
  function loadGarage() {
    const fresh = { points: 0, cash: 0, bricks: 0, speed: 0, grip: 0, armor: 0, paint: 0, paints: [0], record: 0, rides: 0 };
    try {
      const kept = JSON.parse(localStorage.getItem('juelz-garage')) || {};
      for (const k of Object.keys(fresh)) if (k !== 'paints' && Number.isFinite(kept[k])) fresh[k] = Math.max(0, kept[k]);
      if (Array.isArray(kept.paints)) fresh.paints = [...new Set([0, ...kept.paints.filter((p) => PAINTS[p])])];
      for (const k of ['speed', 'grip', 'armor']) fresh[k] = clamp(Math.floor(fresh[k]), 0, LEVELS);
      if (!fresh.paints.includes(fresh.paint)) fresh.paint = 0;
    } catch { /* private window: nothing is kept */ }
    return fresh;
  }

  /* ---------- The game ---------- */

  return function start({ audio, music = 'juelz.mp3', calm = false, letters = [], onReady, onEnd }) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    if (!models) makeAll();
    const screen = makeScreen(canvas);
    if (!screen) throw new Error('this browser does not show 3D graphics (WebGL), the game needs it');

    const root = document.createElement('div');
    root.id = 'game'; root.className = 'jz'; root.tabIndex = -1;
    root.setAttribute('role', 'application');
    root.setAttribute('aria-label', 'Game Juelz. Left and right arrows steer, up is gas, down is brake, P pauses.');
    make('style', '', root, LOOK);
    root.appendChild(canvas);
    const fall = make('canvas', '', root); fall.id = 'game-fall'; fall.setAttribute('aria-hidden', 'true');
    const hurt = make('div', 'jz-hurt', root);
    const hud = make('div', 'jz-hud', root); hud.dataset.off = '';
    const left = make('div', 'jz-left', hud);
    const pointsText = make('div', 'jz-points', left);
    const loot = make('div', 'jz-loot', left);
    const cashBox = make('span', '', loot); icon('cash', cashBox); const cashText = make('b', '', cashBox);
    const brickBox = make('span', '', loot); icon('bricks', brickBox); const brickText = make('b', '', brickBox);
    const meter = make('div', 'jz-meter', left); const meterText = make('span', '', meter, 'damage'); const meterBar = make('i', '', make('div', '', meter));
    const right = make('div', 'jz-right', hud);
    const streetText = make('div', 'jz-street', right); const starText = make('div', 'jz-stars', right);
    const speedBox = make('div', 'jz-speed', hud); const speedText = make('b', '', speedBox); speedBox.appendChild(document.createTextNode(' mph'));
    const words = make('div', 'jz-say', hud); words.setAttribute('role', 'status');
    const stick = make('div', 'jz-stick', root); const knob = make('i', '', stick); stick.hidden = true;
    const panel = make('section', 'jz-panel', root); panel.setAttribute('aria-label', 'Garage'); panel.hidden = true;
    const pausePanel = make('section', 'jz-panel jz-pause', root); pausePanel.setAttribute('aria-label', 'Pause'); pausePanel.hidden = true;
    const close = make('button', '', root, '×'); close.id = 'game-close'; close.type = 'button'; close.setAttribute('aria-label', 'End the game');
    document.documentElement.classList.add('playing');
    document.body.appendChild(root);

    const touch = matchMedia('(pointer: coarse)').matches;
    let W; let H; let scale; let tall;
    function resize() {
      const dpr = devicePixelRatio || 1;
      const width = Math.max(1, Math.round(root.clientWidth * dpr)); const height = Math.max(1, Math.round(root.clientHeight * dpr));
      tall = height > width;
      const size = Math.max(1, Math.round(tall ? width / 290 : height / 320));
      W = Math.ceil(width / size); H = Math.ceil(height / size); scale = size / dpr;
      canvas.width = W; canvas.height = H;
      canvas.style.width = `${W * scale}px`; canvas.style.height = `${H * scale}px`;
      restStick();
    }

    /* ----- State ----- */

    const garage = loadGarage();
    const save = () => { try { localStorage.setItem('juelz-garage', JSON.stringify(garage)); } catch { /* private window */ } };
    let state = 'loading';          // loading, garage, leaving, riding, dying, boom, over
    let paused = false;
    let since = 0;                  // seconds in this state
    let clock = Math.random() * SKY_TIME * 3;   // the sky
    let now = 0;                    // seconds of the game
    let last = null;                // what the last ride brought
    const best = { points: 0, meters: 0, cash: 0, bricks: 0, rides: 0 };

    const me = { s: 60, x: 3.5, v: 0, vx: 0, yaw: 0, tilt: 0, pitch: 0, jump: 0, damage: 0, safe: 0, lid: 0, door: 1, turn: 0, burnt: 0 };
    let ride = null;
    const freshRide = () => ({ time: 0, meters: 0, points: 0, cash: 0, bricks: 0, heat: 0, crashes: 0, from: me.s });
    let cars = []; let ladies = []; let items = []; let bullets = []; let spilled = []; let puffs = []; let bits = []; let pops = [];
    let nextCar = 40; let nextAgainst = 60; let nextLady = 90; let nextLoot = 40; let nextPolice = 14; let nextBlock = 700;
    let shake = 0; let flash = 0; let boomAt = null;
    const input = { left: false, right: false, up: false, down: false, x: 0, y: 0 };

    const street = (s) => 110 + ((Math.floor(s / BLOCK) % 46) + 46) % 46;
    const hard = () => clamp(ride.time / 150);
    const stars = () => (ride ? clamp(Math.floor((ride.time - 12) / 32) + 1 + (ride.heat > 0 ? 1 : 0), 0, 5) : 0);

    /* ----- Sound ----- */

    let song = null; let source = null; let volume = null; let songStart = 0; let noise = null; let siren = null;
    const sounding = () => audio && audio.state === 'running';
    function playSong() {
      if (!song || !audio || source || state === 'over') return;
      source = audio.createBufferSource(); volume = audio.createGain(); volume.gain.value = MUSIC;
      source.buffer = song; source.loop = true; source.loopStart = FIRST_BEAT; source.loopEnd = Math.min(song.duration, FIRST_BEAT + LOOP * 60 / BPM);
      source.connect(volume); volume.connect(audio.destination);
      songStart = audio.currentTime + 0.05; source.start(songStart);
    }
    // The nodding follows what is heard, wireless headphones play later.
    function beatNow() {
      const t = source && sounding() ? audio.currentTime - songStart - clamp(audio.outputLatency || 0, 0, 0.4) : now;
      return (t - FIRST_BEAT) * BPM / 60;
    }
    function tone(type, from, to, length, level, wait = 0) {
      if (!sounding()) return;
      const at = audio.currentTime + wait; const gain = audio.createGain(); const osc = audio.createOscillator();
      osc.type = type; osc.frequency.setValueAtTime(from, at); osc.frequency.exponentialRampToValueAtTime(to, at + length);
      gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(level, at + 0.01); gain.gain.exponentialRampToValueAtTime(0.001, at + length);
      osc.connect(gain); gain.connect(audio.destination); osc.start(at); osc.stop(at + length + 0.02);
    }
    function hiss(from, to, length, level) {
      if (!sounding()) return;
      if (!noise) { noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const at = audio.currentTime; const s = audio.createBufferSource(); const f = audio.createBiquadFilter(); const g = audio.createGain();
      s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + length);
      g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(0.001, at + length);
      s.connect(f); f.connect(g); g.connect(audio.destination); s.start(at, Math.random() * 0.5); s.stop(at + length + 0.02);
    }
    const sounds = {
      cash: () => tone('triangle', 620, 930, 0.09, 0.09), crown: () => [1568, 2093].forEach((f, i) => tone('triangle', f, f, 0.14, 0.06, i * 0.05)),
      brick: () => [523, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.14, 0.08, i * 0.05)), shot: () => hiss(5200, 500, 0.12, 0.16), ping: () => { tone('square', 2400, 900, 0.06, 0.05); hiss(3000, 900, 0.08, 0.12); },
      crash: () => { hiss(2600, 120, 0.5, 0.5); tone('sawtooth', 150, 45, 0.3, 0.2); }, boom: () => { hiss(1600, 50, 1.7, 0.9); tone('sine', 120, 28, 1.1, 0.6); },
      horn: () => { tone('square', 349, 345, 0.3, 0.035); tone('square', 440, 436, 0.3, 0.035); }, buy: () => [392, 523, 659, 784].forEach((f, i) => tone('square', f, f, 0.12, 0.035, i * 0.07)),
    };
    // The siren is quiet, it gets louder with a police car nearby.
    function wail(level) {
      if (!sounding()) return;
      if (!siren) { if (level < 0.01) return; siren = { osc: audio.createOscillator(), gain: audio.createGain() }; siren.osc.type = 'triangle'; siren.gain.gain.value = 0; siren.osc.connect(siren.gain); siren.gain.connect(audio.destination); siren.osc.start(); }
      siren.osc.frequency.setTargetAtTime(760 + Math.sin(now * 4.2) * 260, audio.currentTime, 0.03); siren.gain.gain.setTargetAtTime(level * 0.035, audio.currentTime, 0.2);
    }

    /* ----- Words over the picture ----- */

    function pop(what, x, y, s, color = '#fff', big = false, sum = 0) {
      // Bundles taken one after another add up in one sign
      const old = sum && pops.find((p) => p.sum && p.age < 0.7);
      if (old) { old.sum += sum; old.e.textContent = `+$${number(old.sum)}`; old.age = Math.min(old.age, 0.1); return; }
      if (pops.length > 7) pops.shift().e.remove();
      const e = make('div', 'jz-pop', hud, what); e.style.color = color; e.style.fontSize = big ? '1.25rem' : '0.9375rem';
      pops.push({ e, x, y, s, sum, age: 0 });
    }
    let shown = null;
    const say = (what) => { if (what !== shown) { shown = what; words.textContent = what; } };
    function puff(x, y, s, count, o) {
      if (calm) count = Math.ceil(count / 2);
      const { spread = 1, rise = 1, size = 0.3, grow = 1, life = 0.8, colors, v = 0, fall: g = 0, mixed = 0 } = o;
      for (let i = 0; i < count && puffs.length < 420; i++) puffs.push({ x, y, s, vx: roll(-spread, spread), vy: roll(0.2, 1) * rise, vs: v + roll(-spread, spread), size: size * roll(0.6, 1.3), grow, age: 0, life: life * roll(0.6, 1.3), colors, g, off: roll(-mixed, mixed) });
    }
    const SPARK = [[1, 1, 0.85], [1, 0.8, 0.3], [1, 0.45, 0.1]]; const SMOKE = [[0.42, 0.4, 0.46], [0.3, 0.28, 0.34], [0.2, 0.19, 0.24]]; const FIRE = [[1, 0.97, 0.7], [1, 0.72, 0.2], [0.95, 0.32, 0.08], [0.25, 0.2, 0.22]];

    /* ----- Who comes onto the road ----- */

    const SEEN = 245;
    const half = (c) => KINDS[c.kind].l / 2;
    const clear = (x, s, room) => !cars.some((c) => Math.abs(c.x - x) < 2.4 && Math.abs(c.s - s) < room + half(c));
    function addCar(kind, x, s, v, more = {}) {
      const c = { kind, look: Math.floor(Math.random() * models.cars[kind].length), x, lane: x, s, v, want: Math.abs(v), way: v < 0 ? -1 : 1, yaw: 0, tilt: 0, pitch: 0, y: 0, vx: 0, vy: 0, fly: false, ...more };
      cars.push(c); return c;
    }
    const someCar = () => { const r = Math.random(); return r < 0.34 ? 'sedan' : r < 0.58 ? 'taxi' : r < 0.76 ? 'suv' : r < 0.87 ? 'van' : r < 0.95 ? 'truck' : 'bus'; };
    function traffic(dt) {
      nextCar -= Math.max(4, me.v - 14) * dt;
      if (nextCar <= 0) {
        nextCar = mix(34, 17, hard()) * roll(0.6, 1.4);
        const x = pick([0, 3.5, 7]); const s = me.s + SEEN;
        // One of our lanes always stays free next to the others
        const beside = [0, 3.5, 7].filter((l) => l !== x && !clear(l, s, 13)).length;
        if (beside < 2 && clear(x, s, 9) && !items.some((i) => i.block && Math.abs(i.s - s) < 60)) addCar(someCar(), x, s, { 0: 16, 3.5: 14.5, 7: 13 }[x] * roll(0.95, 1.05));
      }
      nextAgainst -= (me.v + 15) * dt;
      if (nextAgainst <= 0) { nextAgainst = mix(95, 52, hard()) * roll(0.6, 1.5); const x = pick([-7, -3.5]); if (clear(x, me.s + SEEN, 9)) addCar(someCar(), x, me.s + SEEN, x < -5 ? -13 : -15); }
      // Ladies stroll on the lines between the lanes, the others drive around them.
      nextLady -= me.v * dt;
      if (nextLady <= 0) {
        nextLady = mix(150, 75, hard()) * roll(0.6, 1.3);
        const line = pick([-5.25, -1.75, 1.75, 1.75, 5.25, 5.25, 8.6]); const count = Math.random() < 0.3 ? 2 : 1;
        for (let i = 0; i < count; i++) ladies.push({ x: line + i * 0.7, s: me.s + SEEN + i * 1.6, who: Math.floor(Math.random() * LADIES.length), step: Math.random() * 4, vx: Math.random() < hard() * 0.5 ? roll(-0.35, 0.35) : 0, home: line, away: 0, y: 0 });
      }
      nextLoot -= me.v * dt;
      if (nextLoot <= 0) { nextLoot = roll(36, 58); placeLoot(me.s + SEEN - 30); }
      // Police
      if (stars() > 0) {
        nextPolice -= dt;
        const most = [0, 1, 1, 2, 2, 3][stars()];
        if (nextPolice <= 0) {
          nextPolice = mix(9, 4.5, hard()) * roll(0.8, 1.3);
          const chasing = cars.filter((c) => c.cop && !c.fly && !c.leaving).length;
          if (chasing < most) { const side = me.x > 0 ? -1 : 1; addCar('police', clamp(me.x + side * 3.6, -7, 7), me.s - 26, me.v + 9, { cop: true, side, slot: roll(10, 15), wait: roll(1.2, 2), stay: roll(13, 20), aim: 0, shots: 0, out: 0 }); }
        }
        if (stars() >= 3) { nextBlock -= me.v * dt; if (nextBlock <= 0) { nextBlock = roll(900, 1500); roadblock(me.s + SEEN + 10); } }
      }
    }
    function placeLoot(s) {
      const r = Math.random();
      // The lanes against the traffic pay better
      const against = Math.random() < 0.28; const x = against ? pick([-7, -3.5]) : pick([0, 3.5, 7]);
      if (r < 0.48) { const n = 3 + Math.floor(Math.random() * 4); const to = Math.random() < 0.35 ? clamp(x + pick([-3.5, 3.5]), -7, 7) : x; for (let i = 0; i < n; i++) items.push({ kind: 'cash', x: mix(x, to, ease(i / Math.max(1, n - 1))), s: s + i * 5.5 }); } else if (r < 0.7) { const n = 5; const to = clamp(x + pick([-3.5, 3.5]), -7, 7); for (let i = 0; i < n; i++) items.push({ kind: 'crown', x: mix(x, to, ease(i / (n - 1))), s: s + i * 6 }); } else { const n = against ? 3 : Math.random() < 0.3 ? 2 : 1; for (let i = 0; i < n; i++) items.push({ kind: 'brick', x, s: s + i * 6 }); }
    }
    function roadblock(s) {
      const free = pick([0, 3.5, 7]);
      cars = cars.filter((c) => c.way < 0 || c.cop || c.s < s - 90 || Math.abs(c.x - free) < 1);
      items = items.filter((i) => Math.abs(i.s - s) > 12);
      for (const x of [0, 3.5, 7]) if (x !== free) addCar('police', x, s, 0, { parked: true, yaw: Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1) + roll(-0.25, 0.25), want: 0 });
      items.push({ block: true, x: 99, s });
      for (const x of [0, 3.5, 7]) if (x !== free) ladies.push({ officer: true, x: x + roll(-0.4, 0.4), s: s + 1.9, wait: roll(0, 0.8), shots: 0, step: 0, vx: 0, home: x, away: 0, y: 0, fire: 0 });
      pop('ROADBLOCK', me.x, 4, me.s + 20, '#ff6a72', true);
    }

    /* ----- What can happen ----- */

    function damage(amount) {
      if (state !== 'riding') return;
      me.damage = Math.min(100, me.damage + amount * armor(garage.armor));
      hurt.style.opacity = 0.75; setTimeout(() => { hurt.style.opacity = 0; }, 90);
      if (me.damage >= 100) die();
    }
    // Part of what is in the trunk flies out on the street
    function spill(part) {
      const points = Math.floor(ride.points * LOSS.points * part); const cash = Math.floor(ride.cash * LOSS.cash * part / CASH) * CASH; const bricks = Math.min(ride.bricks, Math.round(ride.bricks * LOSS.bricks * part + 0.2));
      ride.points -= points; ride.cash -= cash; ride.bricks -= bricks; me.lid = 1;
      const list = [...Array(Math.min(12, Math.ceil(cash / CASH))).fill('cash'), ...Array(Math.min(6, bricks)).fill('brick'), ...Array(Math.min(4, Math.ceil(points / 400))).fill('crown')];
      for (const kind of list) spilled.push({ kind, x: me.x + roll(-0.5, 0.5), y: 1.2, s: me.s - 2.4, vx: roll(-4.5, 4.5), vy: roll(4, 9), vs: me.v * roll(0.65, 1), a: roll(0, 6), b: roll(-9, 9), age: 0 });
      const lost = [points && `-${number(points)}`, cash && `-$${number(cash)}`, bricks && `-${bricks} brick${bricks > 1 ? 's' : ''}`].filter(Boolean).join('  ');
      if (lost) pop(lost, me.x, 2.6, me.s, '#ff6a72', true);
    }
    function toss(c, vx, vs, power) {
      if (c.fly) return;
      c.fly = true; c.vx = vx; c.v = vs; c.vy = 3 + power * 5; c.ry = roll(-1, 1) * (2 + power * 4); c.rr = Math.sign(vx || 1) * -roll(0.5, 1) * (1 + power * 4); c.rp = roll(-1, 1) * power * 2; c.age = 0; c.cop = false;
      puff(c.x, 0.9, c.s, 12, { spread: 5, rise: 5, size: 0.13, grow: 0, life: 0.6, colors: SPARK, v: vs, fall: 12 });
      for (let i = 0; i < 6; i++) bits.push({ x: c.x, y: 0.8, s: c.s, vx: roll(-6, 6) + vx * 0.5, vy: roll(3, 8), vs: vs + roll(-5, 5), size: roll(0.12, 0.4), a: 0, b: roll(-12, 12), age: 0, color: pick([K.steel, K.glass, K.black, [0.7, 0.7, 0.75]]) });
    }
    function crash(c, side) {
      const size = KINDS[c.kind]; const dx = c.x - me.x; const hit = me.v - c.v; const weight = c.kind === 'bus' || c.kind === 'truck' ? 0.6 : 1;
      if (me.safe > 0 && side) { me.vx = -Math.sign(dx) * 3; return; }
      ride.crashes++; sounds.crash(); shake = side ? 0.35 : 1; me.safe = 0.9;
      if (side) {
        toss(c, Math.sign(dx) * 7 * weight, c.v + 2, 0.3 * weight); me.vx = -Math.sign(dx) * 6.5; me.v *= 0.9;
        damage(DAMAGE.side); if (state === 'riding') spill(0.4);
      } else {
        const force = clamp(Math.abs(hit) / 28, 0.35, 1.3);
        toss(c, (dx ? Math.sign(dx) : 1) * roll(4, 9) * weight, c.v + hit * (c.way < 0 ? 0.55 : 1.05), force * weight); me.v = Math.max(6, me.v * 0.42); me.pitch = 0.12; flash = 0.12;
        damage(c.way < 0 ? DAMAGE.head : DAMAGE.rear * force); if (state === 'riding') spill(c.way < 0 ? 1.4 : 1);
      }
      puff(me.x + dx / 2, 0.8, c.s - size.l / 2 * (side ? 0 : 1), 16, { spread: 7, rise: 6, size: 0.12, grow: 0, life: 0.5, colors: SPARK, v: me.v, fall: 14 });
    }
    function startle(l) {
      if (l.away) return;
      l.away = l.x === me.x ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(l.x - me.x); l.vy = 5.5;
      if (l.officer) { pop('!', l.x, 2.4, l.s, '#fff'); return; }
      const lost = Math.min(LADY, Math.floor(ride.points)); ride.points -= lost; ride.heat = 20; me.v *= 0.75; sounds.horn();
      pop(pick(['WATCH IT!', 'HEY!', 'ARE YOU CRAZY?!']), l.x, 2.5, l.s, '#ff9ad0', true);
      if (lost) pop(`-${number(lost)}`, me.x, 2.6, me.s, '#ff6a72', true);
    }
    function shoot(x, y, s, target, vs) {
      const dist = s - me.s; const t = dist / (me.v - vs);
      bullets.push({ x, y, s, vx: (target - x) / Math.max(0.1, t), vs, vy: (0.75 - y) / Math.max(0.1, t) });
      sounds.shot(); puff(x, y, s - 0.3, 2, { spread: 0.5, rise: 0.3, size: 0.22, grow: -1, life: 0.09, colors: [[1, 1, 0.8]], v: me.v });
    }
    function die() {
      state = 'dying'; since = 0; say('The engine is gone...'); releaseStick();
    }
    function explode() {
      state = 'boom'; since = 0; say(''); sounds.boom(); shake = 2; flash = 0.3; me.burnt = 1; me.v = 0; boomAt = { x: me.x, s: me.s };
      puff(me.x, 1, me.s, 150, { spread: 8, rise: 11, size: 0.5, grow: 1.9, life: 1.15, colors: FIRE, mixed: 0.5 });
      puff(me.x, 1.5, me.s, 60, { spread: 4.5, rise: 8, size: 0.75, grow: 1.9, life: 2.4, colors: SMOKE, mixed: 0.6 });
      const paint = rgb(PAINTS[garage.paint][1]);
      for (let i = 0; i < 46; i++) bits.push({ x: me.x + roll(-1, 1), y: roll(0.4, 1.5), s: me.s + roll(-2.5, 2.5), vx: roll(-11, 11), vy: roll(5, 17), vs: roll(-10, 12), size: roll(0.15, 0.7), a: 0, b: roll(-14, 14), age: -1, color: pick([paint, paint, K.chrome, K.glass, K.black]) });
      for (let i = 0; i < 12; i++) spilled.push({ kind: i % 3 ? 'cash' : 'brick', x: me.x, y: 1.4, s: me.s, vx: roll(-7, 7), vy: roll(7, 15), vs: roll(-7, 7), a: roll(0, 6), b: roll(-9, 9), age: -1 });
      for (const c of cars) if (!c.fly && Math.hypot(c.x - me.x, c.s - me.s) < 9) toss(c, Math.sign(c.x - me.x || 1) * 9, c.v + 4, 1);
    }

    /* ----- Every step ----- */

    function steer(dt) {
      const x = clamp((input.right ? 1 : 0) - (input.left ? 1 : 0) + input.x, -1, 1); const y = clamp((input.up ? 1 : 0) - (input.down ? 1 : 0) + input.y, -1, 1);
      const top = topSpeed(garage.speed); const cruise = top * 0.74 + Math.min(4, ride.time / 30);
      const want = y >= 0 ? mix(cruise, top + 2, y) : mix(cruise, 11, -y);
      me.v += clamp(want - me.v, -(y < 0 ? 26 : 7) * dt, (7 + garage.speed * 1.4) * dt);
      const side = grip(garage.grip) * clamp(me.v / 18, 0.35, 1);
      me.vx = near(me.vx, x * side, 6 + garage.grip * 1.1, dt);
      me.braking = y < -0.2;
    }
    function moveMe(dt) {
      me.x += me.vx * dt; me.s += me.v * dt;
      const edge = EDGE - 1.02;
      if (Math.abs(me.x) > edge) { me.x = clamp(me.x, -edge, edge); if (Math.abs(me.vx) > 3) puff(me.x + Math.sign(me.x) * 1, 0.3, me.s, 2, { spread: 1, rise: 2, size: 0.08, grow: 0, life: 0.3, colors: SPARK, v: me.v }); me.vx = 0; }
      me.yaw = near(me.yaw, -Math.atan2(me.vx, Math.max(12, me.v)) * 0.75, 10, dt); me.tilt = near(me.tilt, me.vx * 0.011, 7, dt); me.pitch = near(me.pitch, me.braking ? -0.022 : 0, 6, dt);
      me.turn -= me.v * dt / WHEEL; me.safe = Math.max(0, me.safe - dt);
      me.lid = Math.max(0, me.lid - dt * 1.1);
    }
    function moveCars(dt) {
      for (const c of cars) {
        if (c.fly) {
          c.age += dt; c.vy -= 19 * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.s += c.v * dt; c.yaw += c.ry * dt; c.tilt += c.rr * dt; c.pitch += c.rp * dt;
          if (c.y < 0) { c.y = 0; if (c.vy < -3) puff(c.x, 0.2, c.s, 5, { spread: 3, rise: 3, size: 0.1, grow: 0, life: 0.4, colors: SPARK, v: c.v, fall: 9 }); c.vy = c.vy < -2.5 ? -c.vy * 0.32 : 0; c.rr *= 0.55; c.rp *= 0.5; c.ry *= 0.7; c.v *= Math.exp(-3 * dt) * 0.9; c.vx *= 0.75; c.tilt = near(c.tilt, Math.round(c.tilt / Math.PI) * Math.PI, 7, dt); c.pitch = near(c.pitch, 0, 7, dt); if (Math.abs(Math.cos(c.tilt) + 1) < 0.5) c.y = 0; }
          if (Math.abs(c.x) > HOUSE - 1.3) { c.x = clamp(c.x, -HOUSE + 1.3, HOUSE - 1.3); c.vx *= -0.4; }
          if (Math.random() < dt * 14) puff(c.x, 1, c.s, 1, { spread: 0.5, rise: 1.6, size: 0.45, grow: 1.5, life: 1.1, colors: SMOKE, v: c.v * 0.3 });
          continue;
        }
        if (c.parked) continue;
        if (c.cop) { police(c, dt); continue; }
        // Keep a distance and drive around the ladies
        let want = c.want; let lean = 0;
        for (const o of cars) { if (o === c || Math.abs(o.x - c.x) > 2.1) continue; const gap = (o.s - c.s) * c.way - half(c) - half(o); if (gap > -2 && gap < 9) want = Math.min(want, o.fly || o.way !== c.way ? 0 : Math.max(0, Math.abs(o.v) + (gap - 5))); }
        for (const l of ladies) { const gap = (l.s - c.s) * c.way; if (gap > -4 && gap < 26 && Math.abs(l.x - c.lane) < 2.4) lean = -Math.sign(l.x - c.lane || 1) * (2.4 - Math.abs(l.x - c.lane)) * 1.1; }
        c.v = near(c.v, want * c.way, want < Math.abs(c.v) ? 3.5 : 1.2, dt); const x = near(c.x, c.lane + lean, 2.6, dt); c.yaw = -Math.atan2((x - c.x) / dt, 15) * 0.7 * c.way; c.x = x; c.s += c.v * dt;
      }
      // A car that flies takes others with it
      for (const a of cars) if (a.fly && a.age < 1.6 && a.y < 1.6 && Math.abs(a.v) > 2) for (const b of cars) if (!b.fly && !(a.age < 0.05) && Math.abs(a.x - b.x) < 1.9 && Math.abs(a.s - b.s) < half(a) * 0.6 + half(b)) toss(b, a.vx * 0.6 + roll(-2, 2), b.v + (a.v - b.v) * 0.5, 0.35);
      cars = cars.filter((c) => c.s > me.s - 45 && c.s < me.s + 340 && !(c.fly && c.age > 9));
    }
    function police(c, dt) {
      const ds = c.s - me.s; c.stay -= dt;
      if (c.stay <= 0 && !c.leaving) { c.leaving = true; }
      let x = me.x + c.side * 3.7;
      if (Math.abs(x) > 7.6) { c.side *= -1; x = me.x + c.side * 3.7; }
      // While beside us it stays in its lane, else it would push through our car.
      if (Math.abs(ds) < 7) x = Math.abs(c.x - me.x) < 3.1 ? me.x + Math.sign(c.x - me.x || c.side) * 3.5 : c.x;
      if (cars.some((o) => o !== c && !o.fly && Math.abs(o.x - x) < 2 && o.s - c.s > -3 && o.s - c.s < 20) && Math.abs(ds) >= 7) { const other = me.x - c.side * 3.7; if (Math.abs(other) < 7.6) c.side *= -1; }
      const go = clamp(x - c.x, -1, 1) * 6; c.vx = near(c.vx, go, 5, dt); c.x += c.vx * dt; c.yaw = -Math.atan2(c.vx, 25) * 0.9;
      c.v = near(c.v, c.leaving ? me.v - 9 : me.v + clamp((c.slot - ds) * 1.3, -12, 11), 3, dt); c.s += c.v * dt;
      for (const o of cars) if (o !== c && !o.fly && !o.cop && Math.abs(o.x - c.x) < 1.85 && Math.abs(o.s - c.s) < half(o) + half(c)) { toss(o, Math.sign(o.x - c.x || 1) * 6, c.v, 0.5); toss(c, -Math.sign(o.x - c.x || 1) * 5, c.v * 0.7, 0.5); if (ds < 70) sounds.crash(); return; }
      // Lean out, aim at the place where we are now, shoot there
      const ready = ds > 6 && ds < 24 && !c.leaving && state === 'riding';
      c.out = near(c.out, ready && (c.wait < 0.35 || c.shots) ? 1 : 0, 12, dt);
      if (!ready) return;
      c.wait -= dt;
      if (!c.shots && c.wait <= 0) { c.aim = me.x; c.shots = 3 + Math.floor(stars() / 2); c.wait = 0.62; c.aiming = true; } else if (c.shots && c.wait <= 0) { c.aiming = false; c.wait = 0.12; c.shots--; shoot(c.x + 1.15, 1.45, c.s + 0.3, c.aim + roll(-0.55, 0.55), me.v - 42); if (!c.shots) c.wait = mix(2.1, 1.1, hard()); }
    }
    function moveRest(dt) {
      for (const l of ladies) {
        l.step += dt * 5;
        if (l.away) { l.vy -= 16 * dt; l.y = Math.max(0, l.y + l.vy * dt); l.x += l.away * (l.y > 0 ? 6.5 : 1.2) * dt; } else { l.x += l.vx * dt; if (Math.abs(l.x - l.home) > 0.6) l.vx *= -1; }
        if (l.officer && !l.away && state === 'riding') {
          const ds = l.s - me.s; l.fire = Math.max(0, l.fire - dt); l.wait -= dt;
          if (ds > 24 && ds < 105 && l.wait <= 0) { l.wait = 0.5; l.fire = 0.12; shoot(l.x, 1.35, l.s - 0.5, me.x + roll(-1.1, 1.1), -24); }
        }
      }
      ladies = ladies.filter((l) => l.s > me.s - 20);
      items = items.filter((i) => !i.taken && i.s > me.s - 12);
      for (const b of bullets) {
        const was = b.s; b.x += b.vx * dt; b.y += b.vy * dt; b.s += b.vs * dt;
        if (state === 'riding' && was > me.s + 1 && b.s <= me.s + 2.6 && !b.done) {
          if (Math.abs(b.x - me.x) < 1.12) { b.done = true; damage(DAMAGE.bullet); sounds.ping(); shake = Math.max(shake, 0.12); puff(b.x, 1.05, me.s + 1.4, 6, { spread: 2.5, rise: 3, size: 0.09, grow: 0, life: 0.35, colors: SPARK, v: me.v, fall: 8 }); } else if (b.s < me.s - 1) { b.done = true; puff(b.x, 0.1, b.s, 3, { spread: 1, rise: 2, size: 0.07, grow: 0, life: 0.25, colors: SPARK, v: me.v * 0.4 }); }
        }
      }
      bullets = bullets.filter((b) => !b.done && b.s > me.s - 14 && b.y > -0.5);
      for (const list of [spilled, bits]) for (const p of list) {
        p.age += dt; p.vy -= 17 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.s += p.vs * dt; p.a += p.b * dt;
        if (p.y < 0.1) { p.y = 0.1; p.vy = Math.abs(p.vy) > 2 ? Math.abs(p.vy) * 0.38 : 0; p.vx *= 0.6; p.vs *= 0.55; p.b *= 0.4; }
      }
      spilled = spilled.filter((p) => p.age < 4 && p.s > me.s - 30); bits = bits.filter((p) => p.age < 3.5 && p.s > me.s - 30);
      for (const p of puffs) { p.age += dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.s += p.vs * dt; p.vx *= 1 - dt * 1.5; p.vs *= 1 - dt * 0.6; }
      puffs = puffs.filter((p) => p.age < p.life);
    }
    function meet() {
      if (state !== 'riding') return;
      for (const c of cars) {
        if (c.fly) continue;
        const k = KINDS[c.kind]; const turned = Math.abs(Math.sin(c.yaw)) > 0.6; const hw = turned ? k.l / 2 * 0.86 : k.w / 2; const hl = turned ? k.w / 2 : k.l / 2;
        const px = 0.98 + hw - Math.abs(c.x - me.x); const ps = 2.85 + hl - Math.abs(c.s - me.s);
        if (px > 0 && ps > 0) { crash(c, px < ps * 0.45 && px < 0.75 && !turned); if (state !== 'riding') return; } else if (!c.near && !c.parked && !c.cop && ps > 0 && px > -0.75 && me.v - c.v > 8) c.near = true; else if (c.near === true && c.s < me.s - 3) { c.near = 1; const won = CLOSE * (c.way < 0 ? 2 : 1); ride.points += won; pop(`CLOSE +${won}`, c.x, 2.2, me.s + 2, '#9fe8ff'); }
      }
      for (const l of ladies) { const ds = l.s - me.s; if (!l.away && ds < 3 + me.v * 0.05 && ds > -2.7 && Math.abs(l.x - me.x) < 1.28) startle(l); }
      for (const i of items) {
        if (i.block || i.taken || Math.abs(i.s - me.s) > 3.4 || Math.abs(i.x - me.x) > 1.65) continue;
        i.taken = true;
        if (i.kind === 'cash') { ride.cash += CASH; sounds.cash(); pop(`+$${CASH}`, i.x, 1.6, me.s + 2, '#8df5a0', false, CASH); } else if (i.kind === 'brick') { ride.bricks++; ride.points += 100; sounds.brick(); pop('+1 BRICK', i.x, 1.6, me.s + 2, '#fff', true); } else { ride.points += CROWN; sounds.crown(); pop(`+${CROWN}`, i.x, 1.6, me.s + 2, '#ffcf3f'); }
        puff(i.x, 1, me.s + 2.5, 5, { spread: 2, rise: 3, size: 0.1, grow: 0, life: 0.4, colors: i.kind === 'cash' ? [[0.6, 1, 0.65]] : i.kind === 'brick' ? [[1, 1, 1]] : [[1, 0.85, 0.3]], v: me.v });
      }
    }

    const HOW = touch ? 'Hold the stick: left and right to steer, up for gas, down to brake.' : 'Left and right arrows steer, up is gas, down is brake.';
    function step(dt) {
      now += dt; clock += dt; since += dt;
      shake = Math.max(0, shake - dt * 2.4); flash = Math.max(0, flash - dt);
      if (state === 'garage') { me.door = near(me.door, 1, 4, dt); me.v = 0; me.vx = 0; me.yaw = me.tilt = me.pitch = 0; }
      if (state === 'leaving') { me.door = Math.max(0, 1 - since / 0.55); me.v = mix(0, 20, ease((since - 0.5) / 1.3)); moveMe(dt); if (since > 1.8) { state = 'riding'; since = 0; } }
      if (state === 'riding') {
        ride.time += dt; ride.heat = Math.max(0, ride.heat - dt);
        steer(dt); moveMe(dt); traffic(dt);
        const way = me.v * dt; ride.meters += way; ride.points += way * PER_METER * (me.x < -1.75 ? 2 : 1);
        say(ride.time < 6 ? HOW : ride.time < 11 ? 'Take the cash, the crowns and the bricks. Stay away from cars and ladies.' : ride.time > 12 && ride.time < 16 ? 'The police is coming. The red line shows where they aim.' : '');
      }
      if (state === 'dying') {
        me.v = Math.max(0, me.v - 15 * dt); me.vx = near(me.vx, Math.sin(now * 9) * 0.6, 4, dt); moveMe(dt);
        if (Math.random() < dt * 40) puff(me.x + roll(-0.6, 0.6), 1.2, me.s + 2, 1, { spread: 0.7, rise: 3, size: 0.5, grow: 1.6, life: 1, colors: Math.random() < 0.4 ? FIRE : SMOKE, v: me.v * 0.6 });
        if (me.v <= 0 && since > 1.7) explode();
      }
      if (state === 'boom') { if (Math.random() < dt * 30) puff(me.x + roll(-0.8, 0.8), 0.8, me.s + roll(-2, 2), 1, { spread: 0.5, rise: 3.5, size: 0.7, grow: 1.4, life: 1.2, colors: Math.random() < 0.5 ? FIRE : SMOKE }); if (since > 3.1) endRide('wrecked'); }
      if (state === 'riding' && me.damage > 50 && Math.random() < dt * (me.damage - 40) * 0.35) puff(me.x + roll(-0.5, 0.5), 1.15, me.s + 2.2, 1, { spread: 0.4, rise: 1.6, size: 0.3, grow: 1.6, life: 0.7, colors: me.damage > 82 && Math.random() < 0.5 ? FIRE : SMOKE, v: me.v * 0.75 });
      if (state !== 'garage' && state !== 'loading') { moveCars(dt); meet(); }
      moveRest(dt);
      const close_ = cars.filter((c) => c.kind === 'police' && !c.fly).reduce((a, c) => Math.max(a, 1 - Math.abs(c.s - me.s) / 110), 0);
      wail(state === 'riding' ? clamp(close_) : 0);
    }

    /* ----- Drawing ----- */

    const view = { eye: [0, 3, 9], target: [0, 1, -8], wide: 1, shift: [0, 0], jump: true };
    function look(dt) {
      let eye; let target; let wide; let shift = [0, 0];
      if (state === 'garage' || state === 'loading' || state === 'over') {
        // Around the left side of the car, the panel covers the right or the lower part
        const a = -1.02 + Math.sin(now * 0.22) * 0.42; const r = tall ? 10.5 : 9.6;
        eye = [me.x + Math.sin(a) * r, 1.75, -Math.cos(a) * r]; target = [me.x - 0.1, 0.85, 0]; wide = tall ? 1.05 : 0.72; shift = tall ? [0, 0.56] : [-0.42, 0.02];
      } else if (state === 'boom') {
        const a = 0.5 + since * 0.25; const r = 10 + since * 1.2;
        eye = [me.x + Math.sin(a) * r, 3.4 + since * 0.5, Math.cos(a) * r]; target = [me.x, 1.4, 0]; wide = tall ? 1.2 : 0.95;
      } else {
        const fast = clamp(me.v / 50);
        eye = tall ? [me.x * 0.93 - 0.75, 4.5, 9.4 + fast * 1.2] : [me.x * 0.9 - 0.85, 3.25, 8.1 + fast * 1.3];
        target = tall ? [me.x * 0.95 - 0.2, 1.6, -9] : [me.x * 0.92 - 0.15, 1.35, -9]; wide = tall ? 1.2 + fast * 0.1 : 0.92 + fast * 0.16;
        if (tall) shift = [0, 0.15];      // room for the thumb under the car
      }
      const rate = view.jump ? 1e3 : state === 'leaving' ? 2.6 : state === 'boom' ? 4 : state === 'riding' && since < 1.4 ? 5 : 13; view.jump = false;
      for (const k of [0, 1, 2]) { view.eye[k] = near(view.eye[k], eye[k], rate, dt); view.target[k] = near(view.target[k], target[k], rate, dt); }
      view.wide = near(view.wide, wide, Math.min(rate, 5), dt); for (const k of [0, 1]) view.shift[k] = near(view.shift[k], shift[k], Math.min(rate, 6), dt);
    }

    function draw(dt) {
      look(dt);
      const beat = beatNow(); const hit = Math.exp(-(beat - Math.floor(beat)) * 4) * (calm ? 0.4 : 1);
      const light = skyAt(clock); const Z = (s) => -(s - me.s);
      light.moon = (() => { const at = clock / SKY_TIME; const i = Math.floor(at) % 3; const t = ease(1 - (1 - (at % 1)) * SKY_TIME / SKY_FADE); return i === 0 ? t : i === 1 ? 1 - t : 0; })();
      light.phase = ((me.s % LAMP) + LAMP) % LAMP;
      const alive = state !== 'boom';
      light.head = [me.x, alive ? mix(0.35, 1.25, light.lamp) : 0, -2.8];
      // Lights that move: fire, the two nearest police cars
      const spots = [];
      if (flash > 0 || state === 'boom') spots.push([me.x, 2, 0, state === 'boom' ? 9 * Math.exp(-since * 1.1) + 1.4 : flash * 20, 1, 0.6, 0.25]);
      const on = (k) => (calm ? 0.55 : Math.max(0, Math.sin((now * 1.7 + k) * Math.PI * 2)) ** 0.6);
      for (const c of cars.filter((o) => o.kind === 'police' && !o.fly).sort((a, b) => Math.abs(a.s - me.s) - Math.abs(b.s - me.s)).slice(0, 2)) { spots.push([c.x - 0.6, 2.2, Z(c.s), 3.2 * on(0), 1, 0.1, 0.15]); spots.push([c.x + 0.6, 2.2, Z(c.s), 3.6 * on(0.5), 0.15, 0.3, 1]); }
      const all = [0, 1, 2, 3].map((i) => spots[i] || [0, 0, 0, 0, 0, 0, 0]);
      light.lights = all.flatMap((a) => a.slice(0, 4)); light.colors = all.flatMap((a) => a.slice(4));
      const quake = calm ? 0 : shake * 0.22; const jolt = [roll(-quake, quake), roll(-quake, quake), 0];
      screen.begin(V.add(view.eye, jolt), V.add(view.target, jolt, 0.5), view.wide, view.shift, light, now);
      screen.solids();

      const first = Math.floor((me.s - 30) / BLOCK); const blocks = [0, 1, 2].map((i) => first + i).filter((b) => b * BLOCK < me.s + 300);
      const long = longIn(garage.paint); const burnt = me.burnt; const bounce = (state === 'riding' ? Math.sin(me.s * 0.9) * 0.008 : 0) - hit * 0.028;
      const body = times(stand(me.x, 0, 0, me.yaw, me.pitch, me.tilt), stand(0, bounce, 0));
      const carModel = (c) => { const m = models.cars[c.kind][c.look]; return [m, c.fly ? times(stand(c.x, c.y + 0.7, Z(c.s), c.yaw, c.pitch, c.tilt), stand(0, -0.7, 0)) : stand(c.x, 0, Z(c.s), c.yaw + (c.way < 0 ? Math.PI : 0))]; };
      function myCar() {
        const o = { gloss: 0.42, burnt };
        screen.draw(long.body, body, o);
        for (const d of long.doors) { if (state === 'boom') continue; const a = me.door * (d.rear ? -1 : 1) * d.side; screen.draw(d.mesh, times(body, stand(d.side, 0, d.hinge, a)), o); }
        if (state !== 'boom') screen.draw(long.lid, times(body, stand(0, 1.19, 1.97, 0, ease(me.lid * 2) * -0.95)), o);
        for (const [side, z] of WHEELS) { if (state === 'boom' && z < 0) continue; screen.draw(models.wheel, times(stand(me.x, 0, 0, me.yaw), stand(side * 0.94, WHEEL, z, z < 0 ? me.yaw * 2.2 : 0, me.turn)), { burnt }); }
        if (state === 'boom') return;
        const nod = hit * 0.1;
        screen.draw(models.driver, times(body, stand(0, 0.09 - hit * 0.025, 0, 0, 0, nod * 0.25)), {});
        screen.draw(models.leg, times(body, stand(-0.875, 1.28, -0.42, 0, 0, -nod * 1.3)), {});
      }
      function world(mirrored) {
        for (const b of blocks) {
          const z = Z(b * BLOCK); const m = models.blocks[((b % 4) + 4) % 4];
          screen.draw(m.m, stand(0, 0, z), { pic: 'city' });
          if (((b % 3) + 3) % 3 === 1) {
            screen.draw(models.bridge, stand(0, 0, z - 118), { pic: 'city' });
            const x = ((now * 15 + b * 71) % 260) - 130; if (Math.abs(x) < 95) screen.draw(models.train, stand(x, 0, z - 118), { pic: 'city' });
          }
        }
        if (!mirrored) for (const b of blocks) screen.draw(models.streets[street(b * BLOCK) - 110], stand(-0.15, 6.35, Z(b * BLOCK + CROSS) + 0.75));
        for (const c of cars) { if (mirrored && c.s - me.s > 90) continue; const [m, at] = carModel(c); const inWay = state !== 'boom' && c.s - half(c) < me.s - 2.5 && c.s + half(c) > me.s - 13; c.fade = near(c.fade || 0, inWay ? 0.85 : 0, 10, dt / 2); screen.draw(m, at, { gloss: 0.2, fade: c.fade }); if (c.out > 0.03 && !mirrored) screen.draw(models.shooter, times(at, stand(0.55 + c.out * 0.35, 0.9, 0.05))); }
        myCar();
      }
      screen.mirror(true); world(true); screen.mirror(false);
      screen.gl.clear(screen.gl.DEPTH_BUFFER_BIT);
      screen.wet(light.wet); for (const b of blocks) screen.draw(models.blocks[((b % 4) + 4) % 4].way, stand(0, 0, Z(b * BLOCK)), { pic: 'road' }); screen.wet(0);

      const glows = []; const shadows = []; const dust = []; const cam = screen.camera();
      const flat = (list, x, z, w, l, c, a, yaw = 0, y = 0.02) => { const [cs, sn] = [Math.cos(yaw), Math.sin(yaw)]; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) list.push(x + u * w * cs + v * l * sn, y, z - u * w * sn + v * l * cs, c[0], c[1], c[2], a, u, v); };
      const spot = (list, x, y, z, r, c, a) => { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) list.push(x + (cam.right[0] * u + cam.top[0] * v) * r, y + (cam.right[1] * u + cam.top[1] * v) * r, z + (cam.right[2] * u + cam.top[2] * v) * r, c[0], c[1], c[2], a, u, v); };
      const BLACK = [0, 0, 0];
      for (const c of cars) { const k = KINDS[c.kind]; flat(shadows, c.x, Z(c.s), k.w * 0.85, k.l * 0.68, BLACK, c.y > 2 ? 0.4 : 1, c.yaw, 0.03); }
      flat(shadows, me.x, 0, 1.75, 4, BLACK, 1, me.yaw, 0.03); flat(shadows, me.x, 0, 1.4, 3.9, BLACK, 1, me.yaw, 0.035); flat(shadows, me.x, -0.3, 1.3, 3.9, BLACK, 1, me.yaw, 0.04);
      for (const l of ladies) { flat(shadows, l.x, Z(l.s), 0.6, 0.5, BLACK, 0.9); if (!l.officer && !l.away) { flat(glows, l.x, Z(l.s), 1.5, 1.5, [1, 0.25, 0.65], 0.55); } }
      for (const i of items) if (!i.block) flat(glows, i.x, Z(i.s), 1.25, 1.25, i.kind === 'cash' ? [0.2, 0.9, 0.4] : i.kind === 'brick' ? [0.75, 0.85, 1] : [1, 0.7, 0.15], 0.5);
      // The red line: here the bullets will come
      for (const c of cars) if (c.cop && c.aiming && !c.fly) { const z0 = Z(c.s) + 1; const z1 = 2; for (let k = 0; k < 7; k++) { const t = (k + 0.5) / 7; flat(glows, mix(c.x + 1, c.aim, t), mix(z0, z1, t), 0.85, 1.5, [1, 0.06, 0.1], 1); } flat(glows, c.aim, -0.5, 1.5, 4.4, [1, 0.05, 0.1], 0.6 + 0.4 * Math.sin(now * 30), 0, 0.05); }
      screen.dust(shadows, 'shadow', light.fog);
      screen.solids(); world(false);
      for (const l of ladies) screen.draw(l.officer ? models.cops[l.fire ? 1 : 0] : models.ladies[l.who][Math.floor(l.step) & 3], stand(l.x, l.y, Z(l.s), 0, 0, l.y > 0 ? -l.away * 0.35 : 0));
      // Ladies on the corners, too
      for (const b of blocks) for (let i = 0; i < 6; i++) { const r = chance(b * 7 + i); const side = i % 2 ? 1 : -1; const s = b * BLOCK + CROSS + 4 + r * 165; if (s > me.s - 8 && s < me.s + 160) screen.draw(models.ladies[Math.floor(chance(b + i * 5) * 5)][Math.floor(now * 2.2 + i) & 3], stand(side * (CURB + 1.6 + r * 1.8), 0.16, Z(s))); }
      const spin = now * 2.4;
      for (const i of items) if (!i.block) screen.draw(models[i.kind], stand(i.x, 0.5 + Math.sin(now * 4 + i.s) * 0.1, Z(i.s), i.kind === 'crown' ? Math.sin(spin + i.s) * 0.8 : spin * 0.6 + i.s, 0.18, 0, 1.25));
      for (const p of spilled) screen.draw(models[p.kind], stand(p.x, p.y, Z(p.s), p.a, p.a * 0.7, 0, 0.72));
      for (const p of bits) screen.draw(models.bit, times(stand(p.x, p.y, Z(p.s), p.a, p.a * 1.3), new Float32Array([p.size * 1.6, 0, 0, 0, 0, p.size * 0.35, 0, 0, 0, 0, p.size, 0, 0, 0, 0, 1])), { tint: p.color });
      for (const b of bullets) screen.draw(models.bit, times(stand(b.x, b.y, Z(b.s), Math.atan2(-b.vx, me.v - b.vs) * -1), new Float32Array([0.09, 0, 0, 0, 0, 0.09, 0, 0, 0, 0, 1.5, 0, 0, 0, 0, 1])), { tint: [6, 4, 1.4] });

      // Smoke, sparks, then all that shines
      for (const p of puffs) { const t = p.age / p.life; const c = p.colors[clamp(Math.floor((t + p.off) * p.colors.length), 0, p.colors.length - 1)]; if (Z(p.s) > view.eye[2] - 4.5 && state !== 'boom') continue; spot(dust, p.x, p.y, Z(p.s), Math.max(0.03, p.size * (1 + p.grow * t)), c, 1 - t * t); }
      for (const b of blocks) for (let k = 0; k < 2; k++) { const s = b * BLOCK + 70 + k * 75; if (s < me.s - 5 || s > me.s + 130) continue; for (let i = 0; i < 7; i++) { const t = (now * 0.35 + i / 7) % 1; spot(dust, (k ? 5.2 : -4.5) + Math.sin(i * 9 + now) * 0.4 * t + t, 0.2 + t * 3.4, Z(s), 0.3 + t * 1.1, light.up.map((c) => c * 0.9 + 0.18), 0.55 * (1 - t)); } }
      screen.dust(dust, 'solid', light.fog);
      for (const b of blocks) for (let d = 0; d < BLOCK; d += LAMP) { const s = b * BLOCK + d; if (s < me.s - 8 || s > me.s + 200) continue; for (const side of [-1, 1]) spot(glows, side * (CURB - 1.95), 7.9, Z(s), 1.5, [1, 0.7, 0.35], 0.25 + light.lamp * 0.55); }
      for (const c of cars) {
        if (c.fly) continue; const k = KINDS[c.kind]; const z = Z(c.s);
        if (c.way < 0) for (const s of [-1, 1]) spot(glows, c.x + s * k.w * 0.34, 0.68, z + k.l / 2 + 0.05, 0.75, [1, 0.92, 0.7], 0.8);
        else if (!c.parked) for (const s of [-1, 1]) spot(glows, c.x + s * k.w * 0.35, 0.68, z + k.l / 2 + 0.05, 0.42, [1, 0.12, 0.12], 0.7);
        if (c.kind === 'police') { spot(glows, c.x - 0.35, 1.75, z + 0.3, 1.9, [1, 0.1, 0.12], on(0) * 0.9); spot(glows, c.x + 0.35, 1.75, z + 0.3, 1.9, [0.2, 0.35, 1], on(0.5)); }
      }
      if (alive) for (const s of [-1, 1]) { const p = [me.x + s * 0.77 + Math.sin(me.yaw) * 2.9, 0.79, 2.95]; spot(glows, ...p, me.braking ? 0.75 : 0.42, [1, 0.1, 0.14], me.braking ? 1 : 0.6); }
      for (const b of bullets) spot(glows, b.x, b.y, Z(b.s), 0.45, [1, 0.75, 0.2], 0.9);
      if (state === 'boom') spot(glows, me.x, 1.6, 0.5, 9, [1, 0.5, 0.15], Math.exp(-since * 2));
      screen.dust(glows, 'light', light.fog);

      for (const p of pops) {
        // The sign goes along with our car, else it would be behind us at once
        if (!p.age) p.ahead = Math.max(0, p.s - me.s);
        p.age += dt; const s = screen.project(p.x, p.y + p.age * 1.6, -p.ahead);
        if (!s) { p.age = 9; continue; }
        p.e.style.transform = `translate(${clamp(s[0], 0.12, 0.88) * W * scale}px, ${clamp(s[1], 0.1, 0.92) * H * scale}px) translate(-50%, -100%)`; p.e.style.opacity = p.age > 0.8 ? 1 - (p.age - 0.8) / 0.35 : 1;
      }
      pops = pops.filter((p) => { if (p.age < 1.15) return true; p.e.remove(); return false; });
    }
    const put = (e, what) => { if (e.textContent !== what) e.textContent = what; };
    function numbers() {
      if (!ride) return;
      put(pointsText, number(ride.points)); put(cashText, worth('cash', ride.cash)); put(brickText, number(ride.bricks));
      put(streetText, `W ${street(me.s)} ST`); put(starText, '★'.repeat(stars()) + '☆'.repeat(5 - stars())); put(speedText, String(Math.round(me.v * 2.237)));
      const d = Math.round(me.damage); put(meterText, `damage ${d}%`); meterBar.style.width = `${d}%`; meterBar.style.background = d < 50 ? '#39ff7a' : d < 80 ? '#ffcf3f' : '#ff4a55';
    }

    /* ----- The garage ----- */

    const can = (cost) => Object.entries(cost).every(([k, v]) => garage[k] >= v);
    const pay = (cost) => { for (const [k, v] of Object.entries(cost)) garage[k] -= v; sounds.buy(); save(); };
    function showCost(cost, inside) { for (const [k, v] of Object.entries(cost)) { const s = make('span', '', inside); icon(k, s); s.appendChild(document.createTextNode(worth(k, v))); } }
    let wish = null;                // a paint that is only tried on
    function showGarage(focus) {
      const at = panel.scrollTop;
      panel.textContent = ''; panel.hidden = false;
      make('h2', '', panel, 'GAME JUELZ');
      make('p', 'jz-quiet', panel, last ? (last.why === 'wrecked' ? 'The car blew up. Juelz walked away with the trunk, and there is a new one in the garage.' : 'Back in the garage.') : 'Map 1: Harlem. Drive as far as you can, then build up the car.');
      if (last) {
        const r = make('p', '', panel, `Last ride: ${number(last.points)} points, ${(last.meters / 1609.34).toFixed(1)} miles${last.record ? ', a new record!' : ''}`); r.setAttribute('role', 'status');
        const got = make('div', 'jz-loot', panel); got.appendChild(document.createTextNode('Brought home')); showCost({ cash: last.cash, bricks: last.bricks }, got);
      }
      const bank = make('div', 'jz-loot', panel); bank.appendChild(document.createTextNode('You have')); showCost({ points: garage.points, cash: garage.cash, bricks: garage.bricks }, bank);
      for (const up of UPGRADES) {
        const level = garage[up.id]; const line = make('div', 'jz-row', panel); const about = make('div', '', line);
        const head = make('p', '', about, `${up.name} `); make('span', 'jz-pips', head, '■'.repeat(level) + '□'.repeat(LEVELS - level));
        make('p', 'jz-quiet', about, `${up.about} ${up.does(level)}${level < LEVELS ? ` → ${up.does(level + 1)}` : ''}`);
        const b = make('button', 'jz-cost', line); b.type = 'button'; b.dataset.id = up.id;
        if (level === LEVELS) { b.textContent = 'MAX'; b.disabled = true; continue; }
        const cost = up.cost(level); showCost(cost, b); b.disabled = !can(cost); b.setAttribute('aria-label', `Upgrade ${up.name.toLowerCase()} for ${Object.entries(cost).map(([k, v]) => `${number(v)} ${k}`).join(' and ')}`);
        b.addEventListener('click', () => { if (!can(cost)) return; pay(cost); garage[up.id]++; save(); showGarage(up.id); });
      }
      const line = make('div', 'jz-row', panel); const about = make('div', '', line); const chosen = wish ?? garage.paint; const owned = garage.paints.includes(chosen);
      make('p', '', about, `Paint: ${PAINTS[chosen][0]}`); make('p', 'jz-quiet', about, owned ? 'on the car' : 'only trying it on');
      if (!owned) {
        const cost = { points: PAINTS[chosen][3] }; const b = make('button', 'jz-cost', line); b.type = 'button'; b.dataset.id = 'paint'; showCost(cost, b); b.disabled = !can(cost); b.setAttribute('aria-label', `Buy ${PAINTS[chosen][0]} for ${number(cost.points)} points`);
        b.addEventListener('click', () => { if (!can(cost)) return; pay(cost); garage.paints.push(chosen); garage.paint = chosen; wish = null; save(); showGarage(`p${chosen}`); });
      }
      const row = make('div', 'jz-paints', panel);
      PAINTS.forEach(([name, a, b, price], i) => {
        const p = make('button', '', row); p.type = 'button'; p.dataset.id = `p${i}`; p.title = name; p.style.background = `linear-gradient(#${b} 42%, #${a} 42%)`; p.setAttribute('aria-pressed', String(i === chosen));
        const has = garage.paints.includes(i); if (!has) p.dataset.locked = ''; p.setAttribute('aria-label', has ? name : `${name}, ${number(price)} points`);
        p.addEventListener('click', () => { if (has) { garage.paint = i; wish = null; save(); } else wish = i; showGarage(`p${i}`); });
      });
      if (garage.record) make('p', 'jz-quiet', panel, `Record: ${number(garage.record)} points`);
      const foot = make('div', 'jz-foot', panel); const go = make('button', 'jz-go', foot, 'DRIVE'); go.type = 'button'; go.dataset.id = 'go'; go.addEventListener('click', drive);
      panel.scrollTop = at;
      const to = panel.querySelector(`[data-id="${focus || 'go'}"]`); if (to) (to.disabled ? go : to).focus({ preventScroll: true });
    }
    function toGarage() {
      state = 'garage'; since = 0; paused = false; pausePanel.hidden = true; hud.dataset.off = ''; stick.hidden = true; say('');
      cars = []; ladies = []; items = []; bullets = []; spilled = []; puffs = []; bits = []; for (const p of pops) p.e.remove(); pops = [];
      Object.assign(me, { s: Math.floor(me.s / BLOCK) * BLOCK + 74, x: 3.5, v: 0, vx: 0, yaw: 0, tilt: 0, pitch: 0, damage: 0, lid: 0, burnt: 0, door: 0, safe: 0, braking: false });
      view.jump = true; showGarage();
    }
    function drive() {
      if (state !== 'garage') return;
      wish = null; panel.hidden = true; root.focus({ preventScroll: true });
      if (audio && audio.state !== 'running') audio.resume().catch(() => {});
      for (const k of ['left', 'right', 'up', 'down']) input[k] = false; input.x = 0; input.y = 0;
      ride = freshRide(); nextCar = 0; nextAgainst = 20; nextLady = 110; nextLoot = 0; nextPolice = 1; nextBlock = 500;
      for (let s = 110; s < SEEN; s += 42) addCar(someCar(), pick([0, 3.5, 7]), me.s + s, 14); for (const s of [90, 170]) addCar(someCar(), pick([-7, -3.5]), me.s + s, -14);
      placeLoot(me.s + 75); placeLoot(me.s + 140);
      state = 'leaving'; since = 0; delete hud.dataset.off; numbers(); if (touch) { stick.hidden = false; restStick(); }
    }
    function bring(why) {
      if (!ride) return;
      const points = Math.floor(ride.points); const record = points > garage.record;
      garage.points += points; garage.cash += ride.cash; garage.bricks += ride.bricks; garage.rides++; if (record) garage.record = points; save();
      best.rides++; best.cash += ride.cash; best.bricks += ride.bricks; best.meters = Math.max(best.meters, ride.meters); best.points = Math.max(best.points, points);
      last = { why, points, meters: ride.meters, cash: ride.cash, bricks: ride.bricks, record }; ride = null;
    }
    function endRide(why) { bring(why); clock += SKY_TIME * 0.5; toGarage(); }

    /* ----- Pause ----- */

    function pause() {
      if (paused || !['riding', 'leaving'].includes(state)) return;
      paused = true; releaseStick(); wail(0); pausePanel.textContent = ''; pausePanel.hidden = false;
      make('h2', '', pausePanel, 'PAUSE'); make('p', 'jz-quiet', pausePanel, touch ? 'Stick: left and right steer, up is gas, down is brake.' : 'Arrows drive, P or Space goes on.');
      const go = make('button', 'jz-go', pausePanel, 'GO ON'); const home = make('button', 'jz-plain', pausePanel, 'End the ride, back to the garage'); const out = make('button', 'jz-plain', pausePanel, 'Leave the game');
      for (const b of [go, home, out]) b.type = 'button';
      go.addEventListener('click', resume); home.addEventListener('click', () => endRide('home')); out.addEventListener('click', finish); go.focus({ preventScroll: true });
    }
    function resume() { if (!paused) return; paused = false; pausePanel.hidden = true; before = performance.now(); root.focus({ preventScroll: true }); if (audio && audio.state !== 'running') audio.resume().catch(() => {}); }
    function leave() { if (!paused && ['riding', 'leaving'].includes(state)) pause(); else finish(); }

    function finish() {
      if (state === 'over') return;
      if (ride) bring('home');
      state = 'over';
      if (source) { try { source.stop(); } catch { /* it has not started */ } }
      removeEventListener('keydown', key, true); removeEventListener('keyup', key, true); removeEventListener('blur', letGo); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', hidden);
      if (audio) audio.close().catch(() => {});
      const gone = () => { screen.close(); root.remove(); document.documentElement.classList.remove('playing'); onEnd({ ...best, record: garage.record }); };
      if (calm || !root.animate) { gone(); return; }
      root.animate({ opacity: [1, 0] }, { duration: 300, easing: 'steps(6)', fill: 'forwards' }).finished.then(gone, gone);
    }

    /* ----- Keys and the stick ----- */

    const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
    const letGo = () => { for (const k of ['left', 'right', 'up', 'down']) input[k] = false; };
    function key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (e.type === 'keyup') { if (k) input[k] = false; e.stopPropagation(); return; }
      if (e.key === 'Tab') return;
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); leave(); return; }
      const onButton = e.target instanceof HTMLButtonElement;
      if (onButton && (e.key === 'Enter' || (e.key === ' ' && (state === 'garage' || paused)))) return;
      // The arrows also walk through the buttons
      if (k && (state === 'garage' || paused)) {
        e.preventDefault(); const list = [...(paused ? pausePanel : panel).querySelectorAll('button:not(:disabled)')]; const at = list.indexOf(document.activeElement); if (!list.length) return;
        const to = list[(at + (k === 'up' || k === 'left' ? -1 : 1) + list.length) % list.length]; to.focus(); return;
      }
      if (k) { e.preventDefault(); input[k] = true; return; }
      if (e.repeat) return;
      if (e.key === ' ' || e.key.toLowerCase() === 'p') { e.preventDefault(); if (paused) resume(); else pause(); } else if (e.key === 'Enter' && state === 'garage') { e.preventDefault(); drive(); }
    }
    const hidden = () => { if (document.hidden) { pause(); if (audio) audio.suspend().catch(() => {}); } else if (audio && state !== 'over') audio.resume().catch(() => {}); };

    const REACH = 46; let finger = null; let middle = [0, 0];
    const showStick = (x, y) => { middle = [x, y]; stick.style.left = `${x}px`; stick.style.top = `${y}px`; };
    function restStick() { if (finger !== null) return; showStick(root.clientWidth * (tall ? 0.5 : 0.16), root.clientHeight - (tall ? 120 : 92)); knob.style.transform = ''; stick.style.opacity = 0.75; }
    function releaseStick() { finger = null; input.x = 0; input.y = 0; restStick(); }
    function pull(e) {
      let dx = e.clientX - root.getBoundingClientRect().left - middle[0]; let dy = e.clientY - root.getBoundingClientRect().top - middle[1]; const d = Math.hypot(dx, dy);
      if (d > REACH) { // The stick follows the thumb
        const over = (d - REACH) / d; if (d > REACH * 1.35) showStick(middle[0] + dx * over * 0.5, middle[1] + dy * over * 0.5); dx *= REACH / d; dy *= REACH / d;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const dead = (v, z) => (Math.abs(v) < z ? 0 : Math.sign(v) * (Math.abs(v) - z) / (1 - z));
      input.x = dead(dx / REACH, 0.1); input.y = dead(-dy / REACH, 0.34);
    }
    root.addEventListener('pointerdown', (e) => {
      if (audio && audio.state !== 'running' && !document.hidden) audio.resume().catch(() => {});
      if (e.target.closest('button, .jz-panel')) return;
      e.preventDefault();
      if (paused || finger !== null || !['riding', 'leaving'].includes(state)) return;
      finger = e.pointerId; stick.hidden = false; stick.style.opacity = 1; const box = root.getBoundingClientRect(); showStick(e.clientX - box.left, e.clientY - box.top); pull(e);
      try { root.setPointerCapture(e.pointerId); } catch { /* an old browser */ }
    });
    root.addEventListener('pointermove', (e) => { if (e.pointerId === finger) pull(e); });
    for (const k of ['pointerup', 'pointercancel']) root.addEventListener(k, (e) => { if (e.pointerId === finger) { releaseStick(); if (!touch) stick.hidden = true; } });
    root.addEventListener('click', (e) => e.stopPropagation());
    close.addEventListener('click', leave);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (state !== 'over') finish(); });
    addEventListener('keydown', key, true); addEventListener('keyup', key, true); addEventListener('blur', letGo); addEventListener('resize', resize); document.addEventListener('visibilitychange', hidden);

    /* ----- The terminal is blown away ----- */

    function arrive() {
      const width = root.clientWidth; const height = root.clientHeight; const sharp = Math.min(devicePixelRatio || 1, 2);
      fall.width = width * sharp; fall.height = height * sharp;
      const ink = fall.getContext('2d'); const begin = performance.now();
      const pieces = letters.map((l, i) => ({ ...l, wait: l.x / width * 260 + chance(i) * 260, lift: (chance(i + 90) - 0.5) * 90 }));
      return new Promise((done) => {
        (function frame(time) {
          if (state === 'over') { done(); return; }
          const ms = Math.max(0, time - begin);
          ink.setTransform(sharp, 0, 0, sharp, 0, 0); ink.clearRect(0, 0, width, height);
          root.style.backgroundColor = `rgb(0 0 0 / ${ease(ms / 700)})`;
          for (const b of pieces) {
            const t = clamp((ms - b.wait) / 720); if (t >= 1) continue;
            const go = t * t * (width + 120); ink.font = b.font; ink.fillStyle = b.color;
            for (let k = t > 0.15 ? 3 : 0; k >= 0; k--) { ink.globalAlpha = 1 - k * 0.28; ink.fillText(b.text, b.x + go - k * 9 * t * 2, b.y + Math.sin(t * Math.PI) * b.lift); }
          }
          ink.globalAlpha = 1;
          if (ms > 1150) { ink.clearRect(0, 0, width, height); done(); } else requestAnimationFrame(frame);
        })(begin);
      });
    }

    /* ----- Run ----- */

    let before = performance.now(); let running = false;
    function loop(time) {
      if (state === 'over') return;
      requestAnimationFrame(loop);
      const dt = clamp((time - before) / 1000, 0, 0.05); before = time;
      if (!running || paused || dt <= 0) return;
      const shownPaint = garage.paint;
      // Two small steps when the pictures come slowly, so that nothing jumps through a car
      const steps = dt > 0.025 ? 2 : 1; for (let i = 0; i < steps && state !== 'over'; i++) step(dt / steps);
      if (state === 'garage' && wish !== null) garage.paint = wish;
      draw(dt); garage.paint = shownPaint; numbers();
    }

    resize(); canvas.style.opacity = 0;
    if (onReady) onReady();
    (async () => {
      if (audio) loadBeat(audio, music).then((b) => { song = b; playSong(); }, () => {});
      requestAnimationFrame(loop);
      if (!calm && letters.length) await arrive();
      if (state === 'over') return;
      running = true; toGarage(); canvas.style.opacity = 1; fall.hidden = true;
    })();

    return { finish, pause, resume, drive, state: () => state, me, garage, ride: () => ride, cars: () => cars, ladies: () => ladies, items: () => items, stars, showGarage, damage, endRide, step, draw, freeze(is) { running = !is; }, sky(t) { clock = t; }, roadblock: () => roadblock(me.s + 120) };
  };
})();
