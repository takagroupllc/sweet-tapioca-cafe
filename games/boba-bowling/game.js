{
const $ = id => document.getElementById(id), B = Bowl, T = window.THREE;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAR = B.HEAD + 9;                 // how much further away the cups stand than in the first, shorter lane
const NAVY = 0x0e265c, SKY = 0x29abe2, DEEP = 0x0071bc, PEARL = 0x2b1712;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);

// ---------- sound (all synthesised) ----------
let ac, noise, rollGain, muted = false;
try { muted = localStorage.getItem('bobaBowlingMuted') === '1'; } catch {}
function wakeAudio() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(); rollGain = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 190; rollGain.gain.value = 0;
    s.connect(f).connect(rollGain).connect(ac.destination); s.start();
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
function tone(freq, at, len, vol, type = 'triangle', slide = 1) {
  if (!ac || muted) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
function clack(force) {
  if (!ac || muted) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + Math.random() * 0.02, v = clamp(force / 14, 0.08, 0.4);
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = rnd(900, 2300); f.Q.value = 3;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random() * 0.5, 0.12);
  tone(rnd(330, 620), 0, 0.12, v * 0.5, 'triangle', 0.6);
}
function splash() {
  if (!ac || muted) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = noise; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(380, t + 0.4);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  s.connect(f).connect(g).connect(ac.destination); s.start(t, Math.random() * 0.4, 0.5);
}
const tune = (notes, gap = 0.09) => notes.forEach((n, i) => tone(n, i * gap, 0.32, 0.16));

// ---------- scene ----------
let gl;
try { gl = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch {}
if (!gl) { document.body.insertAdjacentHTML('beforeend', '<p id="fail">This browser can’t draw 3D graphics, so the game won’t run here. Try opening it in Safari or Chrome.</p>'); $('hint').hidden = true; }
else {
gl.outputEncoding = T.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 1, 80);
scene.background = new T.Color(SKY).convertSRGBToLinear();
scene.add(new T.HemisphereLight(0xffffff, 0xcfe2ee, 0.3));
const sun = new T.DirectionalLight(0xfff4e6, 0.82);
// a small studio (soft boxes over a blue room) that the glossy things reflect
{
  const room = new T.Scene(), box = (w, h, d, x, y, z, c, k = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).convertSRGBToLinear().multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); room.add(m); };
  box(30, 16, 30, 0, 5, 0, 0x8fbcd6, 0.55); box(30, 0.2, 30, 0, -2.8, 0, 0xe9e4da, 0.45);
  box(2.2, 0.1, 9, -3.5, 9, 3, 0xffffff, 26); box(2.2, 0.1, 9, 3.5, 9, 3, 0xffffff, 16); box(0.1, 5, 3, -12, 5, 6, 0xfff2e0, 14); box(4, 3, 0.1, 5, 6, 13, 0xffffff, 14);
  const gen = new T.PMREMGenerator(gl); scene.environment = gen.fromScene(room, 0.02).texture; gen.dispose();
}
sun.position.set(-5, 12, 3 + FAR / 2); sun.target.position.set(0, 0, -6 + FAR / 2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 14, bottom: -14, near: 1, far: 30 }); sun.shadow.radius = 4; sun.shadow.bias = -0.002;
scene.add(sun, sun.target);

const canvasTex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
  t.redraw = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; }; t.redraw(); return t;
};
const lin = c => new T.Color(c).convertSRGBToLinear();
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color: lin(color), roughness: 0.45, metalness: 0, envMapIntensity: 0.36, ...o });
const add = (geo, m, x = 0, y = 0, z = 0, cast, recv) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = !!cast; o.receiveShadow = !!recv; scene.add(o); return o; };
const ready = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

const today = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)(new Date());
let logo = null, wingTex;
const badge = (g, x, y, r) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (logo) g.drawImage(logo, x - r * 0.96, y - r * 0.96, r * 1.92, r * 1.92); };

// back wall: the butterfly's own gradient with the logo as a big sign
const wallTex = canvasTex(1024, 512, (g, w, h) => {
  const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#29abe2'); k.addColorStop(1, '#0071bc'); g.fillStyle = k; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff0b'; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(w / 2, h * 0.52); g.arc(w / 2, h * 0.52, w, i * Math.PI / 8, i * Math.PI / 8 + Math.PI / 16); g.fill(); }
  const l = g.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, w * 0.2); l.addColorStop(0, '#ffffffc0'); l.addColorStop(0.45, '#9fdcf770'); l.addColorStop(1, '#29abe200'); g.fillStyle = l; g.fillRect(0, 0, w, h);
  const v = g.createLinearGradient(0, h * 0.45, 0, h * 0.72); v.addColorStop(0, '#0e265c00'); v.addColorStop(1, '#0e265c8c'); g.fillStyle = v; g.fillRect(0, 0, w, h);
});
add(new T.PlaneGeometry(50, 20), new T.MeshBasicMaterial({ map: wallTex }), 0, 4, B.WALL - 0.6);
const signTex = canvasTex(1024, 1024, (g, w, h) => { g.clearRect(0, 0, w, h); badge(g, w / 2, h / 2, w / 2 - 4); });
const signBack = add(new T.CircleGeometry(2.02, 64), new T.MeshBasicMaterial({ color: lin(NAVY) }), 0.08, 3.92, B.WALL - 0.5);
const sign = add(new T.CircleGeometry(2, 64), new T.MeshBasicMaterial({ map: signTex, transparent: true }), 0, 4, B.WALL - 0.45);
// the drink's name, lit on the wall under the sign
let shown = '';
const nameTex = canvasTex(1024, 304, (g, w, h) => {
  const lines = shown.length < 14 ? [shown.replace('|', ' ')] : shown.split('|');   // short names fit on one line
  let size = 128; const font = () => `600 ${size}px Poppins, "Trebuchet MS", sans-serif`;
  g.clearRect(0, 0, w, h); g.font = font(); while (Math.max(...lines.map(l => g.measureText(l).width)) > w - 24) { size -= 2; g.font = font(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.shadowColor = '#0e265c99'; g.shadowBlur = 14; g.shadowOffsetY = 4;
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.12));
});
document.fonts?.load('600 100px Poppins').then(() => nameTex.redraw(), () => {});
const nameSign = add(new T.PlaneGeometry(1024 / 304, 1), new T.MeshBasicMaterial({ map: nameTex, transparent: true }), 0, 1.6, B.WALL - 0.4);

