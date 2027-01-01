// The ladder of Sosa 2: Chiraq. Names, records and unlocked fits in a D1 database.
// Bindings: DB (D1, tables in schema.sql), PEPPER (secret), LIMIT (rate limit for one address).
const ORIGINS = ['https://www.lordsonly.fans', 'https://lordsonly.fans'];
const FITS = ['puffer', 'denim', 'polo', 'white', 'black', 'slogan', 'aqua', 'pattern', 'religion'];
// What the player did in all his rounds, with the most that is taken. The biggest number of every count stays.
const DONE = { pistol: 1e6, smg: 1e6, shotgun: 1e6, rifle: 1e6, bomb: 1e6, car: 1e6, police: 1e6, gang: 1e6, high: 1e6, belly: 1e5, bellied: 1e6, geek: 1e5, level: 1000, boss0: 1e5, boss1: 1e5, boss2: 1e5, boss3: 1e5, boss4: 1e5, map0: 1e8, map1: 1e8, map2: 1e8, map3: 1e8, map4: 1e8 };
const NAME = /^[A-Z0-9_-]{2,12}$/;
const TRIES = 5; const LOCK = 15 * 60 * 1000;          // so many wrong PINs close a name for a while
const TOP = 50;
// Not on a public page, also written with numbers instead of letters
const BAD = ['NIGG', 'NIGA', 'FAGG', 'HITLER', 'NAZI', 'KKK', 'RAPIST', 'PEDO', 'CIGAN'];
const plain = (name) => name.replace(/[_-]/g, '').replace(/[013457]/g, (s) => ({ 0: 'O', 1: 'I', 3: 'E', 4: 'A', 5: 'S', 7: 'T' })[s]);
const bad = (name) => BAD.some((word) => plain(name).includes(word));

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (text) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
async function seal(pin, salt, pepper) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${salt}:${pin}`)));
}
class Stop extends Error { constructor(status, code) { super(code); this.status = status; } }
const whole = (value, most) => { if (!Number.isInteger(value) || value < 0 || value > most) throw new Stop(400, 'bad'); return value; };

async function standing(env, player) {
  const before = player.best ? await env.DB.prepare('SELECT COUNT(*) AS n FROM players WHERE best > ?1 OR (best = ?1 AND best_at < ?2)').bind(player.best, player.best_at).first('n') : null;
  return { name: player.name, best: player.best, fits: player.fits, done: JSON.parse(player.done), all: Boolean(player.everything), rank: before === null ? 0 : before + 1 };
}
async function who(env, body) {
  if (typeof body.token !== 'string' || body.token.length !== 48) throw new Stop(401, 'token');
  const token = await sha(body.token);
  const player = await env.DB.prepare('SELECT p.*, s.round_at, s.token FROM sessions s JOIN players p ON p.id = s.player WHERE s.token = ?').bind(token).first();
  if (!player) throw new Stop(401, 'token');
  return player;
}
async function open(env, id) {
  const token = random(24);
  await env.DB.prepare('INSERT INTO sessions (token, player, created) VALUES (?, ?, ?)').bind(await sha(token), id, Date.now()).run();
  return token;
}
// What was unlocked before is only added, never taken away.
async function keep(env, player, body) {
  const fits = Math.max(player.fits, whole(body.fits ?? 0, 1e9)); const everything = player.everything || (body.all === true ? 1 : 0);
  const before = JSON.parse(player.done); const now = { ...before }; const sent = body.done && typeof body.done === 'object' ? body.done : {};
  for (const [what, most] of Object.entries(DONE)) if (Object.hasOwn(sent, what)) now[what] = Math.max(before[what] || 0, whole(sent[what], most));
  const done = JSON.stringify(now);
  if (fits !== player.fits || everything !== player.everything || done !== player.done) await env.DB.prepare('UPDATE players SET fits = MAX(fits, ?), everything = MAX(everything, ?), done = ? WHERE id = ?').bind(fits, everything, done, player.id).run();
  return { ...player, fits, everything, done };
}

const routes = {
  async top(env) {
    const { results } = await env.DB.prepare(`SELECT name, best, seconds, level, fit FROM players WHERE best > 0 ORDER BY best DESC, best_at LIMIT ${TOP}`).all();
    return { top: results };
  },
  async name(env, body) {
    const name = String(body.name ?? '').toUpperCase();
    if (!NAME.test(name) || bad(name)) throw new Stop(400, 'name');
    return { taken: Boolean(await env.DB.prepare('SELECT id FROM players WHERE name = ?').bind(name).first()) };
  },
  // fresh: a new name, otherwise the PIN of a name that is already there
  async enter(env, body) {
    const name = String(body.name ?? '').toUpperCase(); const pin = String(body.pin ?? '');
    if (!NAME.test(name) || bad(name)) throw new Stop(400, 'name');
    if (!/^\d{4}$/.test(pin)) throw new Stop(400, 'pin');
    if (body.fresh === true) {
      const salt = random(12);
      const made = await env.DB.prepare('INSERT INTO players (name, salt, pin, created) VALUES (?, ?, ?, ?) ON CONFLICT (name) DO NOTHING RETURNING *').bind(name, salt, await seal(pin, salt, env.PEPPER), Date.now()).first();
      if (!made) throw new Stop(409, 'taken');
      return { token: await open(env, made.id), ...await standing(env, await keep(env, made, body)) };
    }
    const now = Date.now();
    // The try is counted before the PIN is compared, so that many at once do not get through.
    const player = await env.DB.prepare('UPDATE players SET tries = CASE WHEN locked > 0 THEN 1 ELSE tries + 1 END, locked = CASE WHEN locked = 0 AND tries + 1 >= ?1 THEN ?2 ELSE 0 END WHERE name = ?3 AND locked <= ?4 RETURNING *').bind(TRIES, now + LOCK, name, now).first();
    if (!player) throw await env.DB.prepare('SELECT id FROM players WHERE name = ?').bind(name).first() ? new Stop(429, 'closed') : new Stop(404, 'missing');
    if (await seal(pin, player.salt, env.PEPPER) !== player.pin) throw new Stop(403, 'wrong');
    await env.DB.prepare('UPDATE players SET tries = 0, locked = 0 WHERE id = ?').bind(player.id).run();
    return { token: await open(env, player.id), ...await standing(env, await keep(env, player, body)) };
  },
  async me(env, body) { return standing(env, await keep(env, await who(env, body), body)); },
  async round(env, body) {
    const player = await who(env, body);
    await env.DB.prepare('UPDATE sessions SET round_at = ? WHERE token = ?').bind(Date.now(), player.token).run();
    return { ok: true };
  },
  async score(env, body) {
    let player = await who(env, body); const now = Date.now();
    const points = whole(body.points, 1e8); const seconds = whole(body.seconds, 86400); const opps = whole(body.opps, 1e6); const level = whole(body.level, 1000);
    if (!player.round_at) { if (points === player.best) return standing(env, player); throw new Stop(409, 'round'); }
    // The browser counts the score, so only what cannot happen in the game is refused.
    if (now - player.round_at < seconds * 950 - 3000 || opps > seconds * 4 + 60 || points > (seconds + 1) * 10 + opps * 2500 || points < seconds * 10 - 20) throw new Stop(422, 'score');
    const ended = await env.DB.prepare('UPDATE sessions SET round_at = 0 WHERE token = ? AND round_at = ? RETURNING token').bind(player.token, player.round_at).first();
    if (!ended) throw new Stop(409, 'round');
    await env.DB.prepare('UPDATE players SET best = ?1, best_at = ?2, seconds = ?3, level = ?4, opps = ?5, fit = ?6 WHERE id = ?7 AND best < ?1').bind(points, now, seconds, level, opps, FITS.includes(body.fit) ? body.fit : '', player.id).run();
    player = await env.DB.prepare('SELECT * FROM players WHERE id = ?').bind(player.id).first();
    return standing(env, await keep(env, player, body));
  },
};

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff', ...(ORIGINS.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}) };
    const answer = (status, value) => new Response(JSON.stringify(value), { status, headers });
    try {
      const path = new URL(request.url).pathname.slice(1);
      if (request.method === 'GET' && path === 'top') return answer(200, await routes.top(env));
      if (request.method !== 'POST' || !Object.hasOwn(routes, path)) throw new Stop(404, 'path');
      if (origin && !ORIGINS.includes(origin)) throw new Stop(403, 'origin');
      if (['name', 'enter'].includes(path) && env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || '' })).success) throw new Stop(429, 'slow');
      const text = await request.text();
      if (text.length > 2000) throw new Stop(413, 'long');
      let body; try { body = JSON.parse(text); } catch { throw new Stop(400, 'bad'); }
      if (!body || typeof body !== 'object') throw new Stop(400, 'bad');
      return answer(200, await routes[path](env, body));
    } catch (error) {
      if (error instanceof Stop) return answer(error.status, { error: error.message });
      console.error(error);
      return answer(500, { error: 'server' });
    }
  },
};
