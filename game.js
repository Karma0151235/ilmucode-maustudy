{
const $ = s => document.querySelector(s);
const app = $('#app'), topbar = $('#topbar');
const G = window.gsap; // optional: UI tweens. Page works without it (offline).
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tw = (fn) => { if (G && !calm) try { fn(G); } catch { /* animation only */ } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a, rnd = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => ymd(new Date());
const dayNo = () => Math.floor((new Date(today()) - new Date('2026-12-01')) / 864e5) + 1;
function seeded(str) { // deterministic RNG so every player gets the same daily set
  let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}

// Seconds to answer come from each question's difficulty (Ilmu.DIFFICULTY: easy 10, medium 15, hard 20).
// NEXT = seconds before the next question (Settings).
const DIFF = Ilmu.DIFFICULTY, DIFFS = Object.keys(DIFF);
const DEFAULT_SET = { next: 3, party: 12, strict: true };
let NEXT = DEFAULT_SET.next;

// ---------- Save: one versioned localStorage key ----------
const KEY = 'maustudy.save', OLD_KEY = 'brillion.save', VER = 1, memStore = {};
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return memStore[k] ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { memStore[k] = v; } },
};
const newProfile = name => ({ name, xp: 0, best: 0, bestAlt: 0, daily: {}, q: {}, joined: today(), days: {} }); // days: date -> questions answered
const fresh = () => ({ v: VER, lang: 'en', sub: 'kimia', diff: 'easy', cur: 'p1', profiles: { p1: newProfile('Murid 1') }, pav: 0, mute: false, set: { ...DEFAULT_SET }, bag: {} });
function migrate(d) {
  if (!d || typeof d !== 'object' || !d.profiles || typeof d.profiles !== 'object' || !Object.keys(d.profiles).length) throw new Error('bad save');
  if (d.v > VER) throw new Error('newer save');
  // ponytail: v1 is the only format. When VER bumps, add steps here: if (d.v === 1) { ...; d.v = 2 }
  const f = fresh();
  for (const k of ['lang', 'sub', 'diff', 'pav', 'mute', 'set', 'bag']) d[k] ??= f[k];
  for (const k in DEFAULT_SET) d.set[k] ??= DEFAULT_SET[k];
  delete d.set.think; // answer time now comes from question difficulty
  if (!DIFF[d.diff]) d.diff = f.diff;
  for (const p of Object.values(d.profiles)) { p.joined ??= Object.keys(p.daily || {}).sort()[0] || today(); const n = newProfile(String(p.name || 'Murid')); for (const k in n) p[k] ??= n[k]; }
  if (!d.profiles[d.cur]) d.cur = Object.keys(d.profiles)[0];
  d.v = VER; return d;
}
let S; try { S = migrate(JSON.parse(store.get(KEY) ?? store.get(OLD_KEY))); } catch { S = fresh(); } // keeps saves from the Brillion days
const save = () => store.set(KEY, JSON.stringify(S));
const applySettings = () => { NEXT = S.set.next; };
applySettings();
const P = () => S.profiles[S.cur];
const logDay = () => { const p = P(); p.days[today()] = (p.days[today()] || 0) + 1; };
// Consecutive days with at least one answer, ending today (or yesterday, so the streak survives until tonight).
function streaks(days) {
  const d = new Date(); if (!days[ymd(d)]) d.setDate(d.getDate() - 1);
  let cur = 0; while (days[ymd(d)]) { cur++; d.setDate(d.getDate() - 1); }
  let best = 0, run = 0, prev = null;
  for (const k of Object.keys(days).sort()) { const t = new Date(k + 'T00:00'); run = prev && (t - prev) / 864e5 === 1 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
  return { cur, best };
}

// ---------- Language + content helpers ----------
const L = (ms, en) => S.lang === 'en' ? en : ms;
const SUB = Object.fromEntries(BANK.subjects.map(s => [s.id, s]));
const SUBS = [...BANK.subjects.map(s => s.id), 'all']; // order the ◀ ▶ picker cycles through
const subName = s => s[S.lang] || s.ms;
// Questions come from the pipeline in questions.js (sources -> ilmu -> normalise); see Q below.
const side = q => q[S.lang] || q.ms;                    // { prompt, answer, options?, explain? }; BM-only subjects fall back to BM
const accepts = q => q.accept;                          // either language is accepted
const related = q => Object.keys(q.related);
const hintFor = (q, w) => q.related[w][S.lang === 'en' ? 0 : 1];
const typed = q => q.type !== 'mcq';
const DIFF_NAME = { easy: ['Mudah', 'Easy'], medium: ['Sederhana', 'Medium'], hard: ['Sukar', 'Hard'] };
const diffName = d => L(...DIFF_NAME[d]);
const TYPE_NAME = { term: ['Istilah', 'Term'], fill: ['Isi tempat kosong', 'Fill in the blank'], mcq: ['Objektif', 'Objective'] };
let Q = [];                                             // every playable question, loaded at boot
const closeMsg = rt => L(`Hampir! Keluarga perkataan betul (${esc(rt)}…), tapi istilah tepat lain sikit.`, `Close! Right word family (${esc(rt)}…), but not the exact term.`);
const inSub = list => S.sub === 'all' ? list : list.filter(q => q.subject === S.sub);
const count = id => Q.filter(q => q.subject === id).length;
const RANKS = [[0, 'Murid Baru', 'New Student'], [500, 'Pengawas', 'Prefect'], [1500, 'Ketua Kelas', 'Class Monitor'], [3500, 'Pelajar Cemerlang', 'Top Student'], [7000, 'Straight A+', 'Straight A+']];
const rank = xp => { const r = RANKS.filter(r => xp >= r[0]).pop(); return L(r[1], r[2]); };
const GRADES = [[90, 'A+'], [80, 'A'], [70, 'A-'], [65, 'B+'], [60, 'B'], [55, 'C+'], [50, 'C'], [45, 'D'], [40, 'E'], [0, 'G']];

// ---------- Character sprites (auto-shaded + outlined by Scene.sprite) ----------
const MAPS = {
  teacherM: ['................', '.....HHHHHH.....', '....HHHHHHHH....', '....HSSSSSSH....', '....SGGSSGGS....', '....SGESSEGS....', '....SSSSSSSS....', '.....SSMMSS.....', '......SSSS......', '....CCCWWCCC....', '...CCCCWWCCCC...', '...CCCCWWCCCC...', '...SS.CWWC.SS...', '....PPPPPPPP....', '....PP....PP....', '...KKK....KKK...'],
  teacherF: ['................', '.....TTTTTT.....', '....TTTTTTTT....', '...TTSSSSSSTT...', '...TTSESSESTT...', '...TTSSSSSSTT...', '...TTTSMMSTTT...', '...TTTTTTTTTT...', '..TTTTTTTTTTTT..', '...CCCCCCCCCC...', '...CCCCCCCCCC...', '...SCCCCCCCCS...', '....PPPPPPPP....', '....PPPPPPPP....', '....PPPPPPPP....', '....KK....KK....'],
  boy: ['................', '....HHHHHHHH....', '...HHHHHHHHHH...', '...HSSSSSSSSH...', '....SESSSSES....', '....SSSSSSSS....', '.....SSMMSS.....', '......SSSS......', '....WWWNNWWW....', '...WWWWNNWWWW...', '...WWWWNNWWWW...', '...SS.WNNW.SS...', '....PPPPPPPP....', '....PP....PP....', '....PP....PP....', '...KKK....KKK...'],
  girl: ['................', '....HHHHHHHH....', '...HHHHHHHHHHH..', '...HSSSSSSSSHHH.', '...HSESSSSESHHH.', '...HSSSSSSSSH.H.', '....SSSMMSSS..H.', '......SSSS......', '....WWWWWWWW....', '...WWWWWWWWWW...', '...WWWWWWWWWW...', '...SWWWWWWWWS...', '....PPPPPPPP....', '...PPPPPPPPPP...', '...PPPPPPPPPP...', '....KK....KK....'],
  bomb: ['..........Y.....', '.........YOY....', '..........F.....', '.........F......', '....WWWWWF......', '...WWWWWWWWW....', '...WLLLLLLLW....', '...WWWWWWWWW....', '...WLLLLLLWW....', '...WWWWWWWWW....', '...WLLLLLLLW....', '...WWWWWWWWW....', '...WLLLLWWWW....', '...WWWWWWWWW....', '...WWWWWRRRW....'],
  calendar: ['..K.......K...', '.RRRRRRRRRRRR.', '.RRRRRRRRRRRR.', '.WWWWWWWWWWWW.', '.WGGWGGWGGWGG.', '.WWWWWWWWWWWW.', '.WGGWGGWYYWGG.', '.WWWWWWWYYWWW.', '.WGGWGGWGGWGG.', '.WWWWWWWWWWWW.', '.WGGWGGWWWWWW.', '.WWWWWWWWWWWW.'],
  paper: ['.WWWWWWWWWWW..', '.WWRRWWWWWWW..', '.WRWWRWWRWWW..', '.WRRRRWRRRWW..', '.WRWWRWWRWWW..', '.WRWWRWWWWWW..', '.WWWWWWWWWWW..', '.WLLLLLLLLWW..', '.WWWWWWWWWWW..', '.WLLLLLLLWWW..', '.WWWWWWWWWWW..', '.WLLLLLWWWWW..', '.WWWWWWWWWWW..'],
  heart: ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'],
};
const BASE = { H: '#2b1d14', E: '#141414', M: '#a8473f', G: '#1d1d1d', W: '#f6f5ef', N: '#1f5c3a', P: '#24543b', K: '#ededed', T: '#f7f7f7', L: '#8ea3c4', F: '#7a4a22', Y: '#ffd23f', O: '#ff9f1c', R: '#e63946', S: '#c68863', C: '#d1495b' };
const spriteCache = {};
function sprite(name, pal = {}) {
  const k = name + JSON.stringify(pal);
  return spriteCache[k] ??= Scene.sprite(MAPS[name], { ...BASE, ...pal }).toDataURL();
}
const teacher = s => sprite(s.kind === 'f' ? 'teacherF' : 'teacherM', { C: s.shirt, S: s.skin, P: '#2e2e48', K: '#3a2a1a', T: '#f3d9e4' });
// Secondary uniform: boys white shirt + olive-green trousers; girls white baju kurung + turquoise kain, often a white tudung.
const OLIVE = '#4b5d2a', TURQ = '#2fb5b8';
const AVATARS = [['boy', { S: '#e0ac7e', P: OLIVE }], ['teacherF', { C: '#f6f5ef', P: TURQ, S: '#c68863', T: '#ffffff' }], ['girl', { S: '#f1c9a0', P: TURQ }], ['boy', { S: '#8d5a3b', P: OLIVE }], ['teacherF', { C: '#f6f5ef', P: TURQ, S: '#8d5a3b', T: '#ffffff' }], ['girl', { S: '#c68863', P: TURQ, H: '#4a2a14' }]];
const avatarC = i => Scene.sprite(MAPS[AVATARS[i % AVATARS.length][0]], { ...BASE, ...AVATARS[i % AVATARS.length][1] });
// Four moods for the party cikgu: calm -> annoyed -> angry (frown, shouting) -> red-faced.
function teacherFrames(s) {
  const f = s.kind === 'f', base = MAPS[f ? 'teacherF' : 'teacherM'], angry = base.slice();
  if (f) { angry[3] = '...TTEESSEETT...'; angry[6] = '...TTTMMMMTTT...'; } else { angry[3] = '....HEESSEEH....'; angry[7] = '.....SMMMMS.....'; }
  return [0, .3, .6, 1].map(k => Scene.sprite(k >= .6 ? angry : base, { ...BASE, C: s.shirt, S: Scene.mix(s.skin, '#e0302a', k * .75), M: k >= .6 ? '#4a0d0d' : BASE.M, P: '#2e2e48', K: '#3a2a1a', T: '#f3d9e4' }));
}
const avatar = i => sprite(...AVATARS[i % AVATARS.length]);

// ---------- Sound + scene wiring ----------
Sound.muted = S.mute;
Scene.lang = S.lang;
const vehName = m => Scene.name(Scene.VEH[Scene.tierAt(m)]);
function banner(big, small) {
  const b = document.createElement('div'); b.className = 'banner';
  b.innerHTML = `<b>${esc(big)}</b><span>${esc(small)}</span>`;
  document.body.append(b);
  if (G && !calm) G.timeline({ onComplete: () => b.remove() })
    .from(b, { scale: .2, opacity: 0, duration: .5, ease: 'back.out(3)' })
    .to(b, { y: -30, opacity: 0, duration: .5, delay: 1.2, ease: 'power2.in' });
  else setTimeout(() => b.remove(), 1800);
}
Scene.onUpgrade = (tier, v) => { Sound.upgrade(); banner(L('NAIK TARAF!', 'UPGRADE!'), Scene.name(v)); };
Scene.onDowngrade = (tier, v) => { Sound.downgrade(); banner(L('TURUN TARAF!', 'DOWNGRADE!'), Scene.name(v)); };
const PENALTY = { wrong: 40, time: 40, gave: 20 }; // points lost (x10 = metres) per miss
addEventListener('pointerdown', () => Sound.unlock());
addEventListener('keydown', () => Sound.unlock());
// HUD strip: the sky above the road. Home shows the hero; play shows distance + countdown.
function sky(mode, html = '') {
  const h = $('#hud');
  if (h.className !== mode || mode !== 'play') scrollTo(0, 0);
  h.className = mode;
  $('#mini').classList.toggle('on', mode === 'play');
  document.body.classList.toggle('inparty', mode === 'party');
  h.innerHTML = mode === 'party' ? '' : mode === 'play'
    ? `<div class="meter"><b id="dist">0 m</b><span id="veh"></span><div class="next"><i id="nextbar"></i></div><small id="nexttxt"></small></div><div class="cd off" id="cd"></div>`
    : html;
}
function calmScene(d) { Scene.reset(d); Scene.tension(0); }
function setCount(left, on, T = 10) {
  const tb = $('#tb'); if (tb) { tb.style.width = Math.max(0, left / T * 100) + '%'; tb.parentNode.classList.toggle('hot', on && left <= 2); }
  const c = $('#cd'); if (!c) return;
  const n = Math.max(0, Math.ceil(left));
  c.classList.toggle('off', !on); c.classList.toggle('hot', on && left <= 2);
  c.style.setProperty('--p', Math.max(0, Math.min(1, left / T))); // drains the stopwatch ring
  if (c.textContent !== String(n)) { c.textContent = n; if (on) tw(g => g.fromTo(c, { scale: 1.35 }, { scale: 1, duration: .35, ease: 'back.out(3)' })); }
}

// ---------- Screen plumbing ----------
let tick = null, later = null, redraw = () => {};
const stop = () => { Scene.home = false; clearInterval(tick); clearTimeout(later); tick = later = null; document.onkeydown = null; Scene.tension(0); Scene.custom = null; $('#ov').innerHTML = ''; leaveRoom(); };
function top() {
  topbar.innerHTML = `<div class="langsw" role="group" aria-label="Language / Bahasa"><span class="lt">${L('BAHASA', 'LANGUAGE')}</span>${['en', 'ms'].map(l => `<button class="${S.lang === l ? 'on' : ''}" data-lang="${l}" aria-pressed="${S.lang === l}">${l === 'ms' ? 'BM' : 'EN'}</button>`).join('')}</div>
    ${net ? '' : (() => { const onP = redraw === profile, onS = redraw === settings, hm = L('Laman utama', 'Home'); // the open page's icon becomes Home
      return `<button class="ib icon" id="prof" aria-label="${onP ? hm : L('Profil', 'Profile')}" title="${onP ? hm : L('Profil', 'Profile')}">${pix(onP ? HOME : PERSON)}</button>
    <button class="ib icon" id="gear" aria-label="${onS ? hm : L('Tetapan', 'Settings')}" title="${onS ? hm : L('Tetapan', 'Settings')}">${pix(onS ? HOME : GEAR)}</button>`; })()}`;
  topbar.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { S.lang = b.dataset.lang; Scene.lang = S.lang; document.documentElement.lang = S.lang; save(); redraw(); });
  if (!net) { $('#prof').onclick = () => redraw === profile ? home() : profile(); $('#gear').onclick = () => redraw === settings ? home() : settings(); }
}
// Pixel icons as crisp SVG rects (no icon font, no emoji)
const GEAR = ['....XXXX....', '....XXXX....', '.XX.XXXX.XX.', '.XXXXXXXXXX.', '..XXXXXXXX..', 'XXXXX..XXXXX', 'XXXXX..XXXXX', '..XXXXXXXX..', '.XXXXXXXXXX.', '.XX.XXXX.XX.', '....XXXX....', '....XXXX....'];
const PERSON = ['....XXXX....', '...XXXXXX...', '...XXXXXX...', '...XXXXXX...', '....XXXX....', '............', '..XXXXXXXX..', '.XXXXXXXXXX.', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX'];
const HOME = ['.....XX.....', '....XXXX....', '...XXXXXX...', '..XXXXXXXX..', '.XXXXXXXXXX.', 'XXXXXXXXXXXX', '.XXXXXXXXXX.', '.XXXX..XXXX.', '.XXXX..XXXX.', '.XXXX..XXXX.', '.XXXX..XXXX.', '.XXXXXXXXXX.'];
const CROSS = ['XX........XX', 'XXX......XXX', '.XXX....XXX.', '..XXX..XXX..', '...XXXXXX...', '....XXXX....', '....XXXX....', '...XXXXXX...', '..XXX..XXX..', '.XXX....XXX.', 'XXX......XXX', 'XX........XX'];
const CHECK = ['............', '..........XX', '.........XXX', '........XXX.', '.......XXX..', 'XX....XXX...', 'XXX..XXX....', '.XXXXXX.....', '..XXXX......', '...XX.......', '............', '............'];
const HELP = ['...XXXXXX...', '..XXXXXXXX..', '.XXX....XXX.', '.XXX....XXX.', '........XXX.', '......XXXX..', '.....XXXX...', '.....XXX....', '.....XXX....', '............', '.....XXX....', '.....XXX....'];
const pix = rows => `<svg viewBox="0 0 12 12" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true" fill="currentColor">${rows.flatMap((r, y) => [...r].map((c, x) => c === 'X' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '')).join('')}</svg>`;
const shake = el => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); btn.textContent = L('Disalin!', 'Copied!'); }
  catch { btn.textContent = L('Salin teks di atas', 'Copy the text above'); }
}
// 3-second auto-advance after each answer, with Pause / Next. Space pauses, Enter skips.
function advancer(go) {
  let left = NEXT, paused = false;
  const paint = () => {
    const a = $('#adv'); if (!a) return;
    a.classList.toggle('paused', paused);
    a.querySelector('i').style.width = Math.max(0, left / NEXT * 100) + '%';
    const pb = a.querySelector('[data-pause]'); pb.textContent = paused ? '▶' : '❚❚'; pb.setAttribute('aria-label', paused ? L('Teruskan', 'Resume') : L('Jeda', 'Pause'));
    a.querySelector('[data-next] span').textContent = paused ? L('Seterusnya', 'Next') : `${L('Seterusnya', 'Next')} · ${Math.ceil(left)}`;
  };
  const done = () => { clearInterval(tick); go(); };
  clearInterval(tick);
  tick = setInterval(() => { if (paused) return; left -= .1; paint(); if (left <= 0) done(); }, 100);
  document.onkeydown = e => {
    if (e.key === ' ') { e.preventDefault(); paused = !paused; paint(); }
    else if (e.key === 'Enter') { e.preventDefault(); done(); }
  };
  return {
    html: () => `<div class="adv" id="adv"><button class="btn ghost small pz" data-pause title="${L('Jeda (Space)', 'Pause (Space)')}"></button><button class="btn nextb" data-next title="Enter"><i></i><span></span> ▶</button></div>`,
    bind() { $('#adv [data-pause]').onclick = () => { paused = !paused; paint(); }; $('#adv [data-next]').onclick = done; paint(); document.activeElement?.blur(); },
  };
}

