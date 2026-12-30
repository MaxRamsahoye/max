// Topographic background, after the Civilisational Map and The Metacrisis Defined:
// a smooth noise field traced at evenly spaced heights by marching squares, every fifth
// contour heavier. The ground swells into a low hill under the cursor, and a click on
// open ground pushes the land aside for a moment.
(function(){
  var root = document.documentElement, wrap = document.getElementById('topo'), cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  var W = 0, H = 0, dpr = 1, clock = 0, prev = 0, frame = 0, raf = 0;
  var P = new Uint8Array(512);
  (function(){ var a = [], i, j, k, seed = 11; for (i = 0; i < 256; i++) a[i] = i;
    for (i = 255; i > 0; i--) { seed = (seed * 16807) % 2147483647; j = seed % (i + 1); k = a[i]; a[i] = a[j]; a[j] = k; }
    for (i = 0; i < 512; i++) P[i] = a[i & 255]; })();
  function fade(t){ return t * t * t * (t * (t * 6 - 15) + 10); }
  function lat(x, y, z){ return P[P[P[x & 255] + (y & 255)] + (z & 255)] / 127.5 - 1; }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function noise(x, y, z){
    var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = fade(x - X), v = fade(y - Y), w = fade(z - Z);
    return lerp(lerp(lerp(lat(X, Y, Z), lat(X + 1, Y, Z), u), lerp(lat(X, Y + 1, Z), lat(X + 1, Y + 1, Z), u), v),
                lerp(lerp(lat(X, Y, Z + 1), lat(X + 1, Y, Z + 1), u), lerp(lat(X, Y + 1, Z + 1), lat(X + 1, Y + 1, Z + 1), u), v), w);
  }
  var R2 = Math.SQRT1_2, R6 = 1 / Math.sqrt(6), R3 = 1 / Math.sqrt(3);
  function tnoise(x, y, t){ return noise(x * R2 + y * R6 + t * R3, -x * R2 + y * R6 + t * R3, -2 * y * R6 + t * R3); }
  function field(x, y, t){ return tnoise(x, y, t) * 0.7 + tnoise(x * 2.1 + 17, y * 2.1 + 9, t * 1.6) * 0.3; }
  var STEP = 0.075, CELL = 9, grid = null, cols = 0, rows = 0;
  var hover = { x: 0, y: 0, on: false, h: 0 }, pushes = [];
  var ink = '#888', rem = 16, mirrors = [], covered = false;   // cached: the theme's ink, the root font size, the mirror canvases, whether the land is hidden
  var HILL = 0.34, HILL_R = 117, PUSH = 150, PUSH_R = 165, LIFE = 4;
  var SEG = { 1: [3, 2], 2: [2, 1], 3: [3, 1], 4: [0, 1], 5: [3, 0, 2, 1], 6: [0, 2], 7: [3, 0], 8: [3, 0], 9: [0, 2], 10: [0, 1, 3, 2], 11: [0, 1], 12: [3, 1], 13: [2, 1], 14: [3, 2] };
  function draw(){
    if (!W || !H) return;
    var t = clock * 0.025, S = 1 / 230, n = pushes.length, i, j, k;
    for (j = 0; j <= rows; j++) for (i = 0; i <= cols; i++) {
      var x = i * CELL, y = j * CELL, sx = x, sy = y, z = 0;
      for (k = 0; k < n; k++) {
        var r = pushes[k], dx = x - r.x, dy = y - r.y, d2 = dx * dx + dy * dy;
        if (d2 > 9 * PUSH_R * PUSH_R) continue;
        var d = Math.sqrt(d2) || 1, m = PUSH * r.amp * Math.exp(-d2 / (PUSH_R * PUSH_R));
        sx -= dx / d * Math.min(m, d * 0.9); sy -= dy / d * Math.min(m, d * 0.9);
      }
      if (hover.h > 0.001) { var hx = x - hover.x, hy = y - hover.y; z = HILL * hover.h * Math.exp(-(hx * hx + hy * hy) / (HILL_R * HILL_R)); }
      grid[j * (cols + 1) + i] = field(sx * S, sy * S, t) + z;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = ink;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (var lvk = -13; lvk <= 13; lvk++) {
      var lv = lvk * STEP, idx = lvk % 5 === 0;
      ctx.globalAlpha = idx ? 0.42 : 0.22; ctx.lineWidth = idx ? 1.4 : 0.85;
      ctx.beginPath();
      for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
        var a = grid[j * (cols + 1) + i], b = grid[j * (cols + 1) + i + 1], c = grid[(j + 1) * (cols + 1) + i + 1], dd = grid[(j + 1) * (cols + 1) + i];
        var mm = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (dd > lv ? 1 : 0);
        if (mm === 0 || mm === 15) continue;
        var px = i * CELL, py = j * CELL;
        var pts = [[px + CELL * (lv - a) / (b - a), py], [px + CELL, py + CELL * (lv - b) / (c - b)], [px + CELL * (lv - dd) / (c - dd), py + CELL], [px, py + CELL * (lv - a) / (dd - a)]];
        var segs = SEG[mm];
        for (var s = 0; s < segs.length; s += 2) { var p = pts[segs[s]], q = pts[segs[s + 1]]; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Optional mirrors (canvas[data-topo-mirror="light"|"dark"]): each mirror canvas shows the part of this frame that lies
    // under it, in the ink it asks for whatever the page's own ink is, so a panel keeps its lines when the theme changes.
    if (mirrors.length) {
      var light = true;
      if (/^#[0-9a-f]{6}$/i.test(ink)) { var n = parseInt(ink.slice(1), 16); light = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 128; }
      for (var mi = 0; mi < mirrors.length; mi++) {
        var mc = mirrors[mi], box = mc.getBoundingClientRect();
        if (box.bottom <= 0 || box.top >= H || box.width < 1 || box.height < 1) continue;   // off screen: nothing to copy
        var mw = Math.round(box.width * dpr), mh = Math.round(box.height * dpr);
        if (mc.width !== mw || mc.height !== mh) { mc.width = mw; mc.height = mh; }
        var mx = mc.getContext('2d'), wantLight = mc.getAttribute('data-topo-mirror') !== 'dark';
        mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, mw, mh);
        mx.filter = wantLight === light ? 'none' : 'invert(1)';
        mx.drawImage(cv, box.left * dpr, box.top * dpr, mw, mh, 0, 0, mw, mh);
        mx.filter = 'none';
        // data-topo-fade: the same fade as the page's own layer (full strength at the screen's sides, half behind the middle),
        // worked out across the whole screen, so the panels together read as one continuous layer
        if (mc.hasAttribute('data-topo-fade') && W > 900) {
          var mid = W / 2;
          var at = function(v){ return Math.min(1, Math.max(0, v / W)); };
          var g = mx.createLinearGradient(-box.left * dpr, 0, (W - box.left) * dpr, 0);
          g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(at(mid - 62 * rem), 'rgba(0,0,0,1)');
          g.addColorStop(at(mid - 48 * rem), 'rgba(0,0,0,.5)'); g.addColorStop(at(mid + 48 * rem), 'rgba(0,0,0,.5)');
          g.addColorStop(at(mid + 62 * rem), 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,1)');
          mx.globalCompositeOperation = 'destination-in'; mx.fillStyle = g; mx.fillRect(0, 0, mw, mh);
          mx.globalCompositeOperation = 'source-over';
        }
      }
    }
  }
  function shove(age){ return (1 - Math.exp(-age * 12)) * Math.exp(-age * 1.3); }
  function live(){ return !document.hidden; }
  function moving(){ return !(reduce && reduce.matches); }
  function loop(now){
    raf = 0;
    var dt = prev ? now - prev : 16; if (dt > 250) dt = 16; prev = now;
    clock += dt / 1000;
    hover.h += ((hover.on ? 1 : 0) - hover.h) * (1 - Math.exp(-dt / 1000 * (hover.on ? 18 : 1.7)));
    for (var k = pushes.length - 1; k >= 0; k--) { var r = pushes[k]; r.age += dt / 1000; r.amp = shove(r.age); if (r.age > LIFE) pushes.splice(k, 1); }
    if (frame++ % 2 === 0 && !covered) draw();   // nothing drawn while every bit of the land is hidden behind solid panels
    start();
  }
  function start(){ if (!raf && live() && moving()) raf = requestAnimationFrame(loop); }
  function size(){
    var w = document.documentElement.clientWidth, h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w !== W || h !== H) {
      W = w; H = h; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cols = Math.ceil(W / CELL); rows = Math.ceil(H / CELL); grid = new Float32Array((cols + 1) * (rows + 1));
    }
    rem = parseFloat(getComputedStyle(root).fontSize) || 16;
    draw();
  }
  document.addEventListener('pointermove', function(e){
    if (e.pointerType === 'touch') return;
    if (!hover.on && hover.h < 0.01) { hover.x = e.clientX; hover.y = e.clientY; }
    hover.x = e.clientX; hover.y = e.clientY; hover.on = true;
  }, { passive: true });
  root.addEventListener('pointerleave', function(){ hover.on = false; });
  document.addEventListener('click', function(e){
    if (!live() || e.target.closest('a, button, input, h1, h2, h3, p, li, .astrolabe, .tab-btn, .subtab-btn')) return;
    pushes.push({ x: e.clientX, y: e.clientY, age: 0, amp: 0 }); if (pushes.length > 6) pushes.shift();
  });
  // themes are classes on <body>: redraw in the new ink at once
  function readInk(){ ink = getComputedStyle(document.body).getPropertyValue('--text-main').trim() || '#888'; }
  function findMirrors(){ mirrors = document.querySelectorAll('canvas[data-topo-mirror]'); }
  // Is the land hidden everywhere? A few points across the window: each must land on a solid background that carries no copy of the land
  // (and is not part of a screen still loading in, where panels are being revealed over it)
  function checkCover(){
    if (!W || !H) return;
    var was = covered, all = true, xs = [0.08, 0.5, 0.92], ys = [0.1, 0.5, 0.9];
    for (var a = 0; a < 3 && all; a++) for (var b = 0; b < 3 && all; b++) {
      var el = document.elementFromPoint(W * xs[a], H * ys[b]), solid = false;
      if (!el || el.closest('.ld-wait, .ld-go')) { all = false; break; }
      for (var e = el; e && e !== document.body && e !== root; e = e.parentElement) {
        var bg = getComputedStyle(e).backgroundColor, m = bg.match(/rgba?\(([^)]+)\)/), al = m ? m[1].split(',') : [];
        if (al.length && (al.length < 4 || parseFloat(al[3]) >= 0.99)) { solid = !e.querySelector('canvas[data-topo-mirror]'); break; }
      }
      if (!solid) all = false;
    }
    covered = all;
    if (was && !covered) { draw(); start(); }
  }
  var ct; function soonCheck(){ clearTimeout(ct); ct = setTimeout(checkCover, 120); }
  window.addEventListener('scroll', soonCheck, { passive: true });
  setInterval(checkCover, 1000);
  new MutationObserver(function(){ readInk(); draw(); prev = 0; start(); soonCheck(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', function(){ prev = 0; start(); });
  var rt; window.addEventListener('resize', function(){ clearTimeout(rt); rt = setTimeout(size, 120); });
  if (document.querySelector('canvas[data-topo-mirror]')) window.addEventListener('scroll', function(){ if (!raf) draw(); }, { passive: true });
  readInk(); findMirrors(); size(); start(); checkCover();
})();