// lane
const L0 = 3.4, LEN = L0 - B.PIT, MID = (L0 + B.PIT) / 2;
const laneTex = canvasTex(512, 2048, (g, w, h) => {
  const pw = w / 13;
  for (let i = 0; i < 13; i++) {
    for (let y = -(i * 397) % 620; y < h; y += 620) { g.fillStyle = `hsl(${34 + (i * 7 + y) % 5},${38 + (i * 13) % 12}%,${76 + ((i * 31 + Math.abs(y)) % 7)}%)`; g.fillRect(i * pw, y, pw, 620); g.fillStyle = '#a98a6240'; g.fillRect(i * pw, y, pw, 2); }
    g.strokeStyle = '#a87f4e20'; g.lineWidth = 1; for (let k = 0; k < 7; k++) { const x = i * pw + Math.random() * pw; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 128) g.lineTo(clamp(x + rnd(-2.5, 2.5), i * pw + 1, (i + 1) * pw - 1), y); g.stroke(); }
    g.fillStyle = '#8d6d4650'; g.fillRect(i * pw - 0.5, 0, 1.2, h);
  }
  const Z = z => (z - B.PIT) / LEN * h;
  g.fillStyle = '#0e265c'; g.fillRect(0, Z(-0.75), w, 9);
  for (let i = -2; i <= 2; i++) { const x = w / 2 + i * w / 5.6, y = Z(B.GRIP + Math.abs(i) * 0.5); g.fillStyle = i ? '#29abe2' : '#0071bc'; g.beginPath(); g.moveTo(x, y - 46); g.lineTo(x + 15, y + 26); g.lineTo(x, y + 10); g.lineTo(x - 15, y + 26); g.fill(); }
});
add(new T.BoxGeometry(B.LANE * 2, 0.3, LEN), [0, 1, 2, 3, 4, 5].map(i => i === 2 ? mat(0xffffff, { map: laneTex, roughness: 0.2, envMapIntensity: 0.16, transparent: true, opacity: 0.8 }) : mat(0xbcd9ea)), 0, -0.15, MID, 0, 1);
// under the polish: a plain layer painted first, so the reflections can be drawn between it and the lane
add(new T.PlaneGeometry(B.LANE * 2, LEN).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: lin(0xe2cfb2), depthWrite: false }), 0, 0, MID).renderOrder = -10;
const floor = mat(0x1680bd, { roughness: 0.3 }), rail = mat(NAVY, { roughness: 0.42, envMapIntensity: 0.3 }), gutter = mat(0x0a5f9b, { roughness: 0.3 });
for (const s of [-1, 1]) {
  add(new T.BoxGeometry(0.86, 0.1, LEN), gutter, s * (B.LANE + 0.43), -0.42, MID, 0, 1);
  add(new T.BoxGeometry(0.22, 0.62, LEN), rail, s * (B.LANE + 0.95), -0.11, MID, 1, 1);
  add(new T.BoxGeometry(14, 0.1, 24 - FAR), floor, s * (B.LANE + 8), -0.3, -5 + FAR / 2, 0, 1);
}
add(new T.BoxGeometry(40, 0.1, 5), mat(NAVY), 0, -2.6, B.WALL + 1);
scene.children.forEach(o => { if (o.isMesh && !o.renderOrder && o.material.length !== 6) o.renderOrder = -20; });   // room first, then the lane
// giant striped straws stand either side of the cups
const strawTex = canvasTex(128, 128, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.fillStyle = '#0e265c'; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(0, i * w + w); g.lineTo(w, i * w); g.lineTo(w, i * w + w / 2); g.lineTo(0, i * w + w * 1.5); g.fill(); } });
strawTex.wrapS = strawTex.wrapT = T.RepeatWrapping; strawTex.repeat.set(1, 5);
for (const s of [-1, 1]) for (const z of [B.HEAD - 0.2, B.HEAD - 3.2]) { const o = add(new T.CylinderGeometry(0.27, 0.27, 5.6, 24), mat(0xffffff, { map: strawTex }), s * 3.4, 2.4, z, 1); o.rotation.z = -s * 0.07; }
// loose pearls on the side floor
const pearlGeo = new T.SphereGeometry(1, 14, 10), pearlMat = mat(0x2e140a, { roughness: 0.16, envMapIntensity: 0.38 });
for (const [x, z, r] of [[3.6, -5.6, 0.3], [4.15, -5.1, 0.24], [-3.7, -3.4, 0.27], [-4.3, -7.2, 0.33], [-3.75, -6.9, 0.22], [4.4, -8.2, 0.28], [3.55, -1.6, 0.24], [-6, -9.6, 0.34], [6.4, -9.8, 0.3], [-3.7, -11.6, 0.3], [-4.3, -12.3, 0.24], [3.8, -12.6, 0.32], [4.6, -13.2, 0.25]]) add(pearlGeo, pearlMat, x, r - 0.25, z, 1).scale.setScalar(r);