// ---------- Home ----------
function home() {
  stop(); redraw = home; top(); Scene.subject = S.sub; Scene.home = true; // fly low so the logo stays clear
  const p = P(), done = p.daily[today()], ba = p.bestAlt;
  if (home.fresh !== false) calmScene(ba); home.fresh = false;
  sky('home', `<div class="hero"><h1 class="logo">MAU<span>STUDY</span></h1>
    <div class="tag1">${L('ULANG KAJI SPM · PECUT KE A+', 'SPM REVISION · RACE TO A+')}</div>
    <div class="tag2">${L(`${DIFF[S.diff]} saat setiap soalan · jawapan betul = pecutan nitro`, `${DIFF[S.diff]} seconds a question · right answer = nitro boost`)}</div></div>`);
  app.innerHTML = `
    <div class="picks">
      ${(() => { const sb = SUB[S.sub]; return `<div><div class="label">${L('PILIH CIKGU', 'PICK YOUR CIKGU')}</div><div class="pick" role="group" aria-label="${L('Subjek', 'Subject')}">
        <button class="arr" data-step="sub:-1" aria-label="${L('Subjek sebelum', 'Previous subject')}">◀</button>
        <div class="pv" aria-live="polite"><img class="px" src="${sb ? teacher(sb) : avatar(0)}" alt=""><span><b>${sb ? subName(sb) : L('Semua', 'All')}</b><small>${sb ? `${sb.langs.length > 1 ? 'BM · EN' : 'BM'} · ${count(sb.id)} ${L('soalan', 'questions')}` : L('Campur semua subjek', 'All subjects mixed')}</small></span></div>
        <button class="arr" data-step="sub:1" aria-label="${L('Subjek seterusnya', 'Next subject')}">▶</button></div></div>`; })()}
      ${(() => { const k = DIFFS.indexOf(S.diff); return `<div><div class="label">${L('TAHAP KESUKARAN', 'DIFFICULTY')}</div><div class="pick" role="group" aria-label="${L('Tahap kesukaran', 'Difficulty')}">
        <button class="arr" data-step="diff:-1" aria-label="${L('Lebih mudah', 'Easier')}">◀</button>
        <div class="pv" aria-live="polite"><span class="pips" aria-hidden="true">${'<i class="f"></i>'.repeat(k + 1)}${'<i></i>'.repeat(2 - k)}</span><span><b>${diffName(S.diff)}</b><small>${DIFF[S.diff]} s ${L('setiap soalan', 'a question')}</small></span></div>
        <button class="arr" data-step="diff:1" aria-label="${L('Lebih sukar', 'Harder')}">▶</button></div></div>`; })()}
    </div>
    <button class="feat" data-m="party"><span class="t">${L('BARU · RAMAI PEMAIN', 'NEW · MULTIPLAYER')}</span><img class="px" src="${teacherFrames(SUB[S.sub] || BANK.subjects[0])[3].toDataURL()}" alt=""><span><b>${L('PARTI KELAS', 'CLASS PARTY')}</b><small>${L('2–6 pemain · dalam talian · kongsi kod bilik, jawab sebelum sumbu habis', '2–6 players · online · share a room code, answer before the fuse runs out')}</small></span><span class="n cap">▶</span></button>
    <button class="btn big" data-m="practice"><i>▶</i> ${L('MULA PECUT', 'START RACE')} <i>▶</i></button>
    <div class="modes2">
      <button class="mcard" data-m="daily"><img class="px" src="${sprite('calendar', { G: '#c9d1dc', Y: '#ffcc29', K: '#59607a' })}" alt=""><span><b>${L('Cabaran Harian', 'Daily Challenge')}</b><small>${L('Hari', 'Day')} #${dayNo()} · ${done != null ? `<em class="ok">✓ ${Scene.fmt(done * 10)}</em>` : L('7 soalan, sama untuk semua', '7 questions, same for everyone')}</small></span><i>▶</i></button>
      <button class="mcard" data-m="exam"><img class="px" src="${sprite('paper', { L: '#8ea3c4' })}" alt=""><span><b>${L('Ujian SPM', 'SPM Test')}</b><small>${L('10 objektif · gred anggaran', '10 objective · estimated grade')}</small></span><i>▶</i></button>
    </div>
    <p class="dim cap foot">${ba ? L('Rekod terjauh', 'Best distance') + ': ' + Scene.fmt(ba) + ' · ' + vehName(ba) : L('Tiada rekod lagi', 'No record yet')}</p>`;
  app.querySelectorAll('[data-step]').forEach(b => b.onclick = () => { // ◀ ▶ cycle through subjects / difficulties
    const [what, d] = b.dataset.step.split(':'), list = what === 'sub' ? SUBS : DIFFS, key = what === 'sub' ? 'sub' : 'diff';
    S[key] = list[(list.indexOf(S[key]) + +d + list.length) % list.length]; save(); Sound.click(); home();
  });
  const go = { practice: () => runRace('practice', pickPractice()), daily: () => runRace('daily', pickDaily()), exam: () => runExam(pickExam()), party: () => partySetup() };
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = go[b.dataset.m]);
  if (!home.animated) { home.animated = true; tw(g => { g.from('.logo', { y: -80, opacity: 0, duration: .9, ease: 'bounce.out' }); g.from('.tag1,.tag2', { opacity: 0, y: 10, duration: .5, delay: .5, stagger: .12 }); g.from('#app > *', { opacity: 0, y: 24, duration: .45, delay: .3, stagger: .07, ease: 'back.out(1.6)' }); }); }
}

