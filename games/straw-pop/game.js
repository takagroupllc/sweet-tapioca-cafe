const $ = i => document.getElementById(i), cv = $('c'), bg = $('b'), T = window.THREE, TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), ease = k => 1 - (1 - k) ** 3;

/* ---- Tuning: change these to make the game easier or harder (1 = the radius of the cup) ---- */
const TUNE = {
  swing: 1.25,      // how far the straw swings
  slow: 2.4,        // seconds per swing while the player warms up
  slowUntil: 5,     // points at which the warm up ends
  fast: 1.4,        // seconds per swing after that
  perfect: .13,     // how close to dead center counts as Perfect
  ringStart: .74,   // size of the circle at 0 points, the same in every game
  ringEnd: .36,     // size it has slowly shrunk to just before it starts moving
  wildAt: 30,       // points at which the circle starts moving and changing size
  wildFull: 110,    // points at which that is at its hardest
  small: [.25, .33], big: [.42, .6]   // sizes it switches between after that
};
// drink colours from the cafe menu, from the surface down
const DRINKS = ['#f3e2c8 #d9b48a #c49a6c', '#cdb0ec #a47ad8 #7d4fbd', '#fff1f1 #fbb9c2 #f08a9b', '#8fb84a #a9c96b #f07ab5 #d92b86', '#fbd9ae #f29a4b #d9692b',
  '#ffe04a #ffc21f #ff9d1c', '#ead0a9 #b87d47 #7b4a26', '#ffe37a #f77fb4 #d92b86', '#7fa83f #a9c96b #d3dfb0', '#ffc2a8 #ff8f7d #ef5a63'].map(s => s.split(' '));

let state = 'title', score = 0, cups = 0, streak = 0, best = 0, sound = true;
let ph = 0, t = 0, time = 0, sx = 0, off = 0, dist = 0, drink = 0, last = 0, enter = 1, failKind = 'bent', told = false;
try { best = +localStorage.getItem('strawpop.best') || 0; sound = localStorage.getItem('strawpop.sound') !== '0'; } catch {}

/* ---- Rules ---- */
const period = () => score < TUNE.slowUntil ? TUNE.slow : TUNE.fast;
// a cup's own circle: fixed size and centered at first, then roaming and changing size
function newTarget(points, n) {
  if (points < TUNE.wildAt) return { r0: TUNE.ringStart - (TUNE.ringStart - TUNE.ringEnd) * points / (TUNE.wildAt - 1), wild: 0 };
  const k = Math.min(1, (points - TUNE.wildAt) / (TUNE.wildFull - TUNE.wildAt)), s = n % 2 ? TUNE.small : TUNE.big;
  return { r0: rnd(s[0], s[1] - .1 * k), wild: 1, speed: .9 + .8 * k, reach: .6 + .4 * k, a: rnd(0, TAU), b: rnd(0, TAU) };
}
function circle(c, tm) {
  if (!c.wild) return { x: 0, z: 0, r: c.r0 };
  const room = (.9 - c.r0 * 1.15) * .87 * c.reach;      // never leaves the seal
  return { x: room * Math.sin(tm * c.speed * 1.5 + c.a), z: room * .55 * Math.sin(tm * c.speed * 2.1 + c.b), r: c.r0 * (1 + .15 * Math.sin(tm * 2.1 + c.b)) };
}
// x: where the straw lands from the middle of the cup, c: the circle at that moment
function judge(x, c) { const d = Math.abs(x - c.x); return d <= TUNE.perfect ? 'perfect' : d <= c.r ? 'nice' : Math.abs(x) <= .95 ? 'bent' : 'off'; }

/* ---- Sound ---- */
let ac;
function tone(f, f2, len, type = 'sine', vol = .25, wait = 0) {
  if (!sound || !ac) return; const s = ac.currentTime + wait, o = ac.createOscillator(), v = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f2, s + len);
  v.gain.setValueAtTime(vol, s); v.gain.exponentialRampToValueAtTime(.001, s + len);
  o.connect(v).connect(ac.destination); o.start(s); o.stop(s + len);
}
function wake() { try { ac = ac || new (window.AudioContext || webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch {} }
const buzz = p => { try { sound && navigator.vibrate?.(p); } catch {} };
function drawMute() {
  $('mute').setAttribute('aria-pressed', sound);
  $('mute').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>' + (sound ? '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.2a8.2 8.2 0 0 1 0 11.6"/>' : '<path d="M16 9.5l5 5m0-5l-5 5"/>') + '</svg>';
}
drawMute();
$('mute').onclick = () => { sound = !sound; drawMute(); wake(); try { localStorage.setItem('strawpop.sound', sound ? 1 : 0); } catch {} };

/* ---- Words on screen ---- */
function say(s, big) { const m = $('msg'); m.textContent = s; m.className = big ? 'big' : ''; if (big) bump(m); }
const bump = el => { if (!calm) el.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], 250); };
function show() {
  $('title').hidden = state !== 'title'; $('score').hidden = state === 'title'; $('best').hidden = state === 'title' || !best;
  $('score').textContent = score; $('bestn').textContent = best;
  $('go').hidden = !(state === 'title' || state === 'over'); $('go').textContent = state === 'over' ? 'Play again' : 'Play';
}

