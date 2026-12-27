// Butterfly Flutter. The world is always 720 units tall; its width depends on the screen.
const $ = id => document.getElementById(id), cv = $('c'), g = cv.getContext('2d'), TAU = Math.PI * 2;
const NAVY = '#0e265c', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- the numbers that set how it plays ----------
const TUNE = {
  gravity: 1150, flap: -385, fall: 470,       // how the butterfly moves
  gap: [222, 160], speed: [138, 208],         // straw gap and flying speed, [at the start, at its hardest]
  every: [250, 268], ramp: 28,                // distance between straws; how many straws until it is mostly hard
  sway: 20,                                   // from this straw on, some straws move up and down
  cup: 8, drinkEvery: 3                      // pearls that fill the cup; straws per drink
};
const H = 720, SEA = 632, SW = 66, CUT = 24, BR = 16, PR = 12;

const today = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)(new Date());
const pour = ([name, sky, straw, cols], label) => { const c = cols.split(' '); return { name, label, sky: SKIES[sky], straw: STRAWS[straw], layers: c.map((v, i) => [i / (c.length - 1), v]) }; };
const REGULAR = MENU_DRINKS.map(d => pour(d)), SEASON = SEASONALS.filter(s => today >= s.from && today <= s.until).flatMap(s => s.drinks.map(d => pour(d, s.label)));
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (p, k) => p[0] + (p[1] - p[0]) * k;

// ---------- which drink comes next ----------
// Goes through the whole menu in a new order each game, with no repeats until all have been seen.
// While a season is on, every third drink is a seasonal one, starting with the second.
let plan = [], bag = [], seasonBag = [];
const shuffled = a => a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
function at(i) {
  while (plan.length <= i) {
    const last = plan.at(-1); let d;
    if (SEASON.length && plan.length % 3 === 1) { if (!seasonBag.length) seasonBag = shuffled(SEASON); d = seasonBag.shift(); }
    else {
      if (!bag.length) bag = shuffled(REGULAR);
      let k = bag.findIndex(d => last ? d.straw !== last.straw && d.sky !== last.sky : d.straw === STRAWS.navy); // each one looks different from the one before; the first wears the cafe's navy
      d = bag.splice(Math.max(0, k), 1)[0];
    }
    plan.push(d);
  }
  return plan[i];
}

let W = 360, S = 1, D = 1, bx = 100;
let state = 'ready', by = 330, vy = 0, flap = 0, tilt = 0, dist = 0, time = 0, t = 0;
let straws = [], pearls = [], bits = [], pops = [], made = 0, passed = 0, score = 0, cup = 0, ring = true, safe = 0, shake = 0, run = 0, lastPearl = -9;
let drink = 0, oldDrink = 0, fade = 1, lastGap = 330, resumed = false;