// ---------- Question selection (randomiser lives in questions.js) ----------
// The chosen difficulty tier first; if that tier is too small, top up from the other tiers
// (each question still keeps its own time). Bags are saved so repeats wait until the pool is used up.
function pickFrom(list, n, key, prefer = [], preferMax = 3) {
  const tier = list.filter(q => q.difficulty === S.diff);
  let out = Questions.draw(tier, n, { seen: S.bag[`${key}|${S.sub}|${S.diff}`] ??= [], prefer, preferMax });
  if (out.length < n) {
    const rest = list.filter(q => q.difficulty !== S.diff);
    out = Questions.spread([...out, ...Questions.draw(rest, n - out.length, { seen: S.bag[`${key}|${S.sub}|rest`] ??= [] })]);
  }
  save(); return out;
}
// Practice keeps the Leitner boxes: up to 4 of the player's weakest questions (lowest box, missed = 0,
// never-right = 1) come first, ties broken at random; the rest are uniform.
function pickPractice() {
  const p = P(), weak = Object.keys(p.q).filter(id => p.q[id].b <= 1);
  const prefer = shuffle(weak, Questions.cryptoRandom).sort((a, b) => p.q[a].b - p.q[b].b);
  return pickFrom(inSub(Q), 10, 'race', prefer, 4);
}
// Same 7 for everyone: seeded over the seed bank's ids (stable on every device), not over Q, whose ids can
// differ between ilmu loads. Falls back to Q only if none of the seed ids are in this pool.
function pickDaily() {
  const rnd = seeded('maustudy' + today()), byId = new Map(Q.map(q => [q.id, q]));
  const stable = [...BANK.terms, ...(BANK.fill || []), ...BANK.mcq].map(e => e.id).sort();
  const picked = shuffle(stable, rnd).map(id => byId.get(id)).filter(Boolean).slice(0, 7);
  return picked.length ? picked : shuffle(Q.slice().sort((a, b) => a.id < b.id ? -1 : 1), rnd).slice(0, 7);
}
const head = (title, i, n, extra, marks = []) => `<div class="ph"><span class="phl">${title}<span class="qpips" aria-label="${i + 1}/${n}">${Array.from({ length: n }, (_, k) => `<i class="${k < marks.length ? (marks[k] ? 'ok' : 'bad') : k === i ? 'cur' : ''}"></i>`).join('')}</span></span><span>${extra}</span><button class="btn ghost small" id="quit">Menu</button></div><div class="tbar"><i id="tb"></i></div>`;

// ---------- Shared question pieces ----------
function countdown(T, onEnd) { // ticking clock for one question; returns a reader for the time left
  let left = T; setCount(left, true, T); clearInterval(tick);
  tick = setInterval(() => {
    const before = Math.ceil(left); left -= .1; setCount(left, true, T);
    Scene.tension(left < 3 ? (3 - left) / 3 : 0);
    if (Math.ceil(left) < before && left > 0) { Sound.tick((T - left) / T); if (left < 2) Sound.heart(); }
    if (left <= 0) onEnd();
  }, 100);
  return () => left;
}
// Fill-in-the-blank: the ___ becomes a pixel gap, filled with the answer once the question is over.
const promptHtml = (q, reveal) => {
  const p = esc(side(q).prompt);
  return q.type !== 'fill' ? p : p.replace(/_{3,}/, reveal ? `<span class="blank on">${esc(side(q).answer)}</span>` : '<span class="blank" aria-label="___"></span>');
};
const optsHtml = (opts, a, picked) => `<div class="opts">${opts.map((o, k) => `<button class="opt ${picked == null ? '' : k === a ? 'right' : k === picked ? 'wrong' : ''}" data-k="${k}" ${picked == null ? '' : 'disabled'}><b>${'ABCD'[k]}</b>${esc(o)}</button>`).join('')}</div>`;
function bindOpts(choose) { // click, 1-4 or A-D
  app.querySelectorAll('[data-k]').forEach(b => b.onclick = () => choose(+b.dataset.k));
  document.onkeydown = e => {
    const k = '1234'.includes(e.key) ? +e.key - 1 : 'abcd'.indexOf(e.key.toLowerCase());
    if (e.key.length === 1 && k >= 0) choose(k);
  };
}
// Audit trail: the paper this question came from, pinned next to it (drops in when the question appears).
function paperHtml(q, anim) {
  const s = q.source, seed = s.kind === 'seed';
  const kind = s.kind === 'spm' ? 'SPM' : L('PERCUBAAN', 'TRIAL');
  const label = seed ? side(s.note) : `${kind} ${s.year} · ${s.school || L('Kertas negeri', 'State paper')} · ${s.state || L('Kebangsaan', 'National')}${s.paper ? ' · ' + s.paper : ''}${s.no ? ' · S' + s.no : ''}`;
  const lines = seed ? ['MAUSTUDY', 'KSSM', L('Silibus', 'Syllabus'), L('Contoh Soalan', 'Sample Question'), '']
    : [kind, s.year, s.school || L('Kertas negeri', 'State paper'), s.state || L('Kebangsaan', 'National'), [s.paper, s.no && 'S' + s.no].filter(Boolean).join(' · ')];
  return `<figure class="paper${anim ? ' drop' : ''}${seed ? ' seed' : ''}" title="${esc(label)}" aria-label="${L('Sumber', 'Source')}: ${esc(label)}">
    <div class="sheet"><i class="clip"></i>
      <span class="pk">${esc(lines[0])}</span><b class="py">${esc(lines[1])}</b><span class="ps">${esc(lines[2])}</span><span class="pst">${esc(lines[3])}</span><span class="pq">${esc(lines[4])}</span>
      <i class="pl"></i>${s.kind === 'sample' ? `<em class="stamp">${L('CONTOH', 'SAMPLE')}</em>` : ''}</div>
    <figcaption>${L('SUMBER', 'SOURCE')}</figcaption></figure>`;
}