/* ---- 3D scene. 1 unit = the radius of the cup, the counter is y = 0 ---- */
const NAVY = 0x0e265a, SKY = 0x29abe2, CH = 2.2, RB = .74, HOVER = .62, DEEP_IN = 1.5, SR = .125, WALL = -1.7, TOP = CH + .015;
let gl;
try { gl = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch (e) { document.body.insertAdjacentHTML('beforeend', '<p id="fail">This browser can’t draw 3D graphics, so the game won’t run here. Try opening it in Safari or Chrome.</p>'); $('go').hidden = true; throw e; }
gl.outputEncoding = T.sRGBEncoding;
/* To stay smooth on phones, everything that holds still is drawn once and kept as a picture:
   the room goes on its own canvas behind the game, and each drink becomes one picture of a cup.
   Only the seal, the straw and the loose bits are drawn again every frame. */
const scene = new T.Scene(), room = new T.Scene(), studio = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 60);
const lin = c => new T.Color(c).convertSRGBToLinear();
room.background = lin(0x0f86c9);
{ // a small studio with soft boxes, which the glossy things reflect
  const boxes = new T.Scene(), box = (w, h, d, x, y, z, c, k = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: lin(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); boxes.add(m); };
  box(30, 16, 30, 0, 5, 0, 0xa9cfe4, .6); box(30, .2, 30, 0, -2.8, 0, 0x3aa5da, .5);
  box(2.4, 9, .1, -8, 5, 9, 0xffffff, 20); box(1.2, 7, .1, 9, 5, 8, 0xffffff, 12); box(7, .1, 5, 0, 11, 2, 0xffffff, 14);
  const gen = new T.PMREMGenerator(gl); room.environment = studio.environment = gen.fromScene(boxes, .02).texture; gen.dispose();
}
for (const [to, k] of [[room, 1], [studio, 1], [scene, 1.75]]) { // the moving parts have no reflections, so they get more light
  const sun = new T.DirectionalLight(0xfff6ea, .5 * (k > 1 ? 1.1 : 1)); sun.position.set(-4, 8, 6); to.add(new T.HemisphereLight(0xffffff, 0x9cc9e4, .42 * k), sun);
}

const tex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = new T.CanvasTexture(c); x.encoding = T.sRGBEncoding; x.anisotropy = 8;
  x.redraw = () => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); draw(g, w, h, x.pic); x.needsUpdate = true; }; x.redraw(); return x;
};
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color: lin(color), roughness: .35, metalness: 0, envMapIntensity: .45, ...o });
const shiny = (color, o = {}) => new T.MeshPhongMaterial({ color: lin(color), specular: 0x666666, shininess: 70, ...o });
const flat = o => new T.MeshBasicMaterial(o);
const add = (to, geo, m, x = 0, y = 0, z = 0, order = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.renderOrder = order; to.add(o); return o; };
const lay = g => g.rotateX(-Math.PI / 2);
const blob = tex(128, 128, (g, w) => { const k = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2); k.addColorStop(0, 'rgba(6,18,58,.85)'); k.addColorStop(.55, 'rgba(6,18,58,.5)'); k.addColorStop(1, 'rgba(6,18,58,0)'); g.fillStyle = k; g.fillRect(0, 0, w, w); });