// ---------- art, drawn once per screen size ----------
const fly = new Image(); fly.onload = () => art(); fly.src = 'butterfly.png';
let strawArt = {}, far, near, clouds, ball, sun;
// one tapioca pearl: dark, wet and slightly see-through, with light glowing through its lower edge
function blob(k, x, y, r) {
  const q = k.createRadialGradient(x - r * .3, y - r * .4, r * .05, x, y, r); q.addColorStop(0, '#7a4a30'); q.addColorStop(.35, '#3f2013'); q.addColorStop(.8, '#1c0c07'); q.addColorStop(1, '#2d150c'); k.fillStyle = q; k.beginPath(); k.arc(x, y, r, 0, TAU); k.fill();
  const b = k.createRadialGradient(x + r * .25, y + r * .5, 0, x + r * .2, y + r * .45, r * .55); b.addColorStop(0, '#c4713a8c'); b.addColorStop(1, '#c4713a00'); k.fillStyle = b; k.beginPath(); k.arc(x, y, r * .97, 0, TAU); k.fill();
  k.fillStyle = '#ffffffe6'; k.beginPath(); k.ellipse(x - r * .36, y - r * .46, r * .26, r * .14, -.65, 0, TAU); k.fill(); k.fillStyle = '#ffffff80'; k.beginPath(); k.arc(x - r * .62, y - r * .1, r * .07, 0, TAU); k.fill();
}
function sheet(w, h, draw) { const c = document.createElement('canvas'); c.width = Math.ceil(w * S * D); c.height = Math.ceil(h * S * D); const k = c.getContext('2d'); k.scale(S * D, S * D); draw(k); c.w = w; c.h = h; return c; }
const put = (c, x, y) => g.drawImage(c, x, y, c.w, c.h);
// drawn small and scaled up, which blurs it like a camera does with things far away (cheap on every phone)
function soft(w, h, q, draw) { const c = document.createElement('canvas'); c.width = Math.ceil(w * q); c.height = Math.ceil(h * q); const k = c.getContext('2d'); k.scale(q, q); draw(k); c.w = w; c.h = h; return c; }
function strawSheet(col) {
  const X = 4, R = SW + 4, body = (k, pts) => { // glossy plastic: stripes, then round shading, then two window reflections
    const edge = new Path2D(); pts.forEach(p => edge.lineTo(...p)); edge.closePath(); k.save(); k.clip(edge); k.fillStyle = '#fbfaf6'; k.fillRect(0, 0, SW + 8, H + 20);
    k.fillStyle = col; for (let y = -80; y < H + 80; y += 74) { k.beginPath(); k.moveTo(X, y + 40); k.quadraticCurveTo(SW / 2 + X, y + 32, R, y); k.lineTo(R, y + 37); k.quadraticCurveTo(SW / 2 + X, y + 69, X, y + 77); k.fill(); }
    const l = k.createLinearGradient(X, 0, R, 0); for (const [a, c] of [[0, '#0a1a3c99'], [.1, '#0a1a3c4d'], [.3, '#0a1a3c00'], [.58, '#0a1a3c14'], [.84, '#0a1a3c80'], [.94, '#0a1a3c99'], [1, '#0a1a3c59']]) l.addColorStop(a, c); k.fillStyle = l; k.fillRect(0, 0, SW + 8, H + 20);
    const s = k.createLinearGradient(X, 0, R, 0); for (const [a, c] of [[.13, '#fff0'], [.19, '#ffffffd9'], [.27, '#ffffffb3'], [.33, '#fff0'], [.88, '#fff0'], [.92, '#ffffff73'], [.96, '#fff0']]) s.addColorStop(a, c); k.fillStyle = s; k.fillRect(0, 0, SW + 8, H + 20);
    k.restore(); k.lineWidth = 1.5; k.lineJoin = 'round'; k.strokeStyle = '#0e265c99'; k.stroke(edge);
  };
  return {
    // hanging straw: the sharp, slanted end that punches through a cup's seal
    down: sheet(SW + 8, H + 8, k => { body(k, [[4, -9], [4, H], [SW + 4, H - CUT], [SW + 4, -9]]); k.lineWidth = 3; k.strokeStyle = '#ffffffcc'; k.beginPath(); k.moveTo(6, H - 3); k.lineTo(SW + 2, H - CUT - 2); k.stroke(); }),
    // standing straw: the open end you drink from
    up: sheet(SW + 8, H, k => {
      body(k, [[4, 14], [4, H + 9], [SW + 4, H + 9], [SW + 4, 14]]);
      const rim = k.createLinearGradient(4, 0, R, 0); rim.addColorStop(0, '#c3cad8'); rim.addColorStop(.25, '#fff'); rim.addColorStop(.6, '#f2f3f6'); rim.addColorStop(1, '#a9b2c6');
      k.beginPath(); k.ellipse(SW / 2 + 4, 13, SW / 2, 10, 0, 0, TAU); k.fillStyle = rim; k.fill(); k.lineWidth = 1.5; k.strokeStyle = '#0e265c80'; k.stroke();
      const hole = k.createLinearGradient(0, 5, 0, 22); hole.addColorStop(0, '#07112c'); hole.addColorStop(1, '#43547f');
      k.beginPath(); k.ellipse(SW / 2 + 4, 13.5, SW / 2 - 5, 7, 0, 0, TAU); k.fillStyle = hole; k.fill();
    })
  };
}
// the cafe's name, curved over the ring as it is in the logo
function arcName(k, x, y, r, px, outline) {
  k.save(); k.font = `800 ${px}px Poppins,"Trebuchet MS",sans-serif`; k.textAlign = 'center'; k.lineJoin = 'round'; k.fillStyle = NAVY; k.strokeStyle = '#fff'; k.lineWidth = px * .34;
  const text = 'SWEET TAPIOCA CAFE', wide = [...text].map(c => k.measureText(c).width + px * .07), all = wide.reduce((a, b) => a + b, 0);
  for (const pass of outline ? ['strokeText', 'fillText'] : ['fillText']) { let a = -all / 2 / r; [...text].forEach((c, i) => { const h = wide[i] / 2 / r; a += h; k.save(); k.translate(x, y); k.rotate(a); k[pass](c, 0, -r); k.restore(); a += h; }); }
  k.restore();
}
// a giant boba cup for the skyline: clear plastic, a layered drink, pearls and a dome lid
function bigCup(k, x, w, h, dome, cols) {
  const y = 430, tp = w / 2, bt = w * .37, top = y - h, c = cols.split(' '), g1 = k.createLinearGradient(0, top, 0, y); c.forEach((v, i) => g1.addColorStop(i / (c.length - 1), v));
  k.lineCap = 'round'; k.lineWidth = w * .13; k.strokeStyle = '#f4f6fa'; k.beginPath(); k.moveTo(x + w * .06, top); k.lineTo(x + w * .2, top - w * .7); k.stroke();
  k.lineWidth = w * .03; k.strokeStyle = '#8fa3c4'; k.beginPath(); k.moveTo(x + w * .1, top); k.lineTo(x + w * .24, top - w * .69); k.stroke();
  k.save(); k.beginPath(); k.moveTo(x - tp, top); k.lineTo(x + tp, top); k.lineTo(x + bt, y); k.lineTo(x - bt, y); k.closePath(); k.clip(); k.fillStyle = '#eef6fb'; k.fillRect(x - w, top, w * 2, h); k.fillStyle = g1; k.fillRect(x - w, top + h * .07, w * 2, h);
  const r = w * .062; for (let row = 0; row < 4; row++) for (let i = -4 + row % 2 * .5; i <= 4; i++) blob(k, x + i * r * 1.95, y - 26 - row * r * 1.7, r);
  const l = k.createLinearGradient(x - tp, 0, x + tp, 0); for (const [a, v] of [[0, '#23365e73'], [.12, '#23365e00'], [.16, '#ffffffbf'], [.24, '#ffffff8c'], [.29, '#fff0'], [.72, '#23365e00'], [.9, '#23365e4d'], [.95, '#ffffff80'], [1, '#23365e59']]) l.addColorStop(a, v); k.fillStyle = l; k.fillRect(x - w, top, w * 2, h); k.restore();
  if (dome) { const d = k.createRadialGradient(x - w * .16, top - w * .28, 0, x, top, w * .5); d.addColorStop(0, '#fffffff2'); d.addColorStop(.35, '#ffffff66'); d.addColorStop(.8, '#dcecf773'); d.addColorStop(1, '#ffffffd9'); k.fillStyle = d; k.beginPath(); k.ellipse(x, top, tp * .93, w * .42, 0, Math.PI, TAU); k.fill(); }
  const m = k.createLinearGradient(0, top - w * .04, 0, top + w * .04); m.addColorStop(0, '#fff'); m.addColorStop(1, '#b9cbe0'); k.fillStyle = m; k.beginPath(); k.roundRect(x - tp * 1.04, top - w * .035, tp * 2.08, w * .07, w * .03); k.fill();
}
function cupLogo(k, x, w, h) { // the logo stays sharp, on a white label
  if (!fly.width) return; const cy = 430 - h * .57, R = w * .235; k.fillStyle = '#ffffffd9'; k.beginPath(); k.arc(x, cy, R * 1.62, 0, TAU); k.fill();
  k.globalAlpha = .7; k.strokeStyle = NAVY; k.lineWidth = R * .07; k.beginPath(); k.arc(x, cy, R, 0, TAU); k.stroke(); k.drawImage(fly, x - R * .76, cy - R * .53, R * 1.52, R * 1.06); arcName(k, x, cy, R * 1.13, w * .083); k.globalAlpha = 1;
}
function art() {
  strawArt = {}; for (const c of Object.values(STRAWS)) strawArt[c] = strawSheet(c);
  far = soft(760, 430, .3, k => [[60, 92, 170, 1, '#f3e2c8 #c49a6c'], [178, 78, 250, 0, '#ffd3d8 #e93f5f'], [300, 104, 200, 1, '#cdb0ec #7d4fbd'], [425, 84, 285, 1, '#8fb84a #eef3dc'], [545, 96, 180, 0, '#ffe04a #ff9d1c'], [668, 88, 240, 1, '#f0d9b5 #a86f3a']].forEach(c => bigCup(k, ...c)));
  const cups = [[130, 196, 240, 1, '#f3dcae #d6a56c #a8703a'], [445, 184, 205, 0, '#8fb84a #d5e3b4 #ee5f76'], [770, 200, 262, 1, '#e9dcf5 #c9aee3 #8a5cc4']], blur = soft(980, 430, .55, k => cups.forEach(c => bigCup(k, ...c)));
  near = sheet(980, 430, k => { k.imageSmoothingQuality = 'high'; k.drawImage(blur, 0, 0, 980, 430); cups.forEach(c => cupLogo(k, c[0], c[1], c[2])); });
  clouds = soft(900, 300, .35, k => { for (const [x, y, s] of [[130, 100, 1], [430, 215, .7], [690, 105, 1.25]]) for (let i = 0; i < 26; i++) { // many soft puffs, lit from above
    const a = (i * .618 % 1 - .5) * 2, px = x + a * 84 * s, up = (1 - a * a) * 46 * s, py = y + 14 * s - up * (i * .37 % 1), r = (20 + 20 * (1 - a * a)) * s, q = k.createRadialGradient(px, py - r * .2, 0, px, py, r); q.addColorStop(0, '#ffffff99'); q.addColorStop(.5, '#ffffff66'); q.addColorStop(1, '#fff0'); k.fillStyle = q; k.beginPath(); k.arc(px, py, r, 0, TAU); k.fill(); } });
  ball = sheet(40, 40, k => blob(k, 20, 20, 18));
  sun = soft(700, 700, .2, k => { const q = k.createRadialGradient(350, 350, 0, 350, 350, 350); q.addColorStop(0, '#fffbe8f2'); q.addColorStop(.16, '#fff6d6a6'); q.addColorStop(.5, '#fff3cf40'); q.addColorStop(1, '#fff3cf00'); k.fillStyle = q; k.fillRect(0, 0, 700, 700); });
}
function size() {
  const w = innerWidth, h = innerHeight; D = Math.min(2, devicePixelRatio || 1); cv.width = w * D; cv.height = h * D; S = h / H; W = w / S;
  const nx = clamp(W * .29, 70, 260); for (const o of [...straws, ...pearls]) o.x += nx - bx; bx = nx; art();
}

