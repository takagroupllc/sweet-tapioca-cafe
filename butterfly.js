/* The Sweet Tapioca butterfly: drifts from the bottom right to the top left of the page, and opens the arcade when clicked.
   Add it to a page with one line, just before </body>:
     <script src="butterfly.js" data-href="games/" data-image="games/butterfly-flutter/butterfly.png"></script>          */
(function () {
  var tag = document.currentScript.dataset;
  var SET = {
    href: tag.href || 'games/',
    image: tag.image || 'games/butterfly-flutter/butterfly.png',
    label: 'Play our games',
    first: 1.5,        // seconds before the first flight
    rest: 20,          // seconds between flights
    flights: 3,        // flights per visit to the page, so it never becomes a nuisance
    seconds: 15,       // roughly how long one crossing takes
    size: [67, 94]     // width in pixels, on the smallest and largest screens
  };
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  // ---------- the butterfly: two wings hinged on the body, and the same again as a soft shadow ----------
  var css = document.createElement('style');
  css.textContent =
    '#stb{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:250}' +
    '#stb a{position:absolute;left:0;top:0;display:block;width:var(--w);height:var(--w);margin:calc(var(--w)/-2) 0 0 calc(var(--w)/-2);border-radius:50%;pointer-events:auto;cursor:pointer;outline:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none;will-change:transform}' +
    '#stb a::before{content:"";position:absolute;inset:-9px;border-radius:50%}' + // easy to tap: a little bigger than the butterfly
    '#stb a:focus-visible{box-shadow:0 0 0 3px #fff,0 0 0 6px #0e2558}' +
    '#stb .fly,#stb .shade{position:absolute;left:0;top:15%;width:100%;height:70%;perspective:calc(var(--w)*5)}' +
    '#stb .shade{opacity:.16;filter:brightness(0) blur(3px)}' +
    '#stb i{position:absolute;top:0;width:50.2%;height:100%;background-size:auto 100%;background-repeat:no-repeat;backface-visibility:visible}' +
    '#stb .l{left:0;background-position:0 0;transform-origin:100% 50%}#stb .r{right:0;background-position:100% 0;transform-origin:0 50%}' +
    '#stb b{position:absolute;left:50%;bottom:100%;transform:translate(calc(-50% + var(--nudge,0px)),6px);opacity:0;transition:opacity .2s,transform .2s;background:#0e2558;color:#fff;font:700 14px/1 Montserrat,system-ui,sans-serif;white-space:nowrap;padding:10px 14px;border-radius:99px;pointer-events:none}' +
    '#stb a.near b,#stb a:focus-visible b{opacity:1;transform:translate(calc(-50% + var(--nudge,0px)),0)}' +
    '#stb [hidden],#stb a[hidden]{display:none}@media print{#stb{display:none}}';
  document.head.appendChild(css);
  var sky = document.createElement('div'); sky.id = 'stb';
  sky.innerHTML = '<a hidden><span class="shade"><i class="l"></i><i class="r"></i></span><span class="fly"><i class="l"></i><i class="r"></i></span><b></b></a>';
  var link = sky.firstChild, shade = link.children[0], fly = link.children[1];
  link.href = SET.href; link.setAttribute('aria-label', SET.label); link.draggable = false; link.lastChild.textContent = SET.label;
  sky.querySelectorAll('i').forEach(function (w) { w.style.backgroundImage = 'url("' + SET.image + '")'; });
  document.body.appendChild(sky);
  var L = sky.querySelectorAll('.l'), R = sky.querySelectorAll('.r');

  var W, H, size;
  function measure() { W = innerWidth; H = innerHeight; size = Math.round(clamp(Math.min(W, H) * .128, SET.size[0], SET.size[1])); link.style.setProperty('--w', size + 'px'); }

  // ---------- the route: a different wandering line every time, with one small doubling-back ----------
  function route() {
    var a = [W + size, H * rnd(.8, .92)], b = [-size, H * rnd(.07, .17)], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    var ox = -dy / len, oy = dx / len, side = Math.random() < .5 ? 1 : -1, curl = Math.random() < .5 ? 2 : 3;
    var pts = [a], reach = Math.min(len * .17, 210), edge = size * .6;
    [.15, .32, .5, .67, .84].forEach(function (t, i) {
      var off = side * reach * rnd(.45, 1); side = -side; t += rnd(-.03, .03);
      var add = function (t, off) { pts.push([clamp(a[0] + dx * t + ox * off, edge, W - edge), clamp(a[1] + dy * t + oy * off, edge, H - edge)]); };
      add(t, off);
      if (i === curl) add(t - .07, off * .1);
    });
    pts.push(b);
    // a smooth curve through the points, measured so that speed can be controlled along it
    var line = [], total = 0, get = function (i) { return pts[clamp(i, 0, pts.length - 1)]; };
    for (var i = 0; i < pts.length - 1; i++) for (var s = 0; s < 40; s++) {
      var u = s / 40, p = [0, 1].map(function (k) { var p0 = get(i - 1)[k], p1 = get(i)[k], p2 = get(i + 1)[k], p3 = get(i + 2)[k];
        return .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); });
      if (line.length) { var q = line[line.length - 1]; total += Math.hypot(p[0] - q[0], p[1] - q[1]); }
      line.push([p[0], p[1], total]);
    }
    return { line: line, total: total, at: 0, W: W, H: H };
  }
  function where(r) {
    while (r.at < r.line.length - 2 && r.line[r.at + 1][2] < done) r.at++;
    var p = r.line[r.at], q = r.line[r.at + 1], k = clamp((done - p[2]) / (q[2] - p[2] || 1), 0, 1);
    return [(p[0] + (q[0] - p[0]) * k) * W / r.W, (p[1] + (q[1] - p[1]) * k) * H / r.H];
  }

  // ---------- flying ----------
  var path = null, done = 0, flown = 0, wait = SET.first, last = 0, clock = 0;
  var beat = 0, power = 1, flapping = true, turn = 0, lift = 0, liftV = 0, pace = 1, rot = -45, px = 0, py = 0;
  var over = false, held = false, mouse = null;
  function wings(a) { // a: 0 is flat open, 90 is folded shut
    for (var i = 0; i < 2; i++) { L[i].style.transform = 'rotateY(' + a + 'deg)'; R[i].style.transform = 'rotateY(' + -a + 'deg)'; }
  }
  function place(x, y) {
    var half = link.lastChild.offsetWidth / 2 + 8;
    link.style.setProperty('--nudge', (clamp(x, half, Math.max(half, W - half)) - x) + 'px');
    link.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    fly.style.transform = 'rotate(' + rot + 'deg)'; shade.style.transform = 'translate(' + size * .1 + 'px,' + size * .2 + 'px) rotate(' + rot + 'deg)';
  }
  function takeOff() {
    path = route(); done = 0; flown++; rot = -50; lift = liftV = 0; pace = 1; var p = where(path); px = p[0]; py = p[1];
    link.hidden = false; step(0);
  }
  function step(dt) {
    clock += dt;
    // short bursts of flapping, then a brief glide on open wings
    if ((turn -= dt) <= 0) { flapping = !flapping; turn = flapping ? rnd(.7, 1.9) : rnd(.22, .6); }
    var stopped = over || held || document.activeElement === link, near = mouse && Math.hypot(mouse[0] - px, mouse[1] - py) < size * 1.5;
    power += ((flapping || stopped ? 1 : 0) - power) * Math.min(1, dt * 9);
    beat += dt * (stopped ? 3.2 : 5.6 + 1.2 * Math.sin(clock * 1.7)) * Math.PI * 2 * (.25 + .75 * power);
    // it holds still while someone is pointing at it, and slows as the mouse comes close
    var want = stopped ? 0 : (near ? .3 : 1) * (flapping ? 1.2 : .75) * (1 + .3 * Math.sin(clock * .9) + .15 * Math.sin(clock * 2.3));
    pace += (want - pace) * Math.min(1, dt * (stopped ? 9 : 2.6));
    done += path.total / SET.seconds * pace * dt;
    // flapping lifts it, gliding lets it sink
    liftV += ((flapping ? -1 : 1) * size * 1.5 - lift * 5 - liftV * 2.6) * dt; lift += liftV * dt;
    var p = where(path), live = stopped ? .35 : 1;
    var x = p[0] + Math.sin(clock * 2.9) * size * .05 * live, y = p[1] + lift * live - Math.sin(beat) * size * .045 * power;
    // point the way it is going, without ever spinning round
    if (!stopped && dt) {
      var ahead = where(path), i = Math.min(path.line.length - 1, path.at + 5), q = path.line[i], a = Math.atan2(q[0] - ahead[0] * path.W / W, -(q[1] - ahead[1] * path.H / H)) * 180 / Math.PI;
      if (a > 135) a -= 360;
      a = clamp(a * .8, -112, 40) + Math.sin(clock * 3.3) * 6; rot += (a - rot) * Math.min(1, dt * 3);
    }
    px = x; py = y; wings(12 + 27 * (1 - Math.cos(beat)) * power); place(x, y);
    if (done >= path.total) { path = null; link.hidden = true; over = held = false; link.classList.remove('near'); wait = SET.rest; }
  }
  function frame(now) {
    var dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (!calm.matches) { if (path) step(dt); else if (flown < SET.flights && (wait -= dt) <= 0) takeOff(); }
    requestAnimationFrame(frame);
  }
  // for visitors who have asked their device for less motion, it rests in the corner
  function perch() { rot = -18; wings(24); px = W - size * .75; py = H - size * .75; link.hidden = false; place(px, py); }
  function settle() { measure(); if (calm.matches) { path = null; perch(); } else if (!path) link.hidden = true; }

  link.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') over = true; link.classList.add('near'); });
  link.addEventListener('pointerleave', function () { over = false; link.classList.remove('near'); });
  link.addEventListener('pointerdown', function () { held = true; });
  ['pointerup', 'pointercancel'].forEach(function (n) { addEventListener(n, function () { held = false; }); });
  link.addEventListener('click', function () { link.blur(); });
  addEventListener('pointermove', function (e) { mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; }, { passive: true });
  addEventListener('pageshow', function (e) { if (e.persisted) over = held = false; });
  addEventListener('resize', settle); if (calm.addEventListener) calm.addEventListener('change', settle);

  var img = new Image(); img.onload = function () { settle(); requestAnimationFrame(frame); }; img.src = SET.image; // no picture, no butterfly
  window.TapiocaButterfly = { fly: function () { if (!calm.matches && img.complete) { measure(); takeOff(); } } };
})();