// a plain white tile wall, and the counter
const tileTex = tex(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.fillStyle = '#dce6ec'; g.fillRect(0, 0, w, 5); g.fillRect(0, 0, 5, w); });
tileTex.wrapS = tileTex.wrapT = T.RepeatWrapping; tileTex.repeat.set(60, 40); tileTex.offset.x = .5;
add(room, new T.PlaneGeometry(54, 36), flat({ map: tileTex }), 0, 18, WALL - .3);
const counterTex = tex(8, 512, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); for (const [a, c] of [[0, 'rgba(41,171,226,.86)'], [.32, 'rgba(32,155,214,.8)'], [.55, 'rgba(8,125,199,.97)'], [.75, 'rgba(0,113,188,1)'], [1, 'rgba(0,100,172,1)']]) k.addColorStop(a, c); g.fillStyle = k; g.fillRect(0, 0, w, h); });
add(room, lay(new T.PlaneGeometry(60, 6)), flat({ map: counterTex, transparent: true, depthWrite: false }), 0, 0, WALL + 3, -5);
add(room, new T.PlaneGeometry(60, 12), flat({ color: lin(0x1b93d2) }), 0, -6, WALL - .02);
add(room, new T.BoxGeometry(60, .16, .1), mat(NAVY, { roughness: .25 }), 0, .08, WALL);

const disc = (r, rings, seg) => lay(new T.RingGeometry(.001, r, seg, rings));
const filmMat = shiny(0xbfe1f3, { specular: 0x222222, shininess: 40 });
const ringMat = flat({ color: lin(NAVY) }), padMat = flat({ color: 0xffffff, transparent: true, opacity: .8 });
const flyTex = tex(430, 296, (g, w, h, pic) => { if (pic) g.drawImage(pic, 0, 0, w, h); });
const printMat = flat({ map: flyTex, transparent: true });
const aimMat = flat({ map: blob, transparent: true, opacity: .75, depthWrite: false });
const filmGeo = disc(.99, 1, 48), ringGeo = lay(new T.RingGeometry(.9, 1, 72, 2)), padGeo = disc(.92, 1, 48), printGeo = lay(new T.PlaneGeometry(1.36, .94));

const wallAt = y => RB + (1 - RB) * y / CH, LV = 1.78;      // cup radius at height y, height of the drink
const lathe = (k, y0, y1, seg = 48) => new T.LatheGeometry([new T.Vector2(wallAt(y0) * k, y0), new T.Vector2(wallAt(y1) * k, y1)], seg);
const shellGeo = lathe(1, 0, CH), liquidGeo = lathe(.945, .04, LV), surfGeo = lay(new T.CircleGeometry(wallAt(LV) * .945, 48));
const logoTex = tex(840, 840, (g, w, h, pic) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 6, 0, 7); g.fill(); if (pic) { g.save(); g.clip(); g.drawImage(pic, w * .015, w * .015, w * .97, w * .97); g.restore(); } });
const stickerGeo = (() => { // the round sticker, wrapped around the front of the cup
  const q = .64, y0 = 1.02, n = 28, g = new T.PlaneGeometry(1, 1, n, 6), p = g.attributes.position, uv = g.attributes.uv, nn = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2 * q, y = y0 + p.getY(i) * 2 * q, r = wallAt(y) * 1.008, f = a / r; p.setXYZ(i, Math.sin(f) * r, y, Math.cos(f) * r); nn.setXYZ(i, Math.sin(f), .1, Math.cos(f)); uv.setXY(i, a / (2 * q) + .5, (y - y0) / (2 * q) + .5); }
  return g;
})();
const liquidMat = DRINKS.map(d => { const m = mat(0xffffff, { roughness: .4, envMapIntensity: .12, emissive: lin(0x9a9a9a), map: tex(8, 256, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); d.forEach((c, i) => k.addColorStop(i / (d.length - 1) * .92, c)); g.fillStyle = k; g.fillRect(0, 0, w, h); }) }); m.emissiveMap = m.map; return m; });
const surfMat = DRINKS.map(d => mat(d[0], { roughness: .2, envMapIntensity: .14 }));
const backMat = mat(0xeaf7fd, { transparent: true, opacity: .22, side: T.BackSide, depthWrite: false, roughness: .1 });
const shellMat = new T.MeshPhysicalMaterial({ color: lin(0xf4fbff), transparent: true, opacity: .07, depthWrite: false, roughness: .06, clearcoat: 1, envMapIntensity: .9 });
const stickMat = mat(0xffffff, { map: logoTex, transparent: true, roughness: .55, envMapIntensity: .3 });
const pearlMat = new T.MeshPhysicalMaterial({ color: lin(0x2e140a), roughness: .3, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .55 });
const pearlGeo = new T.SphereGeometry(.115, 14, 10), white = mat(0xc9dfeb, { roughness: .25, envMapIntensity: .28 });
const heap = []; [[.13, 17], [.33, 17], [.53, 13], [.72, 7]].forEach(([y, n], k) => { for (let i = 0; i < n; i++) { const a = (i + k * .5 + Math.sin(i * 5 + k) * .12) / n * TAU, h = y + Math.sin(i * 4 + k * 2) * .035, q = wallAt(h) - .128; heap.push([Math.sin(a) * q, h, Math.cos(a) * q]); } });