// ---------- Summary header shared by race and test: big number, stat tiles, one square per question ----------
function sumHead({ big, bigLabel, tiles, results, note = '' }) {
  const veh = Scene.VEH[Scene.tierAt(Math.max(0, tiles.dist || 0))];
  return `<div class="sumtop"><div class="bigd"><small>${bigLabel}</small><p class="score" id="sc">${big}</p></div>
    <div class="tiles">${tiles.list.map(([k, v, img]) => `<div class="tile">${img ? `<img class="px" src="${img}" alt="">` : ''}<small>${k}</small><b>${v}</b></div>`).join('')}</div></div>
    <div class="qstrip" aria-label="${L('Keputusan setiap soalan', 'Result for each question')}">${results.map((ok, k) => `<i class="${ok ? 'ok' : 'bad'}" title="${k + 1}: ${ok ? '✓' : '✗'}"></i>`).join('')}</div>${note}`;
}
const vehImg = m => Scene.VEH[Scene.tierAt(m)].img.toDataURL();

// ---------- After-match tutor: ilmu explains each missed question ----------
// One request per language per summary; the answer is cached so redraws (e.g. BM/EN toggle) don't re-ask.
function tutor(missed) {
  const cache = {};
  const fallback = r => { // the explanation we already have, used offline or if ilmu skips one
    const v = side(r.q);
    return r.q.type === 'mcq' ? (v.explain || '') : ''; // term/fill: the card already shows the question and answer
  };
  const item = r => {
    const v = side(r.q);
    return { id: r.q.id, subject: r.q.subject, type: r.q.type, difficulty: r.q.difficulty, prompt: r.prompt ?? v.prompt, options: r.options ?? v.options ?? null,
      correct: r.correct ?? v.answer, given: r.given || null, source: { paper_id: r.q.source.id, question_no: r.q.source.no }, fallback: fallback(r) };
  };
  // Links are built from ilmu's search phrase, never from URLs it writes, so they cannot be made up.
  const links = q => `<span class="tlinks"><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}" target="_blank" rel="noopener">▶ YouTube</a><a href="https://www.google.com/search?q=${encodeURIComponent(q + ' nota SPM')}" target="_blank" rel="noopener">${L('Nota', 'Notes')} ↗</a></span>`;
  const fmt = e => `${e.topic ? `<span class="ttopic">${esc(e.topic)}</span>` : ''}${esc(e.explanation)}${e.mistake ? `<br><span class="dim">${L('Silap', 'Mistake')}:</span> ${esc(e.mistake)}` : ''}${e.tip ? `<br><span class="tip">TIP</span> ${esc(e.tip)}` : ''}${e.search ? links(e.search) : ''}`;
  async function fill() {
    if (!missed.length) return;
    const lang = S.lang;
    cache[lang] ??= Ilmu.explain({ lang, items: missed.map(item) }).catch(error => ({ error }));
    const out = await cache[lang], box = $('#tutor');
    if (S.lang !== lang || !box) return; // player moved on
    if (out.error) {
      console.warn('[ilmu] explain failed', out.error);
      $('#tutornote').innerHTML = `${L('Ilmu tidak dapat dihubungi.', 'Could not reach ilmu.')} <button class="btn ghost small" id="retry">${L('Cuba lagi', 'Retry')}</button>`;
      box.querySelectorAll('[data-tx]').forEach((el, k) => { el.textContent = fallback(missed[k]); el.className = el.textContent ? 'tx' : 'tx none'; });
      $('#retry').onclick = () => { delete cache[lang]; $('#tutornote').textContent = ''; box.querySelectorAll('[data-tx]').forEach(el => { el.className = 'tx wait'; el.textContent = L('Ilmu sedang menulis…', 'ilmu is writing…'); }); fill(); };
      return;
    }
    const by = Object.fromEntries((out.explanations || []).map(e => [e.id, e]));
    box.querySelectorAll('[data-tx]').forEach((el, k) => { const e = by[missed[k].q.id]; el.innerHTML = e ? fmt(e) : esc(fallback(missed[k])); el.className = el.innerHTML ? 'tx' : 'tx none'; });
    $('#tutornote').textContent = out.offline ? L('Ilmu belum disambung: nota asas daripada bank soalan.', 'ilmu is not connected yet: basic notes from the question bank.') : '';
  }
  return {
    html: () => `<div class="label">${L('BELAJAR DARI KESILAPAN', 'LEARN FROM YOUR MISTAKES')} · ILMU</div>
      ${missed.length ? `<ul class="list tutor" id="tutor">${missed.map(r => { const v = side(r.q); return `<li>
        <div class="tsrc">${esc(r.q.source.kind === 'seed' ? side(r.q.source.label) : `${r.q.source.year} · ${r.q.source.school || r.q.source.state || 'SPM'}`)}</div>
        <p class="tq">${esc(r.prompt ?? v.prompt)}</p>
        <p class="ta">${r.given ? `<span class="chip bad">✗ ${esc(r.given)}</span>` : `<span class="chip none">${L('Tiada jawapan', 'No answer')}</span>`}<span class="chip ok">✓ ${esc(r.correct ?? v.answer)}</span></p>
        <p class="tx wait" data-tx>${L('Ilmu sedang menulis…', 'ilmu is writing…')}</p></li>`; }).join('')}</ul><p class="dim" id="tutornote" aria-live="polite"></p>`
      : `<ul class="list"><li>${L('Semua betul. Hebat!', 'All correct. Great work!')}</li></ul>`}`,
    fill,
  };
}