// cups: a drink from the menu, thinner at the bottom to show the boba, logo on front and back
// richer than the listed colours, because the cups are small and seen from far away
const rich = c => { const h = new T.Color(c).getHSL({}); return '#' + new T.Color().setHSL(h.h, h.s < 0.12 ? h.s : Math.min(1, h.s * 1.3 + 0.06), h.l > 0.9 ? h.l : h.l * 0.95).getHexString(); };
// how different two drinks look: the distance between their overall colours, as the eye sees it (CIE Lab)
const lab = d => {
  if (d.lab) return d.lab;
  const m = [0, 0, 0]; d.layers.forEach(([, c], i) => { const k = new T.Color(c).convertSRGBToLinear(), w = i ? 1 : 0.6; m[0] += k.r * w; m[1] += k.g * w; m[2] += k.b * w; });
  const [R, G, U] = m.map(v => v / (d.layers.length - 0.4)), f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * U) / 0.9505), y = f(0.2126 * R + 0.7152 * G + 0.0722 * U), z = f((0.0193 * R + 0.1192 * G + 0.9505 * U) / 1.089);
  return d.lab = [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const gapOf = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
const topOf = d => d.topOnly || (d.topOnly = { layers: [d.layers[0], d.layers[0]] });
// two drinks with the same strong colour on top, such as two matchas, look alike whatever is underneath
const apart = (a, b) => { const [, p, q] = lab(topOf(a)); return Math.hypot(p, q) > 25 && gapOf(topOf(a), topOf(b)) < 14 ? 0 : gapOf(a, b); };
const drinkOf = ([name, colours, extra = ''], section) => ({ name, section, whip: extra.startsWith('whip'), crumbs: extra.split(' ')[1], layers: colours.split(' ').map((c, i, a) => [a.length === 3 && i === 1 ? 0.34 : i / (a.length - 1), rich(c)]) });
const regulars = Object.entries(MENU).flatMap(([section, list]) => list.map(d => drinkOf(d, section)));
const specials = SEASONALS.filter(s => today >= s.from && today <= s.until).flatMap(s => s.drinks.map(d => drinkOf(d, 'Seasonal')));
const recall = k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// deals one drink from a shuffled pile that is remembered between games, skipping sections already in this
// game and colours too close to another frame's
function draw(pool, key, used) {
  let pile = recall(key).filter(n => pool.some(d => d.name === n));
  const pick = (gap, any) => pile.findIndex(n => { const d = pool.find(p => p.name === n); return !used.some(u => u.name === n || (!any && u.section === d.section) || apart(u, d) < gap); });
  const best = () => { const at = pick(34); return at < 0 ? pick(34, true) : at; };
  let at = best();
  if (at < 0) { pile = pile.concat(shuffle(pool.map(d => d.name).filter(n => !pile.includes(n)))); at = best(); if (at < 0) at = pick(20, true); if (at < 0) at = Math.max(0, pick(0, true)); }
  const [name] = pile.splice(at, 1); try { localStorage.setItem(key, JSON.stringify(pile)); } catch {}
  return pool.find(d => d.name === name);
}
let drinks = [];
function deal(names) {
  drinks = (Array.isArray(names) ? names : []).map(n => [...regulars, ...specials].find(d => d.name === n)).filter(Boolean).slice(0, B.FRAMES);
  if (drinks.length === B.FRAMES) return;
  const last = specials.length ? [draw(specials, 'bobaBowlingSpecials', drinks)] : [];          // in season, a seasonal closes the game
  while (drinks.length + last.length < B.FRAMES) drinks.push(draw(regulars, 'bobaBowlingDrinks', [...drinks, ...last]));
  drinks.push(...last);
}
const stickers = (g, w, h) => {
  const sx = w / (2 * Math.PI * 0.32), sy = h / B.H;           // keep the logo round on the cup
  for (const u of [0, 0.5, 1]) { g.save(); g.translate(u * w, h * 0.42); g.scale(sx, sy); badge(g, 0, 0, 0.28); g.restore(); }
};
const cupTex = canvasTex(1024, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = '#e4f3fb12'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff70'; g.fillRect(0, 0, w, 12); stickers(g, w, h);
});
const FILL = B.H * 0.88;                                          // how high the drink stands in a full cup
const drinkTex = d => canvasTex(8, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const k = g.createLinearGradient(0, h * (1 - FILL / B.H), 0, h), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).join();
  for (const [at, c] of d.layers) k.addColorStop(at, `rgba(${rgb(c)},0.96)`);
  g.fillStyle = k; g.fillRect(0, 0, w, h);
  const thin = g.createLinearGradient(0, h * 0.54, 0, h * 0.68); thin.addColorStop(0, '#0000'); thin.addColorStop(1, '#00000048');   // clearer where the boba sits
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = thin; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
});
const shell = new T.LatheGeometry([new T.Vector2(B.RB, 0), new T.Vector2(B.RT, B.H)], 32);
const shellIn = mat(0xe6f5fc, { transparent: true, opacity: 0.4, side: T.BackSide, depthWrite: false, roughness: 0.1 });
const shellOut = mat(0xffffff, { map: cupTex, transparent: true, side: T.FrontSide, roughness: 0.13, envMapIntensity: 0.75 });
const drinkMat = d => d.mat || (d.mat = [new T.MeshBasicMaterial({ map: drinkTex(d), transparent: true }), mat(d.layers[0][1], { roughness: 0.12, side: T.DoubleSide })]);
// the drink is its own shape, so its surface can stay level while the cup tips and drains
const RING = 28, wallAt = y => B.RB + (B.RT - B.RB) * y / B.H - 0.014;
function liquidGeo() {
  const g = new T.BufferGeometry(), n = RING + 1, idx = [], nor = [];
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const a = i / RING * Math.PI * 2; nor.push(...(k < 2 ? [Math.cos(a), 0, Math.sin(a)] : [0, 1, 0])); }
  nor.push(0, 1, 0);
  for (let i = 0; i < RING; i++) idx.push(i, i + n, i + 1, i + 1, i + n, i + n + 1);
  for (let i = 0; i < RING; i++) idx.push(3 * n, 2 * n + i + 1, 2 * n + i);
  g.setAttribute('position', new T.BufferAttribute(new Float32Array((3 * n + 1) * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array((3 * n + 1) * 2), 2));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.addGroup(0, RING * 6, 0); g.addGroup(RING * 6, RING * 3, 1); return g;
}
function level(geo, left, ux, uy, uz) {                         // left: how much is in the cup, (ux,uy,uz): which way is up, seen from the cup
  const P = geo.attributes.position, U = geo.attributes.uv, n = RING + 1, mid = FILL * left;
  for (let i = 0; i < n; i++) {
    const a = i / RING * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), y = clamp(mid - wallAt(mid) * (ux * c + uz * d) / Math.max(uy, 0.12), 0.02, B.H * 0.98), R = wallAt(y);
    P.setXYZ(i, c * wallAt(0.02), 0.02, d * wallAt(0.02)); P.setXYZ(i + n, c * R, y, d * R); P.setXYZ(i + 2 * n, c * R, y, d * R);
    U.setXY(i, 0.5, 0.01); U.setXY(i + n, 0.5, y / B.H);
  }
  P.setXYZ(3 * n, 0, Math.max(0.02, mid), 0); P.needsUpdate = U.needsUpdate = true;
}
const rimGeo = new T.TorusGeometry(B.RT, 0.022, 8, 32).rotateX(Math.PI / 2), rimMat = mat(0xffffff);
const baseGeo = new T.CylinderGeometry(B.RB, B.RB, 0.03, 24), baseMat = mat(0xcfeaf8);
// the scoop: rings of pearls that follow the cup's taper and stay clear of its wall
const PR = 0.074, heap = [];
for (let k = 0; k < 4; k++) { const y = 0.03 + PR + k * 0.095, R = wallAt(y) - PR - 0.012; for (let i = 0; i < 7; i++) { const a = (i + k * 0.5) * Math.PI * 2 / 7; heap.push([Math.cos(a) * R, y, Math.sin(a) * R]); } heap.push([k % 2 ? 0.03 : -0.03, y + 0.02, 0.02]); }
const small = new T.SphereGeometry(PR, 10, 8);
// whipped cream: one piped swirl, narrowing in soft steps to a curled tip
const whipAt = (t, a) => {                                        // t: 0 at the cup, 1 at the tip
  const step = 0.5 + 0.5 * Math.cos(((t * 3.2 + a / (Math.PI * 2)) % 1) * Math.PI * 2), r = (0.325 * (1 - t ** 1.7) + 0.012) * (0.86 + 0.14 * step) * (1 + 0.045 * Math.cos(a * 9 + t * 9));
  return [Math.cos(a) * r + 0.03 * t * t, 0.5 * t, Math.sin(a) * r];
};
const whipGeo = new T.BufferGeometry(), WB = B.H * 0.9; {         // WB: where the cream starts in the cup
  const A = 36, N = 26, P = [], I = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i < A; i++) P.push(...whipAt(j / N, i / A * Math.PI * 2));
  for (let j = 0; j < N; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A; I.push(a, a + A, b, b, a + A, b + A); }
  whipGeo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); whipGeo.setIndex(I); whipGeo.computeVertexNormals();
}
const whipMat = mat(0xfff6e8, { roughness: 0.6, envMapIntensity: 0.12 }), crumbMat = c => new T.MeshStandardMaterial({ color: lin(c), roughness: 0.8, envMapIntensity: 0.2 });
const crumbGeo = new T.BoxGeometry(0.05, 0.028, 0.036), noCrumbs = crumbMat('#33231f');
const crumbed = () => {
  const m = new T.InstancedMesh(crumbGeo, noCrumbs, 24), o = new T.Object3D();
  for (let i = 0; i < 24; i++) { o.position.set(...whipAt(0.08 + Math.random() * 0.7, i * 2.4)); o.rotation.set(i * 1.3, i * 2.1, i * 0.7); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  return m;
};
const cups = B.SPOTS.map((_, i) => {
  const g = new T.Group(), boba = new T.InstancedMesh(small, pearlMat, heap.length), m = new T.Matrix4();
  heap.forEach((p, k) => boba.setMatrixAt(k, m.makeTranslation(...p)));
  const a = new T.Mesh(shell, shellIn), b = new T.Mesh(shell, shellOut), top = new T.Mesh(liquidGeo(), drinkMat(regulars[0])), r = new T.Mesh(rimGeo, rimMat), f = new T.Mesh(baseGeo, baseMat);
  a.renderOrder = 1; b.renderOrder = 2; b.castShadow = true; r.position.y = B.H; f.position.y = 0.015; top.renderOrder = 1.5; top.frustumCulled = false; level(top.geometry, 1, 0, 1, 0);
  const whip = new T.Mesh(whipGeo, whipMat), crumbs = crumbed(); whip.castShadow = true; whip.position.y = crumbs.position.y = WB; crumbs.frustumCulled = false;
  g.add(boba, f, r, top, a, b, whip, crumbs); g.whip = whip; g.crumbs = crumbs; g.boba = boba; g.drink = top; g.left = 1; g.axis = new T.Vector3(0, 1, 0); g.yaw = [0.05, 0.12, -0.12, 0.15, 0, -0.15, 0.2, 0.06, -0.06, -0.2][i]; scene.add(g); return g;
});

// ball: a giant tapioca pearl with the butterfly on it
const ballTex = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#42200f'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b381c70';
  for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((i * 83) % w, (i * 47) % h, 5 + i % 4 * 3, 0, 7); g.fill(); }
  if (wingTex) for (const x of [0.25, 0.75]) g.drawImage(wingTex.image, w * x - 50, h / 2 - 34, 100, 68);
});
const ball = add(new T.SphereGeometry(B.BALL, 40, 28), new T.MeshPhysicalMaterial({ map: ballTex, roughness: 0.6, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.42 }), 0, B.BALL, 0, 1);
const REST = new T.Quaternion().setFromEuler(new T.Euler(-0.45, 0, 0)); ball.quaternion.copy(REST);