/* Straws: a real hollow tube whose shape is worked out here, so it can lean, wobble and buckle. */
const ROWS = 24, SEG = 16;
const strawTex = tex(128, 256, (g, w, h) => { g.fillStyle = '#0e265a'; g.fillRect(0, 0, w, h); g.fillStyle = '#29abe2'; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(0, i * h + h); g.lineTo(w, i * h); g.lineTo(w, i * h + h * .42); g.lineTo(0, i * h + h * 1.42); g.fill(); } });
strawTex.wrapS = strawTex.wrapT = T.RepeatWrapping; strawTex.repeat.set(1, 4.6);
const strawMat = shiny(0xffffff, { map: strawTex }), strawIn = flat({ color: lin(0x0a1c48), side: T.BackSide });
let L = 2.5;
function makeStraw() {
  const g = new T.Group(), geo = new T.CylinderGeometry(SR, SR, 1, SEG, ROWS, true);
  g.geo = geo; const o = add(g, geo, strawMat), i = add(g, geo, strawIn); o.frustumCulled = i.frustumCulled = false; scene.add(g); shape(g, 0, 0); return g;
}
// low: lean of the part below the kink, kink: how sharply it folds
function shape(g, low, kink, at = .62) {
  const p = g.geo.attributes.position, N = SEG + 1; let cx = 0, cy = 0;
  for (let j = ROWS; j >= 0; j--) { // rows run top to bottom, so start at the tip
    const u = 1 - j / ROWS, y = u * L, s = clamp((y - at + .12) / .24, 0, 1), a = low + kink * s * s * (3 - 2 * s), pinch = kink ? 1 - .6 * Math.min(1, Math.abs(kink)) * Math.exp(-(((y - at) / .1) ** 2)) : 1;
    if (u > 0) { cx += Math.sin(a) * L / ROWS; cy += Math.cos(a) * L / ROWS; }
    for (let i = 0; i < N; i++) {
      const f = i / SEG * TAU, x = Math.sin(f) * SR * pinch, z = Math.cos(f) * SR * (2 - pinch), cut = j === ROWS ? .17 * (1 - Math.cos(f)) : j === ROWS - 1 ? Math.max(0, .17 * (1 - Math.cos(f)) - L / ROWS) : 0;
      const c2 = j >= ROWS - 5 ? Math.max(0, .17 * (1 - Math.cos(f)) - u * L) : cut;
      p.setXYZ(j * N + i, cx + x * Math.cos(a) + Math.sin(a) * c2, cy - x * Math.sin(a) + Math.cos(a) * c2, z);
    }
  }
  p.needsUpdate = true; g.geo.computeVertexNormals();
  const n = g.geo.attributes.normal; for (let j = 0; j <= ROWS; j++) { const a = j * N, b = a + SEG, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } // hide the seam
  g.bent = low || kink;
}

/* The cup that gets photographed, once for every drink */
const model = {}; {
  const boba = new T.InstancedMesh(pearlGeo, pearlMat, heap.length), m = new T.Matrix4(); heap.forEach((p, i) => boba.setMatrixAt(i, m.makeTranslation(...p))); studio.add(boba);
  add(studio, lay(new T.PlaneGeometry(2.9, 2.3)), flat({ map: blob, transparent: true, opacity: .6, depthWrite: false }), .1, .004, 0, -2);
  add(studio, new T.CylinderGeometry(RB, RB * .97, .05, 40), mat(0xd8eef9), 0, .025);
  model.surf = add(studio, surfGeo, surfMat[0], 0, LV);
  add(studio, shellGeo, backMat, 0, 0, 0, 1); model.liquid = add(studio, liquidGeo, liquidMat[0], 0, 0, 0, 2); add(studio, shellGeo, shellMat, 0, 0, 0, 3); add(studio, stickerGeo, stickMat, 0, 0, 0, 4);
  add(studio, lay(new T.TorusGeometry(1, .055, 14, 64)), white, 0, CH - .01);
}
const photos = DRINKS.map(() => { const x = new T.CanvasTexture(document.createElement('canvas')); x.encoding = T.sRGBEncoding; x.generateMipmaps = false; x.minFilter = T.LinearFilter; return x; });
const cardGeo = new T.PlaneGeometry(1, 1), maskGeo = new T.LatheGeometry([new T.Vector2(RB, 0), new T.Vector2(1, CH - .06), new T.Vector2(1.05, CH - .02), new T.Vector2(1, CH + .01), new T.Vector2(.95, CH + .005)], 40), maskMat = flat({ colorWrite: false });
const cardMat = photos.map(map => flat({ map, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor }));