// ---------- sound ----------
let ac, muted = false; try { muted = localStorage.getItem('butterflyFlutterMuted') === '1'; } catch {}
function wake() { try { ac ||= new (window.AudioContext || webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch {} }
function tone(f, f2, len, type = 'sine', vol = .2, wait = 0) {
  if (!ac || muted || ac.state !== 'running') return; const o = ac.createOscillator(), v = ac.createGain(), a = ac.currentTime + wait;
  o.type = type; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f2, a + len); v.gain.setValueAtTime(0.0001, a); v.gain.linearRampToValueAtTime(vol, a + .008); v.gain.exponentialRampToValueAtTime(.0001, a + len);
  o.connect(v).connect(ac.destination); o.start(a); o.stop(a + len + .02);
}
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];

// ---------- the rules ----------
const hard = () => 1 - Math.exp(-made / TUNE.ramp);
function addStraw(x) {
  const k = hard(), gap = mix(TUNE.gap, k), lo = 62 + gap / 2, hi = SEA - 58 - gap / 2, reach = 200 - 20 * k;
  const y = made ? clamp(lastGap + rnd(-reach, reach), lo, hi) : 330;
  const prev = straws.at(-1), s = { x, y, gap, n: ++made, sway: made > TUNE.sway && Math.random() < .5 ? 26 : 0, ph: rnd(0, TAU), col: at(Math.floor((made - 1) / TUNE.drinkEvery)).straw };
  straws.push(s);
  pearls.push({ x: x + SW / 2, y: y + rnd(-.24, .24) * gap, s });
  if (prev && made % 3 === 0) for (const q of [.36, .5, .64]) { // a ribbon of pearls that shows the way to the next gap
    const e = (q - .3) / .4, h = e * e * (3 - 2 * e); pearls.push({ x: prev.x + SW + (x - prev.x - SW) * q, y: lastGap + (y - lastGap) * h });
  }
  lastGap = y;
}
const gapY = s => s.y + Math.sin(time * 1.5 + s.ph) * s.sway;
function reset() {
  straws = []; pearls = []; bits = []; pops = []; made = passed = score = cup = 0; ring = true; safe = 0; run = 0; lastPearl = -9; vy = 0; by = 330; lastGap = 330; tilt = 0; resumed = false;
  plan = []; bag = []; seasonBag = []; drink = oldDrink = 0; fade = 1; show();
}
function begin() {
  state = 'fly'; t = 0; if (!straws.length) addStraw(bx + Math.max(330, W * .7)); $('title').classList.add('off'); $('hint').classList.add('off'); $('score').classList.remove('off'); show(); beat();
}
function beat() {
  if (state === 'ready') begin(); else if (state !== 'fly') return;
  vy = TUNE.flap; flap = 1; tone(330, 520, .09, 'triangle', .09);
}
function show() {
  $('num').textContent = score; const d = at(drink); $('name').textContent = d.name; $('season').textContent = 'Sweet Tapioca Cafe' + (d.label ? ' ' + d.label : ''); $('drink').classList.toggle('seasonal', !!d.label); $('drink').classList.toggle('off', state !== 'fly' && !resumed);
}
function burst(x, y, n, cols, v = 220) { for (let i = 0; i < (calm ? 5 : n); i++) { const a = rnd(0, TAU), q = rnd(.3, 1) * v; bits.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - v * .3, r: rnd(3, 7), c: cols[i % cols.length], t: rnd(.45, .8) }); } }
function bump(sea) {
  if (sea) { burst(bx, SEA, 16, [at(drink).layers[0][1], at(drink).layers[1][1], '#fff'], 260); tone(260, 70, .25, 'sine', .3); }
  if (ring || safe > 0) {
    if (ring) { ring = false; cup = 0; safe = 1.3; burst(bx, by, 18, [NAVY, '#fff'], 300); tone(900, 240, .22, 'square', .07); if (navigator.vibrate) try { navigator.vibrate(30); } catch {} }
    if (sea) { vy = -520; by = SEA - BR - 2; flap = 1; } return;
  }
  state = 'fall'; t = 0; if (!sea) { vy = -260; shake = .3; tone(200, 80, .2, 'square', .1); } else vy = 0;
  tone(440, 330, .16, 'triangle', .16, .12); tone(330, 208, .4, 'triangle', .16, .28);
}
function hits(s) {
  const y = gapY(s), nx = clamp(bx, s.x, s.x + SW), dx = Math.abs(bx - nx); if (dx >= BR) return false;
  const e = Math.sqrt(BR * BR - dx * dx), top = y - s.gap / 2 - CUT * (nx - s.x) / SW, bot = y + s.gap / 2;
  return by - e < top || by + e > bot + 3;
}
function step(dt) {
  time += dt; t += dt; flap = Math.max(0, flap - dt * 2.6); safe = Math.max(0, safe - dt); shake = Math.max(0, shake - dt); fade = Math.min(1, fade + dt * 1.1);
  for (const b of bits) { b.t -= dt; b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } bits = bits.filter(b => b.t > 0);
  for (const p of pops) { p.t -= dt; p.y -= 50 * dt; } pops = pops.filter(p => p.t > 0);
  if (state === 'ready') { if (!resumed) { by = 340 + Math.sin(time * 2.4) * 4; tilt = 0; dist += 60 * dt; } return; }
  if (state === 'fall') {
    vy = Math.min(700, vy + TUNE.gravity * dt); by += vy * dt; tilt += dt * 5;
    if (by > SEA && by - vy * dt <= SEA) { burst(bx, SEA, 16, [at(drink).layers[0][1], '#fff'], 240); tone(200, 60, .3, 'sine', .3); }
    if (t > 1) { state = 'over'; end(); } return;
  }
  if (state !== 'fly') return;
  const k = hard(), v = mix(TUNE.speed, k); dist += v * dt;
  vy = Math.min(TUNE.fall, vy + TUNE.gravity * dt); by += vy * dt; if (by < 24) { by = 24; vy = Math.max(vy, 0); }
  tilt += (clamp(vy / 900, -.4, .45) + .3 - tilt) * Math.min(1, dt * 12);
  for (const o of straws) o.x -= v * dt; for (const o of pearls) o.x -= v * dt; for (const o of pops) o.x -= v * dt;
  if (straws.at(-1).x < W + 60) addStraw(straws.at(-1).x + mix(TUNE.every, k));
  while (straws[0].x < -SW - 60) straws.shift(); pearls = pearls.filter(p => p.x > -30 && !p.got);
  for (const s of straws) if (!s.done && s.x + SW < bx - BR) {
    s.done = true; passed++; score++; tone(700, 760, .06, 'sine', .07);
    if (passed % TUNE.drinkEvery === 0) { oldDrink = drink; drink++; fade = 0; [0, 2, 4].forEach((n, i) => tone(SCALE[n], SCALE[n], .16, 'triangle', .07, i * .07)); }
    show();
  }
  for (const p of pearls) { const y = p.s ? p.y + gapY(p.s) - p.s.y : p.y;
    if (Math.hypot(p.x - bx, y - by) < PR + BR + 9) {
      p.got = true; score++; run = time - lastPearl < 3.2 ? run + 1 : 0; lastPearl = time; const n = SCALE[Math.min(run, 7)]; tone(n, n * 1.02, .16, 'sine', .2);
      pops.push({ x: p.x, y: y - 18, t: .6, s: '+1' }); burst(p.x, y, 5, ['#fff', '#6b3a22'], 120);
      if (!ring && ++cup >= TUNE.cup) { ring = true; pops.push({ x: bx + 10, y: by - 48, t: 1.1, s: 'Ring!' }); [0, 2, 4, 5].forEach((q, i) => tone(SCALE[q], SCALE[q], .2, 'triangle', .13, i * .06)); }
      show();
    } }
  if (by > SEA - BR * .5) bump(true); else if (straws.some(hits)) { if (safe <= 0) bump(false); }
}

