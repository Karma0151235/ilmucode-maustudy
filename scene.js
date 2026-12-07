// MauStudy road scene: a pixel-art side-scroller on a fixed canvas behind the UI.
// Score = distance. The vehicle stays on the road; right answers fire a boost that
// throws the world past, km posts tick by, the scenery changes zone, and the ride upgrades.
const Scene = (() => {
  const cv = document.getElementById('sky'), cx = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- colour + sprite helpers ----------
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const OUT = '#10131c';
  // Auto-shaded sprite: lit top edges, shadowed bottom edges, dark 1px outline.
  function sprite(map, pal, { shade = true, outline = true } = {}) {
    const w = Math.max(...map.map(r => r.length)), h = map.length, c = document.createElement('canvas'), x = c.getContext('2d');
    const o = outline ? 1 : 0;
    c.width = w + o * 2; c.height = h + o * 2;
    const at = (i, y) => (map[y] || '')[i] || '.';
    if (outline) for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (at(i, y) !== '.') { x.fillStyle = OUT; x.fillRect(i, y + 1, 3, 1); x.fillRect(i + 1, y, 1, 3); }
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
      const ch = at(i, y); if (ch === '.' || !pal[ch]) continue;
      let col = pal[ch];
      if (shade) { if (at(i, y - 1) === '.') col = mix(col, '#ffffff', .32); else if (at(i, y + 1) === '.') col = mix(col, '#000000', .3); else if (at(i - 1, y) === '.') col = mix(col, '#ffffff', .12); }
      x.fillStyle = col; x.fillRect(i + o, y + o, 1, 1);
    }
    return c;
  }

  // ---------- vehicles (face right; wheels are drawn live so they spin) ----------
  const BASEPAL = { T: '#2b2d42', L: '#a8e6ff', W: '#f4f4f0', Y: '#fff3a3', R: '#e63946', G: '#8d99ae', S: '#c68863', N: '#3b2a1e', E: '#141414', K: '#1b1b22', P: '#ff6bcb', F: '#ffb703' };
  const RIDE = { P: '#4b5d2a' }; // rider: white school shirt, olive trousers
  const VEH = [
    { ms: 'Basikal Mainan', spd: 12, en: 'Toy Bike', at: 0, A: '#ff4d6d', H: '#ffd23f', pal: RIDE, map: ['........................', '......HHHH..............', '......HHHHH.............', '.....HHHHHH.............', '.....HHHHHLL............', '......SSSE..............', '......SSSS..............', '......WWWW..............', '......WWWWWSS...........', '.....WWWW....SSSSG......', '.....WWWW.......G.......', '.....WWWW........GGGGG..', '....NNPPPPPP.....GYYYY..', '......PPPPPP.AAAAAYYYY..', '.......AAAAPA..AA.A.....', '.......AA.PP..A...A.....', '......A..AP..A....A.....', '......A..APAA.....A.....', '......A..KKK......A.....', '.....A.AA..........A....', '.....AA............A....', '........................'], wheels: [[5, 20, 4], [19, 20, 4]] },
    { ms: 'Basikal', spd: 20, en: 'Bicycle', at: 600, A: '#3a86ff', H: '#ff5d73', pal: RIDE, map: ['..............................', '..............................', '..........HHHH................', '..........HHHHH...............', '.........HHHHHH...............', '.........HHHHHLL..............', '..........SSSE................', '..........SSSS................', '.........WWWW.................', '.........WWWWWWSSS............', '........WWWW......SSSSSGG.....', '.......WWWW..........G...G....', '......NNPPPPPPP.......G.......', '........PPPPPPP.......G.......', '.........GAAAAPAAAAAAAA.......', '.........AA...P.....AAA.......', '........A.A..PP....A...A......', '........A..A.P...AA....A......', '........A...AP..A......A......', '.......A....APAA.......A......', '.......A....KKK.........A.....', '......A.AAAA............A.....', '......AA................A.....', '..............................'], wheels: [[6, 22, 5], [24, 22, 5]] },
    { ms: 'Skuter', spd: 30, en: 'Scooter', at: 1500, A: '#ffb000', H: '#3a86ff', pal: RIDE, map: ['..............................', '.........HHHH.................', '.........HHHHH................', '........HHHHHH................', '........HHHHHLL...............', '.........SSSE.................', '.........SSSS.................', '.........WWWW.....SSSSSSGG....', '.........WWWWWSSSS....AA.Y....', '........WWWW..........AA......', '.......WWWW...........AA......', '.......WWWW...........AA......', '....NNNNPPPPPPPPP.....AA......', '...AAAAAPPPPPPPPP......AA.....', '..AAAAAAAAAAAAAPP......AA.....', '.RAAAAAAAAAAAAKKK....AAAA.....', '..AAAAAAAAAAAAAAAAAAAAAAA.....', '....TTTTTTTTTAAAAAAAAAAAA.....', '..............................', '..............................', '..............................', '..............................'], wheels: [[6, 19, 4], [22, 19, 4]] },
    { ms: 'Motosikal', spd: 42, en: 'Motorbike', at: 2600, A: '#e63946', H: '#f4f4f0', pal: RIDE, map: ['..................................', '..................................', '.............HHHH.................', '.............HHHHH................', '............HHHHHH................', '............HHHHHLL...............', '.............SSSE.................', '............WSSSS.................', '..........WWWW....................', '.........WWWW...WWSS..............', '........WWWW........SSSSSAAA......', '.....NNNNPPPPPPPP...AAAAAAALL.....', '....AAAAAPPPPPPPP...AAAAAAALL.....', '...RAAAAAAWWWWWPPWWWWWAAAAALL.....', '........AAAAAAAPAAAAAAAA..G.Y.....', '........AAAAGGKKKGAAAAAA..G.......', '.........GTTTTTTTTTT.......G......', '........G.TTTTTTTTTT.......G......', '.......G..TTTTTTTTTT.......G......', '......G.....................G.....', '.....G......................G.....', '..................................'], wheels: [[6, 20, 5], [28, 20, 5]] },
    { ms: 'Kereta', spd: 58, en: 'Car', at: 3800, A: '#2ec4b6', map: ['..........AAAAAAAAAAAA..........', '.........ALLLLLLATLLLLLA........', '........ALLLLLLLATLLLLLLA.......', '.......ALLLLLLLLATLLLLLLLA......', '..AAAAAAAAAAAAAAAAAAAAAAAAAAAA..', '.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAY.', 'RAAAAAAAAAAAAATAAAAAAAAAAAAAAAA.', '.AAAAAAAAAAAAATAAAAAAAAAAAAAAAA.', '.TTTTT.........TT.........TTTTT.'], wheels: [[7, 9, 4], [25, 9, 4]] },
    { ms: 'Kereta Lumba', spd: 80, en: 'Race Car', at: 5200, A: '#d62828', H: '#ffd23f', map: ['......................HH............', '....AA...............HHH............', '....AAA.............AAAAA...........', '....AAAAAAAAAAAAAAAAAAAAAAAAAAA.....', '...AAWWWWWWWWWWWWWWWWWWWWWWWWAAAAAA.', '...AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', '....TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT..'], wheels: [[8, 7, 4], [28, 7, 4]] },
    { ms: 'Kapal Terbang', en: 'Plane', at: 6800, A: '#3a86ff', spd: 120, fly: 34, map: ['...AA...................................', '...AAA..................................', '...AAAA.................................', '...AAAAA................................', '...WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW....', '..WWWWWLWWLWWLWWLWWLWWLWWLWWLWWWWWWWLL..', '..WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW.', '...WWWWWWWWWWWWAAAAAAAAAAWWWWWWWWWWWWW..', '..................AAAAAA................', '....................AA..................'], wheels: [[12, 11, 2], [30, 11, 2]], exhaust: 'jet' },
    { ms: 'Roket', en: 'Rocket', at: 8500, A: '#e63946', spd: 160, fly: 44, map: ['....AA..............................', '....AAA.............................', '....AAAWWWWWWWWWWWWWWWWWWWWWWWWAA...', '....AAWWWWWWLLLWWWWWWWWWWWWWWWWAAAA.', '....AWWWWWWLLLLLWWWWWWAWWWWWWWWAAAAA', '....AAWWWWWWLLLWWWWWWWWWWWWWWWWAAAA.', '....AAAWWWWWWWWWWWWWWWWWWWWWWWWAA...', '....AAA.............................', '....AA..............................', '......GGGGGGGGGGGGGGGGGGGGGGGG......'], wheels: [[10, 11, 2], [26, 11, 2]], exhaust: 'rocket' },
    { ms: 'Kapal Angkasa', en: 'Spaceship', at: 10500, A: '#8b5cf6', spd: 220, fly: 54, map: ['..............LLLLLL..................', '............LLWWLLLLLL................', '...........LLLLLLLLLLLLL..............', '..PP....AAAAAAAAAAAAAAAAAAAAAA........', '..PPPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA...', '..PPAAAYAAAAAYAAAAAYAAAAAYAAAAAAAAAAAA', '..PPPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA...', '..PP....TTTTTTTTTTTTTTTTTTTTTT........'], wheels: [], exhaust: 'rocket' },
  ];
  VEH.forEach(v => {
    v.img = sprite(v.map, { ...BASEPAL, A: v.A, H: v.H || '#ffd23f', ...(v.pal || {}) });
    v.foot = Math.max(v.img.height, ...v.wheels.map(([, wy, wr]) => wy + wr + 2)); // lowest pixel incl. wheels
  });
  const tierAt = m => { let i = 0; while (i + 1 < VEH.length && m >= VEH[i + 1].at) i++; return i; };

  // ---------- zones along the road ----------
  const ZONES = [
    { at: 0, ms: 'Kampung', en: 'Village', top: '#7ec8f0', bot: '#ffe2b0', tint: null },
    { at: 2000, ms: 'Bandar', en: 'City', top: '#5fb4ec', bot: '#d2f0ff', tint: null },
    { at: 5000, ms: 'Pantai', en: 'Coast', top: '#49a6e0', bot: '#c4ecf7', tint: null },
    { at: 8000, ms: 'Tanah Tinggi', en: 'Highlands', top: '#3c3f8f', bot: '#ff9a62', tint: 'rgba(255,120,60,.10)' },
    { at: 10500, ms: 'Tapak Pelancaran', en: 'Launch Site', top: '#05061a', bot: '#26306e', tint: 'rgba(10,20,70,.30)' },
  ];
  const XF = 700; // crossfade length in metres
  function zoneWeights(d) {
    let i = 0; while (i + 1 < ZONES.length && d >= ZONES[i + 1].at) i++;
    const n = ZONES[i + 1], k = n ? Math.max(0, (d - (n.at - XF)) / XF) : 0;
    return k > 0 ? [[i, 1 - k], [i + 1, k]] : [[i, 1]];
  }

  // ---------- deterministic scenery ----------
  let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const TILE = 640;
  const ridge = (x, a, b, c) => Math.sin(x * a) * 1 + Math.sin(x * b + 1.7) * .6 + Math.sin(x * c + 4.1) * .35;
  const cloudShapes = Array.from({ length: 7 }, () => { // puffy clouds built from circles, pre-rendered
    const w = 30 + (rnd() * 40 | 0), h = 16, c = document.createElement('canvas'), x = c.getContext('2d'), blobs = [];
    c.width = w + 4; c.height = h + 4;
    for (let i = 0; i < 5; i++) blobs.push([4 + rnd() * (w - 8), 8 + rnd() * 4, 4 + rnd() * 6]);
    for (let py = 0; py < c.height; py++) for (let px = 0; px < c.width; px++) {
      const inB = blobs.some(([bx, by, r]) => (px - bx) ** 2 + (py - by) ** 2 <= r * r);
      if (!inB || py > 15) continue;
      const above = blobs.some(([bx, by, r]) => (px - bx) ** 2 + (py - 2 - by) ** 2 <= r * r);
      x.fillStyle = py > 12 ? '#d5e6f2' : above ? '#ffffff' : '#fdfdfd'; x.fillRect(px, py, 1, 1);
      if (!above && py < 9) { x.fillStyle = '#ffffff'; x.fillRect(px, py, 1, 1); }
    }
    return c;
  });
  const clouds = Array.from({ length: 12 }, () => ({ x: rnd() * TILE, y: rnd(), s: cloudShapes[rnd() * 7 | 0], f: .04 + rnd() * .08 }));
  const stars = Array.from({ length: 140 }, () => ({ x: rnd() * TILE, y: rnd(), b: rnd() }));
  const city = []; for (let x = 0; x < TILE;) { const w = 12 + (rnd() * 20 | 0), h = 16 + (rnd() * 46 | 0); city.push({ x, w, h, c: rnd() }); x += w + 1 + (rnd() * 3 | 0); }
  const props = Array.from({ length: 14 }, (_, i) => ({ x: i * TILE / 14 + rnd() * 20, k: rnd() }));

  // ---------- state ----------
  let W = 0, H = 0, PX = 3, Vx = 0, Vy = 0, t = 0, last = 0, cruise = 0, wheelA = 0;
  let alt = 0, subCur = null, subPrev = null, subK = 1;
  let dist = 0, target = 0, shown = 0, pop = 0, shakeP = 0, tens = 0, flash = 0, flashCol = '255,255,255', lunge = 0, slide = 0, emitAcc = 0, stalled = 0;
  const parts = [], texts = [];
  const api = { lang: 'ms', onUpgrade: null, custom: null, VEH, ZONES, tierAt, sprite, mix };
  const name = v => v[api.lang] || v.ms;
  const fmt = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(2) + ' km';
  const PXM = .55; // world px per metre (used for km posts and boost scroll)

  function resize() {
    PX = innerWidth < 520 ? 2 : innerWidth < 1300 ? 3 : 4;
    W = cv.width = Math.ceil(innerWidth / PX); H = cv.height = Math.ceil(innerHeight / PX);
    cx.imageSmoothingEnabled = false;
    document.documentElement.style.setProperty('--road', (21 * PX + 6) + 'px'); // page content starts below the road
  }
  addEventListener('resize', resize); resize();
  const P = (x, y, vx, vy, life, col, s = 1, g = 0, wdt = 0) => parts.length < 600 && parts.push({ x, y, vx, vy, life, max: life, col, s, g, wdt });
  const rect = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function eachX(x, scroll, w, fn) { let s = ((x - scroll) % TILE + TILE) % TILE - TILE; for (; s < W + w; s += TILE) if (s + w > -2) fn(Math.round(s)); }
  function wheel(x, y, r, a, sc) { // spinning pixel wheel drawn at scale sc
    for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) {
      const d = Math.hypot(dx, dy); if (d > r + .5) continue;
      let c;
      if (d > r - .8) c = '#1b1b22';                       // tyre
      else if (r <= 3) c = d < .9 ? '#c9d1dc' : '#4a4f5e'; // small wheel: plain hub
      else {
        const ang = Math.atan2(dy, dx) - a, spoke = Math.abs(Math.sin(ang * 2)) < .3;
        c = d > r - 1.8 ? '#8d95a5' : spoke ? '#c9d1dc' : '#3a3d4a';
        if (d < 1.1) c = '#f4f4f0';
      }
      rect(x + dx * sc, y + dy * sc, sc, sc, c);
    }
  }

  // ---------- background layers per zone ----------
  function drawFar(z, a, hy, sc) {
    cx.globalAlpha = a;
    if (z === 0) { // kampung: misty hills + padi
      for (const [k, col, amp, off, f] of [[0, '#9fc9b5', 16, 30, .15], [1, '#6fae7c', 12, 16, .3]]) for (let x = 0; x < W; x++) { const wx = x + sc * f; const y = hy - off - ridge(wx, .011 + k * .007, .027, .061) * amp; rect(x, y, 1, hy - y, col); rect(x, y, 1, 1, mix(col, '#ffffff', .3)); }
      rect(0, hy - 8, W, 8, '#9ccc4f'); cx.fillStyle = '#7fb33d'; for (let x = -((sc * .5) % 6); x < W; x += 6) cx.fillRect(Math.round(x), hy - 6, 3, 1), cx.fillRect(Math.round(x + 3), hy - 3, 3, 1);
    } else if (z === 1) { // bandar: two skyline rows + twin towers
      eachX(0, sc * .15, TILE, ox => { for (const b of city) rect(ox + b.x * .9, hy - b.h * .7 - 10, b.w * .9, b.h * .7 + 10, '#a9c6e0'); });
      eachX(300, sc * .15, 40, x => { for (const tx of [x, x + 18]) { rect(tx, hy - 96, 10, 96, '#c3d6e8'); rect(tx + 3, hy - 108, 4, 12, '#c3d6e8'); rect(tx + 4, hy - 118, 2, 10, '#c3d6e8'); rect(tx, hy - 96, 2, 96, '#e3edf6'); } rect(x + 10, hy - 60, 8, 3, '#c3d6e8'); });
      eachX(0, sc * .3, TILE, ox => { for (const b of city) { const x = ox + b.x; rect(x, hy - b.h, b.w, b.h, b.c > .5 ? '#56708e' : '#45607e'); rect(x, hy - b.h, 1, b.h, '#7b95b2'); cx.fillStyle = '#ffe9a8'; for (let wy = hy - b.h + 3; wy < hy - 3; wy += 4) for (let wx = x + 3; wx < x + b.w - 2; wx += 3) if ((wx * 7 + wy * 3) % 5 < 2) cx.fillRect(Math.round(wx), wy, 1, 2); } });
    } else if (z === 2) { // pantai: sea, islands, bridge
      rect(0, hy - 26, W, 26, '#2f8fc9'); cx.fillStyle = '#bfe9ff';
      for (let i = 0; i < 40; i++) { const x = ((i * 53 - sc * .2 + Math.sin(t + i) * 3) % W + W) % W; cx.fillRect(Math.round(x), hy - 24 + (i * 7) % 22, 3 + i % 3, 1); }
      for (let x = 0; x < W; x++) { const wx = x + sc * .1, h = ridge(wx, .02, .05, .09) * 10 - 4; if (h > 0) rect(x, hy - 26 - h, 1, h, '#5d8f6e'); }
      const deck = hy - 34; rect(0, deck, W, 3, '#d9dde3'); rect(0, deck + 3, W, 1, '#8d99ae');
      eachX(100, sc * .35, 10, x => { rect(x, deck - 40, 4, 66, '#e8ecf1'); rect(x + 4, deck - 40, 1, 66, '#aab4c2'); cx.strokeStyle = 'rgba(240,240,240,.8)'; cx.lineWidth = 1; for (let k = 1; k < 6; k++) { cx.beginPath(); cx.moveTo(x + 2, deck - 38); cx.lineTo(x + 2 - k * 14, deck); cx.moveTo(x + 2, deck - 38); cx.lineTo(x + 2 + k * 14, deck); cx.stroke(); } });
      eachX(420, sc * .35, 10, x => { rect(x, deck - 40, 4, 66, '#e8ecf1'); });
    } else if (z === 3) { // highlands: layered mountains + tea terraces
      for (const [k, col, amp, off, f] of [[0, '#7a5c8e', 30, 44, .08], [1, '#4f6e5a', 22, 26, .18]]) for (let x = 0; x < W; x++) { const wx = x + sc * f, y = hy - off - ridge(wx, .008 + k * .006, .021, .05) * amp; rect(x, y, 1, hy - y, col); rect(x, y, 1, 1, mix(col, '#ffc59a', .5)); }
      for (let x = 0; x < W; x++) { const wx = x + sc * .35, y = hy - 14 - ridge(wx, .03, .07, .11) * 6; for (let yy = Math.round(y); yy < hy; yy++) rect(x, yy, 1, 1, ((yy + Math.round(Math.sin(wx * .05) * 3)) % 3) ? '#3f8f4a' : '#2f6e3a'); }
    } else { // launch site: flat pad, gantry, rocket, searchlights
      rect(0, hy - 6, W, 6, '#2a2f45');
      eachX(250, sc * .25, 50, x => {
        for (let y = hy - 120; y < hy; y += 6) { rect(x, y, 14, 1, '#59607a'); rect(x + ((y / 6) % 2 ? 0 : 7), y, 7, 6, 'rgba(89,96,122,.35)'); }
        rect(x, hy - 120, 1, 120, '#7c86a6'); rect(x + 13, hy - 120, 1, 120, '#59607a');
        rect(x + 22, hy - 104, 12, 104, '#e9edf3'); rect(x + 22, hy - 104, 2, 104, '#ffffff'); rect(x + 24, hy - 116, 8, 12, '#e63946'); rect(x + 26, hy - 122, 4, 6, '#e63946');
        rect(x + 18, hy - 12, 20, 12, '#8d99ae');
      });
      cx.globalAlpha = a * .18; cx.fillStyle = '#fff6c2';
      for (const [ox, ang] of [[W * .2, -.4], [W * .7, .35]]) { cx.beginPath(); cx.moveTo(ox, hy); cx.lineTo(ox + Math.sin(ang + Math.sin(t * .5) * .2) * H - 30, 0); cx.lineTo(ox + Math.sin(ang + Math.sin(t * .5) * .2) * H + 30, 0); cx.fill(); }
    }
    cx.globalAlpha = 1;
  }
  // ---------- subject landmarks: a mid layer between the far zone and the roadside ----------
  const line = (x0, y0, x1, y1, c, w = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let k = 0; k <= n; k++) rect(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, w, w, c); };
  const disc = (x, y, r, c) => { for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); rect(x - w, y + dy, w * 2, 1, c); } };
  const SUBJ = {
    biologi(hy, sc) { // rainforest: buttressed giants, hanging vines, butterflies
      eachX(0, sc * .45, TILE, ox => {
        for (const [tx, h, r] of [[40, 70, 16], [210, 90, 20], [400, 64, 14], [540, 82, 18]]) {
          const x = ox + tx;
          rect(x - 3, hy - h, 6, h, '#5b4130'); rect(x - 3, hy - h, 2, h, '#7a5a40'); rect(x - 7, hy - 8, 14, 8, '#5b4130');
          for (const [dx, dy, k] of [[-r * .7, 4, .8], [r * .7, 4, .8], [0, -2, 1]]) disc(x + dx, hy - h + dy, Math.round(r * k), '#1f6b3a');
          for (const [dx, dy, k] of [[-r * .5, 0, .5], [r * .4, -1, .5], [0, -6, .55]]) disc(x + dx, hy - h + dy, Math.round(r * k), '#2f8a4e');
          for (let v = -1; v <= 1; v += 2) line(x + v * r * .6, hy - h + 6, x + v * r * .6 + Math.sin(t + tx) * 2, hy - h + 30, '#3fae62');
        }
      });
      for (let i = 0; i < 4; i++) { const bx = ((i * 157 - sc * .3 + t * 14) % W + W) % W, by = hy - 40 - (i * 13) % 30 + Math.sin(t * 3 + i) * 5, f = Math.sin(t * 14 + i) > 0; rect(bx, by, 1, 2, '#2b2d42'); rect(bx - 2, by - (f ? 1 : 0), 2, f ? 2 : 1, ['#ffb703', '#ff6bcb', '#a8e6ff', '#ffd23f'][i]); rect(bx + 1, by - (f ? 1 : 0), 2, f ? 2 : 1, ['#ffb703', '#ff6bcb', '#a8e6ff', '#ffd23f'][i]); }
    },
    kimia(hy, sc) { // chemical plant: tanks, chimneys venting coloured smoke, pipes
      eachX(60, sc * .45, 260, x => {
        rect(x, hy - 40, 90, 40, '#7f8a9e'); rect(x, hy - 40, 90, 2, '#a9b3c4'); for (let wx = x + 6; wx < x + 84; wx += 12) rect(wx, hy - 30, 6, 5, '#ffe9a8');
        for (const [cxp, ch, col] of [[x + 14, 74, '#8be08e'], [x + 34, 62, '#c69cff']]) {
          rect(cxp, hy - ch, 7, ch - 40, '#5d6678'); rect(cxp, hy - ch, 7, 3, '#e63946');
          for (let k = 0; k < 6; k++) { const age = (t * .6 + k / 6) % 1; disc(cxp + 3 + age * 22 + Math.sin(age * 6 + k) * 3, hy - ch - 4 - age * 34, 2 + Math.round(age * 5), mix(col, '#ffffff', age * .6)); }
        }
        disc(x + 130, hy - 18, 18, '#d9dde3'); rect(x + 112, hy - 18, 36, 18, '#d9dde3'); disc(x + 124, hy - 26, 4, '#ffffff');
        disc(x + 180, hy - 14, 14, '#c3cad6'); rect(x + 166, hy - 14, 28, 14, '#c3cad6');
        rect(x + 90, hy - 22, 76, 3, '#59607a'); rect(x + 146, hy - 12, 20, 2, '#59607a');
      });
    },
    fizik(hy, sc) { // wind farm + power pylons with sagging cables
      eachX(30, sc * .45, 200, x => {
        for (const [tx, h] of [[0, 80], [70, 66], [130, 74]]) {
          const px = x + tx, py = hy - h;
          rect(px - 1, py, 3, h, '#eef1f5'); rect(px - 1, py, 1, h, '#ffffff');
          for (let b = 0; b < 3; b++) { const an = t * 2.2 + tx + b * 2.094; line(px, py, px + Math.cos(an) * 20, py + Math.sin(an) * 20, '#f4f4f0'); }
          disc(px, py, 2, '#c9d1dc');
        }
      });
      eachX(0, sc * .55, 160, x => {
        line(x + 4, hy, x + 10, hy - 44, '#59607a'); line(x + 16, hy, x + 10, hy - 44, '#59607a'); rect(x + 2, hy - 36, 16, 2, '#59607a'); rect(x + 4, hy - 26, 12, 1, '#59607a');
        for (let k = 0; k <= 20; k++) { const u = k / 20; rect(x + 18 + u * 142, hy - 35 + Math.sin(u * Math.PI) * 9, 1, 1, '#2b2d42'); }
      });
    },
    sains(hy, sc) { // observatory, radio dish, ringed planet in the sky
      const px = W * .22, py = hy * .35; disc(px, py, 9, '#e9c46a'); rect(px - 9, py - 1, 18, 2, '#d4a94f'); line(px - 18, py + 4, px + 18, py - 4, '#f4e3b2');
      eachX(120, sc * .45, 240, x => {
        rect(x, hy - 30, 50, 30, '#d9dde3'); rect(x, hy - 30, 50, 2, '#ffffff'); disc(x + 25, hy - 30, 22, '#eef1f5'); rect(x + 3, hy - 30, 44, 22, '#d9dde3');
        rect(x + 22, hy - 52, 6, 24, '#2b2d42'); rect(x + 20, hy - 8, 10, 8, '#59607a');
        const dx = x + 140; line(dx, hy, dx + 8, hy - 26, '#8d99ae', 2); for (let k = -14; k <= 14; k++) rect(dx + 8 + k, hy - 30 - Math.round(k * k / 22) - k * .4, 1, 3, '#eef1f5'); line(dx + 8, hy - 30, dx + 18, hy - 44, '#8d99ae');
        if ((t * 1.5) % 2 < 1) rect(dx + 17, hy - 46, 3, 3, '#ff4d5e');
      });
    },
    sejarah(hy, sc) { // Melaka: red Stadthuys with clock tower, A Famosa gate, istana roofs
      eachX(40, sc * .45, 320, x => {
        rect(x, hy - 34, 80, 34, '#a8322d'); rect(x, hy - 34, 80, 2, '#c4473f'); for (let wx = x + 5; wx < x + 76; wx += 10) rect(wx, hy - 26, 5, 8, '#f4e3c8');
        rect(x + 90, hy - 50, 18, 50, '#a8322d'); rect(x + 88, hy - 54, 22, 4, '#7a2420'); disc(x + 99, hy - 42, 4, '#f4f4f0'); rect(x + 99, hy - 45, 1, 3, '#2b2d42'); rect(x + 99, hy - 42, 3, 1, '#2b2d42');
        rect(x + 140, hy - 30, 36, 30, '#9a9488'); rect(x + 140, hy - 30, 36, 2, '#bdb6a8'); disc(x + 158, hy - 10, 8, '#3b2a1e'); rect(x + 150, hy - 10, 16, 10, '#3b2a1e');
        for (let k = 0; k < 4; k++) rect(x + 141 + k * 9, hy - 34, 5, 4, '#9a9488');
        for (const [ix, w, h] of [[210, 70, 22], [222, 46, 16]]) { for (let k = 0; k < h; k++) rect(x + ix + k * .9, hy - 24 - h + k, w - k * 1.8, 1, k % 3 ? '#6b3a1e' : '#4a2814'); }
        rect(x + 214, hy - 24, 62, 24, '#c08a52'); for (let k = 0; k < 6; k++) rect(x + 218 + k * 10, hy - 20, 4, 8, '#3b2a1e');
      });
    },
  };
  function drawSubject(id, a, hy, sc) { cx.globalAlpha = a; SUBJ[id](hy, sc); cx.globalAlpha = 1; }

  function drawProps(z, a, ry, sc) { // roadside objects, full speed
    cx.globalAlpha = a;
    for (const p of props) eachX(p.x, sc, 30, x => {
      if (z === 0 || z === 2) { // coconut tree / kampung house
        if (z === 0 && p.k > .66) {
          rect(x, ry - 22, 26, 3, '#b5502f'); rect(x + 2, ry - 25, 22, 3, '#c65f38'); rect(x + 5, ry - 28, 16, 3, '#d46b40');
          rect(x + 3, ry - 19, 20, 11, '#c08a52'); rect(x + 3, ry - 19, 20, 1, '#dba56b'); rect(x + 6, ry - 16, 4, 4, '#3b2a1e'); rect(x + 15, ry - 16, 5, 8, '#5c4033');
          for (const sx of [4, 12, 21]) rect(x + sx, ry - 8, 2, 8, '#7a5a3a');
        } else {
          const h = 26 + p.k * 14, lean = p.k > .5 ? 1 : -1;
          for (let i = 0; i < h; i++) rect(x + 6 + Math.round(Math.sin(i / h * 1.6) * 4 * lean), ry - i, 3, 1, i % 4 ? '#8a6a45' : '#6f5236');
          const tx = x + 6 + Math.round(Math.sin(1.6) * 4 * lean), ty = ry - h, sw = Math.sin(t * 1.5 + p.k * 6);
          cx.fillStyle = '#2f9e4f';
          for (const [dx, dy] of [[-9, 3], [-6, 5], [7, 3], [10, 5], [-3, -2], [4, -2]]) for (let k = 0; k < 8; k++) cx.fillRect(Math.round(tx + 1 + dx * k / 8 + sw * k / 8), Math.round(ty + dy * k / 8 + (k * k) / 14), 2, 1);
          rect(tx - 1, ty, 4, 3, '#6b4a2a');
        }
      } else if (z === 1) { // street lamp + shrub
        rect(x + 4, ry - 30, 2, 30, '#59607a'); rect(x + 4, ry - 30, 8, 2, '#59607a'); rect(x + 10, ry - 29, 4, 2, '#fff3a3');
        rect(x + 14, ry - 6, 10, 6, '#2f8a4e'); rect(x + 15, ry - 8, 8, 2, '#3fae62');
      } else if (z === 3) { // pine
        const h = 22 + p.k * 12;
        for (let i = 0; i < h; i++) { const w2 = Math.round((i / h) * 7) + 1; rect(x + 10 - w2, ry - h + i, w2 * 2, 1, i % 5 === 0 ? '#2f6e3a' : '#235a30'); }
        rect(x + 9, ry - 3, 2, 3, '#5c4033');
      } else { // fuel tanks + blinking light
        rect(x + 2, ry - 14, 16, 14, '#cfd6e0'); rect(x + 2, ry - 14, 16, 2, '#ffffff'); rect(x + 2, ry - 2, 16, 2, '#8d99ae');
        if ((t * 2 + p.k * 3) % 2 < 1) rect(x + 9, ry - 17, 2, 2, '#ff4d5e');
      }
    });
    cx.globalAlpha = 1;
  }

  function frame(ms) {
    const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; t += dt;
    const hud = document.getElementById('hud');
    const r = hud ? hud.getBoundingClientRect() : { left: 0, width: innerWidth, bottom: innerHeight * .5 };
    Vy = Math.round((r.bottom - 4) / PX); // road top sits at the bottom of the HUD strip
    const prev = dist; dist += (target - dist) * Math.min(1, dt * 1.9); if (Math.abs(target - dist) < .5) dist = target;
    const boostV = (dist - prev) * PXM / Math.max(dt, .001);
    stalled = Math.max(0, stalled - dt);
    const tier = tierAt(dist);
    if (tier !== shown) {
      const up = tier > shown; shown = tier;
      if (!up) { shakeP = Math.max(shakeP, 7); flash = .5; flashCol = '120,120,140'; for (let i = 0; i < 30; i++) P(Vx + (rnd() - .5) * 40, Vy - rnd() * 30, (rnd() - .5) * 40, -10 - rnd() * 30, 1.2, '#4a4e69', 3, -8); api.onDowngrade?.(tier, VEH[tier]); }
      if (up) { pop = 1; flash = .8; flashCol = '255,255,255'; shakeP = Math.max(shakeP, 6); for (let i = 0; i < 50; i++) { const ang = rnd() * 6.28, v = 40 + rnd() * 90; P(Vx, Vy - 12, Math.cos(ang) * v, Math.sin(ang) * v, .6 + rnd() * .5, ['#ffffff', '#ffd23f', '#a8e6ff'][i % 3], 2, 0, 1); } api.onUpgrade?.(tier, VEH[tier]); }
    }
    const v = VEH[shown], sc = 2;
    const base = (stalled > 0 ? 4 : v.spd) * (calm ? .4 : 1);
    alt += (Math.min(v.fly || 0, Vy * .4) - alt) * Math.min(1, dt * 1.6); // take off / land smoothly
    subK = Math.min(1, subK + dt * 1.2);
    cruise += (base + boostV) * dt;
    wheelA += (base + boostV) * dt / 6;
    lunge += (Math.max(-34, Math.min(46, (target - dist) * PXM * .25)) - lunge) * Math.min(1, dt * 6);
    slide *= Math.exp(-dt * 3);
    Vx = Math.round((r.left + r.width * .3) / PX + lunge - slide);

    shakeP *= Math.exp(-dt * 5); flash *= Math.exp(-dt * 4); pop *= Math.exp(-dt * 4);
    const amp = calm ? 0 : shakeP + tens * 1.8;
    const ox = (rnd() - .5) * 2 * amp, oy = (rnd() - .5) * 2 * amp;
    const wrap = document.querySelector('.wrap');
    const tf = amp > .2 ? `translate(${Math.round(ox * PX * .6)}px,${Math.round(oy * PX * .6)}px)` : '';
    if (wrap) wrap.style.transform = tf;
    const ov = document.getElementById('ov'); if (ov) ov.style.transform = tf;
    cx.save(); cx.translate(Math.round(ox), Math.round(oy));
    let zw = [[0, 1]];
    if (api.custom) { cx.fillStyle = '#10131c'; cx.fillRect(-10, -10, W + 20, H + 20); api.custom(cx, W, H, dt, t, PX); } else {

    // sky: blend zone gradients
    zw = zoneWeights(dist);
    const top = zw.reduce((c, [i, w], k) => k ? mix(c, ZONES[i].top, w) : ZONES[i].top, ''), bot = zw.reduce((c, [i, w], k) => k ? mix(c, ZONES[i].bot, w) : ZONES[i].bot, '');
    const g = cx.createLinearGradient(0, 0, 0, Vy); g.addColorStop(0, top); g.addColorStop(1, bot);
    cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, Vy + 20);
    const night = zw.reduce((s, [i, w]) => s + (i === 4 ? w : 0), 0), dusk = zw.reduce((s, [i, w]) => s + (i === 3 ? w : 0), 0);
    if (night > 0) for (const s of stars) eachX(s.x, cruise * .01, 2, x => { cx.globalAlpha = night * (.4 + .6 * Math.abs(Math.sin(t * 2 + s.b * 9))); rect(x, s.y * (Vy - 40), s.b > .85 ? 2 : 1, s.b > .85 ? 2 : 1, '#ffffff'); });
    cx.globalAlpha = 1;
    // sun / moon with glow
    const sunX = W * .78, sunY = Vy * (.25 + dusk * .45), sunC = night > .5 ? '#f1efe4' : dusk > .3 ? '#ffb46b' : '#fff1a8';
    const sg = cx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 46); sg.addColorStop(0, sunC + 'cc'); sg.addColorStop(1, sunC + '00');
    cx.fillStyle = sg; cx.fillRect(sunX - 50, sunY - 50, 100, 100);
    for (let dy = -10; dy <= 10; dy++) { const w2 = Math.round(Math.sqrt(100 - dy * dy)); rect(sunX - w2, sunY + dy, w2 * 2, 1, dy < -4 ? mix(sunC, '#ffffff', .4) : sunC); }
    // clouds
    for (const c of clouds) eachX(c.x, cruise * c.f + t * 3, c.s.width, x => { cx.globalAlpha = 1 - night * .7; cx.drawImage(c.s, x, Math.round(8 + c.y * (Vy * .5))); });
    cx.globalAlpha = 1;
    // far + props, cross-faded between zones
    for (const [i, w] of zw) drawFar(i, w, Vy - 2, cruise);
    if (subPrev && subK < 1) drawSubject(subPrev, 1 - subK, Vy - 2, cruise);
    if (subCur) drawSubject(subCur, subK, Vy - 2, cruise);
    for (const [i, w] of zw) { const tz = ZONES[i].tint; if (tz) { cx.globalAlpha = w; rect(-10, 0, W + 20, Vy, tz); cx.globalAlpha = 1; } }
    for (const [i, w] of zw) drawProps(i, w, Vy, cruise);

    // road, kerb and the deep ground the UI sits on
    rect(-10, Vy, W + 20, 18, '#3b3e48');
    cx.fillStyle = '#464a56'; for (let i = 0; i < 70; i++) cx.fillRect(Math.round(((i * 37 - cruise) % W + W) % W), Vy + 2 + (i * 5) % 15, 1, 1);
    rect(-10, Vy, W + 20, 1, '#f4f4f0'); rect(-10, Vy + 17, W + 20, 1, '#f4f4f0');
    cx.fillStyle = '#f4f4f0'; for (let x = -(cruise % 24); x < W; x += 24) cx.fillRect(Math.round(x), Vy + 9, 12, 1);
    for (let x = -(cruise % 8); x < W + 8; x += 8) { rect(x, Vy + 18, 4, 3, '#ffd23f'); rect(x + 4, Vy + 18, 4, 3, '#1b1b22'); }
    const dg = cx.createLinearGradient(0, Vy + 21, 0, H); dg.addColorStop(0, '#1f2a3a'); dg.addColorStop(1, '#080b12');
    cx.fillStyle = dg; cx.fillRect(-10, Vy + 21, W + 20, H);
    cx.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 90; i++) cx.fillRect(((i * 71 - cruise * .5) % W + W) % W | 0, Vy + 26 + (i * 53) % Math.max(1, H - Vy - 26), 2, 1);
    // km posts: placed by real distance, so they only move when you earn metres
    for (let k = Math.max(1, Math.floor((dist - 1200) / 1000)); k < dist / 1000 + 3; k++) {
      const x = Math.round(Vx + (k * 1000 - dist) * PXM);
      if (x < -20 || x > W + 20) continue;
      rect(x, Vy - 14, 3, 14, '#f4f4f0'); rect(x, Vy - 14, 3, 3, '#e63946');
      rect(x - 5, Vy - 24, 13, 9, '#0d7a43'); rect(x - 5, Vy - 24, 13, 1, '#ffffff');
      cx.font = '7px Silkscreen, monospace'; cx.textAlign = 'center'; cx.fillStyle = '#ffffff'; cx.fillText(k, x + 1.5, Vy - 17);
    }

    // exhaust, dust, boost flames, speed streaks
    const iw = v.img.width * sc, ih = v.img.height * sc, flying = alt > 6, hover = alt + (flying ? Math.sin(t * 2.2) * 2 : 0);
    const vy0 = Vy + 13 - v.foot * sc - hover; // body top so wheels sit in the road
    emitAcc += dt * (calm ? 12 : 45);
    const boosting = target - dist > 30;
    while (emitAcc > 1) {
      emitAcc--;
      const rx = Vx - iw / 2, ey = vy0 + ih * .7;
      if (v.exhaust === 'rocket' || boosting) { const c = boosting ? ['#a8e6ff', '#ffffff', '#ffd23f', '#ff9f1c'][rnd() * 4 | 0] : ['#ffb703', '#ff9f1c', '#e63946'][rnd() * 3 | 0]; P(rx + 2, ey + (rnd() - .5) * 6, -60 - rnd() * 80 - boostV * .3, (rnd() - .5) * 14, .35, c, 2); }
      if (v.exhaust === 'jet') P(rx + 4, vy0 + ih * .5, -50 - boostV * .3, 0, .7, '#ffffff', 1);
      if (!flying) P(rx + 4, Vy + 12, -base - boostV * .2 - rnd() * 20, -rnd() * 10, .5, stalled > 0 ? '#4a4e69' : '#9a9aa8', 1 + (rnd() * 2 | 0), -8);
    }
    if (boosting && !calm) for (let i = 0; i < 2; i++) P(W + 5, Vy - rnd() * Vy * .9, -500 - rnd() * 300, 0, .6, 'rgba(255,255,255,.75)', 1, 0, 2);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      cx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
      if (p.wdt === 2) rect(p.x, p.y, 10 + (p.vx < -650 ? 10 : 0), 1, p.col); else rect(p.x, p.y, p.s, p.s, p.col);
    }
    cx.globalAlpha = 1;

    // vehicle: body bobs on suspension, wheels stay planted and spin
    const s = sc * (1 + pop * .45), bw = Math.round(v.img.width * s), bh = Math.round(v.img.height * s);
    const bob = flying ? 0 : stalled > 0 ? Math.round(Math.sin(t * 40)) : Math.round(Math.sin(t * (14 + shown * 2)) * .6);
    const bx = Math.round(Vx - bw / 2), by = Math.round(Vy + 13 - v.foot * s - hover + bob - pop * 6);
    const shw = Math.max(6, (iw - 8) * (1 - alt / 90)); rect(Vx - shw / 2, Vy + 13, shw, 2, `rgba(0,0,0,${.35 - alt / 250})`); // shadow shrinks as it climbs
    cx.drawImage(v.img, bx, by, bw, bh);
    if (alt < 10) for (const [wx, wy, wr] of v.wheels) wheel(bx + (wx + 1) * s, by + (wy + 1) * s - bob, wr, wheelA, Math.round(s));
    // floating "+1.10 km"
    cx.textAlign = 'center'; cx.font = '700 11px Silkscreen, monospace';
    for (let i = texts.length - 1; i >= 0; i--) {
      const x = texts[i]; x.life -= dt; if (x.life <= 0) { texts.splice(i, 1); continue; }
      x.y -= 16 * dt; cx.globalAlpha = Math.min(1, x.life * 2);
      cx.fillStyle = OUT; cx.fillText(x.txt, x.x + 1, x.y + 1); cx.fillStyle = x.col; cx.fillText(x.txt, x.x, x.y);
    }
    cx.globalAlpha = 1;
    }
    cx.restore();
    // tension vignette + flash
    if (tens > .02) {
      const pulse = .55 + .35 * Math.sin(t * (8 + tens * 12));
      const rg = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .25, W / 2, H / 2, Math.max(W, H) * .7);
      rg.addColorStop(0, 'rgba(255,40,60,0)'); rg.addColorStop(1, `rgba(255,40,60,${Math.min(.85, tens * pulse * 1.3)})`);
      cx.fillStyle = rg; cx.fillRect(0, 0, W, H);
    }
    if (flash > .02) { cx.fillStyle = `rgba(${flashCol},${flash * .6})`; cx.fillRect(0, 0, W, H); }
    // live HUD
    const ea = document.getElementById('dist');
    if (ea) {
      ea.textContent = fmt(dist);
      const ev = document.getElementById('veh'), nb = document.getElementById('nextbar'), nt = document.getElementById('nexttxt'), n = VEH[shown + 1];
      if (ev) ev.textContent = name(v) + ' · ' + name(ZONES[zw[zw.length - 1][0]]);
      if (nb) nb.style.width = (n ? Math.min(100, (dist - v.at) / (n.at - v.at) * 100) : 100) + '%';
      if (nt) nt.textContent = n ? `${api.lang === 'en' ? 'Next' : 'Seterusnya'}: ${name(n)} · ${fmt(n.at - dist)}` : (api.lang === 'en' ? 'Top speed!' : 'Laju maksimum!');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  Object.defineProperty(api, 'dist', { get: () => target }); // a real getter (Object.assign would freeze the value)
  Object.defineProperty(api, 'subject', { get: () => subCur, set: id => { id = SUBJ[id] ? id : null; if (id !== subCur) { subPrev = subCur; subCur = id; subK = subPrev ? 0 : 1; } } });
  return Object.assign(api, {
    fmt, name,
    reset(d = 0) { dist = target = d; shown = tierAt(d); alt = Math.min(VEH[shown].fly || 0, Vy * .4); pop = tens = lunge = slide = stalled = 0; parts.length = texts.length = 0; },
    boost(m) {
      target += m; shakeP = Math.max(shakeP, 2); flash = Math.max(flash, .2); flashCol = '255,240,180';
      texts.push({ txt: '+' + fmt(m), x: Vx + 10, y: Vy - 40, life: 1.4, col: '#ffd23f' });
      for (let i = 0; i < 24; i++) P(Vx - 20, Vy + 4, -80 - rnd() * 120, -rnd() * 60, .6, ['#ffd23f', '#ffffff', '#8be08e'][i % 3], 2, 120);
    },
    // wrong answer: lose distance (can drop you a vehicle tier), knocked backwards
    setback(m) {
      if (m <= 0) return;
      target = Math.max(0, target - m); shakeP = Math.max(shakeP, 5); flash = .35; flashCol = '255,77,94';
      texts.push({ txt: '-' + fmt(m), x: Vx, y: Vy - 40, life: 1.4, col: '#ff4d5e' });
    },
    brake() { shakeP = Math.max(shakeP, 3.5); slide = 14; for (let i = 0; i < 10; i++) P(Vx - 10 + rnd() * 30, Vy + 10, (rnd() - .2) * 40, -10 - rnd() * 20, .9, '#4a4e69', 3, -10); },
    stall() { shakeP = Math.max(shakeP, 8); slide = 24; stalled = 1.6; flash = .6; flashCol = '230,57,70'; for (let i = 0; i < 20; i++) P(Vx - 16 + rnd() * 32, Vy - 10, (rnd() - .5) * 50, -20 - rnd() * 30, 1.3, '#2b2d42', 3, -6); },
    boom() { shakeP = Math.max(shakeP, 14); flash = 1; flashCol = '255,159,28'; for (let i = 0; i < 100; i++) { const a = rnd() * 6.283, v = 40 + rnd() * 160; P(W / 2, Vy * .6, Math.cos(a) * v, Math.sin(a) * v, .6 + rnd() * .8, ['#ffd23f', '#ff9f1c', '#e63946', '#ffffff', '#4a4e69'][i % 5], 1 + (rnd() * 3 | 0), 50); } },
    shake(p) { shakeP = Math.max(shakeP, p); },
    tension(x) { tens = Math.max(0, Math.min(1, x)); },
  });
})();