/* Cups in play: a picture of the cup, an invisible shape that hides what is behind it, and a real seal. Two take turns. */
const flapGeo = (() => { const v = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, w = .36, r = SR * 1.12, R = SR * 1.85; v.push(Math.cos(a - w) * r, 0, Math.sin(a - w) * r, Math.cos(a) * R, .1 + .03 * (i % 3), Math.sin(a) * R, Math.cos(a + w) * r, 0, Math.sin(a + w) * r); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; })();
const flapMat = shiny(0xffffff, { side: T.DoubleSide });
function makeCup() {
  const g = new T.Group(); g.card = add(g, cardGeo, cardMat[0], 0, 0, 0, -10); add(g, maskGeo, maskMat, 0, 0, 0, -9);
  g.film = new T.Group(); g.film.position.y = TOP; g.add(g.film);
  add(g.film, filmGeo, filmMat); g.pad = add(g.film, padGeo, padMat, 0, .004, 0, 5); g.ring = add(g.film, ringGeo, ringMat, 0, .008, 0, 6); g.print = add(g.film, printGeo, printMat, 0, .01, 0, 7);
  g.hole = new T.Group(); add(g.hole, lay(new T.CircleGeometry(SR * 1.25, 24)), flat({ color: lin(0x14203f) }), 0, .014); add(g.hole, flapGeo, flapMat, 0, .014); g.film.add(g.hole);
  scene.add(g); g.straw = makeStraw(); return g;
}
let now = makeCup(), old = makeCup(); old.visible = old.straw.visible = false;
const aimDot = add(scene, disc(.2, 1, 24), aimMat, 0, TOP + .016, 0, 8);
function dress(g, k, c) { g.card.material = cardMat[k]; g.c = c; g.tm = 0; g.at = null; g.hole.visible = false; g.visible = g.straw.visible = true; if (g.straw.bent) shape(g.straw, 0, 0); }
function place(g, x) { // put a cup, its circle and (if punched) its straw at x
  g.position.x = x; const c = g.o = circle(g.c, g.tm);
  g.ring.position.x = g.pad.position.x = g.print.position.x = c.x; g.ring.position.z = g.pad.position.z = g.print.position.z = c.z;
  g.ring.scale.set(c.r, 1, c.r); g.pad.scale.copy(g.ring.scale); const w = c.r * 1.05; g.print.scale.set(w, 1, w);
  if (g.at) { g.hole.position.set(g.at.x, 0, g.at.z); g.hole.visible = true; g.straw.rotation.set(0, 0, 0); g.straw.position.set(x + g.at.x, TOP - DEEP_IN * (g.at.k ?? 1), g.at.z); }
}