// ---------- drawing ----------
function tile(c, x, y, a) { g.globalAlpha = a; for (let q = -((x % c.w) + c.w) % c.w; q < W; q += c.w) put(c, q, y); g.globalAlpha = 1; }
function blend(paint) { if (fade < 1) paint(at(oldDrink)); g.globalAlpha = fade; paint(at(drink)); g.globalAlpha = 1; }
function grad(y0, y1, stops) { const l = g.createLinearGradient(0, y0, 0, y1); for (const [a, c] of stops) l.addColorStop(a, c); return l; }
function pearl(k, x, y, r) { const q = r * 40 / 36; if (ball) k.drawImage(ball, x - q, y - q, q * 2, q * 2); }
function butterfly(x, y, w, rot) {
  if (!fly.width) return; const h = w * fly.height / fly.width, m = fly.width / 2, f = calm ? 1 : .42 + .58 * Math.abs(Math.cos(flap > 0 ? flap * Math.PI * 2 : Math.sin(time * 5) * .5));
  g.save(); g.translate(x, y); g.rotate(rot); // the two wings fold towards the body, the far one a little more
  g.drawImage(fly, 0, 0, m, fly.height, -w / 2 * f, -h / 2, w / 2 * f, h); g.drawImage(fly, m, 0, m, fly.height, 0, -h / 2, w / 2 * (f * .9 + .1), h); g.restore();
}
function halo(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#ffffff59'; g.fill(); g.lineWidth = r * .24; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = r * .12; g.strokeStyle = NAVY; g.stroke(); }
function hudCup() {
  const x = 34, y = 24 + inset / S, w = 40, h = 52, n = ring ? TUNE.cup : cup;
  const shape = () => { g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x + w * .37, y + h); g.lineTo(x - w * .37, y + h); g.closePath(); };
  shape(); g.fillStyle = '#ffffffd9'; g.fill(); g.save(); g.clip(); const top = y + h - h * .86 * n / TUNE.cup; g.fillStyle = grad(y + 8, y + h, at(drink).layers); g.fillRect(x - w, top, w * 2, h); g.restore();
  for (let i = 0; i < n; i++) { const r = Math.floor(i / 3); pearl(g, x - 9.5 + i % 3 * 9.5, y + h - 6.5 - r * 9.5, 4.6); }
  shape(); g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = NAVY; g.stroke();
  g.beginPath(); g.roundRect(x - w / 2 - 4, y - 5, w + 8, 8, 4); g.fillStyle = '#fff'; g.fill(); g.stroke();
}
let inset = 0;
function draw() {
  g.setTransform(S * D, 0, 0, S * D, 0, 0);
  blend(d => { g.fillStyle = grad(0, SEA, [[0, d.sky[0]], [1, d.sky[1]]]); g.fillRect(0, 0, W, H); });
  if (shake > 0 && !calm) g.translate(Math.sin(time * 90) * shake * 16, Math.cos(time * 70) * shake * 12);
  put(sun, W * .74 - 350, -240); tile(clouds, dist * .08, 60, 1); tile(far, dist * .16, SEA - 425, .6);
  blend(d => { const a = g.globalAlpha; g.globalAlpha = a * .5; g.fillStyle = grad(SEA - 300, SEA, [[0, d.sky[1] + '00'], [1, d.sky[1]]]); g.fillRect(0, SEA - 300, W, 300); g.globalAlpha = a; }); // haze
  tile(near, dist * .32, SEA - 418, .8);
  const title = state === 'ready' && !resumed;
  for (const s of straws) { const a = strawArt[s.col]; if (!a || s.x > W + 10) continue; const y = gapY(s); put(a.down, s.x - 4, y - s.gap / 2 - H); put(a.up, s.x - 4, y + s.gap / 2 - 3); }
  for (const p of pearls) { if (p.got || p.x > W + 20) continue; const y = p.s ? p.y + gapY(p.s) - p.s.y : p.y, r = PR + Math.sin(time * 5 + p.x * .02) * .8; g.beginPath(); g.arc(p.x, y, r + 3.5, 0, TAU); g.fillStyle = '#ffffffb3'; g.fill(); pearl(g, p.x, y, r); }
  const falling = state === 'fall' || state === 'over', X = title ? W / 2 : bx;
  if (!(falling && by > SEA + 60)) { if (ring && !falling) halo(X, by, title ? 78 : 42); if (title) arcName(g, X, by, 93, 27, true); if (!(safe > 0 && Math.sin(time * 40) > .3 && !calm)) butterfly(X, by, title ? 112 : 68, title ? 0 : tilt); }
  // the drink
  blend(d => { g.fillStyle = grad(SEA, H, d.layers); g.beginPath(); g.moveTo(0, H + 20); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, SEA + 4 * Math.sin((x + dist) * .035) + 2 * Math.sin((x + dist) * .08 + time * 2)); g.lineTo(W + 12, H + 20); g.fill(); });
  const wave = (o, w, c) => { g.beginPath(); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, SEA + o + 4 * Math.sin((x + dist) * .035) + 2 * Math.sin((x + dist) * .08 + time * 2)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
  wave(12, 16, '#ffffff2e'); wave(5, 7, '#ffffff59'); wave(0, 2.5, '#fffffff2');
  for (let i = Math.floor(dist / 27) - 1; i * 27 - dist < W + 30; i++) { const j = (i * 7919 % 13 + 13) % 13; pearl(g, i * 27 - dist, H - 10 - j * .8, 13); if (j > 6) pearl(g, i * 27 - dist + 13, H - 32 - j * .5, 13); }
  for (const b of bits) { g.globalAlpha = Math.min(1, b.t * 4); g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fillStyle = b.c; g.fill(); } g.globalAlpha = 1;
  g.textAlign = 'center'; g.lineJoin = 'round'; for (const p of pops) { g.globalAlpha = Math.min(1, p.t * 4); g.font = '800 24px Poppins,"Trebuchet MS",sans-serif'; g.lineWidth = 6; g.strokeStyle = NAVY; g.strokeText(p.s, p.x, p.y); g.fillStyle = '#fff'; g.fillText(p.s, p.x, p.y); } g.globalAlpha = 1;
  if (!title) hudCup();
}

