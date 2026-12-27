// Boba bowling: scoring and physics. No drawing here, so it can be tuned and tested on its own.
// Units: 1 = the gap between neighbouring cups. The lane runs from z = 0 (player) towards -z.
var Bowl = (() => {
  const LANE = 1.95, HEAD = -15, PIT = HEAD - 3.5, WALL = HEAD - 4.4, SIDE = 2.55;
  const H = 1.15, RB = 0.25, RT = 0.36, BALL = 0.42, MB = 5, FRAMES = 5;
  // Spin: the pearl slides straight at first, then grips past GRIP and hooks. BITE is the sideways pull at full spin.
  const GRIP = -7.5, BITE = 9, CARRY = 0.5;
  const FLAT = Math.atan(H / (RT - RB));
  const SPOTS = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i <= k; i++) SPOTS.push([i - k / 2, HEAD - k * 0.87]);

  const cup = i => ({ i, x: SPOTS[i][0], z: SPOTS[i][1], y: 0, vx: 0, vz: 0, vy: 0, a: 0, tilt: 0, tv: 0, w: 0, roll: 0, down: false, gone: false });
  const world = (up = SPOTS.map(() => true)) => ({
    ball: { x: 0, z: 0, y: BALL, vx: 0, vz: 0, vy: 0, spin: 0, hit: false, live: false, gutter: false, past: false },
    cups: SPOTS.map((_, i) => up[i] ? cup(i) : { ...cup(i), gone: true }), t: 0, hits: []
  });
  // spin runs from -1 (hooks left) to 1 (hooks right)
  const throwBall = (w, x, angle, speed, spin) => Object.assign(w.ball, { x, z: 0, y: BALL, vx: Math.sin(angle) * speed, vz: -Math.cos(angle) * speed, vy: 0, spin, hit: false, live: true, gutter: false, past: false });

  function knock(w, c, nx, nz, dv) {
    c.vx += nx * dv; c.vz += nz * dv;
    if (!c.down && dv > 0.35) {
      c.down = true;
      c.a = Math.atan2(c.vz, c.vx) + (Math.random() - 0.5) * 0.5;
      c.tv = 2 + dv * 0.9; c.w = (Math.random() - 0.5) * dv;
      c.vy = Math.min(3.2, dv * 0.3 * Math.random());
      w.hits.push({ cup: c.i, force: dv });
    }
  }
  // closest point to (px,pz) on a cup's footprint: a point while standing, a line once it leans
  function near(c, px, pz) {
    const l = H * Math.sin(c.tilt), dx = Math.cos(c.a), dz = Math.sin(c.a);
    const t = Math.max(0, Math.min(l, (px - c.x) * dx + (pz - c.z) * dz));
    return [c.x + dx * t, c.z + dz * t];
  }
  function step(w, dt) {
    const b = w.ball; w.t += dt;
    if (b.live) {
      if (!b.gutter && b.z > PIT) {
        const g = Math.max(0, Math.min(1, (GRIP - b.z) / 2.5));
        b.vx += b.spin * BITE * (0.06 + 0.94 * g) * (b.hit ? 0.35 : 1) * dt;
      }
      b.x += b.vx * dt; b.z += b.vz * dt;
      if (!b.gutter && Math.abs(b.x) > LANE && b.z > HEAD + 0.6) { b.gutter = true; b.vx = 0; w.hits.push({ gutter: true }); }
      if (b.gutter && !b.past) { b.x += (Math.sign(b.x) * (LANE + 0.42) - b.x) * 14 * dt; b.y = Math.max(BALL - 0.42, b.y - 3 * dt); }
      else if (Math.abs(b.x) > SIDE - BALL) { b.x = Math.sign(b.x) * (SIDE - BALL); b.vx *= -0.4; }
      if (b.z < PIT) b.past = true;                                    // off the end: it can't bounce back up the lane
      if (b.past) { b.z = Math.min(b.z, PIT); b.vy -= 14 * dt; b.y += b.vy * dt; if (b.z < WALL + BALL) { b.z = WALL + BALL; b.vz *= -0.15; } if (b.y < -2.5) b.live = false; }
    }
    for (const c of w.cups) {
      if (c.gone) continue;
      if (b.live && !b.gutter && c.y < 0.7 && b.y > 0) {
        const [qx, qz] = near(c, b.x, b.z), dx = qx - b.x, dz = qz - b.z, d = Math.hypot(dx, dz) || 1e-6, r = BALL + 0.28;
        if (d < r) {
          const nx = dx / d, nz = dz / d, rel = (b.vx - c.vx) * nx + (b.vz - c.vz) * nz;
          if (rel > 0) { const j = 1.45 * (1 + CARRY * Math.abs(b.spin)) * rel / (1 + 1 / MB); b.hit = true; knock(w, c, nx, nz, j); b.vx -= nx * j / MB; b.vz -= nz * j / MB; }
          if (c.down) { c.x += nx * (r - d); c.z += nz * (r - d); }
        }
      }
      if (!c.down) continue;
      for (const o of w.cups) {
        if (o === c || o.gone || Math.abs(o.y - c.y) > 0.9) continue;
        const [px, pz] = near(c, o.x, o.z), dx = o.x - px, dz = o.z - pz, d = Math.hypot(dx, dz) || 1e-6, r = 0.46;
        if (d >= r) continue;
        const nx = dx / d, nz = dz / d;
        const lean = c.tilt < FLAT ? c.tv * 0.1 : 0;                 // the swing of a toppling cup
        const vx = c.vx + Math.cos(c.a) * lean, vz = c.vz + Math.sin(c.a) * lean;
        const rel = (vx - o.vx) * nx + (vz - o.vz) * nz;
        if (rel > 0) { const j = 0.28 * rel; knock(w, o, nx, nz, j); c.vx -= nx * j * 0.8; c.vz -= nz * j * 0.8; }
        if (o.down) { const p = (r - d) * 3 * dt; o.x += nx * p; o.z += nz * p; c.x -= nx * p; c.z -= nz * p; }
      }
      c.tv += 9 * Math.sin(c.tilt + 0.1) * dt; c.tilt += c.tv * dt;
      if (c.tilt > FLAT) { c.tilt = FLAT; c.tv *= -0.25; if (Math.abs(c.tv) < 0.6) c.tv = 0; }
      c.vy -= 12 * dt; c.y += c.vy * dt;
      const pit = c.z < PIT || Math.abs(c.x) > SIDE + 0.2;
      if (c.y < 0 && !pit) { c.y = 0; c.vy = c.vy < -1 ? -c.vy * 0.35 : 0; }
      const f = c.y > 0.02 ? 0.2 : 2.1, s = Math.max(0, 1 - f * dt);
      c.vx *= s; c.vz *= s; c.w *= s;
      c.a += c.w * dt; c.x += c.vx * dt; c.z += c.vz * dt;
      c.roll += (c.vz * Math.cos(c.a) - c.vx * Math.sin(c.a)) / 0.31 * dt;
      if (Math.abs(c.x) > SIDE - 0.2 && c.z > PIT) { c.x = Math.sign(c.x) * (SIDE - 0.2); c.vx *= -0.55; }
      if (c.z < WALL + 0.35) { c.z = WALL + 0.35; c.vz *= -0.35; }
      if (c.y < -2.5) c.gone = true;
    }
  }
  const settled = w => w.t > 6 || (!w.ball.live || w.ball.past) && (w.t > 5 || w.cups.every(c => c.gone || !c.down || (c.tilt === FLAT && c.y < 0.05 && Math.hypot(c.vx, c.vz) < 0.35)));
  const standing = w => w.cups.map(c => !c.gone && !c.down);

  // rolls: cups knocked per throw. Standard ten-pin scoring over FRAMES frames.
  function score(rolls) {
    const frames = []; let i = 0, sum = 0;
    for (let f = 0; f < FRAMES; f++) {
      const last = f === FRAMES - 1, a = rolls[i], b = rolls[i + 1], c = rolls[i + 2];
      const strike = a === 10, spare = !strike && a + b === 10, need = strike || spare ? 3 : 2;
      const have = rolls.slice(i, i + need), done = have.length === need;
      if (done) sum += have.reduce((p, n) => p + n, 0);
      const used = last ? need : strike ? 1 : 2, mine = rolls.slice(i, i + used);
      const marks = mine.map((n, k) => {
        const fresh = k === 0 || (last && (mine[k - 1] === 10 && !(k === 2 && a === 10 && b !== 10) || (k === 2 && spare)));
        return n === 10 && fresh ? 'X' : !fresh && mine[k - 1] + n === 10 ? '/' : n ? String(n) : '–';
      });
      frames.push({ marks, total: done ? sum : null, over: mine.length === used });
      i += used;
    }
    const at = frames.findIndex(f => !f.over);
    return { frames, at, over: at < 0, total: sum };
  }
  return { GRIP, LANE, HEAD, PIT, WALL, SIDE, H, RB, RT, BALL, FRAMES, FLAT, SPOTS, world, throwBall, step, settled, standing, score };
})();
if (typeof module !== 'undefined') module.exports = Bowl;