/* Loose bits: pearls, drops of the drink, and the logo butterfly */
const MAX = 40, bits = [], loose = new T.InstancedMesh(pearlGeo, shiny(0x3a1b0f, { specular: 0xbbbbbb, shininess: 60 }), MAX), dropMat = shiny(0xffffff), wet = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), dropMat, MAX);
loose.frustumCulled = wet.frustumCulled = false; scene.add(loose, wet);
const M = new T.Matrix4(), flies = [];
function burst(x, y, z, n) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(.7, 2.2); bits.push({ x, y, z, vx: Math.cos(a) * v, vy: rnd(1.8, 4.6), vz: Math.sin(a) * v, r: rnd(.022, .062), t: 0 }); } }
const flyMat = flat({ map: flyTex, transparent: true, side: T.DoubleSide, depthWrite: false });
const wing = d => { const g = new T.PlaneGeometry(.5, .69).translate(d * .25, 0, 0), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, uv.getX(k) * .5 + (d > 0 ? .5 : 0)); return g; }, wings = [wing(-1), wing(1)];
const spare = [0, 1].map(() => { const g = new T.Group(); wings.forEach(w => add(g, w, flyMat, 0, 0, 0, 12)); g.visible = false; g.data = { t: 9 }; scene.add(g); return g; });
function release(x, z, dir) { const g = spare.find(f => !f.visible) || spare[0]; if (!flies.includes(g)) flies.push(g); g.visible = true; g.data = { x, z, dir, t: 0 }; }
function moveBits(dt) {
  let a = 0, b = 0;
  for (const p of bits) {
    p.t += dt; if (p.t < 0) continue; p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.pearl) { const seal = Math.hypot(p.x - now.position.x, p.z) < 1 && p.y > TOP - .3 && state === 'stuck', f = seal ? TOP + .115 : .115; if (p.y < f && p.vy < 0) { p.y = f; p.vy *= -.5; p.vx *= .8; p.vz *= .8; if (p.t > .3 && Math.abs(p.vy) > .8) tone(rnd(420, 700), 300, .05, 'sine', .04); } if (p.z < WALL + .15) { p.z = WALL + .15; p.vz *= -.5; } }
    else if (p.y < 0) p.r = 0;
    const s = p.pearl ? Math.min(1, (1.9 - p.t) * 5) : p.r; if (s <= 0) { p.dead = 1; continue; }
    M.makeScale(s, s, s).setPosition(p.x, p.y, p.z); if (p.pearl) { if (a < MAX) loose.setMatrixAt(a++, M); } else if (b < MAX) wet.setMatrixAt(b++, M);
  }
  if (loose.count = a) loose.instanceMatrix.needsUpdate = true;
  if (wet.count = b) wet.instanceMatrix.needsUpdate = true;
  loose.visible = a > 0; wet.visible = b > 0;
  for (let i = bits.length; i--;) if (bits[i].dead) bits.splice(i, 1);
  for (const g of flies) { // spiral up out of the cup and past the camera
    const d = g.data; d.t += dt; const k = d.t / 1.12, q = d.t * 4; g.position.set(d.x + d.dir * (Math.sin(q) * .75 + k * .7), TOP + .3 + k * 3.4, d.z + .5 + k * 3 + (1 - Math.cos(q)) * .3);
    g.rotation.set(-.35, d.dir * Math.cos(q) * .6, -d.dir * Math.cos(q) * .35); g.scale.setScalar(.5 + .6 * Math.min(1, k * 4)); const f = calm ? .3 : .15 + Math.abs(Math.sin(d.t * 15)) * .8; g.children[0].rotation.y = f; g.children[1].rotation.y = -f;
  }
  for (let i = flies.length; i--;) if (flies[i].data.t > 1.12) { flies[i].visible = false; flies.splice(i, 1); }
}

for (const [src, tx] of [['logo.png', logoTex], ['butterfly.png', flyTex]]) { const i = new Image(); i.onload = () => { tx.pic = i; tx.redraw(); picture(); }; i.src = src; }

/* ---- Fit to the screen: cup radius in pixels, and where the seal sits ---- */
let W, H, far, radius, ratio = Math.min(devicePixelRatio || 1, 2); const PITCH = .44, eye = new T.Vector3(), ahead = new T.Vector3();
const ray = (x, y) => eye.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).sub(cam.position);
function size() {
  W = innerWidth; H = innerHeight;
  const R = radius = Math.min(W * .27, H * .128), Y = H - Math.max(150, H * .19) - 2.15 * R, d = H / (2 * R * Math.tan(Math.PI / 12));
  cam.aspect = W / H; cam.setViewOffset(W, H, 0, H / 2 - Y, W, H); cam.position.set(0, CH + Math.sin(PITCH) * d, Math.cos(PITCH) * d); cam.lookAt(0, CH, 0); cam.updateMatrixWorld();   // the camera never moves after this
  L = clamp((Y - (H > 600 ? 92 : 74)) / R / .95 - HOVER, 1.75, 2.6); far = W / R / 2 + 1.7;
  for (const g of [now, old]) shape(g.straw, 0, 0);
  picture();
}
// takes the pictures: the room, then every drink, at the exact size they are shown
function picture() {
  const q = Math.min(devicePixelRatio || 1, 2); gl.setPixelRatio(q); gl.setSize(W, H, false);
  gl.render(room, cam); bg.width = cv.width; bg.height = cv.height; bg.getContext('2d').drawImage(cv, 0, 0);
  const v = new T.Vector3(0, CH, 0).project(cam), px = (v.x + 1) / 2 * cv.width, py = (1 - v.y) / 2 * cv.height, u = radius * q;
  const x0 = Math.max(0, Math.floor(px - 1.6 * u)), x1 = Math.min(cv.width, Math.ceil(px + 1.75 * u)), y0 = Math.max(0, Math.floor(py - .6 * u)), y1 = Math.min(cv.height, Math.ceil(py + 3.1 * u));
  DRINKS.forEach((_, i) => {
    model.surf.material = surfMat[i]; model.liquid.material = liquidMat[i]; gl.render(studio, cam);
    const c = photos[i].image; c.width = x1 - x0; c.height = y1 - y0; c.getContext('2d').drawImage(cv, -x0, -y0); photos[i].needsUpdate = true; gl.initTexture(photos[i]);
  });
  // hang the pictures so that they land on the same pixels, at the depth of the seal
  cam.getWorldDirection(ahead); const depth = new T.Vector3(0, CH, 0).sub(cam.position).dot(ahead), at = (x, y) => { ray(x / q, y / q); return cam.position.clone().addScaledVector(eye, depth / eye.dot(ahead)); };
  const a = at(x0, y0), b = at(x1, y1), top = at(x1, y0);
  for (const g of [now, old]) { g.card.position.copy(a).add(b).multiplyScalar(.5); g.card.quaternion.copy(cam.quaternion); g.card.scale.set(top.distanceTo(a), top.distanceTo(b), 1); }
  if (ratio !== q) { gl.setPixelRatio(ratio); gl.setSize(W, H, false); }
  // draw one of everything now, so nothing has to be prepared in the middle of a game
  const hidden = []; scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } }); const n = [loose.count, wet.count]; loose.count = wet.count = 1; gl.render(scene, cam); [loose.count, wet.count] = n; hidden.forEach(o => o.visible = false);
}
addEventListener('resize', size); size();