// ---------- Race rounds (practice + daily): any question type; right answers boost the ride ----------
function runRace(mode, qs) {
  stop(); home.fresh = true; calmScene(0); sky('play');
  const res = [];
  let i = 0, pts = 0, streak = 0, T = 10, timeLeft = () => 0, phase = 'ask', hint = '', verdict = null, adv = null, picked = null, anim = false;
  // The verdict takes the input's place (typed) or sits right under the options (MCQ): one line, no jump.
  const vdHtml = () => `<div class="verdict ${verdict.ok ? 'ok' : 'bad'}" id="vd"><span class="vi" aria-hidden="true">${pix(verdict.ok ? CHECK : CROSS)}</span><b class="vt">${verdict.title}</b>${verdict.pen ? `<span class="vpen">${verdict.pen}</span>` : ''}${verdict.html ? `<span class="vh">${verdict.html}</span>` : ''}</div>`;
  function draw() {
    redraw = draw; top();
    const q = qs[i], sub = SUB[q.subject], v = side(q), done = phase !== 'ask';
    app.innerHTML = `<section class="panel">
      ${head((mode === 'daily' ? L('Harian', 'Daily') + ' · ' : '') + subName(sub), i, qs.length, `${diffName(q.difficulty)} · ${q.time} s · ${L('Rentetan', 'Streak')} ${streak}`, res.map(r => r.right))}
      <div class="pb stage"><img class="px" src="${teacher(sub)}" alt="">
        <div class="qbody">
          ${S.lang === 'en' && !q.en ? '<p class="dim">This subject is in BM only. Answer in BM.</p>' : ''}
          <p class="qtype">${L(...TYPE_NAME[q.type])}</p>
          <p class="def">${promptHtml(q, done)}</p>
          ${verdict && typed(q) ? vdHtml() : typed(q) ? `<form class="ans" id="f"><input id="in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${q.type === 'fill' ? L('Isi tempat kosong…', 'Fill the blank…') : L('Taip istilah…', 'Type the term…')}" aria-label="${L('Jawapan', 'Answer')}" ${done ? 'disabled' : ''}>${done ? '' : `<button class="btn">${L('Hantar', 'Go')}</button><button type="button" class="btn ghost" id="skip">${L('Lepas', 'Skip')}</button>`}</form>`
            : optsHtml(v.options, q.answerIndex, done ? picked : null)}
          <div class="fb hint" id="fb" aria-live="polite">${hint}</div>
          ${verdict ? `${typed(q) ? '' : vdHtml()}${adv.html()}` : ''}
        </div>${paperHtml(q, anim)}</div></section>`;
    anim = false;
    $('#quit').onclick = home;
    if (done) return adv.bind();
    if (!typed(q)) return bindOpts(k => { picked = k; finish(k === q.answerIndex ? 'exact' : 'wrong', v.options[k]); });
    $('#f').onsubmit = e => { e.preventDefault(); submit(); };
    $('#skip').onclick = () => finish('gave');
    $('#in').focus();
  }
  function start() {
    const q = qs[i];
    Scene.subject = q.subject;
    T = q.time; phase = 'ask'; hint = ''; verdict = null; picked = null; anim = true; document.onkeydown = null; draw();
    tw(g => g.from('.def', { opacity: 0, x: 30, duration: .3, ease: 'power2.out' }));
    timeLeft = countdown(T, () => { picked = -1; finish('time'); });
  }
  function submit() {
    const q = qs[i], inp = $('#in'); if (!inp.value.trim()) return;
    const r = KKMatch.check(inp.value, accepts(q), related(q));
    if (r.kind === 'hint' || r.kind === 'close') { // near-miss: show the hint, keep the clock running
      Sound.hint(); Scene.shake(1.5); hint = r.kind === 'close' ? closeMsg(r.word) : esc(hintFor(q, r.word)); $('#fb').innerHTML = hint; shake(inp); inp.select();
      tw(g => g.fromTo('#fb', { scale: 1.15 }, { scale: 1, duration: .3, ease: 'back.out(3)' }));
      return;
    }
    finish(r.kind, inp.value.trim());
  }
  function finish(how, given = '') {
    if (phase !== 'ask') return;
    const left = timeLeft();
    clearInterval(tick); phase = 'done'; Scene.tension(0); setCount(0, false);
    const q = qs[i], right = how === 'exact' || how === 'fuzzy', ans = esc(side(q).answer);
    const st = P().q[q.id] ??= { b: 1, n: 0, r: 0 };
    st.n++; logDay();
    if (right) {
      const gain = 50 + Math.round(50 * Math.max(0, left) / T) + Math.min(streak, 5) * 10;
      pts += gain; streak++; st.r++; st.b = Math.min(5, st.b + 1);
      Sound.correct(streak); Scene.boost(gain * 10);
      verdict = { ok: true, title: L('BETUL!', 'CORRECT!'), pen: `+${Scene.fmt(gain * 10)}`, html: how === 'fuzzy' ? `${L('Ejaan tepat', 'Exact spelling')}: <b>${ans}</b>` : '' };
    } else {
      streak = 0; st.b = 0;
      const lost = Math.min(pts, PENALTY[how] ?? PENALTY.wrong); pts -= lost;
      if (how === 'time') { Sound.stall(); Scene.stall(); } else { Sound.wrong(); Scene.brake(); }
      Scene.setback(lost * 10);
      verdict = { ok: false, title: how === 'time' ? L('MASA TAMAT', 'TIME UP') : how === 'gave' ? L('DILEPAS', 'SKIPPED') : L('SALAH', 'WRONG'), pen: lost ? `-${Scene.fmt(lost * 10)}` : '',
        html: q.type === 'fill' ? '' : `${L('Jawapan', 'Answer')}: <b>${ans}</b>` }; // fill: the blank already shows the answer
    }
    res.push({ q, right, given }); save();
    adv = advancer(next); draw(); $('#vd')?.scrollIntoView({ block: 'nearest' });
    tw(g => g.from('#vd', { scale: .6, opacity: 0, duration: .4, ease: 'back.out(2.5)' }));
  }
  function next() { i++; i < qs.length ? start() : end(); }
  function end() {
    stop(); setCount(0, false);
    const p = P(), first = mode === 'daily' && p.daily[today()] == null, m = pts * 10;
    p.xp += pts; p.best = Math.max(p.best, pts);
    const record = m > p.bestAlt; p.bestAlt = Math.max(p.bestAlt, m);
    if (first) p.daily[today()] = pts;
    save(); if (pts) Sound.win();
    const share = `MauStudy SPM · ${L('Hari', 'Day')} #${dayNo()}\n${res.map(r => r.right ? '■' : '□').join('')}\n${Scene.fmt(m)} · ${vehName(m)}`;
    const missed = res.filter(r => !r.right), tut = tutor(missed);
    const sum = () => {
      redraw = sum; top();
      app.innerHTML = `<section class="panel"><div class="ph"><span>${record ? L('REKOD BARU!', 'NEW RECORD!') : L('TAMAT', 'FINISH')}</span><span>${res.length - missed.length}/${res.length} ${L('betul', 'correct')}</span></div>
        <div class="pb">
        ${sumHead({ big: Scene.fmt(m), bigLabel: L('JARAK', 'DISTANCE'), results: res.map(r => r.right),
          tiles: { dist: m, list: [[L('Betul', 'Correct'), `${res.length - missed.length}/${res.length}`], ['XP', `+${pts}`], [L('Kenderaan', 'Ride'), vehName(m), vehImg(m)], [L('Pangkat', 'Rank'), rank(p.xp)]] } })}
        ${mode === 'daily' ? `${first ? '' : `<p class="dim">${L('Markah harian sudah direkod; percubaan ini tidak dikira.', 'Today\'s score was already recorded; this run does not count.')}</p>`}
          <pre class="list" style="padding:10px;background:rgba(0,0,0,.3)">${esc(share)}</pre><button class="btn small" id="cp">${L('Salin keputusan', 'Copy result')}</button>` : ''}
        ${tut.html()}
        <div class="row"><button class="btn" id="again">${L('Main lagi', 'Race again')}</button><button class="btn ghost" id="menu">Menu</button></div></div></section>`;
      $('#cp') && ($('#cp').onclick = e => copy(share, e.target));
      $('#again').onclick = () => runRace(mode, mode === 'daily' ? pickDaily() : pickPractice());
      $('#menu').onclick = home;
      $('#again').focus();
      tut.fill();
    };
    sum();
    tw(g => { const o = { v: 0 }; g.to(o, { v: m, duration: 1.2, ease: 'power2.out', onUpdate() { const el = $('#sc'); if (el) el.textContent = Scene.fmt(o.v); } }); });
  }
  start();
}

// ---------- SPM-style objective test: MCQs + MCQs built from term questions ----------
function pickExam() {
  const here = inSub(Q);
  const hand = pickFrom(here.filter(q => q.type === 'mcq'), 5, 'exam').map(q => ({ q }));
  const auto = pickFrom(here.filter(q => q.type === 'term'), 10 - hand.length, 'examterm').map(q => {
    const same = Q.filter(t => t.type === 'term' && t.subject === q.subject && t !== q);
    return { q, opts: shuffle([q, ...shuffle(same).slice(0, 3)]) };
  });
  return shuffle([...hand, ...auto]);
}
function runExam(qs) {
  stop(); home.fresh = true; calmScene(0); sky('play');
  const log = [];
  let i = 0, right = 0, picked = null, adv = null, dist = 0, anim = false;
  const view = it => {
    const v = side(it.q);
    return it.opts
      ? { lead: L('Istilah manakah sepadan dengan takrifan ini?', 'Which term matches this definition?'), q: v.prompt, o: it.opts.map(o => side(o).answer), a: it.opts.indexOf(it.q), why: '' }
      : { lead: '', q: v.prompt, o: v.options, a: it.q.answerIndex, why: v.explain };
  };
  function draw() {
    redraw = draw; top();
    const it = qs[i], v = view(it), sub = SUB[it.q.subject], done = picked != null;
    app.innerHTML = `<section class="panel">
      ${head(L('Ujian SPM', 'SPM Test') + ' · ' + subName(sub), i, qs.length, `${diffName(it.q.difficulty)} · ${it.q.time} s · ${L('Betul', 'Correct')} ${right}`, log.map(r => r.right))}
      <div class="pb stage"><img class="px" src="${teacher(sub)}" alt="">
        <div class="qbody">
          ${v.lead ? `<p class="dim">${v.lead}</p>` : ''}
          <p class="def">${esc(v.q)}</p>
          ${optsHtml(v.o, v.a, done ? picked : null)}
          ${done ? `<div class="verdict ${picked === v.a ? 'ok' : 'bad'}" id="vd"><span class="vi" aria-hidden="true">${pix(picked === v.a ? CHECK : CROSS)}</span><b class="vt">${picked === v.a ? L('BETUL!', 'CORRECT!') : picked < 0 ? L('MASA TAMAT', 'TIME UP') : L('SALAH', 'WRONG')}</b>${picked === v.a ? '<span class="vpen">+1.00 km</span>' : ''}<span class="vh">${esc(v.why || v.o[v.a])}</span></div>${adv.html()}` : ''}
        </div>${paperHtml(it.q, anim)}</div></section>`;
    anim = false;
    $('#quit').onclick = home;
    if (done) { adv.bind(); return; }
    bindOpts(choose);
  }
  function start() {
    Scene.subject = qs[i].q.subject;
    picked = null; anim = true; draw();
    tw(g => g.from('.opt', { opacity: 0, x: 24, duration: .25, stagger: .05 }));
    countdown(qs[i].q.time, () => choose(-1));
  }
  function choose(k) {
    if (picked != null) return;
    clearInterval(tick); picked = k; Scene.tension(0); setCount(0, false);
    const v = view(qs[i]), ok = k === v.a;
    if (ok) { right++; dist += 1000; Sound.correct(right); Scene.boost(1000); }
    else { const lost = Math.min(dist, 500); dist -= lost; Scene.setback(lost); if (k < 0) { Sound.stall(); Scene.stall(); } else { Sound.wrong(); Scene.brake(); } }
    log.push({ q: qs[i].q, right: ok, given: k >= 0 ? v.o[k] : '', correct: v.o[v.a], prompt: v.q, options: v.o });
    const st = P().q[qs[i].q.id] ??= { b: 1, n: 0, r: 0 }; st.n++; if (ok) st.r++; logDay(); save();
    adv = advancer(next); draw(); $('#vd')?.scrollIntoView({ block: 'nearest' });
    tw(g => g.from('#vd', { scale: .6, opacity: 0, duration: .4, ease: 'back.out(2.5)' }));
  }
  function next() { i++; i < qs.length ? start() : end(); }
  function end() {
    stop();
    const pct = Math.round(right / qs.length * 100), grade = GRADES.find(g => pct >= g[0])[1], p = P(), m = dist;
    p.xp += right * 30; p.bestAlt = Math.max(p.bestAlt, m); save();
    if (right) Sound.win();
    const tut = tutor(log.filter(r => !r.right));
    const sum = () => {
      redraw = sum; top();
      app.innerHTML = `<section class="panel"><div class="ph"><span>${L('KEPUTUSAN UJIAN', 'TEST RESULT')}</span><span>${right}/${qs.length} (${pct}%)</span></div><div class="pb">
        ${sumHead({ big: grade, bigLabel: L('GRED ANGGARAN', 'ESTIMATED GRADE'), results: log.map(r => r.right),
          tiles: { dist: m, list: [[L('Betul', 'Correct'), `${right}/${qs.length}`], ['%', `${pct}%`], ['XP', `+${right * 30}`], [L('Kenderaan', 'Ride'), vehName(m), vehImg(m)]] } })}
        <p class="dim">${L('Gred anggaran sahaja. Sempadan gred SPM sebenar berbeza mengikut subjek dan tahun.', 'Estimated grade only. Real SPM grade boundaries vary by subject and year.')}</p>
        ${tut.html()}
        <div class="row"><button class="btn" id="again">${L('Ujian baru', 'New test')}</button><button class="btn ghost" id="menu">Menu</button></div></div></section>`;
      $('#again').onclick = () => runExam(pickExam());
      $('#menu').onclick = home;
      $('#again').focus();
      tut.fill();
    };
    sum();
    tw(g => g.from('.score', { scale: 3, opacity: 0, duration: .6, ease: 'bounce.out' }));
  }
  start();
}