// ---------- the end, and challenging a friend (the link carries the score as #beat-34) ----------
let rival = 0, shownAt = 0;
const framed = (() => { try { return self !== top; } catch { return true; } })();
function readRival() { const m = /^#beat-(\d{1,4})$/.exec(location.hash); rival = m ? +m[1] : 0; $('beat').hidden = !rival; $('beat').textContent = 'Beat ' + rival; if (rival) $('cta').textContent = `Tap to beat ${rival}`; }
function end() {
  let best = 0; try { best = +localStorage.getItem('butterflyFlutterBest') || 0; localStorage.setItem('butterflyFlutterBest', Math.max(best, score)); } catch {}
  $('rank').textContent = score >= 100 ? 'Social butterfly' : score >= 60 ? 'High flyer' : score >= 30 ? 'Smooth glider' : score >= 12 ? 'Finding your wings' : 'Fresh from the cocoon';
  $('total').textContent = score; $('best').textContent = score > best ? 'That’s your new best score' : 'Your best score is ' + best;
  $('versus').hidden = !rival; if (rival) $('versus').textContent = score > rival ? `You beat your friend’s ${rival}!` : score === rival ? `You tied your friend’s ${rival}` : `Your friend’s ${rival} still stands`;
  $('sent').textContent = ''; $('copy').hidden = true; shownAt = performance.now(); if (!$('end').open) $('end').showModal();
}
async function challenge() {
  const url = (framed ? GAME_LINK : location.href.split('#')[0]) + (score ? '#beat-' + score : ''), text = `I scored ${score} in Butterfly Flutter at Sweet Tapioca Cafe. Can you beat me?`;
  if (!framed && navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + ' ' + url); $('sent').textContent = 'Copied! Paste it in a text to your friend.'; }
  catch { $('copy').hidden = false; $('copy').value = text + ' ' + url; $('copy').select(); $('sent').textContent = 'Copy this and send it to your friend.'; }
}
const early = () => performance.now() - shownAt < 400; // ignores a flap that lands just as the score appears
$('dare').onclick = () => early() || challenge(); addEventListener('hashchange', readRival);
function again() { if (early()) return; $('end').close(); reset(); begin(); cv.focus({ preventScroll: true }); }
$('again').onclick = again; $('end').addEventListener('cancel', e => { e.preventDefault(); again(); });