/* ---- Flow: title, slide, swing, drop, stuck (celebrate), fail, over ---- */
function go(s) { state = s; t = 0; show(); }
function nextCup() {
  [now, old] = [old, now]; old.leave = old.position.x; drink = (drink + 1 + Math.floor(Math.random() * (DRINKS.length - 1))) % DRINKS.length;
  dress(now, drink, newTarget(score, cups)); enter = 0; go('slide');
}
function start() {
  score = cups = streak = 0; off = 0; told = false; ph = -Math.PI / 2; say('Tap to drop the straw'); nextCup();
}
function tap() {
  wake();
  if (state === 'title') start();
  else if (state === 'over') { if (t > .35) start(); }
  else if (state === 'swing') { off = sx; go('drop'); tone(500, 900, .07, 'triangle', .12); }
}
function land() {
  const c = now.o, v = judge(off, c); dist = Math.abs(off - c.x);
  if (v === 'perfect' || v === 'nice') {
    cups++; now.at = { x: off, z: c.z };
    if (v === 'perfect') {
      streak++; score += 1 + Math.min(streak, 4); say(streak > 1 ? 'Perfect x' + streak : 'Perfect!', 1); release(off, c.z, cups % 2 ? 1 : -1); buzz([12, 30, 12]);
      const n = 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(streak, 8) - 1] / 12); tone(523 * n, 523 * n, .3, 'triangle', .22, .03); tone(784 * n, 784 * n, .35, 'sine', .16, .09);
    } else { streak = 0; score++; say(dist < TUNE.perfect + .08 ? 'So close to perfect' : 'Popped it', 1); buzz(12); }
    tone(260, 70, .13, 'sine', .5); tone(1700, 240, .045, 'square', .09); tone(950, 420, .06, 'triangle', .2);
    dropMat.color.copy(lin(DRINKS[drink][1])); burst(off, TOP + .05, c.z, v === 'perfect' ? 10 : 5);
    for (let i = 0; i < (v === 'perfect' ? 4 : 1); i++) bits.push({ pearl: 1, x: off, y: TOP - DEEP_IN + L + .1, z: c.z, vx: rnd(-1.7, 1.7), vy: rnd(3, 5.4), vz: rnd(-.6, 2), t: -i * .05 });
    go('stuck'); bump($('score'));
  } else {
    buzz(90); tone(190, 60, .28, 'sawtooth', .16); tone(120, 45, .3, 'sine', .4);
    say(v === 'off' ? 'Missed the cup!' : dist - c.r < .07 ? 'So close!' : 'Bent straw!', 1); failKind = v; go('fail');
  }
}
function finish() { if (score > best) { if (best > 0) say('New best!', 1); best = score; try { localStorage.setItem('strawpop.best', best); } catch {} } go('over'); }

