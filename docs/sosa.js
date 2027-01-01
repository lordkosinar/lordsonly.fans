'use strict';

/*
  Sosa 2: Chiraq, the minigame behind the command "game sosa".
  A top-down shooter: choose an outfit, then hold out on O Block for as long as you can while more and more Opps come.
  site.js loads this file when the game is started for the first time.

  Everybody and everything is a small model made of balls, tubes and blocks. It is rendered once from the needed side
  into a pixel picture with few colors, like the swords on the front page, and then only the pictures are drawn.
*/
window.sosaChiraq = (() => {
  // [file, seconds]: played in a random order, already mixed quiet. All are mp3 with a constant 128 kbit/s.
  const TRACKS = [['sosa1.mp3', 210], ['sosa2.mp3', 212], ['sosa3.mp3', 180], ['sosa4.mp3', 210], ['sosa5.mp3', 212], ['sosa6.mp3', 200]];
  const PART = [75, 90];           // seconds of a track before the next one takes over
  const FADE = 4;                  // seconds in which one goes over into the other

  // wait: seconds between shots, spread: radians to each side, ammo: shots in a found weapon
  const WEAPONS = {
    glock: { name: 'GLOCK', wait: 0.36, damage: 1, pellets: 1, spread: 0.02, speed: 430, reach: 240, ammo: Infinity, kick: 1 },
    uzi: { name: 'UZI', wait: 0.075, damage: 0.75, pellets: 1, spread: 0.1, speed: 480, reach: 240, ammo: 90, kick: 1 },
    shotgun: { name: 'REMINGTON', wait: 0.78, damage: 1.43, pellets: 8, spread: 0.42, speed: 460, reach: 135, ammo: 16, kick: 3 },
    dual: { name: 'DUAL GLOCK', wait: 0.18, damage: 1, pellets: 1, spread: 0.03, speed: 430, reach: 240, ammo: 60, kick: 1 },
    ak: { name: 'AK47', wait: 0.15, damage: 3, pellets: 1, spread: 0.05, speed: 540, reach: 280, ammo: 40, kick: 2 },
    ar15: { name: 'AR-15', wait: 0.095, damage: 2, pellets: 1, spread: 0.04, speed: 600, reach: 330, ammo: 60, kick: 1 },
    // An AK47 for short distances. walk: the player is so much faster with it
    draco: { name: 'MICRO DRACO', wait: 0.15, damage: 3, pellets: 1, spread: 0.08, speed: 500, reach: 160, ammo: 30, kick: 2, walk: 1.05 },
    // The Tec-9 kills a bit faster up close, the Uzi is more exact and reaches further.
    tec9: { name: 'TEC-9', wait: 0.085, damage: 0.9, pellets: 1, spread: 0.13, speed: 470, reach: 160, ammo: 70, kick: 1 },
    // Only with the skill Hitman: two of them, so twice as many shots from twice as much ammo
    // Only for the fits that have it in their drops. A bit weaker than the TEC-9, but no other one shoots so fast.
    // push: so much of the usual push of a bullet, two of them push together like one. run: he walks so many times faster while he shoots
    vector: { name: 'VECTOR', wait: 0.05, damage: 0.5, pellets: 1, spread: 0.12, speed: 470, reach: 145, ammo: 90, kick: 1, push: 0.2, run: 1.05 },
    vectors: { name: 'DUAL VECTOR', wait: 0.025, damage: 0.5, pellets: 1, spread: 0.12, speed: 470, reach: 145, ammo: 180, kick: 1, push: 0.1, run: 1.05 },
    tec9s: { name: 'DUAL TEC-9', wait: 0.0425, damage: 0.9, pellets: 1, spread: 0.13, speed: 470, reach: 160, ammo: 140, kick: 1 },
    dracos: { name: 'DUAL DRACO', wait: 0.075, damage: 3, pellets: 1, spread: 0.08, speed: 500, reach: 160, ammo: 60, kick: 2, walk: 1.05 },
    // through: how many Opps one bullet goes through, behind: share of the damage for the next one behind the first
    spas: { name: 'SPAS12', wait: 0.45, damage: 2.2, pellets: 8, spread: 0.18, speed: 480, reach: 190, ammo: 12, kick: 5, through: 2, behind: 0.5 },
    deagle: { name: 'DEAGLE', wait: 0.6, damage: 5, pellets: 1, spread: 0.015, speed: 620, reach: 300, ammo: 14, kick: 4, through: Infinity },
    // Throwables: always one, after the throw the weapon from before comes back. They share one place in RATES
    grenade: { name: 'GRENADE', throws: true, wait: 0.4, speed: 130, ammo: 1 },
    molotov: { name: 'MOLOTOV', throws: true, wait: 0.4, speed: 150, ammo: 1 },
    minigun: { name: 'MINIGUN', wait: 0.045, damage: 0.9, pellets: 1, spread: 0.1, speed: 520, reach: 260, ammo: Infinity, kick: 2 },     // only from a perk
  };
  const THROWABLES = Object.keys(WEAPONS).filter((kind) => WEAPONS[kind].throws);
  const PAIR = { glock: 'dual', tec9: 'tec9s', draco: 'dracos', vector: 'vectors' };       // what the skill Hitman makes of a weapon
  const TWO = Object.fromEntries(Object.entries(PAIR).map(([one, two]) => [two, one]));      // weapons held in both hands
  // What the other things do, and what the player is told about them. drug: belongs to the drugs, all of them at once make the player fully geeked out.
  const EXTRAS = {
    potion: { name: 'POTION' },
    pill: { name: 'PILL', drug: true, seconds: 20, more: 1.1, next: 0.05, most: 1.2, tell: 'Pill: you walk and shoot 10% faster for 20 seconds.' },
    lean: { name: 'LEAN', drug: true, seconds: 10, slow: 0.6, heals: 10, tell: 'Lean: +10 health, and the Opps are 40% slower for 10 seconds.' },
    joint: { name: 'JOINT', drug: true, seconds: 10, tell: 'Joint: nothing can hurt you for 10 seconds.' },
    xanny: { name: 'XANNY BAR', tag: 'XANNY', drug: true, seconds: 12, steady: true, heals: 50, geeked: 75, tell: 'Xanny bar: it heals you slowly for 12 seconds.' },      // heals: health in all, geeked: with the skill Geeked Out, which does not make it longer
    bling: { name: 'BLING', seconds: 30, more: 2, tell: 'Bling: every Opp gives double XP for 30 seconds.' },
    brick: { name: 'BRICK', tell: 'Brick: a level up right away.' },      // falls from nobody now, it waits for another effect
    mag: { name: 'AMMO', part: 0.5 },                             // part: so much of a full weapon it adds to the one in the hand
    bag: { name: 'DUFFLE BAG' },
    nuke: { name: 'NUKE', tell: 'Nuke: every Opp on the block is gone.' },
  };
  const PILLS = 1 + Math.round((EXTRAS.pill.most - EXTRAS.pill.more) / EXTRAS.pill.next);      // so many of them add up
  const DRUGS = Object.keys(EXTRAS).filter((kind) => EXTRAS[kind].drug);
  // Spawn rates. fromOpp: chance of each thing after a kill, the rest is nothing. street: shares of what lies around.
  const RATES = {
    fromOpp: { potion: 0.045, mag: 0.05, uzi: 0.019, ar15: 0.01, draco: 0.009, shotgun: 0.016, ak: 0.011, tec9: 0.008, deagle: 0.008, throwable: 0.02, spas: 0.008, pill: 0.015, xanny: 0.01, lean: 0.008, joint: 0.007, bling: 0.01, nuke: 0.0015 },
    only: { fein: { pill: 0.05, xanny: 0.04, lean: 0.03, joint: 0.03 } },      // nothing else falls from this kind of Opp
    street: { potion: 18.5, mag: 12, uzi: 18, ar15: 9, draco: 9, shotgun: 12, spas: 5, ak: 12.5, tec9: 5, deagle: 5, bling: 5, nuke: 1 },
    drugs: { pill: 33.5, xanny: 20, lean: 22.5, joint: 22.5 }, drugsEvery: [18, 28],      // drugs fall only from the Snitches, on the street they lie with the skill of the dealer
    streetLow: { under: 0.3, potion: 28 },                         // the share of the potion on the street while the player has less than this part of his health
    lowHealth: 0.05,               // added to the potion under 40 health
    streetEvery: [22, 32], throwableEvery: [30, 45],                // a throwable is any of THROWABLES, each with the same chance
    armed: { police: [0.15, 60] },                                // share with a baton, from which second. The bats of the snitches are in BATS
  };
  // What lies on the map at once. guns, mags: at most so many, apart: pixels between two weapons, so that they never make a heap
  const ON_GROUND = { guns: 4, mags: 3, apart: 45 };
  /*
    The duffle bag falls only from SWAT: from the last one of a wave, with this chance. It opens CARDS different cards and the player takes one.
    share: how often a card is of this kind, every card is drawn on its own. In a kind: shares of the cards. Weapons come from GUNS, perks have their own share, every skill has 1.
  */
  const BAG = {
    chance: 0.49, cards: 3, life: 30,
    common: { share: 60, color: '#a6aab8', cards: { heal: 3 }, gun: 1 },
    rare: { share: 30, color: '#4a90ff', cards: { levelup: 15 } },
    unique: { share: 10, color: '#ffcf3f', cards: { nuke: 1, almost: 1 } },
  };
  const LOOT = {
    heal: { name: 'FULL HEAL', text: 'ALL YOUR HP BACK', color: '#ff4a6a' },
    levelup: { name: 'LEVEL UP', text: 'ONE LEVEL RIGHT AWAY', color: '#39ff7a' },
    nuke: { name: 'NUKE', text: 'EVERY OPP ON THE MAP IS GONE', color: '#ff7a2b' },
    almost: { name: 'ALMOST FULLY GEEKED OUT', tag: 'ALMOST', text: 'THE NEXT DRUG MAKES YOU FULLY GEEKED OUT', color: '#3df0e0' },
  };
  const ARMED = 2;                 // a baton or a bat hurts so much more than a fist
  const BELLY = { name: 'LEAN BELLY', tag: 'BELLY', leans: 4, seconds: 10, takes: 0.5, color: '#c08aff' };      // every so many leans of a round the Opps hurt only so much for a while
  // All the drugs at once: the player explodes, is healthy again and sober. after: seconds of the sparks behind it
  const GEEKED_OUT = { name: 'FULLY GEEKED OUT', needs: 4, reach: 200, damage: 40, after: 1.4, colors: ['#8ff3ff', '#3df0e0', '#ffffff', '#ffe95a'] };
  const BLAST = { reach: 62, damage: 8 };
  // The molotov breaks on the ground or on an Opp and leaves a fire. damage: in a second, tick: seconds between two burns, after: so long an Opp burns when he is out of it
  const FIRE = { reach: 42, seconds: 6, damage: 3, tick: 0.4, after: 1.6 };
  const POTION = 40;               // health in one potion, the full health is 100
  const HITS = { snitch: 10, fein: 6, gang: 18, police: 15, swat: 20 };       // before 31 December 2026: 7, 4, 14, 11, 15 and the bat of a gang 18. gang: with knuckles, their bat is in GANG
  const POINTS = { snitch: 100, fein: 125, gang: 200, police: 250, swat: 500, boss: 5000, second: 10 };
  const VERSION = 68;              // shown in the menu, the same number as ?v= in site.js
  const PLAYER_SPEED = 84;         // pixels in a second
  /*
    A shot turns to an Opp who is almost in front of you. angle: radians to each side, beside: pixels to each side.
    Arrows know only 8 directions, so they get help, the most of it up and down. The right stick on a phone knows them all, so it gets only a little help.
    turns: how many pixels farther an Opp counts for every radian the player has to turn to him
  */
  const AIM = { keys: { angle: 0.7, upright: 0.3, beside: 34, turns: 45 }, stick: { angle: 0.3, upright: 0, beside: 14, turns: 45 } };
  const PACE = 0.177;              // pictures of a step for every pixel of the way, so that the feet do not slide
  // How the Opps come, by seconds of the round
  // First few and weak ones, from 1:00 more and faster, from 2:00 the first ones with more lives, after 3:00 most of them are hard to kill.
  // Every curve is a list of [second, value], between them it goes evenly.
  const graph = (points, time) => { const i = points.findIndex(([s]) => s > time); if (i < 0) return points[points.length - 1][1]; if (!i) return points[0][1]; const [[a, v], [b, w]] = [points[i - 1], points[i]]; return v + (w - v) * (time - a) / (b - a); };
  // speed: from the start to the end of the curve, police: [second, lives]
  const GROW = { over: 420, pace: [[0, 0], [60, 0.05], [120, 0.3], [180, 0.5], [420, 1]], speed: { snitch: [27, 42], fein: [50, 60], gang: [48, 58], police: [70, 80] }, police: [[300, 4], [120, 3], [0, 2]] };
  // Lives of the snitches and the feins: which part of the new ones has at least 2, 3 and 4 of them
  const LIVES = [[[0, 0.5], [60, 0.6], [180, 0.9], [240, 1]], [[120, 0], [180, 0.3], [240, 0.5], [300, 0.65], [420, 0.8], [600, 0.9]], [[180, 0], [240, 0.12], [300, 0.22], [420, 0.35], [600, 0.5]]];
  const lives = (time, luck) => 1 + LIVES.filter((points) => luck < graph(points, time)).length;
  const MOST = [[0, 8], [60, 15], [120, 20], [180, 22], [240, 24], [420, 28]];      // so many at once, new ones come when some are gone
  const most = (time) => graph(MOST, time);
  // Every minute has a wave and then a rest, in which the snitches come so many times slower.
  const WAVE = { every: 60, rest: 6, slower: 2 };
  const resting = (time) => time % WAVE.every >= WAVE.every - WAVE.rest;
  // A good player must not be alone on the street: with fewer Opps than this the snitches come quickly, one every `wait` seconds. In a rest it is only a part of them.
  const LEAST = { counts: [[0, 3], [30, 5], [60, 7], [120, 12], [180, 15], [300, 18], [420, 20]], wait: [[0, 0.9], [60, 0.7], [120, 0.3]], rest: 0.6 };
  const least = (time) => Math.floor(graph(LEAST.counts, time) * (resting(time) ? LEAST.rest : 1));
  const snitchWait = (time) => graph([[0, 1.75], [60, 1.4], [150, 0.55]], time);  // seconds between two of them
  const squad = (time) => (time < 120 ? 1 : time < 240 ? 2 : time < 420 ? 3 : 4);                  // police in one arrival
  const policeWait = (time) => Math.max(12, 21 - time * 0.025);
  const FEIN = { first: 15, every: 4, gone: { share: 0.4, speed: 0.6 } };          // first: second of the first one, gone: this share of them staggers a lot and is so much slower
  const feinWait = (level) => Math.max(4, 14 * 0.8 ** Math.floor(level / FEIN.every));      // seconds between two of them, shorter every so many levels
  const BATS = [[45, 0], [45.1, 0.18], [120, 0.22], [300, 0.3], [600, 0.4]];      // share of the snitches with a bat
  const bats = (time) => graph(BATS, time);
  // Some snitches run, almost like the police. from: the round chooses one second between these two, share: of the snitches after that, speed: part of the speed of the police
  const RUNNERS = { from: [60, 120], share: [[60, 0.15], [420, 0.25]], speed: 0.9 };
  /*
    Gang members come one by one among the snitches, each with a bat or with knuckles. share: of the new ones instead of a snitch, from its first second,
    most: so many of them for one snitch who is there, life: [second, lives], bat: how much their bat hurts, wait: seconds after a hit.
  */
  const GANG = { share: [[60, 0.12], [180, 0.18], [420, 0.25]], most: 0.5, life: [[300, 5], [180, 4], [0, 3]], bat: 25, wait: { bat: 0.7, knuckles: 0.5 } };
  const since1 = (list, time) => list.find(([from]) => time >= from)[1];
  // From the 7th minute there are not more Opps, but tougher ones: a place for one more of the police every 2 minutes.
  const HARDER = { from: 420, every: 120, police: [6, 10] };
  const mostPolice = (time) => (time < HARDER.from ? HARDER.police[0] : Math.min(HARDER.police[1], HARDER.police[0] + 1 + Math.floor((time - HARDER.from) / HARDER.every)));
  // Nobody plays forever: from a random second between these two all the Opps hurt more, and every 2 minutes again so much more than before. It has no end.
  const RAGE = { from: [570, 630], every: 120, more: 0.15 };
  const rage = (time, from) => (time < from ? 1 : (1 + RAGE.more) ** (1 + Math.floor((time - from) / RAGE.every)));
  // A heavier wave comes regularly, nothing puts it off. every: seconds between two waves, the first one has count(1) of them, all with batons.
  // warning: so many seconds before it their truck is heard. apart: seconds between two of them, they leave the truck one after another
  const SWAT = { every: 150, warning: 5, apart: 0.3, count: (wave) => 2 + wave, life: 13, speed: 50 };
  /*
    One boss comes to a map in a round, never before level `from`. Every `roll` seconds the chance is drawn in percent: base, and more for every level
    above `from` and for every minute since the player has it. While he lives only the feins come, calm: seconds of quiet after him.
    takes: no hit takes more than this part of his life, also a nuke, a whole ride in the Audi or Fully Geeked Out. wild: under this part of his life he is angry.
    Reward: a choice of one skill, points, mags around him and the chance of a duffle bag like from SWAT (BAG).
  */
  const BOSS = { from: 11, roll: 30, base: 4, level: 1, minute: 1, most: 40, calm: 5, takes: 0.2, wild: 0.5, size: 2, mags: 5, magLife: 30,
    guns: [0.75, 0.5, 0.25], gunLife: 20 };      // when his life falls under these parts he drops a weapon, so that nobody has to finish him with a Glock
  // By the id of the map. warn: seconds in which he shows what comes, reach: pixels to the sides, up and down it is less. rush: runs straight on, against a wall he is stunned
  const BOSSES = {
    // spray: several shots at once into a fan that is shown before, most: so many of them can hit the same one. cops: how many come to help him when he is mad
    oblock: {
      name: 'CROOKED FRANK', life: 350, speed: 50, fast: 60, color: '#8fc4ff', every: [3.4, 2.4], cops: 2,
      swing: { damage: 25, reach: 44, warn: 0.6, wait: 0.9 },
      spray: { damage: 14, most: 3, shots: [5, 7], wide: [0.6, 0.85], speed: 250, reach: 190, far: 175, warn: 0.85 },
    },
    // toss: bottles at the player, in front of him and beside him, the circles show where they fall. fire: damage of every tick to whoever stands in it. keeps: how far from the player he wants to be
    downtown: {
      name: 'THE PUSHA', life: 420, speed: 56, fast: 66, color: '#9fb4ff', keeps: [100, 165], feins: 4,
      swing: { damage: 30, reach: 46, warn: 0.55, wait: 1 },
      toss: { damage: 45, warn: 0.6, fly: 1, reach: 32, count: [3, 4], every: [4.6, 3.4], far: 280, fire: { seconds: 4, damage: 8, tick: 0.5 } },
    },
    // dunk: jumps over everything to the player, fixed: so long before he lands the place does not change any more, wave: runs away from that place and hurts less. In the air nothing hits him.
    // ball: bounces from walls and wrecks until its time is over or until it hits somebody. He takes turns with the two.
    arena: {
      name: 'THE MENACE', life: 480, speed: 60, fast: 70, color: '#ff9d3b', every: [4.2, 3],
      swing: { damage: 35, reach: 46, warn: 0.5, wait: 1 },
      dunk: { damage: 50, warn: 0.45, fly: 1.3, fixed: 0.8, reach: 40, far: 300, high: 84, times: [1, 2], rest: 1.4, wave: { damage: 20, speed: 120, reach: 85 } },
      ball: { damage: 30, warn: 0.6, speed: 175, seconds: 4.5, count: [1, 2] },
    },
    // cycle: he takes turns. rush: runs straight on. spray: baseballs. homer: balls that fall from high up into the circles, when he is mad they burn
    ballpark: {
      name: 'THE KING', life: 560, speed: 62, fast: 72, color: '#ffcf3f', every: [3.4, 2.4], cycle: ['rush', 'spray', 'homer'], far: 300,
      swing: { damage: 40, reach: 54, warn: 0.55, wait: 0.9 },
      rush: { damage: 55, speed: 225, warn: 0.9, again: 0.5, near: 60, far: 260, past: 90, wide: 20, stun: 1.8 },
      spray: { damage: 25, most: 2, ball: true, shots: [5, 7], wide: [1.3, 1.7], speed: 190, reach: 300, far: 260, warn: 0.75 },
      homer: { damage: 45, warn: 0.6, fly: 1.25, reach: 34, count: [3, 5], ball: true, fire: { seconds: 3, damage: 8, tick: 0.5 } },
    },
  };
  const bossChance = (level, minutes) => (level < BOSS.from ? 0 : Math.min(BOSS.most, BOSS.base + (level - BOSS.from) * BOSS.level + minutes * BOSS.minute));
  const TOUGHER = { every: 10, more: 0.1 };                                       // every so many levels of the player the new Opps have so much more life
  // Every Opp gives points of experience, a full level lets the player choose one of two perks.
  const EXP = { snitch: 1, fein: 1, gang: 2, police: 2, swat: 4, boss: 20 };
  const nextLevel = (level) => 8 + level * 4;
  // share: how often a perk is offered compared with the others, from: the first level that offers it
  const PERKS = {
    health: { name: 'MORE LIFE', text: '+10% HP UNTIL THE END OF THE ROUND', share: 19, more: 10, color: '#ff4a6a' },
    ammo: { name: 'UNLIMITED AMMO', tag: 'AMMO', text: '10 SECONDS. A GLOCK BECOMES A DUAL GLOCK', share: 17, seconds: 10, color: '#ffcf3f' },
    armor: { name: 'BODY ARMOR', text: 'TAKES THE NEXT 50 DAMAGE', share: 10, takes: 50, color: '#7f9cff' },
    boom: { name: 'EXPLOSIVE AMMO', tag: 'BOOM', text: '5 SECONDS. EVERY BULLET BLOWS UP', share: 15, seconds: 5, reach: 27, more: 1.5, color: '#ff7a2b' },
    vampire: { name: 'VAMPIRIC AMMO', tag: 'VAMPIRE', text: '20 SECONDS. YOUR DAMAGE HEALS YOU', share: 15, seconds: 20, heals: 2, color: '#ff4a55' },
    minigun: { name: 'MINIGUN', tag: 'MINIGUN', text: '10 SECONDS. NO RELOAD, BUT YOU WALK 30% SLOWER', share: 13, from: 11, seconds: 10, slow: 0.7, color: '#c2c6d2' },
    glo: { name: 'GLO GANG', tag: 'GLO GANG', text: '40 SECONDS. ANOTHER FIT FIGHTS WITH YOU', share: 13, seconds: 40, guns: { dual: { wait: 0.24, reach: 190, near: 120 }, shotgun: { wait: 1, reach: 125, near: 80 } }, health: 60, color: '#67b6ea' },
    audi: { name: 'AUDI', tag: 'AUDI', text: '10 SECONDS. RUN THEM OVER, THEN IT BLOWS UP', share: 5, seconds: 10, speed: 205, reach: 88, damage: 12, color: '#ffffff' },
    aezakmi: { name: 'AEZAKMI', tag: 'AEZAKMI', text: 'NO NEW POLICE FOR 60 SECONDS. SWAT STILL COMES', share: 3, seconds: 60, color: '#4a90ff' },
    feds: { name: 'HATE FEDS', tag: 'HATE FEDS', text: '25 SECONDS. +30% DAMAGE TO THE POLICE AND SWAT', share: 4, seconds: 25, more: 0.3, color: '#f0a03a' },
  };

  /*
    Every SKILL_EVERY levels the player chooses one of SKILL_CARDS different skills instead of a perk. Skills stay until the end of the round, or until they are used up.
    many: can be taken again and again, next: what every other one adds, most: with this much together it is not offered any more. The others are offered only while the player does not have them.
  */
  const SKILL_EVERY = 5; const SKILL_CARDS = 3;
  const SKILLS = {
    baller: { name: 'BALLER', tag: 'BALLER', text: '+10% DAMAGE', again: '+10% MORE DAMAGE', many: true, more: 0.1, next: 0.1, most: 0.3, color: '#ff9d3b' },
    darker: { name: 'DARKER', tag: 'DARKER', text: '-10% DAMAGE TAKEN', again: 'ANOTHER -5% DAMAGE TAKEN', many: true, more: 0.1, next: 0.05, color: '#8fa8ff' },
    force: { name: 'FRESH AIR FORCE\u00a01', tag: 'AIR FORCE', text: '+10% MOVEMENT SPEED', again: '+5% MORE MOVEMENT SPEED', many: true, more: 0.1, next: 0.05, most: 0.2, color: '#f1f0f2' },
    back: { name: 'BACK FROM THE\u00a0DEAD', tag: 'EXTRA LIFE', text: 'ONE MORE LIFE. YOU COME BACK WITH A JOINT', color: '#7dff9a' },
    dealer: { name: 'DRUG DEALER ANONYMOUS', tag: 'DEALER', text: 'DRUGS LIE ON THE STREET TOO', color: '#c08aff' },
    geeked: { name: 'GEEKED OUT', tag: 'GEEKED', text: 'DRUGS LAST 30% LONGER, A XANNY BAR HEALS 75', more: 1.3, color: '#3df0e0' },
    strapped: { name: 'STRAPPED', tag: 'STRAPPED', text: '30% MORE AMMO IN EVERY WEAPON', again: '+10% MORE AMMO IN EVERY WEAPON', many: true, more: 0.3, next: 0.1, most: 0.5, color: '#ffcf3f' },
    hitman: { name: 'HITMAN', tag: 'HITMAN', text: 'GLOCK, TEC-9 AND DRACO: ONE IN EACH HAND', color: '#ff4a55' },
  };

  /*
    What every fit is good for, by its id. perk and skill: the player starts with it, ammo: more bullets in every weapon,
    audi: its own seconds, two: his glock without limit is a dual one, gang: so many fits come with Glo Gang, exp: times more experience,
    drugs: so many different ones at once make it fully geeked out, drops: weapons that only this fit finds, opp: chance after a kill, street: share beside RATES.street,
    dealt: the waiting for the next drug on the street is so many times longer.
  */
  const FITS = {
    puffer: { text: 'STARTS WITH BODY ARMOR', perk: 'armor' },
    denim: { text: 'STARTS WITH THE PERK MORE LIFE', perk: 'health' },
    polo: { text: '+10 AMMO IN EVERY WEAPON', ammo: 10 },
    white: { text: 'STARTS WITH A DUAL GLOCK. AUDI LASTS 15 SECONDS', audi: { seconds: 15 }, two: true },
    black: { text: 'STARTS WITH THE SKILL DARKER', skill: 'darker' },
    slogan: { text: 'GLO GANG BRINGS TWO FITS', gang: 2 },
    aqua: { text: 'STARTS WITH DRUG DEALER ANONYMOUS. DRUGS LIE THERE MORE OFTEN', skill: 'dealer', dealt: 0.75 },
    pattern: { text: '20% MORE XP AND AN EXTRA SMG DROP', exp: 1.2, drops: { vector: { opp: 0.03, street: 14 } } },
    religion: { text: 'STARTS WITH HITMAN. ANY 3 DRUGS MAKE HIM FULLY GEEKED OUT', skill: 'hitman', drugs: 3 },
  };

  /*
    What the player did in all his rounds together opens the fits and the maps. Only his own kills count, not those of Glo Gang.
    TASKS: what has to be done for a fit, every line of it: [what, how many]. A fit without tasks is open from the beginning.
    COUNTED: the name of every count. level and map0, map1... (the points on a map) are the best of one round, boss0, boss1... the bosses of the maps, bosses: how many different ones.
  */
  const TASKS = {
    polo: [['smg', 150]],
    white: [['pistol', 300], ['car', 25]],
    black: [['shotgun', 200], ['police', 100]],
    slogan: [['rifle', 300], ['gang', 200]],
    aqua: [['high', 400], ['belly', 3]],
    pattern: [['bomb', 100], ['level', 25]],
    religion: [['geek', 2], ['bellied', 50], ['bosses', 2]],
  };
  const COUNTED = {
    pistol: 'PISTOL KILLS', smg: 'SMG KILLS', shotgun: 'SHOTGUN KILLS', rifle: 'ASSAULT RIFLE KILLS', bomb: 'GRENADE/MOLOTOV KILLS', car: 'KILLS WITH THE AUDI', police: 'POLICE KILLED', gang: 'GANG MEMBERS KILLED',
    high: 'KILLS ON DRUGS', belly: 'LEAN BELLIES', bellied: 'LEAN BELLY KILLS', geek: 'FULLY GEEKED OUT', level: 'LEVEL IN ONE ROUND', bosses: 'DIFFERENT BOSSES KILLED',
  };
  const TYPES = { glock: 'pistol', dual: 'pistol', deagle: 'pistol', uzi: 'smg', tec9: 'smg', tec9s: 'smg', vector: 'smg', vectors: 'smg', shotgun: 'shotgun', spas: 'shotgun', ak: 'rifle', ar15: 'rifle', draco: 'rifle', dracos: 'rifle' };

  const WORLD = { w: 1120, h: 760 };
  // points: a map opens with so many points in one round on the map before it, and when the boss of that map was killed
  // crowd: a bigger map has so many times more Opps at once, and they come so many times faster. Police and SWAT stay the same
  const MAPS = [{ id: 'oblock', name: 'O BLOCK', color: '#67b6ea' }, { id: 'downtown', name: 'DOWNTOWN', color: '#ff5fb0', points: 250000 }, { id: 'arena', name: 'MADHOUSE', color: '#ff4a55', points: 400000, crowd: 1.2 }, { id: 'ballpark', name: 'WRIGLEY FIELD', short: 'WRIGLEY', color: '#5fc46a', points: 600000 }, { id: 'frontyard', name: 'FRONT YARD', color: '#3df0e0', points: 800000, crowd: 1.3 }];
  const TILT = 0.68;               // how much we look from above: 0 from the side, 1.57 straight down
  const SQUASH = Math.sin(TILT);

  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const between = (a, b) => a + Math.random() * (b - a);
  const turn = (a, b) => { const d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
  // The same number for the same input, so that the street looks the same every time.
  const chance = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const GRAIN = Float32Array.from({ length: 65536 }, (_, i) => chance(i * 1.37));
  const noise = (x, y) => GRAIN[(Math.floor(y) & 255) << 8 | (Math.floor(x) & 255)];
  function smooth(x, y) {
    const i = Math.floor(x); const j = Math.floor(y); const u = ease(x - i); const v = ease(y - j);
    return mix(mix(noise(i, j), noise(i + 1, j), u), mix(noise(i, j + 1), noise(i + 1, j + 1), u), v);
  }

  /* ---------- Colors ---------- */

  const pack = (hex) => (255 << 24 | parseInt(hex.slice(4, 6), 16) << 16 | parseInt(hex.slice(2, 4), 16) << 8 | parseInt(hex.slice(0, 2), 16)) >>> 0;
  const ramp = (text) => text.split(' ').map(pack);
  const C = {
    skin: ramp('24130f 3d211a 5a3324 7a4a33 9a6446'),
    skin2: ramp('3a2016 5d3624 83502f a9713f c89258'),
    skin3: ramp('6b3d2c 9a6046 c98a66 e6b08a f6cfad'),
    hair: ramp('07060b 120f18 221b24 3b2e33 54423f'),
    puffer: ramp('3d0713 6e0c1e a3142b d1243a f0505a ffc9c4'),
    tee: ramp('77768c a9a8ba d3d2dc f1f0f2 ffffff'),
    cargo: ramp('3a2616 5d3f24 83603a a88050 c79f6c'),
    kicks: ramp('5b0b18 97152a cf2c3f f7696c'),
    denim: ramp('17406e 2467a4 3a90d0 67b6ea a5dafa'),
    indigo: ramp('0c1830 162c4e 24476f 39628f 6a90b5'),
    jeans: ramp('0e1326 1a2340 2a3860 43568a'),
    white: ramp('8b8aa0 bdbccb e6e5ec ffffff'),
    ragred: ramp('4a0610 8a0f1e c81e30 ee4a55 ffc0c0'), ragblack: ramp('0a0a10 15151e 23242f 3c3e4c 6a6d7c'), ragblue: ramp('0a1f5a 143a9a 1f5ad8 4f8cf5 b4d0ff'),
    lit1: ramp('ffcf7a fff0bd ffffff ffffff'),
    lens: ramp('0c0a14 1d1826 3d3348 8d7f98'),
    gold: ramp('7a4a10 c98a1c ffcf3f fff3a8'),
    steel: ramp('0e0f16 1e202b 353946 5b6172 959db0'),
    wood: ramp('351b0c 5e3415 8a5325 b57b3f'),
    navy: ramp('0a1026 131d42 1f2f63 304887 4c69ae'),
    black: ramp('08080e 12121b 1e1f2c 2f3143 484b62'),
    check: ramp('0b0e20 161b36 272e52 434a6c 73788f a3a7b6 d6d9e6'), durag: ramp('08090f 0e101a 171a28 242839 3a3f54'),
    uniform: ramp('07080f 0f1220 181c30 262b44 3d4462'), dye: ramp('7a5a14 b98f22 eec53c ffe573 fff6b8'), mesh: ramp('2b2d1a 454829 62653c 83855a a3a47c'), violet: ramp('24123f 41206c 62359a 8a55c4 b98bea dfc6ff'), mirror: ramp('0c2a5a 1453a8 2a8be6 7cc8ff d8f2ff'),
    gray: ramp('23242e 3b3d4a 585b6b 7c8091 a6aab8'),
    green: ramp('0c1f12 18381f 28582f 3f7f43 6cab62'),
    olive: ramp('1a200c 303b16 4c5c22 6f8436 9db257'),
    plum: ramp('1c1030 33204f 503577 7550a4'),
    orange: ramp('5a1f08 9a3b0e d9651a ff9d3b ffd08a'),
    potion: ramp('6e0a24 b3123a ee2f55 ff7f8f ffe0e0'),
    glass: ramp('101424 1c2440 31406a 6d86b8 c9dcf5'),
    rust: ramp('2a130c 4a2213 74391c 9c5629 c07d45'),
    teal: ramp('0c2a30 154750 227078 3d9d9c 7accc0'),
    cream: ramp('4b4336 7a6d55 a99a78 d1c49c ece3c4'),
    burnt: ramp('0b0a0d 17151a 26232a 3a343a 57494a'),
    pearl: ramp('5d6078 82869c a4a9bb c2c6d3 d9dce5 ebedf2 f7f8fb ffffff'),
    polo: ramp('08301c 0f4a2b 17683d 238a52 4fb67c'),
    aqua: ramp('0d3b46 14606f 1f8a9b 35b0bd 7fd8dc'),
    neonpink: ramp('6a1240 b02470 ff5fb0 ffc0e2'),
    neon: ramp('5f7a10 9cc41c c8f03a e8ff8a'),
    taupe: ramp('3e342f 63564e 857870 a3968d c2b7ae'),
    wheat: ramp('4f2a0e 7d4a18 b07a30 d3a052'),
    leaf: ramp('14301a 24522c 3a7a40 5a9e58 8cc482'),
    wash: ramp('2c4560 55789b 88abc6 b4cfe0 dcebf2'),
    sand: ramp('4d3c2b 765f46 9d8465 bba17f d8c4a4'),
    camo: ramp('4a3d26 75623f a18a5c c9b27e e6d6a8'),
    concrete: ramp('34333f 53525f 777684 9c9ba6 c2c1c8'),
  };
  const DARK = pack('0a0912');
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
  const step = (colors, level) => colors[clamp(Math.floor(level * colors.length), 0, colors.length - 1)];
  const shade = (colors, level, x, y) => step(colors, level + (bayer(x, y) - 0.5) / colors.length * 0.9);

  function sheet(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    return canvas;
  }

  /* ---------- Models: x is forward, y to the right hand side, z up ---------- */

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const times = (a, b) => a.map((row) => [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));

  const ball = (p, r, c, tex) => ({ kind: 'ball', p, r, R: Math.max(...r), c, tex });
  const tube = (a, b, r, c, tex) => ({ kind: 'tube', a, b, r, p: a.map((v, i) => (v + b[i]) / 2), R: Math.hypot(...a.map((v, i) => v - b[i])) / 2 + r, c, tex });
  // A block with flat sides. planes: [nx, ny, nz, distance from the middle]
  const block = (p, R, planes, c, tex) => ({ kind: 'block', p, R, planes: planes.map(([x, y, z, d]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l, d / l]; }), c, tex });
  const box = (p, [x, y, z], c, tex) => block(p, Math.hypot(x, y, z), [[1, 0, 0, x], [-1, 0, 0, x], [0, 1, 0, y], [0, -1, 0, y], [0, 0, 1, z], [0, 0, -1, z]], c, tex);
  const drum = (p, r, h, c, tex, along = 2) => {
    const planes = [];
    for (let i = 0; i < 14; i++) { const n = [0, 0, 0]; n[(along + 1) % 3] = Math.cos(i / 14 * TAU); n[(along + 2) % 3] = Math.sin(i / 14 * TAU); planes.push([...n, r]); }
    for (const s of [1, -1]) { const n = [0, 0, 0]; n[along] = s; planes.push([...n, h]); }
    return block(p, Math.hypot(r, h) * 1.05, planes, c, tex);
  };

  function meet(part, o, d) {
    if (part.kind === 'solid') return march(o, d);
    if (part.kind === 'ball') {
      const [rx, ry, rz] = part.r;
      const ox = (o[0] - part.p[0]) / rx; const oy = (o[1] - part.p[1]) / ry; const oz = (o[2] - part.p[2]) / rz;
      const dx = d[0] / rx; const dy = d[1] / ry; const dz = d[2] / rz;
      const a = dx * dx + dy * dy + dz * dz; const b = ox * dx + oy * dy + oz * dz; const c = ox * ox + oy * oy + oz * oz - 1;
      const h = b * b - a * c;
      if (h < 0) return null;
      const t = (-b - Math.sqrt(h)) / a;
      return [t, unit([(ox + dx * t) / rx, (oy + dy * t) / ry, (oz + dz * t) / rz])];
    }
    if (part.kind === 'tube') {
      const ba = part.b.map((v, i) => v - part.a[i]); const oa = o.map((v, i) => v - part.a[i]);
      const baba = dot(ba, ba); const bard = dot(ba, d); const baoa = dot(ba, oa); const rdoa = dot(d, oa);
      const a = baba - bard * bard; const b = baba * rdoa - baoa * bard; const c = baba * dot(oa, oa) - baoa * baoa - part.r * part.r * baba;
      let best = null;
      const h = b * b - a * c;
      if (a > 1e-6 && h >= 0) { const t = (-b - Math.sqrt(h)) / a; const y = baoa + t * bard; if (y > 0 && y < baba) best = [t, y / baba]; }
      if (!best) {
        for (const end of [0, 1]) {
          const oc = end ? o.map((v, i) => v - part.b[i]) : oa;
          const e = dot(d, oc); const k = e * e - dot(oc, oc) + part.r * part.r;
          if (k >= 0 && (!best || -e - Math.sqrt(k) < best[0])) best = [-e - Math.sqrt(k), end];
        }
      }
      if (!best) return null;
      const [t, y] = best;
      return [t, unit(oa.map((v, i) => v + d[i] * t - ba[i] * y))];
    }
    let near = -1e9; let far = 1e9; let n = null;
    const q = o.map((v, i) => v - part.p[i]);
    for (const plane of part.planes) {
      const down = dot(plane, d); const out = plane[3] - dot(plane, q);
      if (Math.abs(down) < 1e-9) { if (out < 0) return null; continue; }
      const t = out / down;
      if (down < 0) { if (t > near) { near = t; n = plane; } } else if (t < far) far = t;
    }
    return n && near < far ? [near, n] : null;
  }

  // Renders a model into a picture. ox, oy is the place of the model's origin in it.
  function render(parts, { w, h, ox, oy, yaw = 0, fall = 0, lean = 0, scale = 1, tilt = TILT, dither = false, lift = 0 }) {
    const [cy, sy, cf, sf, cl, sl] = [Math.cos(yaw), Math.sin(yaw), Math.cos(fall), Math.sin(fall), Math.cos(lean), Math.sin(lean)];
    const G = times(times([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]], [[cf, 0, -sf], [0, 1, 0], [sf, 0, cf]]), [[1, 0, 0], [0, cl, -sl], [0, sl, cl]]);
    const back = (v) => [0, 1, 2].map((j) => G[0][j] * v[0] + G[1][j] * v[1] + G[2][j] * v[2]);
    const s = Math.sin(tilt); const c = Math.cos(tilt);
    const d = back([0, -c, -s]);
    const light = back(unit([-0.55, 0.45, 0.85]));
    const data = new Uint32Array(w * h); const depth = new Float32Array(w * h).fill(1e9);
    for (const part of parts) {
      const at = G.map((row) => dot(row, part.p));
      const px = ox + at[0] * scale; const py = oy + (at[1] * s - (at[2] + lift) * c) * scale; const R = part.R * scale + 1;
      for (let y = Math.max(0, Math.floor(py - R)); y < Math.min(h, py + R); y++) {
        for (let x = Math.max(0, Math.floor(px - R)); x < Math.min(w, px + R); x++) {
          const sx = (x + 0.5 - ox) / scale; const v = (y + 0.5 - oy) / scale;
          const o = back([sx, v * s, -v * c - lift]);
          const hit = meet(part, o, d);
          const i = y * w + x;
          if (!hit || hit[0] >= depth[i]) continue;
          const [t, n] = hit;
          let colors = part.c; let level = 0.3 + 0.62 * Math.max(0, dot(n, light));
          if (part.tex) {
            const look = part.tex([o[0] + d[0] * t - part.p[0], o[1] + d[1] * t - part.p[1], o[2] + d[2] * t - part.p[2]], n, level);
            if (look === null) continue;
            if (look !== undefined) { if (Array.isArray(look)) { [colors, level] = [look[0], level + (look[1] || 0)]; } }
          }
          depth[i] = t;
          data[i] = dither ? shade(colors, level, x, y) : step(colors, level);
        }
      }
    }
    // A dark line around, and a darker edge where one part stands in front of another
    const image = new ImageData(w, h); const out = new Uint32Array(image.data.buffer);
    const gap = 3.2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const sides = [x ? i - 1 : i, x < w - 1 ? i + 1 : i, y ? i - w : i, y < h - 1 ? i + w : i];
        if (!data[i]) { if (sides.some((j) => data[j])) out[i] = DARK; continue; }
        out[i] = data[i];
        if (sides.some((j) => data[j] && depth[j] < depth[i] - gap)) {
          const v = data[i];
          out[i] = (255 << 24 | (v >>> 16 & 255) * 0.6 << 16 | (v >>> 8 & 255) * 0.6 << 8 | (v & 255) * 0.6) >>> 0;
        }
      }
    }
    const canvas = sheet(w, h);
    canvas.getContext('2d').putImageData(image, 0, 0);
    return canvas;
  }

  /* ---------- People ---------- */

  const flat = (colors, level = 0) => [colors, level];
  const SMALL = { L: ['1.', '1.', '1.', '1.', '11'], E: ['11', '1.', '11', '1.', '11'], A: ['111', '1.1', '111', '1.1', '1.1'], D: ['11.', '1.1', '1.1', '1.1', '11.'], N: ['1..1', '11.1', '1.11', '1..1', '1..1'], V: ['1.1', '1.1', '1.1', '1.1', '.1.'], R: ['11.', '1.1', '11.', '1.1', '1.1'], F: ['11', '1.', '11', '1.', '1.'], O: ['111', '1.1', '1.1', '1.1', '111'], W: ['1...1', '1...1', '1.1.1', '11.11', '1...1'] };

  // Red shiny puffer vest, white tee, brown cargo pants, red sneakers
  function redVest(parts) {
    [[12.4, 5.6], [14.7, 6], [17, 6.1], [19.2, 5.7]].forEach(([z, side], i) => parts.push(ball([0, 0, z], [side * 0.77, side, 2], C.puffer, (q, n, level) => {
      if (n[0] > 0.6 && Math.abs(q[1]) < 0.35) return flat(C.puffer, -0.4);
      // The shine runs along every fold
      if (level > 0.74 && q[2] > 0.9 && noise(q[1] * 0.9 + 9, i * 3) > 0.5) return flat(C.puffer, 0.16);
      return flat(C.puffer, q[2] < -0.7 ? -0.3 : -0.17);
    })));
    parts.push(ball([-0.2, 0, 21.4], [3.5, 3.9, 1.7], C.puffer, (q) => flat(C.puffer, q[2] < -0.6 ? -0.3 : -0.15)));
    parts.push(ball([0, 0, 16], [4, 5.3, 5], C.puffer, () => flat(C.puffer, -0.4)));
    parts.push(box([0, 0, 11], [3.4, 4.5, 1], C.black));
  }
  // Dark blue denim jacket with thick white seams: a pointed yoke, two pockets with a flap and a horseshoe, copper buttons
  const seam = (q, low = 0) => flat(C.white, (noise(q[1] * 3 + 7, q[2] * 3) > 0.5 ? 0.1 : -0.12) - low);
  function denimJacket(parts) {
    const cloth = (up) => (q, n) => {
      const z = q[2] + up; const beside = Math.abs(q[1]); const front = n[0] > 0.15;
      if (z < 11.6) return Math.abs(z - 11.4) < 0.2 ? seam(q) : flat(C.indigo, -0.12);
      const yoke = 18.3 + Math.abs(beside - 2.5) * 0.45;
      if (front) {
        if (beside < 0.5) return beside < 0.36 && Math.abs(((z + 9.2) % 2.7) - 1.3) < 0.42 ? flat(C.steel, 0.6) : flat(C.indigo, -0.08);
        if (beside < 0.82) return seam(q);
        if (beside > 1.35 && beside < 4.05 && z > 13.6 && z < 17.5) {
          const x = beside - 2.7; const flap = 15.9 + Math.abs(x) * 0.5;
          if (Math.abs(x) > 1.05 && z > 16.7) return flat(C.rust, 0.35);
          if (Math.abs(x) > 1.08 || z < 13.95 || z > 17.2) return seam(q);
          if (Math.hypot(x, z - 16.6) < 0.36) return flat(C.steel, 0.65);
          if (Math.abs(z - flap) < 0.2) return seam(q);
          if (z < flap && Math.abs(Math.hypot(x, (z - 15.5) * 0.85) - 0.68) < 0.17) return seam(q, 0.08);
          return flat(C.indigo, z > flap ? 0.05 : -0.08);
        }
        if (z < 13.6 && Math.abs(beside - 2.7) < 0.2) return seam(q);
        if (Math.abs(z - yoke) < 0.2) return seam(q);
        if (z > yoke && noise(q[1] * 1.7 + 14, z * 1.9) > 0.78) return flat(C.indigo, 0.4);        // worn out on the shoulders
      } else {
        if (Math.abs(z - 18.4 - beside * 0.12) < 0.22) return seam(q);
        if (z < 18.4 && Math.abs(beside - 1.9 - (z - 12) * 0.12) < 0.22) return seam(q);
      }
      return flat(C.indigo, (z > 18 ? 0.16 : 0.04) + (noise(q[1] * 1.6 + 40, z * 1.4) - 0.5) * 0.14);
    };
    parts.push(ball([0, 0, 16.2], [4, 5.6, 6.2], C.indigo, cloth(16.2)), ball([0, 0, 12.9], [4, 5.3, 3.2], C.indigo, cloth(12.9)));
    // Collar with a light edge, open at the front
    const edge = (q) => (q[2] < -0.45 ? seam(q) : flat(C.indigo, 0.12));
    for (const s of [-1, 1]) parts.push(tube([3.5, s * 2.3, 19.9], [1.5, s * 3.3, 22.4], 1, C.indigo, edge), tube([1.5, s * 3.3, 22.4], [-2.4, s * 2.3, 22.6], 1, C.indigo, edge));
    parts.push(tube([-2.4, -2.3, 22.6], [-2.4, 2.3, 22.6], 1, C.indigo, edge));
  }

  // Green polo with white stripes on the shoulders and a white band with letters across the chest
  function greenPolo(parts) {
    const letters = '1.111.111.1...1.1|1..1..1.1.1...1.1|1..1..111.1...111|1..1..1.1.1....1.|1..1..1.1.111..1.'.split('|');
    const cloth = (up) => (q, n) => {
      const z = q[2] + up; const front = n[0] > 0.2; const beside = Math.abs(q[1]);
      if (z > 13.6 && z < 17.4) {
        // One sign after another, from his right to his left hand
        const row1 = Math.floor((17 - z) / 0.6); const at = Math.floor((3.9 - q[1]) / 0.46);
        return front && letters[row1] && letters[row1][at] === '1' ? flat(C.black, 0.05) : flat(C.white, 0.15);
      }
      if (Math.abs(z - 17.6) < 0.25 || Math.abs(z - 13.4) < 0.25) return flat(C.puffer, 0.1);
      if (front && z > 17.6 && beside < 0.35) return flat(C.polo, -0.35);
      if (front && q[1] > 1.7 && q[1] < 3.3 && z > 18.1 && z < 20.2) return z > 19.3 ? flat(C.white, 0.2) : q[1] < 2.2 ? flat(C.polo, 0.3) : q[1] > 2.8 ? flat(C.puffer, 0.2) : flat(C.white, 0.2);       // a patch
      return flat(C.polo, (noise(q[1] * 1.4 + 8, z * 1.2) - 0.5) * 0.12);
    };
    parts.push(ball([0, 0, 16.2], [3.8, 5.4, 6], C.polo, cloth(16.2)), ball([0, 0, 12.8], [3.7, 5, 3.2], C.polo, cloth(12.8)));
    for (const k of [-1, 1]) parts.push(tube([2.6, k * 0.9, 20.2], [0.6, k * 3, 22], 0.85, C.polo, (q) => (q[2] > 0.35 ? flat(C.white, 0.2) : undefined)), tube([0.6, k * 3, 22], [-2.4, k * 1.8, 22], 0.85, C.polo, (q) => (q[2] > 0.35 ? flat(C.white, 0.2) : undefined)));
    parts.push(box([0, 0, 10.6], [3.5, 4.6, 0.9], C.black, (q, n) => (n[0] > 0.6 && Math.abs(q[1]) < 0.9 ? flat(C.steel, 0.4) : undefined)));
  }

  // Tight white tee with a crest and small letters, a gray shirt hangs out under it
  function whiteTee(parts) {
    const crest = '1111111|1...1.1|1..11.1|1.111.1|1..11.1|1.1.1.1|.1...1.|..111..'.split('|');
    const letters = '.1.1.1.|.......|..1.1..'.split('|');
    const cloth = (up) => (q, n) => {
      const z = q[2] + up; const front = n[0] > 0.2;
      if (z < 13.3) return flat(C.gray, 0.12 + (noise(q[1] * 1.6 + 12, z * 2) - 0.5) * 0.2);
      if (front) {
        const over = crest[Math.floor((20.1 - z) / 0.5)]; const mark = letters[Math.floor((15.8 - z) / 0.5)];
        const at = Math.floor((1.65 - q[1]) / 0.47);
        if ((over && over[at] === '1') || (mark && mark[at] === '1')) return flat(C.black, 0.1);
        // Folds of the tight cloth
        if (z < 15.4 && Math.abs(q[1]) > 2 && Math.abs(((z + Math.abs(q[1]) * 0.5) % 1.7) - 0.8) < 0.22) return flat(C.tee, -0.22);
      }
      return flat(C.tee, z < 13.7 ? -0.25 : 0.04);
    };
    parts.push(ball([0, 0, 16.2], [3.6, 5.2, 6], C.tee, cloth(16.2)), ball([0, 0, 12.8], [3.6, 4.8, 3.2], C.tee, cloth(12.8)));
    parts.push(tube([0.3, -1.6, 22], [0.3, 1.6, 22], 1.7, C.tee), box([0, 0, 10.5], [3.5, 4.6, 0.8], C.black, (q, n) => (n[0] > 0.6 && Math.abs(Math.abs(q[1]) - 2.4) < 0.35 ? flat(C.tee) : undefined)));
  }
  // Black shiny puffer jacket, open over a white tee with a deep neck
  function openPuffer(parts) {
    [[12.6, 5.5], [14.9, 5.9], [17.2, 6], [19.3, 5.6]].forEach(([z, side], i) => parts.push(ball([0, 0, z], [side * 0.77, side, 2], C.black, (q, n, level) => {
      const open = 2.5 - i * 0.12;
      if (n[0] > 0 && Math.abs(q[1]) < open) return null;
      if (n[0] > 0 && Math.abs(q[1]) < open + 0.4) return flat(C.steel, 0.35);
      if (level > 0.68 && q[2] > 0.7 && noise(q[1] * 0.9 + 9, i * 3) > 0.42) return flat(C.steel, 0.42);
      return flat(C.black, q[2] < -0.7 ? -0.35 : 0.08);
    })));
    parts.push(ball([-0.6, 0, 21.6], [3.7, 4.3, 1.7], C.black, (q) => (q[0] > 1.6 && Math.abs(q[1]) < 2.6 ? null : flat(C.black, q[2] < -0.5 ? -0.3 : 0.15))));
    parts.push(ball([0, 0, 16], [3.9, 4.8, 6.2], C.tee, (q, n) => {
      if (n[0] > 0 && q[2] > 3 && Math.abs(q[1]) < (q[2] - 3) * 0.75) return flat(C.skin, 0.05);
      return flat(C.tee, Math.abs(q[1]) > 1.9 ? -0.22 : 0.02);
    }));
    parts.push(box([0, 0, 10.7], [3.5, 4.6, 0.8], C.gray, (q, n) => (n[0] > 0.6 && Math.abs(q[1]) < 1 ? flat(C.steel, 0.5) : undefined)));
  }
  // White baseball tee with black sleeves and a slogan, checked shorts and a light checked belt under it
  function sloganTee(parts) {
    const rows = ['LEAD', 'NEVER', 'FOLLOW'].map((word) => [...word].reduce((lines, s) => lines.map((l, i) => l + (l ? '.' : '') + SMALL[s][i]), ['', '', '', '', '']));
    const cloth = (up) => (q, n) => {
      const z = q[2] + up; const beside = Math.abs(q[1]);
      if (z < 12.4) return flat(C.steel, (Math.floor(q[1] * 1.3 + 40) + Math.floor(z * 1.6)) % 2 ? 0.1 : 0.45);
      if (beside > 3.5 + (21 - z) * 0.22 || (z > 21.2 && beside < 2.8)) return flat(C.black, 0.08);
      if (n[0] > 0.12) {
        const k = Math.floor((19.9 - z) / 2.35); const word = rows[k];
        if (word && z < 19.9) {
          const line = word[Math.floor(((19.9 - z) % 2.35) / 0.38)];
          const at = Math.floor((word[0].length * 0.33 / 2 - q[1]) / 0.33);
          if (line && line[at] === '1') return flat(C.black, 0);
        }
      }
      return flat(C.tee, z < 12.9 ? -0.25 : 0.06);
    };
    parts.push(ball([0, 0, 16.2], [3.9, 5.5, 6.1], C.tee, cloth(16.2)), ball([0, 0, 12.8], [3.8, 5.1, 3.2], C.tee, cloth(12.8)));
    parts.push(box([0, 0, 10.5], [3.6, 4.7, 0.8], C.cream, (q, n) => (n[0] > 0.6 && Math.abs(q[1]) < 0.9 ? flat(C.gold, 0.1) : flat(C.cream, Math.floor(q[1] * 1.2 + 40) % 2 ? 0.15 : -0.2))));
  }

  // A picture of rows of signs: the sign at a place, across and down from its upper left corner
  const signAt = (rows, across, down) => { const row = rows[Math.floor(down)]; const sign = row && across >= 0 ? row[Math.floor(across)] : undefined; return sign === '.' ? undefined : sign; };

  // Aqua polo with a flag on one side, a neon patch on the other, and a chain with a square of ice
  function aquaPolo(parts) {
    const patch = ['..11..', '.111..', '..1111', '.1111.', '111111', '.1..1.', '1...1.'];
    const cloth = (up) => (q, n) => {
      const z = q[2] + up; const front = n[0] > 0.2; const beside = Math.abs(q[1]);
      if (front) {
        if (beside < 1 && z > 18.4) return flat(C.aqua, beside > 0.72 ? -0.35 : Math.abs(((z + 9) % 1.5) - 0.7) < 0.24 && beside < 0.28 ? 0.45 : -0.08);
        if (q[1] > 1.5 && q[1] < 3.7 && z > 17.4 && z < 19) return q[1] > 2.7 && z > 18.2 ? flat(C.navy, 0.1) : flat(Math.floor(z / 0.32) % 2 ? C.puffer : C.white, 0.15);
        if (q[1] > 1.7 && q[1] < 3.6 && z > 16.3 && z < 17) return Math.floor((q[1] + 9) / 0.3) % 2 ? flat(C.navy, 0) : undefined;
        if (signAt(patch, (-1.4 - q[1]) / 0.36, (19.6 - z) / 0.42)) return flat(C.neon, 0.15);
      }
      return flat(C.aqua, (noise(q[1] * 1.4 + 8, z * 1.2) - 0.5) * 0.14);
    };
    parts.push(ball([0, 0, 16.2], [3.7, 5.3, 6], C.aqua, cloth(16.2)), ball([0, 0, 12.8], [3.6, 4.9, 3.2], C.aqua, cloth(12.8)));
    for (const k of [-1, 1]) parts.push(tube([2.6, k * 1, 20.3], [0.6, k * 3, 22], 0.85, C.aqua), tube([0.6, k * 3, 22], [-2.4, k * 1.8, 22], 0.85, C.aqua), tube([2.9, k * 1.7, 20.6], [4.3, k * 0.5, 15.2], 0.38, C.gold, (q) => flat(C.gold, Math.floor(q[2] * 2.2 + 40) % 2 ? 0.35 : 0)));
    parts.push(box([4.4, 0, 14.4], [0.4, 1.25, 1.15], C.pearl, (q) => flat(C.pearl, noise(q[1] * 3 + 5, q[2] * 3) > 0.5 ? 0.3 : -0.1)));
    parts.push(box([0, 0, 10.6], [3.6, 4.7, 0.75], C.navy, (q, n) => (n[0] > 0.6 && Math.abs(q[1] + 0.8) < 0.75 ? flat(C.steel, 0.5) : Math.abs(q[2]) < 0.26 ? flat(C.white, 0.05) : undefined)));
    parts.push(tube([3.9, -0.4, 10.4], [4.1, 2.6, 8.4], 0.55, C.navy, (q, n) => (n[0] > 0.8 ? flat(C.white, 0.05) : undefined)));
  }
  // Taupe polo with a fine woven pattern, dark brown collar and a brown belt with a gold buckle
  function patternPolo(parts) {
    const cloth = (up) => (q, n) => {
      const z = q[2] + up; const front = n[0] > 0.2; const beside = Math.abs(q[1]);
      if (front && beside < 0.75 && z > 17) return flat(C.taupe, beside > 0.5 ? -0.35 : Math.abs(((z + 9) % 1.6) - 0.8) < 0.26 && beside < 0.28 ? 0.45 : 0.12);
      const a = Math.abs((((q[1] + z) / 1.5) % 1 + 1) % 1 - 0.5); const b = Math.abs((((q[1] - z) / 1.5) % 1 + 1) % 1 - 0.5);
      return flat(C.taupe, a < 0.13 || b < 0.13 ? -0.2 : a > 0.38 && b > 0.38 ? -0.3 : 0.1);
    };
    parts.push(ball([0, 0, 16.2], [3.8, 5.4, 6], C.taupe, cloth(16.2)), ball([0, 0, 12.8], [3.7, 5, 3.2], C.taupe, cloth(12.8)));
    for (const k of [-1, 1]) parts.push(tube([2.7, k * 1.1, 20.1], [0.6, k * 3, 22], 0.95, C.rust, () => flat(C.rust, -0.15)), tube([0.6, k * 3, 22], [-2.4, k * 1.8, 22], 0.95, C.rust, () => flat(C.rust, -0.15)));
    parts.push(box([0, 0, 10.6], [3.6, 4.7, 0.8], C.wood, (q, n) => (n[0] > 0.6 && Math.abs(q[1]) < 1 ? flat(C.gold, Math.abs(q[1]) < 0.45 && Math.abs(q[2]) < 0.35 ? -0.35 : 0.2) : flat(C.wood, Math.floor(q[1] * 1.4 + 40) % 2 ? 0.05 : -0.25))));
  }
  // Red leather jacket with green sleeves, open over a white tee. On its back the head of a chief with a big feather bonnet looks to the left.
  const FACE = ['...cccccccc', '..ccccccccc', '..ccccccccc', '..kkkkccccc', '.cckkcccckc', '.cccccccckc', 'ccccccccckc', 'cccccccckcc', 'cckccccckcc', '..cccccckcc', '.kkkkccccc.', '..ccccccc..', '..kkccccc..', '..cccccc...', '...cccc....'];
  function chief(across, up) {
    const face = signAt(FACE, (across + 4.4) / 0.31, (1.35 - up) / 0.31);
    if (face) return face === 'c' ? flat(C.cream, 0.3) : flat(C.black, 0);
    const x = across - 0.35; const y = up - 0.1; const far = Math.hypot(x, y); const angle = Math.atan2(y, x);
    if (far < 2.5) {
      // Beads of the bonnet in rows, a light edge around
      if (far > 2.2 && angle > -1.9 && angle < 2.9) return flat(C.cream, 0.15);
      return Math.floor(far / 0.36 + 40) % 2 && Math.floor(angle * far * 2.2 + 80) % 2 ? flat(C.cream, -0.05) : flat(C.leaf, -0.25);
    }
    if (angle > 2.5 || angle < -1.95) return undefined;
    // Feathers: long pointed rays with a gap between two of them
    const ray = ((angle + 9) / 0.27) % 1; const long = 4.15 - Math.abs(ray - 0.58) * 1.3 - Math.max(0, angle - 1.4) * 0.8;
    if (far > long) return undefined;
    return ray < 0.2 ? flat(C.puffer, -0.42) : flat(C.cream, far > 3.6 ? 0.1 : 0.32);
  }
  function chiefJacket(parts) {
    const open = 1.9;
    const leather = (up) => (q, n, level) => {
      const z = q[2] + up; const beside = Math.abs(q[1]);
      if (n[0] > 0 && beside < open + (z - 14) * 0.05) return null;
      if (n[0] > 0 && beside < open + 0.45) return flat(C.steel, 0.45);
      if (z < 11.9) return flat(C.leaf, Math.floor(q[1] * 2 + 60) % 2 ? -0.2 : 0);
      if (n[0] < -0.05) {
        const mark = chief(q[1], z - 15.6);
        if (mark) return mark;
        // Green letters in an arc over it, too small to be read
        const far = Math.hypot(q[1], z - 14.6); const a = Math.atan2(z - 14.6, q[1]);
        if (far > 5.15 && far < 5.9 && a > 0.35 && a < 2.8 && ((a + 9) / 0.2) % 1 > 0.28) return flat(C.leaf, noise(a * 14, far * 5) > 0.7 ? 0.3 : 0.05);
      }
      return flat(C.puffer, level > 0.8 ? -0.04 : -0.02);
    };
    parts.push(ball([0, 0, 16.2], [4.3, 6, 6.2], C.puffer, leather(16.2)), ball([0, 0, 13], [4.3, 5.7, 3.2], C.puffer, leather(13)));
    parts.push(ball([0, 0, 16], [3.8, 5.2, 6], C.tee, (q) => flat(C.tee, Math.abs(q[1]) > 1.5 ? -0.25 : (noise(q[1] * 1.5, q[2]) - 0.5) * 0.1)), box([0, 0, 11], [3.4, 4.4, 1], C.tee));
    for (const k of [-1, 1]) parts.push(tube([2.4, k * 2.6, 20.6], [0.4, k * 3.3, 22.2], 0.9, C.leaf), tube([0.4, k * 3.3, 22.2], [-2.6, k * 1.9, 22.2], 0.9, C.leaf));
    parts.push(tube([-2.6, -1.9, 22.2], [-2.6, 1.9, 22.2], 0.9, C.leaf));
    // Waistband with a leather label on the back
    parts.push(box([0, 0, 10.2], [3.5, 4.6, 0.9], C.jeans, (q, n) => {
      if (n[0] < -0.6 && q[1] > 0.7 && q[1] < 3.3 && q[2] > -0.75) return flat(C.cream, Math.abs(q[2]) < 0.2 && Math.floor(q[1] * 3) % 2 ? -0.4 : 0.05);
      return Math.abs(q[2] + 0.6) < 0.16 ? flat(C.cream, 0) : undefined;
    }));
  }

  // Heavy vest with plates and pouches, white letters on the back stay only a bright stripe
  function swatVest(parts) {
    parts.push(ball([0, 0, 15.6], [3.8, 5.3, 6], C.navy), box([0, 0, 16.2], [4.5, 5.2, 4.6], C.black, (q, n) => {
      const beside = Math.abs(q[1]); const z = q[2];
      if (n[0] > 0.7 || n[0] < -0.7) {
        if (z > 1 && z < 2.9 && beside < 3.6) return flat(C.white, Math.floor((q[1] + 9) / 0.9) % 2 ? 0.2 : -0.35);
        if (n[0] > 0 && z < -0.6 && z > -3.8) return flat(C.steel, Math.abs(beside % 2.6 - 1.3) < 1 ? 0.12 : -0.3);
        return flat(C.black, 0.05);
      }
      return flat(C.black, z > 3.6 ? 0.2 : 0);
    }));
    for (const k of [-1, 1]) parts.push(ball([0, k * 5.8, 20.4], [2.8, 2.4, 1.9], C.black, () => flat(C.black, 0.15)), box([0.5, k * 4.8, 10.4], [1.6, 0.9, 1.8], C.steel));
    parts.push(box([0, 0, 11], [3.7, 4.7, 0.9], C.black));
  }

  // what it is good for is in FITS, what unlocks it in TASKS, back: it turns all around, there is something to see on the back
  const OUTFITS = [
    { id: 'puffer', name: 'RED PUFFER', color: '#f0505a', vest: redVest, pants: C.cargo, cargo: true, shoes: C.kicks, sole: true, skin: C.skin, sleeve: C.tee, dreads: true, watch: true },
    { id: 'denim', name: '3HUNNA', color: '#67b6ea', vest: denimJacket, pants: C.jeans, stitched: true, shoes: C.white, skin: C.skin, sleeve: C.indigo, long: true, seams: true, dreads: true, shades: true },
    { id: 'polo', name: 'GREEN POLO', color: '#4fc47a', vest: greenPolo, pants: C.camo, camo: true, shoes: C.wood, skin: C.skin, sleeve: C.polo, stripe: true, dreads: true, shades: true, ink: true, watch: true },
    { id: 'white', name: 'ALL WHITE', color: '#e8e4ea', vest: whiteTee, pants: C.tee, shoes: C.black, laces: C.white, skin: C.skin, sleeve: C.tee, dreads: true, bangs: true, watch: true },
    { id: 'black', name: 'BLACK PUFFER', color: '#ff7f8f', vest: openPuffer, pants: C.puffer, cargo: true, shoes: C.white, skin: C.skin, sleeve: C.black, puffy: true, dreads: true, watch: true },
    { id: 'slogan', name: 'NEVER FOLLOW', color: '#ffcf3f', vest: sloganTee, pants: C.wash, washed: true, shoes: C.gray, laces: C.gold, skin: C.skin, sleeve: C.black, quarter: true, dreads: true, band: true, ink: true },
    { id: 'aqua', name: 'AQUA POLO', color: '#35b0bd', vest: aquaPolo, pants: C.tee, shoes: C.gray, laces: C.aqua, skin: C.skin, sleeve: C.aqua, number: true, dreads: true, bangs: true, watch: true },
    { id: 'pattern', name: 'GUCCI SOSA', color: '#c2b7ae', vest: patternPolo, pants: C.wash, washed: true, shoes: C.white, skin: C.skin, sleeve: C.taupe, cuffs: C.rust, dreads: true, ink: true, watch: C.pearl },
    { id: 'religion', name: 'TRUE RELIGION', color: '#5a9e58', vest: chiefJacket, pants: C.jeans, stitched: true, shoes: C.wheat, boots: true, back: true, skin: C.skin, sleeve: C.leaf, long: true, patches: true, dreads: true, tails: true },
  ];
  const SNITCHES = [
    { skin: C.skin, top: C.gray, hood: C.gray, pants: C.black, shoes: C.white, long: true },
    { skin: C.skin2, top: C.tee, rag: C.black, pants: C.jeans, shoes: C.gray, chain: true },
    { skin: C.skin3, top: C.black, beanie: C.orange, pants: C.gray, shoes: C.white, long: true },
    { skin: C.skin2, top: C.plum, hood: C.plum, pants: C.jeans, shoes: C.black, long: true },
    { skin: C.skin, top: C.olive, cap: C.olive, pants: C.cargo, shoes: C.orange, long: true, chain: true },
    { skin: C.skin3, top: C.tee, cap: C.teal, pants: C.jeans, shoes: C.white },
  ];
  // gone: the slow ones who stagger a lot
  // Thin, without a shirt and dirty. wild: hair to all sides, beard: its colour, bald, torn: trousers only under the knees
  const FEINS = [
    { skin: C.skin3, bare: 3, wild: C.wood, beard: C.wood, pants: C.cargo, torn: true },
    { skin: C.skin, bare: 11, bald: true, beard: C.gray, pants: C.gray, gone: true },
    { skin: C.skin2, bare: 23, wild: C.hair, pants: C.jeans, torn: true },
    { skin: C.skin3, bare: 37, beanie: C.rust, beard: C.hair, pants: C.olive, gone: true },
    { skin: C.skin2, bare: 51, bald: true, pants: C.black, torn: true },
  ];
  /* Clothes of the gang members */
  // White drops with a tail and dark dots between them in rows, like on every bandana
  function paisley(colors, u, v) {
    const row = Math.floor(v / 2.7 + 40); const across = u / 3.7 + 40 + (row % 2) * 0.5; const s = row % 2 ? 1 : -1;
    const x = (across - Math.floor(across) - 0.5) * 3.7 * s; const y = (v / 2.7 + 40 - row - 0.5) * 2.7;
    if (Math.hypot(x, y) < 0.62 || (x > 0.2 && x < 1.3 && Math.abs(y - x * 0.6) < 0.34)) return flat(C.white, 0.05);
    if (Math.hypot(x + 1.3, y + 0.5) < 0.4) return flat(colors, -0.5);
    return flat(colors, -0.16);
  }
  const wrapped = (colors, radius) => (q) => paisley(colors, Math.atan2(q[1], q[0]) * radius, q[2]);
  // Loose cloth that hangs over the trousers. mark: what is on the front
  const loose = (colors, mark, wide = 1) => (parts) => {
    const cloth = (up) => (q, n) => (mark && mark(q[1], q[2] + up, n)) || flat(colors, (noise(q[1] * 1.3 + 30, (q[2] + up) * 1.1) - 0.5) * 0.18);
    parts.push(ball([0, 0, 16.2], [4 * wide, 5.7 * wide, 6.1], colors, cloth(16.2)), ball([0, 0, 12.2], [4.1 * wide, 5.6 * wide, 3.6], colors, cloth(12.2)));
  };
  const hoodie = (colors, down) => (parts) => {
    loose(colors, (y, z, n) => (n[0] > 0.3 && z < 14.4 && z > 11 && Math.abs(y) < 3.4 - (z - 11) * 0.35 ? flat(colors, z > 14 ? -0.3 : -0.12) : n[0] > 0.4 && z > 17 && Math.abs(Math.abs(y) - 1) < 0.28 ? flat(C.white, 0) : z < 9.9 ? flat(colors, -0.25) : null), 1.06)(parts);
    if (down) parts.push(ball([-2.6, 0, 21], [2.8, 4.4, 2.6], colors, () => flat(colors, -0.08)), tube([1.6, -3, 21.4], [1.6, 3, 21.4], 0.9, colors));
  };
  // A sleeveless top on the skin, narrow: how wide it is on the shoulders
  const tank = (colors, skin, narrow, mark) => (parts) => {
    const cloth = (up) => (q, n) => {
      const z = q[2] + up; const beside = Math.abs(q[1]);
      if (z > 17.2 && (beside > narrow + 1.6 || (z > 19 && beside < (n[0] > 0 ? 1.9 : 1.2)))) return flat(skin, z > 19 && n[0] > 0.2 ? 0.05 : 0);
      return (mark && mark(q[1], z, n)) || flat(colors, Math.abs(((q[1] + 20) % 1.6) - 0.8) < 0.2 ? -0.1 : 0.06);
    };
    parts.push(ball([0, 0, 16.4], [3.8, 5.4, 6], colors, cloth(16.4)), ball([0, 0, 12.4], [3.8, 5.1, 3.6], colors, cloth(12.4)));
  };
  const number = (rows, colors) => (y, z, n) => (Math.abs(n[0]) > 0.3 && signAt(rows, (1.9 - y * Math.sign(n[0])) / 0.56, (17.6 - z) / 0.75) ? flat(colors, 0.2) : null);
  const zipper = (y, z, n) => (n[0] > 0.3 && Math.abs(y) < 0.4 ? flat(C.white, 0) : z < 9.8 ? flat(C.black, 0.1) : null);
  // A new one for everybody: person() moves the parts while he walks, a shared one would rise over the heads.
  const chain = () => [...[-1, 1].map((s) => tube([2.6, s * 2.4, 20.4], [4.4, 0, 16.4], 0.55, C.gold)), ball([4.5, 0, 15.6], [0.8, 1.3, 1.3], C.gold)];
  const iced = (vest) => (parts) => { vest(parts); parts.push(...chain()); };
  /*
    rags: colour of the bandana, tied: over the hair (cap), around the forehead (band) or over the face (mask). weapon: what this one carries.
    baggy: wide jeans that fall over the shoes, shorts: bare legs under them and high socks, track: white stripes on the arms and on the legs.
    The first half of them wears red, the second one blue.
  */
  const CREW = [
    { skin: C.skin, rags: C.ragred, tied: 'mask', hood: C.black, top: C.black, vest: hoodie(C.black), long: true, wide: true, pants: C.jeans, baggy: true, shoes: C.white, weapon: 'bat' },
    { skin: C.skin2, rags: C.ragred, tied: 'cap', tank: true, vest: iced(tank(C.white, C.skin2, 1.9)), ink: true, pants: C.black, shorts: C.ragred, shoes: C.white, weapon: 'knuckles' },
    { skin: C.skin3, rags: C.ragred, tied: 'band', braids: true, top: C.black, vest: iced(loose(C.black, zipper)), long: true, wide: true, track: true, pants: C.black, shoes: C.kicks, weapon: 'knuckles' },
    { skin: C.skin, rags: C.ragred, tied: 'cap', tank: true, vest: iced(tank(C.black, C.skin, 3.2, number(['11.111', '.1.1.1', '.1.111', '.1...1', '111.11'], C.ragred))), ink: true, pants: C.wash, washed: true, baggy: true, shoes: C.kicks, weapon: 'bat' },
    { skin: C.skin2, rags: C.ragblue, tied: 'cap', top: C.gray, vest: hoodie(C.gray, true), long: true, wide: true, pants: C.indigo, baggy: true, shoes: C.white, weapon: 'bat' },
    { skin: C.skin, rags: C.ragblue, tied: 'mask', braids: true, tank: true, vest: tank(C.white, C.skin, 1.9), ink: true, pants: C.wash, washed: true, baggy: true, shoes: C.black, weapon: 'knuckles' },
    { skin: C.skin2, rags: C.ragblue, tied: 'band', top: C.navy, vest: iced(loose(C.navy, zipper)), long: true, wide: true, track: true, pants: C.navy, shoes: C.white, weapon: 'bat' },
    { skin: C.skin3, rags: C.ragblue, tied: 'cap', tank: true, vest: tank(C.ragblue, C.skin3, 3.2, number(['111.111', '..1...1', '111..11', '1.....1', '111.111'], C.white)), ink: true, pants: C.ragblue, shorts: C.white, shoes: C.white, weapon: 'knuckles' },
  ];
  const POLICE = [C.skin3, C.skin2, C.skin].map((skin) => ({ skin, top: C.navy, pants: C.black, shoes: C.black, police: true }));

  // The King: the third red gang member with a black bandana, a big chain with a crown on it and sunglasses in gold
  function kingChain() {
    const links = (q) => flat(C.gold, Math.floor(q[2] * 1.5 + 40) % 2 ? 0.2 : -0.2);
    return [...[-1, 1].flatMap((s) => [tube([0.6, s * 3.7, 21.2], [3.6, s * 3, 18.4], 0.95, C.gold, links), tube([3.6, s * 3, 18.4], [4.9, s * 0.5, 14.8], 0.95, C.gold, links)]),
      box([5.3, 0, 12.6], [0.7, 2.1, 1.1], C.gold, (q, n) => (n[0] > 0.5 && Math.abs(q[2] + 0.3) < 0.4 && Math.abs((Math.abs(q[1]) % 1.4) - 0.1) < 0.4 ? flat(C.puffer, 0.25) : flat(C.gold, 0.15))),
      ...[-1, 0, 1].map((s) => tube([5.3, s * 1.6, 13.4], [5.3, s * 1.8, 15], 0.55, C.gold, () => flat(C.gold, 0.3)))];
  }
  const kingTop = (parts) => { tank(C.white, C.skin3, 1.9)(parts); parts.push(...kingChain()); };
  // The Pusha: a suit of navy, blue and grey squares, a dark durag, white sneakers
  function checks(u, v, level) {
    const size = 1.9; const i = Math.floor(u / size + 60); const j = Math.floor(v / size + 60); const c = chance(i * 7.3 + j * 19.1);
    // Every second one is dark. The colour counts more than the light, so that the squares stay squares.
    const tone = (i + j) % 2 ? [0.12, 0.2, 0.33][Math.floor(c * 3)] : [0.33, 0.48, 0.62, 0.76][Math.floor(c * 4)];
    return flat(C.check, tone - level + (level - 0.62) * 0.3);
  }
  const checked = (radius) => (q, n, level) => checks(Math.atan2(q[1], q[0]) * radius, q[2], level);
  function checkedJacket(parts) {
    const cloth = (up) => (q, n, level) => {
      const z = q[2] + up; const y = q[1]; const beside = Math.abs(y);
      if (n[0] > 0.3) {
        if (beside < 0.35) return Math.abs(((z + 20) % 2.6) - 1.3) < 0.4 ? flat(C.white, 0) : flat(C.check, -0.5);            // snaps
        if (beside > 1.7 && beside < 4.3 && (Math.abs(z - 17.4) < 0.22 || (Math.abs(beside - 3) < 0.35 && Math.abs(z - 16.9) < 0.3))) return flat(C.check, z > 17.1 ? -0.5 : 0.5);
      }
      if (z < 9.2) return flat(C.gray, 0.05);                 // the hem of a grey tee
      return checks(n[0] > 0 ? y : y + 31, z, level);
    };
    parts.push(ball([0, 0, 16.2], [4.2, 5.9, 6.1], C.check, cloth(16.2)), ball([0, 0, 11.8], [4.4, 5.9, 3.9], C.check, cloth(11.8)));
    parts.push(tube([1.4, -2.8, 21.3], [3.4, -1, 19.2], 0.9, C.check, () => flat(C.check, -0.3)), tube([1.4, 2.8, 21.3], [3.4, 1, 19.2], 0.9, C.check, () => flat(C.check, -0.22)), ball([-0.9, 0, 21.2], [3.2, 4, 1.4], C.check, () => flat(C.check, -0.25)));
  }
  // The Menace: a black basketball jersey and shorts with thin red stripes, leopard spots in dyed hair
  const pins = (y) => Math.abs(((y + 36) % 1.8) - 0.9) < 0.17;
  function pinJersey(parts) {
    const zero = number(['111.111', '1.1.1.1', '1.1.1.1', '1.1.1.1', '111.111'], C.white);
    const cloth = (up) => (q, n) => {
      const z = q[2] + up; const y = q[1]; const beside = Math.abs(y); const front = n[0] > 0;
      const edge = beside - Math.min(2.4, front ? (z - 17.4) * 0.9 : (z - 19.2) * 1.2); const arm = z > 15.6 ? 5.2 - (z - 15.6) * 0.3 - beside : 9;
      if (z > 17 && (edge < 0 || arm < 0)) return flat(C.skin2, front && beside < 0.3 ? -0.12 : 0);
      if (z > 17 && (edge < 0.7 || arm < 0.65)) return flat(C.puffer, 0.05);
      if (Math.abs(n[0]) > 0.3 && zero(y, z, n)) return flat(C.puffer, 0.3);
      return pins(y) && (beside > 2.1 || z > 18.2 || z < 13.4) ? flat(C.puffer, -0.12) : flat(C.black, -0.12);
    };
    parts.push(ball([0, 0, 16.4], [3.9, 5.5, 6], C.black, cloth(16.4)), ball([0, 0, 12.2], [3.9, 5.2, 3.7], C.black, cloth(12.2)), box([0, 0, 9.8], [3.4, 4.5, 0.8], C.puffer, () => flat(C.puffer, 0)));
  }
  // Crooked Frank: a black police shirt with an open collar, a badge, a gold chain under it, a belt full of things
  function crookedShirt(parts) {
    const cloth = (up) => (q, n) => {
      const z = q[2] + up; const y = q[1]; const beside = Math.abs(y);
      if (n[0] > 0.2 && z > 17.6 && beside < (z - 17.6) * 0.62) return beside < (z - 18.6) * 0.4 ? flat(C.skin, 0.05) : flat(C.white, -0.1);
      if (n[0] > 0.3) {
        if (Math.hypot(y + 2.7, (z - 17.2) * 0.85) < 0.95) return flat(C.gold, Math.hypot(y + 2.7, z - 17.2) < 0.4 ? -0.15 : 0.3);
        if (y > 1.5 && y < 4 && Math.abs(z - 17.8) < 0.3) return flat(C.steel, 0.5);               // his name
        if (beside < 0.24) return flat(C.uniform, Math.floor(z * 1.1 + 20) % 2 ? 0.5 : -0.3);
        if (beside > 1.5 && beside < 4 && Math.abs(z - 16) < 0.22) return flat(C.uniform, -0.35);
      }
      return flat(C.uniform, (noise(y * 1.3 + 30, z * 1.1) - 0.5) * 0.14 + 0.05);
    };
    parts.push(ball([0, 0, 16.2], [4.2, 5.8, 6.1], C.uniform, cloth(16.2)), ball([0, 0, 12.4], [4.5, 5.5, 3.8], C.uniform, cloth(12.4)));
    parts.push(box([0, 0, 10.2], [4, 5, 0.9], C.black, (q, n) => (n[0] > 0.5 && Math.abs(q[1]) < 0.9 ? flat(C.gold, 0.1) : flat(C.black, -0.2))), box([0.4, 5.3, 8.9], [1.5, 0.8, 1.9], C.black), box([2.6, -4.3, 9.8], [0.9, 1, 1.2], C.steel), box([-1.8, -5, 9.6], [1, 0.7, 1.3], C.black));
    parts.push(...[-1, 1].map((s) => tube([1.2, s * 2.8, 21.2], [3.7, s * 1.5, 19], 0.8, C.uniform, () => flat(C.uniform, 0.28))), ...chain());
  }
  // Seen from above the spots lie in rows, every one a dark ring that is open somewhere. Orange on top, yellow on the sides.
  function leopard(q) {
    const far = Math.acos(clamp(q[2] / (Math.hypot(...q) || 1), -1, 1)) * 4.1; const a = Math.atan2(q[1], q[0]); const x = Math.cos(a) * far + 40; const y = Math.sin(a) * far + 40;
    const size = 2.35; const j = Math.floor(y / size); const u = x / size + (j % 2) * 0.5; const i = Math.floor(u);
    const c = chance(i * 5.1 + j * 13.7); const dx = (u - i - 0.5) * size + (c - 0.5) * 0.5; const dy = y - (j + 0.5) * size + (chance(i * 9 + j) - 0.5) * 0.4;
    const d = Math.hypot(dx, dy); const open = Math.abs(turn(Math.atan2(dy, dx), c * TAU)) < 0.5;
    if (d < 0.95 && d > 0.38 && !open) return flat(C.hair, -0.25);
    return d <= 0.38 ? flat(C.orange, -0.08) : far < 3.1 + (c - 0.5) ? flat(C.orange, 0.08) : flat(C.dye, 0.12);
  }
  // The bosses, in the order of BOSSES
  const KINGS = [{ skin: C.skin, short: true, mustache: true, top: C.uniform, sleeve: C.uniform, vest: crookedShirt, ink: 'light', watch: true, pants: C.uniform, shoes: C.black, weapon: 'baton', gun: 'spas' },
    { skin: C.skin, rag: C.durag, goatee: C.hair, sleeve: C.check, vest: checkedJacket, long: true, wide: true, checked: true, pants: C.check, baggy: true, shoes: C.white, laces: C.gray },
    { skin: C.skin2, tank: true, vest: pinJersey, ink: 'dark', cuffed: C.black, leopard: true, shades: true, mirror: C.mirror, rings: true, pants: C.black, shorts: C.puffer, pins: true, shoes: C.black, sole: true, gun: 'basketball' },
    { skin: C.skin3, rags: C.ragblack, tied: 'band', braids: true, tank: true, vest: kingTop, ink: true, track: true, pants: C.black, shoes: C.kicks, shades: C.gold, weapon: 'bat', golden: true }];
  const SQUAD = [C.skin2, C.skin3].map((skin) => ({ skin, top: C.black, pants: C.black, shoes: C.black, sleeve: C.navy, vest: swatVest, long: true, swat: true }));

  /*
    pose.walk: 0 to 1, one round of steps. pose.hold: a weapon in the hands. pose.punch: 0 to 1, how far the fist is.
    pose.slack: arms hang and the head is down.
  */
  function person(look, { walk = null, hold = null, tool = null, punch = 0, slack = 0, fine = false, stride = 4.2 } = {}) {
    const parts = [];
    const swing = walk === null ? 0 : Math.sin(walk * TAU);
    const bob = walk === null ? 0 : Math.abs(Math.cos(walk * TAU)) * 0.7;
    const legWidth = look.bare ? 1.75 : look.baggy ? 2.95 : look.shorts ? 3 : look.cargo || look.camo ? 2.55 : 2.35;
    // Mud and soot on the skin
    const dirty = look.bare ? (q) => { const d = noise(q[1] * 0.8 + look.bare, q[2] * 0.8 + q[0] * 0.5 + look.bare); return d > 0.66 ? flat(C.wood, -0.25) : d > 0.56 ? flat(look.skin, -0.28) : undefined; } : undefined;
    for (const s of [-1, 1]) {
      const go = swing * s * stride; const up = walk === null ? 0 : Math.max(0, Math.cos(walk * TAU) * s) * 2.2;
      const hip = [0, s * 2.4, 11.2]; const knee = [go * 0.55 + 0.7, s * (walk === null ? 3 : 2.7), 6.4 + up * 0.6]; const foot = [go, s * (walk === null ? 3.5 : 2.8), 2 + up];
      const cloth = look.cargo ? (q, n) => {
        if (n[1] * s > 0.45 && q[2] > -2.2 && q[2] < 1.6) return flat(look.pants, Math.abs(q[2] - 0.9) < 0.35 || q[2] < -1.8 ? -0.25 : 0.08);
        return flat(look.pants, (noise(q[1] * 1.5 + 20, q[2] * 1.2) - 0.5) * 0.14);
      } : look.camo ? (q) => {
        const spot = noise(Math.atan2(q[1], q[0]) * 1.6 + 9, q[2] * 0.9 + 30);
        return spot > 0.76 ? flat(C.wood, -0.1) : spot > 0.55 ? flat(C.olive, 0.1) : flat(C.camo, spot < 0.2 ? 0.22 : 0);
      } : look.washed ? (q, n) => flat(C.wash, n[0] > 0.5 && Math.abs(q[2]) < 2.4 ? 0.14 : (noise(q[1] * 1.4 + 6, q[2] * 1.3) - 0.5) * 0.24 - 0.06) : look.stitched ? (q, n, level, shin) => {
        const back = n[0] < -0.25; const upper = !shin; const beside = Math.abs(q[1]);
        // Thick light seams on the sides, on the jeans of the denim jacket in front too
        if (look.seams && n[0] > 0.2 && Math.abs(Math.abs(q[1]) - 1.15) < 0.17 && (q[1] * s > 0 || upper)) return seam(q, 0.05);
        if (Math.abs(n[1]) > 0.86 && Math.abs(q[0]) < 0.3 && Math.floor(q[2] * 2.2 + 40) % 3) return flat(C.cream, 0);
        if (back && upper && beside < 1.75 && q[2] < 2.1 && q[2] > -1.7) {
          // Back pocket: an edge, a flap with a point, a button and a horseshoe
          if (beside > 1.5 || q[2] < -1.45 || q[2] > 1.85) return flat(C.cream, -0.02);
          if (Math.hypot(q[1], q[2] - 0.55) < 0.32) return flat(C.steel, 0.6);
          if (Math.abs(q[2] - (0.35 + Math.abs(beside - 0.75) * 0.55)) < 0.17) return flat(C.cream, -0.02);
          if (q[2] < 0.1 && Math.abs(Math.hypot(q[1], (q[2] + 0.2) * 0.9) - 0.85) < 0.17) return flat(C.cream, -0.08);
          return flat(C.jeans, -0.12);
        }
        if (n[0] > 0.25 && upper && Math.abs(q[2] - (1.2 + q[1] * s * 0.5)) < 0.2 && q[1] * s > -0.3) return flat(C.cream, -0.05);
        return flat(C.jeans, n[0] > 0.4 ? 0.14 : (noise(q[1] * 1.4 + 6, q[2] * 1.3) - 0.5) * 0.14);
      } : undefined;
      const stripe = look.track ? (q, n) => (n[1] * s > 0.35 && Math.abs(Math.abs(q[0]) - 0.75) < 0.34 ? flat(C.white, 0.1) : undefined) : null;
      if (look.shorts) {
        // Wide shorts to the knees with a stripe on the side, bare shins, high socks
        const hem = knee.map((v, i) => mix(v, foot[i], 0.12)); const calf = knee.map((v, i) => mix(v, foot[i], 0.5));
        parts.push(tube(knee, foot, 1.55, look.skin), tube(calf, foot, 1.75, C.white, (q) => (Math.abs(q[2] - 1) < 0.3 ? flat(look.shorts) : undefined)), tube(hip, hem, legWidth, look.pants, (q, n) => (n[1] * s > 0.55 && Math.abs(q[0]) < 0.9 ? flat(look.shorts, 0.1) : q[2] < -2.4 ? flat(look.shorts, 0) : look.pins && pins(q[1]) ? flat(look.shorts, -0.12) : flat(look.pants, (noise(q[1] + 20, q[2] * 1.4) - 0.5) * 0.16))));
      } else if (look.baggy) {
        // Folds pile up over the shoes
        const denim = (low) => (q, n) => flat(look.pants, (low && Math.abs(((q[2] + 20) % 1.7) - 0.8) < 0.3 ? -0.2 : 0) + (n[0] > 0.5 ? 0.1 : 0) + (noise(q[1] * 1.4 + 6, q[2] * 1.3) - 0.5) * 0.2);
        parts.push(tube(hip, knee, legWidth, look.pants, look.checked ? checked(2.9) : denim()), tube(knee, foot.map((v, i) => v + [0.2, 0, 0.7][i]), 2.85, look.pants, look.checked ? checked(2.9) : denim(true)));
      } else if (stripe) parts.push(tube(hip, knee, 2.6, look.pants, stripe), tube(knee, foot, 2.3, look.pants, stripe));
      else parts.push(tube(hip, knee, legWidth, look.pants, look.camo || look.washed || look.stitched ? cloth : undefined), tube(knee, foot, legWidth * (look.torn ? 0.8 : 0.92), look.torn ? look.skin : look.pants, look.torn ? dirty : look.stitched ? (q, n, level) => cloth(q, n, level, true) : cloth));
      if (look.boots) parts.push(tube([foot[0] + 0.3, foot[1], 3 + up], [foot[0] + 0.3, foot[1], 1.8 + up], 1.9, C.wheat));
      parts.push(ball([foot[0] + 1.2, foot[1], 1.3 + up], [look.bare ? 2.9 : 3.3, look.bare ? 1.5 : 1.9, 1.6], look.shoes || look.skin, look.sole ? (q) => (q[2] < -0.7 ? flat(C.white, 0.2) : q[0] > 1.6 ? flat(C.black, 0.1) : undefined) : look.boots ? (q) => (q[2] < -0.8 ? flat(C.wood, -0.1) : q[2] > 0.5 && Math.abs(q[1]) < 0.8 && Math.floor(q[0] * 1.6 + 8) % 2 ? flat(C.wood, -0.05) : undefined) : look.laces ? (q) => (q[2] < -0.7 ? flat(C.white, 0.2) : q[2] > 0.5 && Math.abs(q[1]) < 0.9 && q[0] > -0.6 && q[0] < 2 && Math.floor(q[0] * 1.6 + 8) % 2 ? flat(look.laces, 0.15) : undefined) : undefined));
    }
    const top = parts.length;
    if (look.vest) look.vest(parts);
    else if (look.bare) {
      parts.push(ball([0, 0, 17], [2.9, 4.4, 5], look.skin, (q, n) => {
        if (n[0] > 0.2 && q[2] < 1.4 && q[2] > -3.4 && Math.abs(q[1]) > 0.7 && Math.floor(q[2] * 1.05 + Math.abs(q[1]) * 0.35 + 20) % 2) return flat(look.skin, -0.26);      // ribs
        if (n[0] < -0.4 && Math.abs(q[1]) < 0.5) return flat(look.skin, -0.25);
        return dirty(q);
      }), ball([0, 0, 12.4], [2.3, 3.3, 2.8], look.skin, dirty), box([0, 0, 10.6], [2.6, 3.7, 1], look.pants));
    } else {
      const cloth = look.police ? (q, n) => {
        if (n[0] > 0.3 && Math.abs(q[1] - -2.4) < 0.8 && Math.abs(q[2] - 2) < 0.9) return flat(C.gold, 0.2);
        if (n[0] > 0.3 && Math.abs(q[1]) < 0.4) return flat(C.black, 0.2);
        return undefined;
      } : (q) => flat(look.top, (noise(q[1] + 30, q[2]) - 0.5) * 0.12);
      parts.push(ball([0, 0, 16], [3.7, 5.2, 6.2], look.top, cloth), ball([0, 0, 12.6], [3.6, 4.8, 3], look.top));
      if (look.police) {
        parts.push(box([0, 0, 11.2], [3.7, 4.7, 0.9], C.black, (q, n) => (n[0] > 0.5 && Math.abs(q[1]) < 0.8 ? flat(C.gold) : undefined)));
        parts.push(box([0, 5, 9.8], [1.4, 0.8, 1.8], C.black));
      }
      if (look.chain) parts.push(...[-1, 1].map((s) => tube([2.6, s * 2.2, 20], [3.9, 0, 16.6], 0.5, C.gold)), ball([4, 0, 16.2], [0.7, 1, 1], C.gold));
    }

    // Arms
    const sleeve = look.sleeve || look.top;
    const inked = look.ink ? (q) => (noise(q[0] * 1.7 + 3, q[2] * 1.7 + q[1] * 2) > 0.62 ? flat(look.skin, look.ink === 'dark' ? -0.42 : look.ink === 'light' ? 0.24 : -0.22) : undefined) : undefined;
    for (const s of [-1, 1]) {
      const shoulder = [0, s * (look.bare ? 4.8 : 5.6), 19.4];
      let hand = [2 - swing * s * 3.6, s * 7.4, 10.6]; let elbow = [-0.6 - swing * s * 1.6, s * 7.4, 14.6];
      if (['glock', 'deagle', 'tec9', 'draco', 'vector'].includes(hold)) { if (s > 0) { hand = [10, 2.4, 17.8]; elbow = [5, 5.4, 16.8]; } } else if (TWO[hold]) { hand = [10, s * 3.8, 17.8]; elbow = [5, s * 6, 16.8]; } else if (WEAPONS[hold]?.throws || hold === 'basketball') { if (s > 0) { hand = [2.5, 8.2, 23.5]; elbow = [-1.2, 8.4, 18.6]; } } else if (hold) {
        hand = s > 0 ? [4.6, 3.6, 15.4] : [10.4, 1.4, 16.2]; elbow = s > 0 ? [0, 7.4, 15] : [4.6, -4.6, 15.2];
      }
      if (slack && !punch) { hand = [4.6 + swing * s * 2, s * 5.6, 10.2]; elbow = [2, s * 6.6, 14.6]; }
      if (punch && s > 0) { hand = [mix(3, 11, punch), mix(5, 0.8, punch), 18]; elbow = [mix(-1, 5.4, punch), mix(7.6, 4, punch), 17]; }
      if (punch && s < 0) { hand = [4.6, -3.6, 17.6]; elbow = [1.4, -6.8, 15.4]; }
      if (tool && tool !== 'knuckles' && s > 0) {
        // Carried on the shoulder, swung over the head
        if (!punch) { hand = [3.6, 6.8, 14.6]; elbow = [-1, 8, 14]; }
        const [tip, thick, colors] = tool === 'bat' ? [[-7.5, 1.2, 12], 1.35, look.golden ? C.gold : C.wood] : [[-5, 2.4, 11], 1, C.steel];
        const to = punch > 0.5 ? (tool === 'bat' ? [12, -2.5, 1.5] : [9, -1.5, 1]) : punch ? [-4, 1, tool === 'bat' ? 12.5 : 9.5] : tip;
        const middle1 = hand.map((v, i) => v + to[i] * 0.45);
        parts.push(tube(hand.map((v, i) => v - to[i] * 0.14), middle1, thick * 0.62, colors), tube(middle1, hand.map((v, i) => v + to[i]), thick, colors, () => flat(colors, tool === 'bat' ? 0.15 : 0.3)));
      }
      const cuff = shoulder.map((v, i) => mix(v, elbow[i], 0.72));
      if (look.bare) parts.push(tube(shoulder, elbow, 1.35, look.skin, dirty), tube(elbow, hand, 1.2, look.skin, dirty));
      else if (look.tank) parts.push(ball(shoulder, [2.2, 2, 2.1], look.skin), tube(shoulder, elbow, 1.85, look.skin, inked), tube(elbow, hand, 1.55, look.skin, inked));
      else if (look.wide) {
        const line = look.checked ? checked(2.3) : look.track ? (q, n) => (n[1] * s > 0.2 && Math.abs(Math.abs(q[0]) - 0.75) < 0.34 ? flat(C.white, 0.1) : undefined) : undefined;
        parts.push(tube(shoulder, elbow, 2.4, sleeve, line), tube(elbow, hand.map((v, i) => mix(elbow[i], v, 0.85)), 2.05, sleeve, line));
      }
      else if (look.long || look.police) {
        const red = look.patches ? (q, n) => (n[1] * s > 0.3 && Math.hypot(q[0], q[2]) < 1.35 ? flat(C.puffer, noise(q[0] * 3 + 3, q[2] * 3) > 0.55 ? 0.35 : 0) : undefined) : look.seams ? (q, n) => (n[1] * s > 0.3 && Math.abs(q[0]) < 0.3 ? seam(q) : flat(C.indigo, (noise(q[0] * 1.5 + 5, q[2] * 1.5) - 0.5) * 0.14 - 0.06)) : undefined;
        const end = look.seams ? hand.map((v, i) => mix(elbow[i], v, 0.55)) : hand;
        parts.push(tube(shoulder, elbow, look.patches ? 2.3 : 2, sleeve, red), tube(elbow, end, look.patches ? 2 : 1.7, sleeve, red));
      }
      else if (look.puffy) {
        const fold = (q, n, level) => (level > 0.7 && ((q[2] + 20) % 2.2) > 1.5 ? flat(C.steel, 0.4) : flat(C.black, Math.abs(((q[2] + 20) % 2.2) - 1.1) < 0.3 ? -0.35 : 0.08));
        parts.push(tube(shoulder, elbow, 2.5, sleeve, fold), tube(elbow, hand, 2.1, sleeve, fold));
      } else if (look.quarter) {
        const low = elbow.map((v, i) => mix(v, hand[i], 0.35));
        parts.push(tube(shoulder, elbow, 2.15, sleeve), tube(elbow, low, 1.9, sleeve), tube(low, hand, 1.45, look.skin, inked));
      } else {
        parts.push(tube(shoulder, cuff, 2.15, sleeve, look.stripe ? (q, n) => (n[2] > 0.45 && Math.abs(q[0]) < 0.8 ? flat(C.white, 0.15) : undefined) : look.number && s > 0 ? (q, n) => (n[1] > 0.25 && signAt(['111', '..1', '.11', '..1', '111'], (q[0] + 0.9) / 0.6, (1.5 - q[2]) / 0.55) ? flat(C.neon, 0.15) : undefined) : look.cuffs ? (q) => (q[2] < -1.1 ? flat(look.cuffs, -0.1) : flat(C.taupe, (Math.floor(q[0] * 1.3 + 40) + Math.floor(q[2] * 1.3 + 40)) % 2 ? -0.12 : 0.1)) : undefined));
        parts.push(tube(cuff, elbow, 1.6, look.skin, inked), tube(elbow, hand, 1.45, look.skin, inked));
      }
      if (look.cuffed && s < 0) parts.push(tube(shoulder.map((v, i) => mix(v, elbow[i], 0.55)), elbow.map((v, i) => mix(v, hand[i], 0.3)), 2.1, look.cuffed));
      if (look.cuffed && s > 0) parts.push(ball(hand.map((v, i) => mix(v, elbow[i], 0.35)), [1.9, 1.9, 1.1], C.puffer));
      parts.push(ball(hand, look.bare ? [1.4, 1.4, 1.5] : [1.7, 1.6, 1.7], look.skin));
      if (tool === 'knuckles') parts.push(box([hand[0] + 1.3, hand[1], hand[2]], [0.8, 1.9, 0.8], C.gold, (q, n) => flat(C.gold, n[0] > 0.5 && Math.floor((q[1] + 9) / 0.9) % 2 ? -0.35 : -0.12)));
      if (look.watch && s < 0) parts.push(ball(hand.map((v, i) => mix(v, elbow[i], 0.32)), [1.9, 1.9, 1], look.watch === true ? C.gold : look.watch));
      if (hold && (s > 0 || TWO[hold])) parts.push(...weapon(TWO[hold] || hold, hand));
    }

    // Head
    const nodding = slack * 1.6;
    const head = [0.4 + nodding, 0, 26.3 - nodding * 0.7];
    const at = (x, y, z) => [head[0] + x, head[1] + y, head[2] + z];
    parts.push(tube([0, 0, 20.5], at(-0.4, 0, -2), 1.9, look.skin));
    parts.push(ball(head, [4, 3.8, 4.6], look.skin, (q, n) => {
      if (q[0] < 1.4) return undefined;
      const side = Math.abs(q[1]); const z = q[2];
      if (look.unknown) return flat(C.black, -0.6);
      if (!look.shades && side > 0.75 && side < 2.35 && z > -0.1 && z < (fine ? 0.75 : 1)) {
        if (slack) return flat(z > 0.45 ? look.skin : C.potion, z > 0.45 ? -0.25 : 0);
        return fine && z > 0.5 ? flat(C.hair, -0.3) : side > 1.2 && side < 1.9 ? flat(C.hair, -0.3) : flat(C.white, 0.2);
      }
      if (fine && side > 0.7 && side < 2.6 && z > 1.3 && z < 1.75) return flat(C.hair);
      if (side < (fine ? 1.35 : 1.2) && z < -2 && z > -2.75) return flat(look.skin, fine && z < -2.35 ? 0.2 : -0.3);
      if (fine && side < 1 && z < -3.4) return flat(C.hair, 0.2);
      return undefined;
    }));
    if (!look.unknown) parts.push(ball(at(3.9, 0, -0.7), [0.8, 0.9, 0.9], look.skin));
    for (const s of [-1, 1]) parts.push(ball(at(-0.3, s * 3.8, -0.4), [0.9, 0.6, 1.2], look.skin));
    if (look.dreads) {
      parts.push(ball(at(-0.7, 0, 2), [4.2, 4.3, 3.2], C.hair, (q) => (noise(q[0] * 1.2 + 50, q[1] * 1.2) > 0.6 ? flat(C.hair, 0.2) : undefined)));
      // Every lock has its own length and shade and a dark edge, so that they do not melt into one shape.
      for (const [ring, count] of [[0, 13], [1, 10]]) {
        for (let i = 0; i < count; i++) {
          const c = chance(i * 3 + ring * 50 + 4); const a = (i + ring * 0.5 + (c - 0.5) * 0.4) / count * TAU;
          const out = [Math.cos(a), Math.sin(a)];
          if (look.tails && Math.abs(out[1]) > 0.72) continue;       // this hair is in the tails
          const face = clamp((out[0] - 0.5) / 0.4);                // short in front, so that the face can be seen
          const wide = ring ? 3.9 + c * 0.8 : look.tails ? 4.3 + c * 0.5 : 5.2 + c * 1.7; const low = mix((look.tails ? -3.4 : -5.4) + c * (look.tails ? 1.6 : 3) + ring * 1.2, (look.bangs ? -1 : 1.1) + c * 1.5, face);
          const mid = at(out[0] * (wide * 0.94) - 0.5, out[1] * (wide * 0.98), mix(3.4, low, 0.42));
          const color = (q, n) => flat(C.hair, (i % 3 === 0 ? 0.26 : i % 3 === 1 ? 0.08 : -0.04) - (n[0] * out[0] + n[1] * out[1] < 0.5 && n[2] < 0.7 ? 0.42 : 0));
          parts.push(tube(at(out[0] * 2 - 0.5, out[1] * 2.2, 4.4 - ring * 0.4), mid, 1.1, C.hair, color));
          parts.push(tube(mid, at(out[0] * wide * (1.04 + c * 0.1) - 0.5, out[1] * wide * (1.06 + c * 0.1), low), 0.95, C.hair, color));
        }
      }
    }
    if (look.tails) {
      parts.push(ball(at(-1.3, 0, 0.4), [3.5, 4, 4.2], C.hair, (q, n) => (q[0] > 1.2 ? null : flat(C.hair, Math.floor(q[1] * 1.3 + 40) % 2 ? 0.05 : -0.15))));
      // Two bunches tied on the sides, the ends stick out and fall down
      for (const s of [-1, 1]) {
        const knot = at(-0.9, s * 4.9, 2.6);
        parts.push(tube(at(-0.8, s * 2.6, 3.4), knot, 1.7, C.hair), ball(knot, [1.3, 0.9, 1.3], C.black, () => flat(C.black, 0.3)));
        for (let i = 0; i < 12; i++) {
          const c = chance(i * 7 + s * 20 + 60); const a = i / 12 * TAU; const [x, y, z] = knot;
          const mid = [x + Math.cos(a) * 1.7, y + s * (1.8 + c), z + 0.5 + Math.sin(a) * 1.3];
          const color = () => flat(C.hair, i % 3 === 0 ? 0.26 : i % 3 === 1 ? 0.06 : -0.1);
          parts.push(tube([x, y + s * 0.4, z], mid, 0.65, C.hair, color), tube(mid, [x + Math.cos(a) * 2.9, y + s * (2.5 + c * 2.4), z - 2.6 - c * 3 + Math.sin(a) * 1.2], 0.55, C.hair, color));
        }
      }
    }
    if (look.band) parts.push(ball(at(-0.5, 0, 2.7), [5.5, 5.6, 3.4], C.green, (q) => (Math.abs(q[2]) > 1.25 ? null : Math.abs(q[2]) < 0.45 ? flat(C.puffer, 0.1) : flat(C.green, 0.12))));
    if (look.shades) {
      const frame = look.shades === true ? C.white : look.shades; const low = look.mirror ? 0.6 : look.rags ? 0.35 : 0; const [lens, arm] = look.rags || look.mirror ? [0.88, 0.26] : [0.7, 0.42];
      for (const s of [-1, 1]) {
        parts.push(ball(at(3.5 + low * 0.5, s * 1.85, 0.2 - low), [0.9, 1.75, 1.5], look.mirror || C.lens, (q) => (Math.hypot(q[1] / 1.75, (q[2] + (q[2] > 0 ? 0 : 0.1)) / 1.5) > lens ? flat(frame, look.rags ? 0 : 0.3) : look.mirror ? flat(look.mirror, q[2] > 0.5 ? 0.02 : -0.2) : flat(C.lens, q[2] > 0.2 ? 0.05 : -0.15))));
        parts.push(tube(at(3, s * 3.3, 0.6 - low), at(-0.6, s * 4.1, 0.4 - low * 0.5), arm, frame));
      }
      parts.push(tube(at(4.1 + low * 0.5, -0.9, 0.95 - low), at(4.1 + low * 0.5, 0.9, 0.95 - low), 0.36, frame));
    }
    if (look.hood) parts.push(ball(at(-1.1, 0, 0.5), [4.6, 4.9, 5.7], look.hood, (q, n) => (n[0] > 0.62 && q[2] < 3.4 ? null : undefined)), ball([-0.6, 0, 21.2], [4, 4.6, 1.8], look.hood));
    else if (look.wild) {
      parts.push(ball(at(-0.6, 0, 1.4), [4.2, 4.2, 4], look.wild));
      for (let i = 0; i < 11; i++) { const c = chance(i * 5 + look.bare); const a = (i + c) / 11 * TAU; if (Math.cos(a) > 0.75) continue; parts.push(tube(at(Math.cos(a) * 3 - 0.6, Math.sin(a) * 3.2, 3), at(Math.cos(a) * (5.2 + c * 1.6) - 0.6, Math.sin(a) * (5.2 + c * 1.6), 1 + c * 6), 0.9, look.wild, () => flat(look.wild, i % 2 ? 0.12 : -0.15))); }
    } else if (look.bald) { /* only the skin */ } else if (!look.dreads && !look.police && !look.swat) parts.push(ball(at(-0.6, 0, 1.2), look.leopard ? [4.3, 4.2, 4.3] : look.short ? [3.75, 3.8, 3.75] : [3.9, 4, 3.9], C.hair, look.leopard ? leopard : look.braids ? (q, n) => flat(C.hair, Math.floor(q[1] * 1.1 + 40) % 2 ? 0.3 : -0.2) : undefined));
    if (look.rings) for (const s of [-1, 1]) parts.push(ball(at(0, s * 4.5, -1.9), [0.6, 0.5, 0.8], C.steel, () => flat(C.white, 0)));
    if (look.mustache) parts.push(...[-1, 1].map((s) => tube(at(4.1, s * 0.2, -1.75), at(3.3, s * 1.9, -2.5), 0.78, C.hair, () => flat(C.hair, -0.2))));
    if (look.goatee) parts.push(ball(at(3.1, 0, -4.1), [1.5, 1.7, 1.6], look.goatee, () => flat(look.goatee, -0.1)), ...[-1, 1].map((s) => ball(at(1.3, s * 3.1, -2.6), [1.6, 0.9, 1.5], look.goatee, () => flat(look.goatee, -0.1))));
    if (look.beard) parts.push(ball(at(1.6, 0, -3.2), [2.7, 3, 2.6], look.beard, (q) => (q[2] > 1 ? null : flat(look.beard, noise(q[1] * 2 + 7, q[2] * 2) > 0.5 ? 0.15 : -0.1))));
    if (look.rag) parts.push(ball(at(-0.4, 0, 1.5), [4.5, 4.3, 3.7], look.rag, (q) => (q[2] < -0.3 && q[0] > 0 ? null : undefined)), tube(at(-4, 0, 0.6), at(-5.4, 0.6, -3.4), 0.8, look.rag));
    if (look.braids) for (const s of [-1, 0, 1]) parts.push(tube(at(-3.4, s * 2.2, 0), at(-4.4, s * 2.8, -5.6), 0.8, C.hair, (q) => flat(C.hair, Math.floor(q[2] * 1.2 + 40) % 2 ? 0.3 : -0.1)));
    if (look.rags) {
      const knot = look.tied === 'mask' ? -1.4 : 0.8;
      if (look.tied === 'cap') parts.push(ball(at(-0.4, 0, 1.6), [4.8, 4.7, 4.1], look.rags, (q) => (q[2] < -0.5 ? null : q[2] < 0.1 ? flat(look.rags, -0.25) : paisley(look.rags, q[1] + 0.4, q[2] - q[0] * 0.55))));
      else if (look.tied === 'band') parts.push(ball(at(-0.4, 0, look.shades ? 3.3 : 1.9), [5, 4.9, 4.4], look.rags, (q) => (Math.abs(q[2] - 0.2) > (look.shades ? 1.2 : 1.35) ? null : wrapped(look.rags, 4.6)(q))));
      else parts.push(ball(at(0.7, 0, -1.7), [4.9, 4.5, 4.3], look.rags, (q) => (q[2] > 1.5 || (q[0] < 0 && q[2] < -0.4) ? null : q[2] > 1 ? flat(look.rags, 0.05) : paisley(look.rags, q[1] + 0.3, q[2]))));
      if (!look.hood) parts.push(ball(at(-4.9, 0, knot), [1, 1.2, 1], look.rags), ...[-1, 1].map((s) => tube(at(-5, s * 0.5, knot), at(-6.2, s * 2, knot - 3.2), 0.8, look.rags, (q) => (Math.abs(q[2]) < 0.5 ? flat(C.white, 0.1) : undefined))));
    }
    if (look.beanie) parts.push(ball(at(-0.4, 0, 2), [4.6, 4.4, 4], look.beanie, (q) => (q[2] < -0.4 ? null : q[2] < 1 ? flat(look.beanie, -0.2) : undefined)));
    if (look.cap) parts.push(ball(at(-0.3, 0, 1.8), [4.5, 4.4, 3.6], look.cap, (q) => (q[2] < -0.2 ? null : undefined)), ball(at(4.6, 0, 1.8), [2.6, 3.2, 0.6], look.cap));
    if (look.swat) {
      // Helmet over the ears, goggles and a black mask
      parts.push(ball(at(-0.4, 0, 1.4), [5, 4.9, 4.8], C.black, (q) => (q[2] < -0.6 && q[0] > 0.6 ? null : q[2] < -2.6 ? null : flat(C.black, q[2] < 0.3 ? -0.05 : 0.2))));
      parts.push(ball(at(0.6, 0, -1.9), [4, 3.9, 3], C.black));
      parts.push(ball(at(2, 0, 0.5), [3, 3.7, 1.5], C.glass, (q) => (Math.abs(q[2]) > 1 ? flat(C.black) : flat(C.glass, q[2] > 0.2 ? 0.45 : 0.15))));
    }
    if (look.police) {
      parts.push(drum(at(0, 0, 2.6), 4.4, 1, C.white, (q) => (Math.floor((Math.atan2(q[1], q[0]) + 4) * 3.4) % 2 ? flat(C.white, 0.1) : flat(C.black))));
      parts.push(ball(at(-0.2, 0, 4.2), [5.6, 5.6, 1.5], C.navy), ball(at(4, 0, 1.9), [2, 3.2, 0.6], C.black), ball(at(4.4, 0, 3.7), [0.7, 0.9, 0.9], C.gold));
    }
    for (let i = top; i < parts.length; i++) {
      const part = parts[i];
      for (const key of ['p', 'a', 'b']) if (part[key]) part[key] = [part[key][0] + slack * Math.max(0, part[key][2] - 14) * 0.14, part[key][1], part[key][2] + bob];
    }
    return parts;
  }

  const basketball = (p, size) => ball(p, [size, size, size], C.orange, (q) => { const [x, y, z] = q.map((v) => v / size); return Math.abs(y) < 0.13 || Math.abs(z) < 0.13 || Math.abs(Math.hypot(y - 1.15, x) - 0.8) < 0.12 || Math.abs(Math.hypot(y + 1.15, x) - 0.8) < 0.12 ? flat(C.black) : flat(C.orange, 0.06); });
  const rolling = (step1) => once(`basketball/${step1}`, () => render([basketball([0, 0, 0], 3.6)], { w: 24, h: 24, ox: 12, oy: 12, scale: 1.5, yaw: step1 / 6 * Math.PI }));
  // The weapon with its grip in the hand
  function weapon(kind, [x, y, z]) {
    const at = (a, b, c) => [x + a, y + b, z + c];
    if (kind === 'basketball') return [basketball(at(0, 0, 3.6), 3.4)];
    if (kind === 'molotov') {
      // A bottle with a burning rag in its neck
      return [tube(at(0, 0, -1.6), at(0, 0, 2.6), 1.9, C.leaf, (q) => (q[2] > -1 && q[2] < 1.1 ? flat(C.cream, Math.abs(q[2]) < 0.3 ? -0.3 : 0.1) : flat(C.leaf, q[1] < -0.6 ? 0.35 : 0))), tube(at(0, 0, 3.4), at(0, 0, 6), 0.85, C.leaf, () => flat(C.leaf, 0.15)), tube(at(0, 0, 6), at(0.5, 0.9, 7.6), 0.75, C.white),
        ball(at(0.4, 0.8, 9.2), [1.5, 1.5, 2.3], C.orange, (q) => (q[2] < 0.3 && Math.abs(q[1]) < 0.9 ? flat(C.lit1, 0.2) : flat(C.orange, 0.25))), ball(at(0.4, 1.1, 11.4), [0.7, 0.7, 1.2], C.orange)];
    }
    if (kind === 'glock') return [box(at(2.2, 0, 1.5), [3.4, 0.75, 1], C.steel), box(at(0, 0, 0), [0.9, 0.7, 1.7], C.steel)];
    if (kind === 'deagle') {
      return [box(at(3.4, 0, 2.2), [4.6, 0.85, 0.75], C.steel, (q) => flat(C.steel, q[0] < -2.6 && Math.floor(q[0] * 2 + 40) % 2 ? 0.1 : 0.55)), box(at(5.2, 0, 1.1), [2.4, 0.7, 0.45], C.steel, () => flat(C.steel, 0.2)), box(at(8.2, 0, 2.2), [0.35, 0.5, 0.4], C.black),
        tube(at(1.2, 0, 0.9), at(-0.8, 0, -3), 1, C.black), tube(at(3.6, 0, 0.6), at(2.6, 0, -1), 0.4, C.steel), tube(at(2.6, 0, -1), at(1, 0, -1), 0.4, C.steel)];
    }
    if (kind === 'tec9') return [box(at(1.4, 0, 1.7), [3.6, 0.9, 1.1], C.black), tube(at(5, 0, 1.8), at(9.4, 0, 1.8), 0.8, C.steel, (q) => flat(C.steel, Math.floor(q[0] * 1.2 + 40) % 2 ? 0.2 : -0.2)), box(at(3.4, 0, -1.8), [0.8, 0.65, 2.9], C.steel), box(at(-0.8, 0, -0.6), [0.8, 0.7, 1.7], C.black)];
    if (kind === 'vector') {
      // A sand body that falls from the barrel back to the trigger, a long slanted magazine under it, a black rail with two sights on top
      const slanted = (p, R, front, back, up, down, wide1, tex) => block(p, R, [front, back, [0, 1, 0, wide1], [0, -1, 0, wide1], [0, 0, 1, up], [0, 0, -1, down]], C.sand, tex);
      return [
        box(at(6.3, 0, 1.7), [3.3, 1, 1], C.sand, (q) => (q[0] < 0 && q[0] > -2 && Math.abs(q[2] + 0.1) < 0.45 ? flat(C.black, 0.15) : undefined)), box(at(0.6, 0, 2.1), [2.4, 0.95, 0.65], C.sand),
        slanted(at(4.3, 0, -0.4), 4.4, [3.1, 0, -1.7, 6.3], [-3.1, 0, 1.4, 6], 1.5, 1.8, 0.95, (q) => (q[2] > 0.9 ? undefined : Math.abs(q[0] + 0.9 - q[2] * 0.45) < 0.3 && Math.abs(q[2] + 0.3) < 0.8 ? flat(C.black, 0.15) : undefined)),
        slanted(at(3.8, 0, -4), 3.4, [3.8, 0, -1.4, 3.8], [-3.8, 0, 1.2, 1.9], 2, 2.1, 0.7, (q) => (q[2] < -1.5 ? flat(C.black, 0.2) : flat(C.sand, -0.22))),
        box(at(4, 0, 2.95), [5.3, 0.55, 0.3], C.black, () => flat(C.black, 0.25)), box(at(8.4, 0, 3.6), [0.8, 0.5, 0.4], C.black), box(at(-0.3, 0, 3.6), [0.8, 0.5, 0.4], C.black),
        tube(at(9.5, 0, 1.6), at(11.2, 0, 1.6), 0.6, C.black), box(at(8.3, 0, 0.6), [1.3, 0.7, 0.3], C.black), tube(at(-1.8, 0, 2.1), at(-2.5, 0, 2.1), 0.6, C.black),
        tube(at(0.3, 0, 1.2), at(-0.8, 0, -1.9), 0.9, C.sand, () => flat(C.sand, -0.1)), tube(at(2.2, 0, -1.9), at(-0.6, 0, -2), 0.4, C.sand), tube(at(1.7, 0, 1.1), at(1.4, 0, 0), 0.3, C.black),
      ];
    }
    if (kind === 'minigun') {
      return [...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU; return tube(at(4, Math.cos(a) * 1.5, 1 + Math.sin(a) * 1.5), at(15, Math.cos(a) * 1.5, 1 + Math.sin(a) * 1.5), 0.7, C.steel, () => flat(C.steel, i % 2 ? 0.25 : 0.05)); }),
        drum(at(13.4, 0, 1), 2.7, 0.7, C.black, undefined, 0), drum(at(1.4, 0, 1), 3, 3, C.steel, undefined, 0), box(at(-3, 0, 1), [2, 1.8, 2], C.black), box(at(1, 0, -3), [2, 2, 1.6], C.olive)];
    }
    if (kind === 'ak') {
      return [box(at(1, 0, 1.9), [4, 0.95, 1.2], C.steel), box(at(7.4, 0, 1.8), [2.6, 1.05, 1.05], C.wood), tube(at(9, 0, 2.1), at(15.4, 0, 2.1), 0.6, C.steel), box(at(13.6, 0, 3.4), [0.4, 0.4, 1], C.steel),
        tube(at(4.2, 0, 0.6), at(5, 0, -2), 0.95, C.black), tube(at(5, 0, -2), at(7.6, 0, -5.2), 0.95, C.black), box(at(-5.6, 0, 1), [2.6, 0.8, 1.3], C.wood),
        // The grip and the trigger
        tube(at(-1, 0, 0.6), at(-2.7, 0, -4.2), 1, C.wood), tube(at(1.8, 0, 0.5), at(1.4, 0, -0.5), 0.45, C.steel, () => flat(C.steel, 0.6))];
    }
    if (kind === 'ar15') {
      return [box(at(1, 0, 1.9), [3.6, 0.85, 1.25], C.black, () => flat(C.black, 0.2)), box(at(7.2, 0, 2.1), [2.9, 0.95, 0.95], C.black, (q) => flat(C.black, Math.floor(q[0] * 1.3 + 40) % 2 ? 0.4 : 0.05)), tube(at(9.6, 0, 2.2), at(16.2, 0, 2.2), 0.5, C.steel), box(at(10.4, 0, 3.6), [0.4, 0.4, 1], C.black), tube(at(15, 0, 2.2), at(16.6, 0, 2.2), 0.75, C.black),
        box(at(1.4, 0, 4), [2.4, 0.45, 0.45], C.steel), box(at(3, 0, -1.7), [0.95, 0.65, 2.6], C.steel, () => flat(C.steel, 0.15)), tube(at(0, 0, 0.4), at(-0.9, 0, -2.4), 0.75, C.black), tube(at(-2.6, 0, 2.2), at(-5, 0, 2.2), 0.6, C.steel), box(at(-6.4, 0, 1.4), [1.7, 0.75, 1.7], C.black, () => flat(C.black, 0.2))];
    }
    if (kind === 'draco') {
      return [box(at(1, 0, 1.9), [3.4, 0.95, 1.2], C.steel), box(at(5.8, 0, 1.7), [1.7, 1.1, 1.1], C.wood), tube(at(7, 0, 2.2), at(9.4, 0, 2.2), 0.65, C.steel), box(at(8.6, 0, 3.3), [0.35, 0.4, 0.8], C.steel),
        tube(at(2.4, 0, 0.6), at(3.4, 0, -2.2), 0.95, C.black), tube(at(3.4, 0, -2.2), at(5.4, 0, -4.2), 0.9, C.black), tube(at(-1.2, 0, 0.9), at(-2.4, 0, -2.2), 0.9, C.wood)];
    }
    if (kind === 'uzi') {
      return [box(at(1.8, 0, 1.9), [4.6, 1.05, 1.35], C.steel), box(at(7.2, 0, 1.9), [1.4, 0.5, 0.5], C.steel), box(at(0.8, 0, -1.8), [0.95, 0.8, 3.2], C.black),
        box(at(1.4, 0, 3.5), [0.6, 0.5, 0.4], C.steel), tube(at(-2.8, 0, 2.2), at(-5.6, 0, 0.4), 0.45, C.steel)];
    }
    if (kind === 'spas') {
      return [tube(at(1, 0, 2.2), at(15, 0, 2.2), 0.8, C.black, (q) => flat(C.black, Math.floor(q[0] * 0.9 + 40) % 2 ? 0.35 : 0.1)), tube(at(2, 0, 0.7), at(12.6, 0, 0.7), 0.7, C.steel), box(at(7.4, 0, 0.6), [2.7, 1.2, 1.1], C.black, (q) => flat(C.black, Math.floor(q[0] * 1.4 + 40) % 2 ? 0.25 : 0)),
        box(at(0.4, 0, 1.6), [2.6, 1, 1.5], C.steel), box(at(-1.6, 0, -1.2), [0.8, 0.8, 1.8], C.black), tube(at(-1.6, 0, 3.4), at(-6.4, 0, 2.8), 0.5, C.steel), box(at(-6.4, 0, 1.2), [0.5, 0.9, 2], C.steel)];
    }
    if (kind === 'shotgun') return [tube(at(1, 0, 1.6), at(14, 0, 1.9), 0.85, C.steel), box(at(6.4, 0, 0.7), [2.4, 1.1, 1], C.wood), box(at(-2.6, 0, 0.8), [3, 0.8, 1.3], C.wood), box(at(1.4, 0, 1.4), [1.8, 0.9, 1.2], C.steel)];
    return [ball(at(0, 0, 2.2), [2.1, 2.1, 2.5], C.olive, (q) => (Math.abs(q[2] % 1.5) < 0.3 ? flat(C.olive, -0.25) : undefined)), box(at(0, 0, 5), [0.8, 0.8, 0.7], C.steel), tube(at(1, 0, 5), at(2.4, 0, 2.6), 0.5, C.steel)];
  }

  /* ---------- Pictures of people, made when they are needed for the first time ---------- */

  const pictures = new Map();
  function once(key, make) {
    let picture = pictures.get(key);
    if (!picture) { picture = make(); pictures.set(key, picture); }
    return picture;
  }
  const STEPS = 6;
  const FRAME = { w: 56, h: 52, ox: 28, oy: 42 };
  const LYING = { w: 88, h: 72, ox: 44, oy: 44 };
  const side = (angle, count) => ((Math.round(angle / TAU * count) % count) + count) % count;

  function heroPicture(outfit, angle, foot, hold) {
    const a = side(angle, 16);
    return once(`hero${outfit}/${a}/${foot}/${hold}`, () => render(person(OUTFITS[outfit], { walk: foot < 0 ? null : foot / STEPS, hold, stride: 6.7 }), { ...FRAME, yaw: a / 16 * TAU }));
  }
  const LOOKS = { police: POLICE, swat: SQUAD, snitch: SNITCHES, fein: FEINS, gang: CREW, boss: KINGS };
  const looks = (kind, who) => LOOKS[kind][who];
  function oppPicture(kind, who, angle, foot, punch, armed = false) {
    const a = side(angle, 8);
    return once(`${kind}${who}${armed ? 'armed' : ''}/${a}/${punch ? `p${punch}` : foot}`, () => {
      const gone = looks(kind, who).gone; const slack = kind === 'fein' ? (gone ? 1 : 0.6) : 0;
      // The feins stagger from side to side
      const lean = slack && !punch ? Math.sin(foot / STEPS * TAU) * (gone ? 0.24 : 0.13) : 0;
      return render(person(looks(kind, who), { walk: punch ? null : foot / STEPS, punch: punch ? (punch === 1 ? 0.15 : 1) : 0, slack: punch ? 0 : slack, tool: looks(kind, who).weapon || (armed ? (kind === 'snitch' ? 'bat' : 'baton') : null) }), { ...FRAME, yaw: a / 8 * TAU, lean });
    });
  }
  // pose: a step of his walk, or lift, swing, stun, throw
  const grown = (frame) => Object.fromEntries(Object.entries(frame).map(([key, v]) => [key, v * BOSS.size]));
  function bossPicture(who, angle, pose) {
    const a = side(angle, 8);
    return once(`boss${who}/${a}/${pose}`, () => render(person(KINGS[who], {
      walk: typeof pose === 'number' ? pose / STEPS : null, punch: { lift: 0.15, swing: 1 }[pose] || 0, slack: pose === 'stun' ? 1 : 0, hold: pose === 'throw' ? KINGS[who].gun || 'molotov' : null, tool: pose === 'stun' || pose === 'throw' ? null : KINGS[who].weapon, stride: 5.4,
    }), { ...grown(FRAME), scale: BOSS.size, yaw: a / 8 * TAU }));
  }
  function fallenPicture(key, look, angle, far, size = 1) {
    const a = side(angle, 8);
    return once(`${key}/down${a}/${far}`, () => render(person(look), { ...(size > 1 ? { ...grown(LYING), scale: size } : LYING), yaw: a / 8 * TAU, fall: far ? 1.5 : 0.75, lift: far ? 3 : 0 }));
  }

  /* ---------- Things on the street ---------- */

  // A wreck. Its front is on the +x side.
  function wreck(paint, { burnt = false, flatTires = false, seed = 1, clean = false, taxi = false, police = false } = {}) {
    const parts = [];
    const rusty = (q, level = 0) => {
      if (clean) return flat(paint, level);
      const r = smooth(q[0] * 0.16 + seed * 9, q[2] * 0.3 + q[1] * 0.14 + 40);
      return r > (burnt ? 0.58 : 0.7) ? flat(C.rust, level + (r > 0.76 ? -0.34 : -0.2)) : flat(paint, level);
    };
    const low = (q, n) => {
      const x = q[0]; const z = q[2];
      if (Math.abs(n[1]) > 0.7) {
        if (Math.hypot(Math.abs(x) - 22, z + 6) < 6.8) return flat(C.black, -0.3);
        if (police && x > -21 && x < 13 && z > -4.4) return flat(burnt ? C.gray : C.pearl, [-12, 2].some((at) => Math.abs(x - at) < 0.5) ? -0.35 : z > 0 && z < 1.6 ? -0.5 : 0);
        if (taxi && Math.abs(z - 0.2) < 1.5 && Math.abs(x) < 30) return flat(Math.floor((x + 60) / 1.6) % 2 === (z > 0.2 ? 1 : 0) ? C.black : C.white);
        if ([-12, 2, 14].some((at) => Math.abs(x - at) < 0.5) && z > -4) return flat(paint, -0.35);
        if (Math.abs(z - 2.4) < 0.45) return flat(paint, -0.18);
        if (z > 2.9 && z < 3.8 && (Math.abs(x + 9) < 1.6 || Math.abs(x - 5) < 1.6)) return flat(C.steel, 0.3);
      }
      if (Math.abs(n[0]) > 0.7) {
        if (Math.abs(q[1]) > 8.4 && z > 0 && z < 3.6) return flat(burnt ? C.black : n[0] > 0 ? C.white : C.potion, 0.1);
        if (Math.abs(q[1]) < 7 && z > -1 && z < 3) return flat(C.black, z % 1.4 > 0.6 ? 0.1 : -0.1);
        if (z < -2) return flat(C.steel, 0.2);
      }
      if (n[2] > 0.8 && x > 15 && Math.abs(Math.abs(q[1]) - 9) < 0.5) return flat(paint, -0.25);
      return rusty(q);
    };
    // Body: hood, trunk and slightly narrower top edge
    parts.push(block([0, 0, 9.6], 40, [[1, 0, 0.12, 36], [-1, 0, 0.12, 36], [0, 1, 0.12, 14.4], [0, -1, 0.12, 14.4], [0, 0, 1, 5.6], [0, 0, -1, 6.4], [1, 0, 1.6, 40.5], [-1, 0, 1.8, 41.5]], paint, low));
    // Cabin with the windows
    parts.push(block([-3, 0, 18.4], 26, [[1, 0, 1.05, 18], [-1, 0, 0.75, 17], [0, 1, 0.4, 12.2], [0, -1, 0.4, 12.2], [0, 0, 1, 5], [0, 0, -1, 4.6]], paint, (q, n) => {
      const pane = burnt ? C.black : C.glass;
      if (n[2] > 0.95) return rusty(q, -0.02);
      if (Math.abs(n[1]) > 0.6) {
        if (q[2] > 3.6 || q[2] < -2.9 || Math.abs(q[0] - 1) < 0.9 || q[0] > 15 - (q[2] + 4) * 1.05 || q[0] < -14.6 + (q[2] + 4) * 0.7) return rusty(q);
        return !clean && noise(q[0] * 0.3 + seed, 7) > 0.55 ? flat(C.black, -0.25) : flat(pane, (q[0] + q[2] * 1.4 + 60) % 9 < 2 ? 0.3 : -0.12);
      }
      if (q[2] > 3.8 || Math.abs(q[1]) > 11.4 - (q[2] + 4) * 0.4) return rusty(q);
      if (clean) return flat(pane, (q[1] + q[2] * 1.3 + 60) % 12 < 3 ? 0.3 : -0.05);
      // Broken windshield
      const a = Math.atan2(q[2], q[1] - 3); const r = Math.hypot(q[2] * 1.3, q[1] - 3);
      if (r < 2) return flat(C.black, -0.3);
      return !burnt && (Math.abs(((a + 9) * 2.2) % 1 - 0.5) > 0.42 || Math.abs(r - 5) < 0.35) && r < 9 ? flat(C.white, 0.05) : flat(pane, -0.05);
    }));
    [[22, 14], [22, -14], [-22, 14], [-22, -14]].forEach(([x, y], i) => {
      if (!clean && ((i + seed) % 4 === 0 || burnt)) parts.push(box([x, y * 0.86, 2], [4, 2.4, 2.4], C.concrete));    // stands on a brick
      else parts.push(drum([x, y * 0.9, flatTires ? 4 : 4.8], flatTires ? 4.6 : 5.2, 1.9, C.black, (q, n) => (Math.abs(n[1]) > 0.7 && Math.hypot(q[0], q[2]) < 2.8 ? flat(C.gray, 0.1) : undefined), 1));
    });
    if (police) parts.push(box([-2, 0, 24.4], [2.2, 9, 1.6], C.steel, (q) => (burnt ? flat(C.black) : flat(Math.abs(q[1]) < 1.5 ? C.white : q[1] < 0 ? C.puffer : C.denim, 0.3))));
    if (taxi) parts.push(box([-2, 0, 24.6], [2.4, 6, 1.9], C.cream, () => flat(C.cream, 0.4)));
    return parts;
  }

  const MODELS = {
    dumpster: () => [
      block([0, 0, 9.5], 28, [[1, 0, -0.1, 21], [-1, 0, -0.1, 21], [0, 1, -0.12, 12], [0, -1, -0.12, 12], [0, 0, 1, 7.5], [0, 0, -1, 7.5]], C.green, (q, n) => {
        if (Math.abs(n[1]) > 0.7 && (Math.abs((q[0] + 40) % 10 - 5) < 0.7 || Math.abs(q[2] - 5.4) < 0.7)) return flat(C.green, -0.22);
        return smooth(q[0] * 0.2 + 7, q[2] * 0.3) > 0.7 ? flat(C.rust) : undefined;
      }),
      block([-9.8, 0, 18.4], 18, [[1, 0, 0, 10], [-1, 0, 0, 10], [0, 1, 0, 12.6], [0, -1, 0, 12.6], [0, 0.16, 1, 1.3], [0, 0, -1, 1]], C.black),
      ball([9.6, 1, 16.6], [6.4, 6, 4.4], C.black), ball([14.4, -4, 17], [4.4, 5, 3.6], C.gray), ball([4.4, 6, 17], [3.4, 4, 3], C.cream),
      ...[-16, 16].map((x) => box([x, 8, 1], [1.6, 1.6, 1.4], C.black)),
    ],
    can: () => [drum([0, 0, 7.4], 5.4, 7, C.gray, (q, n) => (Math.abs(n[2]) < 0.5 && Math.floor((Math.atan2(q[1], q[0]) + 4) * 4) % 2 ? flat(C.gray, -0.14) : undefined)), drum([0, 0, 15], 6, 0.9, C.gray), ball([0, 0, 16.2], [1.6, 1.6, 0.9], C.steel)],
    canopen: () => [drum([0, 0, 7.4], 5.4, 7, C.gray, (q, n) => (Math.abs(n[2]) < 0.5 && Math.floor((Math.atan2(q[1], q[0]) + 4) * 4) % 2 ? flat(C.gray, -0.14) : undefined)), ball([0, 0, 14], [4.8, 4.8, 3.6], C.black), ball([2, 2, 15.6], [2.2, 2, 1.8], C.cream), drum([9.4, 3, 1], 5.6, 0.7, C.gray)],
    bags: () => [ball([-6, 0, 4.4], [6, 5.4, 5], C.black), ball([4, -2, 5], [6.4, 5.4, 5.8], C.black), ball([1, 5, 3.4], [5, 4.4, 4], C.gray), tube([4, -2, 10], [5, -2, 12.4], 0.9, C.black), tube([-6, 0, 9], [-7, 0, 11], 0.8, C.black)],
    barrel: () => [drum([0, 0, 8.6], 6, 8.2, C.rust, (q, n) => {
      if (n[2] > 0.9) return Math.hypot(q[0], q[1]) < 5 ? flat(C.orange, 0.3) : flat(C.rust, -0.2);
      if (Math.abs(Math.abs(q[2]) - 3) < 0.6) return flat(C.rust, -0.2);
      return noise(q[0] * 0.5 + 4, q[2] * 0.5) > 0.86 ? flat(C.orange, 0.2) : undefined;
    })],
    hydrant: () => [drum([0, 0, 4.6], 2.6, 4.6, C.puffer), ball([0, 0, 9.4], [2.9, 2.9, 2.2], C.puffer), tube([0, -3.8, 6.4], [0, 3.8, 6.4], 1.2, C.puffer), tube([0, 0, 6.4], [3.6, 0, 6.4], 1.4, C.gold), drum([0, 0, 0.6], 3.6, 0.6, C.puffer)],
    barrier: () => [block([0, 0, 8], 26, [[0, 1, 0.36, 5], [0, -1, 0.36, 5], [1, 0, 0, 22], [-1, 0, 0, 22], [0, 0, 1, 7], [0, 0, -1, 8]], C.concrete, (q, n) => {
      if (Math.abs(n[1]) > 0.6 && q[2] > -1 && q[2] < 4 && Math.floor((q[0] + q[2] + 60) / 5) % 2) return flat(C.orange, 0.05);
      return smooth(q[0] * 0.25, q[2] * 0.4 + 9) > 0.72 ? flat(C.concrete, -0.2) : undefined;
    })],
    couch: () => [box([0, 2, 5], [17, 8, 4], C.plum), box([0, -6.6, 9.5], [17, 2.6, 7.5], C.plum, (q, n) => (n[1] > 0.7 && noise(q[0] * 0.4 + 3, q[2] * 0.4) > 0.82 ? flat(C.cream) : undefined)), ...[-1, 1].map((s) => box([s * 17, 1, 7], [2.6, 9, 6], C.plum)), box([-7.4, 3, 9.6], [7, 7, 1.4], C.plum), box([7.6, 4, 9.2], [6.6, 6, 1.4], C.gray)],
    lamp: () => [tube([0, 0, 0], [0, 0, 62], 1.1, C.steel), drum([0, 0, 2], 2.6, 2.4, C.steel), tube([0, 0, 62], [0, 10, 66], 0.9, C.steel), box([0, 13, 65.6], [1.8, 4.6, 1], C.steel), box([0, 13, 64.2], [1.3, 3.6, 0.6], C.gold, () => flat(C.gold, 0.6))],
    hoop: () => [tube([0, 0, 0], [0, 0, 44], 1.2, C.steel), tube([0, 0, 42], [0, 7, 44], 0.9, C.steel), box([0, 8, 46], [9.5, 0.6, 7], C.white, (q) => (Math.abs(q[0]) > 8.6 || Math.abs(q[2]) > 6 || (Math.abs(Math.abs(q[0]) - 3) < 0.6 && q[2] < 1) || (Math.abs(q[2] - 1) < 0.6 && Math.abs(q[0]) < 3.4) ? flat(C.puffer, 0.1) : flat(C.white, 0.05))),
      ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; const b = (i + 1) / 10 * TAU; return tube([Math.cos(a) * 3.6, 12.6 + Math.sin(a) * 3.6, 41], [Math.cos(b) * 3.6, 12.6 + Math.sin(b) * 3.6, 41], 0.55, C.orange); }),
      ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU; return tube([Math.cos(a) * 3.2, 12.6 + Math.sin(a) * 3.2, 40], [Math.cos(a) * 2, 12.6 + Math.sin(a) * 2, 35], 0.4, C.white); })],
    tree: () => { const p = [tube([0, 0, 0], [1, 0, 26], 2.2, C.wood), ball([0, 0, 0.4], [4, 4, 1.4], C.wood)]; for (let i = 0; i < 11; i++) { const a = i * 2.4; const h = 18 + i * 2.6; const l = 15 - i * 0.7; const e = [Math.cos(a) * l, Math.sin(a) * l, h + 10]; p.push(tube([0.8, 0, h], e, 0.95, C.wood), tube(e.map((v, k) => (k === 2 ? v - 3 : v * 0.65)), [e[0] * 1.1 + 3, e[1], e[2] + 6], 0.6, C.wood)); } return p; },
    potion: () => [ball([0, 0, 6], [5.4, 5.4, 5.6], C.potion, (q) => (q[2] > 2.2 ? flat(C.glass, 0.35) : q[0] < -0.6 && q[2] > 0 && noise(q[1], q[2]) > 0.5 ? flat(C.potion, 0.3) : flat(C.potion, 0.12))), drum([0, 0, 12], 2, 2, C.glass, () => flat(C.glass, 0.35)), drum([0, 0, 14.8], 2.3, 1.2, C.wood)],
  };
  Object.assign(MODELS, {
    armor: () => [box([0, 0, 6.6], [2.4, 7, 5.6], C.navy, (q, n) => {
      if (n[0] < 0.7) return flat(C.navy, 0.1);
      const side1 = Math.abs(q[1]);
      if (q[2] > 0.4) return side1 < 5 && q[2] < 4.6 ? flat(C.steel, q[2] > 3.8 || side1 > 4.3 ? 0.35 : 0.12) : flat(C.navy, 0.25);      // the plate
      if (Math.abs(q[2]) < 0.5) return flat(C.black);
      return flat(C.navy, Math.abs(side1 - 2.3) < 0.4 || q[2] < -5 ? -0.25 : q[2] > -1.9 ? 0.4 : 0.15);                                   // pouches
    }), ...[-1, 1].map((k) => box([0, k * 4.8, 14], [2, 1.9, 2.2], C.navy, () => flat(C.navy, 0.2)))],
    pill: () => [tube([0, -4.4, 5], [0, 4.4, 9], 3.4, C.white, (q) => (q[1] > 0.2 ? flat(C.teal, 0.25) : flat(C.white, 0.15)))],
    lean: () => [...Array.from({ length: 7 }, (_, k) => drum([0, 0, 1.4 + k * 2.1], 3.7 + k * 0.3, 1.1, C.white, (q, n) => flat(k === 3 || k === 4 ? C.plum : C.white, k === 3 || k === 4 ? 0.3 : k === 5 ? -0.12 : 0.12))),
      drum([0, 0, 15.6], 5.9, 0.6, C.white), drum([0, 0, 16.2], 4.8, 0.5, C.plum, () => flat(C.plum, 0.45))],
    joint: () => [tube([0, -8, 4], [0, 4.6, 8], 1.35, C.white, (q) => (q[1] < -5 ? flat(C.cream) : flat(C.white, 0.15))), tube([0, 4.6, 8], [0, 6.4, 8.6], 1.45, C.orange, () => flat(C.orange, 0.4)), ball([0, 8.6, 12.4], [1.5, 1.5, 1.5], C.gray), ball([0, 7.4, 16], [1.2, 1.2, 1.2], C.gray)],
    // A gold chain with a big stone
    // White under a clear foil, brown tape around both ends, a cut from which it spills
    xanny: () => [box([0, 0, 5.4], [1.8, 8.6, 2.5], C.white, (q, n) => {
      if (n[0] > 0.7 && [-4.3, 0, 4.3].some((k) => Math.abs(q[1] - k) < 0.6)) return flat(C.steel, 0.35);                                // broken into four parts
      return flat(C.white, n[2] > 0.7 ? 0.4 : 0.2);
    }), ...[-1, 1].map((k) => ball([0, k * 8.4, 5.4], [1.7, 1.5, 2.3], C.white, () => flat(C.white, 0.12)))],
    brick: () => [box([0, 0, 5], [3.4, 8, 3.8], C.white, (q, n) => {
      if (Math.abs(Math.abs(q[1]) - 5.2) < 1.1) return flat(C.wood, n[2] > 0.7 ? 0.4 : 0.15);
      if (Math.abs(q[1] - q[2] * 0.7) < 0.55 && Math.abs(q[2]) < 2.4) return flat(C.steel, 0.1);
      return flat(C.white, n[2] > 0.7 ? 0.4 : 0.22);
    }), ball([4, 1.6, 0.9], [2, 3.2, 1.5], C.white, () => flat(C.white, 0.45))],
    bling: () => [...Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (0.02 + i / 10 * 0.96); return ball([0, Math.cos(a) * 6.4, 8.6 + Math.sin(a) * 7.4], [1.2, 1.3, 1.3], C.gold, () => flat(C.gold, i % 2 ? 0.25 : 0)); }),
      ...[-1, 1].map((k) => tube([0, k * 6.4, 8.8], [0.6, k * 2, 5.2], 1, C.gold)),
      block([1, 0, 3.6], 7, [[0, 1, 1, 3.6], [0, -1, 1, 3.6], [0, 1, -1.1, 3.4], [0, -1, -1.1, 3.4], [0, 0, 1, 2.6], [1, 0, 0, 1.6], [-1, 0, 0, 1.6]], C.glass, (q) => (Math.abs(q[1]) + Math.abs(q[2]) > 3.3 ? flat(C.gold, 0.3) : flat(C.glass, Math.floor(q[1] * 1.1 + q[2] * 1.3 + 20) % 2 ? 0.55 : 0.3)))],
    nuke: () => [ball([0, 0, 8.4], [5, 5, 7.6], C.olive, (q) => {
      const a = Math.atan2(q[2] + 0.4, q[1]); const d = Math.hypot(q[2] + 0.4, q[1]);
      if (q[0] > 0 && d < 3.9) return d < 0.9 || (d > 1.4 && d < 3.4 && Math.floor((a + Math.PI * 2 + 0.52) / (Math.PI / 3)) % 2) ? flat(C.black) : flat(C.gold, 0.3);
      return undefined;
    }), box([0, 0, 16.4], [0.6, 4.6, 2.2], C.steel), box([0, 0, 16.4], [4.6, 0.6, 2.2], C.steel)],
  });
  Object.assign(MODELS, {
    // An open box of bullets
    mag: () => [box([0, 0, 4], [4.4, 7.4, 4], C.olive, (q, n) => (n[0] > 0.7 && Math.abs(q[2]) < 1 && Math.abs(q[1]) < 5 ? flat(C.gold, 0.3) : flat(C.olive, n[2] > 0.7 ? -0.3 : 0.2))),
      ...[-5, -2.5, 0, 2.5, 5].flatMap((y) => [drum([0, y, 9], 1.05, 2, C.gold, () => flat(C.gold, 0.15)), ball([0, y, 11.4], [1, 1, 1.9], C.rust, () => flat(C.rust, 0.35))])],
    // A black bag with red straps, two handles and money that does not fit in
    bag: () => [tube([0, -6, 5.4], [0, 6, 5.4], 5, C.navy, (q) => (Math.abs(Math.abs(q[1]) - 3.6) < 0.8 ? flat(C.puffer, 0.25) : q[2] > 4.2 && Math.abs(q[0]) < 0.9 ? flat(C.gold, 0.3) : flat(C.navy, 0.1))),
      ...[-1, 1].flatMap((k) => [tube([0, k * 3.6, 10], [0, k * 2.4, 14], 0.7, C.puffer, () => flat(C.puffer, 0.25))]), tube([0, -2.4, 14], [0, 2.4, 14], 0.7, C.puffer, () => flat(C.puffer, 0.3)),
      box([3, 0, 9.8], [1.4, 2.4, 1.6], C.green, () => flat(C.green, 0.4))],
  });
  // A shipping container, high: how many on top of each other
  const container = (colors, seed, high = 1) => Array.from({ length: high }, (_, k) => box([k * 2, 0, 16 + k * 32], [42, 14, 15.6], colors[k % colors.length], (q, n) => {
    const paint = colors[k % colors.length]; const [x, y, z] = q;
    if (Math.abs(z) > 14.2 && Math.abs(n[2]) < 0.5) return flat(paint, -0.3);
    if (n[2] > 0.8) return flat(paint, Math.abs(y) > 12.6 || Math.abs(x) > 40.6 ? 0.12 : Math.floor((x + 90) / 3) % 2 ? -0.02 : -0.1);
    if (smooth(x * 0.13 + seed * 7, z * 0.2 + y * 0.1 + 30) > 0.8) return flat(C.rust, -0.05);
    if (Math.abs(n[0]) > 0.7) return flat(Math.abs(y) < 0.5 || Math.abs(Math.abs(y) - 7) < 0.6 ? C.steel : paint, Math.abs(Math.abs(y) - 7) < 0.6 ? 0.3 : -0.08);
    if (Math.abs(x) > 40.4) return flat(paint, -0.3);
    if (z > 3 && z < 8 && x > -34 && x < -8) return flat(C.white, Math.floor((x + 90) / 3) % 2 ? 0 : -0.2);                // a stripe instead of a name
    return flat(paint, Math.floor((x + 90) / 3) % 2 ? 0.08 : -0.16);
  }));
  // A neon sign on two legs, w: half of its width
  const board = (text, colors, w) => { const long1 = wide(text, 2); return [...[-1, 1].map((s) => tube([s * (w - 5), 0, 0], [s * (w - 5), 0, 30], 1.4, C.steel)), box([0, 0, 38], [w, 1.8, 10], C.black, (q, n) => {
    if (n[1] < 0.7) return undefined;
    if (Math.abs(q[0]) > w - 1.6 || Math.abs(q[2]) > 8.4) return flat(colors, 0.5);
    let at = Math.floor(q[0] + long1 / 2); const j = Math.floor((5 - q[2]) / 2);
    for (const sign of text) { const rows = FONT[sign]; const wide1 = rows ? (rows[0].length + 1) * 2 : 6; if (at < wide1) return rows && rows[j]?.[Math.floor(at / 2)] === '1' && at >= 0 ? flat(colors, 0.6) : flat(C.black, 0.05); at -= wide1; }
    return flat(C.black, 0.05);
  })]; };
  Object.assign(MODELS, {
    neonpark: () => board('OPEN 24H', C.neonpink, 38), neonport: () => board('PORT 64', C.aqua, 34), neonwash: () => board('CAR WASH', C.neonpink, 40), neonbbq: () => board('BBQ', C.orange, 20),
    box1: () => container([C.puffer], 1), box2: () => container([C.teal], 2), box3: () => container([C.orange], 3), box4: () => container([C.denim], 4), box5: () => container([C.green], 5), boxes1: () => container([C.denim, C.orange], 6, 2), boxes2: () => container([C.teal, C.puffer], 7, 2),
    // The elevated train runs over the avenue, this carries it
    track: () => [...[-1, 1].flatMap((s) => [box([s * 74, 0, 38], [2.6, 2.6, 38], C.steel, (q) => flat(C.steel, Math.abs(q[0]) < 1 ? -0.15 : 0.12)), box([s * 74, 0, 2.4], [5, 5, 2.4], C.concrete), tube([s * 74, 0, 58], [s * 58, 0, 75], 1.3, C.steel)]),
      box([0, 0, 79], [80, 2.6, 3.4], C.steel, (q) => (Math.abs(q[2]) > 2.2 || Math.floor((q[0] + q[2] + 200) / 5) % 2 ? flat(C.steel, 0.1) : flat(C.black)))],
    signal: () => [tube([0, 0, 0], [0, 0, 52], 1.2, C.steel), drum([0, 0, 1.6], 2.8, 1.8, C.steel), box([0, 1.4, 50], [3, 2, 8], C.black, () => flat(C.black, 0.15))],
    bench: () => [box([0, 1, 6], [13, 4, 0.9], C.wood), box([0, -3, 11], [13, 0.8, 3], C.wood, (q) => (Math.abs(q[2]) < 0.6 ? flat(C.black) : undefined)), ...[-10, 10].map((x) => box([x, 0, 3], [0.9, 4, 3], C.steel))],
    news: () => [[-9, C.puffer], [0, C.denim], [9, C.gold]].flatMap(([x, color]) => [box([x, 0, 7.4], [3.8, 3.4, 5.6], color, (q, n) => (n[1] > 0.7 && q[2] > -0.6 && q[2] < 4.4 && Math.abs(q[0]) < 2.8 ? flat(C.white, Math.floor(q[2] * 1.3 + 9) % 2 ? 0 : -0.3) : undefined)), box([x, 0, 1], [1, 1, 1.4], C.steel)]),
    vending: () => [box([0, 0, 15], [8, 5.6, 15], C.puffer, (q, n) => {
      if (n[1] < 0.7) return undefined;
      if (q[0] > 4.4) return flat(C.black, Math.hypot(q[0] - 6, q[2] - 2) < 1.2 ? 0.6 : 0.1);
      if (q[2] < -9) return flat(C.black);
      return Math.floor(q[2] + 60) % 5 === 0 ? flat(C.white, 0.1) : flat([C.lit1, C.neon, C.aqua, C.orange][Math.floor(chance(Math.floor(q[0] / 2.2 + 20) + Math.floor((q[2] + 60) / 5) * 9) * 4)], 0.5);
    })],
    hotdog: () => [box([0, 0, 10], [13, 7, 6], C.steel, (q, n) => (n[1] > 0.7 ? flat(q[2] > 2 ? C.gold : C.puffer, 0.15) : flat(C.steel, 0.35))), ...[-9, 9].map((x) => drum([x, 7, 4], 4, 1, C.black, undefined, 1)), tube([0, 0, 16], [0, 0, 38], 0.8, C.steel),
      block([0, 0, 38], 24, [[0, 0, -1, 1], ...Array.from({ length: 8 }, (_, i) => [Math.cos(i / 8 * TAU), Math.sin(i / 8 * TAU), 2, 13])], C.puffer, (q) => flat(Math.floor((Math.atan2(q[1], q[0]) / TAU + 1) * 8 + 0.5) % 2 ? C.puffer : C.gold, 0.1))],
    planter: () => [box([0, 0, 4], [9, 9, 4], C.concrete), ball([0, 0, 13], [8, 8, 7], C.green, (q) => flat(C.green, (noise(q[0] * 1.4 + 30, q[2] * 1.4 + q[1]) - 0.5) * 0.5)), ball([-3, 2, 19], [5, 5, 4.6], C.green, (q) => flat(C.green, (noise(q[0] * 1.4, q[2] * 1.4) - 0.4) * 0.5))],
    cone: () => [box([0, 0, 0.6], [3.2, 3.2, 0.6], C.orange), ...[0, 1, 2, 3].map((k) => drum([0, 0, 2 + k * 2.2], 2.5 - k * 0.55, 1.2, k === 2 ? C.white : C.orange, () => flat(k === 2 ? C.white : C.orange, 0.15)))],
    parksign: () => [tube([0, 0, 0], [0, 0, 44], 1.5, C.steel), drum([0, 0, 2], 3.4, 2.4, C.concrete), box([0, 0, 58], [13, 1.8, 15], C.navy, (q, n) => {
      if (n[1] < 0.7) return undefined;
      const [x, z] = [q[0], q[2]]; const sign = ['11110', '10001', '10001', '11110', '10000', '10000', '10000'][Math.floor((10 - z) / 3)]?.[Math.floor((x + 7.5) / 3)];
      return Math.abs(x) > 11.4 || Math.abs(z) > 13.4 ? flat(C.aqua, 0.5) : sign === '1' ? flat(C.white, 0.5) : flat(C.navy, 0.25);
    })],
  });
  // Things of the arena
  Object.assign(MODELS, {
    column: () => [drum([0, 0, 30], 8, 30, C.concrete, (q, n) => (n[2] > 0.8 ? flat(C.concrete, -0.2) : Math.abs(q[2] + 12) < 5 ? flat(C.puffer, Math.abs(q[2] + 12) > 4 ? -0.3 : -0.05) : undefined)), drum([0, 0, 1.6], 10, 1.6, C.steel)],
    popcorn: () => [box([0, 0, 9], [10, 7, 6], C.puffer, (q, n) => (n[1] > 0.7 && Math.abs(Math.abs(q[0]) - 5) < 2 ? flat(C.gold, 0.1) : undefined)), box([0, 0, 21], [9, 6, 6.4], C.glass, (q, n) => (Math.abs(q[0]) > 8 || Math.abs(q[2]) > 5.6 ? flat(C.puffer) : q[2] < 1 + noise(q[0] + 9, 3) * 2 ? flat(noise(q[0] * 1.3 + 5, q[2] * 1.3) > 0.6 ? C.gold : C.cream, 0.35) : flat(C.glass, n[1] > 0.7 ? 0.3 : 0.1))), box([0, 0, 29], [11, 8, 1.6], C.puffer), ...[-7, 7].map((x) => drum([x, 7, 3.6], 3.6, 1, C.black, undefined, 1))],
    merch: () => [box([0, 2, 5], [30, 7, 5], C.black, (q, n) => (n[2] > 0.7 ? flat([C.puffer, C.white, C.black, C.gold][Math.floor((q[0] + 40) / 7) % 4], 0.1) : n[1] > 0.7 && Math.abs(q[2]) < 1 ? flat(C.puffer) : undefined)), ...[-29, 29].map((x) => tube([x, -5, 0], [x, -5, 42], 1.1, C.steel)), tube([-29, -5, 40], [29, -5, 40], 0.9, C.steel),
      ...[-21, -7, 7, 21].flatMap((x, i) => { const color = [C.puffer, C.black, C.white, C.puffer][i]; return [box([x, -5, 29], [4.6, 1, 8], color, (q, n) => { if (n[1] < 0.6) return undefined; const sign = [['11', '01', '10', '11'], ['11', '01', '11', '11']][q[0] < 0 ? 0 : 1][Math.floor((4 - q[2]) / 1.6)]?.[Math.floor(Math.abs(q[0] < 0 ? q[0] + 3.4 : q[0] - 0.4) / 1.5)]; return sign === '1' ? flat(color === C.white ? C.puffer : C.white, 0.1) : undefined; }), box([x, -5, 35.4], [6.2, 1, 1.6], color)]; })],
    shootout: () => [box([0, 6, 6], [9, 16, 2], C.black, (q, n) => (n[2] > 0.7 ? flat(C.wood, Math.floor(q[1]) % 4 ? 0.15 : -0.1) : undefined)), ...[-7, 7].flatMap((x) => [18, -8].map((y) => box([x, y, 2.4], [1, 1, 2.4], C.steel))), box([0, -10, 27], [9, 1, 11], C.white, (q) => (Math.abs(q[0]) > 7.6 || Math.abs(q[2]) > 9.6 ? flat(C.puffer, 0.3) : Math.abs(Math.abs(q[0]) - 3) < 0.6 && q[2] < 1 && q[2] > -5 ? flat(C.puffer) : flat(C.white, 0.2))), ...[-8, 8].map((x) => box([x, -9, 12], [0.8, 1, 8], C.steel)),
      ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; const b = (i + 1) / 8 * TAU; return tube([Math.cos(a) * 3.2, -5.4 + Math.sin(a) * 3.2, 20], [Math.cos(b) * 3.2, -5.4 + Math.sin(b) * 3.2, 20], 0.6, C.orange); }), ...[[-4, 16], [2, 18], [5, 12]].map(([x, y]) => ball([x, y, 10.4], [2.6, 2.6, 2.6], C.orange))],
    table: () => [drum([0, 0, 11], 9, 1, C.white, (q, n) => (n[2] > 0.8 && Math.hypot(q[0] - 3, q[1]) < 2.2 ? flat(C.puffer, 0.2) : n[2] > 0.8 && Math.hypot(q[0] + 3.4, q[1] + 2) < 2.4 ? flat(C.gold) : undefined)), tube([0, 0, 0], [0, 0, 10], 1.2, C.steel), drum([0, 0, 0.6], 4, 0.6, C.steel), ...[0, 2.1, 4.2].flatMap((a) => [drum([Math.cos(a) * 13, Math.sin(a) * 13, 7], 3.4, 0.9, C.puffer), tube([Math.cos(a) * 13, Math.sin(a) * 13, 0], [Math.cos(a) * 13, Math.sin(a) * 13, 6], 0.8, C.steel)])],
    rope: () => [...[-19, 0, 19].flatMap((x) => [tube([x, 0, 0], [x, 0, 13], 0.8, C.gold), ball([x, 0, 14], [1.5, 1.5, 1.5], C.gold), drum([x, 0, 0.6], 3, 0.6, C.gold)]), ...[-19, 0].flatMap((x) => [tube([x, 0, 12], [x + 9.5, 0, 8.6], 0.8, C.potion), tube([x + 9.5, 0, 8.6], [x + 19, 0, 12], 0.8, C.potion)])],
    turnstile: () => [box([0, 0, 8], [3, 9, 8], C.steel, (q, n) => (n[2] > 0.8 ? flat(C.steel, 0.35) : n[1] > 0.7 && q[2] > 3 ? flat(C.neon, 0.4) : undefined)), ...[0, 1, 2].map((k) => tube([3, 2, 10], [10, 2 + Math.cos(k * 2.1) * 3, 10 + Math.sin(k * 2.1) * 4], 0.7, C.steel, () => flat(C.steel, 0.4)))],
    rack: () => [...[-13, 13].flatMap((x) => [tube([x, -3, 0], [x, -3, 19], 0.9, C.steel)]), ...[5, 14].map((z) => box([0, 0, z], [13, 3.4, 0.7], C.steel)), ...[5, 14].flatMap((z) => [-9, -3, 3, 9].map((x) => ball([x, 0, z + 3.6], [3, 3, 3], C.orange, (q) => (Math.abs(q[0]) < 0.5 || Math.abs(q[2]) < 0.5 ? flat(C.black, 0.1) : undefined))))],
    bigball: () => [box([0, 0, 6], [15, 15, 6], C.black, (q, n) => (n[1] > 0.7 && Math.abs(q[2]) < 2.2 && Math.abs(q[0]) < 10 ? flat(C.gold, Math.floor(q[0] + 40) % 4 ? 0.2 : -0.3) : n[2] > 0.8 ? flat(C.black, 0.2) : undefined)), drum([0, 0, 13.4], 9, 1.6, C.gold),
      ball([0, 0, 34], [20, 20, 20], C.orange, (q) => (Math.abs(q[0]) < 0.8 || Math.abs(q[2]) < 0.8 || Math.abs(Math.hypot(q[0] - 22, q[2]) - 15.6) < 0.8 || Math.abs(Math.hypot(q[0] + 22, q[2]) - 15.6) < 0.8 ? flat(C.black) : flat(C.orange, (noise(q[0] * 2 + 40, q[2] * 2 + 40) - 0.5) * 0.12 - 0.05)))],
    trophy: () => [box([0, 0, 6], [8, 6, 6], C.wood), box([0, 0, 12.4], [9, 7, 0.8], C.gold), drum([0, 0, 15], 3.6, 1.8, C.gold), tube([0, 0, 16], [0, 0, 24], 1.3, C.gold), ball([0, 0, 28], [4.8, 4.8, 4.8], C.gold, (q) => (Math.abs(q[0]) < 0.5 || Math.abs(q[2]) < 0.5 ? flat(C.gold, -0.35) : flat(C.gold, 0.15)))],
    scorer: () => [box([0, 0, 6], [38, 5, 6], C.black, (q, n) => { if (n[1] < 0.7) return n[2] > 0.8 ? flat(C.wood, 0.1) : undefined; return Math.abs(q[2]) < 4 ? flat(C.lit1, Math.floor((q[0] + 60) / 4) % 3 ? -0.2 : 0.4) : undefined; }), ...[-24, 0, 24].map((x) => box([x, -1, 14.6], [4, 0.7, 2.8], C.steel, (q, n) => (n[1] > 0.7 ? flat(C.aqua, 0.3) : undefined)))],
    chairs: () => [-30, -18, -6, 6, 18, 30].flatMap((x) => [box([x, 0, 6], [4.4, 4, 0.9], C.puffer), box([x, 4, 11], [4.4, 0.8, 4.6], C.puffer), ...[-3, 3].map((k) => tube([x + k, 0, 0], [x + k, 0, 6], 0.6, C.steel))]),
  });
  // Things of the ballpark. A net is a wall with holes in it
  const net = (q) => (Math.floor(q[0] + 200) % 4 && Math.floor(q[2] + 200) % 4 ? null : flat(C.gray, 0.1));
  Object.assign(MODELS, {
    flood: () => [box([0, 0, 3], [6, 6, 3], C.concrete), tube([0, 0, 0], [0, 0, 104], 1.7, C.steel), ...[-1, 1].map((k) => tube([0, 0, 84], [k * 16, 0, 102], 0.9, C.steel)), box([0, 0, 112], [22, 1.6, 12], C.black, (q, n) => {
      if (n[1] < 0.6) return undefined;
      return Math.hypot((q[0] + 220) % 8.8 - 4.4, (q[2] + 120) % 8 - 4) < 3.4 ? flat(C.lit1, 0.6) : flat(C.steel, -0.1);
    })],
    dugout: () => [box([0, -11, 12], [50, 1.6, 12], C.navy, (q) => flat(C.navy, Math.floor((q[0] + 90) / 10) % 2 ? -0.05 : 0.08)), box([0, -3, 6], [44, 4, 1], C.wood), ...[-40, 0, 40].map((x) => box([x, -3, 3], [1, 3, 3], C.steel)), ...[-48, -16, 16, 48].map((x) => tube([x, 11, 0], [x, 11, 24], 1.1, C.steel)),
      box([0, 0, 25], [52, 13, 1.8], C.polo, (q, n) => (n[1] > 0.7 ? flat(C.white, 0.1) : Math.abs(q[0]) > 50 || Math.abs(q[1]) > 11.4 ? flat(C.white, -0.1) : flat(C.polo, Math.floor((q[0] + 90) / 13) % 2 ? 0 : -0.12)))],
    tarp: () => [tube([-38, 0, 9], [38, 0, 9], 9, C.white, (q) => (Math.abs(Math.abs(q[0]) - 24) < 2 ? flat(C.polo, 0.1) : flat(C.pearl, Math.floor((q[0] * 0.4 + Math.atan2(q[1], q[2]) * 6 + 90)) % 9 === 0 ? -0.35 : -0.12))), ...[-1, 1].map((k) => drum([k * 39, 0, 9], 10.6, 1.2, C.polo, undefined, 0))],
    cage: () => [...[-26, 26].flatMap((x) => [tube([x, -9, 0], [x, -9, 38], 1, C.steel), tube([x, -9, 38], [x, 10, 38], 1, C.steel), tube([x, 10, 38], [x, 10, 0], 1, C.steel), drum([x, 10, 2.4], 2.6, 1, C.black, undefined, 0)]), tube([-26, -9, 38], [26, -9, 38], 1, C.steel), tube([-26, 10, 38], [26, 10, 38], 1, C.steel), box([0, -9, 19], [26, 0.6, 19], C.gray, net)],
    screen: () => [...[-13, 13].map((x) => tube([x, 0, 0], [x, 0, x < 0 ? 16 : 28], 1.1, C.steel)), tube([-13, 0, 16], [0, 0, 16], 1.1, C.steel), tube([0, 0, 16], [0, 0, 28], 1.1, C.steel), tube([0, 0, 28], [13, 0, 28], 1.1, C.steel), box([0, 0, 14], [13, 0.5, 14], C.gray, (q) => (q[0] < 0 && q[2] > 2 ? null : net(q))), ...[-11, 11].map((x) => tube([x, -6, 0.8], [x, 6, 0.8], 0.9, C.steel))],
    bats: () => [box([0, 0, 5], [13, 4, 5], C.black, (q, n) => (n[1] > 0.7 && Math.abs(q[2]) < 1 ? flat(C.puffer) : undefined)), ...[-10, -6, -2, 2, 6, 10].map((x, i) => tube([x, 0, 8], [x + (i % 3 - 1) * 0.8, -1, 22 + i % 2 * 2], 1.3, i % 3 ? C.wood : C.black, () => flat(i % 3 ? C.wood : C.black, 0.2)))],
    cooler: () => [drum([0, 0, 8], 5, 7.6, C.orange, (q, n) => (n[2] < 0.5 && Math.abs(q[2]) < 2 ? flat(C.white, 0.1) : undefined)), drum([0, 0, 16.4], 5.4, 1.2, C.white), ball([9, 3, 1.6], [1.6, 1.6, 1.4], C.white), ball([-8, 5, 1.4], [1.6, 1.4, 1.2], C.white)],
    balls: () => [drum([0, 0, 5], 5, 5, C.white), ...[[-2, -1], [2, 0], [0, 2.4], [0, -2.6]].map(([x, y]) => ball([x, y, 11], [2, 2, 2], C.tee)), ...[[9, 4], [-10, 2], [7, -5]].map(([x, y]) => ball([x, y, 1.8], [1.8, 1.8, 1.8], C.tee))],
    // A row of seats torn out of the stands
    seats: () => [-15, -5, 5, 15].flatMap((x, i) => [box([x, 0, 7], [4.2, 4.4, 0.9], C.polo, () => flat(C.polo, 0.1)), box([x, -4.4, 13], [4.2, 0.8, i === 2 ? 2.6 : 5.4], C.polo, (q) => flat(C.polo, Math.floor(q[2] + 20) % 3 ? 0.15 : -0.1))]).concat([-19, 0, 19].map((x) => box([x, -1, 3.6], [0.8, 3.6, 3.6], C.steel))),
    sawhorse: () => [...[-18, 18].flatMap((x) => [tube([x, -5, 0], [x, 0, 17], 1, C.wood), tube([x, 5, 0], [x, 0, 17], 1, C.wood)]), box([0, 0, 16], [23, 1.2, 6.4], C.denim, (q, n) => (n[1] > 0.7 ? (Math.abs(q[2]) > 5.2 || Math.abs(q[0]) > 21.6 ? flat(C.white, 0.1) : FONT_POLICE(q) ? flat(C.white, 0.3) : flat(C.denim, -0.2)) : flat(C.white, 0)))],
    tires: () => [[0, 0, 2.6], [1, 0.6, 7.6], [-0.6, 0, 12.6], [15, 4, 2.6]].flatMap(([x, y, z]) => [drum([x, y, z], 8, 2.3, C.black, (q, n) => (n[2] > 0.8 ? (Math.hypot(q[0], q[1]) < 3.8 ? flat(C.black, -0.6) : flat(C.black, 0.1)) : flat(C.black, Math.floor(Math.atan2(q[1], q[0]) * 6 + 40) % 2 ? 0.1 : -0.1)))]),
  });
  // Things of the park
  const leafy = (c, level = 0) => (q) => flat(c, level + (noise(q[0] * 1.3 + 60, q[2] * 1.3 + q[1] * 0.9 + 60) - 0.5) * 0.62);
  Object.assign(MODELS, {
    elm: () => [tube([0, 0, 0], [0.6, 0, 34], 2.6, C.wood), ...[[-1, 9], [1, 10]].map(([k, l]) => tube([0.4, 0, 24], [k * l, 2, 38], 1.3, C.wood)), ball([0, 0, 0.4], [5, 5, 1.6], C.wood),
      ...[[0, 0, 50, 17], [-13, 3, 43, 11], [13, 2, 44, 12], [-6, 8, 40, 10], [7, 9, 41, 10], [-7, -4, 59, 11], [8, -3, 58, 11], [1, 2, 66, 9]].map(([x, y, z, r], i) => ball([x, y, z], [r, r, r * 0.86], C.leaf, leafy(C.leaf, i > 4 ? 0.06 : -0.1)))],
    // A low hedge, cut straight
    hedge: () => [box([0, 0, 5.4], [30, 5.6, 5.4], C.leaf, (q, n) => flat(C.leaf, (n[2] > 0.8 ? 0.1 : -0.18) + (noise(q[0] * 1.2 + 90, q[2] * 1.4 + q[1] * 1.2 + 40) - 0.5) * 0.55))],
    // The big fountain: three bowls, and four sea horses in the water around them
    fountain: () => [drum([0, 0, 3.4], 88, 3.4, C.taupe, (q, n) => {
      const d = Math.hypot(q[0], q[1]);
      if (n[2] < 0.8) return flat(C.taupe, Math.floor(Math.atan2(q[1], q[0]) * 14 + 90) % 4 ? 0.02 : -0.2);
      return d > 81 ? flat(C.taupe, d > 86.4 || d < 82.4 ? 0.3 : 0.08) : flat(C.aqua, (smooth(q[0] * 0.12 + 40, q[1] * 0.2 + 40) - 0.5) * 0.7 - 0.05 + (Math.abs(d % 15 - 7) < 0.7 ? 0.22 : 0));
    }), ...[[9, 42, 5, 41], [22, 25, 4, 24], [33, 12, 3, 11]].flatMap(([z, r, h, r0]) => [drum([0, 0, z], r, h, C.taupe, (q, n) => (n[2] > 0.8 ? (Math.hypot(q[0], q[1]) < r0 - 3 ? flat(C.aqua, 0.18 + (noise(q[0] + 90, q[1] + 90) - 0.5) * 0.4) : flat(C.taupe, 0.3)) : flat(C.taupe, Math.floor(Math.atan2(q[1], q[0]) * 12 + 90) % 3 ? 0.05 : -0.18))), ...(z < 30 ? [drum([0, 0, z + h + 3], r * 0.38, 4, C.taupe)] : [])]), tube([0, 0, 34], [0, 0, 42], 2, C.taupe),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, b]) => { const [x, y] = [a * 46, b * 42]; const c = C.teal; return [ball([x, y, 9], [8, 4.4, 4.4], c), tube([x + a * 5, y, 10], [x + a * 9, y + b, 20], 2.6, c), ball([x + a * 11.4, y + b, 21.4], [4.4, 2.2, 2.2], c), tube([x - a * 6, y, 9], [x - a * 12, y - b * 2, 15], 1.8, c)]; })],
    // The general on his horse, green bronze on a stone
    general: () => [box([0, 0, 2], [26, 15, 2], C.concrete), box([0, 0, 14], [19, 9, 11], C.concrete, (q, n) => (n[1] > 0.7 && Math.abs(q[0]) < 11 && Math.abs(q[2]) < 4 ? flat(C.gold, Math.floor(q[2] + 20) % 3 ? -0.35 : 0) : Math.abs(q[2]) > 9 ? flat(C.concrete, 0.2) : undefined)),
      ...[[-10, -3], [-9, 3], [9, 3]].map(([x, y]) => tube([x, y, 25], [x * 0.9, y, 38], 1.5, C.teal)), tube([9, -3, 38], [15, -3, 33], 1.5, C.teal), tube([15, -3, 33], [13, -3, 28], 1.2, C.teal), ball([0, 0, 41], [13, 4.8, 5.4], C.teal), tube([10, 0, 43], [16, 0, 53], 2.8, C.teal), ball([19, 0, 54], [5, 2.2, 2.4], C.teal), tube([-12, 0, 43], [-18, 0, 33], 1.6, C.teal),
      box([-1, 0, 53], [3.4, 4, 6.4], C.teal), ball([-1, 0, 63], [3, 3, 3.2], C.teal), drum([-1, 0, 65.4], 4.4, 0.7, C.teal), ...[-5, 5].map((y) => tube([-1, y, 48], [3, y, 39], 1.5, C.teal)), tube([0, 4, 57], [6, 6, 64], 1.3, C.teal), tube([6, 6, 62], [10, 8, 82], 0.7, C.steel, () => flat(C.steel, 0.5))],
    lion: () => [box([0, 0, 7], [18, 9, 7], C.concrete, (q) => (Math.abs(q[2]) > 5.6 ? flat(C.concrete, 0.2) : undefined)), ball([-3, 0, 25], [12, 4.8, 5.4], C.teal), ...[[-11, -3], [-10, 3], [7, -3], [9, 3]].map(([x, y]) => tube([x, y, 14], [x * 0.9, y, 25], 1.9, C.teal)), ball([9, 0, 29], [6.4, 6.2, 7], C.teal, leafy(C.teal, -0.1)), ball([13.4, 0, 31], [4, 3.6, 3.8], C.teal), ball([16.6, 0, 29.8], [2, 2, 1.7], C.teal), tube([-14, 0, 26], [-20, 0, 20], 1, C.teal), ball([-20, 0, 19], [1.7, 1.7, 2.2], C.teal)],
    speaker: () => [...[-13, 13].map((x) => box([x, 0, 30], [1.2, 1.2, 30], C.steel)), ...[0, 1, 2, 3].map((k) => box([0, 1, 12 + k * 14.4], [12, 7, 6.8], C.black, (q, n) => {
      if (n[1] < 0.7) return undefined;
      const d = Math.hypot(Math.abs(q[0]) - 5.6, q[2]); return d < 4.8 ? flat(C.gray, d < 1.6 ? 0.2 : d > 4 ? 0 : -0.45) : flat(C.black, 0.12);
    }))],
    tent: () => [box([0, -2, 6], [25, 7, 6], C.cream, (q, n) => (n[2] > 0.8 ? flat(Math.floor((q[0] + 60) / 6) % 3 ? C.cream : C.orange, 0.05) : Math.abs(q[2]) < 3 && Math.floor((q[0] + 60) / 8) % 2 ? flat(C.puffer, 0) : undefined)), ...[-27, 27].flatMap((x) => [-11, 11].map((y) => tube([x, y, 0], [x, y, 32], 0.9, C.steel))),
      block([0, 0, 33], 40, [[0, 1, 1.15, 10.4], [0, -1, 1.15, 10.4], [1, 0, 1.15, 21], [-1, 0, 1.15, 21], [0, 0, -1, 1], [1, 0, 0, 30], [-1, 0, 0, 30], [0, 1, 0, 14], [0, -1, 0, 14]], C.white, (q) => flat(Math.floor((q[0] + 88) / 8) % 2 ? C.puffer : C.white, 0))],
    toilet: () => [box([0, 0, 17], [8, 8, 17], C.denim, (q, n) => (n[1] > 0.7 ? (Math.abs(q[0]) > 6.4 || q[2] > 14 ? flat(C.denim, -0.2) : q[2] > 8 && q[2] < 11 && Math.abs(q[0]) < 4 ? flat(C.black, Math.floor(q[2] + 20) % 2 ? 0 : 0.2) : Math.hypot(q[0] - 4.4, q[2]) < 1 ? flat(C.puffer, 0.3) : flat(C.denim, 0.12)) : undefined)), box([0, 0, 35], [9, 9, 1.4], C.white, () => flat(C.white, -0.1))],
  });
  const FONT_POLICE = (q) => {
    let at = Math.floor(q[0] + 10.5); const j = Math.floor((3.5 - q[2]) / 1.35);
    for (const sign of 'POLICE') { const rows = FONT[sign]; if (at < rows[0].length + 1) return at >= 0 && rows[j]?.[at] === '1'; at -= rows[0].length + 1; }
    return false;
  };
  /*
    The white SUV of the perk, after the first Audi Q7, its front is on the +x side. Flat blocks can not have its curves,
    so it is a solid given by its outline: how high it is along its length, and how wide it is at each height.
  */
  const Q7 = {
    top: [[-42, 9], [-41.4, 19.5], [-38.4, 22.4], [-33.4, 29.4], [-27, 30.6], [-14, 31.4], [-4, 31], [3, 29.6], [18.4, 21.6], [27, 20.9], [35, 19.3], [39.6, 17.4], [41.4, 14.4], [42, 9]],
    wide: [[3.6, 14.9], [6, 16.1], [10, 16.6], [15, 16.7], [17.6, 16.4], [20.4, 15.5], [21.4, 14.7], [29, 11.4], [32, 10.4]],
    wheels: [25, -24], hub: 7.6, arch: 9, tall: 1.17,
  };
  const along = (line, v) => {
    if (v <= line[0][0]) return line[0][1];
    for (let i = 1; i < line.length; i++) if (v <= line[i][0]) { const [a, b] = [line[i - 1], line[i]]; return mix(a[1], b[1], (v - a[0]) / (b[0] - a[0])); }
    return line[line.length - 1][1];
  };
  // Below zero inside of the body
  function bodywork(x, y, z) {
    const beside = Math.abs(y); const real = z; z /= Q7.tall;          // the outline is lower than the car
    const corner = x > 30 ? ((x - 30) / 12) ** 2 * 4.6 : x < -33 ? ((-33 - x) / 9) ** 2 * 2.8 : 0;
    let flare = 0;
    for (const w of Q7.wheels) { const d = Math.hypot(x - w, real - Q7.hub); if (d < 12.6) flare = Math.max(flare, 0.8 * ease((12.6 - d) / 3)); }
    const roof = z - along(Q7.top, x) + (beside / 16) ** 2 * (x > 18 ? 2.4 : 1.1);
    let out = Math.max(roof * 0.75, beside - along(Q7.wide, z) + corner - flare, 3.6 - z, x - 42 + (z < 6 ? 6 - z : 0) * 0.5, -42 - x);
    for (const w of Q7.wheels) out = Math.max(out, Math.min(Q7.arch - Math.hypot(x - w, real - Q7.hub), beside - 10));
    return out;
  }
  function march(o, d) {
    let t = -1e9; let end = 1e9;
    for (const [k, lo, hi] of [[0, -42.5, 42.5], [1, -18, 18], [2, 3, 37.5]]) {
      if (Math.abs(d[k]) < 1e-9) { if (o[k] < lo || o[k] > hi) return null; continue; }
      const a = (lo - o[k]) / d[k]; const b = (hi - o[k]) / d[k];
      t = Math.max(t, Math.min(a, b)); end = Math.min(end, Math.max(a, b));
    }
    const at = (s) => bodywork(o[0] + d[0] * s, o[1] + d[1] * s, o[2] + d[2] * s);
    for (; t < end; ) {
      const v = at(t);
      if (v < 0.03) {
        const p = o.map((w, i) => w + d[i] * t); const e = 0.35;
        return [t, unit([0, 1, 2].map((i) => { const a = [...p]; const b = [...p]; a[i] += e; b[i] -= e; return bodywork(...a) - bodywork(...b); }))];
      }
      t += Math.max(0.12, v * 0.6);
    }
    return null;
  }
  function suv() {
    const P = C.pearl;
    const paint = (q, n) => {
      const [x, y] = q; const z = q[2] / Q7.tall; const beside = Math.abs(y);
      // Inside of the arches and under the doors
      if (Q7.wheels.some((w) => Math.hypot(x - w, q[2] - Q7.hub) < Q7.arch + 0.25) && beside < 16.2) return flat(C.black, -0.6);
      if (z < 5) return flat(C.steel, -0.1);
      const nose = x > 33 && n[0] > 0.35 && z < 18.2; const tail = x < -36 && n[0] < -0.35;
      if (nose) {
        // The big single frame with the rings, narrower at the bottom
        const half = 5.2 + (z - 6) * 0.17;
        if (z > 6.2 && z < 17.6 && beside < half + 0.8) {
          if (beside > half || z > 16.8 || z < 7) return flat(C.steel, 0.55);
          if ([-3, -1, 1, 3].some((k) => Math.abs(Math.hypot(y - k, (z - 14.2) * 0.85) - 1.2) < 0.36)) return flat(C.pearl, 0.1);
          if (z > 8.4 && z < 10.8 && beside < 3.4) return flat(C.steel, 0.1);
          return flat(C.black, Math.floor(z * 1.1) % 2 ? -0.1 : -0.45);
        }
        // Headlights go up to the sides, with the orange corner
        if (beside > 7.4 && z > 13.4 + (beside - 7.4) * 0.1 && z < 16 + (beside - 7.4) * 0.16) return beside > 14.4 ? flat(C.orange, 0.15) : Math.hypot(beside - 9.6, z - 14.9) < 0.9 || Math.hypot(beside - 12, z - 15.1) < 0.8 ? flat(C.white, 0.5) : flat(C.steel, 0.12);
        if (beside > 7.6 && beside < 14.4 && z > 6.4 && z < 10.2) return flat(C.black, z > 8 && z < 8.8 ? 0.35 : -0.3);
      }
      if (x > 34.6 && x < 37 && Math.abs(n[1]) > 0.5 && z > 14.2 && z < 17.2) return flat(C.orange, 0.1);
      if (tail) {
        if (z > 22 && z < 28.6 && beside < 11.6 - (z - 22) * 0.3) return flat(C.lens, (y + z + 40) % 11 < 2.5 ? 0.2 : -0.15);
        if (z > 14.6 && z < 19.4 && beside > 6.6) return flat(C.puffer, z > 16.4 && z < 17.4 ? 0.35 : 0);
        if ([-2.7, -0.9, 0.9, 2.7].some((k) => Math.abs(Math.hypot(y - k, z - 18) - 1.3) < 0.4)) return flat(C.steel, 0.2);
        if (z > 11 && z < 13.8 && beside < 4.4) return flat(C.steel, 0.45);
        if (z < 7.4) return flat(C.steel);
      }
      if (z > 21.2) {
        const slope = 18.4 - (z - 21.6) * 1.93;           // the line of the windshield
        if (n[0] > 0.3 && x > 2 && x < 19.5) return beside > 13.7 - (z - 21) * 0.33 ? flat(P) : flat(C.lens, (y * 0.8 + z * 1.6 + 60) % 15 < 3 ? 0.3 : -0.12);
        if (Math.abs(n[1]) > 0.5) {
          const front = slope - 2.2; const back = -36.4 + (z - 21.6) * 1.0; const up = 28.7 - Math.max(0, -14 - x) * 0.055;
          if (x < front && x > back && z > 21.8 && z < up) return Math.abs(x + 3.6) < 0.45 || Math.abs(x + 20.6) < 0.45 ? flat(C.black, 0.1) : flat(C.lens, (x + z * 1.4 + 70) % 17 < 3 ? 0.16 : -0.2);
          if (x < front + 1.4 && x > back - 1.2 && z < up + 0.9) return flat(C.steel, 0.35);                                               // chrome around the windows
          return flat(P);
        }
        if (n[2] > 0.8 && beside < 7.8 && x < -1 && x > -27) return Math.abs(x + 11) < 0.7 ? flat(C.steel, -0.1) : flat(C.lens, (x - y + 60) % 19 < 3 ? -0.05 : -0.25);
        return flat(P);
      }
      if (Math.abs(n[1]) > 0.6) {
        if (z < 6.6) return flat(P, -0.45);
        if ([12.6, -3.8, -19.6].some((k) => Math.abs(x - k + (k < -10 && z < 16 ? (16 - z) * -0.25 : 0)) < 0.35) && z > 7) return flat(P, -0.42);
        if (z > 16.1 && z < 17 && (Math.abs(x + 0.8) < 1.9 || Math.abs(x + 16.4) < 1.9)) return flat(C.steel, 0.3);
        if (Math.abs(z - 18.2) < 0.4) return flat(P, 0.12);
        return flat(P, z < 9.6 ? -0.22 : z < 17.8 ? -0.07 : 0);
      }
      // Two edges on the hood
      if (n[2] > 0.7 && x > 18 && Math.abs(beside - 8.6 - (x - 18) * -0.06) < 0.45) return flat(P, -0.2);
      return flat(P);
    };
    const parts = [{ kind: 'solid', p: [0, 0, 0], R: 58, c: P, tex: paint }];
    for (const s of [1, -1]) {
      parts.push(tube([-29, s * 10.2, 34.8], [-2, s * 10.2, 35.6], 0.7, C.steel, () => flat(C.steel, 0.35)));
      parts.push(ball([11.4, s * 18, 25.4], [2, 2.5, 2.1], P), tube([11.4, s * 14.5, 24], [11.4, s * 17, 24.6], 0.7, C.black));
      for (const x of Q7.wheels) {
        parts.push(drum([x, s * 14.2, Q7.hub], 7.6, 2.3, C.black, (q, n) => {
          if (Math.abs(n[1]) < 0.7) return flat(C.black, -0.2);
          const d = Math.hypot(q[0], q[2]); const a = ((Math.atan2(q[2], q[0]) + TAU * 1.25) / TAU * 5) % 1;
          if (d > 6) return flat(C.black, -0.1);
          return d > 5.4 || d < 1.4 || Math.abs(a - 0.5) < 0.2 ? flat(C.white, d < 0.7 ? -0.5 : -0.05) : flat(C.black, -0.4);
        }, 1));
      }
    }
    return parts;
  }
  const CAR = { w: 112, h: 106, ox: 56, oy: 70 };
  const carPicture = (angle) => { const a = side(angle, 24); return once(`suv/${a}`, () => render(suv(), { ...CAR, yaw: a / 24 * TAU })); };

  // What stands on the card of a perk
  function perkPicture(kind, other) {
    return once(`perk/${kind}/${other}`, () => {
      const card = (parts, more) => render(parts, { w: 72, h: 50, ox: 36, oy: 42, dither: true, tilt: 0.25, ...more });
      const face = (look, scale) => card(person(look, { fine: true }), { oy: 25 + 26 * scale, scale, yaw: Math.PI / 2 - 0.3, tilt: 0.12 });
      if (kind === 'health') {
        const parts = [ball([0, -4, 12], [4, 5, 5], C.potion), ball([0, 4, 12], [4, 5, 5], C.potion)];
        for (let i = 0; i < 9; i++) parts.push(ball([0, 0, 10.4 - i], [3.8 - i * 0.25, 8.2 - i * 0.92, 2.4], C.potion));
        return card([...parts, box([4.4, 0, 9.4], [0.6, 3.4, 1], C.white, () => flat(C.white, 0.3)), box([4.4, 0, 9.4], [0.6, 1, 3.4], C.white, () => flat(C.white, 0.3))], { yaw: Math.PI / 2, scale: 2.2 });
      }
      const moved = (parts, by) => parts.map((part) => { const copy = { ...part }; for (const key of ['p', 'a', 'b']) if (copy[key]) copy[key] = copy[key].map((v, i) => v + by[i]); return copy; });
      if (kind === 'heal') return card(MODELS.potion(), { yaw: 0, scale: 2.4, oy: 47 });
      if (kind === 'nuke') return card(MODELS.nuke(), { yaw: Math.PI / 2, scale: 2.2, oy: 46 });
      if (kind === 'almost') return card(['lean', 'pill', 'joint'].flatMap((drug, i) => moved(MODELS[drug](), [i ? 3 : -3, [0, -7, 8][i], i ? 0 : 1])), { yaw: Math.PI / 2, scale: 1.9, oy: 44 });
      if (kind === 'levelup') return card([box([0, 0, 5], [1.6, 2.6, 5], C.green, () => flat(C.green, 0.35)), ...Array.from({ length: 8 }, (_, i) => box([0, 0, 10.5 + i], [1.6, 7.6 - i, 0.6], C.green, () => flat(C.green, 0.45)))], { yaw: Math.PI / 2, scale: 2.2, oy: 46 });
      if (WEAPONS[kind] && kind !== 'minigun') return card(TWO[kind] ? [...weapon(TWO[kind], [-1, -2, 9.6]), ...weapon(TWO[kind], [-4, 2, 4])] : weapon(kind, [{ shotgun: -5, spas: -4, ar15: -4 }[kind] || -3, 0, 7]), { scale: TWO[kind] ? 2.2 : 2.3, oy: 42 });
      if (kind === 'ammo') return card([...weapon('glock', [-1, -2, 9.6]), ...weapon('glock', [-4, 2, 4])], { scale: 3.2, oy: 47 });
      if (kind === 'boom') return card([...[-1, 0, 1].flatMap((k) => [drum([0, k * 5.4, 5], 2, 5, C.gold), ball([0, k * 5.4, 10], [2, 2, 4.6], k ? C.rust : C.puffer, () => flat(k ? C.rust : C.puffer, 0.15)), ball([0, k * 5.4, 16.6 + (k ? 0 : 1)], [1.6, 1.7, 2.8], C.orange, () => flat(C.orange, 0.4))])], { yaw: Math.PI / 2, scale: 2.1 });
      if (kind === 'vampire') return card([ball([0, 0, 6.4], [5, 6, 6], C.potion, (q) => flat(C.potion, -0.12)), ...[0, 1, 2, 3, 4].map((i) => ball([0, 0, 10 + i * 1.9], [3.6 - i * 0.6, 4.6 - i * 0.9, 2.4], C.potion, () => flat(C.potion, -0.12))), ...[-1, 1].map((k) => tube([5, k * 2.4, 8.4], [5.6, k * 2.1, 4], 1, C.white, () => flat(C.white, 0.3)))], { yaw: Math.PI / 2, scale: 2.2 });
      if (kind === 'minigun') return card(weapon('minigun', [-6, 0, 7]), { scale: 2.7, yaw: 0.25, oy: 46 });
      if (kind === 'audi') return card(suv(), { w: 92, h: 60, ox: 46, oy: 46, scale: 1, yaw: 0.62, tilt: 0.26, dither: false });
      if (kind === 'baller') {
        // A basketball
        return card([ball([0, 0, 8], [8, 8, 8], C.orange, (q) => (Math.abs(q[1]) < 0.45 || Math.abs(q[2]) < 0.45 || Math.abs(Math.hypot(q[1] - 9, q[2]) - 6.4) < 0.45 || Math.abs(Math.hypot(q[1] + 9, q[2]) - 6.4) < 0.45 ? flat(C.black) : flat(C.orange, (noise(q[1] * 3 + 40, q[2] * 3 + 40) - 0.5) * 0.12 - 0.08)))], { yaw: Math.PI / 2 - 0.35, lean: 0.35, scale: 2.5, oy: 44 });
      }
      if (kind === 'armor') return card(MODELS.armor(), { yaw: Math.PI / 2 - 0.3, scale: 2.3, oy: 45 });
      if (kind === 'darker') {
        // A moon almost covered by the night, only its edge is lit
        return card([ball([0, 0, 9], [8, 8, 8], C.navy, (q) => {
          if (Math.hypot(q[1] + 3.2, q[2] - 1.6) > 7) return flat(C.cream, 0.3);
          const hole = Math.hypot(q[1] + 2.4, q[2] - 2.6) < 1.7 || Math.hypot(q[1] - 1.8, q[2] + 2) < 1.2 || Math.hypot(q[1] + 3.4, q[2] + 3) < 0.9;
          return flat(C.navy, hole ? -0.45 : -0.15);
        }), ...[[-10.5, 14], [10.8, 15], [-11, 4.5]].map(([y, z]) => ball([0, y, z], [0.7, 0.7, 0.7], C.white, () => flat(C.white, 0.5)))], { yaw: Math.PI / 2, scale: 2.4, oy: 46 });
      }
      if (kind === 'force') {
        // White low shoes, fresh from the box
        const shoe = (x, y) => [
          block([x, y, 1.6], 12, [[1, 0, 0.3, 8.6], [-1, 0, 0, 7.2], [0, 1, 0, 3.1], [0, -1, 0, 3.1], [0, 0, 1, 1.6], [0, 0, -1, 1.6]], C.pearl, (q) => flat(C.pearl, Math.abs(q[2] - 0.5) < 0.35 ? -0.3 : 0.1)),
          ball([x + 4.2, y, 3.8], [4.3, 2.9, 2.6], C.pearl, (q, n) => (n[2] > 0.75 && Math.abs(q[1]) < 1.6 && Math.floor(q[0] * 1.1 + 20) % 2 ? flat(C.pearl, -0.35) : undefined)),
          block([x - 1.4, y, 5.4], 12, [[1, 0, 0.9, 5], [-1, 0, 0, 5.6], [0, 1, 0.12, 2.8], [0, -1, 0.12, 2.8], [0, 0, 1, 3], [0, 0, -1, 3]], C.pearl, (q, n) => (n[2] > 0.8 ? flat(C.gray) : n[0] > 0.4 && Math.abs(q[1]) < 1.7 ? flat(C.pearl, Math.floor(q[2] * 1.2 + 9) % 2 ? 0.1 : -0.4) : Math.abs(n[1]) > 0.6 && (Math.abs(q[0] - 1.6 + q[2] * 0.6) < 0.35 || Math.abs(q[0] + 3.4) < 0.35) ? flat(C.pearl, -0.3) : undefined)),
        ];
        return card([...shoe(-3, -5), ...shoe(2, 4)], { yaw: 0.3, scale: 2.5, oy: 40, tilt: 0.36, dither: false });
      }
      if (kind === 'back') {
        // A skull with a halo
        return card([ball([0, 0, 9.4], [5.4, 5.6, 5.4], C.cream, (q) => {
          const beside = Math.abs(q[1]);
          if (q[0] > 1.6 && Math.hypot(beside - 2.3, q[2] + 0.5) < 1.55) return Math.hypot(beside - 2.3, q[2] + 0.5) < 0.6 ? flat(C.green, 0.5) : flat(C.black, -0.2);
          if (q[0] > 2 && beside < 0.8 - (q[2] + 2.4) * 0.5 && q[2] < -1.6 && q[2] > -3.2) return flat(C.black);
          return flat(C.cream, 0.12);
        }), box([1.6, 0, 3.9], [2.8, 2.9, 1.9], C.cream, (q, n) => (n[0] > 0.6 ? flat(C.cream, Math.abs(q[2] - 0.2) < 0.3 || Math.floor(q[1] + 10.5) % 2 && Math.abs(q[1] * 2 % 2) < 0.7 ? -0.6 : 0.1) : undefined)),
        ...Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU; const b = (i + 1) / 16 * TAU; return tube([Math.cos(a) * 4.6, Math.sin(a) * 4.6, 17.4], [Math.cos(b) * 4.6, Math.sin(b) * 4.6, 17.4], 0.55, C.gold, () => flat(C.gold, 0.35)); })], { yaw: Math.PI / 2 - 0.25, scale: 2.2, oy: 46 });
      }
      if (kind === 'dealer') {
        // Somebody in a hood, nobody can see who. One hand offers a cup, the other one a bottle of pills.
        const cup = [0, 1, 2, 3].map((k) => drum([11.6, 1.4, 17.2 + k * 1.3], 1.5 + k * 0.14, 0.75, C.white, () => flat(k === 1 || k === 2 ? C.plum : C.white, k === 1 || k === 2 ? 0.45 : 0.2)));
        const bottle = [drum([6.4, -4.4, 19.4], 1.4, 1.7, C.orange, () => flat(C.orange, 0.1)), drum([6.4, -4.4, 21.8], 1.6, 0.7, C.white, () => flat(C.white, 0.3))];
        return card([...person({ skin: C.black, unknown: true, top: C.gray, hood: C.gray, pants: C.black, shoes: C.black, long: true }, { punch: 1, fine: true }), ...cup, ...bottle], { yaw: Math.PI / 2 - 0.75, scale: 1.9, ox: 28, oy: 63, tilt: 0.12 });
      }
      if (kind === 'hitman') {
        // Two guns crossed, with a red sight over them
        const one = card(weapon('glock', [-2, 0, -1]), { scale: 4, fall: 0.62, oy: 34, ox: 25 }); const both = sheet(72, 50); const ink = both.getContext('2d');
        ink.drawImage(one, 0, 0); ink.save(); ink.translate(72, 0); ink.scale(-1, 1); ink.drawImage(one, 0, 0); ink.restore();
        for (let y = -20; y <= 20; y++) for (let x = -20; x <= 20; x++) { const d = Math.hypot(x, y); if ((d > 10.4 && d < 12.4) || (d > 7 && d < 16 && (Math.abs(x) < 1 || Math.abs(y) < 1)) || d < 1.5) { ink.fillStyle = '#ff4a55'; ink.fillRect(36 + x, 21 + y, 1, 1); } }
        return both;
      }
      if (kind === 'feds') {
        // A police badge full of bullet holes
        const holes = [[-4.4, 5.6], [4.2, -4]];
        return card([box([0, 0, 10], [1.2, 9, 10], C.gold, (q, n) => {
          const y = q[1]; const z = q[2]; const side = z > 6 ? 7.6 - (z - 6) * 0.5 + Math.abs(Math.sin(y * 0.42)) : z > -1 ? 7.6 : 7.6 * Math.sqrt(Math.max(0, 1 - ((z + 1) / 9) ** 2));
          if (Math.abs(y) > side || z > 8.4 + Math.cos(y * 0.8) * 0.9) return null;
          if (n[0] < 0.5) return flat(C.gold, -0.3);
          for (const [a, b] of holes) { const d = Math.hypot(y - a, z - b); if (d < 1.25) return flat(C.black, -0.2); if (d < 2) return flat(C.steel, 0.75); const at1 = Math.atan2(z - b, y - a); if (d < 3.6 && Math.abs(Math.sin(at1 * 2.5 + a)) < 0.16) return flat(C.wood, -0.3); }
          if (Math.abs(y) > side - 1) return flat(C.gold, -0.25);
          const far = Math.hypot(y, z - 0.6); const star = Math.atan2(y, z - 0.6); const ray = Math.abs((((star / TAU * 5) % 1) + 1.5) % 1 - 0.5) * 2;
          if (far < 2.4 + ray * 3.2) return flat(C.navy, 0.35);
          return flat(C.gold, 0.1 + z * 0.02);
        })], { yaw: Math.PI / 2 - 0.12, scale: 2.1, oy: 46 });
      }
      if (kind === 'geeked') {
        // Two wide open eyes
        return card([-1, 1].map((k) => ball([0, k * 5.4, 9], [4.6, 4.9, 5.6], C.white, (q) => {
          const d = Math.hypot(q[1] + k * 0.6, q[2]); const a = Math.atan2(q[2], q[1]);
          if (q[0] < 0) return undefined;
          if (d < 0.9) return flat(C.white, 0.5);
          if (d < 3) return Math.floor((a / TAU + d * 0.32 + 4) * 3) % 2 ? flat(C.plum, 0.2) : flat(C.teal, 0.35);
          return d > 3.7 && Math.abs(Math.sin(a * 5 + d)) < 0.2 ? flat(C.puffer, 0.1) : flat(C.white, 0.1);
        })), { yaw: Math.PI / 2, scale: 2.7, oy: 47 });
      }
      if (kind === 'strapped') return card([...weapon('glock', [-3, 0, 9]), box([-3, 0, 3.4], [0.8, 0.6, 4.4], C.black), ...[0, 1, 2, 3, 4].flatMap((i) => [drum([4 + i * 2.4 - 3, -3, 2.6], 0.95, 2.6, C.gold), ball([4 + i * 2.4 - 3, -3, 5.4], [0.9, 0.9, 1.9], C.rust)])], { yaw: 0.25, scale: 3.2, oy: 47 });
      if (kind === 'glo') return face(OUTFITS[other], 3);
      const canvas = face(POLICE[0], 3); const ink = canvas.getContext('2d');
      for (let i = -19; i <= 19; i++) for (const k of [-1, 1]) { ink.fillStyle = '#0a0912'; ink.fillRect(34 + i, 22 + i * k, 6, 5); }
      for (let i = -18; i <= 18; i++) for (const k of [-1, 1]) { ink.fillStyle = i < 0 ? '#ff4a55' : '#d1243a'; ink.fillRect(35 + i, 23 + i * k, 4, 3); }
      return canvas;
    });
  }

  // [model, x, y, turned by quarters, width and depth on the ground]
  const wrecks = [
    [C.cream, { seed: 1 }], [C.teal, { seed: 2, flatTires: true }], [C.burnt, { seed: 3, burnt: true }], [C.plum, { seed: 6, flatTires: true }], [C.gray, { seed: 5 }],
  ];
  const wreckAt = (i, x, y, q = 0) => ({ key: `wreck${i}`, make: () => wreck(...wrecks[i]), x, y, q, hw: 35, hd: 14, z: 60 });
  const thing = (key, x, y, hw, hd, q = 0) => ({ key, make: MODELS[key], x, y, q, hw, hd });
  const cars = [[C.gold, { taxi: true }], [C.navy], [C.puffer], [C.pearl], [C.black], [C.plum], [C.teal]];
  const carAt = (i, x, y, q = 0) => ({ key: `car${i}`, make: () => wreck(cars[i][0], { clean: true, ...cars[i][1] }), x, y, q, hw: 35, hd: 14, z: 60 });
  const copAt = (x, y, q = 0, burnt = false) => ({ key: burnt ? 'copburnt' : 'cop', make: () => wreck(burnt ? C.burnt : C.black, { police: true, clean: !burnt, burnt, seed: 4 }), x, y, q, hw: 35, hd: 14, z: 60, ...(burnt ? { flames: q % 2 ? [[0, 34, 1.5], [-3, 18, 1.2], [4, 8, 1]] : [[-20, 20, 1.2], [-3, 24, 1.7], [18, 14, 1.3]] } : {}) });
  const boxAt = (key, x, y, q = 0) => ({ key, make: MODELS[key], x, y, q, hw: 42, hd: 14, tall: key.startsWith('boxes') ? 72 : 40 });
  const OBLOCK = [
    // On the road and at its curbs
    wreckAt(0, 196, 226), wreckAt(2, 478, 262, 2), wreckAt(1, 668, 318, 2), wreckAt(3, 930, 226), wreckAt(4, 330, 320),
    thing('barrier', 792, 262, 22, 7), thing('barrier', 60, 290, 22, 7, 1), thing('barrier', 1046, 296, 22, 7),
    thing('barrel', 560, 236, 6, 6), thing('hydrant', 420, 194, 3.4, 3.4), thing('hydrant', 850, 346, 3.4, 3.4),
    // Sidewalks
    thing('dumpster', 296, 168, 21, 12), thing('dumpster', 700, 166, 21, 12, 2), thing('can', 92, 176, 5.5, 5.5), thing('canopen', 452, 170, 5.5, 5.5), thing('bags', 474, 168, 10, 6), thing('can', 866, 172, 5.5, 5.5), thing('bags', 1010, 170, 10, 6),
    thing('can', 226, 366, 5.5, 5.5), thing('couch', 560, 372, 18, 9), thing('bags', 612, 374, 10, 6), thing('canopen', 980, 366, 5.5, 5.5),
    // Yard and parking lot
    thing('dumpster', 520, 470, 21, 12, 1), thing('barrel', 446, 560, 6, 6), thing('couch', 82, 440, 18, 9), thing('bags', 60, 690, 10, 6),
    thing('hoop', 260, 436, 2.4, 2.4), thing('hoop', 260, 668, 2.4, 2.4, 2),
    wreckAt(2, 742, 500, 1), wreckAt(0, 836, 610, 3), wreckAt(3, 1000, 480, 1), wreckAt(1, 960, 664), thing('barrier', 664, 596, 22, 7, 1), thing('dumpster', 1060, 580, 21, 12, 1),
    thing('barrel', 900, 520, 6, 6), thing('can', 640, 690, 5.5, 5.5), thing('bags', 780, 690, 10, 6),
    thing('tree', 470, 660, 3, 3), thing('tree', 566, 590, 3, 3), thing('tree', 60, 560, 3, 3), thing('tree', 596, 440, 3, 3),
    thing('lamp', 130, 198, 2, 2), thing('lamp', 390, 198, 2, 2), thing('lamp', 610, 198, 2, 2), thing('lamp', 880, 198, 2, 2), thing('lamp', 1070, 198, 2, 2),
    thing('lamp', 440, 420, 2, 2), thing('lamp', 640, 510, 2, 2), thing('lamp', 1090, 450, 2, 2), thing('lamp', 120, 520, 2, 2), thing('lamp', 900, 420, 2, 2),
  ];
  const DOWNTOWN = [
    // The avenue in front of the theatre
    carAt(0, 176, 224), carAt(1, 372, 224, 2), carAt(4, 742, 224), carAt(0, 936, 224, 2), carAt(2, 262, 318, 2), carAt(5, 800, 318), carAt(3, 1010, 318, 2),
    thing('barrier', 60, 270, 22, 7), thing('cone', 22, 262, 3, 3), thing('cone', 98, 262, 3, 3), thing('barrier', 1066, 262, 22, 7), thing('cone', 1030, 256, 3, 3),
    // Sidewalks
    thing('lamp', 60, 198, 2, 2), thing('lamp', 330, 198, 2, 2), thing('lamp', 790, 198, 2, 2), thing('lamp', 1050, 198, 2, 2),
    thing('signal', 456, 198, 2, 2), thing('signal', 664, 198, 2, 2), thing('signal', 456, 346, 2, 2), thing('signal', 664, 346, 2, 2),
    thing('dumpster', 232, 168, 21, 12), thing('vending', 130, 164, 8, 5), thing('planter', 482, 168, 9, 9), thing('planter', 640, 168, 9, 9), thing('can', 420, 172, 5.5, 5.5), thing('news', 712, 170, 13, 4), thing('bags', 890, 170, 10, 6), thing('vending', 994, 164, 8, 5), thing('hydrant', 566, 196, 3.4, 3.4), thing('canopen', 1094, 174, 5.5, 5.5),
    thing('bench', 96, 362, 13, 5), thing('planter', 150, 362, 9, 9), thing('news', 214, 362, 13, 4), thing('can', 330, 362, 5.5, 5.5), thing('planter', 392, 362, 9, 9), thing('hotdog', 730, 362, 14, 8), thing('can', 768, 366, 5.5, 5.5), thing('bench', 872, 362, 13, 5), thing('planter', 930, 362, 9, 9), thing('hydrant', 1000, 346, 3.4, 3.4), thing('planter', 1078, 362, 9, 9),
    // Under the train
    ...[440, 540, 640].map((y) => ({ key: 'track', make: MODELS.track, x: 560, y, q: 0, hw: 80, hd: 4, feet: [-74, 74], tall: 0 })),
    // Neon away from the houses
    thing('neonport', 214, 396, 34, 3), thing('neonwash', 1040, 398, 40, 3), thing('neonpark', 850, 398, 38, 3), thing('neonbbq', 350, 396, 20, 3),
    thing('lamp', 446, 470, 2, 2), thing('lamp', 672, 520, 2, 2), thing('lamp', 446, 590, 2, 2), thing('lamp', 672, 628, 2, 2),
    // Container yard
    boxAt('box1', 78, 450), boxAt('box2', 212, 446), boxAt('box3', 346, 470, 1), boxAt('boxes1', 90, 552), boxAt('box5', 236, 546), boxAt('box4', 146, 652), boxAt('boxes2', 290, 660), boxAt('box1', 400, 610, 1),
    thing('barrel', 150, 498, 6, 6), thing('barrel', 340, 588, 6, 6), thing('bags', 60, 604, 10, 6), thing('cone', 296, 498, 3, 3), thing('cone', 412, 430, 3, 3), thing('dumpster', 40, 690, 21, 12), thing('lamp', 24, 486, 2, 2), thing('lamp', 300, 600, 2, 2), thing('lamp', 424, 690, 2, 2),
    // Parking lot
    thing('parksign', 684, 420, 3, 3), carAt(6, 724, 474, 1), carAt(3, 820, 474, 3), carAt(2, 868, 474, 1), carAt(1, 1012, 474, 3), carAt(4, 772, 650, 1), carAt(5, 916, 650, 3), carAt(0, 1060, 650, 1),
    thing('barrel', 948, 560, 6, 6), thing('dumpster', 1086, 560, 21, 12, 1), thing('can', 700, 566, 5.5, 5.5), thing('bags', 836, 696, 10, 6), thing('lamp', 796, 560, 2, 2), thing('lamp', 1000, 566, 2, 2), thing('lamp', 684, 690, 2, 2), thing('cone', 962, 474, 3, 3), thing('cone', 724, 640, 3, 3),
  ];
  const ARENA = [
    // North side: the big ball, merch, columns
    thing('bigball', 600, 246, 15, 15), thing('merch', 470, 250, 30, 8), thing('merch', 730, 250, 30, 8), thing('trophy', 420, 314, 8, 6), thing('trophy', 780, 314, 8, 6),
    thing('column', 250, 236, 9, 9), thing('column', 950, 236, 9, 9), thing('popcorn', 160, 236, 10, 8), thing('popcorn', 1040, 236, 10, 8), thing('rope', 90, 172, 20, 3), thing('rope', 990, 172, 20, 3), thing('can', 320, 318, 5.5, 5.5), thing('can', 880, 318, 5.5, 5.5), thing('vending', 366, 146, 8, 5), thing('vending', 834, 146, 8, 5), thing('canopen', 660, 150, 5.5, 5.5),
    // West side: arcade hoops and tables
    thing('shootout', 48, 366, 9, 14), thing('shootout', 74, 366, 9, 14), thing('table', 160, 440, 11, 11), thing('table', 70, 460, 11, 11), thing('column', 124, 520, 9, 9), thing('table', 66, 640, 11, 11), thing('table', 160, 650, 11, 11), thing('vending', 38, 740, 8, 5), thing('bags', 60, 744, 10, 6), thing('bench', 206, 380, 13, 5, 1), thing('bench', 206, 700, 13, 5, 1),
    // East side: merch and more to eat
    thing('merch', 1110, 390, 30, 8), thing('column', 1076, 520, 9, 9), thing('hotdog', 1020, 440, 14, 8), thing('popcorn', 1140, 650, 10, 8), thing('table', 1040, 660, 11, 11), thing('table', 1110, 730, 11, 11), thing('rack', 1130, 456, 14, 4), thing('can', 990, 600, 5.5, 5.5), thing('bench', 994, 380, 13, 5, 1), thing('cone', 1030, 586, 3, 3),
    // The court
    thing('hoop', 412, 536, 2.4, 2.4, 3), thing('hoop', 788, 536, 2.4, 2.4, 1), thing('scorer', 498, 452, 38, 5), thing('scorer', 702, 452, 38, 5), thing('chairs', 496, 632, 34, 5), thing('chairs', 704, 632, 34, 5), thing('rack', 428, 450, 14, 4), thing('rack', 772, 632, 14, 4),
    // South side: the lobby
    thing('column', 330, 866, 9, 9), thing('column', 470, 866, 9, 9), thing('column', 730, 866, 9, 9), thing('column', 870, 866, 9, 9), thing('rope', 440, 800, 20, 3), thing('rope', 500, 800, 20, 3), thing('table', 230, 850, 11, 11), thing('table', 270, 914, 11, 11), thing('table', 970, 850, 11, 11), thing('table', 930, 914, 11, 11), thing('trophy', 400, 936, 8, 6), thing('trophy', 800, 936, 8, 6), thing('merch', 1100, 846, 30, 8), thing('popcorn', 80, 850, 10, 8), thing('planter', 520, 938, 9, 9), thing('planter', 680, 938, 9, 9), thing('can', 700, 786, 5.5, 5.5), thing('canopen', 250, 786, 5.5, 5.5), thing('bags', 820, 790, 10, 6), thing('news', 960, 788, 13, 4),
    ...[120, 160, 200, 560, 600, 640, 1000, 1040, 1080].map((x) => thing('turnstile', x, 946, 3, 9)),
  ];
  // Home is at (560, 640), the field opens to the north and the riot is all over it
  const burning = (one, ...flames) => ({ ...one, flames });
  const tiresAt = (x, y) => burning(thing('tires', x, y, 9, 8), [0, 14, 1.4], [-4, 10, 0.9], [5, 11, 1]);
  const BALLPARK = [
    // Floodlights
    ...[[46, 206], [1074, 206], [268, 566], [852, 566], [414, 700], [706, 700]].map(([x, y]) => thing('flood', x, y, 6, 6)),
    // The police lost the outfield
    copAt(288, 268), copAt(716, 244, 2, true), copAt(884, 352, 1), burning(wreckAt(2, 428, 306, 2), [-16, 20, 1.3], [6, 24, 1.6]), copAt(120, 330, 3, true),
    ...[[196, 214], [250, 214], [520, 300], [604, 286], [822, 214], [660, 352], [966, 270]].map(([x, y]) => thing('sawhorse', x, y, 22, 5)),
    tiresAt(352, 408), tiresAt(778, 420), tiresAt(560, 372), tiresAt(1012, 372),
    ...[[176, 262], [610, 204], [930, 214], [470, 470], [668, 468], [310, 520], [842, 494]].map(([x, y]) => thing('barrel', x, y, 6, 6)),
    // Infield
    thing('screen', 602, 520, 13, 5), thing('bats', 446, 652, 13, 4), thing('bats', 674, 652, 13, 4), thing('balls', 520, 508, 5, 5), thing('cooler', 470, 610, 5, 5), thing('cooler', 650, 610, 5, 5),
    // Along the stands
    thing('dugout', 352, 616, 52, 13), thing('dugout', 768, 616, 52, 13), thing('tarp', 176, 428, 39, 9), thing('cage', 950, 436, 27, 9), thing('balls', 906, 448, 5, 5), thing('bench', 86, 196, 13, 5), thing('bench', 1034, 196, 13, 5),
    thing('seats', 238, 474, 19, 4), thing('seats', 892, 528, 19, 4), thing('seats', 506, 690, 19, 4), thing('seats', 388, 196, 19, 4), thing('seats', 1050, 330, 19, 4, 1),
    thing('hotdog', 640, 682, 14, 8), thing('dumpster', 712, 186, 21, 12), thing('bags', 340, 186, 10, 6), thing('bags', 744, 520, 10, 6), thing('can', 460, 186, 5.5, 5.5), thing('canopen', 396, 546, 5.5, 5.5), thing('canopen', 1010, 210, 5.5, 5.5), thing('barrier', 500, 190, 22, 7), thing('cone', 536, 188, 3, 3), thing('cone', 230, 330, 3, 3), thing('cone', 800, 300, 3, 3),
  ];
  /*
    The front yard: the big fountain is at (700, 600), the stage with its lawn is north of it, a road and the lake are south.
    Almost everything is there twice, left and right of the middle.
  */
  const YARD = { x: 700, y: 600, rx: 88, ry: 56 };
  const twice = (key, x, y, hw, hd, q = 0) => [thing(key, x, y, hw, hd, q), thing(key, 1400 - x, y, hw, hd, q === 1 ? 3 : q)];
  const FRONTYARD = [
    { ...thing('fountain', YARD.x, YARD.y, 1, 1), tall: 40 },
    // In front of the stage
    ...twice('speaker', 536, 190, 13, 7), ...[596, 648, 752, 804].map((x) => thing('sawhorse', x, 190, 22, 5)), ...twice('barrel', 484, 300, 6, 6), thing('cone', 700, 250, 3, 3), thing('cooler', 620, 262, 5, 5), thing('bags', 842, 316, 10, 6), thing('canopen', 566, 330, 5.5, 5.5), thing('couch', 764, 300, 18, 9), copAt(918, 250, 1, true), thing('cone', 890, 292, 3, 3),
    // Festival tents west and east of the lawn
    thing('tent', 240, 250, 27, 10), thing('tent', 1096, 262, 27, 10), thing('tent', 1180, 262, 27, 10), thing('hotdog', 1268, 262, 14, 8), thing('popcorn', 332, 262, 10, 8), ...[1216, 1236, 1256].map((x) => thing('toilet', x, 184, 9, 9)), thing('table', 1120, 336, 11, 11), thing('table', 1206, 344, 11, 11), thing('can', 1010, 256, 5.5, 5.5), thing('bags', 206, 180, 10, 6), thing('vending', 404, 170, 8, 5),
    // The general looks at the city, lions watch both ways in
    thing('general', 132, 400, 20, 11), thing('planter', 82, 430, 9, 9), thing('planter', 184, 430, 9, 9), wreckAt(1, 1276, 424, 2), tiresAt(1214, 446),
    ...[552, 664].flatMap((y) => [thing('lion', 62, y, 18, 9), thing('lion', 1338, y, 18, 9, 2)]),
    // Rose gardens
    ...[458, 648].flatMap((y) => [[-56, 0, 0], [56, 0, 0], [-56, 92, 0], [56, 92, 0], [-92, 46, 1], [92, 46, 1]].flatMap(([dx, dy, q]) => twice('hedge', 352 + dx, y + dy, 30, 6, q))),
    // Around the fountain
    ...twice('bench', 560, 486, 13, 5), ...twice('bench', 560, 722, 13, 5), ...twice('planter', 518, 530, 9, 9), ...twice('planter', 518, 672, 9, 9), thing('hydrant', 622, 742, 3.4, 3.4), thing('can', 804, 742, 5.5, 5.5), thing('barrel', 870, 648, 6, 6),
    // Elms
    ...[[60, 236], [150, 300], [56, 326], [404, 330], [418, 236], [214, 470], [48, 480], [206, 716], [60, 740], [130, 770], [474, 424], [474, 770]].flatMap(([x, y]) => twice('elm', x, y, 3.6, 3.6)).filter((p) => !(p.x > 1180 && p.x < 1260 && p.y < 310) && p.x !== 1186),
    ...[92, 208, 410, 530].flatMap((x) => twice('elm', x, 918, 3.6, 3.6)),
    // The road
    carAt(0, 176, 828), burning(wreckAt(2, 424, 862, 2), [-16, 20, 1.3], [6, 24, 1.6]), copAt(566, 826), copAt(846, 864, 2), carAt(4, 1040, 828), carAt(2, 1242, 864, 2), thing('sawhorse', 660, 866, 22, 5), thing('sawhorse', 754, 824, 22, 5), tiresAt(978, 850), thing('barrier', 300, 842, 22, 7), thing('cone', 262, 830, 3, 3), thing('cone', 1120, 858, 3, 3), ...twice('signal', 640, 788, 2, 2), thing('hydrant', 360, 898, 3.4, 3.4),
    // Along the lake
    ...[150, 470, 590].flatMap((x) => twice('bench', x, 976, 13, 5, 2)), thing('hotdog', 830, 930, 14, 8), thing('news', 580, 908, 13, 4), thing('can', 440, 970, 5.5, 5.5), thing('bags', 990, 972, 10, 6), thing('barrel', 1180, 950, 6, 6),
    ...[[104, 188], [470, 188], [250, 344], [436, 410], [590, 420], [500, 600], [108, 600], [266, 600], [590, 760], [250, 790], [60, 792], [420, 790], [300, 906], [60, 950], [610, 950], [620, 340]].flatMap(([x, y]) => twice('lamp', x, y, 2, 2)),
  ];
  for (const p of FRONTYARD) if (p.key === 'elm') Object.assign(p, { tall: 62, veil: 20 }); else if (p.key === 'tent') p.tall = 44; else if (p.key === 'general') p.tall = 76; else if (p.key === 'speaker') p.tall = 56; else if (p.key === 'lion') p.tall = 26;
  for (const p of BALLPARK) if (p.key === 'dugout') p.tall = 30; else if (p.key === 'cage') p.tall = 34;
  for (const p of ARENA) if (p.key === 'column') p.tall = 58; else if (p.key === 'bigball') p.tall = 50; else if (p.key === 'merch') p.tall = 38;
  // Canvas of the bigger ones: width, height and where the ground is
  const ROOM = { column: [40, 90, 78], bigball: [64, 90, 74], merch: [84, 76, 62], scorer: [90, 50, 34], chairs: [84, 50, 34], shootout: [40, 84, 56], flood: [56, 114, 104], dugout: [116, 64, 44], tarp: [92, 50, 34], cage: [68, 66, 48], sawhorse: [58, 44, 30], elm: [64, 92, 72], hedge: [90, 84, 46], fountain: [184, 160, 88], general: [66, 102, 82], lion: [56, 56, 40], speaker: [40, 76, 62], tent: [72, 66, 46], toilet: [30, 52, 38], copburnt: [96, 86, 54] };
  const TALL = new Set(['lamp', 'hoop', 'tree', 'signal', 'parksign', 'hotdog', 'neonpark', 'neonport', 'neonwash', 'neonbbq']);
  function propPicture(prop) {
    return once(`${prop.key}/${prop.q}`, () => {
      const big = prop.key.startsWith('wreck') || prop.key.startsWith('car') || prop.key.startsWith('cop'); const long1 = prop.key.startsWith('box'); const tall = TALL.has(prop.key);
      const [w, h, oy] = ROOM[prop.key] ? ROOM[prop.key] : prop.key === 'track' ? [170, 104, 94] : long1 ? [100, prop.tall + 74, prop.tall + 40] : big ? [96, 86, 86 * 0.62] : tall ? [prop.key.startsWith('neon') ? 90 : 64, 84, 72] : [64, 60, 60 * 0.62];
      const canvas = render(prop.make(), { w, h, ox: w / 2, oy: ['lamp', 'hoop', 'tree'].includes(prop.key) ? 66 : oy, yaw: prop.q * Math.PI / 2, dither: big || long1 });
      canvas.ox = w / 2; canvas.oy = ['lamp', 'hoop', 'tree'].includes(prop.key) ? 66 : oy;
      return canvas;
    });
  }

  // What nobody can walk or shoot through, as rectangles on the ground
  const WALL = 152;                // the houses end here
  // alleys: gaps between the houses, exits: the ways out at the bottom, start: where the player stands first
  const GROUNDS = [
    { props: OBLOCK, alleys: [[352, 404], [744, 796]], exits: [[296, 376], [712, 792]], start: [420, 296] },
    { props: DOWNTOWN, alleys: [[262, 314], [818, 870]], exits: [[190, 250], [472, 648], [936, 1000]], start: [560, 290] },
    // Corridors around the court, which has a way in from every side. inner: the stands, doors: ways out to the left and to the right
    { props: ARENA, alleys: [[300, 352], [848, 900]], exits: [[120, 200], [560, 640], [1000, 1080]], start: [600, 850], w: 1200, h: 1004, wall: 132, floor: 960, doors: [506, 590],
      inner: [[230, 330, 570, 440], [630, 330, 970, 440], [230, 440, 400, 506], [230, 570, 400, 640], [800, 440, 970, 506], [800, 570, 970, 640], [230, 640, 570, 770], [630, 640, 970, 770]] },
    // Gates in the ivy, doors under the stands on both sides and tunnels through them. The stands go aslant, so they are made of thin steps
    { props: BALLPARK, alleys: [[176, 228], [892, 944]], exits: [[170, 226], [480, 640], [894, 950]], start: [560, 596], doors: [220, 300],
      inner: Array.from({ length: 30 }, (_, i) => 24 + i * 12).flatMap((a) => { const b = Math.min(a + 12, 386); return [[a, Math.min(b, 170)], [Math.max(a, 226), b]].filter(([c, d]) => d > c).flatMap(([c, d]) => { const y = (c + d) / 2 + 330; return [[c, y, d, 716], [1120 - d, y, 1120 - c, 716]]; }); }) },
    // Ways between the trees, doors at both ends of the long walk and piers on the lake. The fountain is round, so it is made of thin steps too
    { props: FRONTYARD, alleys: [[300, 356], [1044, 1100]], exits: [[236, 316], [652, 748], [1084, 1164]], start: [700, 712], w: 1400, h: 1040, floor: 996, doors: [568, 634],
      inner: Array.from({ length: 11 }, (_, i) => { const y = YARD.y - YARD.ry + (i + 0.5) * YARD.ry * 2 / 11; const half = YARD.rx * Math.sqrt(1 - ((y - YARD.y) / YARD.ry) ** 2); return [YARD.x - half, y - YARD.ry / 11, YARD.x + half, y + YARD.ry / 11]; }) },
  ];
  for (const g of GROUNDS) Object.assign(g, { w: g.w || WORLD.w, h: g.h || WORLD.h, wall: g.wall || WALL, floor: g.floor || 716, inner: g.inner || [] });
  // The walls between the gaps from left to right
  const between1 = (gaps, y, h, w1) => [[-80, -80], ...gaps, [w1 + 80, w1 + 80]].slice(1).map(([a], i, all) => { const from = i ? all[i - 1][1] : -80; return { x: from, y, w: a - from, h }; });
  for (const g of GROUNDS) {
    g.solid = [...between1(g.alleys, -60, 60 + g.wall, g.w), ...between1(g.exits, g.floor, 120, g.w), ...g.inner.map(([a, b, c, d]) => ({ x: a, y: b, w: c - a, h: d - b })),
      ...(g.doors ? [[-80, 104], [g.w - 24, 104]].flatMap(([x, w]) => [{ x, y: g.wall, w, h: g.doors[0] - g.wall }, { x, y: g.doors[1], w, h: g.floor - g.doors[1] }]) : []),
      ...g.props.flatMap((p) => { if (p.feet) return p.feet.map((x) => ({ x: p.x + x - 5, y: p.y - 4, w: 10, h: 8 })); const [w, h] = p.q % 2 ? [p.hd, p.hw] : [p.hw, p.hd]; return [{ x: p.x - w, y: p.y - h * SQUASH, w: w * 2, h: h * 2 * SQUASH }]; })];
  }
  // The map that is played now
  let TOP = WALL; let FLOOR = 716;                 // its first and last line of the ground
  let PROPS = OBLOCK; let { alleys: ALLEYS, solid: SOLID } = GROUNDS[0];
  function cross(ax, ay, bx, by, box1, grow = 0) {
    let t0 = 0; let t1 = 1;
    for (const [a, d, lo, hi] of [[ax, bx - ax, box1.x - grow, box1.x + box1.w + grow], [ay, by - ay, box1.y - grow, box1.y + box1.h + grow]]) {
      if (Math.abs(d) < 1e-9) { if (a < lo || a > hi) return -1; continue; }
      const u = (lo - a) / d; const v = (hi - a) / d;
      t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      if (t0 > t1) return -1;
    }
    return t0;
  }
  // How far along the way from a to b the first obstacle is, 1 when there is none
  function free(ax, ay, bx, by, grow = 0) {
    let best = 1;
    for (const s of SOLID) { const t = cross(ax, ay, bx, by, s, grow); if (t >= 0 && t < best) best = t; }
    return best;
  }
  function push(who, r) {
    for (const s of SOLID) {
      const nx = clamp(who.x, s.x, s.x + s.w); const ny = clamp(who.y, s.y, s.y + s.h);
      const dx = who.x - nx; const dy = who.y - ny; const d = Math.hypot(dx, dy);
      if (d >= r) continue;
      if (d > 0.001) { who.x = nx + dx / d * r; who.y = ny + dy / d * r; } else {
        const out = [[who.x - s.x, -1, 0], [s.x + s.w - who.x, 1, 0], [who.y - s.y, 0, -1], [s.y + s.h - who.y, 0, 1]].sort((a, b) => a[0] - b[0])[0];
        who.x += out[1] * (out[0] + r); who.y += out[2] * (out[0] + r);
      }
    }
  }

  /* ---------- The way to the player around the obstacles ---------- */

  const CELL = 14;
  const GRID = { x: -42, y: 0, w: Math.ceil((Math.max(...GROUNDS.map((g) => g.w)) + 84) / CELL), h: Math.ceil((Math.max(...GROUNDS.map((g) => g.h)) + 42) / CELL) };
  const cellOf = (x, y) => clamp(Math.floor((y - GRID.y) / CELL), 0, GRID.h - 1) * GRID.w + clamp(Math.floor((x - GRID.x) / CELL), 0, GRID.w - 1);
  for (const g of GROUNDS) g.blocked = new Uint8Array(GRID.w * GRID.h);
  let { blocked } = GROUNDS[0];
  for (const g of GROUNDS) for (let j = 0; j < GRID.h; j++) {
    for (let i = 0; i < GRID.w; i++) {
      const x = GRID.x + (i + 0.5) * CELL; const y = GRID.y + (j + 0.5) * CELL;
      if (x > g.w + 42 || y > g.h + 42 || g.solid.some((s) => Math.hypot(x - clamp(x, s.x, s.x + s.w), y - clamp(y, s.y, s.y + s.h)) < 6)) g.blocked[j * GRID.w + i] = 1;
    }
  }
  const way = new Float32Array(GRID.w * GRID.h);
  const AROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4], [1, -1, 1.4], [-1, 1, 1.4], [-1, -1, 1.4]];
  function findWays(x, y) {
    way.fill(1e9);
    const start = cellOf(x, y);
    way[start] = 0;
    let edge = [start];
    // Close to a wall his own cell and all cells around it can be closed, so the way also starts from every open cell near him that he sees.
    const ci = start % GRID.w; const cj = (start - ci) / GRID.w;
    for (let v = Math.max(0, cj - 3); v <= Math.min(GRID.h - 1, cj + 3); v++) for (let u = Math.max(0, ci - 3); u <= Math.min(GRID.w - 1, ci + 3); u++) {
      const at = v * GRID.w + u; const px = GRID.x + (u + 0.5) * CELL; const py = GRID.y + (v + 0.5) * CELL;
      if (at !== start && !blocked[at] && free(x, y, px, py, 3) === 1) { way[at] = Math.hypot(px - x, py - y) / CELL; edge.push(at); }
    }
    while (edge.length) {
      const next = [];
      for (const at of edge) {
        const i = at % GRID.w; const j = (at - i) / GRID.w;
        for (const [dx, dy, cost] of AROUND) {
          const u = i + dx; const v = j + dy;
          if (u < 0 || v < 0 || u >= GRID.w || v >= GRID.h) continue;
          const to = v * GRID.w + u;
          if (blocked[to] || (dx && dy && (blocked[at + dx] || blocked[to - dx])) || way[to] <= way[at] + cost) continue;
          way[to] = way[at] + cost;
          next.push(to);
        }
      }
      edge = next;
    }
  }
  function wayFrom(x, y) {
    const at = cellOf(x, y); const i = at % GRID.w; const j = (at - i) / GRID.w;
    let best = 1e9; let to = null;
    for (const [dx, dy] of AROUND) {
      const u = i + dx; const v = j + dy;
      if (u < 0 || v < 0 || u >= GRID.w || v >= GRID.h) continue;
      const k = v * GRID.w + u;
      if (dx && dy && (blocked[at + dx] || blocked[k - dx])) continue;
      if (way[k] < best) { best = way[k]; to = [GRID.x + (u + 0.5) * CELL, GRID.y + (v + 0.5) * CELL]; }
    }
    return way[at] <= best ? null : to;                  // nothing around is closer: from here he walks straight
  }

  /* ---------- Letters ---------- */

  const FONT = {};
  ('A 010 101 111 101 101|B 110 101 110 101 110|C 111 100 100 100 111|D 110 101 101 101 110|E 111 100 110 100 111|F 111 100 110 100 100|'
  + 'G 011 100 101 101 011|H 101 101 111 101 101|I 1 1 1 1 1|J 001 001 001 101 010|K 101 101 110 101 101|L 100 100 100 100 111|M 10001 11011 10101 10001 10001|'
  + 'N 1001 1101 1011 1001 1001|O 111 101 101 101 111|P 110 101 110 100 100|Q 1110 1010 1010 1110 0011|R 110 101 110 101 101|S 111 100 111 001 111|T 111 010 010 010 010|'
  + 'U 101 101 101 101 111|V 101 101 101 101 010|W 10001 10001 10101 11011 10001|X 101 101 010 101 101|Y 101 101 010 010 010|Z 111 001 010 100 111|'
  + '0 111 101 101 101 111|1 01 11 01 01 01|2 110 001 010 100 111|3 110 001 010 001 110|4 101 101 111 001 001|5 111 100 110 001 110|6 011 100 111 101 111|'
  + '7 111 001 010 010 010|8 111 101 111 101 111|9 111 101 111 001 110|+ 000 010 111 010 000|! 1 1 1 0 1|, 0 0 0 1 1|. 0 0 0 0 1|- 00 00 11 00 00|: 0 1 0 1 0|> 100 010 001 010 100|_ 000 000 000 000 111|% 101 001 010 100 101|/ 001 001 010 100 100|@ 01110 10001 10111 10110 01111')
    .split('|').forEach((s) => { const [sign, ...rows] = s.split(' '); FONT[sign] = rows; });
  const wide = (text, size = 1) => [...text].reduce((w, s) => w + (FONT[s] ? FONT[s][0].length + 1 : 3) * size, -size);
  function write(pen, text, x, y, color, size = 1, shadow = '#0a0912') {
    x = Math.round(x); y = Math.round(y);
    for (const [ink, off] of shadow ? [[shadow, 1], [color, 0]] : [[color, 0]]) {
      pen.fillStyle = ink;
      let at = x + (size > 1 ? off : 0);
      for (const sign of text) {
        const rows = FONT[sign];
        if (!rows) { at += 3 * size; continue; }
        rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '1') pen.fillRect(at + i * size, y + off + j * size, size, size); });
        at += (rows[0].length + 1) * size;
      }
    }
  }
  const middle = (pen, text, x, y, color, size, shadow) => write(pen, text, x - wide(text, size) / 2, y, color, size, shadow);

  // The fat letters of the title
  const FAT = {
    S: '0111110 1111111 1110000 1111110 0111111 0000111 1111111 0111110', O: '0111110 1111111 1110111 1110111 1110111 1110111 1111111 0111110', A: '0011100 0111110 1110111 1110111 1111111 1111111 1110111 1110111',
    2: '0111110 1111111 0000111 0001110 0111100 1110000 1111111 1111111', C: '0111110 1111111 1110111 1110000 1110000 1110111 1111111 0111110', H: '1110111 1110111 1110111 1111111 1111111 1110111 1110111 1110111',
    I: '111 111 111 111 111 111 111 111', R: '1111110 1111111 1110111 1111111 1111110 1110111 1110111 1110111', Q: '0111110 1111111 1110111 1110111 1110111 1111111 1111110 0111011',
  };
  function banner(text, size, colors) {
    const letters = [...text].map((s) => (FAT[s] ? FAT[s].split(' ') : null));
    const w = letters.reduce((sum, l) => sum + (l ? l[0].length + 1 : 4) * size, 0) + 4;
    const image = new ImageData(w, 8 * size + 5); const data = new Uint32Array(image.data.buffer);
    const on = new Uint8Array(w * image.height);
    let at = 2;
    for (const l of letters) {
      if (l) l.forEach((row, j) => [...row].forEach((s, i) => { if (s === '1') for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) on[(j * size + b + 2) * w + at + i * size + a] = 1; }));
      at += (l ? l[0].length + 1 : 4) * size;
    }
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (on[i]) { const t = (y - 2) / (8 * size); data[i] = !on[i - w] ? colors[colors.length - 1] : shade(colors, 0.95 - t * 0.75, x, y); } else if (on[i - 1] || on[i + 1] || on[i - w] || on[i + w] || on[i - 2 * w] || on[i - w - 1] || on[i - w + 1]) data[i] = DARK;
      }
    }
    const canvas = sheet(w, image.height);
    canvas.getContext('2d').putImageData(image, 0, 0);
    return canvas;
  }

  /* ---------- O Block ---------- */

  const G = {
    road: ramp('14131c 1c1b26 252431 302f3d 3d3b4a'), walk: ramp('2e2c3a 3f3d4c 53505f 686473 7f7a88'), curb: ramp('5b5766 7f7a88 a49eaa'),
    grass: ramp('0f1c17 16291d 1f3823 2d4a2b 416036'), dirt: ramp('241c1a 35291f 4a3a2a 604d38'), court: ramp('1f2b3c 28384e 334763 425a7a'),
    brick: ramp('3a2320 54332b 704639 8d5d4a a87661'), tan: ramp('463a30 655443 86715a a58e72 c0a98a'), yellow: ramp('6b5316 a98423 d8b13c'), paint: ramp('77757f a5a3aa cfcdd2'),
    window: ramp('0e1122 171c33 232b4a'), lit: ramp('a3612a e09a45 ffcf7a fff0bd'), roof: ramp('100f17 191822 23222e 31303e'),
  };
  // [x, y, reach, color]: what lights the ground
  const lampsOf = (props) => props.flatMap((p) => ({ lamp: [[p.x, p.y + 14, 92]], barrel: [[p.x, p.y, 58]], vending: [[p.x, p.y + 12, 44, [70, 60, 90]]], parksign: [[p.x, p.y + 10, 70, [10, 90, 110]]], hotdog: [[p.x, p.y + 6, 50, [90, 60, 20]]], neonpark: [[p.x, p.y + 26, 100, [150, 40, 100]]], neonwash: [[p.x, p.y + 26, 110, [150, 40, 100]]], neonport: [[p.x, p.y + 26, 110, [10, 110, 130]]], neonbbq: [[p.x, p.y + 20, 80, [150, 75, 15]]] })[p.key] || []);
  GROUNDS[0].lamps = lampsOf(OBLOCK);
  GROUNDS[1].lamps = [...lampsOf(DOWNTOWN), [800, 318, 62, [110, 20, 160]], [262, 318, 60, [20, 100, 140]]];      // two of the cars have a light under them

  // The floodlights are white and strong, everything that burns throws an orange light
  GROUNDS[3].lamps = [...lampsOf(BALLPARK), ...BALLPARK.filter((p) => p.key === 'flood').flatMap((p) => [[p.x, p.y + 24, 170], [p.x, p.y + 24, 150, [26, 32, 42]]]), ...BALLPARK.filter((p) => p.flames).map((p) => [p.x, p.y, 78, [120, 52, 8]]), [560, 540, 230], [560, 540, 200, [22, 28, 38]], ...[180, 430, 690, 940].map((x) => [x, 250, 170]), [300, 430, 140], [820, 430, 140], [560, 60, 120]];

  /* ---------- Downtown ---------- */

  // flicker: a broken one, off: its color without light
  const NEONS = [
    { text: 'LIQUOR', x: 28, y: 84, size: 4, color: '#ff3d5e' }, { text: '24H', x: 170, y: 90, size: 3, color: '#3df0e0', flicker: 1 },
    { text: 'HOTEL', x: 340, y: 50, size: 4, color: '#ff5fb0', flicker: 5 }, { text: 'VACANCY', x: 354, y: 92, size: 2, color: '#6cff7a' },
    { text: 'CHICAGO', x: 502, y: 38, size: 5, color: '#ffcf3f' }, { text: 'THE LOOP', x: 698, y: 92, size: 3, color: '#5aa2ff' },
    { text: 'DEEP DISH', x: 882, y: 90, size: 3, color: '#ff9d3b' }, { text: 'ARCADE', x: 1006, y: 58, size: 4, color: '#c05aff', flicker: 3 },
  ];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const SIGNS1 = [
    { text: 'HOT DOGS', x: 38, y: 66, size: 3, color: '#ff9d3b' }, { text: 'NACHOS', x: 186, y: 66, size: 3, color: '#ffcf3f', flicker: 2 }, { text: 'DRINKS', x: 366, y: 66, size: 3, color: '#3df0e0' },
    { text: 'TEAM STORE', x: 498, y: 58, size: 5, color: '#ff3d4e' }, { text: 'PIZZA', x: 760, y: 66, size: 3, color: '#6cff7a' }, { text: 'WINGS', x: 936, y: 66, size: 3, color: '#ff5fb0', flicker: 4 }, { text: 'POPCORN', x: 1058, y: 66, size: 3, color: '#ffcf3f' },
    ...[['BAR 64', 276, '#c05aff'], ['TICKETS', 442, '#ffcf3f'], ['JERSEYS', 676, '#ff3d4e'], ['ICE CREAM', 838, '#3df0e0']].map(([text, x, color]) => ({ text, x, y: 706, size: 3, color, base: 770, flicker: text === 'BAR 64' ? 1 : 0 })),
  ];
  const SIGNS3 = [
    { text: 'WRIGLEY FIELD', x: 267, y: 10, size: 3, color: '#ff3d4e' }, { text: 'RIOT', x: 304, y: 37, size: 5, color: '#ffcf3f', flicker: 3 }, { text: 'GAME CANCELED', x: 289, y: 70, size: 2, color: '#ff9d3b' },
    { text: 'CHICAGO', x: 737, y: 10, size: 3, color: '#5aa2ff' }, { text: 'SOSA', x: 744, y: 37, size: 5, color: '#ff3d4e' }, { text: 'NO SNITCHING', x: 733, y: 70, size: 2, color: '#6cff7a', flicker: 1 },
  ];
  for (const s of [...NEONS, ...SIGNS1, ...SIGNS3]) { s.base = s.base || (SIGNS1.includes(s) ? 132 : WALL); s.w = wide(s.text, s.size); s.h = s.size * 5; s.light = rgb(s.color).map((v) => v * (s.size < 3 ? 0.12 : 0.55)); s.off = `rgb(${rgb(s.color).map((v) => Math.round(v * 0.28)).join(' ')})`; }
  // The bulbs around the board of the theatre run around
  const BOARD = { x: 488, y: 88, w: 156, h: 34 };
  const BULBS = []; for (let x = BOARD.x; x <= BOARD.x + BOARD.w; x += 6) BULBS.push([x, BOARD.y - 3], [x, BOARD.y + BOARD.h + 2]); for (let y = BOARD.y + 3; y < BOARD.y + BOARD.h; y += 6) BULBS.push([BOARD.x - 3, y], [BOARD.x + BOARD.w + 2, y]);
  const VENTS = [[118, 300], [560, 380], [690, 268], [980, 290], [452, 520]];
  // What stands along the avenue. front: the light of its shop windows
  const TOWERS = [
    { to: 150, wall: 'brick', kind: 'old', front: 'c0394f' }, { to: 262, wall: 'dark', kind: 'glass', front: '2a8f8a' }, { to: 262, wall: 'brick', kind: 'old' },
    { to: 470, wall: 'tan', kind: 'old', front: 'b0487e' }, { to: 662, wall: 'brick', kind: 'theatre', front: 'e0a040' }, { to: 818, wall: 'dark', kind: 'glass', front: '3d6fc0' },
    { to: 870, wall: 'dark', kind: 'glass' }, { to: 988, wall: 'tan', kind: 'old', front: 'd97a2a' }, { to: 1120, wall: 'dark', kind: 'glass', front: '8a3fc0' },
  ];
  TOWERS.forEach((o, i) => { o.from = i ? TOWERS[i - 1].to : 0; if (o.front) { const c = o.front; o.shop = ramp(`${[0.35, 0.6, 1].map((k) => [0, 2, 4].map((j) => Math.round(parseInt(c.slice(j, j + 2), 16) * k).toString(16).padStart(2, '0')).join('')).join(' ')} fff0bd`); } });
  const cool = ramp('2a3a5c 4f74a8 8fc4e8 dff2ff'); const dark = ramp('0b0d16 121624 1b2133 28304a 3a4566');
  function tower(x, y) {
    const o = TOWERS.find((one) => x < one.to && one.to > one.from); const u = x - o.from; const width = o.to - o.from; const n = TOWERS.indexOf(o);
    const wall = o.wall === 'dark' ? dark : G[o.wall];
    if (o.kind === 'theatre') {
      if (x >= BOARD.x && x < BOARD.x + BOARD.w && y >= BOARD.y && y < BOARD.y + BOARD.h) return [G.lit, 0.95];
      if (y > BOARD.y - 6 && y < BOARD.y + BOARD.h + 6 && x > BOARD.x - 6 && x < BOARD.x + BOARD.w + 6) return [G.brick, 0.1];
      if (y < 80 && x > 494 && x < 640) return [dark, y < 32 || y > 68 ? 0.7 : 0.15];
    }
    if (y > 112 && o.shop) {
      // Shop windows and a door
      if (y < 116) return [G.curb, 0.35];
      const pane = u % 38; const door = Math.abs(u - width / 2) < 12;
      if (door) return Math.abs(u - width / 2) < 1 || Math.abs(u - width / 2) > 10 ? [dark, 0.2] : [o.shop, 0.45 + (y < 126 ? 0.3 : 0)];
      if (pane < 4 || y > 146 || u < 4 || width - u < 4) return [wall, 0.3];
      if (y > 132 && chance(Math.floor(u / 7) * 3 + n * 50) > 0.45 && y > 134 + chance(Math.floor(u / 7) + n * 9) * 8) return [dark, 0.1];           // things in the window
      return [o.shop, 0.85 - (y - 116) * 0.014 + ((u + y) % 23 < 3 ? 0.2 : 0)];
    }
    if (o.kind === 'glass') {
      const cx = Math.floor(u / 9); const cy = Math.floor(y / 11); const id = chance(cx * 13 + cy * 57 + n * 400);
      if (u % 9 === 0 || y % 11 < 2) return [dark, 0.55];
      if (id > 0.7) return [id > 0.86 ? cool : G.lit, 0.5 + (y % 11) * 0.03 + (id - 0.7)];
      return [dark, 0.2 + ((u + y * 2) % 60 < 9 ? 0.25 : 0) + (noise(x, y) - 0.5) * 0.08];
    }
    let level = 0.42 + (noise(x >> 2, y >> 1) - 0.5) * 0.2;
    if (y % 4 === 0) level -= 0.14;
    if (u < 3 || width - u < 3) level -= 0.2;
    const wx = (u - 6) % 24; const wy = y % 30; const col = Math.floor((u - 6) / 24);
    if (u > 6 && col < Math.floor((width - 10) / 24) && wx > 5 && wx < 19 && wy > 4 && wy < 25) {
      if (wx === 6 || wx === 18 || wy === 5 || wy === 24) return [G.curb, 0.3];
      const id = chance(col * 7 + Math.floor(y / 30) * 31 + n * 100);
      return id < 0.38 ? [G.lit, 0.7 - wy * 0.015 + (wx < 9 || wx > 15 ? -0.25 : 0)] : [G.window, (wx + wy) % 11 < 3 ? 0.9 : 0.35];
    }
    return [wall, level];
  }
  // The ground of Downtown. The third value: how much the wet road mirrors the neon
  function avenue(x, y, grain, patch) {
    if (y < WALL) { if (!ALLEYS1.some(([a, b]) => x >= a && x < b)) return [...tower(x, y), 0]; return [G.road, 0.3 + grain + patch * 0.2 - (ALLEYS1.some(([a, b]) => x < a + 5 || x >= b - 5) ? 0.2 : 0), 0.5]; }
    const puddle = smooth(x * 0.022 + 60, y * 0.045 + 11); const wet = puddle > 0.6 ? 1.5 : 0.75;
    const cross1 = x >= 470 && x < 650;
    const road = (level) => [G.road, level + grain + (patch - 0.5) * 0.35 - (puddle > 0.6 ? 0.2 : 0), wet];
    const slab = (a, b) => [G.walk, 0.42 + grain * 0.7 + (patch - 0.5) * 0.3 - (x % a === 0 || y % b === 0 ? 0.28 : 0), 0.45];
    if (y >= 716) {
      const gate = GROUNDS[1].exits.some(([a, b]) => x >= a && x < b);
      if (gate) return road(0.36);
      if (y < 722) return [G.curb, y < 718 ? 0.9 : 0.4, 0];
      return x % 70 > 24 && x % 70 < 50 && y > 728 && y < 746 ? [G.walk, y < 732 ? 0.7 : x % 3 ? 0.25 : 0.1, 0] : [G.roof, 0.4 + grain * 0.6, 0];
    }
    if (y < 206) return y < WALL + 4 ? [G.walk, 0.15, 0.3] : slab(28, 27);
    if (y < 210) return [G.curb, y === 206 ? 0.95 : 0.4 + grain, 0.5];
    if (y < 332 || (cross1 && y < 716)) {
      const worn = smooth(x * 0.3, y * 0.3);
      // Crosswalks at the corner
      const zebra = (y >= 214 && y < 328 && ((x > 446 && x < 466) || (x > 654 && x < 674)) && y % 14 < 8) || (cross1 && x > 476 && x < 644 && y > 336 && y < 358 && x % 14 < 8);
      if (zebra && worn > 0.2) return [G.paint, 0.4 + grain + worn * 0.2, wet];
      if (y < 332) {
        if (!cross1 && Math.abs(y - 270) < 5 && Math.abs(y - 270) > 1 && worn > 0.2) return [G.yellow, 0.42 + grain, wet];
        if (!cross1 && (y === 240 || y === 241 || y === 300 || y === 301) && x % 44 < 22 && worn > 0.25) return [G.paint, 0.4 + grain, wet];
      } else if (y > 380) {
        // Shadow of the track: two rails and the ties between them
        const d = Math.abs(x - 560); if (d < 44 && (y % 12 < 5 || Math.abs(d - 20) < 3)) return road(0.14);
      }
      if (VENTS.some(([vx, vy]) => Math.hypot(x - vx, (y - vy) * 1.5) < 9)) return [G.walk, (x + y) % 4 < 2 ? 0.35 : 0.1, 0.2];
      return road(0.38);
    }
    if (y < 336 || (y < 716 && ((x >= 466 && x < 470) || (x >= 650 && x < 654)))) return [G.curb, y === 332 ? 0.95 : 0.45 + grain, 0.5];
    if (y < 386 || (x > 432 && x < 690)) return slab(28, 25);
    if (x < 433) {
      // Container yard: worn concrete with yellow lines
      if (x > 429 || y < 390) return [G.curb, 0.35];
      const line = (y > 488 && y < 512) || (y > 594 && y < 618); const edge1 = y === 489 || y === 490 || y === 511 || y === 595 || y === 596 || y === 617;
      if (line && edge1 && smooth(x * 0.2, y * 0.2) > 0.3) return [G.yellow, 0.45 + grain, 0.5];
      const oil = smooth(x * 0.05 + 30, y * 0.07 + 9);
      return [G.walk, 0.26 + grain + (patch - 0.5) * 0.4 - (x % 72 === 0 || y % 53 === 0 ? 0.2 : 0) - (oil > 0.76 ? 0.18 : 0), 0.4];
    }
    // Parking lot
    if (x < 694) return [G.curb, 0.4];
    if ((x - 700) % 48 < 2 && x > 699 && ((y > 424 && y < 520) || (y > 602 && y < 700)) && smooth(x * 0.3, y * 0.2) > 0.25) return [G.paint, 0.45 + grain, wet];
    const arrow = Math.abs(y - 560); if (x > 860 && x < 900 && arrow < 8 && (arrow < 2 || (x > 884 && arrow < (900 - x) * 0.55))) return [G.paint, 0.35 + grain, wet];
    return road(0.42);
  }
  const ALLEYS1 = GROUNDS[1].alleys;

  /* ---------- The arena ---------- */

  const tile = ramp('35303c 4c4753 645f6b 7d7884 9a95a0'); const hard = ramp('5a3214 8a5226 b3763a cf9552 e6b878'); const redPaint = ramp('4a0c18 7c1526 a8203a cc3a50'); const seat = ramp('3a0a14 6a1222 9c1c30 c93a4c');
  for (const c of [G.lit, cool, ...TOWERS.map((o) => o.shop).filter(Boolean)]) c.lit = true;
  const shine = (c) => Object.assign(ramp(`${[0.35, 0.62, 1].map((k) => [0, 2, 4].map((j) => Math.round(parseInt(c.slice(j, j + 2), 16) * k).toString(16).padStart(2, '0')).join('')).join(' ')} fff0bd`), { lit: true });
  const blaze = { r: shine('d92a3c'), g: shine('ffcf3f'), w: shine('e8e4ea'), b: Object.assign(ramp('14101a 1e1826 2a2234 3a3046'), { lit: true }) };
  const STALLS = [[24, 166, 'd97a2a'], [166, 300, 'd9a52a'], [352, 470, '2a9f98'], [470, 730, 'd8404e', 1], [730, 848, '3f9f4a'], [900, 1040, 'c04a86'], [1040, 1176, 'd9a52a']].map(([a, b, c, wear]) => ({ a, b, wear, shop: shine(c) }));
  const STALLS2 = [[230, 400, '8a4fc8'], [400, 570, 'd9a52a'], [630, 800, 'd8404e', 1], [800, 970, '2a9f98']].map(([a, b, c, wear]) => ({ a, b, wear, shop: shine(c) }));
  // One stall, v: from the top of its opening to the counter, 40 high
  function stall(o, x, v) {
    const u = x - o.a; const width = o.b - o.a;
    if (u < 5 || width - u < 5) return [dark, 0.45];
    if (v >= 28) return v === 28 ? [G.curb, 0.9] : [tile, v < 32 ? 0.75 : 0.25 + (u % 20 < 2 ? -0.2 : 0)];                     // the counter
    if (v < 2) return [dark, 0.1];
    if (o.wear) {
      // Jerseys on the wall
      const k = Math.floor((u - 6) / 17); const i = (u - 6) % 17; const color = [blaze.r, blaze.b, blaze.w, blaze.r, blaze.g][Math.floor(chance(k * 3 + o.a) * 5)];
      if (i > 2 && i < 14 && v > 5 && v < 23 && (v < 11 || (i > 4 && i < 12)) && !(v < 8 && i > 6 && i < 10)) return v > 12 && v < 19 && i > 5 && i < 11 && i !== 8 ? [color === blaze.w ? blaze.r : blaze.w, 0.6] : [color, 0.6];
      return [o.shop, 0.3];
    }
    if (v < 12 && u % 44 > 6 && u % 44 < 38) return v < 4 || v > 10 ? [o.shop, 0.95] : [blaze.w, chance(Math.floor(u / 3) + Math.floor(v / 2) * 40) > 0.5 ? 0.75 : 0.35];      // the board with prices
    if (v > 16 && chance(Math.floor(u / 6) * 5 + o.a) > 0.35 && v > 17 + chance(Math.floor(u / 6) + o.a) * 7) return [[blaze.r, blaze.g, blaze.w][Math.floor(chance(Math.floor(u / 6) + 7) * 3)], 0.6 - (u % 6 === 0 ? 0.4 : 0)];
    return [o.shop, 0.55 - v * 0.008];
  }
  // The ground of the arena, the third value is again how much it mirrors
  function hall(x, y, grain, patch) {
    const g = GROUNDS[2];
    const slab = (level, mirror) => [tile, level + grain * 0.5 + (patch - 0.5) * 0.16 + (noise(x * 1.7 + 9, y * 1.7) > 0.93 ? 0.16 : 0) - (x % 40 === 0 || y % 34 === 0 ? 0.18 : 0), mirror];
    if (y < g.wall && !g.alleys.some(([a, b]) => x >= a && x < b)) {
      const o = STALLS.find((one) => x >= one.a && x < one.b);
      if (y < 12 || !o) return [dark, y < 9 ? 0.15 : 0.6, 0];
      if (y >= 92) return [...stall(o, x, y - 92), 0];
      // Old champion banners between the pipes, a red band over the stalls
      const u = (x - 24) % 58;
      if (y > 16 && y < 50 + Math.abs(u - 29) * -0.35 + 6 && u > 16 && u < 42) return u < 18 || u > 40 || y < 19 ? [G.yellow, 0.7, 0] : [redPaint, 0.5 + (u % 7 === 0 ? -0.15 : 0) + (y > 24 && y < 40 && Math.hypot(u - 29, y - 32) < 7 ? 0.45 : 0), 0];
      if (y > 88) return [redPaint, 0.8, 0];
      return [dark, 0.35 + (y % 24 === 0 ? 0.25 : 0) + grain * 0.4, 0];
    }
    const door = y >= g.doors[0] && y < g.doors[1];
    if ((x < 24 || x >= g.w - 24) && !door && y < g.floor) return [dark, x === 23 || x === g.w - 24 ? 0.85 : (y % 60 < 40 && (x < 12 ? x : g.w - x) > 5) ? 0.12 : 0.4, 0];
    if (y >= g.floor && !g.exits.some(([a, b]) => x >= a && x < b)) return y < g.floor + 6 ? [G.curb, y < g.floor + 2 ? 0.9 : 0.4, 0] : [G.roof, 0.4 + grain * 0.6 + (x % 80 < 2 ? 0.2 : 0), 0];
    if (y >= g.floor + 4 || x < 6 || x >= g.w - 6 || y < g.wall) return [G.road, 0.4 + grain + patch * 0.2, 0.4];
    if (g.inner.some(([a, b, c, d]) => x >= a && x < c && y >= b && y < d)) {
      if (y >= 700) {
        // The wall to the lobby
        const o = STALLS2.find((one) => x >= one.a && x < one.b);
        if (y < 703) return [G.curb, 0.9, 0];
        if (y >= 730) return [...stall(o, x, y - 730), 0];
        return y > 726 ? [redPaint, 0.8, 0] : [dark, 0.3 + grain * 0.4, 0];
      }
      if (y >= 486 && y < 506 && (x < 400 || x >= 800)) return y < 489 ? [G.curb, 0.85, 0] : [x % 34 < 2 ? dark : redPaint, y > 500 ? 0.15 : 0.55, 0];
      if (y >= 414 && y < 440 && x > 384 && x < 816) return y < 417 ? [G.curb, 0.85, 0] : [dark, y < 434 ? 0.05 : 0.45, 0];           // the running letters are here
      if (x < 234 || x >= 966 || y < 334 || (Math.abs(x - 600) < 34 && Math.abs(x - 600) >= 30)) return [G.curb, 0.75, 0];
      const far = Math.max(Math.abs(x - 600) - 200, Math.abs(y - 540) - 100); const sideways = Math.abs(x - 600) - 200 > Math.abs(y - 540) - 100; const lane = sideways ? y : x;
      const row = Math.floor(far / 9); const deep = far - row * 9;
      if (lane % 62 < 7) return [tile, deep < 2 ? 0.75 : 0.4, 0];
      if (deep < 3) return [tile, 0.22, 0];
      const who = chance(row * 131 + Math.floor(lane / 7) * 17 + (sideways ? 5 : 0) + (x > 600 ? 900 : 0) + (y > 540 ? 1700 : 0)); const i = lane % 7;
      if (i < 1) return [seat, 0.05, 0];
      if (who > 0.8) return deep < 5.4 ? [i > 1 && i < 6 ? [G.dirt, G.tan, G.brick][Math.floor(who * 100) % 3] : seat, 0.5, 0] : [[blaze.w, G.court, redPaint, G.yellow][Math.floor(who * 1000) % 4], 0.45, 0];      // somebody sits there
      return [seat, deep < 5 ? 0.85 : 0.5, 0];
    }
    if (x >= 400 && x < 800 && y >= 440 && y < 640) {
      const dx = Math.abs(x - 600); const dy = y - 540;
      if (dx > 172 || Math.abs(dy) > 80) return [redPaint, 0.35 + grain * 0.6, 0.5];
      const hoop1 = Math.hypot(172 - 14 - dx, dy); const mid = Math.hypot(dx, dy);
      const key = dx > 108 && Math.abs(dy) < 27;
      const line = dx > 170 || Math.abs(dy) > 78 || dx < 1 || Math.abs(mid - 24) < 1 || (Math.abs(hoop1 - 70) < 1 && dx < 158) || (dx >= 158 && Math.abs(Math.abs(dy) - 70) < 1) || (dx > 107 && Math.abs(Math.abs(dy) - 27) < 1) || (Math.abs(dy) < 27 && Math.abs(dx - 108) < 1) || (dx < 108 && Math.abs(Math.hypot(108 - dx, dy) - 20) < 1);
      if (line) return [G.paint, 0.75 + grain, 0.4];
      if (mid < 20) return [mid < 13 ? (Math.abs(x - 600) < 1 || Math.abs(dy) < 1 || Math.abs(Math.hypot(dx - 15, dy) - 9) < 0.8 ? dark : G.lit) : redPaint, mid < 13 ? 0.42 : 0.7, 0.3];
      if (key) return [redPaint, 0.62 + grain * 0.5, 0.4];
      return [hard, 0.52 + (noise(Math.floor(x / 26) + Math.floor(y / 4) * 7, y >> 2) - 0.5) * 0.3 + grain * 0.4 - (y % 4 === 0 ? 0.1 : 0), 0.5];
    }
    if ((x > 400 && x < 800 && y > 440 && y < 640) || (x > 230 && x < 970 && y > 330 && y < 770)) return [redPaint, 0.4 + grain + ((x + y) % 24 < 2 ? 0.12 : 0), 0.4];               // carpet in the tunnels
    // A red and white ring runs around the whole building
    const d = Math.hypot(Math.max(0, 230 - x, x - 970), Math.max(0, 330 - y, y - 770));
    if (d > 76 && d < 90) return [redPaint, 0.62 + grain * 0.6, 0.7];
    if ((d > 72 && d < 74) || (d > 92 && d < 94)) return [G.paint, 0.6 + grain, 0.7];
    if (d < 6) return slab(0.28, 0.4);
    return slab(0.5, 0.8);
  }
  // Ceiling lights over the corridors, two strong ones over the court
  GROUNDS[2].lamps = [...lampsOf(ARENA), ...[90, 260, 430, 600, 770, 940, 1110].flatMap((x) => [[x, 230, 120], [x, 868, 120]]), ...[400, 540, 680].flatMap((y) => [[120, y, 110], [1080, y, 110]]), [500, 540, 150], [700, 540, 150], [600, 385, 60], [600, 705, 60], [315, 540, 70], [885, 540, 70]];
  /* ---------- The ballpark ---------- */

  const turf = ramp('10281a 1a4024 265a30 37763c 55964c'); const clay = ramp('2b1a14 4a2b1e 70432b 935c3a b57c50'); const ivy = ramp('0c1f16 163621 23522d 37743a 5a9a4c'); const bleacher = ramp('0d211a 153528 1f4c38 2f6a4c'); const panelGreen = ramp('0c2118 12301f 1a4229 265a38'); const beam = Object.assign(ramp('8fa6c6 cfe0f4 ffffff ffffff'), { lit: true }); const screenBlue = Object.assign(ramp('0a0d1c 10162c 18213e'), { lit: true });
  const BURNT = [...BALLPARK.filter((p) => p.flames).map((p) => [p.x, p.y, p.key === 'tires' ? 24 : 46]), [640, 410, 20], [210, 380, 26], [900, 250, 18], [480, 250, 16]];
  const DONUTS = [[330, 340, 50], [800, 330, 56], [470, 380, 38]];
  const BLEACHERS = 34;
  // Somebody on almost every second seat. far: how deep in the stands, lane: along the row
  function stands(far, lane, salt) {
    const row = Math.floor(far / 8); const deep = far - row * 8; const i = ((lane % 7) + 7) % 7;
    if (((lane % 66) + 66) % 66 < 7) return [tile, deep < 2 ? 0.7 : 0.35, 0];
    if (deep < 2) return [tile, 0.2, 0];
    const who = chance(row * 131 + Math.floor(lane / 7) * 17 + salt);
    if (i < 1) return [bleacher, 0.05, 0];
    if (who > 0.5) return deep < 4.6 ? [i > 1 && i < 6 ? [G.dirt, G.tan, G.brick][Math.floor(who * 100) % 3] : bleacher, 0.55, 0] : [[blaze.w, G.court, redPaint, G.yellow, G.roof][Math.floor(who * 1000) % 5], 0.5, 0];
    return [bleacher, deep < 4.6 ? 0.85 : 0.5, 0];
  }
  function park(x, y, grain, patch) {
    const g = GROUNDS[3]; const m = Math.min(x, 1119 - x); const right = x > 559; const dx = Math.abs(x - 560);
    const walk = (level) => [G.walk, level + grain * 0.7 + (patch - 0.5) * 0.3 - (x % 28 === 0 || y % 27 === 0 ? 0.2 : 0), 0];
    if (y < WALL) {
      if (g.alleys.some(([a, b]) => x >= a && x < b)) return y < 30 ? [G.road, 0.3 + grain, 0] : y < 42 ? [y < 32 || y > 39 ? G.curb : bleacher, 0.6 - (x % 8 < 2 ? 0.4 : 0), 0] : g.alleys.some(([a, b]) => (x >= a && x < a + 3) || (x >= b - 3 && x < b)) ? [G.brick, 0.6, 0] : walk(0.12 + y * 0.0012);
      // The scoreboard with its clock and flags
      if (dx < 84 && y > 16 && y < 104) return dx > 81 || y < 19 || y > 101 ? [G.paint, 0.55, 0] : [panelGreen, 0.55 + grain * 0.5 - (x % 42 === 0 ? 0.15 : 0), 0];
      const clock1 = Math.hypot(x - 560, y - 10); if (clock1 < 9) return clock1 > 7.4 ? [G.paint, 0.9, 0] : (Math.abs(x - 560) < 1 && y < 11 && y > 4) || (Math.abs(y - 10) < 1 && x >= 560 && x < 565) ? [dark, 0, 0] : [G.lit, 0.95, 0];
      // Two video boards
      if (Math.abs(m - 340) < 82 && y > 29 && y < 86) return Math.abs(m - 340) > 79 || y < 32 || y > 83 ? [dark, 0.8, 0] : [screenBlue, 0.45 + (y % 3 === 0 ? -0.35 : 0) + smooth(x * 0.05, y * 0.09) * 0.4, 0];
      if (Math.abs(m - 340) < 82 && y > 5 && y <= 29) return [dark, 0.12, 0];
      if (y < BLEACHERS) {
        // Houses behind the wall, people watch from their roofs too
        const n = Math.floor(x / 70); const u = x % 70; const top = 4 + Math.floor(chance(n + 40) * 9);
        if (y < top) return u > 8 && u < 60 && y >= top - 3 && chance(Math.floor(x / 4) * 3) > 0.45 ? [G.roof, 0.9, 0] : [dark, 0.05 + (noise(x * 3, y * 5) > 0.985 ? 0.8 : 0), 0];
        if (y < top + 2) return [G.curb, 0.4, 0];
        if (u > 5 && u % 13 > 5 && (y - top) % 13 > 4 && y - top < 26) return chance(n * 9 + Math.floor(u / 13) + Math.floor((y - top) / 13) * 5) > 0.5 ? [G.lit, 0.65, 0] : [G.window, 0.5, 0];
        return [n % 2 ? G.tan : G.brick, 0.32 + grain - (u < 2 ? 0.3 : 0), 0];
      }
      if (y < 112) return stands(111 - y, x, right ? 500 : 0);
      if (y < 115) return [G.curb, y === 112 ? 0.95 : 0.5, 0];
      if (y < 119) return (x + y) % 4 === 0 || (x - y + 400) % 4 === 0 ? [G.paint, 0.4, 0] : [dark, 0.1, 0];                 // the basket on the top of the wall
      // Brick under the ivy
      if (y > 148) return [ivy, 0.05 + grain, 0];
      const leaves = smooth(x * 0.045 + 7, y * 0.05 + 40) + (noise(x >> 1, y >> 1) - 0.5) * 0.3 - (y > 142 ? 0.12 : 0);
      if (leaves > 0.33) return [ivy, 0.42 + (noise(x, y) - 0.5) * 0.7 + (smooth(x * 0.2, y * 0.25) - 0.5) * 0.7, 0];
      return [G.brick, 0.42 + grain - (y % 4 === 0 || (x + (y >> 2) % 2 * 4) % 8 === 0 ? 0.2 : 0), 0];
    }
    if (y >= 716) {
      const gate1 = g.exits.some(([a, b]) => x >= a && x < b); if (gate1) return walk(0.36);
      if (y < 722) return [G.brick, y < 718 ? 0.95 : 0.4, 0];
      const u = x % 90; const v = y - 728;
      if (u > 20 && u < 70 && v >= -2 && v < 18) return u > 21 && u < 69 && v >= 0 && v < 16 && (u - 21) % 8 < 6 && v % 8 < 6 ? [beam, 0.7 + (v % 8 < 3 ? 0.2 : 0), 0] : [dark, 0.1, 0];
      return [G.roof, 0.4 + grain * 0.6, 0];
    }
    const door = y >= g.doors[0] && y < g.doors[1];
    if (m < 24) return door ? walk(0.34) : m === 23 ? [G.curb, 0.85, 0] : m > 17 ? [G.brick, 0.45 + grain - (y % 5 === 0 ? 0.2 : 0), 0] : y < 344 ? stands(17 - m + 1, y, right ? 1500 : 1000) : stands(24 - m, y, 1200);
    const deep = (y - 330 - m) / Math.SQRT2;
    if (deep > 0) {
      if (m >= 170 && m < 226) return m < 173 || m >= 223 ? [G.curb, 0.6, 0] : walk(deep < 5 ? 0.5 : 0.34);
      if (deep < 2.5) return [G.curb, 0.9, 0];
      if (deep < 9) return [G.brick, 0.6 + grain - (Math.floor((m + y) / 1.4) % 8 === 0 ? 0.25 : 0), 0];
      if (Math.abs(m - 198) < 31) return [G.curb, 0.5, 0];
      return stands(deep - 9, Math.floor((m + y) / Math.SQRT2), right ? 3000 : 2000);
    }
    // The field
    const spot = Math.min(...BURNT.map(([a, b, r]) => (Math.hypot(x - a, (y - b) * 1.25) + (smooth(x * 0.14, y * 0.14) - 0.5) * 26) / r));
    if (spot < 0.62) return [G.roof, 0.25 + grain * 2, 0];
    if (spot < 1 && noise(x, y) > (spot - 0.62) * 2.4) return [clay, 0.08 + grain, 0];
    const up = 640 - y; const worn = smooth(x * 0.3, y * 0.3);
    const home = Math.hypot(x - 560, y - 640); const mound = Math.hypot(x - 560, y - 539); const square = dx + Math.abs(y - 534);
    if (up > -1 && up < 3 && dx < 5) return [G.paint, 0.95, 0];
    if (up <= -1 && up > -6 && dx < 5 + up) return [G.paint, 0.95, 0];
    if ([[0, 428], [106, 534]].some(([a, b]) => Math.abs(dx - a) + Math.abs(y - b) < 7)) return [G.paint, 0.95, 0];
    if (Math.abs(y - 537) < 2 && dx < 7) return [G.paint, 0.95, 0];
    const box1 = dx > 9 && dx < 24 && Math.abs(up) < 17; if (box1 && (dx < 11 || dx > 21 || Math.abs(up) > 14) && worn > 0.25) return [G.paint, 0.75 + grain, 0];
    const fair = up > 0 && dx <= up;
    if (home > 26 && Math.abs(dx - up) < 1.6 && y > 176 && worn > 0.2) return [G.paint, 0.7 + grain, 0];
    const track = Math.min(y - 152, m - 24, -deep, 716 - y) + (smooth(x * 0.09, y * 0.09) - 0.5) * 5;
    const bare = home < 36 || mound < 19 || track < 25 || [430, 690].some((a) => Math.hypot(x - a, y - 676) < 10) || (square > 90 && square < 119) || (dx < 26 && Math.hypot(dx, y - 428) < 24) || Math.hypot(dx - 106, y - 534) < 26 || (up > 60 && dx < up + 12 && mound < 160 && square >= 90);
    if (bare) return [clay, 0.5 + grain * 0.9 + (patch - 0.5) * 0.3 + (mound < 19 ? 0.12 - (mound > 17 ? 0.25 : 0) : 0) - (worn > 0.8 ? 0.12 : 0), 0];
    // Tracks of the cars that ran around here
    for (const [a, b, r] of DONUTS) { const d = Math.hypot(x - a, (y - b) * 1.15); if ((Math.abs(d - r) < 3 || Math.abs(d - r - 15) < 3) && smooth(x * 0.06 + a, y * 0.06) > 0.32 && (Math.floor(d * 2) + y) % 3) return [clay, 0.18 + grain, 0]; }
    const check = (Math.floor((x + y) / 40) + Math.floor((x - y + 1120) / 40)) % 2;
    if (!fair && smooth(x * 0.05 + 3, y * 0.05 + 70) > 0.74) return [clay, 0.35 + grain, 0];
    return [turf, 0.38 + (check ? 0.17 : 0) + grain * 1.1 + (patch - 0.5) * 0.2 + (noise(x, y >> 1) > 0.95 ? 0.15 : 0), 0];
  }
  // Numbers on the wall, the scoreboard and paint on the grass
  function parkText(pen) {
    for (const [text, x] of [['355', 122], ['368', 300], ['400', 560], ['368', 822], ['353', 1000]]) middle(pen, text, x, 128, '#ffe27a', 2, '#1a2a14');
    const chalk = '#e8f0dc'; const [left, step1] = [544, 11];
    for (let i = 0; i < 9; i++) write(pen, String(i + 1), left + i * step1, 26, '#a9c8a4', 1, null);
    [['OPPS', '000000000', chalk], ['CHIRAQ', '300642153', '#ffe27a']].forEach(([name, runs, color], j) => { write(pen, name, 484, 38 + j * 18, color, 2, null); [...runs].forEach((v, i) => write(pen, v, left - 1 + i * step1, 38 + j * 18, color, 2, null)); });
    middle(pen, 'BALL 3   STRIKE 0   OUT 64', 560, 78, chalk, 1, null); middle(pen, 'O BLOCK VS OPPS', 560, 89, '#a9c8a4', 1, null);
    pen.globalAlpha = 0.5; middle(pen, 'O BLOCK', 560, 226, '#f1f0f2', 6, null); middle(pen, 'CHIRAQ', 254, 366, '#ff4a55', 3, null); middle(pen, 'NO SNITCHING', 560, 698, '#ffe9c0', 2, null); pen.globalAlpha = 1;
  }
  /* ---------- The front yard ---------- */

  const SIGNS4 = [
    { text: 'SOSA LIVE', x: 629, y: 76, size: 4, color: '#3df0e0' }, { text: 'FREE SHOW', x: 665, y: 104, size: 2, color: '#ff5fb0', flicker: 2 },
    { text: 'FRONT YARD', x: 386, y: 46, size: 3, color: '#ffcf3f' }, { text: 'HOTEL', x: 180, y: 52, size: 3, color: '#ff5fb0', flicker: 4 }, { text: 'CHICAGO', x: 924, y: 46, size: 3, color: '#ff3d4e' }, { text: 'NO SNITCHING', x: 1196, y: 58, size: 2, color: '#6cff7a', flicker: 1 },
  ];
  for (const s of SIGNS4) { s.base = WALL; s.w = wide(s.text, s.size); s.h = s.size * 5; s.light = rgb(s.color).map((v) => v * (s.size < 3 ? 0.12 : 0.4)); s.off = `rgb(${rgb(s.color).map((v) => Math.round(v * 0.28)).join(' ')})`; }
  GROUNDS[4].lamps = [...lampsOf(FRONTYARD), ...FRONTYARD.filter((p) => p.flames).map((p) => [p.x, p.y, 78, [120, 52, 8]]), [700, 600, 250], [700, 600, 190, [16, 74, 90]], [700, 190, 200], [600, 250, 170, [46, 8, 50]], [800, 250, 170, [4, 34, 58]], [132, 410, 110], ...[240, 1096, 1180].map((x) => [x, 262, 70, [90, 60, 20]])];
  const night1 = Object.assign(ramp('070a1c 0c1230 141c46 22285c'), { lit: true }); const lake = ramp('071426 0b2038 12304e 1d4a6c 3f7c98'); const gravel = ramp('3a2a30 543e42 75585a 967474 b49490'); const fabric = ramp('1c1030 3a1f5c 6a3aa0 a86ae0 e0b8ff');
  const BURNT4 = FRONTYARD.filter((p) => p.flames && p.key !== 'tires');
  const ROSES = [C.puffer, C.neonpink, C.white, C.orange];
  // Towers behind the trees: where each ends, how high it is and what is on its top
  const SKYLINE = (() => { const list = []; for (let x = 0, i = 0; x < 1400; i++) { const w = 26 + Math.floor(chance(i + 900) * 34); list.push({ from: x, to: x + w, top: 14 + Math.floor(chance(i + 950) * 46), i }); x += w; } return list; })();
  function frontYard(x, y, grain, patch) {
    const g = GROUNDS[4]; const m = Math.min(x, 1399 - x); const dx = Math.abs(x - 700);
    const walk = (level) => [G.walk, level + grain * 0.7 + (patch - 0.5) * 0.3 - (x % 30 === 0 || y % 30 === 0 ? 0.2 : 0), 0];
    const leaves1 = (level) => [turf, level + (noise(x, y) - 0.5) * 0.7 + (smooth(x * 0.16, y * 0.2) - 0.5) * 0.9, 0];
    if (y < WALL) {
      const way1 = g.alleys.find(([a, b]) => x >= a && x < b);
      if (way1 && y > 62) return x < way1[0] + 4 || x >= way1[1] - 4 ? leaves1(0.2) : walk(0.1 + (y - 62) * 0.003);
      // The shell over the stage, its arches get smaller to the back
      const r = Math.hypot(dx, (118 - y) * 1.3);
      if (dx < 176 && (r < 142 || (y > 118 && dx < 142))) {
        if (y > 140) return [dark, y === 141 ? 0.9 : x % 12 < 6 ? 0.35 : 0.2, 0];
        if (y > 118) return [hard, 0.5 + grain - (x % 11 === 0 ? 0.25 : 0) - (y > 137 ? -0.2 : 0), 0];
        const ring = Math.floor(r / 14); if (r < 78) return [dark, 0.1 + grain * 0.5, 0];
        return [ring % 2 ? fabric : C.pearl, (ring % 2 ? 0.45 : 0.5) + (r % 14 < 2 ? -0.3 : 0) + grain * 0.5, 0];
      }
      if (dx < 176 && y > 60) { const u = (dx - 142) % 17; const v = y % 18; const d = Math.hypot(u - 8, v - 9); return y > 148 ? [dark, 0.1, 0] : [dark, u < 1 || v < 1 ? 0.7 : d < 6 ? (d < 2 ? 0.8 : 0.05) : 0.35, 0]; }
      // Trees in front of the city
      const edge = 104 - smooth(x * 0.05, 3) * 22 - smooth(x * 0.17, 9) * 9;
      if (y > 145) return [G.curb, y === 146 ? 0.95 : x % 9 < 3 ? 0.2 : 0.55, 0];
      if (y > 139) return [G.curb, y === 140 ? 0.95 : 0.6, 0];
      if (y > edge) return leaves1(0.1 + Math.max(0, 1 - (y - edge) / 26) * 0.32);
      if (SIGNS4.some((s) => s.x > 176 && Math.abs(x - s.x - s.w / 2) < s.w / 2 + 7 && y > s.y - 6 && y < s.y + s.h + 6) && (x < 540 || x > 880)) { const s = SIGNS4.find((o) => Math.abs(x - o.x - o.w / 2) < o.w / 2 + 7); return Math.abs(x - s.x - s.w / 2) > s.w / 2 + 5 || y < s.y - 4 || y > s.y + s.h + 4 ? [G.curb, 0.35, 0] : [dark, 0.1, 0]; }
      const t = SKYLINE.find((o) => x < o.to); const u = x - t.from; const w = t.to - t.from;
      const peak = t.i % 5 === 2 ? Math.abs(u - w / 2) * 0.8 : 0;                    // some have a roof like a diamond
      if (t.i % 7 === 3 && y < t.top && (Math.abs(u - w / 2 + 5) < 1 || Math.abs(u - w / 2 - 5) < 1)) return [y < 3 ? redPaint : dark, 0.9, 0];
      if (y < t.top + peak) return noise(x * 3, y * 5) > 0.992 ? [C.white, 0.6, 0] : [night1, 0.2 + y * 0.008, 0];
      if (y < t.top + peak + 2) return [G.curb, 0.45, 0];
      const face1 = t.i % 3 ? dark : t.i % 2 ? G.tan : G.roof;
      if (u < 2 || u >= w - 1) return [face1, 0.1, 0];
      if (u % 5 > 1 && (y - t.top) % 6 > 2) { const on = chance(t.i * 91 + Math.floor(u / 5) * 7 + Math.floor((y - t.top) / 6) * 13); return on > 0.6 ? [G.lit, 0.35 + on * 0.5, 0] : [G.window, 0.5, 0]; }
      return [face1, 0.4 + grain * 0.6, 0];
    }
    if (y >= 996) {
      if (g.exits.some(([a, b]) => x >= a && x < b)) return y < 1000 ? [G.curb, 0.7, 0] : [hard, 0.28 + grain - (y % 7 === 0 ? 0.25 : 0) + (g.exits.some(([a, b]) => x < a + 4 && x >= a || x >= b - 4 && x < b) ? 0.2 : 0), 0];
      if (y < 1006) return [G.curb, y < 998 ? 0.95 : y < 1002 ? 0.5 : 0.25, 0];
      const wave1 = smooth(x * 0.05, y * 0.3); return [lake, 0.28 + (wave1 - 0.5) * 0.5 + (noise(x >> 2, y) > 0.94 ? 0.35 : 0), 0.25];
    }
    const door = y >= g.doors[0] && y < g.doors[1]; const road = y >= 800 && y < 884;
    if (m < 24) return door ? walk(0.36) : m === 23 ? [G.curb, 0.85, 0] : m > 19 ? (y % 6 < 2 || m === 20 ? [dark, 0.6, 0] : leaves1(0.05)) : leaves1(0.22);
    if (road) {
      if (dx < 46 && x % 16 < 9 && smooth(x * 0.35, y * 0.35) > 0.2) return [G.paint, 0.35 + grain, 0];
      if ((y === 838 || y === 839 || y === 844 || y === 845) && dx > 56 && smooth(x * 0.2, y) > 0.24) return [G.yellow, 0.45 + grain, 0];
      if (dx > 50 && dx < 54 && smooth(x * 0.3, y * 0.3) > 0.2) return [G.paint, 0.4 + grain, 0];
      if (Math.abs(smooth(x * 0.03 + 5, y * 0.03) - 0.5) < 0.012) return [G.road, 0.05, 0];
      return [G.road, 0.42 + grain + (patch - 0.5) * 0.4 - (y < 804 || y > 879 ? 0.15 : 0), 0.3];
    }
    if (y >= 796 && y < 800 || y >= 884 && y < 888) return [G.curb, y === 796 || y === 884 ? 0.95 : 0.45, 0];
    if (y >= 780 && y < 796 || y >= 888 && y < 902) return walk(0.5);
    // Along the lake: a path for bikes and flat stones at the water
    if (y >= 902) {
      if (y >= 982) return [G.curb, 0.5 + grain - (x % 46 === 0 || y === 982 ? 0.3 : 0), 0];
      if (y >= 934 && y < 962) return Math.abs(y - 947.5) < 1 && x % 26 < 13 ? [G.yellow, 0.5, 0] : [G.road, 0.62 + grain - (y < 936 || y > 959 ? 0.2 : 0), 0];
      if (dx < 48) return walk(0.48);
    }
    const spot = Math.min(...BURNT4.map((p) => (Math.hypot(x - p.x, (y - p.y) * 1.25) + (smooth(x * 0.14, y * 0.14) - 0.5) * 26) / 46));
    if (spot < 0.62 && y < 780) return [G.roof, 0.25 + grain * 2, 0];
    // The round place of the fountain
    const round1 = Math.hypot(x - YARD.x, (y - YARD.y) * YARD.rx / YARD.ry);
    if (round1 < 222) {
      if (round1 > 217 || Math.abs(round1 - 142) < 2.5) return [G.curb, 0.8, 0];
      if (round1 < 104) return [G.curb, 0.35 + grain + (round1 > 101 ? 0.35 : 0) + (noise(x, y) > 0.8 ? 0.2 : 0), 0.9];                     // wet stone
      if (round1 < 142) return [G.walk, 0.62 + grain * 0.7 - (Math.floor(Math.atan2(y - YARD.y, (x - YARD.x) * YARD.ry / YARD.rx) * 20 + 90) % 5 === 0 ? 0.14 : 0), 0.4];
      return [gravel, 0.5 + grain * 1.5 + (patch - 0.5) * 0.3, 0];
    }
    if (y < 204) return y > 200 ? [G.curb, 0.7, 0] : walk(0.5);
    // The worn lawn in front of the stage and the path around it
    if (dx < 262 && y < 384) {
      const edge = Math.max(dx - 238, y - 360);
      if (edge >= 0) return edge < 2 || edge > 21 ? [G.curb, 0.65, 0] : [gravel, 0.5 + grain * 1.4, 0];
      const worn = smooth(x * 0.03 + 3, y * 0.034 + 70) + (1 - (y - 204) / 156) * 0.3 - dx / 1400;
      if (worn > 0.74) return [clay, 0.14 + grain * 1.5 + (patch - 0.5) * 0.5, 0];
      return [turf, 0.3 + grain * 1.4 + (patch - 0.5) * 0.35 - (noise(x, y >> 1) > 0.9 ? 0.15 : 0), 0];
    }
    // Long straight walks and two aslant ones to the corners
    const aslant = Math.abs((y - 204) * 0.80 - (dx - 372) * -1.16 - 0) / 1.41;
    const line = Math.min(Math.abs(y - 601) - 30, dx - 30, aslant - 15);
    const garden = dx > 250 && dx < 446 && ((y > 450 && y < 558) || (y > 640 && y < 748));
    if (garden) {
      const u = dx - 348; const v = y - (y < 600 ? 504 : 694);
      if (Math.hypot(u, v * 1.57) < 17) return Math.hypot(u, v * 1.57) < 8 ? [turf, 0.7 + grain, 0] : [G.curb, 0.7, 0];
      if (Math.abs(u) < 13 || Math.abs(v) < 9) return [gravel, 0.55 + grain * 1.4, 0];
      if (Math.abs(u) > 86 || Math.abs(v) > 41) return [gravel, 0.42 + grain * 1.4, 0];
      // Beds full of roses, each bed has its own color
      const bed = (x > 700 ? 2 : 0) + (u > 0 ? 1 : 0) + (v > 0 ? 1 : 0) + (y > 600 ? 1 : 0); const rose = noise((x >> 1) + 17, (y >> 1) + 5);
      if (rose > 0.66) return [ROSES[bed % 4], 0.45 + (rose - 0.66) * 1.2 + (x + y) % 2 * 0.12, 0];
      return [turf, 0.18 + (noise(x, y) - 0.5) * 0.4, 0];
    }
    if (line < 0) return line > -2.5 ? [G.curb, 0.6, 0] : Math.abs(y - 601) < 30 || dx < 30 ? walk(0.5) : [gravel, 0.5 + grain * 1.4, 0];
    const hill = Math.hypot(m - 132, (y - 404) * 1.57); if (x < 700 && hill < 66) return hill > 62 || hill < 34 ? [G.curb, 0.6 + grain, 0] : [gravel, 0.5 + grain * 1.4, 0];
    // Lawns in stripes, leaves under the elms
    if (spot < 1 && noise(x, y) > (spot - 0.62) * 2.4) return [clay, 0.08 + grain, 0];
    if (noise(x >> 1, y >> 1) > 0.975) return [C.orange, 0.3 + grain, 0];
    const worn = smooth(x * 0.026 + 30, y * 0.026 + 7); if (worn > 0.8) return [clay, 0.25 + grain * 1.4, 0];
    return [turf, 0.34 + (Math.floor((x + y * 1.57) / 34) % 2 ? 0.11 : 0) + grain * 1.1 + (patch - 0.5) * 0.25 + (noise(x, y >> 1) > 0.95 ? 0.15 : 0), 0];
  }
  function yardText(pen) {
    pen.globalAlpha = 0.4; middle(pen, 'CHIRAQ', 700, 218, '#f1f0f2', 6, null); middle(pen, '300', 1290, 500, '#ff4a55', 5, null); middle(pen, 'NO SNITCHING', 300, 968, '#ffe9c0', 2, null); middle(pen, 'O BLOCK', 1040, 968, '#8fc4e8', 2, null); pen.globalAlpha = 1;
  }
  Object.assign(GROUNDS[4], { point: frontYard, signs: SIGNS4, reach: 45, shade: 0.7 });
  Object.assign(GROUNDS[3], { point: park, signs: SIGNS3, reach: 45, shade: 0.68 });
  Object.assign(GROUNDS[1], { point: avenue, signs: NEONS, reach: 85, shade: 0.72 });
  Object.assign(GROUNDS[2], { point: hall, signs: SIGNS1, reach: 45, shade: 0.7 });

  // Painted in parts, so that the page does not freeze meanwhile. rush: the longest time of one part
  let street = null;
  async function makeStreet(n = 0, rush = 24) {
    const me = GROUNDS[n];
    if (!me.street) me.street = await (me.painting = me.painting || paintStreet(n, rush));
    return me.street;
  }
  function useMap(n) { ({ alleys: ALLEYS, solid: SOLID, blocked, props: PROPS, wall: TOP, floor: FLOOR } = GROUNDS[n]); WORLD.w = GROUNDS[n].w; WORLD.h = GROUNDS[n].h; street = GROUNDS[n].street; }
  async function paintStreet(n, rush) {
    const LAMPS = GROUNDS[n].lamps; const ALLEYS = GROUNDS[n].alleys;
    // The neon falls down on the ground under each sign
    const { w, h, point, signs = [], reach, shade: night = 0.74 } = GROUNDS[n];
    const bases = [...new Set(signs.map((s) => s.base))].map((base) => [base, Array.from({ length: w }, (_, x) => signs.reduce((sum, s) => { if (s.base !== base) return sum; const d = Math.max(0, s.x - x, x - s.x - s.w); const k = Math.exp(-d * d / 500); return sum.map((v, i) => v + s.light[i] * k); }, [0, 0, 0]))]);
    const image = new ImageData(w, h); const data = new Uint32Array(image.data.buffer);
    const cracked = (x, y) => Math.abs(smooth(x * 0.03 + 5, y * 0.03) - 0.5) < 0.012 && smooth(x * 0.012, y * 0.012 + 8) > 0.45;
    const inside = (x, y, a, b, c, d) => x >= a && x < c && y >= b && y < d;
    let rest = performance.now();
    for (let y = 0; y < h; y++) {
      if (performance.now() - rest > rush) { await new Promise((done) => { setTimeout(done, 0); }); rest = performance.now(); }
      const near = signs.filter((s) => y < s.base && y > s.y - 26 && y < s.y + s.h + 26); const over = bases.filter(([base]) => y >= base && y < base + reach * 3.75);
      const lamps = LAMPS.filter(([, ly, lr]) => Math.abs(y - ly) * 1.35 < lr);
      for (let x = 0; x < w; x++) {
        const grain = (noise(x, y) - 0.5) * 0.16; const patch = smooth(x * 0.045, y * 0.045);
        let colors; let level; let mirror = 0;
        const alley = ALLEYS.some(([a, b]) => x >= a && x < b);
        if (point) { [colors, level, mirror] = point(x, y, grain, patch); } else if (y < WALL && !alley) { [colors, level] = house(x, y); } else if (y < WALL) {
          colors = G.road; level = 0.35 + grain + patch * 0.2;
          if (ALLEYS.some(([a, b]) => x < a + 5 || x >= b - 5)) level -= 0.25;
        } else if (y < 206) {
          colors = G.walk; level = 0.5 + grain * 0.7 + (patch - 0.5) * 0.35;
          if (x % 34 === 0 || y === 179) level -= 0.3;
          if (y < WALL + 5) level -= 0.25;
          if (cracked(x, y)) level -= 0.35;
        } else if (y < 210 || (y >= 332 && y < 336)) { colors = G.curb; level = y === 206 || y === 332 ? 0.95 : 0.4 + grain; } else if (y < 332) {
          colors = G.road; level = 0.42 + grain + (patch - 0.5) * 0.4;
          if (y < 214 || y > 327) level -= 0.15;
          if (Math.abs(y - 270) < 5 && Math.abs(y - 270) > 1 && x % 1 === 0 && smooth(x * 0.2, y) > 0.24) { colors = G.yellow; level = 0.45 + grain; }
          if ((y === 238 || y === 239 || y === 302 || y === 303) && x % 44 < 22 && smooth(x * 0.3, y) > 0.3) { colors = G.paint; level = 0.4 + grain; }
          if (inside(x, y, 566, 214, 636, 328) && x % 14 < 8 && smooth(x * 0.35, y * 0.35) > 0.2) { colors = G.paint; level = 0.05 + smooth(x * 0.1, y * 0.1) * 0.35 + grain; }
          if (cracked(x, y)) { colors = G.road; level = 0.05; }
          for (const [mx, my] of [[250, 288], [872, 286]]) { const r = Math.hypot(x - mx, (y - my) * 1.5); if (r < 9) { colors = G.walk; level = r > 7.6 ? 0.1 : (x + y) % 4 < 2 ? 0.35 : 0.2; } }
          for (const [mx, my, mr] of [[402, 244, 13], [844, 304, 16], [120, 252, 11]]) { const r = Math.hypot(x - mx, (y - my) * 1.6) + smooth(x * 0.3, y * 0.3) * 6; if (r < mr) { colors = r < mr - 4 ? G.window : G.dirt; level = 0.4 + grain; } }
        } else if (y < 386) {
          colors = G.walk; level = 0.52 + grain * 0.7 + (patch - 0.5) * 0.35;
          if (x % 34 === 0 || y === 361 || y === 385) level -= 0.3;
          if (cracked(x, y)) level -= 0.35;
        } else if (y >= 716) {
          const gate = (x >= 296 && x < 376) || (x >= 712 && x < 792);
          if (gate) { colors = G.walk; level = 0.4 + grain; } else {
            colors = G.roof; level = 0.4 + grain * 0.6; if (y < 722) { colors = G.brick; level = y < 718 ? 0.9 : 0.5; } if (y > 726 && (x % 90 > 40 && x % 90 < 62) && y < 744) { colors = G.walk; level = y < 730 ? 0.7 : (x % 3 ? 0.25 : 0.1); }
          }
        } else if (inside(x, y, 128, 436, 392, 680)) {
          // Basketball court
          colors = G.court; level = 0.55 + grain * 0.7 + (patch - 0.5) * 0.3;
          const mid = Math.hypot(x - 260, y - 558); const key = Math.abs(x - 260);
          const arc = (cy) => Math.hypot(x - 260, y - cy);
          const line = x < 134 || x > 386 || y < 440 || y > 676 || Math.abs(y - 558) < 1 || Math.abs(mid - 26) < 1 || (Math.abs(key - 26) < 1 && (y < 500 || y > 616)) || (key < 26 && (Math.abs(y - 500) < 1 || Math.abs(y - 616) < 1)) || (Math.abs(arc(440) - 92) < 1) || (Math.abs(arc(676) - 92) < 1);
          if (line && smooth(x * 0.2, y * 0.2) > 0.25) { colors = G.paint; level = 0.5 + grain; } else if (cracked(x, y)) level = 0.05;
        } else if (x >= 684) {
          // Parking lot
          colors = G.road; level = 0.5 + grain + (patch - 0.5) * 0.5;
          if (x < 687) { colors = G.curb; level = 0.5; }
          const bay = (x - 700) % 48;
          if (x > 700 && ((y > 424 && y < 506) || (y > 616 && y < 700)) && bay < 2 && smooth(x * 0.3, y * 0.2) > 0.3) { colors = G.paint; level = 0.35 + grain; }
          if (cracked(x, y)) level = 0.05;
          const oil = smooth(x * 0.05 + 30, y * 0.07 + 9); if (oil > 0.8) level -= 0.25;
        } else {
          // Yard: grass worn off to dirt, two concrete paths
          const path = Math.abs(x - 420 - Math.sin(y * 0.02) * 4) < 15 || Math.abs(y - 566 - Math.sin(x * 0.03) * 3) < 0 || (x > 420 && Math.abs(y - 540) < 13);
          if (path) { colors = G.walk; level = 0.42 + grain * 0.7 + (patch - 0.5) * 0.3; if ((x > 440 ? x : y) % 26 === 0 || cracked(x, y)) level -= 0.3; } else {
            const worn = smooth(x * 0.028 + 3, y * 0.028 + 70);
            colors = worn > 0.6 ? G.dirt : G.grass; level = 0.45 + grain * 1.6 + (patch - 0.5) * 0.6;
            if (colors === G.grass && noise(x, y >> 1) > 0.93) level += 0.25;
          }
        }
        // Night with yellow light under the lamps
        let light = 0; let red = 0; let green = 0; let blue = 0;
        for (const [lx, ly, r, own] of lamps) { const dx = x - lx; const dy = (y - ly) * 1.35; if (dx > -r && dx < r) { const d = 1 - Math.hypot(dx, dy) / r; if (d > 0) { if (own) { red += own[0] * d; green += own[1] * d; blue += own[2] * d; } else light += d; } } }
        for (const s of near) { const d = Math.hypot(Math.max(0, s.x - x, x - s.x - s.w), Math.max(0, s.y - y, y - s.y - s.h)); if (d < 26) { const k = (1 - d / 26) * 0.55; red += s.light[0] * k; green += s.light[1] * k; blue += s.light[2] * k; } }
        if (mirror) for (const [base, under] of over) {
          // Long smears on the wet road, torn by its waves
          const k = mirror * Math.exp(-(y - base) / reach) * (0.35 + smooth(x * 0.13, y * 0.42 + 90) * 0.9); const [a, b, c1] = under[x];
          red += a * k; green += b * k; blue += c1 * k;
        }
        light = Math.floor(Math.min(1, light) * 5 + bayer(x, y)) / 5;
        const c = colors.glow ? colors[0] : step(colors, clamp(level + (bayer(x, y) - 0.5) * 0.1));
        const own = colors.lit; const power = own ? 1 : night + light * 0.62; const dots = bayer(x, y) * 14;
        const neon = (v) => (n ? Math.floor((v + dots) / 14) * 14 : 0);
        const part = (s, warm, more) => Math.min(255, (c >>> s & 255) * power + (own ? 0 : light * warm + neon(more))) << s;
        data[y * w + x] = (255 << 24 | part(16, 0, blue) | part(8, 13, green) | part(0, 26, red)) >>> 0;
      }
    }
    const canvas = sheet(w, h);
    const pen = canvas.getContext('2d');
    pen.putImageData(image, 0, 0);
    if (signs.length) {
      for (const s of signs) {
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) write(pen, s.text, s.x + dx, s.y + dy, s.off, s.size, null);
        write(pen, s.text, s.x, s.y, s.color, s.size, null);
      }
    }
    if (n === 4) yardText(pen); else if (n === 3) parkText(pen); else if (n === 2) {
      middle(pen, 'CHICAGO', 600, 625, '#ffd9d0', 2, null); middle(pen, 'NO SNITCHING', 600, 888, '#5a5562', 2, null);
    } else if (n) {
      middle(pen, 'TONIGHT', BOARD.x + BOARD.w / 2, BOARD.y + 5, '#a3142b', 2, null); middle(pen, 'SOSA LIVE', BOARD.x + BOARD.w / 2, BOARD.y + 19, '#1a1020', 2, null);
      write(pen, 'NO SNITCHING', 850, 578, '#6d6b78', 2, null); write(pen, 'CHI', 538, 300, '#6d6b78', 5, null);
    } else {
    // Paint on the walls and on the road
    write(pen, 'O BLOCK', 26, 124, '#e8e4ea', 3, '#4a1020');
    write(pen, 'CHIRAQ', 640, 124, '#f0505a', 3, '#1a0a12');
    write(pen, '64TH', 862, 128, '#67b6ea', 3, '#101a2c');
    write(pen, 'NO SNITCHING', 442, 132, '#ffcf3f', 2, '#2a1a08');
    write(pen, 'O BLOCK', 219, 548, '#8fa6c6', 3, null);
    }
    for (let i = 0; i < 90; i++) {
      // Litter
      const x = chance(i) * w; const y = 160 + chance(i + 300) * (h - 215);
      if (GROUNDS[n].inner.some(([a, b, c, d]) => x > a - 3 && x < c && y > b - 3 && y < d)) continue;
      pen.fillStyle = ['#a5a3aa', '#c9a86a', '#7a2a34', '#3f7f43', '#8b8aa0'][i % 5];
      pen.fillRect(Math.floor(x), Math.floor(y), 1 + i % 3, 1 + (i >> 1) % 2);
    }
    return canvas;
  }

  // Front wall of the houses: color and light of one point
  function house(x, y) {
    const ALLEYS = GROUNDS[0].alleys;
    const n = x < ALLEYS[0][0] ? 0 : x < ALLEYS[1][0] ? 1 : 2;
    const from = [0, ALLEYS[0][1], ALLEYS[1][1]][n]; const to = [ALLEYS[0][0], ALLEYS[1][0], GROUNDS[0].w][n];
    const wall = n === 1 ? G.tan : G.brick;
    const u = x - from; const width = to - from;
    if (y < 14) return y > 10 ? [G.curb, 0.4] : [G.roof, 0.5 + (noise(x, y) - 0.5) * 0.2];
    if (y < 17) return [wall, 0.1];
    let level = 0.5 + (noise(x >> 2, y >> 1) - 0.5) * 0.22;
    if (y % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 4) % 8 === 0) level -= 0.16;
    if (u < 3 || width - u < 3) level -= 0.25;
    if (smooth(x * 0.04, y * 0.06 + 20) > 0.68) level -= 0.14;
    // Door in the middle
    const door = Math.abs(u - width / 2);
    if (door < 13 && y > 112) {
      if (y < 116) return [G.curb, 0.7];
      if (door > 11) return [G.curb, 0.2];
      if (door < 1) return [G.window, 0];
      return y > 121 && y < 136 && door > 3 && door < 9 ? [G.lit, 0.35] : [G.window, 0.6];
    }
    const col = Math.floor((u - 8) / 32); const wx = (u - 8) % 32; const row = Math.floor((y - 24) / 34); const wy = (y - 24) % 34;
    if (u > 8 && u < width - 26 && row >= 0 && row < 3 && wx > 5 && wx < 25 && wy > 2 && wy < 26) {
      const id = chance(n * 100 + col * 7 + row * 31);
      if (wx < 7 || wx > 23 || wy < 4) return [G.curb, 0.25];
      if (wy > 23) return [G.curb, 0.75];
      if (id > 0.86) return [G.dirt, 0.7 - (wy % 6 === 0 ? 0.4 : 0) + (noise(x >> 1, y) - 0.5) * 0.2];     // boarded up
      if (Math.abs(wx - 15) < 1 || wy === 13) return [G.curb, 0.1];
      if (id > 0.2 && id < 0.36 && wy > 14 && wx > 9 && wx < 21) return [G.walk, wy % 2 ? 0.7 : 0.35];        // air conditioner
      if (id < 0.36) return id < 0.1 && Math.abs(wx - 11) < 2.5 && wy > 9 ? [G.dirt, 0.1] : [G.lit, 0.75 - wy * 0.02 + (wx < 10 || wx > 20 ? -0.25 : 0)];
      return [G.window, (wx + wy) % 13 < 3 ? 0.9 : 0.4];
    }
    return [wall, level];
  }

  /* ---------- The game ---------- */

  const TOUCH = () => !matchMedia('(hover: hover) and (pointer: fine)').matches;

  return function start({ audio, base = '', calm = false, letters = [], allFits = false, ladder = null, trial = 0, onReady, onEnd }) {
    // What can be typed in the command menu, by the number that a text makes
    const COMMANDS = { 2488318: () => { everything = true; try { localStorage.setItem('sosa-all', 1); } catch { /* private window */ } sync().catch(() => {}); return 'EVERYTHING UNLOCKED'; } };
    const numberOf = (text) => [...text].reduce((all, sign) => (all * 131 + sign.charCodeAt(0)) % 9999991, 7);
    const root = document.createElement('div');
    root.id = 'game';
    root.className = 'sosa';
    root.tabIndex = -1;
    root.setAttribute('role', 'application');
    root.setAttribute('aria-label', 'Sosa 2: Chiraq. Arrows move, Space shoots, P pauses, Escape goes back to the outfits.');
    const add = (tag, id) => { const e = document.createElement(tag); e.id = id; root.appendChild(e); return e; };
    const canvas = add('canvas', 'game-street');
    const fall = add('canvas', 'game-fall');
    canvas.setAttribute('aria-hidden', 'true'); fall.setAttribute('aria-hidden', 'true');
    const words = add('p', 'game-words');
    words.setAttribute('role', 'status');
    const close = add('button', 'game-close');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Back to the outfits, from there out of the game');
    document.documentElement.classList.add('playing');
    document.body.appendChild(root);
    const pen = canvas.getContext('2d');
    const ground = sheet(WORLD.w, WORLD.h);          // the street with the marks of this round
    const marks = ground.getContext('2d');

    let W = 0; let H = 0; let scale = 1; let inset = [0, 0, 0, 0]; let edge = null;
    let touch = TOUCH();
    function resize() {
      const dpr = devicePixelRatio || 1;
      const width = Math.max(1, Math.round(root.clientWidth * dpr)); const height = Math.max(1, Math.round(root.clientHeight * dpr));
      const tall = height > width;
      const size = Math.max(1, Math.floor(Math.min(width / (tall ? 200 : 370), height / (tall ? 320 : 225))));
      W = Math.ceil(width / size); H = Math.ceil(height / size); scale = size / dpr;
      canvas.width = W; canvas.height = H;
      canvas.style.width = `${W * scale}px`; canvas.style.height = `${H * scale}px`;
      pen.imageSmoothingEnabled = false;
      const pad = getComputedStyle(root);
      inset = [pad.paddingTop, pad.paddingRight, pad.paddingBottom, pad.paddingLeft].map((v) => Math.ceil((parseFloat(v) || 0) / scale));
      // Dark corners
      edge = sheet(W, H);
      const image = new ImageData(W, H); const data = new Uint32Array(image.data.buffer);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x / W - 0.5) * 1.6, (y / H - 0.5) * 1.6) - 0.62; if (d > 0) data[y * W + x] = Math.floor(clamp(d * 1.5) * 4 + bayer(x, y)) / 4 * 150 << 24 >>> 0; }
      edge.getContext('2d').putImageData(image, 0, 0);
    }

    /* ----- State ----- */

    let state = 'arriving';        // arriving, choose, playing, perks, paused, dying, dead, over
    let since = 0;                 // seconds in this state
    // Until version 66 the points of one round opened the fits. What was open then stays open: reached is the most points from that time.
    const ONCE = { polo: 50000, white: 120000, black: 220000, slogan: 350000, aqua: 500000, pattern: 650000, religion: 800000 };
    let reached = 0;
    let done = {};                 // the counts of TASKS, all rounds together
    try {
      const kept = localStorage.getItem('sosa-done');
      reached = Math.max(kept ? 0 : Number(localStorage.getItem('sosa')) || 0, Number(localStorage.getItem('sosa-fits')) || 0);
      if (kept) done = JSON.parse(kept) || {}; else { localStorage.setItem('sosa-fits', reached); localStorage.setItem('sosa-done', '{}'); }
    } catch { /* private window */ }
    let everything = allFits;
    try { everything = everything || Boolean(localStorage.getItem('sosa-all')); } catch { /* private window */ }
    const amount = (what) => (what === 'bosses' ? MAPS.filter((_, i) => done[`boss${i}`]).length : what === 'map0' ? Math.max(done.map0 || 0, reached) : done[what] || 0);
    const met = (tasks) => tasks.every(([what, many]) => amount(what) >= many);
    const part = (tasks) => tasks.reduce((sum, [what, many]) => sum + Math.min(1, amount(what) / many), 0) / tasks.length;
    const fitTasks = (i) => TASKS[OUTFITS[i].id] || [];
    const mapTasks = (i) => (i ? [[`boss${i - 1}`, 1], [`map${i - 1}`, MAPS[i].points]] : []);
    const unlocked = (i) => everything || reached >= (ONCE[OUTFITS[i].id] || 0) && (ONCE[OUTFITS[i].id] || 0) > 0 || met(fitTasks(i));
    // The locked fit that is the nearest to be opened, -1: all of them are open
    const nextFit = () => OUTFITS.reduce((near1, _, i) => (!unlocked(i) && (near1 < 0 || part(fitTasks(i)) > part(fitTasks(near1))) ? i : near1), -1);
    let outfit = 0;
    try { outfit = clamp(Number(localStorage.getItem('sosa-outfit')) || 0, 0, OUTFITS.length - 1); } catch { /* private window */ }
    if (!unlocked(outfit)) outfit = 0;
    let ground1 = 0;               // the map that is played
    const mapOpen = (i) => everything || met(mapTasks(i));
    let wanted = 0;                // the map from the last time
    try { wanted = clamp(Number(localStorage.getItem('sosa-map')) || 0, 0, MAPS.length - 1); } catch { /* private window */ }
    if (!mapOpen(wanted)) wanted = 0;
    let opened = [];               // what was unlocked in this round and is not told yet: { name, color, left } seconds of its announcement
    let shut = [];                 // what is still locked in this round: { name, color, open }
    const power = () => FITS[OUTFITS[outfit].id];
    const audiSeconds = () => (power().audi || PERKS.audi).seconds;
    let hero; let opps; let shots; let bombs; let fires; let drops; let bodies; let bits; let floats; let casings;
    let time; let score; let clock; let camera; let shake; let siren; let combo;
    let friends;                   // the other fits of the perk Glo Gang
    let wave;                      // how many times SWAT came
    let guests = [1];              // the fits that come with Glo Gang
    const another = () => { const all = OUTFITS.map((_, i) => i).filter((i) => i !== outfit && unlocked(i)).sort(() => Math.random() - 0.5); return Array.from({ length: power().gang || 1 }, (_, i) => all[i % all.length]); };
    let level; let exp; let loot = null; let offers = []; let chosenPerk = 0; let perkCards = [];
    let slow; let flash; let note; let trail;      // seconds of the lean, white light of the nuke, what to tell, steps behind a fast hero
    let tossed = [];               // the bottles of a boss in the air
    let slugs = [];                // the shots and the baseballs of a boss
    let balls = []; let waves = []; // his basketballs and the waves from his landings
    let prize = '';                // the name of the boss whose skill is being chosen
    let last = null;               // result of the last finished round
    let best = null;               // the best round since the game was opened
    let record = 0;
    try { record = Number(localStorage.getItem('sosa')) || 0; } catch { /* private window */ }

    function reset() {
      const [startX, startY] = GROUNDS[ground1].start;
      hero = { x: startX, y: startY, angle: Math.PI / 2, health: 100, full: 100, skills: {}, bling: 0, weapon: 'glock', ammo: Infinity, before: null, wait: 0, step: 0, moving: false, hurt: 0, kick: 0, look: 0, target: null, hand: 1, armor: 0, burnt: 0, leans: 0, belly: 0, xanny: 0, shocks: 0, fast: 0, rush: 1, pills: 0, pocket: null, safe: 0, almost: false, geek: false, ammoLeft: 0, boom: 0, vampire: 0, feds: 0, mini: 0, car: 0, speed: 0, leap: 0, thrown: null, rammed: false };
      friends = []; level = 1; exp = 0; opened = [];
      shut = [...OUTFITS.map((o, i) => ({ name: `${o.name} FIT`, color: o.color, open: () => unlocked(i) })), ...MAPS.map((o, i) => ({ name: o.name, color: o.color, open: () => mapOpen(i) }))].filter((one) => !one.open());
      slow = 0; flash = 0; note = null; trail = [];
      opps = []; shots = []; bombs = []; fires = []; tossed = []; balls = []; waves = []; slugs = []; drops = []; bodies = []; bits = []; floats = []; casings = [];
      time = 0; shake = 0; siren = 0;
      score = { points: 0, opps: 0, snitches: 0, feins: 0, gang: 0, police: 0, bosses: 0 };
      combo = { count: 0, left: 0 };
      clock = { snitch: 0.6, fein: FEIN.first, runners: between(...RUNNERS.from), rage: between(...RAGE.from), police: 20, quiet: 0, ways: 0, second: 1, throwable: 20, gift: 9, drugs: 4, swat: SWAT.every, warned: false, team: null };
      clock.boss = { id: BOSSES[MAPS[ground1].id] ? 'waits' : 'none', since: 0, roll: 0, calm: 0, prize: 0, banner: 0 };      // id: none, waits, called, here or done
      prize = '';
      // Only for trying a boss out: he comes after so many seconds and the player has something to shoot with.
      if (trial) { hero.weapon = 'uzi'; hero.ammo = full('uzi') * 2; }
      wave = 0; guests = another();
      camera = { x: hero.x - W / 2, y: hero.y - H / 2 };
      if (ground.width !== WORLD.w || ground.height !== WORLD.h) { ground.width = WORLD.w; ground.height = WORLD.h; }
      marks.drawImage(street, 0, 0);
      findWays(hero.x, hero.y);
      if (power().perk) usePerk(power().perk);
      if (power().skill) useSkill(power().skill);
    }

    /* ----- Input ----- */

    const held = new Set();
    let firing = false;
    const stick = { id: null, dx: 0, dy: 0 };      // it stays in its place, only the knob moves
    const sight = { id: null, dx: 0, dy: 0 };      // the right one shoots as long as a finger holds it and turns the hero where it leans
    const aiming = () => sight.id !== null && hero.car <= 0 && Boolean(sight.dx || sight.dy);
    let tapped = false;            // a press that has not made its shot yet, or [the angle] when the finger is already up
    let trigger = null;            // the pressed button of a mouse
    function letGo() { stick.id = sight.id = null; stick.dx = stick.dy = sight.dx = sight.dy = 0; held.clear(); firing = tapped = false; trigger = null; }

    const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
    function wish() {
      let x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0) + stick.dx;
      let y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0) + stick.dy;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      return [x, y, l];
    }

    /* ----- Rules ----- */

    const has = (skill) => hero.skills[skill] || 0;
    // loot: the kinds of the offered cards when they come from a duffle bag
    const isGun = (kind) => Boolean(WEAPONS[kind]) && !WEAPONS[kind].throws;
    const carried = () => (WEAPONS[hero.weapon].throws ? hero.before : hero);       // the only weapon, also while a throwable is in the hand
    const bare = () => ['glock', 'dual'].includes(carried().weapon);
    const reload = (add) => { const w = carried(); w.ammo = Math.min(full(w.weapon) * 2, w.ammo + add); };
    const roomy = () => carried().ammo < full(carried().weapon) * 2;               // false with a Glock without limit
    // Whether the player picks it up just by walking over it. Another weapon than a Glock changes only when he says so.
    function wants({ kind }) {
      if (kind === 'mag') return roomy();
      if (kind === 'potion') return hero.health < hero.full;
      if (!WEAPONS[kind]) return true;
      if (hero.mini > 0 || hero.car > 0) return false;
      if (WEAPONS[kind].throws) return !WEAPONS[hero.weapon].throws && !hero.pocket;
      return carried().weapon === kind ? roomy() : bare();
    }
    // The weapon on the ground that he can change for his own
    function swap() {
      if (hero.mini > 0 || hero.car > 0 || bare()) return null;
      let near = null; let least1 = 22;
      for (const i of drops) { const d = Math.hypot(i.x - hero.x, i.y - hero.y); if (isGun(i.kind) && i.kind !== carried().weapon && d < least1 && i.age < i.life) { near = i; least1 = d; } }
      return near;
    }
    function arm(kind, ammo) {
      const w = carried();
      if (w.weapon === kind) reload(ammo); else {
        w.weapon = kind; w.ammo = ammo;                               // the old one is gone for good
      }
      hero.wait = Math.max(hero.wait, 0.15);
      const { name } = WEAPONS[inHand(kind)];
      float(name, hero.x - wide(name) / 2, hero.y - 40, '#ffcf3f');
      sound.pick();
    }
    function change() {
      const item = state === 'playing' && swap();
      if (!item) return;
      drops = drops.filter((i) => i !== item);
      arm(item.kind, full(item.kind));
    }
    // Only so many weapons and bullets lie around, and never two weapons on one place.
    const crowded = (kind) => (kind === 'mag' ? drops.filter((i) => i.kind === 'mag').length >= ON_GROUND.mags : isGun(kind) && drops.filter((i) => isGun(i.kind)).length >= ON_GROUND.guns);
    const heaped = (kind, x, y) => isGun(kind) && drops.some((i) => isGun(i.kind) && Math.hypot(i.x - x, i.y - y) < ON_GROUND.apart);
    const stacked = (skill) => (has(skill) ? SKILLS[skill].more + (has(skill) - 1) * SKILLS[skill].next : 0);
    const offered = (skill) => !has(skill) || (SKILLS[skill].many && stacked(skill) + SKILLS[skill].next <= (SKILLS[skill].most || Infinity) + 1e-9);
    const drugLeft = (kind) => ({ pill: hero.fast, lean: slow, joint: hero.safe, xanny: hero.xanny })[kind];
    function setDrugs(change) {
      hero.fast = change(hero.fast); hero.safe = change(hero.safe); slow = change(slow);
    }
    const seconds = (kind) => EXTRAS[kind].seconds * (has('geeked') && EXTRAS[kind].drug && !EXTRAS[kind].steady ? SKILLS.geeked.more : 1);
    const paired = (kind) => has('hitman') || (kind === 'glock' && !!power().two);      // one in each hand
    const inHand = (kind) => (paired(kind) && PAIR[kind]) || kind;
    const full = (kind) => (WEAPONS[kind].throws ? 1 : Math.round((WEAPONS[inHand(kind)].ammo + (power().ammo || 0)) * (1 + stacked('strapped'))));
    const walking = () => PLAYER_SPEED * (1 + stacked('force')) * (WEAPONS[gun()].walk || 1) * (hero.look > 0.2 ? WEAPONS[gun()].run || 1 : 1);      // look: 0.3 right after a shot
    const gun = () => (hero.mini > 0 ? 'minigun' : inHand(hero.weapon));

    const float = (text, x, y, color, size = 1) => { floats.push({ text, x, y, color, size, age: 0 }); if (floats.length > 24) floats.shift(); };
    function burst(x, y, z, count, colors, fast = 60) {
      if (calm) count = Math.ceil(count / 3);
      for (let i = 0; i < count && bits.length < 260; i++) {
        const a = Math.random() * TAU; const v = fast * between(0.3, 1);
        bits.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: between(10, 70), age: 0, life: between(0.25, 0.7), color: any(colors) });
      }
    }

    function seen(x, y, more = 14) { return x > camera.x - more && x < camera.x + W + more && y > camera.y - more && y < camera.y + H + more + 20; }
    /*
      Opps come from every side: from just outside of the picture, on a place from which they can walk to the player.
      The side with the fewest Opps has the best chance. At the edge of the block they come from the outside.
    */
    function gate() {
      const around = [1, 1, 1, 1];                               // right, down, left, up
      for (const o of opps) around[Math.round(Math.atan2(o.y - hero.y, o.x - hero.x) / TAU * 4 + 4) % 4]++;
      const places = [];
      for (let k = 0; k < 4; k++) {
        const found = [];
        for (let i = 0; i < 30 && found.length < 3; i++) {
          const out = between(20, 60); const u = Math.random();
          let x = k === 0 ? camera.x + W + out : k === 2 ? camera.x - out : camera.x + u * W;
          const y = k === 1 ? camera.y + H + 26 + out : k === 3 ? camera.y - out + 4 : camera.y + u * H;
          if (y < TOP) { const [a, b] = any(ALLEYS); x = clamp(x, a + 9, b - 9); }        // between the houses
          if (x < -40 || x > WORLD.w + 40 || y < -30 || y > WORLD.h + 26 || seen(x, y)) continue;
          const cell = cellOf(x, y);
          if (!blocked[cell] && way[cell] < 1e8 && !SOLID.some((s) => x > s.x - 5 && x < s.x + s.w + 5 && y > s.y - 5 && y < s.y + s.h + 5)) found.push([x, y]);
        }
        if (found.length) places.push([any(found), 1 / around[k] ** 1.5]);
      }
      let luck = Math.random() * places.reduce((sum, p) => sum + p[1], 0);
      for (const [at, share] of places) { luck -= share; if (luck <= 0) return at; }
      const y1 = GROUNDS[ground1].doors ? (GROUNDS[ground1].doors[0] + GROUNDS[ground1].doors[1]) / 2 : 260;
      return hero.x > WORLD.w / 2 ? [-24, y1] : [WORLD.w + 24, y1];
    }
    function someFein() { const gone = Math.random() < FEIN.gone.share; return any(FEINS.map((_, i) => i).filter((i) => Boolean(FEINS[i].gone) === gone)); }
    function enter(kind, at = gate(), who = kind === 'fein' ? someFein() : Math.floor(Math.random() * LOOKS[kind].length)) {
      const hard = graph(GROW.pace, time);
      const police = kind === 'police'; const swat = kind === 'swat'; const gang = kind === 'gang'; const [share, from] = swat ? [1, 0] : RATES.armed[kind] || [0, 0];
      // Their few lives can not grow by a tenth, so a part of them gets a whole one more. On average it is exact.
      const base = swat ? SWAT.life : police ? since1(GROW.police, time) : gang ? since1(GANG.life, time) : lives(time, Math.random());
      const life = Math.floor(base * (1 + TOUGHER.more * Math.floor(level / TOUGHER.every)) + Math.random());
      const runs = kind === 'snitch' && time >= clock.runners && Math.random() < graph(RUNNERS.share, time);
      opps.push({
        kind, who, runs, wave: swat ? wave : 0, x: at[0] + between(-6, 6), y: at[1] + between(-6, 6),
        speed: runs ? mix(...GROW.speed.police, hard) * RUNNERS.speed + between(-3, 3) : swat ? SWAT.speed + between(-3, 3)  : mix(...GROW.speed[kind], hard) * (LOOKS[kind][who].gone ? FEIN.gone.speed : 1) + (kind === 'snitch' ? between(-5, 7) : between(-3, 3)),
        armed: gang ? LOOKS.gang[who].weapon === 'bat' : kind === 'snitch' ? Math.random() < bats(time) : time >= from && Math.random() < share, life, full: life, angle: 0, step: Math.random() * STEPS, punch: 0, wait: 0, hurt: 0, vx: 0, vy: 0, sway: Math.random() * TAU, far: 0,
      });
    }

    const theBoss = () => opps.find((o) => o.kind === 'boss' && !o.gone);
    function bossTime(dt) {
      const b = clock.boss;
      if (b.id === 'here') return true;
      if (b.calm > 0) { b.calm -= dt; return true; }
      if (b.id === 'waits') {
        if (trial) { if (time >= trial) b.id = 'called'; } else if (level >= BOSS.from) {
          if (!b.since) b.since = time;
          if ((b.roll -= dt) <= 0) { b.roll += BOSS.roll; if (Math.random() * 100 < bossChance(level, (time - b.since) / 60)) b.id = 'called'; }
        }
      }
      if (b.id !== 'called') return false;
      // A SWAT team that is heard already comes first and has to fall.
      if (clock.warned || clock.team || opps.some((o) => o.kind === 'swat')) return false;
      bossComes();
      return true;
    }
    function bossComes() {
      const at = gate(); const id = MAPS[ground1].id; const about = BOSSES[id];
      clock.boss.id = 'here'; clock.boss.banner = 2.6;
      opps.push({ kind: 'boss', who: Object.keys(BOSSES).indexOf(id), about, x: at[0], y: at[1], speed: about.speed, armed: true, life: about.life, full: about.life, angle: Math.atan2(hero.y - at[1], hero.x - at[0]), step: 0, punch: 0, wait: 0.5, hurt: 0, vx: 0, vy: 0, sway: 0, far: 0, act: '', left: 0, rush: 2.5, again: 0, guns: 0, wild: false });
      note = { text: `${about.name} is here. Only the Feins still come.`, until: time + 4 };
      if (!calm) shake = Math.max(shake, 7);
      sound.king();
    }
    // A free place near him in this direction, where the player can walk
    function freePlace(o, angle, far) {
      for (let k = 0; k < 14; k++) {
        const a = angle + k * 0.5; const r = far * (1 - k * 0.05); const x = o.x + Math.cos(a) * r; const y = o.y + Math.sin(a) * r * 0.8;
        if (x > 14 && x < WORLD.w - 14 && y > TOP + 10 && y < FLOOR - 10 && !blocked[cellOf(x, y)] && way[cellOf(x, y)] < 1e8) return { x, y };
      }
      return { x: o.x, y: o.y };
    }
    // One weapon for every part of BOSS.guns under which his life fell, with the same shares as from the Opps. It falls towards the player.
    function bossDrops(o) {
      while (o.life > 0 && o.guns < BOSS.guns.length && o.life <= o.full * BOSS.guns[o.guns]) {
        o.guns++;
        const pool = Object.fromEntries(Object.entries(RATES.fromOpp).filter(([kind]) => isGun(kind) && kind !== carried().weapon));
        for (const [kind, { opp }] of Object.entries(power().drops || {})) if (kind !== carried().weapon) pool[kind] = opp;
        const kind = chosen(pool, Object.values(pool).reduce((a, b) => a + b, 0)) || 'uzi';
        putDown(kind, freePlace(o, Math.atan2(hero.y - o.y, hero.x - o.x), 36), BOSS.gunLife);
        sound.pick();
      }
    }
    function bossFalls(o) {
      const b = clock.boss; b.id = 'done'; b.calm = BOSS.calm; b.prize = 1.4;
      score.points += POINTS.boss;
      float(`+${POINTS.boss}`, o.x - wide(`+${POINTS.boss}`, 2) / 2, o.y - 70, '#ffcf3f', 2);
      tossed = []; balls = []; waves = []; slugs = []; fires = fires.filter((f) => !f.boss);
      const turn1 = Math.random() * TAU;
      for (let i = 0; i < BOSS.mags; i++) putDown('mag', freePlace(o, turn1 + i / BOSS.mags * TAU, 30), BOSS.magLife);
      if (Math.random() < BAG.chance) { putDown('bag', o, BAG.life); float(EXTRAS.bag.name, o.x - wide(EXTRAS.bag.name) / 2, o.y - 50, BAG.unique.color); }
      burst(o.x, o.y, 30, 60, ['#ffcf3f', '#fff3a8', '#ffffff', '#cf2c3f'], 150);
      if (!calm) shake = 12;
      sound.blast();
    }
    // Everybody on the side of the player whom he hits. test: whether he is in the way
    function smash(o, damage, test, power1) {
      if (state !== 'playing') return;
      for (const who of [hero, ...friends]) {
        if (!test(who)) continue;
        if (who === hero && hero.car <= 0 && hero.leap <= 0 && hero.safe <= 0) { const dx = who.x - o.x; const dy = who.y - o.y; const d = Math.hypot(dx, dy) || 1; hero.thrown = [dx / d * power1, dy / d * power1]; if (!calm) shake = Math.max(shake, 8); }
        struck(o, who, damage * rage(time, clock.rage));
      }
    }
    // He goes back from the player where there is the most room. Slower than the player, so he can be caught.
    function keepAway(o, dt, whom, d) {
      o.angle += turn(o.angle, Math.atan2(whom.y - o.y, whom.x - o.x)) * Math.min(1, dt * 7);
      if (d > o.about.keeps[0]) return;
      let best = -1e9; let go = null;
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * TAU; const x = o.x + Math.cos(a) * 34; const y = o.y + Math.sin(a) * 34;
        if (x < 20 || x > WORLD.w - 20 || y < TOP + 14 || y > FLOOR - 12 || free(o.x, o.y, x, y, 6) < 1) continue;
        const room = Math.hypot(whom.x - x, whom.y - y) + (o.flee !== undefined && Math.abs(turn(o.flee, a)) < 0.6 ? 8 : 0);
        if (room > best) { best = room; go = a; }
      }
      if (go === null) return;
      o.flee = go; o.x += Math.cos(go) * o.speed * dt; o.y += Math.sin(go) * o.speed * dt; o.step = (o.step + dt * o.speed * 0.1) % STEPS;
    }
    // One at the player, one where he is going, the others beside him
    function throwBottles(o, toss, whom) {
      const [x, y] = whom === hero ? wish() : [0, 0]; const turn1 = Math.random() * TAU; const count1 = toss.count[o.wild ? 1 : 0];
      for (let i = 0; i < count1; i++) {
        const a = turn1 + i * 2.3; const [u, v] = i === 0 ? [0, 0] : i === 1 && (x || y) ? [x * 62, y * 62] : [Math.cos(a) * 58, Math.sin(a) * 46];
        const part = Math.min(1, free(whom.x, whom.y, whom.x + u, whom.y + v, 4));        // not into a wall
        tossed.push({ about: toss, hot: !toss.ball || o.wild, from: [o.x, o.y], to: [clamp(whom.x + u * part, 16, WORLD.w - 16), clamp(whom.y + v * part, TOP + 12, FLOOR - 8)], age: -i * 0.12, fly: toss.fly });
      }
      sound.pick();
    }
    function bottles(dt) {
      for (const b of tossed) {
        b.age += dt;
        if (b.age < b.fly) continue;
        b.done = true; const [x, y] = b.to; const { reach, damage, fire: f } = b.about;
        if (b.hot) ignite({ x, y }, { boss: f, reach }); else { sound.bump(); if (!calm) shake = Math.max(shake, 5); burst(x, y, 4, 20, ['#8b8892', '#c2c6d2', '#ffffff'], 110); }
        smash({ x, y }, damage, (who) => { const hit = Math.hypot(who.x - x, (who.y - y) * 1.35) < reach; if (hit) who.burnt = time + f.tick; return hit; }, 120);
      }
      tossed = tossed.filter((b) => !b.done);
      // Whoever of the player's side stands in his fire
      for (const f of fires) if (f.boss && state === 'playing') for (const who of [hero, ...friends]) {
        if (Math.hypot(who.x - f.x, (who.y - f.y) * 1.35) > f.reach || f.age > f.boss.seconds - 0.4 || (who.burnt || 0) > time) continue;
        who.burnt = time + f.boss.tick; struck(null, who, f.boss.damage * rage(time, clock.rage));
      }
    }
    // The ways of a fan of shots
    const fan = (o) => { const { shots: n, wide: w } = o.about.spray; const k = o.wild ? 1 : 0; return Array.from({ length: n[k] }, (_, i) => o.way + (i / (n[k] - 1) - 0.5) * w[k]); };
    function spray(o) {
      const { spray: about } = o.about; const hits = new Map();
      for (const a of fan(o)) slugs.push({ about, hits, x: o.x + Math.cos(a) * 12, y: o.y + Math.sin(a) * 9, vx: Math.cos(a) * about.speed, vy: Math.sin(a) * about.speed, left: about.reach });
      if (about.ball) sound.bump(); else sound.spas();
      if (!calm) shake = Math.max(shake, 5);
    }
    function flies(dt) {
      for (const b of slugs) {
        const x = b.x + b.vx * dt; const y = b.y + b.vy * dt; b.left -= b.about.speed * dt;
        if (free(b.x, b.y, x, y) < 1 || x < 4 || x > WORLD.w - 4 || y < TOP || y > FLOOR) { b.left = 0; burst(b.x, b.y, 13, 3, ['#ffffff', '#c2c6d2'], 40); sound.clank(); continue; }
        b.x = x; b.y = y;
        smash({ x: x - b.vx * 0.05, y: y - b.vy * 0.05 }, b.about.damage, (who) => { if (b.left <= 0 || Math.hypot(who.x - x, who.y - y) > 9 || (b.hits.get(who) || 0) >= b.about.most) return false; b.hits.set(who, (b.hits.get(who) || 0) + 1); b.left = 0; return true; }, b.about.ball ? 130 : 70);
      }
      slugs = slugs.filter((b) => b.left > 0);
    }
    function throwBalls(o, whom) {
      const { ball: b } = o.about; const count1 = b.count[o.wild ? 1 : 0]; const way1 = Math.atan2(whom.y - o.y, whom.x - o.x);
      for (let i = 0; i < count1; i++) { const a = way1 + (count1 > 1 ? (i - 0.5) * 0.5 : 0); balls.push({ about: b, x: o.x, y: o.y, vx: Math.cos(a) * b.speed, vy: Math.sin(a) * b.speed, age: 0 }); }
      sound.bump();
    }
    function bounces(dt) {
      for (const b of balls) {
        b.age += dt;
        const x = b.x + b.vx * dt; const y = b.y + b.vy * dt;
        const beside = x < 12 || x > WORLD.w - 12 || free(b.x, b.y, x, b.y, 4) < 1; const over = y < TOP + 10 || y > FLOOR - 6 || free(b.x, b.y, b.x, y, 4) < 1;
        if (beside) b.vx = -b.vx; else b.x = x;
        if (over) b.vy = -b.vy; else b.y = y;
        if (!beside && !over && free(b.x - b.vx * dt, b.y - b.vy * dt, b.x, b.y, 4) < 1) { b.x -= b.vx * dt; b.y -= b.vy * dt; b.vx = -b.vx; b.vy = -b.vy; }      // straight into a corner
        if ((beside || over) && seen(b.x, b.y, 0)) sound.bump();
        smash({ x: b.x - b.vx * 0.05, y: b.y - b.vy * 0.05 }, b.about.damage, (who) => { if (b.done || Math.hypot(who.x - b.x, (who.y - b.y) * 1.2) > 13) return false; b.done = true; return true; }, 200);
        if (b.age > b.about.seconds) b.done = true;
        if (b.done) burst(b.x, b.y, 8, 10, ['#ff9d3b', '#d9651a', '#ffd08a'], 70);
      }
      balls = balls.filter((b) => !b.done);
      for (const w of waves) {
        const was = w.r; w.r += w.about.speed * dt;
        smash(w, w.about.damage, (who) => { const d = Math.hypot(who.x - w.x, (who.y - w.y) * 1.35); if (w.met.has(who) || d > w.r || d < was - 6) return false; w.met.add(who); return true; }, 140);
      }
      waves = waves.filter((w) => w.r < w.about.reach);
    }
    // What a boss does. act: '' walks, lift and swing: hits around himself, aim and rush: runs at the player, stun, throw: bottles or a ball, crouch and air: jumps on the player, rest
    function reign(o, dt, whom) {
      const { swing, rush, toss, dunk, ball: ball1, spray: shots1, homer, cycle, name } = o.about; const again = (toss || o.about).every[o.wild ? 1 : 0]; const dx = whom.x - o.x; const dy = whom.y - o.y; const d = Math.hypot(dx, dy) || 1;
      const start = (act, left) => { o.act = act; o.left = left; };
      const inReach = (who, part = 1) => Math.hypot(who.x - o.x, (who.y - o.y) * 1.35) < swing.reach * part;
      if (!o.wild && o.life < o.full * BOSS.wild) {
        o.wild = true; o.speed = o.about.fast; o.rush = Math.min(o.rush, 0.5);
        float(`${name} IS MAD`, o.x - wide(`${name} IS MAD`, 2) / 2, o.y - 78, '#ff4a55', 2); if (!calm) shake = Math.max(shake, 6); sound.king();
        for (let i = 0; i < (o.about.feins || 0); i++) enter('fein');
        if (o.about.cops) { for (let i = 0; i < o.about.cops; i++) enter('police'); siren = 2.6; sound.siren(); }
      }
      o.left -= dt; o.rush -= dt;
      const inside = (x, y) => x > 12 && x < WORLD.w - 12 && y > TOP + 6 && y < FLOOR - 4;
      if (o.act === 'lift') {
        if (o.left <= 0) { start('swing', 0.3); sound.bump(); smash(o, swing.damage, (who) => inReach(who), 260); }
      } else if (o.act === 'aim') {
        if (o.left > 0.25) o.way = Math.atan2(dy, dx);              // then the way is fixed and there is time to step aside
        o.angle = o.way; o.step = (o.step + dt * 14) % STEPS;
        if (Math.random() < dt * 20) bits.push({ x: o.x - Math.cos(o.way) * 8, y: o.y, z: 2, vx: -Math.cos(o.way) * 40, vy: -Math.sin(o.way) * 30, vz: 30, age: 0, life: 0.4, color: '#8b8892' });
        if (o.left <= 0) { start('rush', (d + rush.past) / rush.speed); o.met = new Set(); sound.motor(1); }
      } else if (o.act === 'rush') {
        const x = o.x + Math.cos(o.way) * rush.speed * dt; const y = o.y + Math.sin(o.way) * rush.speed * dt;
        o.step = (o.step + dt * 24) % STEPS;
        if (free(o.x, o.y, x, y, 6) < 1 || !inside(x, y)) {
          start('stun', rush.stun); o.again = 0; if (!calm) shake = Math.max(shake, 9); sound.bump();
          burst(o.x + Math.cos(o.way) * 12, o.y + Math.sin(o.way) * 12, 14, 24, ['#8b8892', '#c2c6d2', '#ffffff'], 110);
        } else {
          o.x = x; o.y = y;
          smash(o, rush.damage, (who) => { if (o.met.has(who) || Math.hypot(who.x - o.x, who.y - o.y) > rush.wide) return false; o.met.add(who); return true; }, 330);
          if (o.left <= 0) { if (o.again > 0) { o.again--; start('aim', rush.again); } else start('rest', 0.6); }
        }
      } else if (o.act === 'spray') {
        if (o.left > 0.3) o.way = Math.atan2(dy, dx);
        o.angle = o.way;
        if (o.left <= 0) { spray(o); o.rush = again; if (shots1.ball) start('swing', 0.3); else start('rest', 0.5); }
      } else if (o.act === 'homer') {
        o.angle = Math.atan2(dy, dx);
        if (o.left <= 0) { throwBottles(o, homer, whom); sound.bump(); o.rush = again; start('swing', 0.3); }
      } else if (o.act === 'throw') {
        o.angle = Math.atan2(dy, dx);
        if (o.left <= 0) { if (ball1) throwBalls(o, whom); else throwBottles(o, toss, whom); start('rest', 0.35); }
      } else if (o.act === 'crouch') {
        o.angle = Math.atan2(dy, dx);
        if (o.left <= 0) { start('air', dunk.fly); o.goal = [whom.x, whom.y]; sound.motor(1); }
      } else if (o.act === 'air') {
        if (o.left > dunk.fixed) o.goal = [clamp(whom.x, 16, WORLD.w - 16), clamp(whom.y, TOP + 12, FLOOR - 8)];
        const part = Math.min(1, dt / Math.max(dt, o.left + dt)); o.x += (o.goal[0] - o.x) * part; o.y += (o.goal[1] - o.y) * part;
        if (o.left <= 0) {
          [o.x, o.y] = o.goal; if (!calm) shake = Math.max(shake, 10); sound.blast(); burst(o.x, o.y, 3, 26, ['#8b8892', '#c2c6d2', '#ffffff'], 120);
          const met = new Set();
          smash(o, dunk.damage, (who) => { if (Math.hypot(who.x - o.x, (who.y - o.y) * 1.35) >= dunk.reach) return false; met.add(who); return true; }, 300);
          waves.push({ about: dunk.wave, x: o.x, y: o.y, r: dunk.reach, met });
          if (--o.again > 0) start('crouch', dunk.warn); else start('rest', dunk.rest);
        }
      } else if (o.act && o.left <= 0) {
        if (o.act === 'swing') o.wait = swing.wait; else o.rush = again;
        o.act = '';
      } else if (!o.act && state === 'playing') {
        if (o.wait <= 0 && inReach(whom, 0.8)) { start('lift', swing.warn); o.angle = Math.atan2(dy, dx); } else if (cycle && o.rush <= 0 && d < o.about.far && seen(o.x, o.y, 0) && inside(o.x, o.y)) {
          // By turns. What needs a free way is left out without one.
          const open = free(o.x, o.y, whom.x, whom.y, 6) === 1; let act = cycle[o.turn = ((o.turn ?? -1) + 1) % cycle.length];
          if (!open || (act === 'rush' && (d < rush.near || d > rush.far))) act = open ? 'spray' : 'homer';
          o.way = Math.atan2(dy, dx);
          if (act === 'rush') { start('aim', rush.warn); o.again = o.wild ? 1 : 0; } else start(act, o.about[act].warn);
        } else if (shots1 && !cycle && o.rush <= 0 && d < shots1.far && seen(o.x, o.y, 0) && free(o.x, o.y, whom.x, whom.y, 5) === 1) { start('spray', shots1.warn); o.way = Math.atan2(dy, dx); } else if (dunk && o.rush <= 0 && d < dunk.far && seen(o.x, o.y, 0)) {
          // By turns. Without a free way to the player he jumps.
          o.ball = !o.ball && free(o.x, o.y, whom.x, whom.y, 5) === 1;
          if (o.ball) start('throw', ball1.warn); else { o.again = dunk.times[o.wild ? 1 : 0]; start('crouch', dunk.warn); }
        } else if (toss && o.rush <= 0 && d < toss.far && seen(o.x, o.y, 0)) start('throw', toss.warn); else if (o.about.keeps && seen(o.x, o.y, 0) && d < o.about.keeps[free(o.x, o.y, whom.x, whom.y, 6) === 1 ? 1 : 0]) keepAway(o, dt, whom, d); else if (rush && o.rush <= 0 && d > rush.near && d < rush.far && seen(o.x, o.y, 0) && inside(o.x, o.y) && free(o.x, o.y, whom.x, whom.y, 6) === 1) { start('aim', rush.warn); o.way = Math.atan2(dy, dx); o.again = o.wild ? 1 : 0; } else if (d > 26) {
          let to = [dx / d, dy / d];
          if (d > 150 || free(o.x, o.y, whom.x, whom.y, 7) < 1) { const go = wayFrom(o.x, o.y); if (go) { const l = Math.hypot(go[0] - o.x, go[1] - o.y) || 1; to = [(go[0] - o.x) / l, (go[1] - o.y) / l]; } }
          o.x += to[0] * o.speed * dt; o.y += to[1] * o.speed * dt;
          o.angle += turn(o.angle, Math.atan2(to[1], to[0])) * Math.min(1, dt * 7);
          o.step = (o.step + dt * o.speed * 0.1) % STEPS;
        }
      }
    }

    function spawn(dt) {
      const crowd = MAPS[ground1].crowd || 1; const full = most(time) * crowd;
      // A fein who does not fit in waits for the next free place, before the snitches.
      clock.fein -= dt;
      if (clock.fein <= 0 && opps.length < full) { enter('fein'); clock.fein = feinWait(level) / crowd * between(0.7, 1.3); }
      const rest = resting(time);
      if (clock.rest && !rest) clock.snitch = Math.min(clock.snitch, 0.3);         // the next wave starts right away
      clock.rest = rest;
      // While a boss is here, and a while after him, nobody else comes and their clocks stand still.
      if (!bossTime(dt)) {
      if (opps.length < Math.floor(least(time) * crowd)) clock.snitch = Math.min(clock.snitch, graph(LEAST.wait, time));
      clock.snitch -= dt;
      if (clock.snitch <= 0) {
        const count1 = (kind) => opps.filter((o) => o.kind === kind).length;
        const gang = time >= GANG.share[0][0] && Math.random() < graph(GANG.share, time) && count1('gang') + 1 <= count1('snitch') * GANG.most;
        if (opps.length < full) enter(gang ? 'gang' : 'snitch');
        clock.snitch = snitchWait(time) / crowd * between(0.7, 1.3) * (rest ? WAVE.slower : 1);
      }
      clock.quiet -= dt;
      if (clock.quiet <= 0) clock.police -= dt;
      clock.swat -= dt;
      if (clock.swat <= SWAT.warning && !clock.warned) {
        clock.warned = true; siren = SWAT.warning + 2; sound.truck();
        float('SWAT INCOMING', hero.x - wide('SWAT INCOMING', 2) / 2, hero.y - 44, '#8fc4ff', 2);
      }
      if (clock.swat <= 0) {
        wave++;
        clock.team = { wave, left: SWAT.count(wave), at: gate(), next: 0 };
        clock.swat += SWAT.every; clock.warned = false;
        shake = Math.max(shake, 4); sound.siren();
      }
      if (clock.team && (clock.team.next -= dt) <= 0) {
        const team = clock.team; const [x, y] = team.at;
        // Their place must not be on the screen.
        if (x > camera.x - 12 && x < camera.x + W + 12 && y > camera.y - 8 && y < camera.y + H + 30) team.at = gate();
        enter('swat', team.at); team.next = SWAT.apart;
        if (--team.left <= 0) clock.team = null;
      }
      if (clock.police <= 0) {
        const room = mostPolice(time) - opps.filter((o) => o.kind === 'police').length;
        for (let i = 0; i < Math.min(room, squad(time)); i++) enter('police');
        if (room > 0) { siren = 2.6; float('5-0!', hero.x - 8, hero.y - 44, '#8fc4ff', 2); sound.siren(); }
        clock.police = policeWait(time) * between(0.85, 1.2);
      }
      }
      // Sometimes something lies on the street
      clock.throwable -= dt;
      if (clock.throwable <= 0) { lay(any(THROWABLES)); clock.throwable = between(...RATES.throwableEvery); }
      clock.gift -= dt;
      if (has('dealer') && (clock.drugs -= dt) <= 0) { lay(chosen(RATES.drugs, 100)); clock.drugs = between(...RATES.drugsEvery) * (power().dealt || 1); }
      if (clock.gift <= 0) { lay(chosen(...streetPool())); clock.gift = between(...RATES.streetEvery); }
    }
    function lay(kind) {
      if (!kind) return;
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * TAU; const r = between(60, 150);
        const x = hero.x + Math.cos(a) * r; const y = hero.y + Math.sin(a) * r;
        if (x > 20 && x < WORLD.w - 20 && y > TOP + 12 && y < FLOOR - 12 && !blocked[cellOf(x, y)] && way[cellOf(x, y)] < 1e8 && !heaped(kind, x, y)) { drops.push({ kind, x, y, age: 0, life: 18 }); return; }
      }
    }

    // One of the things by its share. What is missing to the total is nothing.
    function chosen(rates, total) {
      let luck = Math.random() * total;
      for (const [kind, rate] of Object.entries(rates)) { luck -= rate; if (luck < 0) return kind === 'throwable' ? any(THROWABLES) : kind; }
      return null;
    }
    function streetPool() {
      const pool = { ...RATES.street };
      if (hero.health < hero.full * RATES.streetLow.under) pool.potion = RATES.streetLow.potion;
      for (const [kind, { street }] of Object.entries(power().drops || {})) pool[kind] = street;
      for (const kind of Object.keys(pool)) if (crowded(kind)) delete pool[kind];
      return [pool, Object.values(pool).reduce((a, b) => a + b, 0)];
    }
    function drop(opp) {
      if (opp.kind === 'swat') return;                              // only the bag, from the last one
      const only = RATES.only[opp.kind];
      const rates = { ...(only || RATES.fromOpp) };
      if (!only) for (const [kind, { opp: rate }] of Object.entries(power().drops || {})) rates[kind] = rate;
      if (!only && hero.health < hero.full * 0.4) rates.potion += RATES.lowHealth;
      if (opp.kind === 'police' || opp.kind === 'gang') for (const drug of DRUGS) delete rates[drug];
      const kind = chosen(rates, 1);
      if (kind && !crowded(kind) && !heaped(kind, opp.x, opp.y)) putDown(kind, opp, 14);
    }
    // What falls outside of the street could not be reached.
    function putDown(kind, { x, y }, life) { drops.push({ kind, x: clamp(x, 14, WORLD.w - 14), y: clamp(y, TOP + 10, FLOOR - 10), age: 0, life }); }
    // The last one of a SWAT wave may leave a duffle bag, no matter how he died.
    function lastOne(opp) {
      if (opp.kind !== 'swat' || (clock.team && clock.team.wave === opp.wave) || opps.some((o) => !o.gone && o.kind === 'swat' && o.wave === opp.wave) || Math.random() >= BAG.chance) return;
      putDown('bag', opp, BAG.life);
      note = { text: 'The SWAT team left a duffle bag.', until: time + 4 };
      float(EXTRAS.bag.name, opp.x - wide(EXTRAS.bag.name) / 2, opp.y - 44, BAG.unique.color);
    }
    function take(item) {
      item.age = 1e9;
      if (item.kind === 'potion') {
        hero.health = Math.min(hero.full, hero.health + POTION);
        float(`+${POTION}`, hero.x - 6, hero.y - 40, '#ff7f8f', 2);
        burst(hero.x, hero.y, 14, 12, ['#ff7f8f', '#ffe0e0', '#ee2f55']);
        sound.heal();
        return;
      }
      if (item.kind === 'mag') { reload(Math.ceil(full(carried().weapon) * EXTRAS.mag.part)); float('+AMMO', hero.x - 10, hero.y - 40, '#ffcf3f'); sound.pick(); return; }
      if (item.kind === 'bag') { openBag(); return; }
      const extra = EXTRAS[item.kind];
      if (extra) {
        // Another pill while the last one still works makes him faster, up to the most.
        if (item.kind === 'pill') { hero.pills = hero.fast > 0 ? Math.min(PILLS, hero.pills + 1) : 1; hero.rush = Math.min(extra.most, extra.more + (hero.pills - 1) * extra.next); rushUp(); }
        if (extra.drug && hero.almost) { hero.almost = false; hero.geek = true; }
        if (item.kind !== 'pill') float(extra.name, hero.x - wide(extra.name) / 2, hero.y - 40, ITEM_LIGHT[item.kind]);
        note = { text: extra.tell.replace(`${extra.seconds} seconds`, `${seconds(item.kind)} seconds`).replace('10%', `${Math.round(hero.rush * 100 - 100)}%`), until: time + 3.5 };
        sound.power();
        if (item.kind === 'pill') hero.fast = seconds('pill');
        if (item.kind === 'xanny') hero.xanny = seconds('xanny');
        if (item.kind === 'joint') hero.safe = seconds('joint');
        if (item.kind === 'bling') hero.bling = extra.seconds;
        if (item.kind === 'lean') {
          slow = seconds('lean'); hero.health = Math.min(hero.full, hero.health + extra.heals);
          if (++hero.leans >= BELLY.leans) {
            hero.leans = 0; hero.belly = BELLY.seconds;
            bellyUp(); tally('belly');
          }
        }
        if (item.kind === 'brick') exp += nextLevel(level);           // what was already collected stays
        if (item.kind === 'nuke') nuke();
        return;
      }
      if (!WEAPONS[item.kind].throws) { arm(item.kind, full(item.kind)); return; }
      const { name } = WEAPONS[item.kind];
      // Whoever is shooting goes on, the throwable comes into the hand when he lets go.
      hero.pocket = item.kind;
      if (shooting()) note = { text: `${name}: let go of ${touch ? 'the right stick' : trigger !== null ? 'the button' : 'Space'} to take it in your hand.`, until: time + 3 };
      float(name, hero.x - wide(name) / 2, hero.y - 40, '#ffcf3f');
      sound.pick();
    }

    const shooting = () => Boolean(firing || trigger !== null || sight.id !== null || tapped);
    function unpack() {
      if (!hero.pocket || shooting() || hero.mini > 0 || hero.car > 0) return;
      hero.before = { weapon: hero.weapon, ammo: hero.ammo };
      hero.weapon = hero.pocket; hero.ammo = full(hero.pocket); hero.wait = 0.15; hero.pocket = null;
    }

    // A crooked line of light from one place to another
    function bolt(x, y, x2, y2, life = 0.16) {
      const n = Math.max(3, Math.round(Math.hypot(x2 - x, y2 - y) / 11)); const points = [];
      for (let i = 0; i <= n; i++) { const off = i && i < n ? 7 : 0; points.push([mix(x, x2, i / n) + between(-off, off), mix(y, y2, i / n) + between(-off, off)]); }
      bits.push({ bolt: points, color: any(GEEKED_OUT.colors), age: 0, life });
    }
    function boltAround(near, far) {
      const a = Math.random() * TAU; const b = a + between(-0.5, 0.5); const c = [hero.x, hero.y - 14];
      bolt(c[0] + Math.cos(a) * near, c[1] + Math.sin(a) * near * 0.75, c[0] + Math.cos(b) * far, c[1] + Math.sin(b) * far * 0.75);
    }
    // Every drug at once
    function geekOut(dt) {
      const { name, reach, damage, after, colors } = GEEKED_OUT;
      hero.shocks -= dt;
      if (hero.shocks > 0 && Math.random() < dt * (calm ? 8 : 30)) boltAround(4, between(26, 60));
      if (!hero.geek && DRUGS.filter((kind) => drugLeft(kind) > 0).length < (power().drugs || GEEKED_OUT.needs)) return;
      hero.geek = false; hero.shocks = after; flash = 1; tally('geek');
      float(name, hero.x - wide(name, 2) / 2, hero.y - 62, colors[0], 2);
      note = { text: 'Fully geeked out: too many drugs at once.', until: time + 3 };
      for (const o of opps) if (Math.hypot(o.x - hero.x, o.y - hero.y) < reach) bolt(hero.x, hero.y - 14, o.x, o.y - 14, 0.45);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + between(-0.2, 0.2); bolt(hero.x, hero.y - 14, hero.x + Math.cos(a) * reach, hero.y - 14 + Math.sin(a) * reach * 0.75, between(0.25, 0.5)); }
      blast({ x: hero.x, y: hero.y }, { reach, damage, colors });
      bits.push({ ring: true, colors, r: 120, x: hero.x, y: hero.y, age: -0.12, life: 0.5 });
      if (!calm) shake = 18;
      sound.nuke(); sound.zap();
      setDrugs(() => 0); hero.xanny = 0;
      hero.health = hero.full;
    }
    // How many pills work together shows in the sign, in the waves and in the light around the player.
    const pillName = () => EXTRAS.pill.name + (hero.pills > 1 ? ` ${hero.pills}X` : '');
    function rushUp() {
      const size = hero.pills; const colors = ['#3df0e0', '#ffffff', '#1fa99c', '#8ff3ff'];
      float(pillName(), hero.x - wide(pillName(), size) / 2, hero.y - 36 - size * 6, size > 2 ? '#ffffff' : ITEM_LIGHT.pill, size);
      for (let k = 1; k < size; k++) bits.push({ ring: true, colors, r: 22 + k * 20, x: hero.x, y: hero.y, age: (k - 1) * -0.12, life: 0.45 });
      if (size > 1) burst(hero.x, hero.y, 14, size * 9, colors, 60 + size * 25);
      if (size > 2 && !calm) shake = Math.max(shake, 4);
    }
    // Purple waves go out from the player when the lean belly starts.
    function bellyUp() {
      float(BELLY.name, hero.x - wide(BELLY.name, 3) / 2, hero.y - 62, BELLY.color, 3);
      note = { text: `Lean belly: the Opps hurt you only half as much for ${BELLY.seconds} seconds.`, until: time + 4 };
      for (const [k, r] of [48, 84, 120].entries()) bits.push({ ring: true, colors: ['#a05aff', '#7a35d8', '#ffffff', '#c08aff'], r, x: hero.x, y: hero.y, age: k * -0.13, life: 0.6 });
      burst(hero.x, hero.y, 16, 46, ['#c08aff', '#a05aff', '#ffffff', '#7a35d8'], 170);
      if (!calm) shake = Math.max(shake, 8);
      sound.belly();
    }
    function nuke() {
      sound.nuke();
      flash = 1;
      if (!calm) shake = 16;
      for (const o of opps) { const a = Math.atan2(o.y - hero.y, o.x - hero.x); hurt(o, 99, Math.cos(a) * 120, Math.sin(a) * 120, { clean: true }); }
      opps = opps.filter((o) => !o.gone);
    }

    // The nearest Opp who is almost in the way of the shot
    function aim() {
      let angle = hero.angle; let least = 1e9;
      const reach = (WEAPONS[gun()].reach || 150) * 0.97;
      const help = touch ? AIM.stick : AIM.keys;
      const cone = help.angle + help.upright * Math.abs(Math.sin(hero.angle));
      for (const o of opps) {
        const dx = o.x - hero.x; const dy = o.y - hero.y; const d = Math.hypot(dx, dy);
        if (d > reach || d < 1 || o.act === 'air' || !seen(o.x, o.y, 0)) continue;
        const a = Math.atan2(dy, dx); const off = Math.abs(turn(hero.angle, a));
        // Close ones stand far to the side even when they are nearly in front, so they count by pixels too.
        if (off > cone && !(off < 1.4 && Math.sin(off) * d < help.beside)) continue;
        const cost = d + off * help.turns - (o === hero.target ? 18 : 0);      // stays with the same one for a while
        if (cost < least && free(hero.x, hero.y, o.x, o.y) === 1) { least = cost; angle = a; hero.next = o; }
      }
      hero.target = least < 1e9 ? hero.next : null;
      return angle;
    }
    function shoot(late = 0.016) {
      const kind = gun(); const w = WEAPONS[kind];
      const pace = hero.fast > 0 ? hero.rush : 1;
      hero.wait = Math.max(hero.wait, -late) + w.wait / pace;       // what the last frame was late counts, so the pace is exact
      const angle = aim();
      if (w.throws) {
        bombs.push({ kind, x: hero.x, y: hero.y, z: 18, vx: Math.cos(angle) * w.speed, vy: Math.sin(angle) * w.speed, vz: 62, age: 0 });
        // Always only one, unlimited ammo goes on with the weapon from before.
        ({ weapon: hero.weapon, ammo: hero.ammo } = hero.before || { weapon: 'glock', ammo: Infinity });
        hero.before = null;
        hero.wait = 0.45;
        sound.throwing();
        return;
      }
      fireFrom(hero, kind, angle, 'hero');
      if (!calm) shake = Math.max(shake, w.kick);
      if (hero.ammoLeft <= 0 && hero.mini <= 0 && --hero.ammo <= 0) { hero.weapon = 'glock'; hero.ammo = Infinity; float('EMPTY', hero.x - 9, hero.y - 40, '#a6aab8'); }
    }
    // by: hero or friend, only what the hero does himself heals him or explodes
    function fireFrom(who, kind, angle, by) {
      const w = WEAPONS[kind];
      who.hand = TWO[kind] ? -who.hand : 1;
      who.shot = angle; who.kick = Math.min(0.09, w.wait + 0.02); who.look = 0.3;
      for (let i = 0; i < w.pellets; i++) {
        const a = angle + (w.pellets > 1 ? mix(-1, 1, (i + Math.random()) / w.pellets) : between(-1, 1)) * w.spread;
        shots.push({ x: who.x, y: who.y, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, left: w.reach * between(0.85, 1.1), damage: w.damage, first: true, through: w.through && new Set(), most: w.through, behind: w.behind || 1, push: 0.16 * (w.push || 1), by, boom: by === 'hero' && hero.boom > 0, type: TYPES[kind] });
      }
      casings.push({ x: who.x, y: who.y, z: 16, vx: Math.cos(angle + 2) * 30, vy: Math.sin(angle + 2) * 22, vz: 45, color: kind === 'shotgun' || kind === 'spas' ? '#cf2c3f' : '#ffcf3f' });
      sound[kind]();
    }

    /* ----- What opens the fits and the maps ----- */

    let fresh = 0;                 // when something was counted that is not written down yet
    function tally(what) { if (!allFits) { done[what] = (done[what] || 0) + 1; fresh = fresh || time; } }
    // type: of the weapon, bomb or car
    function counted(opp, type) {
      if (type) tally(type);
      if (opp.kind === 'police' || opp.kind === 'swat') tally('police');
      if (opp.kind === 'gang') tally('gang');
      if (DRUGS.some((kind) => drugLeft(kind) > 0)) tally('high');
      if (hero.belly > 0) tally('bellied');
    }
    function writeDown() { fresh = 0; if (!allFits) store({ 'sosa-done': JSON.stringify(done) }); }

    function hurt(opp, damage, vx, vy, { clean = false, by = 'hero', fire: burnt = false, type = burnt ? 'bomb' : '' } = {}) {
      // The Opps have few lives, so a few % more would change nothing for a Glock. A hit counts double with that chance instead, on average it is the same.
      if (by === 'hero') { const more = stacked('baller') + (hero.feds > 0 && (opp.kind === 'police' || opp.kind === 'swat') ? PERKS.feds.more : 0); damage *= 1 + Math.floor(more) + (Math.random() < more % 1 ? 1 : 0); }
      if (by === 'hero' && hero.vampire > 0 && opp.life > 0) {
        hero.health = Math.min(hero.full, hero.health + Math.min(damage, opp.life) * PERKS.vampire.heals);
        bits.push({ x: hero.x + between(-7, 7), y: hero.y, z: between(6, 26), vx: 0, vy: 0, vz: 34, age: 0, life: 0.5, color: '#ff4a55' });
      }
      if (opp.kind === 'boss') damage = Math.min(damage, opp.full * BOSS.takes);
      opp.life -= damage; opp.hurt = burnt ? 0.05 : 0.12;
      const heavy = opp.kind === 'swat' ? 0.45 : opp.kind === 'boss' ? 0.05 : 1;
      opp.vx += vx * heavy; opp.vy += vy * heavy;
      burst(opp.x, opp.y, 16, burnt ? 2 : 4, burnt ? ['#ffb13b', '#d9511a', '#3b3d4a'] : ['#cf2c3f', '#8a1424', '#f7696c'], 45);
      if (opp.kind === 'boss') bossDrops(opp);
      if (opp.life > 0 || opp.gone) return;
      opp.gone = true;
      score.opps++; score[{ snitch: 'snitches', fein: 'feins', gang: 'gang', boss: 'bosses' }[opp.kind] || 'police']++;
      if (opp.kind === 'boss') tally(`boss${ground1}`);
      if (by === 'hero') counted(opp, type);
      // Only the last hit of the player himself gives experience, a kill of Glo Gang gives none.
      if (by === 'hero') exp += EXP[opp.kind] * (hero.bling > 0 ? EXTRAS.bling.more : 1) * (power().exp || 1);
      combo.count++; combo.left = 2.2;
      const multi = Math.min(5, 1 + Math.floor(combo.count / 5));
      const points = POINTS[opp.kind] * multi;
      if (opp.kind === 'boss') {
        bodies.push({ x: opp.x, y: opp.y, angle: Math.atan2(-vy, -vx), key: `boss${opp.who}`, look: looks('boss', opp.who), size: BOSS.size, age: 0, vx: vx * 0.2, vy: vy * 0.2 });
        bossFalls(opp); sound.down();
        return;
      }
      score.points += points;
      float(`+${points}`, opp.x - 8, opp.y - 36, multi > 1 ? '#ffcf3f' : '#ffffff');
      if (combo.count % 5 === 0 && multi <= 5 && combo.count <= 20) float(`X${multi}`, hero.x - 6, hero.y - 46, '#39ff7a', 2);
      bodies.push({ x: opp.x, y: opp.y, angle: Math.atan2(-vy, -vx), key: `${opp.kind}${opp.who}`, look: looks(opp.kind, opp.who), age: 0, vx: vx * 0.8, vy: vy * 0.8 });
      if (bodies.length > 40) bodies.shift();
      lastOne(opp);
      if (!clean) drop(opp);         // a nuke leaves nothing behind
      sound.down();
    }
    // An explosive bullet
    function pop(x, y, s) {
      sound.pop();
      if (!calm) shake = Math.max(shake, 2.5);
      const { reach, more } = PERKS.boom;
      bits.push({ ring: true, r: reach, x, y, age: 0, life: 0.22 });
      burst(x, y, 12, 5, ['#fff3a8', '#ff9d3b', '#d9651a'], 90);
      for (const o of opps) { const dx = o.x - x; const dy = o.y - y; const d = Math.hypot(dx, dy) || 1; if (!o.gone && d < reach) hurt(o, Math.max(1, s.damage) * more, dx / d * 90, dy / d * 90, { type: s.type }); }
    }
    function blast(b, { reach, damage, colors, type } = { ...BLAST, type: 'bomb' }) {
      sound.blast();
      if (!calm) shake = 9;
      burst(b.x, b.y, 6, colors ? 90 : 46, colors || ['#fff3a8', '#ff9d3b', '#d9651a', '#585b6b', '#3b3d4a'], 150);
      bits.push({ ring: true, colors, r: reach, x: b.x, y: b.y, age: 0, life: colors ? 0.55 : 0.34 });
      marks.fillStyle = 'rgb(8 7 12 / 0.5)';
      for (let i = 0; i < 260; i++) { const a = Math.random() * TAU; const r = Math.random() * 26; marks.fillRect(Math.round(b.x + Math.cos(a) * r), Math.round(b.y + Math.sin(a) * r * 0.7), 2, 1); }
      for (const o of opps) {
        const dx = o.x - b.x; const dy = o.y - b.y; const d = Math.hypot(dx, dy) || 1;
        if (d < reach && o.act !== 'air') hurt(o, damage * (1.15 - d / reach * 0.7), dx / d * 170, dy / d * 170, { type });
      }
    }
    // The bottle breaks: a flash, black ground and flames on every free place around
    // boss: of whom it hurts the player, then it burns shorter
    function ignite(b, { boss = null, reach = FIRE.reach } = {}) {
      sound.ignite();
      if (!calm) shake = Math.max(shake, 4);
      burst(b.x, b.y, 5, 34, ['#fff3a8', '#ff9d3b', '#d9651a', '#8cc482'], 110);
      const flames = [];
      for (let i = 0; i < 30; i++) {
        const a = i * 2.4; const d = reach * Math.sqrt((i + 0.5) / 30) * 0.95; const x = b.x + Math.cos(a) * d; const y = b.y + Math.sin(a) * d / 1.35;
        if (y > TOP + 4 && y < FLOOR && !blocked[cellOf(x, y)]) flames.push([Math.round(x), Math.round(y), 0.6 + chance(i + 7) * 0.8, Math.random() * 90, 1 - d / reach * 0.4]);
      }
      marks.fillStyle = 'rgb(8 7 12 / 0.45)';
      for (let i = 0; i < 420; i++) { const a = Math.random() * TAU; const d = Math.sqrt(Math.random()) * FIRE.reach; marks.fillRect(Math.round(b.x + Math.cos(a) * d), Math.round(b.y + Math.sin(a) * d / 1.35), 2, 1); }
      fires.push({ x: b.x, y: b.y, age: 0, flames, boss, reach, seconds: boss ? boss.seconds : FIRE.seconds });
    }
    // The other life starts on a calmer place of the block, with a joint.
    function comeBack() {
      delete hero.skills.back;
      bodies.push({ x: hero.x, y: hero.y, angle: hero.angle, key: `hero${outfit}`, look: OUTFITS[outfit], age: 0, vx: 0, vy: 0 });
      let best1 = null; let most1 = -1;
      for (let i = 0; i < 60; i++) {
        const x = between(30, WORLD.w - 30); const y = between(TOP + 20, FLOOR - 20);
        if (blocked[cellOf(x, y)] || way[cellOf(x, y)] >= 1e8 || free(x, y, x + 0.1, y, 8) < 1) continue;
        const room = Math.min(260, ...opps.map((o) => Math.hypot(o.x - x, o.y - y))) - Math.hypot(x - hero.x, y - hero.y) * 0.1;
        if (room > most1) { most1 = room; best1 = [x, y]; }
      }
      if (best1) [hero.x, hero.y] = best1;
      push(hero, 6);
      camera.x = clamp(hero.x - W / 2, 0, Math.max(0, WORLD.w - W)); camera.y = clamp(hero.y - 10 - H / 2, 0, Math.max(0, WORLD.h - H));
      findWays(hero.x, hero.y);
      trail.length = 0; hero.health = hero.full; hero.hurt = 0; hero.safe = seconds('joint'); flash = 0.8;
      friends.forEach((f, i) => { f.x = hero.x + (i ? -12 : 12); f.y = hero.y + 4; push(f, 6); });
      burst(hero.x, hero.y, 14, 30, ['#7dff9a', '#ffffff', '#6cab62'], 110);
      float('BACK FROM THE DEAD', hero.x - wide('BACK FROM THE DEAD') / 2, hero.y - 46, SKILLS.back.color);
      note = { text: `You are back. The joint protects you for ${seconds('joint')} seconds.`, until: time + 4 };
      sound.level();
    }
    const blow = (opp) => (opp.kind === 'gang' && opp.armed ? GANG.bat : HITS[opp.kind] * (opp.armed ? ARMED : 1)) * rage(time, clock.rage);
    function struck(opp, whom, hit = blow(opp)) {
      if (whom !== hero) {
        whom.health -= hit; whom.hurt = 0.3;
        sound.punch(); burst(whom.x, whom.y, 18, 5, ['#ffffff', '#f7696c'], 45);
        if (whom.health <= 0 && friends.includes(whom)) { bodies.push({ x: whom.x, y: whom.y, angle: whom.angle, key: `hero${whom.fit}`, look: OUTFITS[whom.fit], age: 0, vx: 0, vy: 0 }); friends = friends.filter((f) => f !== whom); }
        return;
      }
      if (hero.car > 0 || hero.leap > 0) return;
      if (hero.safe > 0) { burst(hero.x, hero.y, 18, 4, ['#6cab62', '#c2c6d2'], 40); return; }
      let damage = hit * Math.max(0, 1 - stacked('darker')) * (hero.belly > 0 ? BELLY.takes : 1);
      const held1 = Math.min(hero.armor, damage);
      hero.armor -= held1; damage -= held1;
      if (held1 > 0) burst(hero.x, hero.y, 16, 4, ['#67b6ea', '#ffffff'], 45);
      hero.health = Math.max(0, hero.health - damage);
      hero.hurt = 0.3;
      if (!calm) shake = Math.max(shake, 3);
      sound.punch();
      burst(hero.x, hero.y, 18, 5, ['#ffffff', '#f7696c'], 45);
      if (hero.health > 0) return;
      if (has('back')) { comeBack(); return; }
      state = 'dying'; since = 0; letGo();
      sound.over();
      finishRound();
    }
    function finishRound() {
      last = { points: Math.round(score.points), seconds: Math.floor(time), opps: score.opps, snitches: score.snitches, feins: score.feins, gang: score.gang, police: score.police, level, isRecord: score.points > record };
      if (last.isRecord) { record = last.points; try { localStorage.setItem('sosa', record); } catch { /* private window */ } }
      unlock(); writeDown();       // also what came with the last shot
      if (!best || last.points > best.points) best = last;
      if (player) post(last);
    }

    /* ----- Ladder ----- */

    // ladder: address of the server, or a function that stands in for it. Without it the game knows no names.
    const ask = typeof ladder === 'function' ? ladder : async (path, body) => {
      const answer = await fetch(`${ladder}/${path}`, { signal: AbortSignal.timeout?.(8000), ...(body ? { method: 'POST', body: JSON.stringify(body), keepalive: true } : {}) });
      const value = await answer.json();
      if (!answer.ok) throw Object.assign(new Error(value.error), { status: answer.status });
      return value;
    };
    let player = null;             // { name, token }
    let rank = 0;
    let posted = '';               // what the end card says about the last round
    let begun = null;              // this round on the server: { ended, ready: when the server heard of it, 0 when it did not }
    let saving = Promise.resolve(); // the score before this one, a new round would cover it on the server
    const rest = (ms) => new Promise((go) => { setTimeout(go, ms); });
    // Without a connection it is tried again during the whole round.
    function begin() {
      const { token } = player; const one = { ended: false };
      one.ready = (async () => {
        await saving;
        for (let after = 0; after < 5; after += one.ended ? 1 : 0) {
          try { await ask('round', { token }); return performance.now(); } catch (error) { if (error.status && error.status < 500) return 0; }
          await rest(one.ended ? 1500 : 3000);
        }
        return 0;
      })();
      return one;
    }
    try { player = (ladder && JSON.parse(localStorage.getItem('sosa-player'))) || null; } catch { /* private window */ }
    const store = (values) => { for (const [key1, value] of Object.entries(values)) try { if (value) localStorage.setItem(key1, value); else localStorage.removeItem(key1); } catch { /* private window */ } };
    // What the server remembers is added to what this browser knows.
    function adopt(data) {
      rank = data.rank; reached = Math.max(reached, data.fits);
      for (const [what, many] of Object.entries(data.done || {})) done[what] = Math.max(done[what] || 0, many);
      record = Math.max(record, data.best); everything = everything || data.all;
      store({ sosa: record, 'sosa-fits': reached, 'sosa-done': JSON.stringify(done), 'sosa-all': everything && !allFits ? 1 : 0 });
    }
    const mine = () => ({ token: player.token, fits: reached, done, all: everything && !allFits });
    async function sync() {
      if (!player) return;
      try { adopt(await ask('me', mine())); } catch (error) { if (error.status === 401) { player = null; store({ 'sosa-player': '' }); if (state === 'choose') openName(); } throw error; }
    }
    function hello() { if (!ladder) return; if (player) sync().catch(() => {}); else openName(); }
    function post(round) { saving = send(round).catch(() => {}); }
    async function send(round) {
      posted = 'SAVING'; const { points, seconds: lasted, opps: killed, level: height } = round; const about = { ...mine(), points, seconds: lasted, opps: killed, level: height, fit: OUTFITS[outfit].id };
      const one = begun; if (one) one.ended = true;
      const heard = one ? await one.ready : 0;
      if (heard) {
        // The server takes only as many seconds as passed since it heard of the round. When it heard late, the score waits for it.
        const early = lasted * 950 - 3000 - (performance.now() - heard);
        if (early > 0) await rest(Math.min(early + 300, 120000));
        for (let again1 = 0; again1 < 3; again1++) {
          try {
            const data = await ask('score', about); if (player && player.token === about.token) adopt(data);
            if (last === round) posted = data.rank ? `RANK ${data.rank}` : 'NOT YET';
            return;
          } catch (error) { if (error.status) break; await rest(1500); }
        }
      }
      if (last === round) posted = 'NOT SAVED';
    }

    // What was won stays open for good, but a fit can be worn and a map played only in a new round.
    function unlock() {
      if (allFits) return;
      const here = `map${ground1}`; const points = Math.floor(score.points);
      if (points > (done[here] || 0)) { done[here] = points; fresh = fresh || time; }
      if (level > (done.level || 0)) { done.level = level; fresh = fresh || time; }
      const won = shut.filter((one) => one.open());
      if (won.length) { shut = shut.filter((one) => !won.includes(one)); opened.push(...won.map(({ name, color }) => ({ name, color, left: 4 }))); sound.level(); }
      if (won.length || (fresh && time > fresh + 3)) writeDown();
    }

    /* ----- Levels and perks ----- */

    function useless(pool) {
      // Behind the wheel there is nothing to shoot with, and nobody drives with a minigun.
      if (hero.car > 0) for (const kind of ['audi', 'minigun', 'ammo', 'boom', 'vampire', 'feds']) delete pool[kind];
      if (hero.mini > 0) { delete pool.audi; delete pool.ammo; }
      if (hero.armor > 0) delete pool.armor;
    }
    // First the kind of a card, then the card of this kind. The same one never twice.
    function openBag() {
      const guns = [...Object.keys(RATES.fromOpp), ...Object.keys(power().drops || {})].filter(isGun);
      const pools = {
        common: { ...BAG.common.cards, ...Object.fromEntries(guns.map((kind) => [kind, BAG.common.gun])) },
        rare: { ...BAG.rare.cards, ...Object.fromEntries(Object.entries(PERKS).map(([kind, p]) => [kind, p.share])) },
        unique: { ...BAG.unique.cards, ...Object.fromEntries(Object.keys(SKILLS).filter(offered).map((kind) => [kind, 1])) },
      };
      useless(pools.rare); if (hero.almost) delete pools.unique.almost;
      const sum = (pool) => Object.values(pool).reduce((a, b) => a + b, 0);
      const shares = { common: BAG.common.share, rare: BAG.rare.share, unique: BAG.unique.share };
      loot = []; offers = [];
      while (offers.length < BAG.cards) {
        const rarity = chosen(shares, sum(shares)) || 'common'; const pool = pools[rarity]; const kind = chosen(pool, sum(pool)) || Object.keys(pool)[0];
        loot.push(rarity); offers.push(kind); delete pool[kind];
      }
      guests = another();
      chosenPerk = 0; shake = 0; flash = Math.min(flash, 0.3);
      state = 'perks'; since = 0; sure = -1;
      sound.level();
    }
    function useLoot(kind) {
      if (isGun(kind) && kind !== 'minigun') { arm(kind, full(kind)); return; }
      if (SKILLS[kind]) { useSkill(kind); return; }
      if (PERKS[kind]) { usePerk(kind); return; }
      if (kind === 'heal') { hero.health = hero.full; sound.heal(); burst(hero.x, hero.y, 14, 20, ['#ff7f8f', '#ffe0e0', '#ee2f55']); }
      if (kind === 'levelup') exp += nextLevel(level);
      if (kind === 'nuke') nuke();
      if (kind === 'almost') hero.almost = true;
      float(LOOT[kind].name, hero.x - wide(LOOT[kind].name) / 2, hero.y - 46, LOOT[kind].color);
    }
    // forBoss: his name, then it is one more skill without a level
    function levelUp(forBoss = '') {
      prize = forBoss; loot = null;
      if (!prize) { exp -= nextLevel(level); level++; }
      const skills = Boolean(prize) || level % SKILL_EVERY === 0;
      const pool = skills ? Object.fromEntries(Object.keys(SKILLS).filter(offered).map((kind) => [kind, 1])) : Object.fromEntries(Object.entries(PERKS).filter(([, p]) => level >= (p.from || 0)).map(([kind, p]) => [kind, p.share]));
      if (!skills) {
        useless(pool);
      }
      // Never the same card twice
      offers = [];
      for (let left = Math.min(skills ? SKILL_CARDS : 2, Object.keys(pool).length); left > 0; left--) { const kind = chosen(pool, Object.values(pool).reduce((a, b) => a + b, 0)) || Object.keys(pool)[0]; offers.push(kind); delete pool[kind]; }
      guests = another();
      chosenPerk = 0; shake = 0; flash = Math.min(flash, 0.3);
      state = 'perks'; since = 0; sure = -1;
      sound.level();
    }
    function useSkill(kind) {
      const skill = SKILLS[kind];
      if (!offered(kind)) return;
      const was = 1 + stacked(kind);
      hero.skills[kind] = has(kind) + 1;
      if (kind === 'strapped') for (const w of [hero, hero.before]) if (w && !WEAPONS[w.weapon].throws) w.ammo = Math.round(w.ammo * (1 + stacked(kind)) / was);
      if (kind === 'hitman') {
        for (const w of [hero, hero.before]) {
          if (!w) continue;
          if (w.weapon === 'dual') { w.weapon = 'glock'; w.ammo = Infinity; } else if (PAIR[w.weapon]) w.ammo *= 2;
        }
      }
      if (kind === 'geeked') setDrugs((left) => left * skill.more);
      float(skill.name, hero.x - wide(skill.name) / 2, hero.y - 46, skill.color);
    }
    function usePerk(kind) {
      const perk = PERKS[kind];
      if (kind === 'health') { hero.full += perk.more; hero.health += perk.more; }
      if (kind === 'ammo') {
        hero.ammoLeft = perk.seconds;
        const w = WEAPONS[hero.weapon].throws ? hero.before : hero;           // not for a throwable, but for the weapon that comes after it
        if (w && w.weapon === 'glock' && !paired('glock')) { w.weapon = 'dual'; w.ammo = full('dual'); }
      }
      if (kind === 'armor') hero.armor = perk.takes;
      if (kind === 'boom') hero.boom = perk.seconds;
      if (kind === 'vampire') hero.vampire = perk.seconds;
      if (kind === 'feds') hero.feds = perk.seconds;
      if (kind === 'minigun') { hero.mini = perk.seconds; hero.wait = 0.2; }
      if (kind === 'aezakmi') clock.quiet = perk.seconds;
      if (kind === 'audi') { hero.car = audiSeconds(); hero.speed = 0; hero.rammed = false; }
      if (kind === 'glo') {
        friends = guests.map((fit, i) => ({ x: hero.x + (i ? -12 : 12), y: hero.y + 4, angle: hero.angle, fit, gun: any(Object.keys(perk.guns)), health: perk.health, left: perk.seconds, wait: 0.3, step: 0, moving: false, hurt: 0, kick: 0, look: 0, hand: 1 }));
        for (const f of friends) { push(f, 6); burst(f.x, f.y, 14, 16, ['#ffffff', '#c2c6d2', OUTFITS[f.fit].color]); }
      }
      float(perk.name, hero.x - wide(perk.name) / 2, hero.y - 46, perk.color);
    }
    function takePerk(i) {
      if (state !== 'perks' || since < 0.6) return;
      state = 'playing'; since = 0;
      sound.go();
      if (loot) useLoot(offers[i]); else if (SKILLS[offers[i]]) useSkill(offers[i]); else usePerk(offers[i]);
    }

    function drive(dt, x, y, l) {
      const { speed, reach, damage } = PERKS.audi;
      if (l > 0.15) hero.angle += clamp(turn(hero.angle, Math.atan2(y, x)), -5 * dt, 5 * dt);
      hero.speed += ((l > 0.15 ? speed * l : 0) - hero.speed) * Math.min(1, dt * 3.2);
      const was = [hero.x, hero.y]; const c = Math.cos(hero.angle); const n = Math.sin(hero.angle);
      hero.x = clamp(hero.x + c * hero.speed * dt, 24, WORLD.w - 24); hero.y = clamp(hero.y + n * hero.speed * SQUASH * 1.2 * dt, TOP + 14, FLOOR - 14);
      push(hero, 13);
      // Against a wreck it only slows down.
      hero.speed = Math.min(hero.speed, Math.hypot(hero.x - was[0], hero.y - was[1]) / dt * 1.3 + 30);
      const long = 42 * Math.hypot(c, n * SQUASH);
      for (const o of opps) {
        const dx = o.x - hero.x; const dy = o.y - hero.y; const along = Math.abs(dx * c + dy * n); const beside = Math.abs(dy * c - dx * n);
        const big = o.kind === 'boss' ? 8 : 0;
        if (along > long + 4 + big || beside > 17 + big || o.act === 'air') continue;
        // The car stops on a boss, only the first hit of a ride hurts him.
        if (big) { if (hero.speed > 40) { if (!hero.rammed) hurt(o, 99, 0, 0, { type: 'car' }); hero.rammed = true; sound.bump(); if (!calm) shake = Math.max(shake, 6); } const d = Math.hypot(dx, dy) || 1; hero.speed = 0; hero.x -= dx / d * 90 * dt; hero.y -= dy / d * 90 * dt; continue; }
        if (hero.speed > 40) { hurt(o, 99, c * hero.speed * 1.1 - n * between(-60, 60), n * hero.speed * 1.1 + c * between(-60, 60), { type: 'car' }); sound.bump(); if (!calm) shake = Math.max(shake, 3); } else { const d = Math.hypot(dx, dy) || 1; o.x += dx / d * 60 * dt; o.y += dy / d * 60 * dt; }
      }
      opps = opps.filter((o) => !o.gone);
      if ((hero.hum = (hero.hum || 0) - dt) <= 0) { hero.hum = 0.09; sound.motor(hero.speed / speed); }
      if (Math.random() < dt * 20) bits.push({ x: hero.x - c * long, y: hero.y - n * 24, z: 5, vx: -c * 20, vy: -n * 20, vz: 12, age: 0, life: 0.5, color: '#7c8091' });
      hero.car -= dt;
      if (hero.car > 0) return;
      // The driver jumps out to the side where there is more room.
      const room = (k) => free(hero.x, hero.y, hero.x - n * 60 * k, hero.y + c * 60 * k, 6);
      const k = room(1) >= room(-1) ? 1 : -1;
      hero.car = 0; hero.leap = 0.9; hero.jump = [-n * k * 105, c * k * 105]; hero.wait = 0.2;
      blast({ x: hero.x, y: hero.y }, { reach, damage });
      burst(hero.x, hero.y, 14, 40, ['#ffffff', '#e6e5ec', '#353946', '#ff9d3b'], 190);
    }

    function help(f, dt) {
      f.left -= dt; f.wait -= dt; f.hurt -= dt; f.kick -= dt; f.look -= dt;
      if (f.left <= 0) { burst(f.x, f.y, 14, 18, ['#ffffff', '#c2c6d2', OUTFITS[f.fit].color]); friends = friends.filter((one) => one !== f); return; }
      const w = PERKS.glo.guns[f.gun];
      let target = null; let near = 1e9; let close1 = null; let least = 1e9;
      for (const o of opps) {
        const d = Math.hypot(o.x - f.x, o.y - f.y);
        if (d < least) { least = d; close1 = o; }
        if (d < near && d < w.reach + 60 && free(f.x, f.y, o.x, o.y) === 1) { near = d; target = o; }
      }
      const away = Math.hypot(hero.x - f.x, hero.y - f.y); let go = null;
      const toward = (p) => { const to = free(f.x, f.y, p.x, p.y, 6) === 1 ? [p.x, p.y] : p === hero && wayFrom(f.x, f.y); return to ? [to[0] - f.x, to[1] - f.y] : null; };
      if (least < 44) go = [f.x - close1.x + (hero.x - f.x) * 0.2, f.y - close1.y + (hero.y - f.y) * 0.2]; else if (away > 85) go = toward(hero); else if (target && near > w.near) go = toward(target);
      f.moving = Boolean(go);
      if (go) {
        const l = Math.hypot(...go) || 1;
        const v = walking() * dt; f.x += go[0] / l * v; f.y += go[1] / l * v;
        f.angle = Math.atan2(go[1], go[0]); f.step = (f.step + v * PACE) % STEPS;
      }
      if (target) { const a = Math.atan2(target.y - f.y, target.x - f.x); f.shot = a; f.look = 0.3; if (f.wait <= 0 && near < w.reach) { f.wait = w.wait; fireFrom(f, f.gun, a, 'friend'); } }
      f.x = clamp(f.x, 9, WORLD.w - 9); f.y = clamp(f.y, TOP + 6, FLOOR - 4);
      // Two of them do not stand in one place.
      for (const one of friends) { const dx = f.x - one.x; const dy = f.y - one.y; const d = Math.hypot(dx, dy); if (one !== f && d < 14) { f.x += (d ? dx / d : 1) * dt * 40; f.y += (d ? dy / d : 0) * dt * 40; } }
      push(f, 6);
    }

    function advance(dt) {
      if (state === 'playing') {
        time += dt;
        clock.second -= dt;
        if (clock.second <= 0) { clock.second += 1; score.points += POINTS.second; }
        combo.left -= dt;
        if (combo.left <= 0) combo.count = 0;
        spawn(dt);
        const [x, y, l] = wish();
        hero.moving = l > 0.15;
        if (hero.car > 0) drive(dt, x, y, l); else if (hero.leap > 0) {
          hero.leap -= dt;
          if (hero.leap > 0.4) { hero.x += hero.jump[0] * dt; hero.y += hero.jump[1] * dt; }
        } else if (hero.moving) {
          if (!aiming()) hero.angle = Math.atan2(y, x);
          const v = walking() * (hero.fast > 0 ? hero.rush : 1) * (hero.mini > 0 ? PERKS.minigun.slow : 1);
          hero.x += x * v * dt; hero.y += y * v * dt;
          // Backwards when he shoots behind himself
          hero.step = (hero.step + dt * v * Math.min(1, l) * PACE * (hero.look > 0 && x * Math.cos(hero.shot) + y * Math.sin(hero.shot) < 0 ? -1 : 1) + STEPS) % STEPS;
        }
        if (hero.thrown) {
          hero.x += hero.thrown[0] * dt; hero.y += hero.thrown[1] * dt;
          const less = 1 - Math.min(1, dt * 7); hero.thrown = Math.hypot(...hero.thrown) < 12 ? null : hero.thrown.map((v) => v * less);
        }
        hero.x = clamp(hero.x, 9, WORLD.w - 9); hero.y = clamp(hero.y, TOP + 6, FLOOR - 4);
        push(hero, 6);
        hero.wait -= dt; hero.hurt -= dt; hero.kick -= dt; hero.look -= dt; hero.fast -= dt; hero.safe -= dt; hero.bling -= dt; hero.belly -= dt; hero.xanny -= dt; slow -= dt;
        if (hero.xanny > 0) {
          hero.health = Math.min(hero.full, hero.health + (has('geeked') ? EXTRAS.xanny.geeked : EXTRAS.xanny.heals) / EXTRAS.xanny.seconds * dt);
          if (Math.random() < dt * 6) bits.push({ x: hero.x + between(-7, 7), y: hero.y, z: between(8, 24), vx: 0, vy: 0, vz: 28, age: 0, life: 0.55, color: any(['#9fd0ff', '#ffffff']) });
        }
        geekOut(dt);
        if (hero.fast > 0) { trail.push([hero.x, hero.y]); while (trail.length > 3 + hero.pills * 6) trail.shift(); } else trail.length = 0;
        if (hero.fast > 0 && hero.pills > 1 && hero.car <= 0 && Math.random() < dt * (hero.pills - 1) * 11) bits.push({ x: hero.x + between(-9, 9), y: hero.y, z: between(2, 24), vx: 0, vy: 0, vz: 34, age: 0, life: 0.5, color: any(['#3df0e0', '#8ff3ff', '#ffffff']) });
        if (hero.bling > 0 && Math.random() < dt * 9) bits.push({ x: hero.x + between(-8, 8), y: hero.y, z: between(8, 26), vx: 0, vy: 0, vz: 26, age: 0, life: 0.45, color: any(['#ffcf3f', '#fff3a8', '#ffffff']) });
        if (hero.safe > 0 && Math.random() < dt * 14) bits.push({ x: hero.x + between(-9, 9), y: hero.y, z: between(8, 30), vx: 0, vy: 0, vz: 30, age: 0, life: 0.6, color: any(['#6cab62', '#9db257', '#a6aab8']) });
        if (hero.car <= 0) {
          // The time of the weapons stands still in the car.
          hero.ammoLeft -= dt; hero.boom -= dt; hero.vampire -= dt; hero.feds -= dt; hero.mini -= dt;
          if (aiming()) hero.angle = Math.atan2(sight.dy, sight.dx);
          if (Array.isArray(tapped)) hero.angle = tapped[0];
          // A throwable flies when the finger lets go, so there is time to aim.
          const holds = sight.id !== null && !WEAPONS[gun()].throws;
          // The fastest weapons shoot more than once in a long frame.
          for (let n = 0; n < 4 && hero.leap <= 0.4 && (firing || trigger !== null || holds || tapped) && hero.wait <= 0; n++) { const threw = WEAPONS[gun()].throws; shoot(dt); tapped = false; if (threw) break; }
          unpack();
        }
        for (const f of friends) help(f, dt);
      }
      siren = Math.max(0, siren - dt);
      shake = Math.max(0, shake - dt * 22);
      clock.ways -= dt;
      if (clock.ways <= 0) { findWays(hero.x, hero.y); clock.ways = 0.2; }

      const all = dt;
      flash = Math.max(0, flash - dt * 1.3);
      for (const o of opps) {
        dt = slow > 0 ? all * EXTRAS.lean.slow : all;                // the lean slows down everything they do
        const whom = friends.reduce((near, f) => (Math.hypot(f.x - o.x, f.y - o.y) < Math.hypot(near.x - o.x, near.y - o.y) ? f : near), hero);
        const dx = whom.x - o.x; const dy = whom.y - o.y; const d = Math.hypot(dx, dy) || 1; const calmed = whom === hero && hero.car > 0;
        o.hurt -= dt; o.wait -= dt; o.sway += dt * 2.6;
        o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= 1 - Math.min(1, dt * 8); o.vy *= 1 - Math.min(1, dt * 8);
        if (o.kind === 'boss') reign(o, dt, whom); else if (o.punch > 0) {
          // First the arm goes back, then the fist lands
          const was = o.punch;
          o.punch += dt;
          if (was < 0.26 && o.punch >= 0.26 && d < 21 && state === 'playing') struck(o, whom);
          if (o.punch > 0.46) { o.punch = 0; o.wait = o.kind === 'gang' ? GANG.wait[o.armed ? 'bat' : 'knuckles'] : o.kind === 'snitch' || o.kind === 'fein' ? 0.7 : 0.45; }
          o.angle = Math.atan2(dy, dx);
        } else if (d < 15 && !calmed && o.wait <= 0 && state === 'playing') o.punch = 0.001;
        else if (d > 12 && state !== 'dying') {
          let tx = dx / d; let ty = dy / d;
          if (d > 150 || free(o.x, o.y, whom.x, whom.y, 5) < 1) {
            const to = wayFrom(o.x, o.y);
            if (to) { const l = Math.hypot(to[0] - o.x, to[1] - o.y) || 1; tx = (to[0] - o.x) / l; ty = (to[1] - o.y) / l; }
          }
          // The feins stagger
          if (o.kind === 'fein') { const gone = FEINS[o.who].gone; const s = Math.sin(gone ? o.sway * 0.9 : o.sway * 2) * (gone ? 0.95 : 0.55); [tx, ty] = [tx - ty * s, ty + tx * s]; }
          const v = o.speed * (o.hurt > 0 ? 0.35 : 1);
          o.x += tx * v * dt; o.y += ty * v * dt;
          o.angle += turn(o.angle, Math.atan2(ty, tx)) * Math.min(1, dt * 9);
          o.step = (o.step + dt * v * 0.16) % STEPS;
        }
        // Whoever is lost far away comes back from somewhere closer.
        o.far = seen(o.x, o.y, 120) ? 0 : o.far + dt;
        if (o.far > 5) { [o.x, o.y] = gate(); o.far = 0; }
      }
      dt = all;
      for (let i = 0; i < opps.length; i++) {
        for (let j = i + 1; j < opps.length; j++) {
          const a = opps[i]; const b = opps[j]; const dx = b.x - a.x; const dy = b.y - a.y; const d = Math.hypot(dx, dy);
          // Nobody moves a boss, the others make way for him.
          if (a.act === 'air' || b.act === 'air') continue;
          const big = a.kind === 'boss' ? 1 : b.kind === 'boss' ? 2 : 0; const room = big ? 20 : 11;
          if (d < room && d > 0.01) { const k = (room - d) / d * (big ? 1 : 0.5) * Math.min(1, dt * 14); if (big !== 1) { a.x -= dx * k; a.y -= dy * k; } if (big !== 2) { b.x += dx * k; b.y += dy * k; } }
        }
      }
      for (const o of opps) if (o.act !== 'air') push(o, o.kind === 'boss' ? 7 : 5);

      for (const s of shots) {
        const nx = s.x + s.vx * dt; const ny = s.y + s.vy * dt;
        let t = free(s.x, s.y, nx, ny); let hit = null; const through = !s.boom && s.through;
        const met = [];
        for (const o of opps) {
          if (o.gone || o.act === 'air' || (through && through.has(o))) continue;
          // Distance of the Opp from the way of the bullet
          const lx = nx - s.x; const ly = ny - s.y; const l2 = lx * lx + ly * ly;
          const u = clamp(((o.x - s.x) * lx + (o.y - s.y) * ly) / l2);
          if (u < t && Math.hypot(s.x + lx * u - o.x, s.y + ly * u - o.y) < (o.kind === 'boss' ? 15 : 8)) { if (through) met.push([u, o]); else { t = u; hit = o; } }
        }
        s.left -= Math.hypot(nx - s.x, ny - s.y);
        for (const [, o] of met.sort((a, b) => a[0] - b[0])) if (through.size < s.most) { const damage = through.size ? s.damage * s.behind : s.damage; through.add(o); hurt(o, damage, s.vx * s.push, s.vy * s.push, { by: s.by, type: s.type }); if (through.size >= s.most) s.left = 0; }
        if (s.boom && (hit || t < 1)) { pop(s.x + (nx - s.x) * t, s.y + (ny - s.y) * t, s); s.left = 0; } else if (hit) { hurt(hit, s.damage, s.vx * s.push, s.vy * s.push, { by: s.by, type: s.type }); s.left = 0; } else if (t < 1) { burst(s.x + (nx - s.x) * t, s.y + (ny - s.y) * t, 13, 3, ['#ffcf3f', '#fff3a8', '#a6aab8'], 40); s.left = 0; sound.clank(); }
        s.x = nx; s.y = ny; s.first = false;
      }
      shots = shots.filter((s) => s.left > 0);
      opps = opps.filter((o) => !o.gone);

      for (const b of bombs) {
        b.age += dt;
        const k = b.z <= 2.5 ? 0.25 : 1;
        if (b.z > 2.5 || b.vz > 0) { b.vz -= 190 * dt; b.z += b.vz * dt; if (b.z < 2.5) { b.z = 2.5; b.vz = Math.abs(b.vz) > 30 ? -b.vz * 0.35 : 0; } }
        const nx = b.x + b.vx * k * dt; const ny = b.y + b.vy * k * dt;
        // It flies over cars, not over houses.
        if (ny < TOP + 4 && !ALLEYS.some(([a, c]) => nx > a && nx < c)) b.vy = Math.abs(b.vy) * 0.4; else if (GROUNDS[ground1].inner.some(([a, c, d, e]) => nx > a && nx < d && ny > c && ny < e)) { b.vx *= -0.4; b.vy *= -0.4; } else { b.x = nx; b.y = ny; }
        if (b.kind === 'molotov') { if (b.vz <= 0 && b.z <= 2.5 || (b.z < 26 && opps.some((o) => Math.hypot(o.x - b.x, o.y - b.y) < 9)) || b.vz > 0 && b.age > 0.7) { b.done = true; ignite(b); } } else if (b.age > 0.95) { b.done = true; blast(b); }
      }
      bombs = bombs.filter((b) => !b.done);
      // Whoever stands in a fire burns, and a while longer when he runs out of it
      for (const f of fires) { f.age += dt; if (!f.boss) for (const o of opps) if (Math.hypot(o.x - f.x, (o.y - f.y) * 1.35) < FIRE.reach) o.burns = FIRE.after; }
      fires = fires.filter((f) => f.age < f.seconds);
      bottles(dt); bounces(dt); flies(dt);
      for (const o of opps) if (o.burns > 0) { o.burns -= dt; o.tick = (o.tick || 0) - dt; if (o.tick <= 0) { o.tick = FIRE.tick; hurt(o, FIRE.damage * FIRE.tick, 0, 0, { fire: true }); } }
      opps = opps.filter((o) => !o.gone);

      for (const item of drops) { item.age += dt; if (state === 'playing' && Math.hypot(item.x - hero.x, item.y - hero.y) < (hero.car > 0 ? 26 : 15) && item.age > 0.25 && wants(item)) take(item); }
      drops = drops.filter((i) => i.age < i.life);
      for (const b of bodies) { b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - Math.min(1, dt * 7); b.vy *= 1 - Math.min(1, dt * 7); }
      bodies = bodies.filter((b) => b.age < 2);
      for (const c of casings) { c.vz -= 220 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.z <= 0) { marks.fillStyle = c.color; marks.fillRect(Math.round(c.x), Math.round(c.y), 2, 1); } }
      casings = casings.filter((c) => c.z > 0);
      for (const b of bits) { b.age += dt; if (!b.ring && !b.bolt) { b.vz -= 160 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.max(0, b.z + b.vz * dt); } }
      bits = bits.filter((b) => b.age < b.life);
      for (const f of floats) f.age += dt;
      floats = floats.filter((f) => f.age < 0.95);

      const cx = clamp(hero.x - W / 2, 0, Math.max(0, WORLD.w - W)); const cy = clamp(hero.y - 10 - H / 2, 0, Math.max(0, WORLD.h - H));
      // On a phone it holds on to him, otherwise he slides over the screen for a while after every stop.
      const follows = touch && hero.car <= 0 ? 1 : Math.min(1, dt * 9);
      camera.x += (cx - camera.x) * follows; camera.y += (cy - camera.y) * follows;
      if (clock.boss.banner > 0) clock.boss.banner -= dt;
      if (state === 'playing' && hero.leap <= 0 && hero.shocks < GEEKED_OUT.after - 0.9) {
        if (clock.boss.prize > 0 && (clock.boss.prize -= dt) <= 0) levelUp(BOSSES[MAPS[ground1].id].name); else if (exp >= nextLevel(level)) levelUp();
      }
    }

    /* ----- Drawing ----- */

    const shadow = once('shadow', () => {
      const s = sheet(22, 12); const ink = s.getContext('2d'); ink.fillStyle = 'rgb(5 4 10 / 0.45)';
      for (let y = 0; y < 12; y++) for (let x = 0; x < 22; x++) if (Math.hypot((x - 10.5) / 10, (y - 5.5) / 5) < 1) ink.fillRect(x, y, 1, 1);
      return s;
    });
    let tags = 0;
    const tinted = (picture, color) => once(`tint${picture.tag = picture.tag || ++tags}/${color}`, () => {
      const s = sheet(picture.width, picture.height); const ink = s.getContext('2d');
      ink.drawImage(picture, 0, 0); ink.globalCompositeOperation = 'source-atop'; ink.fillStyle = color; ink.fillRect(0, 0, s.width, s.height);
      return s;
    });
    const glow = (r, color) => once(`glow${r}${color}`, () => {
      const s = sheet(r * 2, Math.round(r * 1.5)); const ink = s.getContext('2d'); ink.fillStyle = color;
      for (let y = 0; y < s.height; y++) for (let x = 0; x < r * 2; x++) { const d = 1 - Math.hypot((x + 0.5 - r) / r, (y + 0.5 - r * 0.75) / (r * 0.75)); const v = Math.floor(d * 4 + bayer(x, y)) / 4; if (v > 0) { ink.globalAlpha = v * 0.5; ink.fillRect(x, y, 1, 1); } }
      return s;
    });
    const itemPicture = (kind) => once(`item/${kind}`, () => {
      // Seen from the front, except for the weapons, which lie on their side
      if (MODELS[kind]) return render(MODELS[kind](), { w: 34, h: 26, ox: 17, oy: 22, yaw: kind === 'potion' ? 0 : Math.PI / 2, scale: { potion: 0.95, pill: 1.1, nuke: 1.05 }[kind] || 1, tilt: kind === 'lean' ? 0.45 : 0.25 });
      const parts = TWO[kind] ? [...weapon(TWO[kind], [-1, -2, 9.6]), ...weapon(TWO[kind], [-4, 2, 4])] : weapon(kind, { shotgun: [-5, 0, 6], spas: [-4, 0, 6], ak: [-3.6, 0, 7], ar15: [-4, 0, 6], draco: [-3, 0, 7], minigun: [-5, 0, 7], grenade: [0, 0, 3], molotov: [0, 0, 3] }[kind] || [-3, 0, 6]);
      return render(parts, { w: 34, h: 26, ox: 17, oy: 20, scale: { glock: 1.7, grenade: 1.5, molotov: 1.35, minigun: 1.2, ak: 1.25, deagle: 1.6, tec9: 1.45, tec9s: 1.15, vector: 1.45, vectors: 1.15, draco: 1.5, dracos: 1.15, ar15: 1.15 }[kind] || 1.3, tilt: 0.25 });
    });
    const ITEM_LIGHT = { potion: '#ff4a6a', grenade: '#6cff7a', molotov: '#ff8a2b', pill: '#3df0e0', lean: '#a05aff', joint: '#6cff7a', nuke: '#ff7a2b', brick: '#ffffff', mag: '#c9b35a', bag: '#ff4a55', xanny: '#9fd0ff', bling: '#ffcf3f' };

    // On the ground: where the bat or the run of a boss will hit
    function circle(u, v, reach, part, light = 1) {
      const x = Math.round(u); const y = Math.round(v); pen.fillStyle = '#ff3048';
      for (const [k, alpha] of [[1, 0.22], [part, 0.32]]) { pen.globalAlpha = alpha * light; pen.beginPath(); pen.ellipse(x, y, reach * k, reach * k / 1.35, 0, 0, TAU); pen.fill(); }
      pen.globalAlpha = light; pen.fillStyle = '#ff7a6a';
      for (let a = 0; a < TAU; a += 4.5 / reach) pen.fillRect(Math.round(x + Math.cos(a) * reach), Math.round(y + Math.sin(a) * reach / 1.35), 2, 1);
      pen.globalAlpha = 1;
    }
    function warning(o) {
      const { swing, rush, dunk, spray: shots1 } = o.about; const x = Math.round(o.x); const y = Math.round(o.y);
      if (o.act === 'lift') circle(x, y, swing.reach, clamp(1 - o.left / swing.warn));
      if (o.act === 'spray') {
        const t = clamp(1 - o.left / shots1.warn); const far = Math.min(shots1.reach, 200);
        for (const a of fan(o)) for (let k = 18; k < far; k += 8) { pen.globalAlpha = (k / far < t ? 0.9 : 0.35) * (1 - k / far * 0.6); pen.fillStyle = o.left <= 0.3 ? '#ffffff' : '#ff3048'; pen.fillRect(Math.round(x + Math.cos(a) * k) - 1, Math.round(y + Math.sin(a) * k), 3, 2); }
        pen.globalAlpha = 1;
      }
      if (o.act === 'air') {
        const [u, v] = o.goal; const { reach } = dunk.wave; circle(u, v, dunk.reach, clamp(1 - o.left / dunk.fly));
        pen.fillStyle = '#ff9d3b'; for (let a = 0; a < TAU; a += 9 / reach) pen.fillRect(Math.round(u + Math.cos(a) * reach), Math.round(v + Math.sin(a) * reach / 1.35), 2, 1);
      }
      if (o.act === 'aim') {
        const t = clamp(1 - o.left / rush.warn); const c = Math.cos(o.way); const n = Math.sin(o.way); const fixed = o.left <= 0.25;
        for (let k = 22; k < 230; k += 13) {
          // Arrows on the way, they light up one after another
          pen.globalAlpha = (k / 230 < t ? 0.85 : 0.3) * (1 - k / 330); pen.fillStyle = fixed ? '#ffffff' : '#ff3048';
          for (let j = -7; j <= 7; j++) { const f = k - Math.abs(j) * 0.8; pen.fillRect(Math.round(x + c * f - n * j), Math.round(y + n * f + c * j), 3, 2); }
        }
        pen.globalAlpha = 1;
      }
    }
    function drawBoss(o, now) {
      const size = BOSS.size; const x = Math.round(o.x); const up = o.act === 'air' ? Math.sin(clamp(1 - o.left / o.about.dunk.fly) * Math.PI) * o.about.dunk.high : 0; const part = 1 - up / 200;
      pen.drawImage(shadow, x - 11 * size * part, Math.round(o.y) - 6 * size * part, 22 * size * part, 12 * size * part);
      const y = Math.round(o.y - up);
      if (o.wild) { pen.globalAlpha = 0.55 + (calm ? 0 : Math.sin(now * 9) * 0.2); pen.drawImage(glow(40, '#ff3048'), x - 40, y - 52); pen.globalAlpha = 1; }
      const picture = bossPicture(o.who, o.angle, ['lift', 'swing', 'stun', 'throw'].includes(o.act) ? o.act : o.act === 'crouch' || o.act === 'homer' ? 'lift' : o.act === 'spray' ? (o.about.spray.ball ? 'lift' : 'throw') : o.act === 'air' ? 'throw' : Math.floor(o.step) % STEPS);
      pen.drawImage(o.hurt > 0.08 ? tinted(picture, 'rgb(255 255 255 / 0.4)') : picture, x - FRAME.ox * size, y - FRAME.oy * size);
      if (o.act === 'stun') for (let k = 0; k < 4; k++) { const a = now * 5 + k / 4 * TAU; pen.fillStyle = k % 2 ? '#fff3a8' : '#ffcf3f'; const u = Math.round(x + Math.cos(a) * 15); const v = Math.round(y - 62 + Math.sin(a) * 5); pen.fillRect(u - 2, v, 5, 1); pen.fillRect(u, v - 2, 1, 5); }
    }
    // His health is always on the screen. On a narrow one it lies under the rest, the lists of perks and skills make room for it.
    const narrowBar = () => W < 320;
    const barRoom = () => (theBoss() && narrowBar() ? 22 : 0);
    function crown(x, y, big = 1) { pen.fillStyle = '#ffcf3f'; ['1..1..1', '11.1.11', '1111111', '1111111'].forEach((line, j) => [...line].forEach((on, i) => { if (on === '1') pen.fillRect(x + i * big, y + j * big, big, big); })); }
    function bossBar() {
      const o = theBoss(); const { banner } = clock.boss;
      if (o) {
        const w = narrowBar() ? W - 16 : Math.min(200, W - 220); const x = Math.round((W - w) / 2); const y = (narrowBar() ? 46 : 5) + inset[0]; const part = clamp(o.life / o.full);
        pen.fillStyle = 'rgb(8 7 14 / 0.7)'; pen.fillRect(x - 3, y - 2, w + 6, 20);
        crown(x, y); write(pen, o.about.name, x + 11, y, o.about.color);
        const text = o.wild ? 'MAD' : `${Math.ceil(part * 100)}%`; write(pen, text, x + w - wide(text), y, o.wild ? '#ff4a55' : '#c2c6d2');
        pen.fillStyle = '#0a0912'; pen.fillRect(x, y + 8, w, 8); pen.fillStyle = '#3d0713'; pen.fillRect(x + 1, y + 9, w - 2, 6);
        pen.fillStyle = '#a3142b'; pen.fillRect(x + 1, y + 9, Math.ceil((w - 2) * part), 6); pen.fillStyle = '#f0505a'; pen.fillRect(x + 1, y + 9, Math.ceil((w - 2) * part), 3);
        pen.fillStyle = '#ffcf3f'; pen.fillRect(Math.round(x + w * BOSS.wild), y + 8, 1, 8);
      }
      if (banner > 0 && o) {
        const size = W < 220 ? 2 : 4; const y = Math.round(H * 0.26); pen.globalAlpha = Math.min(1, banner * 2);
        pen.fillStyle = 'rgb(8 7 14 / 0.6)'; pen.fillRect(0, y - 26, W, 36 + size * 6);
        crown(Math.round(W / 2) - 10, y - 20, 3); middle(pen, o.about.name, W / 2, y, o.about.color, size); pen.globalAlpha = 1;
      }
    }

    function scene(now) {
      const jolt = shake > 0 ? [Math.round(between(-shake, shake) * 0.5), Math.round(between(-shake, shake) * 0.5)] : [0, 0];
      const cx = clamp(Math.round(camera.x) + jolt[0], 0, Math.max(0, WORLD.w - W)); const cy = clamp(Math.round(camera.y) + jolt[1], 0, Math.max(0, WORLD.h - H));
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.fillStyle = '#0a0912'; pen.fillRect(0, 0, W, H);
      pen.drawImage(ground, -cx, -cy);
      pen.translate(-cx, -cy);
      const near = (x, y, more = 60) => x > cx - more && x < cx + W + more && y > cy - more && y < cy + H + more + 30;
      const at = (picture, x, y, ox, oy) => pen.drawImage(picture, Math.round(x) - ox, Math.round(y) - oy);

      for (const f of fires) if (near(f.x, f.y)) { const left = clamp((f.seconds - f.age) / 1.2); pen.globalAlpha = left * (0.8 + Math.sin(now * 13 + f.x) * 0.12); pen.drawImage(glow(62, '#ff7a1e'), Math.round(f.x) - 62, Math.round(f.y) - 46); pen.globalAlpha = 1; }
      for (const b of bodies) {
        if (!near(b.x, b.y)) continue;
        pen.globalAlpha = Math.ceil(clamp((2 - b.age) / 0.5) * 4) / 4;
        at(fallenPicture(b.key, b.look, b.angle, b.age > 0.14 ? 1 : 0, b.size), b.x, b.y, LYING.ox * (b.size || 1), LYING.oy * (b.size || 1));
      }
      pen.globalAlpha = 1;
      for (const o of opps) if (o.kind === 'boss') warning(o);
      // The fire of a boss hurts, so it has a red edge, and so has the place where his bottle falls.
      for (const f of fires) if (f.boss && near(f.x, f.y)) circle(f.x, f.y, f.reach, 0, clamp((f.seconds - f.age) / 0.6));
      for (const w of waves) for (const [k, color] of [[0, '#ffffff'], [-3, '#ff9d3b'], [-6, '#d9651a']]) { pen.fillStyle = color; const q = w.r + k; for (let a = 0; a < TAU; a += 2.4 / q) pen.fillRect(Math.round(w.x + Math.cos(a) * q), Math.round(w.y + Math.sin(a) * q / 1.35), 2, 2); }
      for (const b of balls) circle(b.x, b.y, 11, 0);
      for (const b of tossed) if (b.age > 0) circle(b.to[0], b.to[1], b.about.reach, b.age / b.fly);
      const list = [];
      if (ground1) neon(now, near);
      // Nobody may hide behind a container: it gets clear.
      const hides = (p) => (p.tall || p.feet) && [hero, ...opps, ...drops].some((o) => o.y < p.y - (p.feet ? 46 : 0) && o.y > p.y - (p.feet ? 68 : p.tall) - 14 && Math.abs(o.x - p.x) < (p.veil || (p.q % 2 ? p.hd : p.hw)) + 4);
      for (const p of PROPS) if (near(p.x, p.y, 110)) list.push([p.y, () => {
        const picture = propPicture(p);
        if (hides(p)) pen.globalAlpha = 0.5;
        at(picture, p.x, p.y, picture.ox, Math.round(picture.oy));
        pen.globalAlpha = 1;
        if (p.key === 'signal') { const go = Math.floor(now / 7 + (p.y > 300 ? 0 : 1)) % 2; pen.fillStyle = go ? '#39ff7a' : '#ff3d4a'; pen.fillRect(p.x - 1, p.y + (go ? -39 : -48), 3, 3); pen.drawImage(glow(9, go ? '#39ff7a' : '#ff3d4a'), p.x - 9, p.y - (go ? 45 : 54)); }
        if (p.key === 'fountain') water(now);
        if (p.key === 'barrel') fire(p.x, p.y - 14, now);
        if (p.flames) {
          pen.drawImage(glow(38, '#ff7a1e'), p.x - 38, p.y - 42);
          p.flames.forEach(([dx, up, size], i) => flame(p.x + dx, p.y - up, size, now + i * 3.7 + p.x));
          for (let k = 0; k < 8; k++) {
            const age = ((calm ? 1 : now) * 0.24 + k / 8 + p.x * 0.013) % 1; const size = Math.round(5 + age * 15);
            pen.globalAlpha = Math.min(1, age * 5) * (1 - age) * 0.42; pen.fillStyle = k % 2 ? '#2a2731' : '#77717f'; pen.fillRect(Math.round(p.x + Math.sin(k * 2.3 + age * 4) * (2 + age * 9) + age * 12 - size / 2), Math.round(p.y - 26 - age * 62 - size / 2), size, Math.round(size * 0.75));
          }
          pen.globalAlpha = 1;
        }
        if (p.key === 'flood') { const y = p.y - 87; pen.drawImage(glow(44, '#dfe9ff'), p.x - 44, y - 33); pen.drawImage(glow(20, '#ffffff'), p.x - 20, y - 15); }
        if (p.key === 'cop') { const on = calm ? 0 : Math.floor(now * 3 + p.x) % 2; const color = on ? '#ff3048' : '#3a7cff'; const side1 = p.q % 2 ? (on ? -6 : 6) : 0; pen.drawImage(glow(30, color), p.x - 30 + side1, p.y - 42); pen.fillStyle = color; pen.fillRect(p.x - 2 + side1, p.y - 21, 4, 3); }
      }]);
      for (const o of opps) if (near(o.x, o.y, 90)) list.push([o.y, () => {
        if (o.kind === 'boss') { drawBoss(o, now); return; }
        at(shadow, o.x, o.y, 11, 6);
        const picture = oppPicture(o.kind, o.who, o.angle, Math.floor(o.step) % STEPS, o.punch > 0 ? (o.punch < 0.22 ? 1 : 2) : 0, o.armed);
        at(o.hurt > 0.04 ? tinted(picture, 'rgb(255 255 255 / 0.75)') : picture, o.x, o.y, FRAME.ox, FRAME.oy);
        // Dizzy bubbles and flies over the feins
        if (o.kind === 'fein') for (const k1 of [0, 0.5]) { const k = (o.sway * 0.4 + k1) % 1; pen.fillStyle = k < 0.6 ? '#c79bff' : '#7550a4'; pen.fillRect(Math.round(o.x + Math.sin(o.sway * 2 + k1 * 7) * 5), Math.round(o.y - 32 - k * 11), k < 0.5 ? 2 : 1, k < 0.5 ? 2 : 1); }
        if (o.kind === 'fein') for (const k of [0, 2.1, 4.4]) { pen.fillStyle = '#0a0912'; pen.fillRect(Math.round(o.x + Math.sin(o.sway * 2.3 + k) * 8), Math.round(o.y - 31 + Math.cos(o.sway * 3.1 + k * 1.7) * 6), 1, 1); }
        if (o.life < o.full) { pen.fillStyle = '#0a0912'; pen.fillRect(Math.round(o.x) - 7, Math.round(o.y) - 36, 14, 3); pen.fillStyle = o.kind === 'snitch' || o.kind === 'fein' || o.kind === 'gang' ? '#f0505a' : '#67b6ea'; pen.fillRect(Math.round(o.x) - 6, Math.round(o.y) - 35, Math.ceil(12 * clamp(o.life / o.full)), 1); }
      }]);
      for (const i of drops) if (near(i.x, i.y)) list.push([i.y, () => {
        if (i.life - i.age < 3.5 && Math.floor(i.age * 6) % 2) return;
        const light = glow(17, ITEM_LIGHT[i.kind] || '#ffcf3f');
        at(light, i.x, i.y - 5, 17, 13);
        at(itemPicture(i.kind), i.x, i.y - 3 + Math.sin(now * 4 + i.x) * 1.6, 17, 20);
      }]);
      const other = state === 'playing' && swap();
      if (other) list.push([1e6, () => {
        const text = touch ? WEAPONS[inHand(other.kind)].name : `E ${WEAPONS[inHand(other.kind)].name}`; const w = wide(text) + 6; const x = Math.round(other.x - w / 2); const y = Math.round(other.y) - 58;
        frameBox(x, y, w, 11, '#ffcf3f'); write(pen, text, x + 3, y + 3, '#ffffff');
      }]);
      for (const f of fires) if (near(f.x, f.y)) for (const [x, y, size, from, last] of f.flames) list.push([y, () => {
        // Every flame grows fast and dies at its own time, the ones on the edge first
        const k = Math.min(1, f.age * 5) * clamp((f.seconds * last - f.age) / 0.8); if (k > 0) flame(x, y, size * k, now + from);
      }]);
      for (const o of opps) if (o.burns > 0 && near(o.x, o.y)) list.push([o.y + 0.1, () => { flame(o.x - 3, o.y - 6, 0.7, now + o.sway); flame(o.x + 3, o.y - 12, 0.8, now * 1.1 + o.sway + 3); }]);
      for (const b of balls) if (near(b.x, b.y)) list.push([b.y, () => { const z = Math.abs(Math.sin(b.age * 7)) * 11 + 5; at(shadow, b.x, b.y, 11, 6); at(rolling(Math.floor(b.age * 14) % 6), b.x, b.y - z, 12, 12); }]);
      const baseball = (x, y, z) => { at(shadow, x, y, 11, 6); const u = Math.round(x); const v = Math.round(y - z); pen.fillStyle = '#0a0912'; pen.fillRect(u - 3, v - 2, 7, 5); pen.fillRect(u - 2, v - 3, 5, 7); pen.fillStyle = '#ffffff'; pen.fillRect(u - 2, v - 2, 5, 5); pen.fillStyle = '#d1243a'; pen.fillRect(u - 1, v - 2, 1, 2); pen.fillRect(u + 1, v + 1, 1, 2); };
      for (const b of slugs) if (b.about.ball && near(b.x, b.y)) list.push([b.y, () => baseball(b.x, b.y, 13)]);
      for (const b of tossed) if (b.about.ball && b.age > 0) { const t = b.age / b.fly; list.push([mix(b.from[1], b.to[1], t), () => { const z = mix(30, 3, t) + Math.sin(t * Math.PI) * 110; const u = mix(b.from[0], b.to[0], t); const v = mix(b.from[1], b.to[1], t); if (b.hot) flame(u, v - z + 5, 0.8, now + u); baseball(u, v, z); }]); }
      const flying = tossed.filter((b) => b.age > 0 && !b.about.ball).map((b) => { const t = b.age / b.fly; return { kind: 'molotov', age: b.age, x: mix(b.from[0], b.to[0], t), y: mix(b.from[1], b.to[1], t), z: mix(40, 3, t) + Math.sin(t * Math.PI) * 46 }; });
      for (const b of [...bombs, ...flying]) if (b.kind === 'molotov') list.push([b.y, () => {
        const a = b.age * 14; const x = Math.round(b.x); const y = Math.round(b.y - b.z); const [c, s] = [Math.cos(a), Math.sin(a)];
        pen.globalAlpha = 0.5; pen.fillStyle = '#05040a'; pen.fillRect(x - 2, Math.round(b.y), 5, 2); pen.globalAlpha = 1;
        for (const [d, size, color] of [[-2, 6, '#0a0912'], [2, 5, '#0a0912'], [-2, 4, '#3a7a40'], [0, 3, '#5a9e58'], [2, 2, '#8cc482'], [4, 2, '#e4d9b4'], [6, 3, '#ff9d3b'], [7, 2, '#fff3a8']]) { pen.fillStyle = color; pen.fillRect(Math.round(x + c * d - size / 2), Math.round(y + s * d - size / 2), size, size); }
        pen.drawImage(glow(12, '#ff8a2b'), x - 12, y - 9);
      }]); else list.push([b.y, () => { pen.globalAlpha = 0.5; pen.fillStyle = '#05040a'; pen.fillRect(Math.round(b.x) - 2, Math.round(b.y), 5, 2); pen.globalAlpha = 1; pen.fillStyle = '#0a0912'; pen.fillRect(Math.round(b.x) - 3, Math.round(b.y - b.z) - 3, 6, 6); pen.fillStyle = Math.floor(b.age * 12) % 2 ? '#ff6a5a' : '#6f8436'; pen.fillRect(Math.round(b.x) - 2, Math.round(b.y - b.z) - 2, 4, 4); }]);
      list.push([hero.y, () => drawHero()]);
      for (const f of friends) list.push([f.y, () => {
        if (f.left < 2 && Math.floor(f.left * 8) % 2) return;
        pen.drawImage(shadow, Math.round(f.x) - 11, Math.round(f.y) - 6);
        drawMan(f, f.fit, f.gun);
        const [bx, by] = [Math.round(f.x) - 8, Math.round(f.y) - 38];
        pen.fillStyle = '#0a0912'; pen.fillRect(bx, by, 16, 3); pen.fillStyle = '#39ff7a'; pen.fillRect(bx + 1, by + 1, Math.ceil(14 * clamp(f.health / PERKS.glo.health)), 1);
      }]);
      list.sort((a, b) => a[0] - b[0]);
      for (const [, draw] of list) draw();

      for (const s of shots) {
        if (s.first) continue;
        const l = Math.hypot(s.vx, s.vy);
        for (let k = 0; k < 9; k++) { pen.fillStyle = k < 2 ? '#ffffff' : k < 5 ? '#fff3a8' : '#ff9d3b'; pen.fillRect(Math.round(s.x - s.vx / l * k), Math.round(s.y - 13 - s.vy / l * k), k < 4 ? 2 : 1, k < 4 ? 2 : 1); }
      }
      for (const b of slugs) if (!b.about.ball) { const l = b.about.speed; for (let k = 0; k < 8; k++) { pen.fillStyle = k < 2 ? '#ffffff' : k < 5 ? '#ff9a8a' : '#ff3048'; pen.fillRect(Math.round(b.x - b.vx / l * k), Math.round(b.y - 13 - b.vy / l * k), k < 5 ? 3 : 2, k < 5 ? 3 : 2); } }
      for (const c of casings) { pen.fillStyle = c.color; pen.fillRect(Math.round(c.x), Math.round(c.y - c.z), 2, 1); }
      for (const b of bits) {
        if (b.bolt) {
          for (let i = 1; i < b.bolt.length; i++) {
            const [ax, ay] = b.bolt[i - 1]; const [bx, by] = b.bolt[i]; const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
            for (let k = 0; k < n; k++) { const px = Math.round(mix(ax, bx, k / n)); const py = Math.round(mix(ay, by, k / n)); pen.fillStyle = b.color; pen.fillRect(px - 1, py, 3, 2); pen.fillStyle = '#ffffff'; pen.fillRect(px, py, 1, 1); }
          }
          continue;
        }
        if (b.ring) {
          if (b.age < 0) continue;
          const t = b.age / b.life; const colors = b.colors || ['#ffe08a', '#ff7a2b', '#ffffff', '#ffcf3f'];
          at(glow(b.r, t < 0.4 ? colors[0] : colors[1]), b.x, b.y - 4, b.r, Math.round(b.r * 0.75));
          pen.fillStyle = t < 0.5 ? colors[2] : colors[3];
          for (let a = 0; a < TAU; a += 3 / b.r) pen.fillRect(Math.round(b.x + Math.cos(a) * b.r * ease(t)), Math.round(b.y + Math.sin(a) * b.r * 0.75 * ease(t)), 2, 2);
        } else { pen.fillStyle = b.color; pen.fillRect(Math.round(b.x), Math.round(b.y - b.z), b.age < b.life * 0.5 ? 2 : 1, b.age < b.life * 0.5 ? 2 : 1); }
      }
      for (const f of floats) { const w = wide(f.text, f.size); write(pen, f.text, clamp(f.x, cx + 2, Math.max(cx + 2, cx + W - w - 3)), f.y - f.age * 20, f.color, f.size); }
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.drawImage(edge, 0, 0);
      if (slow > 0) { pen.fillStyle = `rgb(110 50 190 / ${0.2 * Math.min(1, slow)})`; pen.fillRect(0, 0, W, H); }
      if (flash > 0) { pen.fillStyle = `rgb(255 244 210 / ${ease(flash) * (calm ? 0.3 : 0.85)})`; pen.fillRect(0, 0, W, H); }
      if (siren > 0) {
        // Red and blue from the sides, slowly enough not to flash
        const power = Math.min(1, siren) * (calm ? 0.35 : 0.6);
        const wave = calm ? 0.5 : Math.sin(siren * 7) * 0.5 + 0.5;
        const beam = (color, from, strength) => { const g = pen.createLinearGradient(from, 0, from ? W * 0.6 : W * 0.4, 0); g.addColorStop(0, `rgb(${color} / ${strength * power})`); g.addColorStop(1, `rgb(${color} / 0)`); pen.fillStyle = g; pen.fillRect(0, 0, W, H); };
        beam('255 40 60', 0, wave); beam('50 110 255', W, 1 - wave);
      }
      if (hero.hurt > 0 && state === 'playing') { pen.fillStyle = '#cf2c3f'; const t = Math.ceil(hero.hurt * 10); pen.fillRect(0, 0, W, t); pen.fillRect(0, H - t, W, t); pen.fillRect(0, 0, t, H); pen.fillRect(W - t, 0, t, H); }
    }

    // Letters run around the court, two lights look for somebody
    const RIBBON = 'DEFENSE!   DEFENSE!   TONIGHT: SOSA LIVE   CHICAGO   NO SNITCHING   ';
    function arenaLights(now, near) {
      if (near(500, 426, 120) || near(700, 426, 120)) {
        for (const [from, to] of [[386, 566], [634, 814]]) {
          pen.save(); pen.beginPath(); pen.rect(from, 418, to - from, 15); pen.clip();
          const long1 = wide(RIBBON, 2) + 2; const start1 = 386 - (calm ? 0 : Math.floor(now * 34) % long1);
          for (let x = start1; x < to; x += long1) write(pen, RIBBON, x, 420, '#ff5a3b', 2, null);
          pen.restore();
        }
      }
      if (!calm && near(600, 540, 200)) for (const k of [0, 1]) { const light = glow(46, k ? '#ffe9b0' : '#ffffff'); pen.globalAlpha = 0.4; pen.drawImage(light, Math.round(600 + Math.sin(now * (0.5 + k * 0.17) + k * 2) * 130) - 46, Math.round(540 + Math.cos(now * (0.7 - k * 0.2) + k) * 50) - 34); }
      pen.globalAlpha = 1;
    }
    // The crowd jumps with red flares in its hands, a police helicopter looks for somebody
    const FANS = Array.from({ length: 70 }, (_, i) => { const x = 6 + chance(i * 3 + 1) * 1108; return [x, 44 + Math.floor(chance(i * 5 + 2) * 8) * 8, i]; }).filter(([x]) => { const m = Math.min(x, 1120 - x); return Math.abs(x - 560) > 90 && Math.abs(m - 340) > 88 && Math.abs(m - 202) > 34; });
    const FLARES = [[388, 352], [668, 292], [960, 316], [146, 286], [520, 460], [772, 566]];
    function parkLights(now, near) {
      if (camera.y < TOP) for (const [x, y, i] of FANS) if (near(x, y)) {
        const jump = calm ? 0 : Math.round(Math.abs(Math.sin(now * (3 + i % 3) + i)) * 3); const a = Math.round(x); const b = y - jump;
        pen.fillStyle = ['#d1243a', '#e8e4ea', '#3a90d0', '#ffcf3f'][i % 4]; pen.fillRect(a - 2, b, 5, 4); pen.fillStyle = i % 3 ? '#7a4a33' : '#c98a66'; pen.fillRect(a - 1, b - 3, 3, 3); pen.fillRect(a + 3, b - 3, 1, 4);
        if (i % 5 === 0) { pen.drawImage(glow(18, '#ff3040'), a - 14, b - 19); pen.fillStyle = Math.floor(now * 8 + i) % 2 ? '#ffd0c0' : '#ff5a4a'; pen.fillRect(a + 3, b - 7, 2, 3); }
      }
      // Flares that somebody threw on the grass
      for (const [x, y] of FLARES) if (near(x, y)) {
        const t = calm ? 0 : now; const r = Math.floor(t * 9 + x) % 3 ? 26 : 23; pen.drawImage(glow(r, '#ff3040'), x - r, y - Math.round(r * 0.75));
        for (let k = 0; k < 6; k++) { const age = (t * 0.3 + k / 6) % 1; const size = Math.round(3 + age * 10); pen.globalAlpha = (1 - age) * 0.32; pen.fillStyle = '#e0566a'; pen.fillRect(Math.round(x + Math.sin(k * 2 + age * 4) * 5 + age * 9 - size / 2), Math.round(y - 3 - age * 38 - size / 2), size, Math.round(size * 0.7)); }
        pen.globalAlpha = 1; pen.fillStyle = '#8a1424'; pen.fillRect(x - 1, y, 6, 2); pen.fillStyle = '#ffffff'; pen.fillRect(x - 3, y - 1, 3, 3);
      }
      if (calm) return;
      const x = 560 + Math.sin(now * 0.23) * 400; const y = 390 + Math.cos(now * 0.31) * 170;
      if (near(x, y, 80)) { pen.globalAlpha = 0.45; pen.drawImage(glow(64, '#cfe2ff'), Math.round(x) - 64, Math.round(y) - 48); pen.globalAlpha = 1; }
    }
    // Lights of the show on the lawn and boats on the lake
    const SHOW = ['#3df0e0', '#ff5fb0', '#ffcf3f', '#8a6cff', '#39ff7a'];
    function yardLights(now, near) {
      const t = calm ? 2 : now;
      if (camera.y < 400) for (let i = 0; i < 6; i++) {
        const x = 700 + (i - 2.5) * 62 + Math.sin(t * 0.7 + i * 1.3) * 74; const y = 262 + Math.sin(t * 0.9 + i * 2.1) * 56; const color = SHOW[(i + Math.floor(t / 4)) % 5];
        if (camera.y < TOP) { pen.drawImage(glow(9, color), 700 + (i - 2.5) * 40 - 9, 110 - 7); }
        if (near(x, y)) { pen.globalAlpha = 0.5; pen.drawImage(glow(34, color), Math.round(x) - 34, Math.round(y) - 26); pen.globalAlpha = 1; }
      }
      if (camera.y + H > FLOOR) {
        for (let i = 0; i < 60; i++) { const x = chance(i + 20) * WORLD.w; if (Math.sin(t * 1.6 + i * 2.7) > 0.5 && near(x, 1020) && !GROUNDS[4].exits.some(([a, b]) => x > a - 6 && x < b + 2)) { pen.fillStyle = i % 3 ? '#3f7c98' : '#a9dcec'; pen.fillRect(Math.round(x), 1008 + Math.floor(chance(i + 90) * 30), 3 + i % 4, 1); } }
        for (const [from, color] of [[100, '#ff5a4a'], [800, '#39ff7a']]) { const x = (from + t * 9) % (WORLD.w + 80) - 40; if (near(x, 1028) && !GROUNDS[4].exits.some(([a, b]) => x > a - 24 && x < b + 24)) { const a = Math.round(x); pen.fillStyle = '#e8e4ea'; pen.fillRect(a - 12, 1026, 24, 4); pen.fillRect(a - 9, 1030, 18, 2); pen.fillStyle = '#28304a'; pen.fillRect(a - 5, 1021, 10, 5); pen.drawImage(glow(9, color), a + 1, 1014); pen.fillStyle = color; pen.fillRect(a + 9, 1023, 2, 2); } }
      }
    }
    // Water of the fountain: a ring of jets falls into the middle, one jet goes up high. The color changes slowly
    function water(now) {
      const { x, y, rx, ry } = YARD; const t = calm ? 1.5 : now; const k = t / 5; const color = SHOW[Math.floor(k) % 5]; const next = SHOW[(Math.floor(k) + 1) % 5]; const part = ease((k % 1 - 0.7) / 0.3);
      for (const [c, a] of [[color, 1 - part], [next, part]]) if (a > 0.02) { pen.globalAlpha = a * 0.75; pen.drawImage(glow(70, c), x - 70, y - 72); pen.drawImage(glow(34, c), x - 34, y - 92); }
      const drop1 = (px, py, size, white, a) => { pen.globalAlpha = a; pen.fillStyle = white ? '#f2fdff' : part > 0.5 ? next : color; pen.fillRect(Math.round(px), Math.round(py), size, size); };
      for (let i = 0; i < 20; i++) {
        const way1 = i / 20 * TAU; const [c, n] = [Math.cos(way1), Math.sin(way1)];
        for (let j = 0; j < 9; j++) { const u = (t * 0.55 + j / 9 + i * 0.37) % 1; const d = mix(0.84, 0.44, u); drop1(x + c * rx * d, y + n * ry * d - 5 - Math.sin(u * Math.PI) * 26 - u * 8, 2, (i + j) % 3 === 0, 0.85); }
      }
      const high = 54 + Math.sin(t * 0.8) * 12;
      for (let j = 0; j < 46; j++) { const u = (t * 0.7 + j / 46 * 3) % 1; const side1 = (chance(j) - 0.5) * 2; const up = u < 0.5 ? 1 - (1 - u * 2) ** 2 : 1 - (u * 2 - 1) ** 2; drop1(x + side1 * (1 + u * u * 15), y - 32 - up * high, j % 4 ? 2 : 3, j % 3 > 0, 1 - u * 0.5); }
      pen.globalAlpha = 1;
    }
    // Everything that lives in Downtown: broken signs, running bulbs, steam from the road and the light of a train above
    function neon(now, near) {
      for (const s of GROUNDS[ground1].signs) if (s.flicker && !calm) { const k = (now + s.flicker) % 6.5; if ((k < 0.09 || (k > 0.2 && k < 0.42) || (k > 3 && k < 3.06)) && near(s.x + s.w / 2, s.y, 120)) write(pen, s.text, s.x, s.y, s.off, s.size, null); }
      if (ground1 === 2) { arenaLights(now, near); return; }
      if (ground1 === 3) { parkLights(now, near); return; }
      if (ground1 === 4) { yardLights(now, near); return; }
      if (camera.y < TOP) {
        const run = calm ? 0 : Math.floor(now * 5);
        BULBS.forEach(([x, y], i) => { const on = (Math.floor(i / 2) + run) % 3; pen.fillStyle = on ? '#fff0bd' : '#8a3a1a'; pen.fillRect(x - 1, y - 1, 3, 3); });
      }
      const train = calm ? -1 : (now % 34) * 420 - 900;
      if (train > 0 && train < 2400) { pen.fillStyle = 'rgb(255 226 160 / 0.13)'; for (let k = 0; k < 22; k++) { const y = 760 - train + k * 34; if (y > 372 && y < 752) { pen.fillRect(520, y, 26, 22); pen.fillRect(574, y, 26, 22); } } }
      for (const [x, y] of VENTS) if (near(x, y)) for (let k = 0; k < 7; k++) {
        const age = ((calm ? 1 : now) * 0.35 + k / 7) % 1; const size = Math.round(3 + age * 9);
        pen.globalAlpha = (1 - age) * 0.2; pen.fillStyle = '#c2c6d2'; pen.fillRect(Math.round(x + Math.sin(k * 2.3 + age * 3) * (3 + age * 7) - size / 2), Math.round(y - age * 34 - size / 2), size, Math.round(size * 0.7));
      }
      pen.globalAlpha = 1;
    }

    function drawHero() {
      const [x, y] = [Math.round(hero.x), Math.round(hero.y)];
      if (state === 'dying' || state === 'dead') {
        const far = state === 'dead' || since > 0.2 ? 1 : 0;
        pen.drawImage(fallenPicture(`hero${outfit}`, OUTFITS[outfit], hero.angle, far), x - LYING.ox, y - LYING.oy);
        return;
      }
      if (hero.car > 0) {
        const c = Math.cos(hero.angle); const n = Math.sin(hero.angle);
        pen.drawImage(glow(34, '#fff3c8'), Math.round(x + c * 58) - 34, Math.round(y + n * 42) - 26);
        const picture = carPicture(hero.angle);
        pen.globalAlpha = 0.45; pen.fillStyle = '#05040a';
        for (let i = -34; i <= 34; i += 4) pen.fillRect(Math.round(x + c * i) - 15, Math.round(y + n * i * SQUASH) - 8, 30, 18);
        pen.globalAlpha = 1;
        // Shortly before the end it starts to glow.
        pen.drawImage(hero.car < 2.5 && Math.floor(hero.car * 7) % 2 ? tinted(picture, 'rgb(255 90 40 / 0.55)') : picture, x - CAR.ox, y - CAR.oy);
        return;
      }
      pen.drawImage(shadow, x - 11, y - 6);
      if (hero.vampire > 0) pen.drawImage(glow(24, '#ff2a3d'), x - 24, y - 30);
      if (hero.belly > 0) pen.drawImage(glow(24, BELLY.color), x - 24, y - 30);
      if (hero.boom > 0) pen.drawImage(glow(24, '#ff8a2b'), x - 24, y - 30);
      const pills = hero.fast > 0 ? hero.pills : 0; const left = clamp(hero.fast / 1.5);                // it fades out with the pill
      if (pills > 1) { const r = pills > 2 ? 34 : 25; const beat = pills > 2 && !calm ? 0.75 + Math.sin(time * 9) * 0.25 : 0.8; pen.globalAlpha = beat * left; pen.drawImage(glow(r, '#3df0e0'), x - r, y - 14 - Math.round(r * 0.75)); pen.globalAlpha = 1; }
      // With three of them lights run around him, half of the way behind his back.
      const lights = (front) => {
        if (pills < PILLS) return;
        for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) {
          const a = time * (calm ? 2 : 7) + i / 4 * TAU - k * 0.13;
          if (Math.sin(a) > 0 !== front) continue;
          pen.globalAlpha = (1 - k * 0.19) * left; pen.fillStyle = k ? '#3df0e0' : '#ffffff';
          const s = k < 2 ? 2 : 1; pen.fillRect(Math.round(x + Math.cos(a) * 17), Math.round(y - 13 + (i % 2 ? 5 : -5) + Math.sin(a) * 6), s, s);
        }
        pen.globalAlpha = 1;
      };
      lights(false);
      drawMan(hero, outfit, gun(), hero.leap > 0.4 ? Math.sin((0.9 - hero.leap) / 0.5 * Math.PI) * 22 : 0);
      lights(true);
      if (touch && aiming()) {
        // Dots show where he aims.
        pen.fillStyle = '#ffffff';
        for (let i = 0; i < 6; i++) { pen.globalAlpha = 0.75 - i * 0.11; pen.fillRect(Math.round(x + sight.dx * (26 + i * 9)), Math.round(y - 12 + sight.dy * (26 + i * 9)), 2, 2); }
        pen.globalAlpha = 1;
      }
    }
    function drawMan(who, fit, kind, high = 0) {
      const [x, y] = [Math.round(who.x), Math.round(who.y - high)];
      const angle = who.look > 0 ? who.shot : who.angle;       // he looks where he shoots
      const back = who.kick > 0.04 ? 1 : 0;
      const hx = x - Math.round(Math.cos(angle) * back); const hy = y - Math.round(Math.sin(angle) * back);
      const picture = heroPicture(fit, angle, who.moving ? Math.floor(who.step) % STEPS : -1, kind);
      const shotLight = who.kick > 0.045 && !WEAPONS[kind].throws;
      const long = ['shotgun', 'spas', 'ak', 'minigun'].includes(kind) ? 20 : kind === 'uzi' ? 15 : kind === 'deagle' ? 20 : 17;
      const aside = TWO[kind] ? who.hand * 3.8 : 2.6;
      const fx = Math.round(hx + Math.cos(angle) * long - Math.sin(angle) * aside); const fy = Math.round(hy + (Math.sin(angle) * long + Math.cos(angle) * aside) * SQUASH - 15);
      const muzzle = () => {
        pen.drawImage(glow(22, '#ffb84a'), fx - 22, fy - 16);
        pen.fillStyle = '#ff9d3b'; pen.fillRect(fx - 3, fy - 3, 6, 6);
        pen.fillStyle = '#fff3a8'; for (let i = 0; i < 5; i++) pen.fillRect(Math.round(fx + Math.cos(angle) * i * 1.6) - 1, Math.round(fy + Math.sin(angle) * i * 1.6) - 1, 3, 3);
        pen.fillStyle = '#ffffff'; pen.fillRect(fx - 1, fy - 1, 3, 3);
      };
      if (who === hero && hero.fast > 0) trail.forEach(([tx, ty], i) => { if (i % 3 === 0) { pen.globalAlpha = 0.12 + i / trail.length * (0.2 + hero.pills * 0.07); pen.drawImage(tinted(picture, 'rgb(61 240 224 / 0.8)'), Math.round(tx) - FRAME.ox, Math.round(ty) - FRAME.oy); } });
      pen.globalAlpha = 1;
      if (who === hero && hero.safe > 0) { const light = glow(26, '#6cff7a'); if (hero.safe > 1.2 || Math.floor(hero.safe * 8) % 2) pen.drawImage(light, x - 26, y - 33); }
      if (shotLight && Math.sin(angle) < 0) muzzle();
      pen.drawImage(who.hurt > 0.18 ? tinted(picture, 'rgb(255 70 80 / 0.6)') : picture, hx - FRAME.ox, hy - FRAME.oy);
      if (shotLight && Math.sin(angle) >= 0) muzzle();
    }

    // A tongue of fire on the ground
    function flame(x, y, size, now) {
      const t = Math.floor(now * 10); x = Math.round(x); y = Math.round(y);
      for (let i = -3; i <= 3; i++) {
        const high = Math.round(((4 - Math.abs(i)) * 2.1 + noise(i + t * 7, x) * 5) * size);
        if (high > 0) for (const [part, color] of [[1, '#b93a14'], [0.75, '#ff7a1e'], [0.5, '#ffb13b'], [0.25, '#fff3a8']]) { const h = Math.ceil(high * part); if (part === 1 || Math.abs(i) < 3) { pen.fillStyle = color; pen.fillRect(x + i, y - h, 1, h); } }
      }
    }
    function fire(x, y, now) {
      pen.drawImage(glow(24, '#ff8a2b'), x - 24, y - 20);
      const t = Math.floor(now * 9);
      for (let i = -4; i <= 4; i++) {
        const high = Math.round((5 - Math.abs(i)) * 1.5 + noise(i + t * 7, x) * 5);
        for (let j = 0; j < high; j++) { const k = j / high; pen.fillStyle = k < 0.3 ? '#fff3a8' : k < 0.6 ? '#ffb13b' : '#d9511a'; pen.fillRect(x + i, y - j, 1, 1); }
      }
    }

    function frameBox(x, y, w, h, line = '#5b6172', fill = 'rgb(8 7 14 / 0.72)') {
      pen.fillStyle = fill; pen.fillRect(x, y, w, h);
      pen.fillStyle = line; pen.fillRect(x, y, w, 1); pen.fillRect(x, y + h - 1, w, 1); pen.fillRect(x, y, 1, h); pen.fillRect(x + w - 1, y, 1, h);
    }
    const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
    const count = (n) => Math.round(n).toLocaleString('en-US');
    const facePicture = (i) => once(`face${i}`, () => render(person(OUTFITS[i], { fine: true }), { w: 24, h: 24, ox: 12, oy: 61, yaw: Math.PI / 2 - 0.35, scale: 1.75, tilt: 0.12, dither: false }));

    function panel() {
      const x = 5 + inset[3]; const y = 5 + inset[0];
      pen.fillStyle = 'rgb(8 7 14 / 0.6)'; pen.fillRect(x - 2, y - 2, 102, 38);
      write(pen, `LV ${level}`, x, y + 29, '#ffcf3f');
      pen.fillStyle = '#4a3a10'; pen.fillRect(x + 28, y + 30, 70, 3); pen.fillStyle = '#ffcf3f'; pen.fillRect(x + 28, y + 30, Math.floor(70 * clamp(exp / nextLevel(level))), 3);
      frameBox(x, y, 26, 26, OUTFITS[outfit].color);
      pen.drawImage(facePicture(outfit), x + 1, y + 1);
      const length = 62;
      pen.fillStyle = '#0a0912'; pen.fillRect(x + 28, y, length + 2, 9);
      pen.fillStyle = '#3d0713'; pen.fillRect(x + 29, y + 1, length, 7);
      const h = hero.health / hero.full; const color = h > 0.6 ? ['#39ff7a', '#1a9a4a'] : h > 0.3 ? ['#ffcf3f', '#c98a1c'] : ['#ff4a55', '#a3142b'];
      pen.fillStyle = color[1]; pen.fillRect(x + 29, y + 1, Math.ceil(length * h), 7);
      pen.fillStyle = color[0]; pen.fillRect(x + 29, y + 1, Math.ceil(length * h), 4);
      write(pen, String(Math.ceil(hero.health)), x + 31, y + 2, '#ffffff');
      if (hero.armor > 0) { pen.fillStyle = '#0a0912'; pen.fillRect(x + 28, y + 8, length + 2, 4); pen.fillStyle = '#67b6ea'; pen.fillRect(x + 29, y + 9, Math.ceil(length * hero.armor / PERKS.armor.takes), 2); }
      // What works right now and for how long
      const works = (kind, left) => { const p = PERKS[kind]; return p ? [p.tag, left, kind === 'audi' ? audiSeconds() : p.seconds, p.color] : [EXTRAS[kind].tag || EXTRAS[kind].name, left, seconds(kind), ITEM_LIGHT[kind]]; };
      [[pillName(), hero.fast, seconds('pill'), ITEM_LIGHT.pill], works('lean', slow), [BELLY.tag, hero.belly, BELLY.seconds, BELLY.color], works('joint', hero.safe), works('xanny', hero.xanny), works('bling', hero.bling), works('ammo', hero.ammoLeft), works('boom', hero.boom), works('vampire', hero.vampire), works('feds', hero.feds), works('minigun', hero.mini), works('audi', hero.car), works('glo', Math.max(0, ...friends.map((f) => f.left))), works('aezakmi', clock.quiet), [LOOT.almost.tag, hero.almost ? 1 : 0, 1, LOOT.almost.color]]
        .filter(([, left]) => left > 0).forEach(([name, left, all, color], i) => {
          const at = y + 39 + barRoom() + i * 10;
          pen.fillStyle = 'rgb(8 7 14 / 0.6)'; pen.fillRect(x - 2, at - 2, 66, 9);
          write(pen, name, x, at, color);
          pen.fillStyle = color; pen.fillRect(x + 36, at + 1, Math.ceil(25 * clamp(left / all)), 3);
        });
      pen.drawImage(itemPicture(gun()), x + 25, y + 7);
      const w = WEAPONS[gun()];
      write(pen, w.name, x + 58, y + 13, '#e8e4ea');
      write(pen, hero.ammo === Infinity || hero.mini > 0 || (hero.ammoLeft > 0 && !WEAPONS[hero.weapon].throws) ? 'NO LIMIT' : String(hero.ammo), x + 58, y + 21, hero.ammo < 10 ? '#ff7f8f' : '#a6aab8');
      const right = W - 5 - inset[1] - Math.ceil(36 / scale);
      const points = count(score.points);
      const line = `${clockText(time)}  OPPS ${score.opps}`;
      const room = Math.max(wide(points, 2), wide(line)) + 8;
      pen.fillStyle = 'rgb(8 7 14 / 0.6)'; pen.fillRect(right - room + 4, y - 3, room, 26);
      write(pen, points, right - wide(points, 2), y, '#ffffff', 2);
      write(pen, line, right - wide(line), y + 14, '#c2c6d2');
      // The skills of this round
      const list = Object.keys(SKILLS).filter(has).map((kind) => [has(kind) > 1 ? `${SKILLS[kind].tag} X${has(kind)}` : SKILLS[kind].tag, SKILLS[kind].color]);
      list.forEach(([text, color], i) => {
        const top1 = y + 44 + barRoom() + i * 9;
        pen.fillStyle = 'rgb(36 18 63 / 0.75)'; pen.fillRect(right - wide(text) - 7, top1 - 2, wide(text) + 9, 9);
        pen.fillStyle = '#ffcf3f'; pen.fillRect(right - wide(text) - 7, top1 - 2, 1, 9);
        write(pen, text, right - wide(text), top1, color);
      });
      const coming = nextFit();
      if (coming >= 0) {
        pen.fillStyle = '#4a3a10'; pen.fillRect(right - room + 6, y + 21, room - 6, 1);
        pen.fillStyle = OUTFITS[coming].color; pen.fillRect(right - room + 6, y + 21, Math.floor((room - 6) * part(fitTasks(coming))), 1);
      }
      if (opened.length) {
        const [o] = opened; const at = Math.round(H * 0.24);
        middle(pen, o.name, W / 2, at, o.color, 2); middle(pen, 'UNLOCKED', W / 2, at + 15, '#ffcf3f', 2);
      }
      bossBar();
      const by = Math.min(5, 1 + Math.floor(combo.count / 5));
      if (by > 1) write(pen, `X${by}`, right - wide(`X${by}`, 2), y + 27, '#39ff7a', 2);
    }

    const STICK = 32;
    const takeButton = () => { const g = home(1); return { x: g.x - 38, y: g.y - STICK - 28, w: 76, h: 22 }; };
    const home = (right) => ({ x: right ? W - 42 - inset[1] : 42 + inset[3], y: H - 48 - inset[2] });
    const discPicture = (r, colors) => once(`disc${r}${colors}`, () => { const s = sheet(r * 2 + 1, r * 2 + 1); const old = pen; const ink = s.getContext('2d'); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j); if (d < r) { ink.fillStyle = d > r - 1.7 ? colors[2] : i + j < -r * 0.5 ? colors[1] : colors[0]; ink.fillRect(r + i, r + j, 1, 1); } } return old && s; });
    function controls() {
      if (!touch) return;
      const h = home();
      pen.globalAlpha = stick.id === null ? 0.5 : 0.75;
      pen.drawImage(discPicture(STICK, ['rgb(20 20 32 / 0.55)', 'rgb(40 42 60 / 0.55)', '#959db0']), h.x - STICK, h.y - STICK);
      pen.drawImage(discPicture(13, ['#5b6172', '#959db0', '#0e0f16']), Math.round(h.x + stick.dx * 20) - 13, Math.round(h.y + stick.dy * 20) - 13);
      // The right one is only for weapons, in the car it waits.
      const g = home(1); const down = sight.id !== null; const drives = hero.car > 0;
      pen.globalAlpha = drives ? 0.2 : down ? 0.8 : 0.55;
      pen.drawImage(discPicture(STICK, ['rgb(48 10 20 / 0.55)', 'rgb(80 20 34 / 0.55)', '#f0505a']), g.x - STICK, g.y - STICK);
      pen.globalAlpha = drives ? 0.2 : down ? 1 : 0.8;
      const kx = Math.round(g.x + sight.dx * 18); const ky = Math.round(g.y + sight.dy * 18);
      pen.drawImage(discPicture(16, down ? ['#a3142b', '#d1243a', '#ffc9c4'] : ['#6e0c1e', '#a3142b', '#f0505a']), kx - 16, ky - 16);
      if (!drives) middle(pen, WEAPONS[gun()].throws ? 'THROW' : 'SHOOT', kx + 1, ky - 2, '#ffffff');
      pen.globalAlpha = 1;
      const other = swap();
      if (other) { const b = takeButton(); frameBox(b.x, b.y, b.w, b.h, '#ffcf3f', 'rgb(60 44 10 / 0.9)'); middle(pen, `TAKE ${WEAPONS[inHand(other.kind)].name}`, b.x + b.w / 2, b.y + 9, '#ffffff'); }
    }

    const bigTitle = (size) => [once(`t1${size}`, () => banner('SOSA 2', size, C.puffer.slice(1))), once(`t2${size}`, () => banner('CHIRAQ', size, C.steel.slice(2).concat(C.white[3])))];
    let cards = [];
    const figure = (i, size1, a16, w, h) => once(`big${i}/${size1}/${a16}/${w}x${h}/${unlocked(i)}`, () => {
      const picture = render(person(OUTFITS[i], { fine: true }), { w, h, ox: w / 2, oy: h - 3 * size1, yaw: Math.PI / 2 + a16 / 24 * TAU, scale: size1, tilt: 0.14, dither: true });
      // A locked one is only a shadow.
      if (!unlocked(i)) { const ink = picture.getContext('2d'); ink.globalCompositeOperation = 'source-atop'; ink.fillStyle = '#2b2d3e'; ink.fillRect(0, 0, w, h); }
      return picture;
    });
    // What is left to do: [text, color] of every task
    const todo = (tasks) => tasks.map(([what, many]) => {
      const is = amount(what); const [, kind, i] = /^(boss|map)(\d)$/.exec(what) || [];
      const text = kind === 'boss' ? `KILL ${BOSSES[MAPS[i].id].name}` : `${kind ? `${MAPS[i].short || MAPS[i].name} SCORE` : COUNTED[what]} ${count(Math.min(is, many))}/${count(many)}`;
      return [text, is >= many ? '#39ff7a' : '#ffcf3f'];
    });
    const padlock = (x, y, color) => { pen.fillStyle = color; pen.fillRect(x + 1, y, 5, 1); pen.fillRect(x + 1, y, 1, 4); pen.fillRect(x + 5, y, 1, 4); pen.fillRect(x, y + 4, 7, 5); pen.fillStyle = '#0a0912'; pen.fillRect(x + 3, y + 6, 1, 2); };
    function chooser(now) {
      // The street behind, dark
      pen.setTransform(1, 0, 0, 1, 0, 0);
      const drift = calm ? 200 : 200 + Math.sin(now * 0.08) * 160;
      pen.drawImage(street, -Math.round(drift), -Math.round(clamp(206 - H * 0.72, 0, 60)));
      pen.fillStyle = 'rgb(8 6 16 / 0.62)'; pen.fillRect(0, 0, W, H);
      pen.drawImage(edge, 0, 0);
      const tall = H > W;
      const size = tall ? Math.min(4, Math.floor((W - 20) / 48)) : H > 230 ? 3 : 2;
      const [a, b] = bigTitle(size);
      const topAt = inset[0] + (tall ? Math.round(H * 0.07) : 8);
      let under;
      if (tall) { pen.drawImage(a, Math.round((W - a.width) / 2), topAt); pen.drawImage(b, Math.round((W - b.width) / 2), topAt + a.height); under = topAt + a.height * 2; } else {
        const x = Math.round((W - a.width - b.width - 6) / 2);
        pen.drawImage(a, x, topAt); pen.drawImage(b, x + a.width + 6, topAt); under = topAt + a.height;
      }
      middle(pen, player ? `${player.name}, CHOOSE YOUR OUTFIT` : 'CHOOSE YOUR OUTFIT', W / 2, under + 7, '#ffcf3f');
      const tall1 = H > W; mapAt = tall1 ? under + 17 : Math.max(25, Math.ceil(58 / scale)) + inset[0];      // not under the cross
      if (gallery()) slides(now, under + (tall1 ? 36 : 18)); else grids(under + (tall1 ? 36 : 18));
      const b1 = menuButton();
      const b3 = mapButton(); frameBox(b3.x, b3.y, b3.w, b3.h, MAPS[ground1].color, 'rgb(8 7 14 / 0.7)'); middle(pen, mapText(), b3.x + b3.w / 2, b3.y + 5, MAPS[ground1].color);
      frameBox(b1.x, b1.y, b1.w, b1.h, '#353946', 'rgb(8 7 14 / 0.7)'); middle(pen, 'COMMANDS', b1.x + b1.w / 2, b1.y + 5, '#a6aab8');
      if (ladder) { const b2 = ladderButton(); frameBox(b2.x, b2.y, b2.w, b2.h, '#c98a1c', 'rgb(8 7 14 / 0.7)'); middle(pen, 'LADDER', b2.x + b2.w / 2, b2.y + 5, '#ffcf3f'); }
      credits().forEach((line, i, all) => middle(pen, line, W / 2, H - inset[2] - lift() - (all.length - i) * 8, i === all.length - 1 && all.length > 1 ? '#ffcf3f' : '#a6aab8'));
      if (menu) menuBox();
    }
    const lift = () => (touch ? 2 : 17);                // the hints for the keys are under it
    // Who made it and which version it is, in one line where it fits
    const credits = () => { const [who, now] = ['PROMPTED BY @LORDKOSINAR, CREATED BY CLAUDE', `VERSION ${VERSION}`]; const line = `${who} - ${now}`; return wide(line) < W - 12 - inset[1] - inset[3] ? [line] : [who, now]; };
    // On a phone there is one fit on the screen and a finger moves to the next one.
    const gallery = () => touch || H > W;
    let swipe = null;              // the finger: { id, from, x, at }
    let glide = 0;                 // how far beside its place the fit still is, it goes to 0
    let glided = 0;
    let facing = 0;                // a new picture of a turning fit takes a while, so nobody turns while it moves
    const beside = () => glide + (swipe ? swipe.x - swipe.from : 0);
    const near = (d) => (outfit + d + OUTFITS.length) % OUTFITS.length;
    function flip(d) { const from = beside(); swipe = null; pick(near(d)); glide = calm ? 0 : from + d * W; }
    function slides(now, top) {
      glide *= Math.exp(-clamp(now - glided, 0, 0.05) * 13); glided = now;
      if (Math.abs(glide) < 0.6) glide = 0;
      const tall = H > W; const shift = Math.round(beside());
      const dotsAt = H - inset[2] - (tall ? 20 : 6) - lift() - credits().length * 8;
      const room = W - 20 - inset[1] - inset[3];
      // Upright everything is under the fit, on a phone lying on its side next to it
      const words1 = tall ? Math.min(room - 24, 210) : 170;
      const lines = Math.max(...OUTFITS.map((o) => wrap(FITS[o.id].text, 1, words1).length)) * 9;
      const low = tall ? dotsAt - 60 - lines : dotsAt - 8;
      const size = Math.max(1, Math.floor(Math.min((room - 50) / 24, (low - top) / 35, 6) * 2) / 2);
      const w = Math.round(24 * size); const h = Math.round(35 * size);
      const mid = tall ? W / 2 : W / 2 - 95; const by = top + Math.round((low - top - h) / 2);
      const column = tall ? W / 2 : W / 2 + 75; const nameAt = tall ? low + 6 : Math.round((top + low) / 2) - 34;
      if (!shift) facing = calm ? 0 : side(OUTFITS[outfit].back ? since * 1.1 : Math.sin(since * 0.9) * 0.9 + (Math.floor(since / 7) % 2 ? since * 0.9 : 0), 24);
      const play1 = { w: 92, h: 20 }; play1.x = Math.round(column - play1.w / 2); play1.y = nameAt + 20 + lines;
      for (const d of [0, -1, 1]) {
        const x = shift + d * W;
        if (Math.abs(x) >= W) continue;
        const i = near(d); const o = OUTFITS[i];
        const light = glow(Math.floor(w / 2), o.color); pen.drawImage(light, Math.round(mid + x) - Math.floor(w / 2), by + h - Math.round(light.height * 0.62));
        pen.drawImage(figure(i, size, d || shift ? 0 : facing, w, h), Math.round(mid + x - w / 2), by);
        middle(pen, o.name, column + x, nameAt, '#ffffff', 2);
        wrap(FITS[o.id].text, 1, words1).forEach((line, k) => middle(pen, line, column + x, nameAt + 17 + k * 9, '#ffcf3f'));
        if (unlocked(i)) { frameBox(play1.x + x, play1.y, play1.w, play1.h, '#39ff7a', 'rgb(10 40 22 / 0.85)'); middle(pen, 'PLAY', column + x, play1.y + 5, '#39ff7a', 2); } else {
          todo(fitTasks(i)).forEach(([text, color], k) => { middle(pen, text, column + x, play1.y + 2 + k * 9, color); if (!k) padlock(Math.round(column + x - wide(text) / 2) - 11, play1.y, '#ffcf3f'); });
        }
      }
      // The neighbours are painted ahead, one in a frame, so that the first swipe does not stutter
      if (!shift && since > 0.45) for (const d of [1, -1]) if (!ahead.has(`${near(d)}/${size}`)) { ahead.add(`${near(d)}/${size}`); figure(near(d), size, 0, w, h); break; }
      const arrowY = by + Math.round(h / 2);
      for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { pen.fillStyle = '#c2c6d2'; pen.fillRect(Math.round(s < 0 ? 8 + inset[3] + k : W - 10 - inset[1] - k), arrowY - k, 2, 1); pen.fillRect(Math.round(s < 0 ? 8 + inset[3] + k : W - 10 - inset[1] - k), arrowY + k, 2, 1); }
      OUTFITS.forEach((o, i) => { pen.fillStyle = i === outfit ? o.color : unlocked(i) ? '#7c8091' : '#353946'; pen.fillRect(Math.round(W / 2 - OUTFITS.length * 5 + i * 10) + 2, dotsAt, 6, 3); });
      const strip = { y: top, h: low - top, w: 36 + inset[3] };
      cards = []; cards.cols = 1; cards.show = { x: 0, y: top, w: W, h: dotsAt - top }; cards.arrows = [{ ...strip, x: 0, d: -1 }, { ...strip, x: W - strip.w, d: 1 }];
    }
    const ahead = new Set();
    function grids(top) {
      const tall = H > W;
      const bottom = H - inset[2] - (tall ? Math.round(H * 0.21) : touch ? 38 : 30);
      const room = bottom - top;
      // The chosen fit is big and turns around, the others wait on small cards.
      const fits = (w, h) => Math.max(1, Math.floor(Math.min(w / 22, h / 35) * 2) / 2);
      const gap = 4; const wideW = Math.min(W - 12 - inset[1] - inset[3], 430);
      const cols = tall ? 3 : Math.ceil(OUTFITS.length / 2); const rows = Math.ceil(OUTFITS.length / cols);
      const show = tall ? { w: Math.min(W - 12, 190), h: Math.round(room * 0.42) } : { w: Math.round(wideW * 0.3), h: room };
      const cell = tall ? { w: Math.floor((show.w - gap * 2) / 3), h: Math.floor((room - show.h - gap * rows) / rows) } : { w: Math.floor((wideW - show.w - gap * cols) / cols), h: Math.floor((room - gap * (rows - 1)) / rows) };
      show.x = Math.round(tall ? (W - show.w) / 2 : (W - wideW) / 2); show.y = top;
      const grid = tall ? { x: show.x, y: top + show.h + gap } : { x: show.x + show.w + gap, y: top };
      const o = OUTFITS[outfit]; const open = unlocked(outfit);
      frameBox(show.x, show.y, show.w, show.h, o.color, 'rgb(18 16 30 / 0.85)');
      const turn1 = calm ? 0 : side(o.back ? since * 1.1 : Math.sin(since * 0.9) * 0.9 + (Math.floor(since / 7) % 2 ? since * 0.9 : 0), 24);
      const about = wrap(FITS[o.id].text, 1, show.w - 8); const most1 = Math.max(...OUTFITS.map((one) => wrap(FITS[one.id].text, 1, show.w - 8).length)) * 8 + 2 + (nextFit() < 0 ? 0 : 18);
      const big = Math.min(4.5, fits(show.w - 4, show.h - 32 - most1)); const bw = Math.round(24 * big); const bh = Math.round(35 * big);
      const bx = Math.round(show.x + (show.w - bw) / 2); const by = show.y + Math.round((show.h - 26 - most1 - bh) / 2) + 2;
      const g = glow(Math.floor(bw / 2), o.color); pen.drawImage(g, Math.round(show.x + show.w / 2) - Math.floor(bw / 2), by + bh - Math.round(g.height * 0.62));
      pen.drawImage(figure(outfit, big, turn1, bw, bh), bx, by);
      middle(pen, o.name, show.x + show.w / 2, show.y + show.h - 24 - most1, '#ffffff');
      about.forEach((line, i) => middle(pen, line, show.x + show.w / 2, show.y + show.h - 14 - most1 + i * 8, '#ffcf3f'));
      if (open) middle(pen, touch ? 'TAP TO PLAY' : 'SPACE PLAYS', show.x + show.w / 2, show.y + show.h - 13, '#39ff7a');
      else {
        const list = todo(fitTasks(outfit)); const at = show.y + show.h - 4 - list.length * 9;
        list.forEach(([text, color], i) => middle(pen, text, show.x + show.w / 2, at + i * 9, color));
        padlock(show.x + 5, show.y + 5, '#ffcf3f');
      }
      cards = OUTFITS.map((one, i) => {
        const x = grid.x + (i % cols) * (cell.w + gap); const y = grid.y + Math.floor(i / cols) * (cell.h + gap); const on = i === outfit;
        frameBox(x, y, cell.w, cell.h, on ? one.color : '#353946', on ? 'rgb(18 16 30 / 0.85)' : 'rgb(8 7 14 / 0.7)');
        const small = fits(cell.w - 4, cell.h - 14); const w = Math.round(24 * small); const h = Math.round(35 * small);
        pen.globalAlpha = on || !unlocked(i) ? 1 : 0.6;
        pen.drawImage(figure(i, small, 0, w, h), Math.round(x + (cell.w - w) / 2), y + 2 + Math.round((cell.h - 13 - h) / 2));
        pen.globalAlpha = 1;
        const text = unlocked(i) ? one.name : `${Math.floor(part(fitTasks(i)) * 100)}%`;
        if (!unlocked(i)) padlock(Math.round(x + cell.w / 2) - 3, y + Math.round(cell.h / 2) - 4, '#ffcf3f');
        middle(pen, text, x + cell.w / 2, y + cell.h - 9, on ? '#ffffff' : unlocked(i) ? '#7c8091' : '#c98a1c');
        return { x, y, w: cell.w, h: cell.h };
      });
      cards.show = show; cards.cols = cols;
    }

    /* ----- Command menu ----- */

    // kind: code, name, pin (fresh: of a new name) or ladder. must: it cannot be closed, only the whole game
    let menu = null;               // { kind, text, note, good, until, busy }
    let menuKeys = [];             // places of its keys, the last one is the box itself
    const menuButton = () => ({ x: 6 + inset[3], y: 6 + inset[0], w: 47, h: 15 });
    const ladderButton = () => { const b = menuButton(); return H > W ? { ...b, x: b.x + b.w + 5 } : { ...b, y: b.y + b.h + 4 }; };
    let mapAt = 0;
    const mapText = () => `MAP: ${MAPS[ground1].short || MAPS[ground1].name}`;
    const mapButton = () => { const w = wide(mapText()) + 14; return { x: H > W ? Math.round((W - w) / 2) : W - w - 6 - inset[1], y: mapAt, w, h: 15 }; };
    function openMaps() { menu = { kind: 'maps', text: '', note: '', on: ground1 }; sound.choose(); }
    async function takeMap(i) {
      if (!menu || menu.busy) return;
      menu.on = i;
      if (!mapOpen(i)) { sound.no(); return; }
      const mine1 = menu; mine1.busy = true;
      await makeStreet(i); if (state !== 'choose' || menu !== mine1) return;       // he went away while it was painted
      ground1 = i; useMap(i); reset(); store({ 'sosa-map': i }); sound.go();
      if (menu === mine1) menu = null;
    }
    // A piece of the map with its things, painted once
    const VIEWS = [[10, 66], [428, 28], [424, 470], [470, 14], [606, 538]];
    const mapView = (i, w, h) => GROUNDS[i].street && once(`view${i}/${w}x${h}`, () => {
      const big = sheet(w * 2, h * 2); const paint = big.getContext('2d'); const [x, y] = VIEWS[i]; paint.drawImage(GROUNDS[i].street, -x, -y);
      for (const p of [...GROUNDS[i].props].sort((a, b) => a.y - b.y)) if (p.x > x - 60 && p.x < x + w * 2 + 60 && p.y > y && p.y < y + h * 2 + 60) { const picture = propPicture(p); paint.drawImage(picture, p.x - x - picture.ox, p.y - y - Math.round(picture.oy)); }
      const s = sheet(w, h); s.getContext('2d').drawImage(big, 0, 0, w, h);
      return s;
    });
    const mapRow = () => (H > W || MAPS.length < 5 || H < 220 ? (H > W ? 1 : MAPS.length) : 3);          // how many maps are next to each other
    function mapBox() {
      const tall = H > W; const m = menu; const gap = 6;
      const n = mapRow(); const rows = Math.ceil(MAPS.length / n); const w = Math.min(W - 16, tall ? 220 : 190 * n); const cw = Math.floor((w - 16 - gap * (n - 1)) / n); const ch = Math.min(150, tall ? Math.floor((H - 100) / rows) - gap : Math.floor((H - 76 - gap * rows) / rows));
      const h = 28 + ch * rows + gap * (rows - 1) + 30; const x = Math.round((W - w) / 2); const y = Math.round((H - h) / 2);
      frameBox(x, y, w, h, '#e8e4ea', 'rgb(12 10 20 / 0.97)'); middle(pen, m.busy ? 'WAIT...' : 'CHOOSE THE MAP', W / 2, y + 9, '#ffcf3f', 2);
      MAPS.forEach((one, i) => {
        const cx = x + 8 + i % n * (cw + gap); const cy = y + 26 + Math.floor(i / n) * (ch + gap); const open = mapOpen(i); const on = m.on === i;
        frameBox(cx, cy, cw, ch, on ? one.color : '#353946', '#0a0912');
        const view = mapView(i, cw - 4, ch - 24);
        if (view) pen.drawImage(view, cx + 2, cy + 2); else if (open) middle(pen, 'PAINTING THE MAP...', cx + cw / 2, cy + Math.round(ch / 2) - 12, '#7c8091');
        if (!open) {
          pen.fillStyle = 'rgb(8 7 14 / 0.72)'; pen.fillRect(cx + 2, cy + 2, cw - 4, ch - 24);
          const list = todo(mapTasks(i)).flatMap(([text, color]) => wrap(text, 1, cw - 10).map((line) => [line, color]));
          const by = cy + 2 + Math.round((ch - 24 - 14 - list.length * 9) / 2); padlock(Math.round(cx + cw / 2) - 3, by, '#ffcf3f'); list.forEach(([line, color], k) => middle(pen, line, cx + cw / 2, by + 15 + k * 9, color));
        }
        const title = one.short && wide(one.name, 2) + 30 > cw ? one.short : one.name; const size = wide(title, 2) + 8 > cw ? 1 : 2; middle(pen, title, cx + cw / 2, cy + ch - (size > 1 ? 16 : 14), open ? (on ? '#ffffff' : '#a6aab8') : '#c98a1c', size);
        if (i === ground1) { pen.fillStyle = '#39ff7a'; pen.fillRect(cx + 7, cy + ch - 13, 5, 5); }
        menuKeys.push({ sign: `MAP${i}`, x: cx, y: cy, w: cw, h: ch });
      });
      const bw = 80; const bx = Math.round((W - bw) / 2); frameBox(bx, y + h - 24, bw, 18, '#353946', 'rgb(20 24 30 / 0.95)'); middle(pen, 'CLOSE', W / 2, y + h - 17, '#ffffff'); menuKeys.push({ sign: 'CLOSE', x: bx, y: y + h - 24, w: bw, h: 18 }, { x, y, w, h });
    }
    function openMenu() { menu = { kind: 'code', text: '', note: '' }; sound.choose(); }
    function openName(change = false) { menu = { kind: 'name', text: '', note: '', must: !change, change }; }
    function openLadder() {
      const mine1 = { kind: 'ladder', text: '', note: 'LOADING' }; menu = mine1; sound.choose();
      ask('top').then(({ top }) => { mine1.list = top; mine1.note = top.length ? '' : 'NOBODY YET. BE THE FIRST'; const at = player ? top.findIndex((one) => one.name === player.name) : -1; if (at >= 0) rank = at + 1; }, () => { mine1.note = 'NO CONNECTION'; });
    }
    const SIGNS = { code: 12, name: 12, pin: 4 };
    function menuKey(sign) {
      const m = menu;
      if (m.until || m.busy) return;
      if (sign === 'CLOSE') { menu = null; sound.choose(); return; }
      if (m.kind === 'maps') { if (sign.startsWith('MAP')) takeMap(Number(sign[3])); return; }
      if (sign === 'PLAY WITHOUT A NAME') { menu = null; player = null; sound.choose(); return; }
      if (sign === 'CHANGE NAME' || sign === 'ENTER A NAME') {
        // The other player must not lose what is not on the server yet.
        const free1 = () => { if (menu === m) { openName(Boolean(player)); sound.choose(); } };
        if (!player) { free1(); return; }
        m.busy = true; sync().then(free1, () => { m.busy = false; m.note = 'NO CONNECTION'; });
        return;
      }
      if (m.kind === 'ladder') return;
      if (sign === 'DEL') { if (!m.text && m.kind === 'pin') { menu = { ...m, kind: 'name', text: m.name, note: '' }; } else m.text = m.text.slice(0, -1); } else if (sign !== 'OK') { if (m.text.length < SIGNS[m.kind]) m.text += sign; m.note = ''; } else if (m.kind === 'name') { sendName(m); return; } else if (m.kind === 'pin') { sendPin(m); return; } else if (m.text) {
        const run = COMMANDS[numberOf(m.text)];
        m.good = Boolean(run); m.note = run ? run() : 'UNKNOWN COMMAND'; m.text = '';
        if (run) { m.until = since + 1.4; sound.level(); } else sound.no();
        return;
      }
      sound.choose();
    }
    const refuse = (m, note) => { m.busy = false; m.note = note; sound.no(); };
    // Without a connection the game can be played too, only not for the ladder.
    const failed = (m, error) => { if (!error.status || error.status >= 500) m.offline = true; refuse(m, { closed: 'TOO MANY TRIES. WAIT 15 MINUTES', slow: 'TOO FAST. WAIT A MINUTE', wrong: 'WRONG PIN', name: 'THIS NAME IS NOT ALLOWED', missing: 'THIS NAME IS GONE' }[error.message] || 'NO CONNECTION'); };
    async function sendName(m) {
      if (m.text.length < 2) { refuse(m, 'AT LEAST 2 SIGNS'); return; }
      m.busy = true; m.note = '';
      try {
        const { taken } = await ask('name', { name: m.text });
        if (menu === m) { menu = { ...m, kind: 'pin', busy: false, name: m.text, fresh: !taken, text: '', offline: false }; sound.choose(); }
      } catch (error) { failed(m, error); }
    }
    async function sendPin(m) {
      if (m.text.length < 4) { refuse(m, 'THE PIN HAS 4 DIGITS'); return; }
      m.busy = true; m.note = '';
      try {
        // A new player on the same device does not take over the fits of the one before.
        const data = await ask('enter', { name: m.name, pin: m.text, fresh: m.fresh, fits: m.change ? 0 : reached, done: m.change ? {} : done, all: !m.change && everything && !allFits });
        if (state === 'over') return;
        if (m.change) { reached = 0; done = {}; record = 0; everything = allFits; }
        player = { name: data.name, token: data.token }; store({ 'sosa-player': JSON.stringify(player) });
        adopt(data);
        if (!unlocked(outfit)) outfit = 0;
        if (!mapOpen(ground1)) { await makeStreet(0); if (state !== 'choose') return; ground1 = 0; useMap(0); reset(); store({ 'sosa-map': 0 }); }
        if (menu === m) { m.busy = false; m.good = true; m.note = m.fresh ? 'WELCOME TO O BLOCK' : 'WELCOME BACK'; m.until = since + 1; }
        sound.level();
      } catch (error) {
        if (error.message === 'taken') menu = { ...m, busy: false, fresh: false, text: '', note: '' }; else { failed(m, error); m.text = ''; }
      }
    }
    function menuBox() {
      if (menu.until && since > menu.until) { menu = null; return; }
      const m = menu; const { kind } = m;
      pen.fillStyle = 'rgb(6 4 12 / 0.7)'; pen.fillRect(0, 0, W, H);
      menuKeys = [];
      const key1 = (sign, x, y, w, h, color = '#353946') => {
        frameBox(x, y, w, h, color, 'rgb(20 24 30 / 0.95)');
        const size = sign.length > 1 ? 1 : 2; middle(pen, sign, x + w / 2, y + Math.round(h / 2) - (size > 1 ? 5 : 2), m.busy ? '#7c8091' : color === '#353946' ? '#ffffff' : color, size);
        menuKeys.push({ sign, x, y, w, h });
      };
      if (kind === 'maps') { mapBox(); return; }
      if (kind === 'ladder') {
        const w = Math.min(W - 12, 196); const rows = Math.min(10, Math.floor((H - 100) / 12)); const h = 66 + (rows + 1) * 12; const x = Math.round((W - w) / 2); const y = Math.round((H - h) / 2);
        frameBox(x, y, w, h, '#ffcf3f', 'rgb(12 10 20 / 0.97)');
        middle(pen, 'LADDER', W / 2, y + 10, '#ffcf3f', 2);
        const row1 = (at, place1, name, best1, color, own) => {
          if (own) { pen.fillStyle = 'rgb(57 255 122 / 0.16)'; pen.fillRect(x + 5, at - 3, w - 10, 11); }
          write(pen, String(place1), x + 24 - wide(String(place1)), at, place1 < 4 ? '#ffcf3f' : '#7c8091'); write(pen, name, x + 32, at, own ? '#39ff7a' : color); write(pen, best1, x + w - 12 - wide(best1), at, '#ffffff');
        };
        const list = m.list || []; const own = player ? list.findIndex((one) => one.name === player.name) : -1;
        list.slice(0, rows).forEach((one, i) => row1(y + 31 + i * 12, i + 1, one.name, count(one.best), (OUTFITS.find((o) => o.id === one.fit) || OUTFITS[0]).color, i === own));
        if (m.note) middle(pen, m.note, W / 2, y + 34 + (list.length ? rows * 12 : 0), '#a6aab8');
        else if (own >= rows || (own < 0 && player && rank)) row1(y + 31 + rows * 12, rank || own + 1, player.name, count(own >= 0 ? list[own].best : record), '#ffffff', true);
        const half = Math.floor((w - 20) / 2);
        key1(player ? 'CHANGE NAME' : 'ENTER A NAME', x + 8, y + h - 26, half, 18); key1('CLOSE', x + 12 + half, y + h - 26, half, 18, '#ffcf3f');
        menuKeys.push({ x, y, w, h });
        return;
      }
      const letters1 = kind === 'name'; const cell1 = letters1 ? Math.floor((Math.min(W - 8, 256) - 12) / 10) : 37; const tall = letters1 ? 22 : 23;
      const w = letters1 ? cell1 * 10 + 12 : 126; const lines = letters1 ? 5 : 4; const notes = kind === 'code' ? 1 : 2;
      const h = 48 + notes * 8 + lines * tall + (m.offline ? 22 : 0); const x = Math.round((W - w) / 2); const y = Math.round((H - h) / 2); const color = kind === 'code' ? '#39ff7a' : '#ffcf3f';
      frameBox(x, y, w, h, color, 'rgb(8 12 14 / 0.97)');
      middle(pen, { code: 'COMMAND MENU', name: 'YOUR NAME IN THE LADDER', pin: m.name }[kind], W / 2, y + 9, color);
      pen.fillStyle = '#0a0912'; pen.fillRect(x + 8, y + 20, w - 16, 17);
      write(pen, `>${m.text}${Math.floor(since * 2) % 2 || m.busy ? '' : '_'}`, x + 12, y + 24, '#ffffff', 2);
      const hint = { code: touch ? 'TYPE A CODE' : 'TYPE A CODE, ENTER', name: 'NEW, OR THE ONE YOU ALREADY HAVE', pin: m.fresh ? 'NEW NAME. CHOOSE A PIN AND REMEMBER IT' : 'NAME IS TAKEN. IF IT IS YOURS, ENTER THE PIN' }[kind];
      wrap(m.busy ? 'WAIT...' : m.note || hint, 1, w - 12).slice(0, notes).forEach((line, i) => middle(pen, line, W / 2, y + 42 + i * 8, m.note ? (m.good ? '#39ff7a' : '#f0505a') : '#a6aab8'));
      const from = y + 45 + notes * 8;
      if (letters1) {
        ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM_-'].forEach((row2, j) => [...row2].forEach((sign, i) => key1(sign, Math.round(W / 2 - row2.length * cell1 / 2) + i * cell1, from + j * tall, cell1 - 1, tall - 1)));
        key1('DEL', x + 6, from + 4 * tall, cell1 * 4, tall - 2); key1('OK', x + 6 + cell1 * 4 + 2, from + 4 * tall, cell1 * 6 - 2, tall - 2, color);
      } else ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'DEL', '0', 'OK'].forEach((sign, i) => key1(sign, x + 8 + (i % 3) * 37, from + Math.floor(i / 3) * 23, 36, 21, sign === 'OK' ? color : undefined));
      if (m.offline) key1('PLAY WITHOUT A NAME', x + 8, from + lines * tall, w - 16, 18);
      menuKeys.push({ x, y, w, h });
    }

    function wrap(text, size, room) {
      const lines = [];
      for (const word of text.split(' ')) { const line = lines.length ? `${lines[lines.length - 1]} ${word}` : word; if (lines.length && wide(line, size) <= room) lines[lines.length - 1] = line; else lines.push(word); }
      return lines;
    }
    // A skill is a purple card with a double gold frame, cut corners, rays and a ribbon, so that nobody takes it for a perk.
    function skillCard(kind, on, chosen1, { x, y, w, h }) {
      const p = SKILLS[kind]; const lying = w > h * 1.4;
      const plate = (d, color) => { pen.fillStyle = color; pen.fillRect(x + d + 3, y + d, w - 2 * d - 6, h - 2 * d); pen.fillRect(x + d, y + d + 3, w - 2 * d, h - 2 * d - 6); pen.fillRect(x + d + 1, y + d + 1, w - 2 * d - 2, h - 2 * d - 2); };
      const gold = on ? '#ffcf3f' : '#7a5a1c';
      if (chosen1) plate(-2, '#ffffff');
      plate(0, gold); plate(1, '#1a0f2e'); plate(3, on ? '#c98a1c' : '#4a3510'); plate(4, '#24123f');
      const cx = lying ? x + 44 : Math.round(x + w / 2); const cy = lying ? y + Math.round(h / 2) + 3 : y + 36;
      pen.save(); pen.beginPath(); pen.rect(x + 4, y + 4, w - 8, h - 8); pen.clip();
      const spin = calm ? 0 : since * 0.25;
      for (let k = 0; k < 10; k++) for (let d = 8; d < 80; d += 2) for (const turn1 of [0, 0.05, 0.1]) { const a = k / 10 * TAU + spin + turn1; pen.fillStyle = d < 34 ? '#4b2a80' : '#351d5c'; pen.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), 2, 2); }
      pen.restore();
      pen.globalAlpha = on ? 1 : 0.55;
      pen.drawImage(glow(30, p.color), cx - 30, cy - 22);
      const picture = perkPicture(kind, 0); pen.drawImage(picture, cx - picture.width / 2, cy - 25);
      const tx = lying ? x + 80 + (w - 86) / 2 : x + w / 2; const room = lying ? w - 88 : w - 12;
      const names = wrap(p.name, 2, room); const texts = wrap(has(kind) && p.again ? p.again : p.text, 1, room);
      let at = lying ? Math.round(y + 7 + (h - 7 - names.length * 13 - texts.length * 8) / 2) : y + 64;
      for (const line of names) { middle(pen, line, tx, at, '#ffe08a', 2); at += 13; }
      at += 1;
      for (const line of texts) { middle(pen, line, tx, at, '#dccbff'); at += 8; }
      pen.globalAlpha = 1;
      const owned = has(kind); const label = owned ? `SKILL X${owned + 1}` : 'SKILL'; const rw = wide(label) + 14; const rx = Math.round(x + w / 2 - rw / 2);
      pen.fillStyle = '#0a0912'; pen.fillRect(rx - 1, y - 5, rw + 2, 12); pen.fillStyle = gold; pen.fillRect(rx, y - 4, rw, 10);
      write(pen, label, rx + 7, y - 2, '#24123f', 1, null);
      return { x, y, w, h };
    }
    // A card from the duffle bag, the color says how rare it is.
    function lootCard(kind, color, label, on, chosen1, { x, y, w, h }) {
      const lying = w > h * 1.4; const gun1 = isGun(kind) && kind !== 'minigun'; const skill = SKILLS[kind];
      const p = skill || PERKS[kind] || LOOT[kind] || { name: WEAPONS[inHand(kind)].name, text: carried().weapon === kind ? `+${full(kind)} BULLETS` : `${full(kind)} BULLETS, INSTEAD OF YOUR ${WEAPONS[inHand(carried().weapon)].name}` };
      if (chosen1) { pen.fillStyle = '#ffffff'; pen.fillRect(x - 2, y - 2, w + 4, h + 4); }
      pen.fillStyle = color; pen.fillRect(x, y, w, h); pen.fillStyle = '#0e0c18'; pen.fillRect(x + 2, y + 2, w - 4, h - 4);
      const cx = lying ? x + 44 : Math.round(x + w / 2); const cy = lying ? y + Math.round(h / 2) + 3 : y + 36;
      pen.globalAlpha = on ? 1 : 0.55;
      pen.drawImage(glow(30, color), cx - 30, cy - 22);
      const picture = perkPicture(gun1 ? inHand(kind) : kind, PERKS[kind] ? guests[0] : 0); pen.drawImage(picture, cx - Math.round(picture.width / 2), cy + 25 - picture.height);
      const tx = lying ? x + 80 + (w - 86) / 2 : x + w / 2; const room = lying ? w - 88 : w - 12;
      const text = kind === 'audi' && power().audi ? p.text.replace(p.seconds, audiSeconds()) : kind === 'glo' && power().gang ? p.text.replace('ANOTHER FIT FIGHTS', 'TWO FITS FIGHT') : skill && has(kind) && p.again ? p.again : p.text;
      const size = wrap(p.name, 2, room).length > 2 ? 1 : 2;
      const names = wrap(p.name, size, room); const texts = wrap(text, 1, room);
      let at = lying ? Math.round(y + 7 + (h - 7 - names.length * 13 - texts.length * 8) / 2) : y + 64;
      for (const line of names) { middle(pen, line, tx, at, '#ffffff', size); at += size > 1 ? 13 : 9; }
      at += 1;
      for (const line of texts) { middle(pen, line, tx, at, '#c2c6d2'); at += 8; }
      pen.globalAlpha = 1;
      const rw = wide(label) + 14; const rx = Math.round(x + w / 2 - rw / 2);
      pen.fillStyle = '#0a0912'; pen.fillRect(rx - 1, y - 5, rw + 2, 12); pen.fillStyle = color; pen.fillRect(rx, y - 4, rw, 10);
      write(pen, label, rx + 7, y - 2, '#0a0912', 1, null);
      return { x, y, w, h };
    }
    function perkChooser() {
      pen.fillStyle = 'rgb(6 4 12 / 0.62)'; pen.fillRect(0, 0, W, H);
      // On a narrow screen the skills lie one under another.
      const skills = Boolean(loot || SKILLS[offers[0]]); const many = offers.length; const narrow = skills && W < 300;
      const gap = 7; const w = narrow ? Math.min(W - 16, 200) : Math.min(Math.floor((W - 14 - (many - 1) * gap) / many), 124); const h = narrow ? 69 : skills ? 122 : Math.max(100, ...offers.map((kind) => 66 + wrap(PERKS[kind].name, 2, w - 8).length * 13 + wrap(PERKS[kind].text, 1, w - 12).length * 8));
      const high = narrow ? many * (h + 10) - 10 : h;
      const top = Math.round((H - high) / 2) + (H > W ? 12 : narrow || !skills ? -10 : 8);
      middle(pen, loot ? EXTRAS.bag.name : prize ? `${prize} IS DOWN` : `LEVEL ${level}`, W / 2, top - 34, '#ffcf3f', prize && W < 220 ? 2 : 3);
      middle(pen, since < sure ? 'TAP X AGAIN TO END THE ROUND' : loot ? 'TAKE ONE CARD' : skills ? 'CHOOSE ONE SKILL' : 'CHOOSE ONE PERK', W / 2, top - 14, '#ffffff');
      perkCards = offers.map((kind, i) => {
        const skill = SKILLS[kind]; const p = skill || PERKS[kind]; const on = i === chosenPerk || touch;
        const x = narrow ? Math.round((W - w) / 2) : Math.round(W / 2 - (many * (w + gap) - gap) / 2 + i * (w + gap)); const y = narrow ? top + i * (h + 10) : top;
        if (loot) return lootCard(kind, BAG[loot[i]].color, loot[i].toUpperCase(), on, i === chosenPerk && !touch, { x, y, w, h });
        if (skill) return skillCard(kind, on, i === chosenPerk && !touch, { x, y, w, h });
        frameBox(x, y, w, h, on ? p.color : '#353946', 'rgb(14 12 24 / 0.95)');
        if (i === chosenPerk && !touch) { pen.fillStyle = p.color; pen.fillRect(x, y - 1, w, 1); pen.fillRect(x, y + h, w, 1); pen.fillRect(x - 1, y, 1, h); pen.fillRect(x + w, y, 1, h); }
        pen.globalAlpha = on ? 1 : 0.55;
        const light = glow(30, p.color); pen.drawImage(light, Math.round(x + w / 2) - 30, y + 8);
        const picture = perkPicture(kind, guests[0]); pen.drawImage(picture, Math.round(x + w / 2) - picture.width / 2, y + 56 - picture.height);
        let at = y + 60;
        for (const line of wrap(p.name, 2, w - 8)) { middle(pen, line, x + w / 2, at, '#ffffff', 2); at += 13; }
        at += 2;
        for (const line of wrap(kind === 'audi' && power().audi ? p.text.replace(p.seconds, audiSeconds()) : kind === 'glo' && power().gang ? p.text.replace('ANOTHER FIT FIGHTS', 'TWO FITS FIGHT') : p.text, 1, w - 12)) { middle(pen, line, x + w / 2, at, '#c2c6d2'); at += 8; }
        pen.globalAlpha = 1;
        return { x, y, w, h };
      });
    }

    function endCard() {
      // On a phone lying on its side there is room only for some of the tasks: the open ones first.
      const coming = nextFit(); const w = 148; const left1 = coming < 0 ? [] : todo(fitTasks(coming)).sort((a, b) => (a[1] === '#39ff7a') - (b[1] === '#39ff7a')).slice(0, Math.max(0, Math.floor((H - 172) / 9))); const h = (coming < 0 ? 141 : 154 + left1.length * 9) + (posted ? 11 : 0); const x = Math.round((W - w) / 2); const y = Math.round((H - h) / 2) - (H > W ? 20 : 6);
      pen.fillStyle = 'rgb(6 4 12 / 0.55)'; pen.fillRect(0, 0, W, H);
      frameBox(x, y, w, h, '#f0505a', 'rgb(10 8 18 / 0.92)');
      middle(pen, 'OPPS GOT YOU', W / 2, y + 9, '#f0505a', 2);
      [['SCORE', count(last.points)], ['SURVIVED', clockText(last.seconds)], ['SNITCHES', count(last.snitches)], ['FEINS', count(last.feins)], ['GANG MEMBERS', count(last.gang)], ['POLICE', count(last.police)], ['LEVEL', count(last.level)], [last.isRecord ? 'NEW RECORD' : 'RECORD', count(record)], ...(posted ? [['LADDER', posted]] : [])].forEach(([a, b], i) => {
        const color = i === 8 ? '#39ff7a' : i === 7 ? '#ffcf3f' : i ? '#a6aab8' : '#ffffff';
        write(pen, a, x + 14, y + 30 + i * 11, color); write(pen, b, x + w - 14 - wide(b), y + 30 + i * 11, color);
      });
      if (coming >= 0) { const at = y + h - 26 - left1.length * 9; middle(pen, `NEXT FIT: ${OUTFITS[coming].name}`, W / 2, at, OUTFITS[coming].color); left1.forEach(([text, color], i) => middle(pen, text, W / 2, at + 9 + i * 9, color)); }
      if (since > 0.9 && Math.floor(since * 1.6) % 2 === 0) middle(pen, touch ? 'TAP TO PLAY AGAIN' : 'SPACE PLAYS AGAIN', W / 2, y + h - 13, '#39ff7a');
    }

    function draw(now) {
      if (!W) return;
      if (state === 'arriving' || state === 'choose') { chooser(now); return; }
      scene(now);
      if (state === 'dead') { endCard(); return; }
      panel();
      if (state === 'playing') controls();
      if (state === 'perks') perkChooser();
      if (state === 'paused') { pen.fillStyle = 'rgb(6 4 12 / 0.55)'; pen.fillRect(0, 0, W, H); middle(pen, 'PAUSED', W / 2, H / 2 - 14, '#ffffff', 3); }
    }

    /* ----- Sound ----- */

    // Only the needed part of a file is loaded and decoded, a whole track would take too much memory of a phone.
    let queue = [];
    let deck = null;               // the part that is heard: { track, from, start, end, source }
    let ready = null;              // the part that waits for its turn
    let loading = false;
    let failures = 0; let retry = 0;       // after a failure it waits longer and longer, at most 30 seconds
    function nextTrack(before1) {
      if (!queue.length) {
        queue = TRACKS.map((t) => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map((t) => t[1]);
        if (queue[0][0] === before1) queue.push(queue.shift());       // never the same one twice in a row
      }
      return queue.shift();
    }
    const RATE = 16000;            // bytes in a second
    const frameAt = (b, i) => (b[i] === 0xff && (b[i + 1] & 0xfe) === 0xfa && b[i + 2] >> 4 === 9 ? 417 + (b[i + 2] >> 1 & 1) : 0);
    async function loadPart() {
      loading = true;
      try {
        const [track, seconds] = nextTrack(deck && deck.track);
        const length = between(...PART);
        const from = Math.random() < 0.3 ? 0 : between(0, seconds - length - 1);
        const a = Math.floor(from * RATE); const b = Math.floor((from + length) * RATE);
        const answer = await fetch(base + track, { headers: { Range: `bytes=${a}-${b}` } });
        if (!answer.ok) throw new Error('no music');
        let bytes = new Uint8Array(await answer.arrayBuffer());
        if (answer.status !== 206) bytes = bytes.subarray(a, b);       // a server that always sends everything
        let i = 0;
        while (i < 3000 && !(frameAt(bytes, i) && frameAt(bytes, i + frameAt(bytes, i)))) i++;
        const buffer = await new Promise((done, failed) => { const p = audio.decodeAudioData(bytes.slice(i < 3000 ? i : 0).buffer, done, failed); if (p) p.catch(failed); });
        ready = { track, from, buffer };
        failures = 0;
      } catch { failures++; retry = performance.now() + Math.min(30, 2 ** failures) * 1000; }
      loading = false;
      turnTable();
    }
    const curve = (up) => Float32Array.from({ length: 33 }, (_, i) => Math.sin((up ? i : 32 - i) / 32 * Math.PI / 2));
    function turnTable() {
      if (!audio || state === 'over') return;
      const now = audio.currentTime;
      if (!ready && !loading && performance.now() >= retry && (!deck || deck.end - now < 25)) loadPart();
      if (!ready || (deck && now < deck.end - FADE - 1)) return;
      const { track, from, buffer } = ready;
      ready = null;
      const start1 = Math.max(now + 0.05, deck ? deck.end - FADE : 0); const end = start1 + buffer.duration; const rise = deck ? FADE : 1;
      const source = audio.createBufferSource(); const gain = audio.createGain();
      source.buffer = buffer;
      gain.gain.setValueAtTime(0, now);
      gain.gain.setValueCurveAtTime(curve(true), start1, rise);
      gain.gain.setValueCurveAtTime(curve(false), end - FADE, FADE - 0.05);
      source.connect(gain); gain.connect(audio.destination);
      source.start(start1);
      deck = { track, from, start: start1, end, source, gain };
    }
    const table = setInterval(turnTable, 400);
    // Browsers allow sound only after a key or a tap, so this is tried again with each of them.
    function wake() {
      if (audio && audio.state !== 'running' && state !== 'paused' && state !== 'over') audio.resume().catch(() => {});
    }
    const hush = () => { if (audio && state !== 'over') audio.suspend().catch(() => {}); };

    let hiss = null;
    let voices = 0;
    const sounding = () => audio && audio.state === 'running' && state !== 'paused' && voices < 26;
    const mixer = audio ? audio.createDynamicsCompressor() : null;
    if (mixer) mixer.connect(audio.destination);
    function out(node, length, level, at) {
      const gain = audio.createGain();
      gain.gain.setValueAtTime(level, at);
      gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
      node.connect(gain); gain.connect(mixer);
      voices++;
    }
    function tone(type, from, to, length, level, wait = 0) {
      if (!sounding()) return;
      const at = audio.currentTime + wait; const osc = audio.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, at); osc.frequency.exponentialRampToValueAtTime(to, at + length);
      out(osc, length, level, at);
      osc.onended = () => { voices--; };
      osc.start(at); osc.stop(at + length + 0.02);
    }
    function crack(cut, length, level, kind = 'lowpass', wait = 0) {
      if (!sounding()) return;
      if (!hiss) { hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const at = audio.currentTime + wait; const source = audio.createBufferSource(); const filter = audio.createBiquadFilter();
      source.buffer = hiss; filter.type = kind; filter.frequency.setValueAtTime(cut, at); if (kind === 'lowpass') filter.frequency.exponentialRampToValueAtTime(cut * 0.2, at + length);
      source.connect(filter); out(filter, length, level, at);
      source.onended = () => { voices--; };
      source.start(at, Math.random() * 0.5); source.stop(at + length + 0.02);
    }
    let lastPop = 0; let lastBump = 0; let lastClank = 0; let lastDown = 0;
    const sound = {
      glock() { crack(5200, 0.14, 0.32); tone('triangle', 210, 55, 0.1, 0.3); },
      uzi() { crack(6200, 0.07, 0.2); tone('triangle', 260, 90, 0.05, 0.16); },
      dual() { sound.glock(); },
      tec9s() { sound.tec9(); },
      vectors() { sound.vector(); },
      vector() { crack(6800, 0.04, 0.13); tone('triangle', 260, 110, 0.035, 0.12); },
      dracos() { sound.draco(); },
      draco() { crack(3400, 0.18, 0.38); tone('triangle', 160, 40, 0.13, 0.34); },
      ar15() { crack(5400, 0.12, 0.3); tone('triangle', 220, 60, 0.08, 0.26); },
      tec9() { crack(5600, 0.06, 0.18); tone('triangle', 230, 80, 0.045, 0.15); },
      deagle() { crack(3000, 0.32, 0.5); tone('triangle', 150, 34, 0.26, 0.5); crack(3400, 0.05, 0.08, 'bandpass', 0.3); },
      belly() { tone('sine', 70, 190, 0.5, 0.5); crack(900, 0.5, 0.25); [262, 330, 392, 523, 659].forEach((f, i) => tone('triangle', f, f * 1.02, 0.3, 0.12, 0.06 + i * 0.07)); },
      minigun() { crack(5600, 0.06, 0.2); tone('triangle', 230, 80, 0.045, 0.17); },
      pop() { if (performance.now() - lastPop < 70) return; lastPop = performance.now(); crack(2400, 0.28, 0.34); tone('sine', 130, 40, 0.2, 0.3); },
      king() { [55, 55, 41].forEach((f, i) => { tone('sawtooth', f * 2, f * 1.9, 0.5, 0.16, i * 0.28); tone('sine', f * 1.6, f * 0.8, 0.6, 0.6, i * 0.28); crack(500, 0.25, 0.3, 'lowpass', i * 0.28); }); },
      bump() { if (performance.now() - lastBump < 60) return; lastBump = performance.now(); crack(700, 0.12, 0.4); tone('sine', 120, 45, 0.14, 0.4); },
      motor(k) { tone('sawtooth', 48 + k * 62, 44 + k * 66, 0.13, 0.05 + k * 0.03); },
      level() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone('square', f, f, 0.14, 0.05, i * 0.07)); },
      ak() { crack(4200, 0.16, 0.36); tone('triangle', 180, 45, 0.13, 0.34); },
      power() { [392, 523, 659, 784].forEach((f, i) => tone('square', f, f, 0.1, 0.05, i * 0.06)); },
      nuke() { crack(1500, 2.2, 0.9); tone('sine', 90, 22, 1.8, 0.8); crack(5000, 0.3, 0.4); },
      spas() { crack(3000, 0.4, 0.6); tone('triangle', 115, 28, 0.3, 0.55); crack(2400, 0.05, 0.12, 'bandpass', 0.42); crack(3000, 0.05, 0.12, 'bandpass', 0.55); },
      zap() { crack(7600, 0.05, 0.12, 'bandpass'); tone('sawtooth', 1400 + Math.random() * 900, 180, 0.07, 0.05); },
      shotgun() { crack(3600, 0.34, 0.5); tone('triangle', 140, 34, 0.24, 0.45); crack(2600, 0.05, 0.1, 'bandpass', 0.36); crack(3200, 0.05, 0.1, 'bandpass', 0.47); },
      ignite() { crack(7000, 0.16, 0.34, 'highpass'); [2900, 3700, 4600].forEach((f, i) => tone('triangle', f, f * 0.8, 0.07, 0.05, i * 0.03)); crack(1300, 0.8, 0.5, 'lowpass', 0.04); [0.5, 1.1, 1.8, 2.6, 3.5, 4.4].forEach((w) => crack(1100, 0.8, 0.07, 'bandpass', w)); },
      throwing() { crack(1400, 0.16, 0.08, 'bandpass'); },
      blast() { crack(2200, 0.9, 0.75); tone('sine', 110, 26, 0.7, 0.7); },
      punch() { crack(900, 0.1, 0.38); tone('sine', 170, 60, 0.11, 0.35); },
      down() { if (performance.now() - lastDown < 40) return; lastDown = performance.now(); tone('square', 190, 60, 0.16, 0.05); },
      clank() { if (performance.now() - lastClank < 60) return; lastClank = performance.now(); crack(3800, 0.05, 0.07, 'bandpass'); },
      pick() { crack(2600, 0.05, 0.14, 'bandpass'); crack(3400, 0.05, 0.16, 'bandpass', 0.1); tone('triangle', 520, 780, 0.12, 0.12, 0.05); },
      heal() { [660, 880, 1320].forEach((f, i) => tone('triangle', f, f, 0.16, 0.13, i * 0.07)); },
      siren() { [0, 0.5].forEach((w) => { tone('sawtooth', 620, 1180, 0.25, 0.035, w); tone('sawtooth', 1180, 620, 0.25, 0.035, w + 0.25); }); },
      // A heavy truck comes, sounds its horn, brakes with a squeal, lets the air out and the doors open. About as long as the warning.
      truck() {
        if (!audio || audio.state !== 'running') return;
        crack(1000, 0.01, 0.001);                        // makes the noise when there is none yet
        const now = audio.currentTime + 0.02; const all = audio.createGain(); all.connect(mixer); all.gain.value = 1;
        const part = (from, points, cut, kind, make) => {
          const gain = audio.createGain(); const filter = audio.createBiquadFilter(); filter.type = kind; filter.frequency.value = cut; if (kind === 'bandpass') filter.Q.value = 4;
          gain.gain.setValueAtTime(0.0001, now + from);
          for (const [at, level] of points) gain.gain.linearRampToValueAtTime(Math.max(0.0001, level), now + from + at);
          const end = now + from + points[points.length - 1][0];
          const node = make(now + from, end); node.connect(filter); filter.connect(gain); gain.connect(all);
          node.start(now + from); node.stop(end + 0.05); node.onended = () => gain.disconnect();
        };
        const wave1 = (type, notes) => (from) => { const o = audio.createOscillator(); o.type = type; notes.forEach(([at, f], i) => (i ? o.frequency.linearRampToValueAtTime(f, from + at) : o.frequency.setValueAtTime(f, from))); return o; };
        const noise1 = () => { const s = audio.createBufferSource(); s.buffer = hiss; s.loop = true; return s; };
        // The motor goes up, changes down and stays running
        for (const [type, k, level] of [['sawtooth', 1, 0.5], ['square', 1.51, 0.22], ['sawtooth', 2.02, 0.2]]) part(0, [[1.6, level], [2.6, level * 0.9], [3.2, level * 0.5], [4.9, level * 0.4], [5.6, 0]], 420, 'lowpass', wave1(type, [[0, 34 * k], [1.2, 62 * k], [1.4, 44 * k], [2.3, 58 * k], [3.3, 30 * k], [5.6, 28 * k]]));
        part(0, [[1.8, 0.55], [2.8, 0.4], [3.4, 0.12], [5.2, 0]], 190, 'lowpass', noise1);
        // Horn, two times
        for (const [at, length] of [[0.5, 0.28], [0.95, 0.75]]) for (const f of [185, 233, 311]) part(at, [[0.04, 0.17], [length, 0.15], [length + 0.12, 0]], 1300, 'lowpass', wave1('sawtooth', [[0, f * 0.97], [0.08, f]]));
        // Brakes, air, doors
        part(2.5, [[0.15, 0.09], [0.7, 0.07], [0.95, 0]], 5000, 'lowpass', wave1('triangle', [[0, 2100], [0.9, 1650]]));
        part(2.5, [[0.2, 0.2], [0.8, 0]], 2400, 'bandpass', noise1);
        part(3.45, [[0.03, 0.4], [0.2, 0.22], [0.65, 0]], 3200, 'highpass', noise1);
        for (const at of [4.25, 4.55]) { part(at, [[0.01, 0.8], [0.16, 0]], 420, 'lowpass', noise1); part(at, [[0.01, 0.35], [0.14, 0]], 1700, 'bandpass', noise1); part(at, [[0.01, 0.5], [0.18, 0]], 300, 'lowpass', wave1('sine', [[0, 120], [0.18, 48]])); }
        setTimeout(() => all.disconnect(), 6500);
      },
      no() { tone('square', 150, 110, 0.12, 0.06); },
      choose() { tone('square', 330, 440, 0.06, 0.05); },
      go() { crack(2600, 0.05, 0.2, 'bandpass'); crack(3600, 0.06, 0.24, 'bandpass', 0.12); },
      over() { tone('triangle', 330, 70, 0.9, 0.3); },
    };

    /* ----- The letters of the terminal are shot down ----- */

    function arrive() {
      const width = root.clientWidth; const height = root.clientHeight; const sharp = Math.min(devicePixelRatio || 1, 2);
      fall.width = width * sharp; fall.height = height * sharp;
      const ink = fall.getContext('2d');
      const parts = letters.map((l, i) => ({ ...l, wait: l.x / width * 420 + chance(i) * 130, vx: (chance(i + 90) - 0.5) * 260, vy: -chance(i + 180) * 260, spin: (chance(i + 270) - 0.5) * 9 }));
      const begin = performance.now(); let fired = 0;
      return new Promise((done) => {
        (function frame(now) {
          if (state === 'over') { done(); return; }
          const ms = Math.max(0, now - begin);
          while (fired < 6 && ms > fired * 80) { fired++; sound.uzi(); }
          ink.setTransform(sharp, 0, 0, sharp, 0, 0);
          ink.clearRect(0, 0, width, height);
          root.style.backgroundColor = `rgb(0 0 0 / ${ease(ms / 700)})`;
          canvas.style.opacity = Math.floor(ease((ms - 650) / 600) * 6) / 6;
          for (const p of parts) {
            const t = Math.max(0, ms - p.wait) / 1000;
            const y = p.y + p.vy * t + 900 * t * t;
            if (y > height + 30) continue;
            ink.save(); ink.translate(p.x + p.vx * t, y); ink.rotate(p.spin * t);
            ink.font = p.font; ink.fillStyle = t > 0 && t < 0.07 ? '#ffffff' : p.color; ink.fillText(p.text, 0, 0); ink.restore();
          }
          if (ms > 1450) { ink.clearRect(0, 0, width, height); done(); } else requestAnimationFrame(frame);
        })(begin);
      });
    }

    /* ----- Run ----- */

    let shown = null;
    const say = (what) => { if (what !== shown) { shown = what; words.textContent = what; } };
    const how = () => (touch ? 'Left stick walks. Hold the right one to shoot, lean it to aim.' : 'Arrows move, Space shoots where you look. P pauses.');

    let before = performance.now();
    function loop(now) {
      if (state === 'over') return;
      requestAnimationFrame(loop);
      const dt = clamp((now - before) / 1000, 0, 0.05);
      before = now;
      tick(dt, now / 1000);
    }
    function tick(dt, now) {
      since += dt;
      if (state === 'paused') { draw(now); return; }
      if (state === 'perks') { flash = Math.max(0, flash - dt); say(loot ? (touch ? (W < 300 ? '' : 'Tap one card.') : 'Left and right arrows choose, Space takes one card.') : SKILLS[offers[0]] ? (touch ? (W < 300 ? '' : 'Tap one skill. It stays until the end of the round.') : 'Left and right arrows choose, Space takes one skill. It stays until the end of the round.') : touch ? 'Level up. Tap a perk.' : 'Level up. Left and right arrows choose, Space takes the perk.'); }
      if (state === 'choose') say(menu ? (touch ? '' : { code: 'Enter runs the command, Escape closes the menu.', name: 'Type your name, Enter goes on.', pin: 'Type 4 digits, Enter goes on, Escape goes back.', ladder: 'Escape closes the ladder.', maps: 'Arrows choose, Space takes the map, Escape closes.' }[menu.kind]) : touch ? '' : ladder ? 'Arrows choose, Space starts, M opens the maps, L the ladder, C the commands.' : 'Arrows choose, Space starts, M opens the maps, C the commands.');
      words.style.bottom = state === 'playing' && touch && H > W && swap() ? `${Math.ceil((H - takeButton().y + 5) * scale)}px` : '';       // not over the button
      if (state === 'playing') { if (opened.length && (opened[0].left -= dt) <= 0) opened.shift(); advance(dt); if (state === 'playing') unlock(); say(note && time < note.until ? note.text : time < 6 ? how() : hero.car > 0 ? 'Drive over the Opps. Nothing can hurt you in the car.' : WEAPONS[hero.weapon].throws ? (touch ? 'One throw. Aim with the right stick and let go.' : 'One throw. Space throws it where you look.') : swap() ? `${touch ? 'Tap TAKE' : 'Press E'} to change your ${WEAPONS[gun()].name} for this one.` : ''); }
      if (state === 'dying') { advance(dt * 0.35); say(''); if (since > 1.5) { state = 'dead'; since = 0; say(`Opps got you. Score ${count(last.points)}, survived ${clockText(last.seconds)}.`); } } else if (state === 'dead') { siren = 0; }
      if (state !== 'over') draw(now);
    }

    function play() {
      if (state !== 'choose' || since < 0.25) return;
      if (!unlocked(outfit)) { sound.no(); return; }
      try { localStorage.setItem('sosa-outfit', outfit); } catch { /* private window */ }
      sound.go();
      reset();
      state = 'playing'; since = 0; letGo();
      posted = ''; begun = player ? begin() : null;
    }
    function pick(i) { if (i !== outfit) { outfit = i; since = 0.3; sound.choose(); } }
    function again() { if (state === 'dead' && since > 0.9) { state = 'choose'; since = 0; firing = false; } }
    function pause() {
      if (state !== 'playing') return;
      state = 'paused'; letGo(); paused = performance.now();
      hush();
      say(touch ? 'Tap to go on. The cross ends the round.' : 'P or Space goes on, Escape goes back to the outfits.');
    }
    function resume() {
      if (state !== 'paused') return;
      state = 'playing'; before = performance.now();
      wake();
    }

    // The cross and Escape: out of a menu, out of a round to the outfits, and only from there out of the game.
    let paused = 0;
    let sure = -1;                 // until then another tap on the cross ends the round from the cards
    function back() {
      close.blur();                // otherwise Space would press it again
      if (menu && menu.kind === 'pin' && !menu.busy) { menu = { ...menu, kind: 'name', text: menu.name, note: '' }; return; }
      if (menu && !menu.must) { menu = null; return; }
      if (state === 'arriving') { finish(); return; }
      if (state === 'choose') { if (since > 0.45) finish(); return; }              // a double tap must not leave the game
      // On a phone the cross is also the pause, only the second tap ends the round.
      if (touch && state === 'playing') { pause(); return; }
      if (touch && state === 'paused' && performance.now() - paused < 500) return;      // a double tap
      if (touch && state === 'perks' && since > sure) { sure = since + 3; return; }
      if (state === 'playing' || state === 'paused' || state === 'perks') finishRound();
      state = 'choose'; since = 0; siren = shake = flash = 0; swipe = null; glide = 0; letGo();
      wake();
    }
    function finish() {
      if (state === 'over') return;
      if (state === 'playing' || state === 'paused' || state === 'perks') finishRound();
      state = 'over';
      clearInterval(table);
      removeEventListener('keydown', key, true); removeEventListener('keyup', keyUp, true);
      removeEventListener('resize', resize); removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', hidden);
      if (audio) audio.close().catch(() => {});
      const leave = () => { root.remove(); document.documentElement.classList.remove('playing'); onEnd(best ? { ...best, record } : null); };
      if (calm || !root.animate) { leave(); return; }
      root.animate({ opacity: [1, 0] }, { duration: 320, easing: 'steps(6)', fill: 'forwards' }).finished.then(leave, leave);
    }

    function key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) back(); return; }
      if (e.target === close && (e.key === 'Enter' || e.key === ' ')) return;
      e.preventDefault();
      wake();
      touch = false;
      const go = KEYS[e.code] || KEYS[e.key]; const fires = e.key === ' ' || e.key === 'Enter';
      if (state === 'playing') {
        if (go) held.add(go); else if (fires) firing = true; else if (e.code === 'KeyE' && !e.repeat) change(); else if (e.code === 'KeyP' && !e.repeat) pause();
        return;
      }
      if (e.repeat) return;
      if (state === 'choose' && menu) {
        if (menu.kind === 'maps') { if (go) { if (!menu.busy) { const by = go === 'up' || go === 'down' ? mapRow() % MAPS.length || 1 : 1; const to = menu.on + (go === 'left' || go === 'up' ? -by : by); menu.on = by > 1 ? (to >= 0 && to < MAPS.length ? to : menu.on) : (to + MAPS.length) % MAPS.length; sound.choose(); } } else if (e.key === 'Enter' || e.key === ' ') takeMap(menu.on); else if (e.code === 'KeyM') menuKey('CLOSE'); } else if (menu.kind === 'ladder') { if (e.key === 'Enter' || e.code === 'KeyL') menuKey('CLOSE'); } else if (e.key === 'Enter') menuKey('OK'); else if (e.key === 'Backspace') menuKey('DEL'); else if ({ code: /^[a-z0-9]$/i, name: /^[a-z0-9_-]$/i, pin: /^[0-9]$/ }[menu.kind].test(e.key)) menuKey(e.key.toUpperCase());
        return;
      }
      if (state === 'choose' && e.code === 'KeyC') { openMenu(); return; }
      if (state === 'choose' && e.code === 'KeyM') { openMaps(); return; }
      if (state === 'choose' && ladder && e.code === 'KeyL') { openLadder(); return; }
      if (state === 'choose') { if (gallery() && (go === 'left' || go === 'right')) flip(go === 'left' ? -1 : 1); else if (go === 'left' || go === 'right') pick((outfit + (go === 'left' ? -1 : 1) + OUTFITS.length) % OUTFITS.length); else if (go) { const to = outfit + (go === 'up' ? -1 : 1) * cards.cols; if (OUTFITS[to]) pick(to); } else if (fires) play(); } else if (state === 'paused') { if (fires || e.code === 'KeyP') resume(); } else if (state === 'perks') { if (go === 'left' || go === 'right') { chosenPerk = (chosenPerk + (go === 'left' ? offers.length - 1 : 1)) % offers.length; sound.choose(); } else if (fires) takePerk(chosenPerk); } else if (state === 'dead' && fires) again();
    }
    function keyUp(e) {
      const go = KEYS[e.code] || KEYS[e.key];
      if (go) held.delete(go);
      if (e.key === ' ' || e.key === 'Enter') firing = false;
    }

    const place = (e) => { const box1 = root.getBoundingClientRect(); return [e.clientX - box1.left, e.clientY - box1.top]; };
    // The picture of the stick stays where it is, but its middle follows a finger that goes too far. So he turns back at once, not only when the finger returns.
    function lean(one, x, y) {
      const reach = 20 * scale;
      const dx = x - one.x; const dy = y - one.y; const l = Math.hypot(dx, dy);
      if (l > reach) { one.x = x - dx / l * reach; one.y = y - dy / l * reach; }
      // Always the whole speed, like with the arrows. The right one keeps its direction when the finger comes back to the middle.
      if (l >= reach * 0.2) [one.dx, one.dy] = [dx / l, dy / l]; else if (one === stick) one.dx = one.dy = 0;
    }
    function grab(one, e, x, y) { const h = home(one === sight); one.id = e.pointerId; one.x = h.x * scale; one.y = h.y * scale; one.dx = one.dy = 0; lean(one, x, y); }
    function pointerDown(e) {
      if (e.target === close) return;
      e.preventDefault();
      touch = e.pointerType !== 'mouse';
      const [x, y] = place(e);
      const on = (c) => x / scale >= c.x && x / scale < c.x + c.w && y / scale >= c.y && y / scale < c.y + c.h;
      if (state === 'choose' && menu) {
        // A tap beside the box closes it.
        const k = menuKeys.find(on);
        if (!k) { if (!menu.must && !menu.busy) menu = null; } else if (k.sign) menuKey(k.sign);
      } else if (state === 'choose' && on(menuButton())) openMenu();
      else if (state === 'choose' && on(mapButton())) openMaps();
      else if (state === 'choose' && ladder && on(ladderButton())) openLadder();
      else if (state === 'choose' && gallery()) {
        if (!swipe) { swipe = { id: e.pointerId, from: x / scale, x: x / scale, at: performance.now(), far: 0 }; try { root.setPointerCapture(e.pointerId); } catch { /* the finger is already up */ } }
      } else if (state === 'choose') {
        const i = cards.findIndex((c) => x / scale >= c.x && x / scale < c.x + c.w && y / scale >= c.y && y / scale < c.y + c.h);
        const s = cards.show;
        if (i >= 0) { if (i === outfit) play(); else pick(i); } else if (s && x / scale >= s.x && x / scale < s.x + s.w && y / scale >= s.y && y / scale < s.y + s.h) play();
      } else if (state === 'perks') {
        const i = perkCards.findIndex((c) => x / scale >= c.x && x / scale < c.x + c.w && y / scale >= c.y && y / scale < c.y + c.h);
        if (i >= 0) takePerk(i);
      } else if (state === 'paused') resume();
      else if (state === 'dead') again();
      else if (state === 'playing' && touch && swap() && on(takeButton())) change();
      else if (state === 'playing') {
        if (!touch) { if (e.button === 0) trigger = e.pointerId; } else {
          const far = (h) => Math.hypot(x / scale - h.x, y / scale - h.y); const right = x > root.clientWidth / 2;
          if (right && sight.id === null && far(home(1)) < STICK * 2) { grab(sight, e, x, y); tapped = hero.car <= 0 && !WEAPONS[gun()].throws; }
          if (!right && stick.id === null && far(home()) < STICK * 1.7) grab(stick, e, x, y);
        }
        try { root.setPointerCapture(e.pointerId); } catch { /* the finger is already up */ }
      }
    }
    function swiped(e) {
      const { from, x, at, far } = swipe; const gone = x - from; const y = place(e)[1] / scale;
      const fast = Math.abs(gone) > 14 && performance.now() - at < 300;
      if (e.type === 'pointerup' && state === 'choose' && !menu) {
        if (far < 7) {
          const inside = (c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h;
          const arrow = cards.arrows?.find(inside);
          if (arrow) flip(arrow.d); else if (cards.show && inside(cards.show)) play();
        } else if (fast || Math.abs(gone) > W * 0.22) flip(gone < 0 ? 1 : -1);
      }
      if (swipe) { glide = calm ? 0 : beside(); swipe = null; }
    }
    function pointerUp(e) {
      wake();
      if (swipe && e.pointerId === swipe.id) { swiped(e); return; }
      if (e.pointerId === trigger) trigger = null;
      if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; }
      if (e.pointerId === sight.id) {
        const throws = e.type === 'pointerup' && state === 'playing' && hero.car <= 0 && WEAPONS[gun()].throws;
        if (tapped || throws) tapped = aiming() ? [Math.atan2(sight.dy, sight.dx)] : true;
        sight.id = null; sight.dx = sight.dy = 0;
      }
    }
    const hidden = () => { if (document.hidden) { pause(); hush(); } else wake(); };
    addEventListener('keydown', key, true); addEventListener('keyup', keyUp, true);
    addEventListener('resize', resize); addEventListener('blur', pause);
    document.addEventListener('visibilitychange', hidden);
    root.addEventListener('pointerdown', pointerDown);
    root.addEventListener('pointermove', (e) => { if (swipe && e.pointerId === swipe.id) { swipe.x = place(e)[0] / scale; swipe.far = Math.max(swipe.far, Math.abs(swipe.x - swipe.from)); return; } for (const one of [stick, sight]) if (e.pointerId === one.id) lean(one, ...place(e)); });
    root.addEventListener('pointerup', pointerUp); root.addEventListener('pointercancel', pointerUp);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    // Only this stops the magnifier and the selecting of text under a held finger on an iPhone.
    for (const kind of ['touchstart', 'touchmove']) root.addEventListener(kind, (e) => { if (e.target !== close && e.cancelable) e.preventDefault(); }, { passive: false });
    root.addEventListener('touchend', () => wake());
    root.addEventListener('selectstart', (e) => e.preventDefault());
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    getSelection()?.removeAllRanges();
    root.addEventListener('click', (e) => { e.stopPropagation(); wake(); });
    close.addEventListener('click', back);

    resize();
    canvas.style.opacity = 0;
    turnTable();
    (async () => {
      // The street is painted while the terminal is still there.
      await makeStreet(wanted);
      if (state === 'over') return;
      ground1 = wanted; useMap(wanted);
      if (onReady) onReady();
      reset();
      if (!calm && letters.length) await arrive();
      canvas.style.opacity = 1;
      root.style.backgroundColor = '#000';
      if (state === 'over') return;
      state = 'choose'; since = 0; hello();
      before = performance.now();
      requestAnimationFrame(loop);
      // The pictures of the Opps are made ahead, a few at a time, so that the game does not stutter later.
      const jobs = [];
      for (let who = 0; who < SNITCHES.length; who++) for (let a = 0; a < 8; a++) for (let f = 0; f < STEPS + 2; f++) jobs.push(() => oppPicture('snitch', who, a / 8 * TAU, f < STEPS ? f : 0, f < STEPS ? 0 : f - STEPS + 1));
      for (let who = 0; who < FEINS.length; who++) for (let a = 0; a < 8; a++) for (let f = 0; f < STEPS + 2; f++) jobs.push(() => oppPicture('fein', who, a / 8 * TAU, f < STEPS ? f : 0, f < STEPS ? 0 : f - STEPS + 1));
      for (let who = 0; who < POLICE.length; who++) for (let a = 0; a < 8; a++) for (let f = 0; f < STEPS + 2; f++) jobs.push(() => oppPicture('police', who, a / 8 * TAU, f < STEPS ? f : 0, f < STEPS ? 0 : f - STEPS + 1));
      for (const [kind, list] of [['snitch', SNITCHES], ['police', POLICE], ['swat', SQUAD]]) list.forEach((_, who) => { for (let a = 0; a < 8; a++) for (let f = 0; f < STEPS + 2; f++) jobs.push(() => oppPicture(kind, who, a / 8 * TAU, f < STEPS ? f : 0, f < STEPS ? 0 : f - STEPS + 1, true)); });
      for (let who = 0; who < CREW.length; who++) for (let a = 0; a < 8; a++) for (let f = 0; f < STEPS + 2; f++) jobs.push(() => oppPicture('gang', who, a / 8 * TAU, f < STEPS ? f : 0, f < STEPS ? 0 : f - STEPS + 1, CREW[who].weapon === 'bat'));
      KINGS.forEach((_, who) => { for (let a = 0; a < 8; a++) for (const pose of [...Array(STEPS).keys(), 'lift', 'swing', KINGS[who].weapon === 'bat' ? 'stun' : 'throw']) jobs.push(() => bossPicture(who, a / 8 * TAU, pose)); });
      for (const [r, color] of [[120, 0], [120, 1], [GEEKED_OUT.reach, 0], [GEEKED_OUT.reach, 1]]) jobs.push(() => glow(r, GEEKED_OUT.colors[color]));
      for (let a = 0; a < 24; a++) jobs.push(() => carPicture(a / 24 * TAU));
      Object.keys(PERKS).forEach((kind) => jobs.push(() => perkPicture(kind, guests[0])));
      Object.keys(SKILLS).forEach((kind) => jobs.push(() => perkPicture(kind, 0)));
      for (const g of GROUNDS) if (g.props !== PROPS) g.props.forEach((p) => jobs.unshift(() => propPicture(p)));
      PROPS.forEach((p) => jobs.unshift(() => propPicture(p)));
      GROUNDS.forEach((_, i) => makeStreet(i, 5));                                  // the other maps in small parts, for the menu
      (function work() {
        if (state === 'over') return;
        const until = performance.now() + 5;
        while (jobs.length && performance.now() < until) jobs.shift()();
        if (jobs.length) setTimeout(work, 12);
      })();
    })();

    return {
      finish, pause, resume, play, pick, tick, sound, state: () => state, held, stick, sight, audio, deck: () => deck, aim,
      fire(on) { firing = on; }, hero: () => hero, opps: () => opps, drops: () => drops, score: () => score, time: () => time,
      carPicture, perkPicture, oppPicture, bossPicture, theBoss, bossComes, itemPicture, render, suv, person, heroPicture, OUTFITS, fit: () => outfit,
      drop, streetPool, give(kind) { drops.push({ kind, x: hero.x, y: hero.y, age: 1, life: 9 }); }, enter, chosen, RATES, PERKS, SKILLS, useSkill, has, struck, usePerk, takePerk, levelUp, offers: () => offers, offer(...list) { offers = list; }, level: () => level, friend: () => friends[0] || null, friends: () => friends, power, FITS, unlock, full, menu: () => menu, menuKeys: () => menuKeys, menuButton, ladderButton, player: () => player, posted: () => posted, finishRound, quiet: () => clock.quiet, clock: () => clock, wave: () => wave, guest: () => guests[0], guests: () => guests, slow: () => slow, ways: way, wayFrom, free, get blocked() { return blocked; }, cellOf,
      swap, change, carried, takeButton, openBag, loot: () => loot, putDown, lastOne, ON_GROUND, BAG,
      bombs: () => bombs, balls: () => balls, waves: () => waves, slugs: () => slugs, tossed: () => tossed, fires: () => fires, shots: () => shots,
      whole() { const s = sheet(WORLD.w, WORLD.h); const ink = s.getContext("2d"); ink.drawImage(street, 0, 0); for (const q of [...PROPS].sort((a, b) => a.y - b.y)) { const m = propPicture(q); ink.drawImage(m, q.x - m.ox, q.y - Math.round(m.oy)); } return s; },
      mapButton: () => mapButton(),
      info: () => ({ map: ground1, outfit, W, H, scale, inset, camera, pictures: pictures.size }),
    };
  };
})();