// polished lane: upside-down copies of the cups and the ball, seen through the lane surface
const flip = new T.Group(); flip.scale.y = -1; scene.add(flip);
const twins = cups.map(g => { const c = g.clone(); c.traverse(o => { o.castShadow = false; if (o.isMesh) o.renderOrder -= 6; }); flip.add(c); return c; });
const ballTwin = ball.clone(); ballTwin.castShadow = false; ballTwin.renderOrder = -6; flip.add(ballTwin);
const onDeck = (o, z) => Math.abs(o.position.x) < B.LANE && z > B.PIT + 0.1;
function reflect() {
  cups.forEach((g, i) => { const c = twins[i]; c.visible = g.visible && onDeck(g, g.position.z); if (!c.visible) return; c.position.copy(g.position); c.quaternion.copy(g.quaternion); g.children.forEach((m, k) => { c.children[k].visible = m.visible; c.children[k].material = m.material; if (m.isInstancedMesh) c.children[k].count = m.count; }); });
  ballTwin.visible = ball.visible && onDeck(ball, ball.position.z); ballTwin.position.copy(ball.position); ballTwin.quaternion.copy(ball.quaternion);
}

// aim arrow: a ribbon up to the arrows on the lane that bends the way the spin will hook
const AIM = 30, aimGeo = new T.BufferGeometry(); {
  const col = [], idx = [], c = lin(DEEP);
  for (let i = 0; i <= AIM + 2; i++) for (let k = 0; k < 2; k++) col.push(c.r, c.g, c.b, 0.12 + 0.8 * Math.min(1, i / AIM));
  for (let i = 0; i <= AIM + 1; i++) if (i !== AIM) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  aimGeo.setAttribute('position', new T.BufferAttribute(new Float32Array((AIM + 3) * 6), 3)); aimGeo.setAttribute('color', new T.Float32BufferAttribute(col, 4)); aimGeo.setIndex(idx);
}
const aim = new T.Mesh(aimGeo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false }));
aim.renderOrder = 1; aim.frustumCulled = false; scene.add(aim);
function bendAim(spin, x) {
  const P = aimGeo.attributes.position, z0 = -0.7, z1 = B.GRIP + 0.9, edge = B.LANE - 0.25, way = Math.sign(spin), far = way * Math.min(Math.abs(spin) * 1.35, Math.max(0.15, edge - way * x));   // near the gutter it bends less, to stay on the lane
  const bend = t => far * t * t, row = (i, t, w) => {
    const X = bend(t), Z = lerp(z0, z1, t), dx = bend(Math.min(1.1, t + 0.02)) - bend(t - 0.02), dz = (z1 - z0) * 0.04, l = Math.hypot(dx, dz);
    P.setXYZ(2 * i, X + dz / l * w, 0.03, Z - dx / l * w); P.setXYZ(2 * i + 1, X - dz / l * w, 0.03, Z + dx / l * w);
  };
  for (let i = 0; i <= AIM; i++) row(i, i / AIM * 0.9, 0.075);
  row(AIM + 1, 0.9, 0.24); row(AIM + 2, 1, 0); P.needsUpdate = true;
}
const spinOf = () => +$('spin').value / 100;

// spilled pearls
const MAX = 220, DROPS = 280, spill = new T.InstancedMesh(small, pearlMat, MAX), bits = [], count = [0, 0],
  drops = new T.InstancedMesh(small, mat(0xffffff, { roughness: 0.06, envMapIntensity: 0.8 }), DROPS); drops.frustumCulled = false; scene.add(drops);