// ---------- Parti Kelas online: rooms by 4-letter code; server/ is the referee ----------
// Local dev: `npm run dev` in server/ (port 8787). Production: set PARTY_URL to the deployed worker.
const PARTY_URL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'ws://localhost:8787' : 'wss://maustudy-party.brillion-party.workers.dev';
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O
const newCode = () => Array.from({ length: 4 }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
const tabToken = () => { try { return sessionStorage.ptok ||= crypto.randomUUID(); } catch { return tabToken.t ||= crypto.randomUUID(); } }; // per tab, survives refresh
let net = null; // { ws, code, me, st, ... } while in a room
function leaveRoom() { if (!net) return; net.bye = true; clearTimeout(net.retry); net.ws?.close(); net = null; history.replaceState(null, '', location.pathname); }

function partySetup(err = '') {
  const code = (new URLSearchParams(location.search).get('bilik') || '').toUpperCase().slice(0, 4);
  stop(); redraw = partySetup; top(); home.fresh = true; calmScene(0); sky('party'); app.innerHTML = '';
  const tsub = SUB[S.sub] || BANK.subjects[0], me = { av: S.pav | 0 };
  Classroom.start({ players: [{ name: P().name, av: me.av, hp: 3, merit: 0, cheer: 0, img: avatarC(me.av) }], teacher: teacherFrames(tsub), cur: -1, outLabel: '' });
  Scene.custom = Classroom.draw;
  Classroom.say(L('Semua hadir?', 'All here?'), 3);
  $('#ov').innerHTML = `
    <div class="cboard" id="board"><div class="cbh"><span>${L('PARTI KELAS · DALAM TALIAN', 'CLASS PARTY · ONLINE')}</span><span>2–6</span></div>
      <ul class="chalk rules">
        <li>${L('Sumbu rahsia menyala. Jawab betul untuk hantar giliran.', 'A hidden fuse is burning. Answer right to pass the turn.')}</li>
        <li>${L('Sumbu habis pada giliran anda = rotan, hilang 1 nyawa.', 'Fuse runs out on your turn = rotan, lose 1 life.')}</li>
        <li>${L('3 betul = +1 nyawa. Murid terakhir menang.', '3 right = +1 life. Last student standing wins.')}</li></ul></div>
    <div class="dock nb" id="dock"><div class="book">
      <div class="bk-top"><span>${L('BUKU LATIHAN', 'EXERCISE BOOK')}</span><button class="bk-x" id="menu">Menu</button></div>
      <div class="bk-label">
        <div class="bk-row"><div class="avpick"><button class="arr" data-step="-1" aria-label="${L('Watak sebelum', 'Previous character')}">&lt;</button><img class="px" id="myav" src="${avatar(me.av)}" alt=""><button class="arr" data-step="1" aria-label="${L('Watak seterusnya', 'Next character')}">&gt;</button></div>
          <label class="bk-f">${L('NAMA', 'NAME')}<input id="nm" maxlength="12" value="${esc(P().name.slice(0, 12))}" autocomplete="off"></label></div>
        <form class="bk-row" id="jf"><label class="bk-f">${L('KELAS', 'CLASS')}<input id="cd" maxlength="4" value="${esc(code)}" placeholder="ABCD" class="codein" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button class="btn small">${L('Masuk Kelas', 'Attend Class')}</button></form>
      </div>
      <div class="bk-or">${L('atau', 'or')}</div>
      <button class="btn" id="mk" style="width:100%">${L('Buka Kelas Baru', 'Start a New Class')}</button>
      <p class="fb" id="pfb" aria-live="polite" style="color:#ffb3ba;min-height:0;margin:6px 0 0">${esc(err)}</p>
    </div></div>`;
  $('#ov').querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
    me.av = (me.av + +b.dataset.step + AVATARS.length) % AVATARS.length; S.pav = me.av; save();
    $('#myav').src = avatar(me.av); Classroom.start({ players: [{ name: '', av: me.av, hp: 3, merit: 0, cheer: .35, img: avatarC(me.av) }], teacher: teacherFrames(tsub), cur: -1, outLabel: '' }); Sound.click();
  });
  const go = c => { if (!/^[A-Z]{4}$/.test(c)) return void ($('#pfb').textContent = L('Kod kelas mesti 4 huruf.', 'Class code must be 4 letters.')); joinRoom(c, $('#nm').value.trim() || P().name, me.av); };
  $('#mk').onclick = () => go(newCode());
  $('#jf').onsubmit = e => { e.preventDefault(); go($('#cd').value.trim().toUpperCase()); };
  $('#menu').onclick = home;
  if (code && !err) $('#cd').focus();
}