// ---------- input ----------
cv.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); wake(); beat(); });
addEventListener('pointerup', () => ac && wake()); // iPhones unlock sound on release
addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') && !e.repeat && !$('end').open && document.activeElement !== $('mute')) { e.preventDefault(); wake(); beat(); } });
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.target.id === 'copy' || e.preventDefault());
const showMute = () => { $('mute').setAttribute('aria-pressed', muted); };
$('mute').onclick = () => { muted = !muted; showMute(); wake(); try { localStorage.setItem('butterflyFlutterMuted', muted ? '1' : '0'); } catch {} cv.focus({ preventScroll: true }); };
function pause() { state = 'ready'; resumed = true; $('cta').textContent = 'Tap to keep flying'; $('tip').hidden = true; $('hint').classList.remove('off'); }
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'fly') pause(); });

// ---------- loop ----------
let last = 0, left = 0;
function frame(n) { left += Math.min(.1, (n - last) / 1000 || 0); last = n; while (left >= 1 / 120) { step(1 / 120); left -= 1 / 120; } draw(); requestAnimationFrame(frame); }
document.fonts?.load('800 20px Poppins').then(art, () => {}); // redraw the cups once the lettering has loaded
function start(d) {
  const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;height:env(safe-area-inset-top,0px)'; document.body.append(probe); inset = probe.offsetHeight; probe.remove();
  size(); addEventListener('resize', size); readRival(); showMute(); show();
  if (d && d.made && d.plan) { ({ plan, straws, pearls, made, passed, score, cup, ring, drink, by, lastGap } = d); for (const p of pearls) if (p.n) p.s = straws.find(s => s.n === p.n); safe = 1; for (const o of [...straws, ...pearls]) o.x += bx - d.bx; $('title').classList.add('off'); $('score').classList.remove('off'); oldDrink = drink; pause(); show(); }
  requestAnimationFrame(frame);
}
const hot = window.claude?.hot; // a new version of the page picks the flight up where it was
hot?.snapshot?.(() => state === 'fly' || (state === 'ready' && resumed) ? { plan, straws, pearls: pearls.map(p => ({ x: p.x, y: p.y, n: p.s?.n })), made, passed, score, cup, ring, drink, by, lastGap, bx } : {});
if (hot?.ready) hot.ready(start); else start(hot?.data);