spill.castShadow = true; spill.frustumCulled = false; scene.add(spill);
const puddleMat = mat(0xffffff, { transparent: true, opacity: 0.86, roughness: 0.05, envMapIntensity: 0.7 });
const puddles = cups.map((_, i) => {
  const s = new T.Shape(), N = 40; for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2, R = 0.8 + 0.12 * Math.sin(a * 3 + i * 1.7) + 0.08 * Math.sin(a * 5 + i * 2.9); s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); }
  const m = new T.Mesh(new T.ShapeGeometry(s).rotateX(-Math.PI / 2), puddleMat); m.receiveShadow = true; m.renderOrder = 0.5; m.position.y = 0.006 + i * 0.0015; m.visible = false; scene.add(m); return m;
});
const tip = new T.Vector3();
// the cream comes off in one piece, lands and slumps
const blobs = cups.map(() => { const g = new T.Group(), w = new T.Mesh(whipGeo, whipMat), c = crumbed(); w.castShadow = true; c.frustumCulled = false; g.add(w, c); g.crumbs = c; g.visible = false; g.v = new T.Vector3(); scene.add(g); return g; });
const LEVEL = new T.Quaternion();
function flop(c, g) {
  const b = blobs[c.i]; g.whip.visible = g.crumbs.visible = false; b.visible = true; b.crumbs.visible = !!drinkNow.crumbs; b.crumbs.material = g.crumbs.material; b.flat = 0;
  b.position.copy(g.axis).multiplyScalar(WB).add(g.position); b.quaternion.copy(g.quaternion); b.scale.setScalar(1);
  b.v.set(c.vx * 0.25 + g.axis.x, 1.4 + g.axis.y, c.vz * 0.25 + g.axis.z);
}
function moveBlobs(dt) {
  for (const b of blobs) if (b.visible) {
    b.v.y -= 12 * dt; b.position.addScaledVector(b.v, dt); b.quaternion.slerp(LEVEL, 1 - Math.exp(-dt * 7));
    if (Math.abs(b.position.x) > 2.45) { b.position.x = Math.sign(b.position.x) * 2.45; b.v.x *= -0.3; }
    if (b.position.z < B.WALL + 0.3) { b.position.z = B.WALL + 0.3; b.v.z = 0; }
    const over = b.position.z > B.PIT, y = Math.abs(b.position.x) < B.LANE ? 0.012 : -0.36;
    if (over && b.position.y < y) { b.position.y = y; b.v.y = 0; const f = Math.max(0, 1 - 7 * dt); b.v.x *= f; b.v.z *= f; b.flat = Math.min(1, b.flat + dt * 5); b.scale.set(1 + 0.22 * b.flat, 1 - 0.42 * b.flat, 1 + 0.22 * b.flat); }
    if (!over && b.position.y < -0.6) b.visible = false;
  }
}
let drinkNow = {};
function pour(c, dt) {                                          // empties a toppled cup through its mouth
  const g = cups[c.i], was = g.left; if (was <= 0 || c.tilt < 0.7) return;
  g.left = Math.max(0, was - dt / 0.45); g.boba.count = Math.round(heap.length * g.left);
  tip.copy(g.axis).multiplyScalar(B.H + 0.06).add(g.position);
  const P = puddles[c.i];
  if (was === 1) {
    if (drinkNow.whip) flop(c, g);
    splash(); const x = tip.x + g.axis.x * 0.3 + c.vx * 0.06, z = tip.z + g.axis.z * 0.3 + c.vz * 0.06, room = Math.min(B.LANE - 0.03 - Math.abs(x), z - B.PIT - 0.03);
    P.userData = { x, z, t: 0, s: Math.min(room, rnd(0.6, 0.9)) }; P.visible = P.userData.s > 0.15; P.scale.setScalar(0.001);
  }
  for (const [kind, total, cap] of [[0, 20, MAX], [1, 26, DROPS]]) for (let n = Math.round(total * (1 - g.left)) - Math.round(total * (1 - was)); n > 0 && count[kind] < cap; n--) {
    count[kind]++; const out = rnd(0.5, 2.2);
    bits.push({ drop: !!kind, size: kind ? rnd(0.4, 1) : 1, x: tip.x + rnd(-0.17, 0.17), y: Math.max(0.1, tip.y + rnd(-0.17, 0.17)), z: tip.z + rnd(-0.17, 0.17), vx: c.vx * 0.7 + g.axis.x * out + rnd(-0.7, 0.7), vy: g.axis.y * out + rnd(0, 2), vz: c.vz * 0.7 + g.axis.z * out + rnd(-0.7, 0.7) });
  }
}
const spread = dt => { for (const P of puddles) if (P.visible) { const u = P.userData; u.t += dt; if (!u.cut) { const k = u.s * (1 - Math.exp(-u.t * 3.2)); P.scale.set(k, 1, k); P.position.x = u.x; P.position.z = u.z; } } };
function wipe(z) { for (const P of puddles) if (P.visible) { const u = P.userData, back = u.z - u.s, half = (Math.min(u.z + u.s, z) - back) / 2; if (half < 0.02) P.visible = false; else if (z < u.z + u.s) { u.cut = true; P.scale.z = half; P.position.z = back + half; } } }
function keepOut(p, r) {                                        // nothing spilled may sit inside a cup's wall or the ball
  world.cups.forEach((c, i) => {
    if (c.gone) return;
    const g = cups[i], o = g.position, a = g.axis, dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, t = dx * a.x + dy * a.y + dz * a.z;
    if (t < -r || t > B.H + r * 0.5) return;
    const need = B.RB + (B.RT - B.RB) * clamp(t / B.H, 0, 1) + 0.02 + r, ax = o.x + a.x * t, ay = o.y + a.y * t, az = o.z + a.z * t;
    let ex = p.x - ax, ey = p.y - ay, ez = p.z - az; const d = Math.hypot(ex, ey, ez) || 1e-4; if (d >= need) return;
    p.x = ax + ex / d * need; p.y = ay + ey / d * need; p.z = az + ez / d * need;
    if (p.y < r) { p.y = r; const h = Math.hypot(ex, ez) || 1e-4, w = Math.sqrt(Math.max(0, need * need - (r - ay) ** 2)); p.x = ax + ex / h * w; p.z = az + ez / h * w; }
    p.vx = lerp(p.vx, c.vx, 0.5); p.vz = lerp(p.vz, c.vz, 0.5);
  });
  const b = world.ball; if (!b.live) return;
  const ex = p.x - b.x, ey = p.y - b.y, ez = p.z - b.z, d = Math.hypot(ex, ey, ez) || 1e-4, need = B.BALL + r;
  if (d < need) { p.x = b.x + ex / d * need; p.y = Math.max(r, b.y + ey / d * need); p.z = b.z + ez / d * need; p.vx += ex / d * 1.5; p.vz += ez / d * 1.5; }
}
function moveBits(dt) {
  moveBlobs(dt);
  spread(dt);
  for (const p of bits) {
    if (!p.size) continue;
    const r = PR * p.size;
    p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    keepOut(p, r);
    const over = p.z > B.PIT && Math.abs(p.x) < B.LANE;
    const ground = over ? r : p.z > B.PIT ? -0.37 + r : -2.4;
    if (p.drop && p.y < ground) p.size = Math.max(0, p.size - 2.5 * dt);   // drops melt into the puddle
    if (p.y < ground) { p.y = ground; p.vy *= p.drop ? -0.15 : -0.42; const f = Math.max(0, 1 - 5 * dt); p.vx *= f; p.vz *= f; }
    if (Math.abs(p.x) > 2.72) { p.x = Math.sign(p.x) * 2.72; p.vx *= -0.4; }
    if (p.z < B.WALL) { p.z = B.WALL; p.vz *= -0.3; }
    if (p.z < B.PIT && p.y < -0.5) p.size = 0;            // down the pit, or it would show through the polished lane
  }
}

// sweeper bar, and the butterflies released by a strike
const sweeper = add(new T.BoxGeometry(5.1, 0.62, 0.16), mat(NAVY), 0, 6, 0, 1);
const stripe = new T.Mesh(new T.BoxGeometry(5.1, 0.14, 0.17), mat(SKY)); sweeper.add(stripe); sweeper.visible = false;
const flies = [];
function releaseFlies() {
  if (calm || !wingTex) return;
  for (let i = 0; i < 16; i++) {
    const g = new T.Group(), s = rnd(0.45, 0.95);
    for (const d of [-1, 1]) { const geo = new T.PlaneGeometry(0.5, 0.68).translate(d * 0.25, 0, 0), uv = geo.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, uv.getX(k) * 0.5 + (d > 0 ? 0.5 : 0)); g.add(new T.Mesh(geo, fly)); }
    g.scale.setScalar(s); g.position.set(rnd(-1.8, 1.8), rnd(0.3, 1), rnd(B.HEAD - 2.5, B.HEAD + 0.5)); g.userData = { t: -i * 0.05, p: rnd(0, 6), vx: rnd(-1.1, 1.1), vy: rnd(1.6, 2.8), vz: rnd(1, 3.4) };
    g.visible = false; scene.add(g); flies.push(g);
  }
}
const fly = new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, color: 0xffffff });

Promise.all([ready('logo.png'), ready('butterfly.png')]).then(([a, b]) => {
  logo = a;
  // white butterflies read best against the blue wall
  if (b) { wingTex = canvasTex(256, 173, (g, w, h) => { g.clearRect(0, 0, w, h); g.drawImage(b, 0, 0, w, h); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }); fly.map = wingTex; fly.needsUpdate = true; }
  for (const t of [signTex, cupTex, ballTex]) t.redraw();
});