function joinRoom(code, name, av) {
  stop(); home.fresh = true;
  history.replaceState(null, '', '?bilik=' + code);
  net = { code, name, av, me: null, st: null, seen: 0, tries: 0, typing: false, msg: '' };
  const n = net, tsub = () => SUB[n.st?.set.sub] || SUB[S.sub] || BANK.subjects[0];
  let pl = [], sig = '', turnSeen = -1, turnStart = 0, growled = false;
  const send = m => n.ws?.readyState === 1 && n.ws.send(JSON.stringify(m));
  const meIdx = () => n.st.players.findIndex(p => p.pid === n.me);
  const myTurn = () => n.st.phase === 'play' && n.st.players[n.st.cur]?.pid === n.me;
  function connect() {
    const ws = n.ws = new WebSocket(`${PARTY_URL}/parties/room/${code}`);
    ws.onopen = () => { n.tries = 0; send({ t: 'hello', name, av, token: tabToken(), cfg: { sub: S.sub, base: S.set.party, strict: S.set.strict } }); };
    ws.onmessage = e => { if (net !== n) return; const m = JSON.parse(e.data);
      if (m.t === 'you') n.me = m.pid;
      else if (m.t === 'no') { leaveRoom(); partySetup(m.why === 'full' ? L('Kelas penuh (6 murid).', 'Class is full (6 students).') : L('Kelas sudah bermula. Minta kod baru.', 'That class already started. Ask for a new code.')); }
      else if (m.t === 'typing') Classroom.set({ typing: m.on });
      else if (m.t === 's') onState(m);
    };
    ws.onclose = () => { if (n.bye || net !== n) return; n.retry = setTimeout(connect, Math.min(5000, 500 * 2 ** n.tries++)); paintNet(L('Menyambung semula…', 'Reconnecting…')); };
  }
  function paintNet(t) { const w = $('#who'); if (w) w.textContent = t; }
  function syncClass() { // rebuild the desks when the roll changes; keep cheer animations
    const s = n.st, key = s.players.map(p => p.pid + p.av + p.name).join();
    if (key !== sig) { sig = key; pl = s.players.map((p, k) => ({ ...p, cheer: pl[k]?.cheer || 0, img: avatarC(p.av) })); Classroom.start({ players: pl, teacher: teacherFrames(tsub()), cls: '5 AMANAH', cur: s.phase === 'lobby' ? -1 : s.cur, outLabel: L('KELUAR', 'OUT') }); Scene.custom = Classroom.draw; }
    s.players.forEach((p, k) => { if (!(n.pending === k)) pl[k].hp = p.hp; pl[k].merit = p.merit; });
  }
  function onState(s) {
    const prev = n.st; n.st = s;
    if (prev && prev.phase !== 'lobby' && s.phase === 'lobby') sig = ''; // room emptied and restarted
    syncClass();
    if (s.ev && s.ev.n > n.seen) { const first = !n.seen; n.seen = s.ev.n; if (!first) onEvent(s.ev); }
    if (s.phase === 'play' && s.turnAt !== turnSeen) { turnSeen = s.turnAt; turnStart = performance.now(); growled = false; Classroom.set({ cur: s.cur, anger: 0, typing: false }); Classroom.say(`${n.fresh ? L('Duduk. ', 'Sit down. ') : ''}${s.players[s.cur].name}, ${L('jawab!', 'answer!')}`, n.fresh ? 2.2 : 1.6); n.fresh = false; Sound.chalk(); n.typing = false; }
    n.countAt = s.startIn ? performance.now() + s.startIn : 0;
    render();
  }
  function onEvent(e) {
    const who = n.st.players[e.seat], mine = who?.pid === n.me, ans = e.ans && (e.ans[S.lang] || e.ans.ms);
    if (e.k === 'start') { Sound.bell(); Classroom.set({ over: false }); n.msg = ''; n.fresh = true; }
    else if (e.k === 'ready') { if (e.on && who) { Classroom.cheer(e.seat); Classroom.say(L(`Selamat pagi, ${who.name}.`, `Good morning, ${who.name}.`), 1.4); Sound.click(); } }
    else if (e.k === 'count') { Classroom.say(L('Bangun! Beri salam.', 'Stand up! Greet cikgu.'), 3); Sound.chalk(); }
    else if (e.k === 'cancel') Classroom.say(L('Eh, belum cukup lagi.', 'Hmm, not enough yet.'), 1.6);
    else if (e.k === 'right') { Sound.correct(); Classroom.cheer(e.seat); Classroom.say(L('Bagus!', 'Good!'), 1);
      n.msg = `<span style="color:var(--ok)">${esc(who.name)}: ${L('Betul!', 'Correct!')} <b>${esc(ans)}</b></span>${e.life ? ` · <span style="color:var(--yel)">${L('3 merit = +1 nyawa!', '3 merits = +1 life!')}</span>` : ''}`; if (e.life) setTimeout(Sound.merit, 250); }
    else if (e.k === 'wrong') { Sound.wrong(); Scene.shake(4); Classroom.say(L('Salah!', 'Wrong!'), .8); n.msg = `<span style="color:var(--red)">${esc(who.name)}: ${L('Salah! Sumbu makin pendek.', 'Wrong! The fuse burns faster.')}</span>`; if (mine) setTimeout(() => { const i = $('#in'); if (i) { shake(i); i.select(); } }); }
    else if (e.k === 'hint') { Sound.hint(); n.msg = `<span style="color:var(--yel)">${esc(e.hint[S.lang === 'en' ? 0 : 1])}</span>`; }
    else if (e.k === 'close') { Sound.hint(); n.msg = `<span style="color:var(--yel)">${closeMsg(e.word)}</span>`; }
    else if (e.k === 'pop') {
      n.msg = `<span style="color:var(--red)">${L('Sumbu habis!', 'Fuse out!')} ${L('Jawapan', 'Answer')}: <b>${esc(ans)}</b>${e.out ? ` · ${esc(who.name)} ${L('keluar kelas!', 'is out!')}` : ''}</span>`;
      n.pending = e.seat; pl[e.seat].hp = n.st.players[e.seat].hp + 1; // heart drops when the rotan lands
      Classroom.set({ anger: 1, typing: false }); Classroom.say(L('Hulur tangan!', 'Hand out!'), 1);
      Classroom.swat(e.seat, () => { Sound.swat(); setTimeout(Sound.ouch, 140); Scene.shake(10); n.pending = null; pl[e.seat].hp = n.st.players[e.seat].hp; }, () => {});
      setTimeout(() => $('#board')?.insertAdjacentHTML('beforeend', `<p class="chalk anschalk">${L('Jawapan', 'Answer')}: <b>${esc(ans)}</b></p>`));
    }
    else if (e.k === 'win') { Sound.bell(); Classroom.set({ over: true, anger: 0, typing: false }); Classroom.say(L('Tahniah!', 'Well done!'), 99); }
  }
  // "Selamat pagi, cikgu!" = ready. More than half of the class -> 3 s countdown (server decides).
  function greet() {
    const s = n.st, on = s.players.filter(p => p.on), r = on.filter(p => p.ready).length, need = Math.floor(on.length / 2) + 1, mine = s.players.find(p => p.pid === n.me)?.ready;
    const status = on.length < 2 ? L('Perlu 2+ murid untuk mula.', 'Need 2+ students to start.')
      : s.startIn ? `${L('Kelas mula dalam', 'Class starts in')} <b id="cdn">${Math.ceil(s.startIn / 1000)}</b>…`
      : `${r}/${on.length} ${L('beri salam', 'greeted')} · ${L('perlu', 'need')} ${need}`;
    return `<p class="who gstat">${status}</p>
      <button class="btn ${mine ? 'ghost' : ''}" id="rd" aria-pressed="${!!mine}" ${mine ? `title="${L('Tekan untuk batal', 'Tap to undo')}"` : ''}>${mine ? `✓ ${L('SUDAH BERI SALAM', 'GREETED')}` : L('SELAMAT PAGI, CIKGU!', 'GOOD MORNING, CIKGU!')}</button>`;
  }
  function bindGreet() { $('#rd').onclick = () => send({ t: 'ready', on: !n.st.players.find(p => p.pid === n.me)?.ready }); }
  function render() {
    redraw = render; top(); const s = n.st; if (!s) return;
    const sname = s.set.sub === 'all' ? L('Semua subjek', 'All subjects') : esc(subName(tsub())), host = s.host === n.me;
    if (s.phase === 'lobby') {
      const link = `${location.origin}${location.pathname}?bilik=${code}`;
      $('#ov').innerHTML = `<div class="cboard" id="board"><div class="cbh"><span>${L('KOD KELAS', 'CLASS CODE')}</span><span>${s.players.length}/6</span></div>
          <div class="row" style="gap:18px;align-items:center"><p class="chalk ccode">${code}</p><button class="btn small" id="cp">${L('Salin pautan', 'Copy link')}</button></div>
          <p class="dim" style="margin:4px 0 0">${L('Kongsi kod atau pautan. Kawan tekan "Masuk Kelas".', 'Share the code or link. Friends tap "Attend Class".')}</p></div>
        <div class="dock nb" id="dock"><div class="sheetp">
          <div class="sp-head"><span id="who">${L('KEDATANGAN', 'ATTENDANCE')} · ${s.players.length}/6</span><button class="bk-x" id="menu">${L('Keluar', 'Leave')}</button></div>
          <ol class="register">${s.players.map(p => `<li class="${p.ready ? 'ok' : ''}"><span class="rn">${esc(p.name)}${p.pid === s.host ? ` <i>${L('ketua', 'monitor')}</i>` : ''}${p.pid === n.me ? ` <i>${L('anda', 'you')}</i>` : ''}</span><span class="rs">${p.ready ? '✓ ' + L('Hadir', 'Present') : '—'}</span></li>`).join('')}</ol>
          ${host ? `<p class="sp-note">${L('Subjek', 'Subject')}: <b>${esc(S.sub === 'all' ? L('Semua', 'All') : subName(SUB[S.sub]))}</b> · ${L('Sumbu', 'Fuse')} ${S.set.party}–${S.set.party * 2} s${S.set.strict ? ' · ' + L('makin ketat', 'stricter each round') : ''}</p>` : ''}
          ${greet()}
        </div></div>`;
      $('#cp').onclick = e => copy(link, e.target);
      bindGreet();
    } else if (s.phase === 'over') {
      const w = s.players[s.ev?.seat] || s.players.find(p => p.hp > 0);
      $('#ov').innerHTML = `<div class="cboard winbox"><div class="cbh"><span>${L('KELAS TAMAT', 'CLASS DISMISSED')}</span></div>
        ${w ? `<div class="row" style="justify-content:center;margin:10px 0"><img class="px" style="width:96px;height:96px" src="${avatar(w.av)}" alt=""><p class="score">${esc(w.name)}</p></div>` : ''}
        <p class="chalk">${L('Murid terakhir yang tinggal. Tahniah!', 'Last student standing. Well done!')}</p>
        <p class="dim" style="margin:10px 0 0">${L('Main lagi? Beri salam untuk kelas seterusnya.', 'Again? Greet cikgu for the next class.')}</p>${greet()}
        <div class="row" style="justify-content:center;margin-top:10px"><button class="btn ghost" id="menu">${L('Keluar', 'Leave')}</button></div></div>`;
      bindGreet();
    } else {
      const holder = s.players[s.cur], mine = myTurn(), def = s.q && (s.q[S.lang] || s.q.ms);
      const keep = $('#in')?.value || '';
      $('#ov').innerHTML = `<div class="cboard" id="board"><div class="cbh"><span>5 AMANAH · ${sname} · ${L('Pusingan', 'Round')} ${s.round + 1}</span><span>${L('Giliran', 'Turn')}: <b>${esc(holder.name)}</b></span></div><p class="chalk" id="cq">${esc(def || '')}</p></div>
        <div class="dock" id="dock"><div class="row" style="justify-content:space-between"><span class="who" id="who">${mine ? L('GILIRAN ANDA — JAWAB!', 'YOUR TURN — ANSWER!') : `${esc(holder.name)} ${L('sedang menjawab…', 'is answering…')}`}</span><button class="btn ghost small" id="menu">${L('Keluar', 'Leave')}</button></div>
          ${mine && s.phase === 'play' ? `<form class="ans" id="f" style="margin-top:6px"><input id="in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${L('Taip istilah…', 'Type the term…')}" aria-label="${L('Jawapan', 'Answer')}"><button class="btn">${L('Hantar', 'Send')}</button></form>` : ''}
          <div class="fb" id="fb" aria-live="polite">${n.msg}</div></div>`;
      const inp = $('#in');
      if (inp) {
        inp.value = keep; inp.focus();
        inp.oninput = () => { const on = !!inp.value; if (on !== n.typing) { n.typing = on; send({ t: 'typing', on }); } };
        $('#f').onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); if (v) send({ t: 'answer', text: v }); inp.select(); };
      }
    }
    $('#menu').onclick = () => { leaveRoom(); home(); };
  }
  // cikgu mood is theatre only: it follows time on this turn, not the hidden fuse
  tick = setInterval(() => {
    if (net === n && n.countAt) { const c = $('#cdn'), v = Math.max(0, Math.ceil((n.countAt - performance.now()) / 1000)); if (c && c.textContent !== String(v)) { c.textContent = v; if (v) Sound.tick(.5); } }
    if (net !== n || n.st?.phase !== 'play') return;
    const k = Math.min(1, (performance.now() - turnStart) / 9000), anger = Math.max(0, (k - .35) / .65);
    Classroom.set({ anger, timeFrac: k }); Scene.tension(k > .7 ? (k - .7) / .3 * .4 : 0);
    if (anger > .66 && !growled) { growled = true; Sound.growl(); Classroom.say(L('Cepat!', 'Hurry up!'), 1); }
  }, 100);
  sky('party'); app.innerHTML = '';
  $('#ov').innerHTML = `<div class="dock lobby"><span class="who" id="who">${L('Masuk ke kelas', 'Walking into class')} ${code}…</span></div>`;
  connect();
}