function step(dt) {
  t += dt; time += dt;
  if (state === 'swing' || state === 'slide') { ph += dt * TAU / period(); sx = Math.sin(ph) * TUNE.swing; now.tm += dt; }
  if (state === 'slide') { enter = Math.min(1, t / .42); if (enter === 1) { old.visible = old.straw.visible = false; go('swing'); if (score >= TUNE.wildAt && !told) { told = true; say('It’s moving now!', 1); } } }
  if (state === 'drop' && t >= .085) land();
  if (state === 'stuck' && t > .72) { if (cups > 2) say(''); nextCup(); }
  if (state === 'fail' && t > .6) finish();
}
function draw(dt) {
  const s = now.straw, failed = state === 'fail' || state === 'over', e = ease(enter), ft = state === 'over' ? t + .6 : t;
  const x = state === 'slide' ? (far + .5) * (1 - e) : 0; place(now, x);
  if (state === 'slide' && old.visible) { place(old, old.leave - e * (far + .6)); }
  if (state === 'stuck') {
    const k = Math.min(1, t / .07); now.at.k = k; now.hole.scale.set(1, .4 + .6 * k, 1);   // the seal is tight: it splits at once and the straw shoots through
  }
  if (state === 'slide' || state === 'swing' || state === 'drop') {
    // the straw trails behind its tip as it swings; the tip is what counts
    const k = state === 'drop' ? Math.min(1, t / .085) : 0, px = state === 'drop' ? off : sx, z = now.o.z;
    s.position.set(px, TOP + HOVER * (1 - k * k) + (state === 'slide' ? (1 - e) * 4.5 : 0), z); s.rotation.set(-.05 * (1 - k), time * .9, 0); s.rotation.order = 'XZY'; s.rotation.y = 0;
    s.rotation.z = (state === 'drop' ? s.lean : s.lean = Math.cos(ph) * .15) * (1 - k);
    aimDot.visible = Math.abs(px) < .93 && enter > .6; aimDot.position.set(px, TOP + .016, z); const w = 1.05 - .35 * k; aimDot.scale.set(w, 1, w);
  } else aimDot.visible = false;
  if (failed && failKind === 'bent') { // buckles against the seal
    const k = Math.min(1, ft / .13), w = calm ? 1 : 1 + Math.sin(ft * 24) * Math.exp(-ft * 6) * .4, d = off < now.o.x ? -1 : 1; if (ft < .9) shape(s, d * .5 * k * w, -d * 1.15 * k * w);
    s.rotation.set(0, 0, 0); s.position.set(off, TOP, now.o.z);
  } else if (failed) { // drops beside the cup and leans on it
    const d = off < 0 ? -1 : 1, k = Math.min(1, ft / .17), q = clamp((ft - .15) / .3, 0, 1), b = q * q * (1 + (calm ? 0 : .25 * Math.sin(ft * 20) * Math.exp(-ft * 5)));
    s.position.set(d * 1.36, TOP * (1 - k * k), now.o.z + .25 * k); s.rotation.set(0, 0, d * .115 * b);
  }
  moveBits(dt);
  gl.render(scene, cam);
}
// if the phone can't keep up, draw the moving parts a little less sharply
let slow = 0, seen = 0;
function pace(ms) {
  if (ms > 100) return; slow += ms; if (++seen < 90) return;
  if (slow / seen > 21 && ratio > 1) { ratio = Math.max(1, ratio * .75); gl.setPixelRatio(ratio); gl.setSize(W, H, false); }
  slow = seen = 0;
}
function frame(n) { const ms = n - last || 0, dt = Math.min(.034, ms / 1000); last = n; pace(ms); step(dt); draw(dt); requestAnimationFrame(frame); }

/* ---- Input ---- */
document.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button > 0 || e.target.closest('#mute')) return; e.preventDefault(); tap(); });
$('go').addEventListener('click', e => { if (e.detail === 0) tap(); });      // screen readers and switch controls
addEventListener('pointerup', () => ac && wake());                           // iPhones unlock sound on release
addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && document.activeElement !== $('mute')) { e.preventDefault(); tap(); } });
for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());

function boot(d) {
  dress(now, 0, newTarget(0, 0)); now.at = { x: 0, z: 0 };
  if (d && d.cups > 0) { ({ score, cups, streak } = d); ph = -Math.PI / 2; say('Welcome back'); nextCup(); }
  show(); requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ['swing', 'slide', 'drop', 'stuck'].includes(state) ? { score, cups, streak } : {});
hot?.ready ? hot.ready(boot) : boot(hot?.data);
