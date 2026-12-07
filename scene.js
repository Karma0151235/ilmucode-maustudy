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
    { ms: 'Kapal Terbang', en: 'Plane', at: 6800, A: '#3a86ff', spd: 120, fly: .4, map: ['...AA...................................', '...AAA..................................', '...AAAA.................................', '...AAAAA................................', '...WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW....', '..WWWWWLWWLWWLWWLWWLWWLWWLWWLWWWWWWWLL..', '..WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW.', '...WWWWWWWWWWWWAAAAAAAAAAWWWWWWWWWWWWW..', '..................AAAAAA................', '....................AA..................'], wheels: [[12, 11, 2], [30, 11, 2]], exhaust: 'jet' },
    { ms: 'Roket', en: 'Rocket', at: 8500, A: '#e63946', spd: 160, fly: .55, map: ['....AA..............................', '....AAA.............................', '....AAAWWWWWWWWWWWWWWWWWWWWWWWWAA...', '....AAWWWWWWLLLWWWWWWWWWWWWWWWWAAAA.', '....AWWWWWWLLLLLWWWWWWAWWWWWWWWAAAAA', '....AAWWWWWWLLLWWWWWWWWWWWWWWWWAAAA.', '....AAAWWWWWWWWWWWWWWWWWWWWWWWWAA...', '....AAA.............................', '....AA..............................', '......GGGGGGGGGGGGGGGGGGGGGGGG......'], wheels: [[10, 11, 2], [26, 11, 2]], exhaust: 'rocket' },
    { ms: 'Kapal Angkasa', en: 'Spaceship', at: 10500, A: '#8b5cf6', spd: 220, fly: .7, map: ['..............LLLLLL..................', '............LLWWLLLLLL................', '...........LLLLLLLLLLLLL..............', '..PP....AAAAAAAAAAAAAAAAAAAAAA........', '..PPPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA...', '..PPAAAYAAAAAYAAAAAYAAAAAYAAAAAAAAAAAA', '..PPPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA...', '..PP....TTTTTTTTTTTTTTTTTTTTTT........'], wheels: [], exhaust: 'rocket' },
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
    { at: 8000, ms: 'Tanah Tinggi', en: 'Highlands', top: '#3c3f8f', bot: '#ff9a62', tint: 'rgba(255,120,60,.10)', dusk: true },
    { at: 10500, ms: 'Tapak Pelancaran', en: 'Launch Site', top: '#05061a', bot: '#26306e', tint: 'rgba(10,20,70,.30)', night: true },
  ];
  const XF = 700; // crossfade length in metres
  function zoneWeights(d, Z = ZONES) {
    let i = 0; while (i + 1 < Z.length && d >= Z[i + 1].at) i++;
    const n = Z[i + 1], k = n ? Math.max(0, (d - (n.at - XF)) / XF) : 0;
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
  let Z = ZONES, alt = 0, subCur = null, subPrev = null, subK = 1;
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

  // ---------- themed worlds: a subject can replace the road's zones with its own eras ----------
  // Pixel-art rules used here: hue-shifted ramps (light warms toward yellow, shadow cools toward blue),
  // atmospheric perspective (far layers fade toward the horizon colour, less contrast), silhouettes first,
  // detail only on near layers, checker dither for soft transitions.
  let HZ = '#ffe2b0'; // horizon colour this frame, set in frame()
  const lite = (c, k) => mix(mix(c, '#fff1b8', k * .5), '#ffffff', k * .2);
  const dark = (c, k) => mix(mix(c, '#232a5c', k * .55), '#000000', k * .2);
  const fogc = (c, d) => mix(c, HZ, d);
  function dith(x, y, w, h, c, phase = 0) { cx.fillStyle = c; for (let j = 0; j < h; j++) for (let i = (j + phase) & 1; i < w; i += 2) cx.fillRect(Math.round(x + i), Math.round(y + j), 1, 1); }
  // A lit block: highlight on the left edge and top, shadow on the right edge (light from the upper left).
  function blk(x, y, w, h, c) { rect(x, y, w, h, c); rect(x, y, Math.max(1, w * .18), h, lite(c, .35)); rect(x + w - Math.max(1, w * .22), y, Math.max(1, w * .22), h, dark(c, .3)); rect(x, y, w, 1, lite(c, .55)); }
  const ridgeFill = (hy, sc, f, amp, off, col, a = .011, top) => { for (let x = 0; x < W; x++) { const y = hy - off - ridge(x + sc * f, a, a * 2.4, a * 5.6) * amp; rect(x, y, 1, hy - y, col); if (top) rect(x, y, 1, 1, top); } };
  function tri(cxp, base, h, w, c) { for (let k = 0; k < h; k++) { const half = (w / 2) * (1 - k / h); rect(cxp - half, base - k, half, 1, lite(c, .25)); rect(cxp, base - k, half, 1, dark(c, .25)); } } // lit left face, shaded right face
  function flag(x, y, sc) { // Jalur Gemilang, waving
    for (let i = 0; i < 16; i++) { const wv = Math.round(Math.sin(t * 6 + i * .5) * 1.2);
      for (let j = 0; j < 10; j++) rect(x + i, y + j + wv, 1, 1, i < 7 && j < 5 ? (Math.hypot(i - 3, j - 2.2) < 2 && i < 4 ? '#ffd23f' : '#1d3a8a') : j % 2 ? '#f4f4f0' : '#d62828'); }
    rect(x - 1, y, 1, 26, '#c9d1dc');
  }

  const THEMES = {
    sejarah: [
      { at: 0, ms: 'Zaman Prasejarah', en: 'Prehistoric Age', top: '#8db4d6', bot: '#f2d6a2',
        far(hy, sc) { // limestone karst towers like Gua Niah, fading into haze
          for (const [f, amp, off, k, a] of [[.08, 26, 52, .55, .02], [.16, 20, 34, .35, .028]]) for (let x = 0; x < W; x++) {
            const wx = x + sc * f, h = Math.max(0, ridge(wx, a, a * 2.1, a * 4.7)) * amp * 1.6, y = hy - off - h;
            rect(x, y, 1, hy - y, fogc('#7f8f86', k)); if (h > 4 && (wx | 0) % 7 === 0) rect(x, y + 3, 1, h * .6, fogc('#5e6e66', k)); // vertical rock streaks
          }
          ridgeFill(hy, sc, .3, 6, 10, '#4f7a4a', .03, '#6f9a5a');
          eachX(180, sc * .3, 70, x => { // cave mouth with firelight inside
            disc(x + 30, hy - 40, 26, '#8c8a7a'); rect(x + 4, hy - 40, 52, 40, '#8c8a7a'); rect(x + 4, hy - 40, 8, 40, lite('#8c8a7a', .3)); rect(x + 48, hy - 40, 8, 40, dark('#8c8a7a', .35));
            disc(x + 30, hy - 14, 13, '#1c1612'); rect(x + 17, hy - 14, 26, 14, '#1c1612');
            const fl = .5 + .5 * Math.sin(t * 9) * Math.sin(t * 13); cx.globalAlpha *= .5 + fl * .4; disc(x + 30, hy - 6, 7, '#ff9f1c'); cx.globalAlpha /= .5 + fl * .4;
            for (const [px, py, c] of [[22, 30, '#b5502f'], [36, 34, '#b5502f'], [28, 26, '#e9c46a']]) rect(x + px, hy - py, 3, 2, c); // ochre cave paintings
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { // campfire with smoke
            for (let i = 0; i < 5; i++) rect(x + 2 + i * 3, ry - 3 + (i % 2), 4, 2, '#5c4033');
            const f = Math.sin(t * 14 + p.k * 9); disc(x + 9, ry - 6, 3 + (f > 0 ? 1 : 0), '#ff9f1c'); disc(x + 9, ry - 7, 2, '#ffd23f'); rect(x + 9, ry - 11 - (f > 0 ? 1 : 0), 1, 2, '#fff3a3');
            for (let k = 0; k < 4; k++) { const age = (t * .5 + k / 4) % 1; dith(x + 8 + age * 6, ry - 14 - age * 22, 3 + age * 3, 3, mix('#9a9aa8', HZ, age)); }
          } else if (p.k < .65) { // batu hidup (menhirs)
            for (const [dx, h] of [[0, 18], [9, 26], [18, 14]]) { blk(x + dx, ry - h, 6, h, '#8d8f86'); rect(x + dx + 1, ry - h - 1, 4, 1, '#a9ab9f'); }
          } else { // tree fern
            rect(x + 9, ry - 20, 2, 20, '#5c4033');
            for (const s of [-1, 1]) for (let k = 0; k < 10; k++) rect(x + 10 + s * k, ry - 20 + (k * k) / 12, 1, 2, k % 2 ? '#2f8a4e' : '#3fae62');
          }
        } },
      { at: 2000, ms: 'Tamadun Awal', en: 'Early Civilisations', top: '#5fa8de', bot: '#f7deac',
        far(hy, sc) {
          ridgeFill(hy, sc, .06, 8, 12, fogc('#e2b874', .45), .012);
          eachX(60, sc * .12, 220, x => { tri(x + 50, hy - 12, 70, 140, fogc('#e0b56b', .3)); tri(x + 150, hy - 12, 46, 92, fogc('#e0b56b', .4)); for (let k = 8; k < 66; k += 6) rect(x + 50 - 70 * (1 - k / 70), hy - 12 - k, 140 * (1 - k / 70), 1, fogc('#c99a52', .3)); });
          eachX(400, sc * .22, 120, x => { // ziggurat: stepped tiers with a stair
            for (let k = 0; k < 4; k++) blk(x + k * 10, hy - 18 - k * 12, 110 - k * 20, 12, fogc('#c48a4f', .15));
            for (let k = 0; k < 46; k += 2) rect(x + 52, hy - 4 - k, 6, 1, '#e8c08a');
          });
          ridgeFill(hy, sc, .3, 5, 4, '#e9c58c', .025, '#f6dcae');
        },
        props(ry, sc, p, x) {
          if (p.k < .5) { // date palm
            const h = 28 + p.k * 16; for (let i = 0; i < h; i++) rect(x + 9, ry - i, 3, 1, i % 3 ? '#9a6a3a' : '#7a5230');
            for (const [dx, dy] of [[-10, 4], [-7, 7], [9, 4], [11, 7], [-4, -2], [5, -2]]) for (let k = 0; k < 9; k++) rect(x + 10 + dx * k / 9, ry - h + dy * k / 9 + k * k / 16, 2, 1, k > 5 ? '#4f8f3a' : '#3f7a2e');
            for (const dx of [8, 11]) disc(x + dx, ry - h + 3, 1, '#b5502f');
          } else if (p.k < .75) { // obelisk with hieroglyph marks
            blk(x + 6, ry - 34, 8, 34, '#d8b27a'); tri(x + 10, ry - 34, 5, 8, '#f0cf8f'); for (let k = 0; k < 5; k++) rect(x + 9, ry - 30 + k * 6, 2, 2, '#8a6a3a');
          } else { blk(x + 2, ry - 9, 9, 9, '#c06a3a'); blk(x + 13, ry - 7, 7, 7, '#a85a30'); rect(x + 4, ry - 11, 5, 2, '#c06a3a'); } // clay jars
        } },
      { at: 5000, ms: 'Yunani & Rom', en: 'Greece & Rome', top: '#4a9be0', bot: '#dcefff',
        far(hy, sc) {
          rect(0, hy - 22, W, 22, fogc('#2f7fc0', .25)); dith(0, hy - 22, W, 2, fogc('#8fc6ee', .2));
          for (let i = 0; i < 30; i++) { const x = ((i * 61 - sc * .1) % W + W) % W; rect(x, hy - 20 + (i * 7) % 16, 3, 1, '#bfe2ff'); }
          ridgeFill(hy - 18, sc, .1, 10, 0, fogc('#6f8f5e', .35), .02);
          eachX(80, sc * .2, 200, x => { // Colosseum: three arcaded tiers, the broken side lower
            const base = hy - 6;
            for (let tier = 0; tier < 3; tier++) { const y = base - 16 * (tier + 1), w = 180 - (tier === 2 ? 60 : 0);
              rect(x, y, w, 16, fogc('#d9b98a', .2)); rect(x, y, w, 2, fogc('#efd6ae', .15));
              for (let ax = x + 6; ax < x + w - 8; ax += 14) { disc(ax + 4, y + 7, 4, fogc('#7a5c3e', .25)); rect(ax, y + 7, 9, 9, fogc('#7a5c3e', .25)); }
            }
          });
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 120, x => { // Greek temple: pediment, fluted columns, steps
            const b = hy - 2; blk(x - 6, b - 6, 112, 6, '#e8e4da'); blk(x - 2, b - 10, 104, 4, '#f2efe6');
            for (let k = 0; k < 7; k++) { const cxp = x + 4 + k * 15; rect(cxp, b - 44, 8, 34, '#f4f1e8'); rect(cxp, b - 44, 2, 34, '#ffffff'); rect(cxp + 6, b - 44, 2, 34, '#c9c3b4'); rect(cxp + 3, b - 44, 1, 34, '#dcd7ca'); rect(cxp - 1, b - 46, 10, 2, '#e2ddd0'); }
            rect(x - 2, b - 52, 104, 6, '#e8e4da'); rect(x - 2, b - 52, 104, 1, '#ffffff'); tri(x + 50, b - 52, 14, 108, '#efeae0');
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .55) { const h = 30 + p.k * 20; for (let i = 0; i < h; i++) { const w2 = Math.round(Math.sin(Math.min(1, i / h * 1.3) * 3.1) * 4) + 1; rect(x + 10 - w2, ry - i, w2 * 2, 1, i % 4 ? '#2d5a34' : '#22482a'); } rect(x + 9, ry - 3, 2, 3, '#5c4033'); } // cypress
          else if (p.k < .8) { blk(x + 4, ry - 22 + (p.k * 30 | 0) % 8, 9, 22 - (p.k * 30 | 0) % 8, '#ece8de'); rect(x + 2, ry - 3, 13, 3, '#d8d2c4'); } // broken column
          else { disc(x + 9, ry - 9, 5, '#c0673a'); rect(x + 7, ry - 17, 4, 4, '#c0673a'); rect(x + 6, ry - 17, 6, 1, '#a85a30'); rect(x + 5, ry - 10, 8, 1, '#1b1b22'); } // amphora
        } },
      { at: 8000, ms: 'Kesultanan Melayu Melaka', en: 'Melaka Sultanate', top: '#4f8fd0', bot: '#ffd59a', dusk: true,
        far(hy, sc) {
          rect(0, hy - 26, W, 26, fogc('#2f86b8', .2));
          for (let i = 0; i < 36; i++) { const x = ((i * 53 - sc * .15 + Math.sin(t + i) * 2) % W + W) % W; rect(x, hy - 24 + (i * 7) % 22, 3 + i % 3, 1, '#ffe2a8'); }
          eachX(120, sc * .18, 60, x => { // jong: hull, two masts, battened junk sails
            const y = hy - 14 + Math.round(Math.sin(t * 1.5 + x) * 1);
            for (let k = 0; k < 7; k++) rect(x + k, y + k, 50 - k * 2, 1, k < 2 ? '#8a5a30' : '#5c3a1e');
            for (const [mx, h] of [[16, 34], [32, 26]]) { rect(x + mx, y - h, 1, h, '#3b2a1e'); for (let k = 0; k < h - 4; k += 4) rect(x + mx - 8, y - h + 2 + k, 16 - (k > h / 2 ? 2 : 0), 3, k % 8 ? '#c9814a' : '#b06a38'); }
          });
          ridgeFill(hy - 24, sc, .1, 12, 0, fogc('#4f7a4a', .35), .015);
        },
        mid(hy, sc) {
          eachX(320, sc * .38, 130, x => { // istana: stilts, timber walls, tiered roofs
            const b = hy - 2;
            for (let k = 0; k < 8; k++) rect(x + 6 + k * 15, b - 12, 3, 12, '#4a2c16');
            blk(x, b - 34, 124, 22, '#a86a38'); for (let k = 0; k < 9; k++) rect(x + 8 + k * 13, b - 28, 5, 10, '#3b2416');
            for (const [y, w, h] of [[b - 34, 136, 14], [b - 48, 100, 12], [b - 60, 64, 10]]) for (let k = 0; k < h; k++) rect(x + 62 - w / 2 + k * 1.6, y - k, w - k * 3.2, 1, k % 3 ? '#6b3a1e' : '#4a2814');
            rect(x + 61, b - 76, 2, 6, '#ffd23f');
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .6) { const h = 26 + p.k * 14, lean = p.k > .3 ? 1 : -1; for (let i = 0; i < h; i++) rect(x + 6 + Math.round(Math.sin(i / h * 1.6) * 4 * lean), ry - i, 3, 1, i % 4 ? '#8a6a45' : '#6f5236');
            const tx = x + 6 + Math.round(Math.sin(1.6) * 4 * lean), ty = ry - h; for (const [dx, dy] of [[-9, 3], [-6, 5], [7, 3], [10, 5], [-3, -2], [4, -2]]) for (let k = 0; k < 8; k++) rect(tx + 1 + dx * k / 8, ty + dy * k / 8 + k * k / 14, 2, 1, '#2f9e4f'); }
          else { rect(x + 8, ry - 22, 2, 22, '#4a2c16'); const f = .6 + .4 * Math.sin(t * 10 + p.k * 5); disc(x + 9, ry - 24, 2, '#ffd23f'); cx.globalAlpha *= .3 * f; disc(x + 9, ry - 24, 6, '#ffb703'); cx.globalAlpha /= .3 * f; } // pelita lamp post
        } },
      { at: 10500, ms: 'Merdeka & Malaysia', en: 'Merdeka & Malaysia', top: '#26306e', bot: '#ff9a6b', night: true,
        far(hy, sc) {
          eachX(40, sc * .1, 260, x => { // KL skyline: twin towers + KL Tower, lit windows
            const TH = Math.min(110, hy * .62); for (const tx of [x + 60, x + 86]) { for (let k = 0; k < 6; k++) rect(tx + k, hy - TH + k * 4, 14 - k * 2, TH - k * 4, fogc('#3a4370', .25)); rect(tx + 6, hy - TH - 14, 2, 14, '#c9d1dc'); for (let wy = hy - TH + 10; wy < hy - 4; wy += 4) rect(tx + 3, wy, 8, 1, (wy * 7 + tx) % 5 < 2 ? '#ffe9a8' : '#59607a'); }
            rect(x + 74, hy - TH * .58, 12, 3, '#59607a');
            rect(x + 180, hy - 96, 4, 96, fogc('#4a527e', .3)); disc(x + 182, hy - 96, 6, fogc('#5d6690', .25)); rect(x + 181, hy - 112, 2, 14, '#c9d1dc'); if ((t * 2) % 2 < 1) rect(x + 181, hy - 113, 2, 2, '#ff4d5e');
            for (let bx = x; bx < x + 240; bx += 22) { const h = 20 + ((bx * 13) % 30); rect(bx, hy - h, 18, h, fogc('#2c3458', .2)); for (let wy = hy - h + 3; wy < hy - 2; wy += 4) rect(bx + 3, wy, 12, 1, (wy + bx) % 3 ? '#3e4870' : '#ffd98a'); }
          });
          if (!calm) for (let k = 0; k < 2; k++) { const ph = (t * .35 + k * .5) % 1, fx = ((k * 211 + Math.floor(t * .35 + k * .5) * 97) % W), fy = 30 + k * 14; // fireworks
            if (ph < .25) rect(fx, Vy - ph / .25 * (Vy - fy), 1, 3, '#fff3a3'); else for (let a = 0; a < 12; a++) { const r = (ph - .25) * 50; rect(fx + Math.cos(a * .52) * r, fy + Math.sin(a * .52) * r + (ph - .25) * 12, 2, 2, ['#ffd23f', '#ff6bcb', '#a8e6ff'][a % 3]); } }
        },
        mid(hy, sc) {
          eachX(300, sc * .38, 150, x => { // Bangunan Sultan Abdul Samad: brick, white bands, arches, copper domes, clock tower
            const b = hy - 2; blk(x, b - 30, 140, 30, '#b5502f');
            for (let k = 0; k < 140; k += 4) rect(x + k, b - 30, 2, 1, '#f4f1e8'); rect(x, b - 18, 140, 2, '#f4f1e8');
            for (let k = 6; k < 134; k += 10) { disc(x + k + 3, b - 10, 3, '#3b2416'); rect(x + k, b - 10, 7, 8, '#3b2416'); }
            for (const dx of [10, 126]) { blk(x + dx - 6, b - 46, 12, 16, '#b5502f'); disc(x + dx, b - 48, 6, '#3fa37e'); rect(x + dx, b - 58, 1, 5, '#ffd23f'); }
            blk(x + 62, b - 74, 16, 44, '#b5502f'); rect(x + 62, b - 50, 16, 2, '#f4f1e8'); disc(x + 70, b - 64, 4, '#f4f1e8'); rect(x + 70, b - 66, 1, 2, '#1b1b22'); rect(x + 70, b - 64, 2, 1, '#1b1b22');
            disc(x + 70, b - 78, 8, '#3fa37e'); disc(x + 68, b - 80, 3, '#7fd3b0'); rect(x + 70, b - 92, 1, 6, '#ffd23f');
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .5) flag(x + 4, ry - 26, sc);
          else { rect(x + 4, ry - 30, 2, 30, '#59607a'); rect(x + 4, ry - 30, 8, 2, '#59607a'); rect(x + 10, ry - 29, 4, 2, '#fff3a3'); cx.globalAlpha *= .25; disc(x + 12, ry - 26, 6, '#ffe9a8'); cx.globalAlpha /= .25; }
        } },
    ],
    biologi: [
      { at: 0, ms: 'Dunia Sel', en: 'Cell World', top: '#a9dcd6', bot: '#f6d9e4', noSky: true,
        far(hy, sc) { // drifting animal cells: membrane, cytoplasm, nucleus, mitochondria
          for (let k = 0; k < 6; k++) { const x = ((k * 137 - sc * .05 + t * 4) % (W + 120) + W + 120) % (W + 120) - 60, y = 20 + (k * 41) % Math.max(30, hy - 70), r = 14 + (k * 7) % 12;
            disc(x, y, r + 1, fogc('#e88aa8', .45)); disc(x, y, r, fogc('#f7c7d4', .4)); disc(x - 3, y - 2, Math.round(r * .38), fogc('#9b5fc0', .3)); disc(x - 4, y - 3, 2, fogc('#5a2f80', .3));
            for (const [dx, dy] of [[r * .45, r * .3], [-r * .2, r * .5]]) { rect(x + dx - 3, y + dy - 1, 6, 3, fogc('#e07a3a', .35)); rect(x + dx - 2, y + dy, 4, 1, fogc('#ffb37a', .35)); } }
        },
        mid(hy, sc) { // plant cells: wall, chloroplasts, big vacuole
          eachX(300, sc * .38, 130, x => { for (let c = 0; c < 3; c++) { const cx0 = x + c * 40, y0 = hy - 46 + (c % 2) * 6;
            rect(cx0, y0, 38, 40, '#4f9a3a'); rect(cx0 + 3, y0 + 3, 32, 34, '#c8eab0'); rect(cx0 + 8, y0 + 8, 20, 18, '#e8f6ff'); rect(cx0 + 8, y0 + 8, 20, 1, '#ffffff');
            for (let k = 0; k < 6; k++) { const a = k * 1.05 + t * .4 + c; disc(cx0 + 19 + Math.cos(a) * 14, y0 + 20 + Math.sin(a) * 15, 2, '#2f8a3e'); }
            disc(cx0 + 29, y0 + 30, 3, '#8a5ac0'); } });
        },
        props(ry, sc, p, x) {
          if (p.k < .5) { for (const [dx, dy] of [[0, 0], [9, -4], [4, -9]]) { disc(x + 6 + dx, ry - 6 + dy, 5, '#c0283a'); disc(x + 6 + dx, ry - 6 + dy, 2, '#8a1a28'); rect(x + 3 + dx, ry - 9 + dy, 3, 1, '#ff6b7a'); } } // red blood cells
          else { const w = Math.sin(t * 3 + p.k * 9); for (let k = 0; k < 12; k++) rect(x + 4 + k, ry - 10 + Math.round(Math.sin(k * .6 + t * 4) * 1.5), 1, 4, k % 2 ? '#6fbf73' : '#4f9a52'); rect(x + 16, ry - 9 + w, 5, 1, '#4f9a52'); } // bacterium with flagellum
        } },
      { at: 2000, ms: 'Hutan Hujan Tropika', en: 'Tropical Rainforest', top: '#78c0d6', bot: '#dff2c8',
        far(hy, sc) {
          for (const [f, amp, off, col] of [[.06, 14, 40, '#6e9a74'], [.12, 12, 26, '#4f8058'], [.2, 10, 12, '#3a6a44']]) for (let x = 0; x < W; x += 2) { const wx = x + sc * f, y = hy - off - Math.abs(Math.sin(wx * .045)) * amp - Math.abs(Math.sin(wx * .11 + 1)) * amp * .5; rect(x, y, 2, hy - y, fogc(col, off / 90)); rect(x, y, 2, 1, fogc(lite(col, .3), off / 90)); }
          for (let k = 0; k < 2; k++) { const bx = ((t * 18 + k * 230 - sc * .05) % (W + 60) + W + 60) % (W + 60) - 30, by = 24 + k * 18 + Math.sin(t * 2 + k) * 4, f = Math.sin(t * 8 + k) > 0; // hornbills
            rect(bx, by, 10, 4, '#1b1b22'); rect(bx + 10, by, 5, 3, '#ffcc29'); rect(bx + 11, by - 1, 3, 1, '#e63946'); rect(bx + 2, by + (f ? -4 : 3), 7, f ? 4 : 2, '#1b1b22'); rect(bx - 3, by + 1, 3, 2, '#f4f4f0'); }
        },
        mid(hy, sc) { // tualang: buttress roots, pale trunk, broad crown
          eachX(320, sc * .38, 120, x => { const tx = x + 50;
            for (const s of [-1, 1]) for (let k = 0; k < 14; k++) rect(tx + s * (6 + k * .9), hy - 14 + k, 3, 14 - k, '#b8a68a');
            blk(tx - 6, hy - 110, 12, 110, '#cdbb9a');
            for (const [dx, dy, r, c] of [[-28, -112, 18, '#2f7a3e'], [28, -114, 18, '#2f7a3e'], [0, -124, 22, '#3a8a48'], [-14, -118, 14, '#4f9a52'], [16, -120, 12, '#5aac5e']]) disc(tx + dx, hy + dy, r, c);
            for (let k = 0; k < 4; k++) line(tx - 20 + k * 12, hy - 104, tx - 21 + k * 12 + Math.sin(t + k) * 2, hy - 70 + k * 6, '#3f8a46');
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .3) { for (let k = 0; k < 5; k++) { const a = k * 1.256 - 1.57; disc(x + 10 + Math.cos(a) * 6, ry - 4 + Math.sin(a) * 3, 4, '#b8282f'); } disc(x + 10, ry - 4, 3, '#4a1a1a'); for (const [dx, dy] of [[4, -6], [15, -5], [9, -1]]) rect(x + dx, ry + dy, 1, 1, '#ffd0d0'); } // rafflesia
          else if (p.k < .6) { rect(x + 8, ry - 16, 1, 16, '#3f7a2e'); for (let k = 0; k < 8; k++) rect(x + 9, ry - 16 + k, 5, 1, '#5aa040'); for (let k = 0; k < 8; k++) rect(x + 3, ry - 12 + k, 5, 1, '#5aa040'); blk(x + 12, ry - 9, 5, 8, '#8aa84a'); rect(x + 12, ry - 10, 6, 2, '#b06a3a'); } // fern + pitcher plant
          else { for (const s of [-1, 1]) for (let k = 0; k < 9; k++) rect(x + 10 + s * k, ry - 18 + k * k / 6, 1, 2, k % 2 ? '#2f8a4e' : '#3fae62'); rect(x + 9, ry - 18, 2, 18, '#5c4033'); }
        } },
      { at: 5000, ms: 'Paya Bakau', en: 'Mangrove Swamp', top: '#69b0d6', bot: '#f0e2b8',
        far(hy, sc) {
          rect(0, hy - 24, W, 24, fogc('#4f8fa8', .2)); for (let i = 0; i < 30; i++) { const x = ((i * 59 - sc * .15 + Math.sin(t + i) * 2) % W + W) % W; rect(x, hy - 22 + (i * 7) % 20, 3, 1, '#cfe9f2'); }
          ridgeFill(hy - 22, sc, .08, 10, 0, fogc('#3f6e4a', .4), .02);
          rect(0, hy - 4, W, 4, '#7a6a52'); dith(0, hy - 5, W, 2, '#6a5a44');
        },
        mid(hy, sc) { // mangroves standing on arched prop roots
          eachX(260, sc * .38, 140, x => { for (let k = 0; k < 3; k++) { const tx = x + 20 + k * 45, base = hy - 2, top = base - 24 - k * 4;
            for (let r = -3; r <= 3; r++) { const ex = tx + r * 6; for (let s = 0; s <= 10; s++) { const u = s / 10; rect(tx + (ex - tx) * u, top + 10 + (base - top - 10) * u - Math.sin(u * Math.PI) * 4, 2, 1, '#6a4a30'); } }
            rect(tx - 1, top - 6, 3, 18, '#5a3e28');
            for (const [dx, dy, r] of [[-10, -10, 10], [10, -10, 10], [0, -16, 12]]) disc(tx + dx, top + dy, r, k % 2 ? '#2f6e3a' : '#3a7a44');
            for (let l = 0; l < 3; l++) rect(tx - 6 + l * 6, top - 2 + ((t * 30 + l * 7) % 18), 1, 3, '#7aa840'); } }); // falling propagules
        },
        props(ry, sc, p, x) {
          if (p.k < .5) { const c = Math.sin(t * 3 + p.k * 8) > .6; blk(x + 6, ry - 5, 9, 5, '#c0583a'); rect(x + 15, ry - (c ? 9 : 7), 5, 4, '#e6503a'); rect(x + 7, ry - 7, 1, 2, '#1b1b22'); rect(x + 12, ry - 7, 1, 2, '#1b1b22'); for (let k = 0; k < 3; k++) rect(x + 5 + k * 4, ry - 1, 1, 1, '#8a3a28'); } // fiddler crab
          else { const hop = Math.max(0, Math.sin(t * 2 + p.k * 6)) * 5; blk(x + 6, ry - 5 - hop, 12, 4, '#7a7a5a'); disc(x + 8, ry - 6 - hop, 2, '#9a9a72'); rect(x + 8, ry - 7 - hop, 1, 1, '#1b1b22'); rect(x + 14, ry - 7 - hop, 3, 2, '#5a6a8a'); } // mudskipper
        } },
      { at: 8000, ms: 'Terumbu Karang', en: 'Coral Reef', top: '#0f4f86', bot: '#4fb6cf', noSky: true,
        far(hy, sc) { // underwater: light shafts, distant reef
          cx.globalAlpha *= .18; for (let k = 0; k < 5; k++) { const x0 = ((k * 97 - sc * .03) % W + W) % W; cx.fillStyle = '#e8fbff'; cx.beginPath(); cx.moveTo(x0, 0); cx.lineTo(x0 + 14, 0); cx.lineTo(x0 + 40, hy); cx.lineTo(x0 + 22, hy); cx.fill(); } cx.globalAlpha /= .18;
          ridgeFill(hy, sc, .1, 8, 10, fogc('#2a6a7a', .4), .03);
          for (let k = 0; k < 14; k++) { const age = (t * .3 + k / 14) % 1, x = ((k * 53 - sc * .1) % W + W) % W; disc(x, hy - age * hy, 1, 'rgba(220,250,255,.7)'); } // bubbles
        },
        mid(hy, sc) {
          eachX(280, sc * .38, 150, x => {
            for (const [bx, h, c] of [[10, 34, '#ff6b8a'], [60, 26, '#ffb347'], [100, 40, '#b07cff']]) { const b = hy - 2; rect(x + bx, b - h, 3, h, c); for (let k = 0; k < 4; k++) { const by = b - h + 6 + k * 7, s = k % 2 ? 1 : -1; for (let l = 0; l < 7; l++) rect(x + bx + s * l, by - l, 2, 2, lite(c, .1)); } } // branching coral
            disc(x + 38, hy - 8, 10, '#e0a060'); for (let k = -8; k < 9; k += 3) rect(x + 30, hy - 8 + k * .6, 16, 1, '#c07a40'); // brain coral
            for (let k = 0; k < 5; k++) { const fx = x + ((t * 25 + k * 13) % 160), fy = hy - 50 - k * 4 + Math.sin(t * 3 + k) * 2; rect(fx, fy, 5, 3, '#ffd23f'); rect(fx - 2, fy, 2, 3, '#ffb000'); rect(fx + 4, fy, 1, 1, '#1b1b22'); } // fish school
          });
        },
        props(ry, sc, p, x) {
          if (p.k < .5) { for (let k = 0; k < 7; k++) { const a = (k - 3) * .25 + Math.sin(t * 2 + k) * .15; line(x + 10, ry - 2, x + 10 + Math.sin(a) * 10, ry - 2 - Math.cos(a) * 10, '#ff8fb0'); } const cf = Math.sin(t * 2 + p.k * 5) * 4; rect(x + 8 + cf, ry - 14, 6, 4, '#ff7a1a'); rect(x + 10 + cf, ry - 14, 1, 4, '#ffffff'); rect(x + 13 + cf, ry - 13, 1, 1, '#1b1b22'); } // anemone + clownfish
          else for (let k = 0; k < 3; k++) for (let i = 0; i < 18; i++) rect(x + 4 + k * 6 + Math.round(Math.sin(i * .35 + t * 2 + k) * 2), ry - i, 2, 1, k % 2 ? '#3a9a5a' : '#2f7a46'); // kelp
        } },
      { at: 10500, ms: 'Tubuh Manusia', en: 'Human Body', top: '#3a0c1c', bot: '#a8384a', noSky: true,
        far(hy, sc) { // blood vessel walls, cells streaming past
          rect(0, 6, W, 8, '#6a1a2a'); rect(0, hy - 14, W, 8, '#6a1a2a'); dith(0, 14, W, 2, '#8a2a3a');
          for (let k = 0; k < 18; k++) { const x = ((k * 71 - t * 40 - sc * .2) % (W + 20) + W + 20) % (W + 20) - 10, y = 22 + (k * 23) % Math.max(20, hy - 44); disc(x, y, 4, '#d8303f'); disc(x, y, 1, '#9a1a28'); }
        },
        mid(hy, sc) { // DNA double helix, slowly turning
          eachX(200, sc * .38, 200, x => { for (let k = 0; k < 40; k++) { const px = x + k * 5, a = k * .35 + t * 1.5, y1 = hy - 60 + Math.sin(a) * 22, y2 = hy - 60 - Math.sin(a) * 22, front = Math.cos(a) > 0;
            if (k % 2 === 0) for (let yy = Math.min(y1, y2); yy < Math.max(y1, y2); yy += 2) rect(px, yy, 2, 1, ['#ffd23f', '#5ad0ff', '#ff6bcb', '#8be08e'][k / 2 % 4]);
            disc(px, y1, front ? 3 : 2, front ? '#f4f4f0' : '#c9a0b0'); disc(px, y2, front ? 2 : 3, front ? '#c9a0b0' : '#f4f4f0'); } });
        },
        props(ry, sc, p, x) { // neurons firing
          const glow = .5 + .5 * Math.sin(t * 5 + p.k * 7); disc(x + 10, ry - 10, 4, mix('#8a5ac0', '#ffd23f', glow));
          for (let k = 0; k < 5; k++) { const a = k * 1.25; line(x + 10, ry - 10, x + 10 + Math.cos(a) * 10, ry - 10 + Math.sin(a) * 8, '#b08ad8'); } rect(x + 10, ry - 6, 1, 6, '#b08ad8');
        } },
    ],
    kimia: [
      { at: 0, ms: 'Zaman Alkimia', en: 'Age of Alchemy', top: '#40336a', bot: '#e8a878', dusk: true,
        far(hy, sc) { eachX(0, sc * .1, 220, x => { for (const [tx, w, h] of [[20, 18, 70], [70, 26, 50], [140, 16, 86]]) { rect(x + tx, hy - h, w, h, fogc('#3a2e52', .3)); tri(x + tx + w / 2, hy - h, 16, w + 6, fogc('#2c2240', .3)); if ((tx + Math.floor(t)) % 3) rect(x + tx + w / 2 - 1, hy - h + 12, 3, 4, '#ffcc6a'); } }); ridgeFill(hy, sc, .25, 6, 4, '#3a3048', .03); },
        mid(hy, sc) { eachX(300, sc * .38, 110, x => { // alchemist's stone workshop with an alembic
          blk(x, hy - 40, 70, 40, '#8a7a6a'); for (let k = 0; k < 70; k += 10) rect(x + k, hy - 40 + (k / 10 % 2) * 10, 1, 40, '#6a5a4a'); rect(x + 26, hy - 22, 16, 20, '#2a1e16'); rect(x + 30, hy - 18, 8, 6, '#ffb347');
          disc(x + 90, hy - 14, 10, '#9fd0e8'); disc(x + 90, hy - 12, 7, '#6fe08a'); rect(x + 88, hy - 34, 4, 12, '#9fd0e8'); line(x + 90, hy - 34, x + 108, hy - 26, '#9fd0e8', 2); disc(x + 110, hy - 8, 6, '#9fd0e8');
          for (let k = 0; k < 3; k++) { const age = (t * .8 + k / 3) % 1; disc(x + 90 + Math.sin(age * 6) * 2, hy - 20 - age * 20, 1 + (age * 2 | 0), mix('#6fe08a', HZ, age)); } }); },
        props(ry, sc, p, x) {
          if (p.k < .45) { disc(x + 10, ry - 7, 8, '#2b2d42'); rect(x + 2, ry - 12, 16, 3, '#3a3d52'); const b = Math.sin(t * 6 + p.k * 9) > 0; disc(x + 7, ry - 13 - (b ? 2 : 0), 2, '#8be08e'); disc(x + 13, ry - 13 - (b ? 0 : 2), 2, '#6fe08a'); rect(x + 4, ry - 1, 3, 1, '#ff9f1c'); rect(x + 13, ry - 1, 3, 1, '#ff9f1c'); } // cauldron
          else { for (const [dx, c] of [[2, '#ff6b8a'], [10, '#5ad0ff']]) { rect(x + dx + 2, ry - 14, 2, 4, '#cfe8f5'); tri(x + dx + 3, ry, 10, 8, c); } rect(x + 19, ry - 8, 2, 8, '#f4f1e8'); const f = Math.sin(t * 12) > 0; rect(x + 19, ry - 10 - (f ? 1 : 0), 2, 2, '#ffcc29'); } // flasks + candle
        } },
      { at: 2000, ms: 'Makmal Sekolah', en: 'School Lab', top: '#bfe0f2', bot: '#f4f6f8',
        far(hy, sc) { eachX(0, sc * .12, 240, x => { // periodic table on the wall
          const cols = ['#ff8a8a', '#ffc46b', '#9fe07a', '#7ac8ff', '#c49cff'];
          for (let r = 0; r < 7; r++) for (let c = 0; c < 18; c++) { if (r === 0 && c > 0 && c < 17) continue; if ((r === 1 || r === 2) && c > 1 && c < 12) continue; rect(x + 10 + c * 11, hy - 100 + r * 11, 10, 10, fogc(cols[c < 2 ? 0 : c < 12 ? 1 : c < 16 ? 2 : c < 17 ? 3 : 4], .35)); } }); rect(0, hy - 6, W, 6, '#8a99ac'); },
        mid(hy, sc) { eachX(300, sc * .38, 130, x => { // bench with conical flask, beaker, burette on retort stand
          blk(x, hy - 22, 120, 6, '#5a4a3a'); rect(x + 4, hy - 16, 4, 16, '#3a2e24'); rect(x + 112, hy - 16, 4, 16, '#3a2e24');
          tri(x + 22, hy - 22, 18, 20, '#d8f0ff'); for (let k = 0; k < 8; k++) rect(x + 22 - (10 - k * 1.1), hy - 23 - k, (10 - k * 1.1) * 2, 1, '#ff6bcb'); rect(x + 20, hy - 46, 4, 8, '#d8f0ff');
          rect(x + 48, hy - 40, 18, 18, '#d8f0ff'); rect(x + 49, hy - 32, 16, 9, '#5ad0ff'); rect(x + 48, hy - 40, 1, 18, '#ffffff');
          rect(x + 90, hy - 80, 2, 58, '#59607a'); rect(x + 84, hy - 24, 16, 2, '#59607a'); rect(x + 92, hy - 72, 10, 2, '#59607a'); rect(x + 100, hy - 78, 3, 40, '#e8f4ff'); rect(x + 100, hy - 60, 3, 22, '#ffe08a');
          const dr = (t * 1.5) % 1; rect(x + 101, hy - 36 + dr * 10, 1, 2, '#ffe08a'); }); },
        props(ry, sc, p, x) {
          if (p.k < .5) { blk(x + 7, ry - 12, 6, 12, '#8d99ae'); rect(x + 5, ry - 2, 10, 2, '#59607a'); const f = Math.sin(t * 15 + p.k * 7); tri(x + 10, ry - 12, 7 + (f > 0 ? 1 : 0), 5, '#4a8aff'); rect(x + 9, ry - 16, 2, 3, '#a8e6ff'); } // Bunsen burner
          else { rect(x + 2, ry - 6, 18, 2, '#8a6a45'); for (let k = 0; k < 4; k++) { rect(x + 4 + k * 4, ry - 14, 3, 12, '#e8f4ff'); rect(x + 4 + k * 4, ry - 8, 3, 6, ['#ff6b8a', '#8be08e', '#ffd23f', '#5ad0ff'][k]); } } // test-tube rack
        } },
      { at: 5000, ms: 'Industri Kimia', en: 'Chemical Industry', top: '#8aa4c2', bot: '#f2c89a',
        far(hy, sc) { eachX(0, sc * .12, 260, x => { // distillation columns, flare stack
          for (const [tx, h, w] of [[30, 90, 12], [60, 70, 10], [86, 100, 14]]) { blk(x + tx, hy - h, w, h, fogc('#7a8aa0', .3)); for (let k = hy - h + 10; k < hy; k += 14) rect(x + tx - 2, k, w + 4, 2, fogc('#5a6a80', .3)); }
          rect(x + 180, hy - 110, 4, 110, fogc('#6a7a90', .3)); const f = Math.sin(t * 10) * 2; tri(x + 182, hy - 110, 10 + f, 8, '#ffb347'); tri(x + 182, hy - 112, 5 + f, 4, '#fff3a3'); }); ridgeFill(hy, sc, .25, 4, 4, '#6a7a8a', .03); },
        mid(hy, sc) { eachX(300, sc * .38, 150, x => { // Haber process plant: spheres, pipes, valves
          for (const [dx, r] of [[24, 18], [70, 14]]) { disc(x + dx, hy - r - 6, r, '#e8ecf1'); disc(x + dx - r / 3, hy - r - 6 - r / 3, r / 3, '#ffffff'); rect(x + dx - r + 2, hy - 8, 3, 8, '#8d99ae'); rect(x + dx + r - 5, hy - 8, 3, 8, '#8d99ae'); }
          blk(x + 96, hy - 46, 40, 46, '#c0c8d4'); rect(x + 100, hy - 40, 32, 6, '#2b2d42'); rect(x + 102, hy - 39, 28, 4, '#8be08e');
          rect(x + 40, hy - 30, 60, 3, '#59607a'); rect(x + 6, hy - 40, 3, 34, '#59607a'); disc(x + 56, hy - 29, 3, '#e63946'); }); },
        props(ry, sc, p, x) {
          if (p.k < .6) { blk(x + 4, ry - 14, 12, 14, '#2a5aa8'); for (let k = 0; k < 3; k++) rect(x + 4, ry - 12 + k * 5, 12, 1, '#1d3a6a'); rect(x + 7, ry - 9, 6, 4, '#ffcc29'); tri(x + 10, ry - 6, 3, 4, '#1b1b22'); } // drum with hazard label
          else { rect(x + 2, ry - 10, 20, 3, '#8d99ae'); rect(x + 10, ry - 16, 3, 6, '#8d99ae'); rect(x + 7, ry - 18, 9, 2, '#e63946'); } // valve
        } },
      { at: 8000, ms: 'Elektrokimia', en: 'Electrochemistry', top: '#16203e', bot: '#4a6aa6', night: true,
        far(hy, sc) { eachX(0, sc * .12, 200, x => { for (const [tx, h] of [[20, 70], [70, 90], [130, 60]]) { blk(x + tx, hy - h, 22, h, fogc('#3a4a70', .25)); rect(x + tx, hy - h, 22, 12, fogc('#c9a040', .2)); rect(x + tx + 8, hy - h - 6, 6, 6, fogc('#8d99ae', .25)); } }); // giant cells
          if (((t * .7) % 3) < .15) { let lx = W * .7, ly = 0; for (let k = 0; k < 8; k++) { const nx = lx + (rnd() - .5) * 16, ny = ly + hy / 9; line(lx, ly, nx, ny, '#e8f4ff', 2); lx = nx; ly = ny; } } },
        mid(hy, sc) { eachX(300, sc * .38, 140, x => { // electrolysis: tank, two electrodes, bubbles, wires to a battery
          rect(x, hy - 40, 80, 40, 'rgba(160,220,255,.35)'); rect(x, hy - 40, 2, 40, '#cfe8f5'); rect(x + 78, hy - 40, 2, 40, '#cfe8f5'); rect(x, hy - 2, 80, 2, '#cfe8f5'); rect(x + 2, hy - 28, 76, 26, 'rgba(90,180,255,.45)');
          rect(x + 18, hy - 52, 6, 46, '#8d99ae'); rect(x + 56, hy - 52, 6, 46, '#c97a3a');
          for (let k = 0; k < 10; k++) { const age = (t * .9 + k / 10) % 1; disc(x + 21 + (k % 3 - 1) * 2, hy - 6 - age * 22, 1, '#e8f8ff'); disc(x + 59 + (k % 3 - 1) * 2, hy - 6 - age * 22, 1, '#e8f8ff'); }
          rect(x + 20, hy - 64, 2, 12, '#e63946'); rect(x + 58, hy - 64, 2, 12, '#1b1b22'); rect(x + 20, hy - 64, 100, 2, '#e63946'); rect(x + 58, hy - 70, 70, 2, '#1b1b22');
          blk(x + 110, hy - 40, 22, 40, '#2b2d42'); rect(x + 110, hy - 40, 22, 10, '#ffcc29'); rect(x + 117, hy - 44, 8, 4, '#c9d1dc'); }); },
        props(ry, sc, p, x) { const on = Math.sin(t * 3 + p.k * 6) > 0; rect(x + 9, ry - 14, 2, 14, '#59607a'); disc(x + 10, ry - 18, 4, on ? '#fff3a3' : '#4a4e69'); if (on) { cx.globalAlpha *= .3; disc(x + 10, ry - 18, 8, '#ffe9a8'); cx.globalAlpha /= .3; } } },
      { at: 10500, ms: 'Polimer & Bahan', en: 'Polymers & Materials', top: '#241640', bot: '#e86aa8', night: true,
        far(hy, sc) { // graphene lattice
          const o = (sc * .05) % 24; for (let r = 0; r < hy / 14; r++) for (let c = -1; c < W / 24 + 1; c++) { const x = c * 24 - o + (r % 2) * 12, y = r * 14; line(x, y, x + 12, y + 7, 'rgba(200,170,255,.25)'); line(x + 12, y + 7, x + 24, y, 'rgba(200,170,255,.25)'); line(x + 12, y + 7, x + 12, y + 21, 'rgba(200,170,255,.18)'); } },
        mid(hy, sc) { eachX(260, sc * .38, 180, x => { // polymer chain + benzene ring
          for (let k = 0; k < 22; k++) { const px = x + k * 7, py = hy - 50 + Math.sin(k * .7 + t * 2) * 10; disc(px, py, 3, k % 3 ? '#5a5a6a' : '#f4f4f0'); if (k) line(px - 7, hy - 50 + Math.sin((k - 1) * .7 + t * 2) * 10, px, py, '#9a9ab0'); }
          for (let k = 0; k < 6; k++) { const a = k * 1.047 + t * .5, b = (k + 1) * 1.047 + t * .5; line(x + 150 + Math.cos(a) * 14, hy - 30 + Math.sin(a) * 14, x + 150 + Math.cos(b) * 14, hy - 30 + Math.sin(b) * 14, '#f4f4f0', 2); disc(x + 150 + Math.cos(a) * 14, hy - 30 + Math.sin(a) * 14, 3, '#5a5a6a'); }
          disc(x + 150, hy - 30, 6, 'rgba(255,210,63,.5)'); }); },
        props(ry, sc, p, x) { const c = ['#7ad8ff', '#ff8ad8', '#b08aff'][(p.k * 3) | 0]; tri(x + 10, ry, 16, 10, c); tri(x + 10, ry - 16, 6, 10, lite(c, .4)); rect(x + 6, ry - 10, 1, 4, '#ffffff'); } }, // crystals
    ],
    fizik: [
      { at: 0, ms: 'Mekanik Newton', en: "Newton's Mechanics", top: '#86c4ec', bot: '#f6e8b6',
        far(hy, sc) { ridgeFill(hy, sc, .08, 16, 26, fogc('#7aa87a', .4), .012); ridgeFill(hy, sc, .18, 10, 10, '#6a9a4a', .02, '#8aba5a'); },
        mid(hy, sc) { eachX(300, sc * .38, 140, x => { // apple tree with apples falling at g
          rect(x + 40, hy - 50, 8, 50, '#6a4a2a'); for (const [dx, dy, r] of [[-16, -54, 18], [20, -56, 18], [4, -70, 20]]) disc(x + 44 + dx, hy + dy, r, '#3a8a3a');
          for (const [dx, dy] of [[-20, -50], [10, -66], [26, -48], [0, -44]]) disc(x + 44 + dx, hy + dy, 2, '#e63946');
          const ph = (t * .6) % 1, fy = hy - 44 + 40 * ph * ph; disc(x + 60, fy, 3, '#e63946'); rect(x + 60, fy - 4, 1, 2, '#5c4033'); // s = ½gt²
          rect(x + 90, hy - 60, 2, 60, '#59607a'); rect(x + 80, hy - 60, 22, 2, '#59607a'); const a = Math.sin(t * 2.2) * .6; line(x + 91, hy - 58, x + 91 + Math.sin(a) * 30, hy - 58 + Math.cos(a) * 30, '#c9d1dc'); disc(x + 91 + Math.sin(a) * 30, hy - 58 + Math.cos(a) * 30, 4, '#ffd23f'); }); }, // pendulum
        props(ry, sc, p, x) {
          if (p.k < .5) { for (let k = 0; k < 20; k++) rect(x + k, ry - k * .6, 1, k * .6, '#b08a5a'); const u = (t * .5 + p.k) % 1; disc(x + 18 - u * 16, ry - 12 + u * 10, 2, '#e63946'); } // ball on an inclined plane
          else { rect(x + 10, ry - 22, 2, 22, '#59607a'); disc(x + 11, ry - 22, 3, '#8d99ae'); const h = Math.sin(t * 2 + p.k * 5) * 4; line(x + 8, ry - 22, x + 8, ry - 12 + h, '#c9d1dc'); rect(x + 5, ry - 12 + h, 6, 5, '#e63946'); line(x + 14, ry - 22, x + 14, ry - 8 - h, '#c9d1dc'); rect(x + 12, ry - 8 - h, 5, 4, '#3a86ff'); } // pulley
        } },
      { at: 2000, ms: 'Gelombang', en: 'Waves', top: '#4f9ed8', bot: '#d6f0ff',
        far(hy, sc) { rect(0, hy - 34, W, 34, fogc('#2f7fc0', .15)); for (let x = 0; x < W; x++) { const y1 = hy - 30 + Math.sin(x * .08 - t * 3) * 3, y2 = hy - 20 + Math.sin(x * .05 + t * 2) * 2; rect(x, y1, 1, 1, '#e8f8ff'); rect(x, y2, 1, 1, '#bfe2ff'); } },
        mid(hy, sc) { eachX(300, sc * .38, 140, x => { // ripple tank: two sources interfering
          rect(x, hy - 50, 120, 48, '#1f5f8f'); rect(x, hy - 50, 120, 2, '#8fc6ee');
          for (let yy = 0; yy < 46; yy += 2) for (let xx = 0; xx < 120; xx += 2) { const d1 = Math.hypot(xx - 30, yy), d2 = Math.hypot(xx - 90, yy), v = Math.sin(d1 * .5 - t * 5) + Math.sin(d2 * .5 - t * 5); if (v > 1.2) rect(x + xx, hy - 48 + yy, 2, 2, '#bfe9ff'); else if (v < -1.2) rect(x + xx, hy - 48 + yy, 2, 2, '#16466e'); }
          rect(x + 29, hy - 52, 3, 4, '#ffd23f'); rect(x + 89, hy - 52, 3, 4, '#ffd23f'); }); },
        props(ry, sc, p, x) { const b = Math.sin(t * 2.5 + p.k * 7) * 2; blk(x + 6, ry - 10 + b, 9, 10, '#e63946'); rect(x + 6, ry - 6 + b, 9, 2, '#f4f4f0'); rect(x + 10, ry - 16 + b, 1, 6, '#59607a'); if ((t + p.k) % 1 < .5) rect(x + 9, ry - 18 + b, 3, 2, '#ffd23f'); } }, // buoy
      { at: 5000, ms: 'Elektrik & Magnet', en: 'Electricity & Magnetism', top: '#3a4a8a', bot: '#ffb27a', dusk: true,
        far(hy, sc) { SUBJ.fizik(hy, sc); },
        mid(hy, sc) { eachX(320, sc * .38, 90, x => { // Tesla coil with arcs
          blk(x + 20, hy - 70, 10, 70, '#8a5a3a'); for (let k = hy - 68; k < hy; k += 2) rect(x + 20, k, 10, 1, '#c97a3a'); disc(x + 25, hy - 76, 10, '#c9d1dc'); disc(x + 22, hy - 79, 3, '#ffffff');
          if (!calm) for (let a = 0; a < 3; a++) { let lx = x + 25, ly = hy - 76; const dir = rnd() * 6.28; for (let k = 0; k < 6; k++) { const nx = lx + Math.cos(dir) * 5 + (rnd() - .5) * 6, ny = ly + Math.sin(dir) * 5 + (rnd() - .5) * 6; line(lx, ly, nx, ny, '#d8b8ff'); lx = nx; ly = ny; } } }); },
        props(ry, sc, p, x) { if (p.k < .5) { blk(x + 2, ry - 8, 18, 8, '#e63946'); rect(x + 11, ry - 8, 9, 8, '#3a86ff'); rect(x + 2, ry - 8, 18, 1, '#ffffff'); } else { rect(x + 4, ry - 30, 2, 30, '#59607a'); rect(x + 4, ry - 30, 8, 2, '#59607a'); rect(x + 10, ry - 29, 4, 2, '#fff3a3'); } } },
      { at: 8000, ms: 'Cahaya & Optik', en: 'Light & Optics', top: '#10183a', bot: '#5a3a7a', night: true,
        far(hy, sc) { eachX(60, sc * .1, 200, x => { // prism splitting white light into a spectrum
          line(x - 60, hy - 90, x + 40, hy - 70, '#f4f4f0', 2); tri(x + 50, hy - 50, 36, 40, 'rgba(200,230,255,.5)');
          ['#ff4d5e', '#ff9f1c', '#ffd23f', '#8be08e', '#5ad0ff', '#3a6aff', '#b07cff'].forEach((c, k) => line(x + 58, hy - 70, x + 220, hy - 80 + k * 6, c, 2)); }); },
        mid(hy, sc) { eachX(320, sc * .38, 80, x => { // lighthouse with sweeping beam
          for (let k = 0; k < 70; k++) rect(x + 20 + k * .1, hy - k, 20 - k * .2, 1, (k / 10 | 0) % 2 ? '#e63946' : '#f4f4f0');
          rect(x + 22, hy - 84, 16, 14, '#2b2d42'); rect(x + 24, hy - 82, 12, 10, '#fff3a3'); tri(x + 30, hy - 84, 8, 20, '#e63946');
          const a = Math.sin(t * 1.2) * .5; cx.globalAlpha *= .25; cx.fillStyle = '#fff3a3'; cx.beginPath(); cx.moveTo(x + 30, hy - 77); cx.lineTo(x + 30 + Math.cos(a) * 200, hy - 77 + Math.sin(a) * 200 - 20); cx.lineTo(x + 30 + Math.cos(a) * 200, hy - 77 + Math.sin(a) * 200 + 20); cx.fill(); cx.globalAlpha /= .25; }); },
        props(ry, sc, p, x) { rect(x + 9, ry - 6, 2, 6, '#59607a'); disc(x + 10, ry - 14, 7, '#a8e6ff'); disc(x + 10, ry - 14, 5, '#d8f4ff'); rect(x + 7, ry - 17, 2, 2, '#ffffff'); } }, // lens on stand
      { at: 10500, ms: 'Angkasa & Kuantum', en: 'Space & Quantum', top: '#04051a', bot: '#1c2250', night: true, noSky: true,
        far(hy, sc) { disc(W * .2, hy * .35, 14, '#e9c46a'); rect(W * .2 - 22, hy * .35 - 1, 44, 2, '#f4e3b2'); disc(W * .55, hy * .2, 6, '#c0583a'); disc(W * .55 - 2, hy * .2 - 2, 2, '#e88a6a');
          cx.globalAlpha *= .15; disc(W * .8, hy * .4, 40, '#b07cff'); disc(W * .75, hy * .45, 30, '#5ad0ff'); cx.globalAlpha /= .15; },
        mid(hy, sc) { eachX(300, sc * .38, 120, x => { // Bohr atom: nucleus and orbiting electrons
          const cx0 = x + 60, cy0 = hy - 56; for (let k = 0; k < 3; k++) for (let a = 0; a < 6.28; a += .08) rect(cx0 + Math.cos(a) * (18 + k * 12), cy0 + Math.sin(a) * (8 + k * 6), 1, 1, 'rgba(168,230,255,.5)');
          for (const [dx, dy, c] of [[-2, -2, '#e63946'], [2, 0, '#8d99ae'], [-1, 2, '#e63946'], [2, -3, '#8d99ae']]) disc(cx0 + dx, cy0 + dy, 3, c);
          for (let k = 0; k < 3; k++) { const a = t * (2.5 - k * .6) + k * 2; disc(cx0 + Math.cos(a) * (18 + k * 12), cy0 + Math.sin(a) * (8 + k * 6), 2, '#5ad0ff'); } }); },
        props(ry, sc, p, x) { rect(x + 9, ry - 10, 3, 10, '#8d99ae'); for (let k = -10; k <= 10; k++) rect(x + 10 + k, ry - 16 - Math.round(k * k / 12) - k * .3, 1, 2, '#eef1f5'); if ((t * 1.5 + p.k) % 2 < 1) rect(x + 16, ry - 26, 2, 2, '#ff4d5e'); } }, // radio dish
    ],
    sains: [
      { at: 0, ms: 'Ladang & Tanaman', en: 'Farm & Crops', top: '#86c8ec', bot: '#f6eab6',
        far(hy, sc) { for (let k = 0; k < 4; k++) for (let x = 0; x < W; x++) { const y = hy - 40 + k * 9 + Math.sin((x + sc * (.08 + k * .04)) * .02 + k) * 3; rect(x, y, 1, 9, fogc(k % 2 ? '#8ac04a' : '#a6d45a', .4 - k * .08)); if (x % 6 === 0) rect(x, y, 1, 2, fogc('#c6e88a', .3)); } }, // padi terraces
        mid(hy, sc) { eachX(300, sc * .38, 110, x => { // greenhouse
          rect(x, hy - 34, 90, 34, 'rgba(200,240,255,.45)'); for (let k = 0; k <= 90; k += 15) rect(x + k, hy - 34, 2, 34, '#e8f4ff'); for (let k = 0; k < 16; k++) rect(x + k * 2.8, hy - 34 - k, 90 - k * 5.6, 1, 'rgba(220,245,255,.5)');
          for (let k = 0; k < 6; k++) { rect(x + 8 + k * 14, hy - 10, 2, 8, '#3f7a2e'); disc(x + 9 + k * 14, hy - 12, 3, '#5aa040'); } }); },
        props(ry, sc, p, x) { if (p.k < .4) { rect(x + 9, ry - 26, 2, 26, '#8a6a45'); rect(x + 2, ry - 20, 16, 2, '#8a6a45'); disc(x + 10, ry - 28, 3, '#e9c46a'); rect(x + 6, ry - 32, 8, 2, '#c97a3a'); rect(x + 6, ry - 18, 8, 6, '#e63946'); } // scarecrow
          else for (let k = 0; k < 4; k++) { rect(x + 3 + k * 5, ry - 10, 1, 10, '#5aa040'); disc(x + 3 + k * 5, ry - 11, 2, k % 2 ? '#e9c46a' : '#ffd23f'); } } }, // padi stalks
      { at: 2500, ms: 'Kesihatan', en: 'Health', top: '#9ad4ee', bot: '#f2f8fb',
        far(hy, sc) { eachX(0, sc * .12, 240, x => { for (let bx = 0; bx < 220; bx += 30) { const h = 30 + (bx * 7) % 40; rect(x + bx, hy - h, 26, h, fogc('#b8c8d8', .3)); for (let wy = hy - h + 4; wy < hy - 2; wy += 6) rect(x + bx + 4, wy, 18, 2, fogc('#e8f4ff', .3)); } }); },
        mid(hy, sc) { eachX(300, sc * .38, 140, x => { // clinic with green cross, ambulance
          blk(x, hy - 50, 90, 50, '#f4f6f8'); for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) rect(x + 8 + c * 16, hy - 44 + r * 14, 10, 8, '#7ac8ff');
          rect(x + 36, hy - 66, 18, 16, '#f4f6f8'); rect(x + 43, hy - 64, 4, 12, '#2a9d5a'); rect(x + 39, hy - 60, 12, 4, '#2a9d5a');
          const ax = x + 100; blk(ax, hy - 18, 34, 14, '#f4f6f8'); rect(ax + 24, hy - 16, 9, 6, '#7ac8ff'); rect(ax + 8, hy - 15, 8, 2, '#e63946'); rect(ax + 11, hy - 18, 2, 8, '#e63946'); disc(ax + 7, hy - 3, 3, '#1b1b22'); disc(ax + 27, hy - 3, 3, '#1b1b22'); if ((t * 3) % 2 < 1) rect(ax + 14, hy - 21, 5, 3, '#3a86ff'); }); },
        props(ry, sc, p, x) { if (p.k < .5) { blk(x + 4, ry - 16, 12, 16, '#e8ecf1'); rect(x + 4, ry - 16, 12, 4, '#2a9d5a'); rect(x + 9, ry - 11, 2, 6, '#e63946'); rect(x + 7, ry - 9, 6, 2, '#e63946'); } // first-aid kit
          else { const h = Math.sin(t * 6 + p.k * 4); rect(x + 2, ry - 8, 18, 1, '#2b2d42'); for (let k = 0; k < 18; k++) { const y = k === 8 ? -6 * h : k === 9 ? 5 * h : 0; rect(x + 2 + k, ry - 12 + y, 1, 1, '#8be08e'); } } } }, // heartbeat monitor line
      { at: 5000, ms: 'Teknologi Hijau', en: 'Green Technology', top: '#78c0e8', bot: '#e6f6d0',
        far(hy, sc) { SUBJ.fizik(hy, sc); },
        mid(hy, sc) { eachX(300, sc * .38, 150, x => { // solar farm
          for (let k = 0; k < 5; k++) { const px = x + k * 26; rect(px + 10, hy - 14, 2, 14, '#59607a'); for (let r = 0; r < 8; r++) rect(px + r * .6, hy - 24 + r, 22, 1, r % 2 ? '#1d3a8a' : '#2a5ab8'); rect(px, hy - 24, 22, 1, '#a8c8ff'); }
          blk(x + 136, hy - 22, 10, 22, '#2a9d5a'); rect(x + 138, hy - 18, 6, 4, (t * 2) % 2 < 1 ? '#8be08e' : '#2f6e3a'); }); }, // EV charger
        props(ry, sc, p, x) { if (p.k < .5) { for (let k = 0; k < 3; k++) blk(x + 2 + k * 7, ry - 10, 6, 10, ['#3a86ff', '#ffd23f', '#e63946'][k]); rect(x + 2, ry - 12, 20, 2, '#2a9d5a'); } // recycling bins
          else { rect(x + 9, ry - 16, 2, 16, '#5c4033'); disc(x + 10, ry - 20, 6, '#3fae62'); disc(x + 8, ry - 22, 2, '#6fcf72'); } } },
      { at: 8000, ms: 'Angkasa Lepas', en: 'Outer Space', top: '#05061a', bot: '#26306e', night: true, noSky: true,
        far(hy, sc) { disc(W * .25, hy * .3, 12, '#e9c46a'); rect(W * .25 - 20, hy * .3 - 1, 40, 2, '#f4e3b2'); disc(W * .6, hy * .22, 18, '#d8dde6'); for (const [dx, dy, r] of [[-6, -4, 3], [5, 3, 4], [-2, 7, 2]]) disc(W * .6 + dx, hy * .22 + dy, r, '#aab2c0'); },
        mid(hy, sc) { eachX(300, sc * .38, 120, x => { // rocket on the pad, ISS overhead
          const RH = Math.min(90, hy * .55); // scale to the sky so the rocket never leaves the screen
          for (let y = hy - RH - 10; y < hy; y += 6) rect(x, y, 12, 1, '#59607a'); rect(x, hy - RH - 10, 1, RH + 10, '#7c86a6'); blk(x + 20, hy - RH, 14, RH, '#e9edf3'); tri(x + 27, hy - RH, 14, 14, '#e63946'); rect(x + 16, hy - 20, 22, 6, '#e63946');
          const ix = x + 70 + Math.sin(t * .3) * 20, iy = Math.max(14, hy * .2); rect(ix, iy, 30, 3, '#c9d1dc'); rect(ix - 8, iy - 4, 6, 11, '#2a5ab8'); rect(ix + 32, iy - 4, 6, 11, '#2a5ab8'); rect(ix + 12, iy - 3, 6, 9, '#e8ecf1'); }); },
        props(ry, sc, p, x) { rect(x + 2, ry - 14, 16, 14, '#cfd6e0'); rect(x + 2, ry - 14, 16, 2, '#ffffff'); if ((t * 2 + p.k * 3) % 2 < 1) rect(x + 9, ry - 17, 2, 2, '#ff4d5e'); } },
    ],
  };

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

  // Cruising altitude: a share of the sky (plane < rocket < spaceship), never above the distance meter.
  function flyTarget(v) {
    if (!v.fly) return 0;
    const m = document.querySelector('#hud .meter'), mr = m && m.getBoundingClientRect();
    const clear = !mr || mr.right / PX + 6 < Vx - v.img.width; // past the meter's right edge: only the top bar above
    const top = clear ? 30 : Math.max(22, mr.bottom / PX + 6);
    const tilt = v.img.width * Math.sin(15 * Math.PI / 180); // nose rises this much when pitched up
    return Math.max(0, Math.min(v.fly * Vy, Vy + 13 - v.foot * 2 - top - tilt));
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
    const flyAlt = flyTarget(v);
    alt += (Math.min(flyAlt, api.home ? 12 : 1e9) - alt) * Math.min(1, dt * 1.2); // take off / land smoothly
    if (v.fly) alt = Math.min(alt, flyAlt); // the sky can shrink (race HUD): never poke above it
    subK = Math.min(1, subK + dt * 1.2);
    cruise += (base + boostV) * dt;
    wheelA += (base + boostV) * dt / 6;
    lunge += (Math.max(-34, Math.min(46, (target - dist) * PXM * .25)) - lunge) * Math.min(1, dt * 6);
    slide *= Math.exp(-dt * 3);
    const air = v.fly ? Math.min(1, alt / Math.max(1, Vy * .25)) : 0; // airborne rides drift right, clear of the distance meter
    Vx = Math.round((r.left + r.width * (.3 + .3 * air)) / PX + lunge - slide);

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
    Z = (subCur && THEMES[subCur]) || ZONES; // a themed subject brings its own eras
    zw = zoneWeights(dist, Z);
    const top = zw.reduce((c, [i, w], k) => k ? mix(c, Z[i].top, w) : Z[i].top, ''), bot = zw.reduce((c, [i, w], k) => k ? mix(c, Z[i].bot, w) : Z[i].bot, '');
    HZ = bot;
    const g = cx.createLinearGradient(0, 0, 0, Vy); g.addColorStop(0, top); g.addColorStop(1, bot);
    cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, Vy + 20);
    const night = zw.reduce((s, [i, w]) => s + (Z[i].night ? w : 0), 0), dusk = zw.reduce((s, [i, w]) => s + (Z[i].dusk ? w : 0), 0);
    if (night > 0) for (const s of stars) eachX(s.x, cruise * .01, 2, x => { cx.globalAlpha = night * (.4 + .6 * Math.abs(Math.sin(t * 2 + s.b * 9))); rect(x, s.y * (Vy - 40), s.b > .85 ? 2 : 1, s.b > .85 ? 2 : 1, '#ffffff'); });
    cx.globalAlpha = 1;
    // sun / moon with glow (hidden where there is no sky: inside a cell, underwater, inside the body)
    const skyA = zw.reduce((a, [i, w]) => a + (Z[i].noSky ? 0 : w), 0); cx.globalAlpha = skyA;
    const sunX = W * .78, sunY = Vy * (.25 + dusk * .45), sunC = night > .5 ? '#f1efe4' : dusk > .3 ? '#ffb46b' : '#fff1a8';
    const sg = cx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 46); sg.addColorStop(0, sunC + 'cc'); sg.addColorStop(1, sunC + '00');
    cx.fillStyle = sg; cx.fillRect(sunX - 50, sunY - 50, 100, 100);
    for (let dy = -10; dy <= 10; dy++) { const w2 = Math.round(Math.sqrt(100 - dy * dy)); rect(sunX - w2, sunY + dy, w2 * 2, 1, dy < -4 ? mix(sunC, '#ffffff', .4) : sunC); }
    // clouds
    for (const c of clouds) eachX(c.x, cruise * c.f + t * 3, c.s.width, x => { cx.globalAlpha = (1 - night * .7) * skyA; cx.drawImage(c.s, x, Math.round(8 + c.y * (Vy * .5))); });
    cx.globalAlpha = 1;
    // far + props, cross-faded between zones
    for (const [i, w] of zw) { const z = Z[i]; if (z.far) { cx.globalAlpha = w; z.far(Vy - 2, cruise); if (z.mid) { z.mid(Vy - 2, cruise); z.mid(Vy - 2, cruise + 840); /* twice per tile so a landmark is usually on screen */ } cx.globalAlpha = 1; } else drawFar(i, w, Vy - 2, cruise); }
    if (Z === ZONES) { // landmark layer only on the default road; themed subjects draw their own
      if (subPrev && subK < 1 && !THEMES[subPrev]) drawSubject(subPrev, 1 - subK, Vy - 2, cruise);
      if (subCur && !THEMES[subCur]) drawSubject(subCur, subK, Vy - 2, cruise);
    }
    for (const [i, w] of zw) { const tz = Z[i].tint; if (tz) { cx.globalAlpha = w; rect(-10, 0, W + 20, Vy, tz); cx.globalAlpha = 1; } }
    for (const [i, w] of zw) { const z = Z[i]; if (z.props) { cx.globalAlpha = w; for (const p of props) eachX(p.x, cruise, 30, x => z.props(Vy, cruise, p, x)); cx.globalAlpha = 1; } else drawProps(i, w, Vy, cruise); }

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
    const iw = v.img.width * sc, ih = v.img.height * sc, flying = alt > 6, hover = alt + (flying ? Math.sin(t * 2.2) * (2 + alt * .03) : 0); // higher = lazier, wider drift
    const vy0 = Vy + 13 - v.foot * sc - hover; // body top so wheels sit in the road
    emitAcc += dt * (calm ? 12 : 45);
    const boosting = target - dist > 30;
    while (emitAcc > 1) {
      emitAcc--;
      const tdy = flying && v.fly ? Math.sin(15 * Math.PI / 180 * Math.min(1, alt / Math.max(1, flyAlt * .6))) * iw / 2 : 0; // tail drops when the nose is up
      const rx = Vx - iw / 2, ey = vy0 + ih * .7 + tdy;
      if (v.exhaust === 'rocket' || boosting) { const c = boosting ? ['#a8e6ff', '#ffffff', '#ffd23f', '#ff9f1c'][rnd() * 4 | 0] : ['#ffb703', '#ff9f1c', '#e63946'][rnd() * 3 | 0]; P(rx + 2, ey + (rnd() - .5) * 6, -60 - rnd() * 80 - boostV * .3, (rnd() - .5) * 14, .35, c, 2); }
      if (v.exhaust === 'jet') P(rx + 4, vy0 + ih * .5 + tdy, -50 - boostV * .3, 0, .7, '#ffffff', 1);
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
    const shw = Math.max(6, (iw - 8) * (1 - Math.min(.85, alt / Math.max(1, Vy)))); rect(Vx - shw / 2, Vy + 13, shw, 2, `rgba(0,0,0,${Math.max(.08, .35 - alt / Math.max(1, Vy) * .4)})`); // shadow shrinks as it climbs
    if (flying && v.fly) { // nose up ~15° once airborne, easing in with altitude
      const tilt = -15 * Math.PI / 180 * Math.min(1, alt / Math.max(1, flyAlt * .6));
      cx.save(); cx.translate(bx + bw / 2, by + bh / 2); cx.rotate(tilt); cx.drawImage(v.img, -bw / 2, -bh / 2, bw, bh); cx.restore();
    } else cx.drawImage(v.img, bx, by, bw, bh);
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
      if (ev) ev.textContent = name(v) + ' · ' + name(Z[zw[zw.length - 1][0]]);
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
    reset(d = 0) { dist = target = d; shown = tierAt(d); alt = flyTarget(VEH[shown]); pop = tens = lunge = slide = stalled = 0; parts.length = texts.length = 0; },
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