// ---------- Settings: sound, timing, profiles (read-only stats; no import, so no editing your own XP) ----------
// One screen: settings on the left, how-to-play + profiles on the right; short road strip so it fits without scrolling.
function settings(focus) {
  stop(); redraw = settings; top(); sky('short');
  if (home.fresh !== false) calmScene(P().bestAlt); home.fresh = false;
  const seg = (label, note, attr, opts) => `<div class="setrow"><div><b>${label}</b><small>${note}</small></div>
    <div class="seg2" role="group" aria-label="${label}">${opts.map(([v, txt, on]) => `<button class="${on ? 'on' : ''}" ${attr}="${v}" aria-pressed="${on}">${txt}</button>`).join('')}</div></div>`;
  const row = (key, label, note, opts, fmt = v => v + ' s') => seg(label, note, `data-key="${key}" data-v`, opts.map(v => [v, fmt(v), S.set[key] === v]));
  // Ranges get a slider with a draggable knob; on/off gets a switch.
  const slider = (key, label, note, min, max, unit = ' s') => `<div class="setrow"><div><b>${label}</b><small>${note}</small></div>
    <label class="sld"><input type="range" min="${min}" max="${max}" step="1" value="${S.set[key]}" data-sld="${key}" aria-label="${label}" style="--f:${(S.set[key] - min) / (max - min)}"><output>${S.set[key]}${unit}</output></label></div>`;
  const toggle = (label, note, id, on) => `<div class="setrow"><div><b>${label}</b><small>${note}</small></div>
    <button class="tog ${on ? 'on' : ''}" id="${id}" role="switch" aria-checked="${on}" aria-label="${label}"><i></i><span>${on ? L('Buka', 'On') : L('Tutup', 'Off')}</span></button></div>`;
  const ids = Object.keys(S.profiles);
  app.innerHTML = `<div class="setgrid"><section class="panel"><div class="ph"><span>${L('TETAPAN', 'SETTINGS')}</span><span>${L('Disimpan automatik', 'Saved automatically')}</span></div><div class="pb">
    ${toggle(L('Bunyi', 'Sound'), L('Kesan bunyi', 'Sound effects'), 'tmute', !S.mute)}
    ${seg(L('Tahap kesukaran', 'Difficulty'), L('Masa menjawab: Mudah 10 s · Sederhana 15 s · Sukar 20 s', 'Answer time: Easy 10 s · Medium 15 s · Hard 20 s'), 'data-diff', DIFFS.map(d => [d, diffName(d), S.diff === d]))}
    ${slider('next', L('Jeda sebelum soalan seterusnya', 'Gap before next question'), L('Selepas betul atau salah', 'After a right or wrong answer'), 2, 6)}
    ${slider('party', L('Sumbu Parti Kelas', 'Parti Kelas fuse'), L('Sumbu rahsia: antara masa ini hingga 2×', 'Hidden fuse: between this and 2×'), 8, 20)}
    ${toggle(L('Makin ketat setiap pusingan', 'Stricter each round'), L('Parti Kelas: sumbu 0.75 s lebih pendek setiap pusingan', 'Parti Kelas: fuse 0.75 s shorter each round'), 'tstrict', S.set.strict)}
    <div class="row" style="margin-top:12px;justify-content:space-between"><button class="btn ghost small" id="reset">${L('Set semula masa', 'Reset timing')}</button><button class="btn" id="menu">${L('Siap', 'Done')}</button></div></div></section>
    <div class="setside"><section class="panel" id="howto"><div class="ph"><span>${L('CARA BERMAIN', 'HOW TO PLAY')}</span></div><div class="pb"><ol class="how">
      <li>${L('Pilih cikgu (subjek) dan bahasa BM atau EN.', 'Pick a cikgu (subject) and BM or EN.')}</li>
      <li>${L('Pilih tahap: Mudah 10 s, Sederhana 15 s, Sukar 20 s setiap soalan.', 'Pick a level: Easy 10 s, Medium 15 s, Hard 20 s a question.')}</li>
      <li>${L('Taip istilah, isi tempat kosong, atau pilih A–D sebelum masa tamat.', 'Type the term, fill the blank, or pick A–D before time runs out.')}</li>
      <li>${L('Betul = kenderaan memecut. Ejaan hampir diterima; istilah berkaitan beri petunjuk.', 'Right = your ride boosts. Near spellings count; related terms give a hint.')}</li>
      <li>${L('Pergi lebih jauh untuk naik taraf: basikal mainan hingga kapal angkasa.', 'Go further to upgrade: toy bike all the way to spaceship.')}</li>
      <li>${L('Kertas di sebelah soalan menunjukkan sumbernya: tahun, sekolah dan negeri.', 'The paper next to each question shows its source: year, school and state.')}</li>
      <li>${L('Selepas tamat, Ilmu terangkan soalan yang anda salah.', 'After the round, ilmu explains the questions you missed.')}</li></ol></div></section>
</div></div>`;
  if (focus === 'how') $('#howto').scrollIntoView({ block: 'nearest' });
  app.querySelectorAll('[data-sld]').forEach(r => {
    const min = +r.min, max = +r.max, out = r.nextElementSibling;
    r.oninput = () => { r.style.setProperty('--f', (r.value - min) / (max - min)); out.textContent = r.value + ' s'; };
    r.onchange = () => { S.set[r.dataset.sld] = +r.value; applySettings(); save(); Sound.click(); };
  });
  $('#tstrict').onclick = () => { S.set.strict = !S.set.strict; save(); Sound.click(); settings(); };
  $('#tmute').onclick = () => { S.mute = !S.mute; Sound.muted = S.mute; save(); Sound.click(); settings(); };
  app.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => { S.diff = b.dataset.diff; save(); Sound.click(); settings(); });
  $('#reset').onclick = () => { S.set = { ...DEFAULT_SET }; S.diff = 'easy'; applySettings(); save(); settings(); };
  $('#menu').onclick = home;
}

// ---------- Profile: who you are and what you've done ----------
function profile() {
  stop(); redraw = profile; top(); sky('short');
  if (home.fresh !== false) calmScene(P().bestAlt); home.fresh = false;
  const p = P(), ids = Object.keys(S.profiles), st = streaks(p.days);
  const all = Object.values(p.q), answered = all.reduce((t, x) => t + x.n, 0), right = all.reduce((t, x) => t + x.r, 0);
  const acc = answered ? Math.round(right / answered * 100) : 0;
  const since = new Date(p.joined + 'T00:00').toLocaleDateString(S.lang === 'en' ? 'en-GB' : 'ms-MY', { day: 'numeric', month: 'short', year: 'numeric' });
  const tile = (k, v, sub = '', img = '') => `<div class="tile">${img ? `<img class="px" src="${img}" alt="">` : ''}<small>${k}</small><b>${v}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
  // Last 12 weeks, one square per day, brighter = more questions that day.
  const cal = Array.from({ length: 84 }, (_, k) => { const d = new Date(); d.setDate(d.getDate() - 83 + k); const key = ymd(d), n = p.days[key] || 0;
    return `<i class="l${n ? Math.min(4, Math.ceil(n / 10)) : 0}${key === today() ? ' now' : ''}" title="${key}: ${n}"></i>`; }).join('');
  // Per subject: how much of the bank you've seen and how often you get it right.
  const subs = BANK.subjects.map(sb => {
    const pool = Q.filter(q => q.subject === sb.id), seen = pool.filter(q => p.q[q.id]);
    const n = seen.reduce((t, q) => t + p.q[q.id].n, 0), r = seen.reduce((t, q) => t + p.q[q.id].r, 0);
    return `<li><img class="px" src="${teacher(sb)}" alt=""><b>${subName(sb)}</b><span class="bar"><i style="width:${pool.length ? seen.length / pool.length * 100 : 0}%"></i></span>
      <small>${seen.length}/${pool.length} ${L('dilihat', 'seen')} · ${n ? Math.round(r / n * 100) : 0}% ${L('betul', 'right')}</small></li>`;
  }).join('');
  app.innerHTML = `<div class="setgrid"><section class="panel"><div class="ph"><span>${L('PROFIL', 'PROFILE')}</span><span>${L('Dalam pelayar ini', 'This browser only')}</span></div><div class="pb">
    <div class="who"><img class="px" src="${avatar(S.pav | 0)}" alt=""><div><form id="rn" class="rn"><input id="rni" maxlength="14" value="${esc(p.name)}" aria-label="${L('Nama', 'Name')}"><button class="btn small">${L('Simpan', 'Save')}</button></form>
      <p class="dim">${rank(p.xp)} · ${L('Sejak', 'Joined')} ${since}</p></div></div>
    <div class="tiles ptiles">
      ${tile(L('Rentetan hari', 'Day streak'), `${st.cur} ${L('hari', st.cur === 1 ? 'day' : 'days')}`, `${L('Terbaik', 'Best')} ${st.best}`)}
      ${tile(L('Soalan dijawab', 'Questions answered'), answered, `${right} ${L('betul', 'right')}`)}
      ${tile(L('Ketepatan', 'Accuracy'), acc + '%')}
      ${tile(L('Hari bermain', 'Days played'), Object.keys(p.days).length, `${Object.keys(p.daily).length} ${L('cabaran harian', 'daily challenges')}`)}
      ${tile(L('Jarak terbaik', 'Best distance'), Scene.fmt(p.bestAlt), vehName(p.bestAlt), vehImg(p.bestAlt))}
      ${tile('XP', p.xp, rank(p.xp))}
    </div>
    <div class="label">${L('AKTIVITI 12 MINGGU', 'LAST 12 WEEKS')}</div><div class="cal" aria-label="${L('Aktiviti harian', 'Daily activity')}">${cal}</div>
    <div class="label">${L('MENGIKUT SUBJEK', 'BY SUBJECT')}</div><ul class="subp">${subs}</ul></div></section>
    <div class="setside"><section class="panel"><div class="ph"><span>${L('TUKAR PROFIL', 'SWITCH PROFILE')}</span></div><div class="pb">
    <ul class="list">${ids.map(id => { const o = S.profiles[id]; return `<li class="row" style="justify-content:space-between"><span><b>${esc(o.name)}</b> · ${o.xp} XP</span><span class="row">${id === S.cur ? `<span class="dim">${L('Aktif', 'Active')}</span>` : `<button class="btn small" data-use="${id}">${L('Guna', 'Use')}</button>`}${ids.length > 1 ? `<button class="btn ghost small" data-del="${id}">${L('Padam', 'Delete')}</button>` : ''}</span></li>`; }).join('')}</ul>
    <form class="setup-row" id="nf"><input id="nn" maxlength="14" placeholder="${L('Nama profil baru', 'New profile name')}" aria-label="${L('Nama profil baru', 'New profile name')}"><button class="btn small">${L('Tambah', 'Add')}</button></form></div></section></div></div>`;
  $('#rn').onsubmit = e => { e.preventDefault(); const v = $('#rni').value.trim(); if (v) { p.name = v; save(); Sound.click(); profile(); } };
  app.querySelectorAll('[data-use]').forEach(b => b.onclick = () => { S.cur = b.dataset.use; save(); home.fresh = true; profile(); });
  app.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = L('Tekan lagi untuk padam', 'Tap again to delete'); return; }
    delete S.profiles[b.dataset.del];
    if (!S.profiles[S.cur]) S.cur = Object.keys(S.profiles)[0];
    save(); profile();
  });
  $('#nf').onsubmit = e => {
    e.preventDefault();
    const name = $('#nn').value.trim(); if (!name) return;
    const id = 'p' + Date.now(); S.profiles[id] = newProfile(name); S.cur = id; save(); profile();
  };
}

document.documentElement.lang = S.lang;
// Boot: build the question pool through the pipeline, then show home. If ilmu is unreachable, fall back
// to the local seed bank so the game always plays.
const warn = w => console.warn('[questions]', w);
Questions.load(BANK, warn)
  .catch(e => { console.error('[ilmu] load failed, using the local bank', e); Ilmu.config.endpoint = ''; return Questions.load(BANK, warn); })
  .then(list => { Q = list; if (new URLSearchParams(location.search).get('bilik')) partySetup(); else home(); }); // shared class links open the party
}