// ---------- game ----------
let rolls = [], up = B.SPOTS.map(() => true), world = B.world(), state = 'aim', clock = 0, before = 10, angle = 0, camZ = 0, lift = 0, swept = false, fresh = false, reachedEnd = 0;
function drawCard() {
  const s = B.score(rolls);
  $('card').innerHTML = s.frames.map((f, i) => `<li class="${i === s.at ? 'now' : ''}" aria-label="Frame ${i + 1}">${f.marks.join(' ') || `<i>${i + 1}</i>`}<b>${f.total ?? '&nbsp;'}</b></li>`).join('');
  return s;
}
function call(text) { const c = $('call'); c.textContent = text; c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); }
function setHint(on) { $('hint').classList.toggle('off', !on); $('finger').classList.toggle('go', on); }
function ready2aim() { state = 'aim'; $('tray').classList.remove('off'); angle = 0; Object.assign(world.ball, { x: 0, z: 0, y: B.BALL, vx: 0, vz: 0, vy: 0, live: false, gutter: false }); ball.quaternion.copy(REST); }
function setCups(mask, frame = B.score(rolls).at) {
  up = mask; world = B.world(mask); bits.length = count[0] = count[1] = 0;
  const n = clamp(frame, 0, drinks.length - 1), d = drinks[n];
  cups.forEach(g => { g.left = 1; g.boba.count = heap.length; g.drink.visible = true; g.drink.material = drinkMat(d); g.axis.set(0, 1, 0); level(g.drink.geometry, 1, 0, 1, 0); });
  drinkNow = d; if (d.crumbs && !d.crumbMat) d.crumbMat = crumbMat(d.crumbs);
  cups.forEach(g => { g.whip.visible = !!d.whip; g.crumbs.visible = !!d.crumbs; g.crumbs.material = d.crumbMat || noCrumbs; });
  for (const m of [...puddles, ...blobs]) m.visible = false;
  const c = lin(d.layers[Math.min(2, d.layers.length - 1)][1]).multiplyScalar(0.8); drops.material.color.copy(c); puddleMat.color.copy(c);
  shown = d.name; $('drink').textContent = shown.replace('|', ' '); nameTex.redraw();
}
function bowl(a, speed, spin) {
  if (state !== 'aim') return;
  wakeAudio(); before = up.filter(Boolean).length;
  world.t = 0; B.throwBall(world, world.ball.x, a, speed, spin); state = 'roll'; reachedEnd = 0; $('tray').classList.add('off'); setHint(false);
}
function finish() {
  const left = B.standing(world), n = before - left.filter(Boolean).length, prev = B.score(rolls).at;
  rolls.push(n); up = left; const s = drawCard(), full = left.every(v => !v), strike = full && before === 10, spare = full && !strike;
  if (strike) { call('Strike!'); tune([523, 659, 784, 1047, 1319]); releaseFlies(); try { navigator.vibrate?.([40, 40, 90]); } catch {} }
  else if (spare) { call('Spare!'); tune([523, 659, 880]); }
  else if (!n) { call(world.ball.gutter ? 'Gutter ball' : 'Missed!'); tone(220, 0, 0.4, 0.14, 'triangle', 0.5); }
  else call(n === 1 ? '1 cup' : n + ' cups');
  fresh = full || s.at !== prev; state = s.over ? 'over' : 'clear'; clock = 0; swept = false;
  if (s.over) setTimeout(() => showEnd(s.total), 1700);
}
function showEnd(total) {
  if (state !== 'over') return;
  let best = 0; try { best = +localStorage.getItem('bobaBowlingBest') || 0; localStorage.setItem('bobaBowlingBest', Math.max(best, total)); } catch {}
  $('rank').textContent = total >= 150 ? 'Perfect game!' : total >= 110 ? 'Tapioca legend' : total >= 75 ? 'Boba boss' : total >= 45 ? 'Smooth roller' : 'Warming up';
  $('total').textContent = total;
  $('best').textContent = total > best ? 'That’s your new best score' : 'Your best score is ' + best;
  $('versus').hidden = !rival;
  if (rival) $('versus').textContent = total > rival ? `You beat your friend’s ${rival}!` : total === rival ? `You tied your friend’s ${rival}` : `Your friend’s ${rival} still stands`;
  $('sent').textContent = ''; $('mark').hidden = false; $('copy').hidden = $('picture').hidden = $('save').hidden = true; myScore = total; makePicture(total, $('rank').textContent);
  if (!$('end').open) $('end').showModal();
}
// challenge a friend: the link carries the score as #beat-78, and the friend's game shows it as the target
let rival = 0, myScore = 0;
const framed = (() => { try { return self !== top; } catch { return true; } })();
function readRival() {
  const m = /^#beat-(\d{1,3})$/.exec(location.hash); rival = m ? Math.min(+m[1], 30 * B.FRAMES) : 0;
  $('beat').hidden = !rival; $('beat').textContent = 'Beat ' + rival;
}
async function challenge() {
  $('picture').hidden = $('save').hidden = true;
  const url = (framed ? GAME_LINK : location.href.split('#')[0]) + (myScore ? '#beat-' + myScore : '');
  const text = `I scored ${myScore} in Boba bowling at Sweet Tapioca Cafe. Can you beat me?`;
  if (!framed && navigator.share) {
    try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text + ' ' + url); $('sent').textContent = 'Copied! Paste it in a text to your friend.'; }
  catch { $('picture').hidden = $('save').hidden = true; $('copy').hidden = false; $('copy').value = text + ' ' + url; $('copy').select(); $('sent').textContent = 'Copy this and send it to your friend.'; }
}
// share to social media: a 4:5 picture of the score, handed to the phone's own share sheet. The picture goes
// alone, without text or a link, because Instagram and Facebook take a picture more reliably that way.
let picture = null, pictureURL = '';
function makePicture(total, rank) {
  picture = null;
  const W = 1080, H = 1350, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
  // a close-up of a fresh rack of the game's most colourful drink, drawn by the game itself
  const vivid = drinks.map(d => Math.hypot(lab(d)[1], lab(d)[2]));
  setCups(B.SPOTS.map(() => true), vivid.indexOf(Math.max(...vivid))); lift = 0; update(0);
  const hide = [sign, signBack, nameSign, aim, ...flies], was = hide.map(o => o.visible), hero = new T.PerspectiveCamera(36, W / H, 0.5, 80);
  hide.forEach(o => { o.visible = false; }); ball.visible = ballTwin.visible = true;
  for (const [b, y] of [[ball, B.BALL], [ballTwin, B.BALL]]) { b.position.set(1.62, y, B.HEAD + 0.75); b.quaternion.setFromEuler(new T.Euler(-0.25, -0.25, 0.1)); }
  hero.position.set(0, 2.5, B.HEAD + 8.2); hero.lookAt(0, 1.8, B.HEAD - 1);
  gl.setPixelRatio(1); gl.setSize(W, H, false); gl.render(scene, hero); g.drawImage(gl.domElement, 0, 0, W, H);
  hide.forEach((o, i) => { o.visible = was[i]; }); ball.visible = ballTwin.visible = false; resize(); gl.render(scene, cam);
  const shade = g.createLinearGradient(0, H * 0.84, 0, H); shade.addColorStop(0, '#0e265c00'); shade.addColorStop(1, '#0e265ccc'); g.fillStyle = shade; g.fillRect(0, H * 0.84, W, H * 0.16);
  g.fillStyle = '#0e265c'; g.beginPath(); g.arc(W / 2 + 5, 157, 124, 0, 7); g.fill(); badge(g, W / 2, 150, 122);
  g.textAlign = 'center'; g.lineJoin = 'round';
  const say = (t, y, size, weight, line) => { g.font = `${weight} ${size}px Poppins, "Trebuchet MS", sans-serif`; if (line) { g.strokeStyle = '#0e265c'; g.lineWidth = line; g.strokeText(t, W / 2, y); } g.fillStyle = '#fff'; g.fillText(t, W / 2, y); };
  say('My Boba Bowling score', 352, 54, 600); say(String(total), 590, 260, 800, 30); say(rank, 680, 64, 800, 14);
  say('Can you beat me?', 1240, 62, 800); say('@sweettapiocacafe', 1306, 42, 600);
  pictureURL = c.toDataURL('image/jpeg', 0.92);
  const raw = atob(pictureURL.split(',')[1]), bytes = Uint8Array.from(raw, ch => ch.charCodeAt(0));       // ready before the tap, as iPhones only open the sheet straight from one
  picture = new File([bytes], `boba-bowling-${total}.jpg`, { type: 'image/jpeg' });
}
async function shareScore() {
  if (!picture) return;
  if (navigator.canShare?.({ files: [picture] })) {
    try { await navigator.share({ files: [picture] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  $('copy').hidden = true; $('picture').src = pictureURL; $('picture').hidden = false; $('mark').hidden = true; $('save').hidden = framed && !downloads;
  $('sent').textContent = matchMedia('(pointer: coarse)').matches ? 'Press and hold the picture to save or share it.' : 'Save the picture, then post it anywhere.';
  $('picture').scrollIntoView({ block: 'nearest' });
}
let downloads = null; if (framed) window.claude?.use?.('downloads').then(d => { downloads = d; }, () => {});
$('share').onclick = shareScore;
$('save').onclick = async () => {
  if (downloads) { try { await downloads.save({ filename: picture.name, data: picture }); } catch {} return; }
  const a = document.createElement('a'); a.href = pictureURL; a.download = picture.name; a.click();
};
$('dare').onclick = challenge; addEventListener('hashchange', readRival);
function newGame() { rolls = []; deal(); setCups(B.SPOTS.map(() => true)); lift = 5; state = 'drop'; clock = 0; camZ = 0; drawCard(); }

// ---------- input ----------
const ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
const onLane = (x, y) => { ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, cam); return ray.ray.intersectPlane(ground, hit) ? hit.clone() : null; };
let path = null, grab = 0;
const cv = $('c');
cv.addEventListener('pointerdown', e => { wakeAudio(); if (state !== 'aim' || path) return; cv.setPointerCapture(e.pointerId); path = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }]; path.id = e.pointerId; grab = world.ball.x; cv.style.cursor = 'grabbing'; });
cv.addEventListener('pointermove', e => {
  if (!path || e.pointerId !== path.id) return;
  const p = path[path.length - 1]; path.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
  const dx = e.clientX - p.x, dy = Math.abs(e.clientY - p.y);
  if (Math.abs(dx) > dy) { const w = onLane(innerWidth / 2 + 100, ballY()), k = w ? w.x / 100 : 0.01; world.ball.x = clamp(world.ball.x + dx * k, -B.LANE + 0.42, B.LANE - 0.42); }
});
const ballY = () => { const v = new T.Vector3(0, 0, 0).project(cam); return (1 - v.y) / 2 * innerHeight; };
cv.addEventListener('pointerup', e => {
  if (!path || e.pointerId !== path.id) return;
  const all = path; path = null; cv.style.cursor = '';
  wakeAudio(); all.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
  const f = all.filter(p => e.timeStamp - p.t < 220), a = f[0], z = f[f.length - 1], up = a.y - z.y, ms = Math.max(16, z.t - a.t), v = up / ms;
  if (f.length < 2 || up < 30 || v < 0.22) return;
  const p = onLane(a.x, Math.max(a.y, innerHeight * 0.35)), q = onLane(z.x, clamp(z.y, innerHeight * 0.33, a.y - 8));
  let ang = p && q ? Math.atan2(q.x - p.x, Math.max(0.4, p.z - q.z)) : 0;
  // how far the middle of the flick bows away from a straight line sets the curve
  const len = Math.hypot(z.x - a.x, up); let bow = 0;
  for (const m of f) { const d = ((m.x - a.x) * up + (m.y - a.y) * (z.x - a.x)) / len; if (Math.abs(d) > Math.abs(bow)) bow = d; }
  bow = Math.abs(bow) / len < 0.07 ? 0 : bow / len;
  bowl(clamp(ang * 0.6 + bow * 0.4, -0.35, 0.35), clamp(8 + v * 4, 9, 16), clamp(spinOf() - bow * 3, -1, 1));
});
cv.addEventListener('pointercancel', () => { path = null; cv.style.cursor = ''; });
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.target.tagName === 'BUTTON' || state !== 'aim') return;
  const k = e.key, b = world.ball;
  if (e.target.id === 'spin' && k !== ' ') return;
  if (k === 'ArrowLeft') b.x = Math.max(-B.LANE + 0.42, b.x - 0.1); else if (k === 'ArrowRight') b.x = Math.min(B.LANE - 0.42, b.x + 0.1);
  else if (k === 'ArrowUp') angle = Math.min(0.3, angle + 0.01); else if (k === 'ArrowDown') angle = Math.max(-0.3, angle - 0.01);
  else if (k === 'a' || k === 'd') { $('spin').value = +$('spin').value + (k === 'a' ? -5 : 5); showSpin(); }
  else if (k === ' ') bowl(angle, 12, spinOf()); else return;
  e.preventDefault();
});
const showSpin = () => {
  const s = $('spin'), v = +s.value; if (Math.abs(v) < 8 && v) s.value = 0;     // a small notch at the middle
  const n = +s.value; s.setAttribute('aria-valuetext', n ? `${Math.abs(n)}% ${n < 0 ? 'left' : 'right'}` : 'none');
  s.style.setProperty('--a', Math.min(50, 50 + n / 2) + '%'); s.style.setProperty('--b', Math.max(50, 50 + n / 2) + '%');
};
$('spin').addEventListener('input', showSpin); $('spin').addEventListener('pointerup', () => $('spin').blur());
let showArrow = true; try { showArrow = localStorage.getItem('bobaBowlingArrow') !== '0'; } catch {}
const labelArrow = () => { $('arrow').textContent = showArrow ? 'Hide spin' : 'Show spin'; };
$('arrow').onclick = () => { showArrow = !showArrow; labelArrow(); try { localStorage.setItem('bobaBowlingArrow', showArrow ? '1' : '0'); } catch {} };
labelArrow();
const showMute = () => $('mute').setAttribute('aria-pressed', muted);
$('mute').onclick = () => { muted = !muted; showMute(); wakeAudio(); try { localStorage.setItem('bobaBowlingMuted', muted ? '1' : '0'); } catch {} };
$('help').onclick = () => $('how').showModal(); $('ok').onclick = () => $('how').close();
$('again').onclick = () => { $('end').close(); newGame(); };
$('end').addEventListener('close', () => { if (state === 'over') newGame(); });
showMute();

