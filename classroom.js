// Brillion party classroom: drawn into the Scene canvas while Paper Bomb Party runs.
// Malaysian classroom: cream walls, louvre (nako) windows, ceiling fans, notice board,
// wall clock, Jalur Gemilang, wooden desks. The cikgu gets angrier as the turn clock runs
// down and, when a student fails, dashes over and gives a cartoon rotan swat on the palm.
const Classroom = (() => {
  let st = null;
  const parts = [];
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
  let cx;
  const rect = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function text(s, x, y, col, size = 7, align = 'center') {
    cx.font = `700 ${size}px Silkscreen, monospace`; cx.textAlign = align;
    cx.fillStyle = '#10131c'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cx.fillText(s, x + a, y + b);
    cx.fillStyle = col; cx.fillText(s, x, y);
  }
  const HEART = ['.RR.RR.', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'];
  const heart = (x, y, c, s = 1) => HEART.forEach((r, j) => [...r].forEach((ch, i) => ch === 'R' && rect(x + i * s, y + j * s, s, s, c)));
  const P = (x, y, vx, vy, life, col, s = 1, g = 0) => parts.length < 300 && parts.push({ x, y, vx, vy, life, max: life, col, s, g });

  function layout(W, H, PX) {
    const b = document.getElementById('board')?.getBoundingClientRect(), d = document.getElementById('dock')?.getBoundingClientRect();
    const bt = b ? { l: b.left / PX, r: b.right / PX, t: b.top / PX, b: b.bottom / PX } : { l: W * .2, r: W * .8, t: 24, b: H * .35 };
    const dockTop = d ? d.top / PX : H * .86, floorY = Math.round(bt.b + 12);
    // cikgu stands beside the board when there is room, otherwise in front of it
    const n = st.players.length;
    // biggest zoom (2, 1.5, 1), then 2 rows before 1, where the cikgu fits and desk rows don't overlap
    let z, side, home, y0, y1, rows, perRow, ok = false;
    // cap: the cikgu (48 sprite px) never taller than ~17% of the screen
    const zs = [1.5, 1.25, 1, .75].filter(v => v * 48 * PX <= H * PX * .17 + 1);
    fit: for (z of (zs.length ? zs : [.75])) for (rows of (n > 3 ? [2, 1] : [1])) {
      perRow = Math.ceil(n / rows);
      side = bt.l >= 48 * z + 4;
      home = side ? { x: Math.round(bt.l - 24 * z - 2), y: floorY + 8 } : { x: Math.round(Math.max(26 * z, bt.l + 26 * z)), y: Math.round(bt.b + 46 * z) };
      y0 = side ? floorY + 46 * z : home.y + 44 * z; y1 = Math.max(y0, dockTop - 26 * z);
      ok = perRow * 62 * z <= W - 16 && y0 + 24 * z <= dockTop - 2 && (rows === 1 || y1 - y0 >= 64 * z);
      if (ok) break fit;
    }
    if (!ok) { // squeeze (short phones): smallest zoom, desks sit just above the dock so students stay visible
      z = zs.at(-1) || .75; rows = n > 3 && W < 6 * 62 ? 2 : 1; perRow = Math.ceil(n / rows);
      y1 = dockTop - 26 * z; y0 = rows === 1 ? y1 : y1 - 40 * z;
    }
    // squeezed desks share the cikgu's height, so keep them to the right of the cikgu
    const xl = ok || side ? 8 : home.x + 26 * z, mid = (xl + W - 8) / 2;
    const gap = Math.min(110 * z, (W - 8 - xl) / perRow);
    const desks = st.players.map((_, i) => {
      const r = Math.floor(i / perRow), c = i % perRow, inRow = r === rows - 1 ? n - perRow * (rows - 1) : perRow;
      return { x: Math.round(mid + (c - (inRow - 1) / 2) * gap + (r % 2 ? gap * .25 : 0)), y: Math.round(rows === 1 ? lerp(y0, y1, .45) : lerp(y0, y1, r)) };
    });
    return { bt, floorY, desks, home, side, z };
  }

  function room(W, H, t, L) {
    const { bt, floorY } = L, ceilH = Math.max(6, Math.round(bt.t - 22));
    // ceiling, tube lights, ceiling fans
    rect(0, 0, W, ceilH, '#e9e4d6'); rect(0, ceilH - 1, W, 1, '#c9c2ae');
    for (const fx of [W * .18, W * .5, W * .82]) { rect(fx - 12, Math.max(1, ceilH * .35), 24, 2, '#ffffff'); rect(fx - 12, Math.max(1, ceilH * .35) + 2, 24, 1, '#cfd6e0'); }
    for (const fx of [W * .32, W * .68]) {
      const fy = Math.min(ceilH + 6, bt.t - 8);
      rect(fx, 0, 1, fy, '#8d99ae');
      for (let k = 0; k < 3; k++) { const a = t * 9 + k * 2.094, len = Math.cos(a) * 14; rect(Math.min(fx, fx + len), fy, Math.abs(len) + 1, 2, k ? '#b9c0cc' : '#d5dbe4'); }
      rect(fx - 2, fy - 1, 5, 3, '#59607a');
    }
    // wall with dado band
    rect(0, ceilH, W, floorY - ceilH, '#f2e2a8'); rect(0, floorY - 14, W, 14, '#d9b86c'); rect(0, floorY - 14, W, 1, '#c29c50'); rect(0, floorY - 2, W, 2, '#8a6a3a');
    // louvre windows each side of the board
    for (const [x0, x1] of [[6, bt.l - 46], [bt.r + 46, W - 6]]) {
      const w = x1 - x0; if (w < 26) continue;
      const wy = ceilH + 10, wh = Math.max(20, floorY - 28 - wy);
      rect(x0 - 2, wy - 2, w + 4, wh + 4, '#5b7a99');
      const g = cx.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, '#8fd0f2'); g.addColorStop(1, '#d6f0ff'); cx.fillStyle = g; cx.fillRect(Math.round(x0), Math.round(wy), Math.round(w), Math.round(wh));
      rect(x0, wy + wh * .7, w, wh * .3, '#6fb07a');
      for (let y = wy + 2; y < wy + wh; y += 4) { rect(x0, y, w, 1, 'rgba(255,255,255,.55)'); rect(x0, y + 1, w, 1, 'rgba(80,110,140,.35)'); }
      for (let x = x0; x < x1; x += Math.max(14, w / 3)) rect(x, wy, 2, wh, '#5b7a99');
    }
    // Jalur Gemilang (left) and class plate above the board
    if (bt.l > 70) {
      const fx = bt.l - 40, fy = ceilH + 8;
      for (let i = 0; i < 14; i++) rect(fx, fy + i, 24, 1, i % 2 ? '#ffffff' : '#cc0001');
      rect(fx, fy, 12, 8, '#010066'); rect(fx + 3, fy + 2, 3, 4, '#ffcc00'); rect(fx + 4, fy + 2, 2, 4, '#010066'); rect(fx + 7, fy + 3, 2, 2, '#ffcc00');
      rect(fx - 1, fy, 1, 20, '#8a6a3a');
    }
    // wall clock (red hand sweeps with the turn timer) and notice board
    const ckx = Math.min(W - 14, bt.r + 22), cky = ceilH + 16;
    if (bt.r + 34 < W) {
      cx.fillStyle = '#10131c'; cx.beginPath(); cx.arc(ckx, cky, 10, 0, 7); cx.fill();
      cx.fillStyle = '#ffffff'; cx.beginPath(); cx.arc(ckx, cky, 8, 0, 7); cx.fill();
      const a = st.timeFrac * 6.283 - 1.571; cx.strokeStyle = '#e63946'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(ckx, cky); cx.lineTo(ckx + Math.cos(a) * 7, cky + Math.sin(a) * 7); cx.stroke();
      cx.strokeStyle = '#10131c'; cx.beginPath(); cx.moveTo(ckx, cky); cx.lineTo(ckx, cky - 5); cx.moveTo(ckx, cky); cx.lineTo(ckx + 4, cky); cx.stroke();
    }
    if (W - bt.r > 60) {
      const nx = bt.r + 40, ny = ceilH + 32, nw = Math.min(50, W - nx - 52 > 0 ? 50 : W - nx - 8), nh = 26;
      if (nw > 20) { rect(nx, ny, nw, nh, '#b07a45'); rect(nx, ny, nw, 1, '#d29a62'); for (const [px, py, c] of [[3, 3, '#ffffff'], [16, 5, '#ffe066'], [30, 3, '#9fe1ff'], [8, 14, '#ffb3c7'], [24, 15, '#ffffff']]) if (px + 12 < nw) { rect(nx + px, ny + py, 11, 8, c); rect(nx + px + 5, ny + py, 1, 1, '#e63946'); } }
    }
    // terrazzo floor with perspective lines
    rect(0, floorY, W, H - floorY, '#bdb7a9');
    cx.fillStyle = '#a9a394'; for (let i = 0; i < 160; i++) cx.fillRect((i * 97) % W, floorY + (i * 61) % Math.max(1, H - floorY), 1, 1);
    for (let k = 1; k < 12; k++) rect(0, floorY + k * k * 2.2, W, 1, 'rgba(120,112,98,.45)');
    cx.strokeStyle = 'rgba(120,112,98,.35)'; cx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) { cx.beginPath(); cx.moveTo(W / 2 + i * 22, floorY); cx.lineTo(W / 2 + i * 70, H); cx.stroke(); }
    // teacher's desk beside the board (only when there is room)
    const tdx = bt.r + 8, tdy = floorY + 8;
    if (tdx + 56 < W) rect(tdx, tdy - 6, 56, 6, '#8a5a2b'); rect(tdx, tdy - 6, 56, 1, '#b07a45'); if (tdx + 56 < W) { rect(tdx + 2, tdy, 52, 12, '#6e4520');
    rect(tdx + 6, tdy - 11, 12, 5, '#3a86ff'); rect(tdx + 7, tdy - 14, 10, 3, '#e63946'); rect(tdx + 40, tdy - 12, 6, 6, '#2ec4b6'); }
  }

  function desk(x, y, z) {
    const r = (a, b, w, h, c) => rect(x + a * z, y + b * z, w * z, h * z, c);
    r(-22, 5, 3, 17, '#8d99ae'); r(19, 5, 3, 17, '#8d99ae');
    r(-24, 0, 48, 5, '#c8945a'); r(-24, 0, 48, 1, '#e3b27c'); r(-22, 5, 44, 8, '#9c6b38'); r(-22, 12, 44, 1, '#7a5228');
  }

  function rotan(hx, hy, ang, len = 30, th = 2) {
    for (let i = 0; i < len; i++) rect(hx + Math.cos(ang) * i, hy + Math.sin(ang) * i, th, th, i > len - 4 ? '#d9a466' : i % 6 < 1 ? '#7a4a22' : '#a0703a');
  }

  function draw(c, W, H, dt, t, PX) {
    cx = c; if (!st) return;
    st.clock += dt;
    const L = layout(W, H, PX), z = L.z;
    room(W, H, t, L);
    // swat animation drives the teacher position + rotan angle
    let tp = { ...L.home }, ang = st.anger > .45 ? -1.15 + Math.sin(t * 7) * .2 * st.anger : 1.2, carry = st.anger > .2 || st.swat;
    const sw = st.swat;
    if (sw) {
      sw.t += dt;
      const d = L.desks[sw.i], spot = { x: d.x - 34 * z, y: d.y + 8 * z };
      if (sw.t < .35) { const k = ease(sw.t / .35); tp = { x: lerp(L.home.x, spot.x, k), y: lerp(L.home.y, spot.y, k) - Math.sin(k * 3.14) * 8 }; ang = -1.2; }
      else if (sw.t < 1.25) { tp = spot; ang = sw.t < .55 ? lerp(-1.2, -2.6, (sw.t - .35) / .2) : sw.t < .65 ? lerp(-2.6, .35, (sw.t - .55) / .1) : .35; }
      else { const k = ease(Math.min(1, (sw.t - 1.25) / .45)); tp = { x: lerp(spot.x, L.home.x, k), y: lerp(spot.y, L.home.y, k) - Math.sin(k * 3.14) * 6 }; ang = 1.2; }
      if (sw.t >= .62 && !sw.hit) {
        sw.hit = true; sw.onHit?.();
        for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = (30 + Math.random() * 70) * z; P(d.x + 12 * z, d.y - 2 * z, Math.cos(a) * v, Math.sin(a) * v, .5 + Math.random() * .4, ['#ffd23f', '#ffffff', '#ff9f1c'][i % 3], 2, 60); }
      }
      if (sw.t >= 1.75) { st.swat = null; sw.onDone?.(); }
    }
    // students at desks, back row first
    const order = st.players.map((p, i) => i).sort((a, b) => L.desks[a].y - L.desks[b].y);
    for (const i of order) {
      const p = st.players[i], d = L.desks[i], active = i === st.cur && !st.over, out = p.hp <= 0;
      const hitNow = sw && sw.i === i && sw.hit && sw.t < 1.3;
      const jx = hitNow ? Math.round(Math.sin(t * 60) * 2 * z) : 0, jy = p.cheer > 0 ? -Math.round(Math.sin(p.cheer * 9.4) * 5 * z) : 0;
      if (p.cheer > 0) p.cheer = Math.max(0, p.cheer - dt);
      if (active) { cx.fillStyle = 'rgba(255,210,63,.25)'; cx.beginPath(); cx.ellipse(d.x, d.y + 20 * z, 30 * z, 6 * z, 0, 0, 7); cx.fill(); }
      cx.globalAlpha = out ? .35 : 1;
      const bob = active ? Math.round(Math.sin(t * 8)) : 0;
      const sz = Math.round(34 * z);
      cx.drawImage(p.img, d.x - sz / 2 + jx, d.y - 27 * z + (out ? 8 * z : 0) + bob + jy, sz, sz);
      cx.globalAlpha = 1;
      desk(d.x, d.y, z);
      if (sw && sw.i === i && sw.t > .4 && sw.t < 1.3) rect(d.x + 8 * z, d.y - 3 * z, 6 * z, 3 * z, '#c68863'); // palm out on the desk
      // name, hearts, merit pips
      const ny = d.y - 34 * z, hs = Math.round(z);
      text(p.name.slice(0, 10), d.x, ny, active ? '#ffd23f' : out ? '#9fb0c3' : '#ffffff', Math.max(7, Math.round(7 * z)));
      for (let h = 0; h < 3; h++) heart(d.x - 12 * hs + h * 9 * hs, ny + 3, h < p.hp ? '#ff4d5e' : '#59607a', hs);
      for (let m = 0; m < 3; m++) rect(d.x - 7 * z + m * 5 * z, ny + 3 + 7 * hs, 4 * z, 2 * z, m < p.merit ? '#6ee7a0' : 'rgba(16,19,28,.4)');
      if (out) text(st.outLabel, d.x, d.y + 10 * z, '#ff4d5e', Math.max(7, Math.round(7 * z)));
      if (active) {
        const ay = ny - 14 * z + Math.round(Math.sin(t * 6) * 2);
        rect(d.x - 3 * z, ay, 7 * z, 2 * z, '#ffd23f'); rect(d.x - 2 * z, ay + 2 * z, 5 * z, 2 * z, '#ffd23f'); rect(d.x - z, ay + 4 * z, 3 * z, 2 * z, '#ffd23f');
        if (st.typing) { rect(d.x + 16 * z, d.y - 30 * z, 16 * z, 9 * z, '#ffffff'); for (let k = 0; k < 3; k++) if ((t * 4 + k) % 3 < 2) rect(d.x + (19 + k * 4) * z, d.y - 27 * z, 2 * z, 2 * z, '#10131c'); }
      }
      if (hitNow) text('ADUH!', d.x + 24 * z, d.y - 36 * z, '#ff4d5e', Math.max(9, Math.round(9 * z)), 'left');
    }
    // teacher: redder face + rotan as the clock runs out
    const lvl = sw ? 3 : Math.min(3, Math.floor(st.anger * 3.99));
    const tj = st.anger > .6 && !sw ? Math.round(Math.sin(t * 50) * st.anger) : 0;
    const tw = Math.round(48 * z), img = st.teacher[lvl];
    cx.drawImage(img, tp.x - tw / 2 + tj, tp.y - tw, tw, tw);
    if (carry) rotan(tp.x + 16 * z + tj, tp.y - 22 * z, ang, Math.round(30 * z), Math.round(2 * z));
    if (lvl >= 2) { const vx = tp.x + 10 * z, vy = tp.y - 50 * z; for (const [a, b] of [[0, 0], [4, 0], [0, 4], [4, 4]]) { rect(vx + a, vy + b, 3, 1, '#e63946'); rect(vx + a + (a ? 0 : 2), vy + b + (b ? -1 : 1), 1, 2, '#e63946'); } }
    if (st.anger > .82 || sw) if (Math.random() < .4) P(tp.x + (Math.random() - .5) * 16 * z, tp.y - 46 * z, (Math.random() - .5) * 10, -20 - Math.random() * 15, .8, '#ffffff', 2);
    if (st.say && st.say.until > st.clock) {
      cx.font = '700 7px Silkscreen, monospace'; const w = cx.measureText(st.say.text).width + 10;
      // beside the board when it fits there; otherwise just under the board, to the cikgu's right (the board is a DOM layer on top)
      const fitsLeft = L.side && !sw && w <= L.bt.l - 5;
      const bx = fitsLeft ? Math.max(2, Math.min(L.bt.l - w - 3, tp.x - w / 2)) : Math.max(2, Math.min(W - w - 2, tp.x + 18));
      const by = fitsLeft ? tp.y - 50 * z - 14 : sw ? tp.y - 54 * z : Math.max(tp.y - 54 * z, L.bt.b + 8);
      rect(bx, by, w, 12, '#ffffff'); rect(bx, by + 12, w, 1, '#10131c'); rect(bx + 2, by + 12, 4, 3, '#ffffff');
      cx.fillStyle = '#10131c'; cx.textAlign = 'left'; cx.fillText(st.say.text, bx + 5, by + 9);
    }
    if (sw && sw.hit && sw.t < 1.2) { const d = L.desks[sw.i], k = Math.min(1, (sw.t - .62) * 6); text('PAP!', d.x + 6 * z, d.y - (8 + k * 6) * z, '#ffd23f', Math.round((10 + k * 8) * z)); }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; cx.globalAlpha = Math.min(1, p.life / p.max * 1.5); rect(p.x, p.y, p.s, p.s, p.col);
    }
    cx.globalAlpha = 1;
  }

  return {
    draw,
    start(cfg) { st = { clock: 0, anger: 0, timeFrac: 0, cur: 0, typing: false, swat: null, say: null, over: false, outLabel: 'KELUAR', cls: '5 SAINS 1', ...cfg }; parts.length = 0; },
    set(patch) { if (st) Object.assign(st, patch); },
    say(text, secs = 1.6) { if (st) st.say = { text, until: st.clock + secs }; },
    cheer(i) { if (st) st.players[i].cheer = .35; },
    swat(i, onHit, onDone) { if (st) st.swat = { i, t: 0, hit: false, onHit, onDone }; },
  };
})();