// ---------- frame loop ----------
let sharp = 2;                         // drops on phones that can't keep up
function resize() {
  const w = innerWidth, h = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio || 1, sharp)); gl.setSize(w, h, false);
  cam.aspect = w / h; cam.fov = Math.max(44, 2 * Math.atan(0.25 / cam.aspect) * 180 / Math.PI); aimCam(); placeFinger();
  // fit the sign and the drink's name between the scorecard and the cups
  const keep = camZ; camZ = 0; aimCam();
  const wallY = py => { const v = new T.Vector3(0, 1 - py / h * 2, 0.5).unproject(cam).sub(cam.position); return cam.position.y + v.y / v.z * (B.WALL - 0.45 - cam.position.z); };
  const cupsAt = (1 - new T.Vector3(0, B.H + 0.22, B.HEAD - 2.61).project(cam).y) / 2 * h, hi = wallY($('card').getBoundingClientRect().bottom + 8), lo = wallY(cupsAt - 5), all = hi - lo;
  const nameH = Math.min(1.9, all * 0.4), R = Math.min(2, (all - nameH) * 0.47), gap = Math.max(0, all - nameH - 2 * R) / 3;
  nameSign.scale.setScalar(nameH); nameSign.position.y = lo + gap + nameH / 2;
  sign.scale.setScalar(R / 2); signBack.scale.setScalar(R / 2); sign.position.y = lo + 2 * gap + nameH + R; signBack.position.y = sign.position.y - 0.08;
  camZ = keep; aimCam();
}
function aimCam() { cam.position.set(0, 5.2 - camZ * 0.12, 8.5 - camZ); cam.lookAt(0, 0.6 + camZ * 0.14, -6 - camZ * 0.68); const w = innerWidth, h = innerHeight, drop = clamp((840 - h) * 0.12, 0, 34); cam.setViewOffset(w, h, 0, -drop, w, h); cam.updateMatrixWorld(); }   // short screens slide the scene down a little
function placeFinger() { $('finger').style.cssText = `left:50%;top:${ballY() - 10}px`; }
const Y = new T.Vector3(0, 1, 0), up3 = new T.Vector3(), vel = new T.Vector3(), size3 = new T.Vector3(), at3 = new T.Vector3(), ax = new T.Vector3(), q1 = new T.Quaternion(), M = new T.Matrix4(), ease = t => t * t * (3 - 2 * t);
let last = 0, acc = 0, slow = 0;
function update(dt) {
  clock += dt;
  if (state === 'roll' || state === 'over' || (state === 'clear' && clock < 0.9)) {
    acc += dt; while (acc > 1 / 120) { B.step(world, 1 / 120); acc -= 1 / 120; }
    for (const h of world.hits.splice(0)) { if (h.gutter) tone(110, 0, 0.25, 0.3, 'sine', 0.6); else clack(h.force); }
  }
  for (const c of world.cups) if (c.down && !c.gone) pour(c, dt);
  moveBits(dt);
  if (state === 'roll') { if (B.settled(world)) reachedEnd += dt; if (reachedEnd > 0.25) finish(); }
  if (state === 'clear' && clock > 0.9) {
    // lift what still stands, sweep the rest away, then set down again or drop a full rack
    const t = clock - 0.9; lift = fresh ? 0 : 1.7 * ease(clamp(t / 0.35, 0, 1));
    const s = clamp((t - 0.35) / 0.65, 0, 1), z = lerp(B.HEAD + 1.3, B.WALL + 0.2, ease(s));
    sweeper.visible = true; sweeper.position.set(0, s > 0 ? 0.34 : lerp(5, 0.34, ease(clamp(t / 0.35, 0, 1))), z);
    if (s > 0) {
      for (const c of world.cups) if (!c.gone && (c.down || fresh) && c.z > z - 0.3) { c.z = z - 0.3; if (c.z < B.PIT) c.y -= 9 * dt; }
      wipe(z); for (const b of blobs) if (b.visible && b.position.z > z - 0.35) b.position.z = z - 0.35;
      for (const p of bits) if (p.z > z - 0.15 && p.z < B.HEAD + 2) { p.z = z - 0.15; }
    }
    if (s === 1) { sweeper.visible = false; setCups(fresh ? B.SPOTS.map(() => true) : up); lift = fresh ? 5 : 1.7; state = 'drop'; clock = 0; }
  }
  if (state === 'drop') { const from = up.every(Boolean) ? 5 : 1.7, t = clamp(clock / 0.45, 0, 1); lift = from * (1 - t * t); if (t === 1) { lift = 0; ready2aim(); tone(180, 0, 0.12, 0.2, 'triangle', 0.7); } }

  const b = world.ball, rolling = b.live && !b.past, follow = state === 'roll' || state === 'over' || (state === 'clear' && clock < 0.9);
  camZ = lerp(camZ, follow ? clamp(-b.z * 0.84, 0, 6.6 - FAR) : 0, 1 - Math.exp(-dt * (follow ? 5 : 3.2))); aimCam();
  if (rollGain) rollGain.gain.setTargetAtTime(rolling && !muted ? 0.5 : 0, ac.currentTime, 0.04);
  ball.visible = state === 'aim' || (b.live && b.y > -1); ball.position.set(b.x, b.y, b.z);
  if (b.live) { const v = Math.hypot(b.vx, b.vz); if (v > 0.01) ball.quaternion.premultiply(q1.setFromAxisAngle(ax.set(b.vz / v, 0, -b.vx / v), v / B.BALL * dt)).premultiply(q1.setFromAxisAngle(ax.set(b.vx / (v || 1), 0, b.vz / (v || 1)), b.spin * 9 * dt)); }
  aim.visible = state === 'aim' && showArrow; aim.position.x = b.x; aim.rotation.y = -angle;
  if (aim.visible) bendAim(spinOf(), b.x);
  world.cups.forEach((c, i) => {
    const g = cups[i]; g.visible = !c.gone && c.y > -1; if (c.gone) return;
    const s = Math.sin(c.tilt), k = Math.cos(c.tilt), low = Math.max(0, B.RB * s, B.RT * s - B.H * k);
    g.position.set(c.x, c.y + low + (c.down ? 0 : lift), c.z);
    g.quaternion.setFromAxisAngle(ax.set(Math.sin(c.a), 0, -Math.cos(c.a)), c.tilt).multiply(q1.setFromAxisAngle(Y, g.yaw + c.roll));
    if (c.down) { g.axis.copy(Y).applyQuaternion(g.quaternion); g.drink.visible = g.left > 0.02; if (g.drink.visible) { up3.copy(Y).applyQuaternion(q1.copy(g.quaternion).invert()); level(g.drink.geometry, g.left, up3.x, up3.y, up3.z); } }
  });
  let np = 0, nd = 0;
  for (const p of bits) { const v = p.drop ? Math.min(1.6, Math.hypot(p.vx, p.vy, p.vz) * 0.22) : 0;   // drops stretch as they fly
    M.compose(at3.set(p.x, p.y, p.z), v > 0.1 ? q1.setFromUnitVectors(Y, vel.set(p.vx, p.vy, p.vz).normalize()) : q1.identity(), size3.set(p.size * (1 - v * 0.25), p.size * (1 + v * 1.3), p.size * (1 - v * 0.25))); if (p.drop) drops.setMatrixAt(nd++, M); else spill.setMatrixAt(np++, M); }
  reflect();
  spill.count = np; drops.count = nd; spill.instanceMatrix.needsUpdate = drops.instanceMatrix.needsUpdate = true;
  for (let i = flies.length - 1; i >= 0; i--) {
    const g = flies[i], u = g.userData; u.t += dt; if (u.t < 0) continue; g.visible = true;
    g.position.x += (u.vx + Math.sin(u.t * 3 + u.p)) * dt; g.position.y += u.vy * dt; g.position.z += u.vz * dt;
    const flap = Math.sin(u.t * 17 + u.p) * 0.95; g.children[0].rotation.y = flap; g.children[1].rotation.y = -flap; g.rotation.z = Math.sin(u.t * 2 + u.p) * 0.3;
    if (u.t > 3.4) { scene.remove(g); g.children.forEach(m => m.geometry.dispose()); flies.splice(i, 1); }
  }
}
function loop(now) { if (!window.bobaTest) { const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  slow = clamp(slow + (dt > 0.036 ? 1 : -1), 0, 60); if (slow === 60 && sharp > 1) { sharp = sharp > 1.5 ? 1.5 : 1; slow = 0; resize(); }
  update(dt); gl.render(scene, cam); } requestAnimationFrame(loop); }
function start(saved) {
  deal(saved?.drinks);
  if (saved && Array.isArray(saved.rolls) && !B.score(saved.rolls).over) { rolls = saved.rolls; setCups(saved.up); $('spin').value = saved.spin || 0; }
  else setCups(up);
  readRival(); showSpin(); drawCard(); setHint(!rolls.length); resize(); addEventListener('resize', resize); requestAnimationFrame(loop);
  window.bobaGame = { serve: names => { deal(names); setCups(up); }, lineup: () => drinks.map(d => d.name), closest: () => Math.min(...drinks.flatMap((a, i) => drinks.slice(i + 1).map(b => apart(a, b)))), update, draw: () => gl.render(scene, cam), bowl, get: () => ({ state, rolls, x: world.ball.x, up }), place: x => { world.ball.x = x; }, set: r => { rolls = r; drawCard(); } };
}
const hot = window.claude?.hot;
hot?.snapshot(() => ({ rolls, drinks: drinks.map(d => d.name), spin: $('spin').value, up: state === 'aim' || state === 'roll' ? up : fresh ? B.SPOTS.map(() => true) : up }));
if (hot?.ready) hot.ready(start); else start(hot?.data);
}
}
