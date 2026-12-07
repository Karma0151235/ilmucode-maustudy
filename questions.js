// Questions: validates what ilmu returns into the shape the game plays, and picks which ones to ask.
//
// Game question:
//   { id, subject, type: 'term'|'fill'|'mcq', difficulty: 'easy'|'medium'|'hard', time (s),
//     ms: { prompt, answer, options?, explain? }, en: same | null (BM-only subjects),
//     accept: [answers in either language + aliases], related: { term: [hintEN, hintBM] },
//     answerIndex (mcq), source: paper record from sources.js + question no }
(function (root) {
  const Ilmu = root.Ilmu || (typeof require !== 'undefined' && require('./ilmu.js'));
  const Sources = root.Sources || (typeof require !== 'undefined' && require('./sources.js'));
  const { DIFFICULTY, TYPES } = Ilmu;

  // ---------- Validation: drop anything the game cannot play, never crash on bad LLM output ----------
  function normalise(raw, warn = () => {}) {
    const bad = why => { warn(`question ${raw && raw.id}: ${why}`); return null; };
    if (!raw || typeof raw !== 'object' || !raw.id) return bad('missing id');
    if (!TYPES.includes(raw.type)) return bad(`unknown type ${raw.type}`);
    // A 'term' whose prompt has a ___ blank is really fill-in-the-blank (generated questions sometimes mix them up).
    if (raw.type === 'term' && raw.lang && raw.lang.ms && (String(raw.lang.ms.prompt).match(/_{3,}/g) || []).length === 1) raw = { ...raw, type: 'fill' };
    const difficulty = DIFFICULTY[raw.difficulty] ? raw.difficulty : (warn(`question ${raw.id}: difficulty "${raw.difficulty}" -> medium`), 'medium');
    const side = v => {
      if (!v || typeof v.prompt !== 'string' || !v.prompt.trim() || typeof v.answer !== 'string' || !v.answer.trim()) return null;
      const s = { prompt: v.prompt.trim(), answer: v.answer.trim(), explain: v.explanation || '' };
      if (raw.type === 'mcq') { if (!Array.isArray(v.options) || v.options.length !== 4) return null; s.options = v.options.map(String); }
      if (raw.type === 'fill' && (s.prompt.match(/_{3,}/g) || []).length !== 1) return null;
      return s;
    };
    const ms = side(raw.lang && raw.lang.ms), en = raw.lang && raw.lang.en ? side(raw.lang.en) : null;
    if (!ms) return bad('missing or malformed BM text');
    if (raw.lang.en && !en) return bad('malformed EN text');
    let answerIndex;
    if (raw.type === 'mcq') {
      answerIndex = raw.answer_index;
      if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) return bad('answer_index out of range');
      for (const s of [ms, en]) if (s) s.answer = s.options[answerIndex];   // the index is the truth for MCQs
      // Shuffle options once at load (same order in both languages): authors may always put the answer first.
      const order = [0, 1, 2, 3].map(k => [cryptoRandom(), k]).sort((x, y) => x[0] - y[0]).map(([, k]) => k);
      for (const s of [ms, en]) if (s) s.options = order.map(k => s.options[k]);
      answerIndex = order.indexOf(answerIndex);
    }
    const p = (raw.source && Sources.byId(raw.source.paper_id)) || Sources.seed;
    return {
      id: String(raw.id), subject: raw.subject, type: raw.type, difficulty, time: DIFFICULTY[difficulty],
      ms, en, answerIndex,
      accept: [...new Set([en && en.answer, ms.answer, ...(raw.accept || [])].filter(Boolean))],
      related: Object.fromEntries((raw.related || []).filter(r => r && r.term).map(r => [r.term, [r.hint_en || r.hint_ms, r.hint_ms || r.hint_en]])),
      source: { ...p, no: raw.source && raw.source.question_no || null },
    };
  }

  // ---------- Pipeline: sources -> ilmu.retrieve -> ilmu.generate -> normalise ----------
  async function load(bank, warn) {
    // Placeholder papers are only for previewing (?ilmu=mock); never send them to the real API.
    const papers = Sources.all().filter(p => p.kind !== 'sample' || Ilmu.config.mock);
    const passages = await Ilmu.retrieve({ papers, bank });
    const out = await Ilmu.generate(passages, { samples: Sources.samples });
    const seen = new Set(), list = [];
    const fromPapers = (root.PAPER_BANK && root.PAPER_BANK.questions) || []; // written from trial papers (bank-papers.js)
    for (const raw of [...((out && out.questions) || []), ...fromPapers]) {
      const q = normalise(raw, warn);
      if (q && !seen.has(q.id)) { seen.add(q.id); list.push(q); }
    }
    return list;
  }

  // ---------- Randomiser ----------
  // Uniform over every question in the pool (crypto RNG, not Math.random), no repeats until the
  // pool runs out (a shuffle bag), then spread so back-to-back questions come from different papers.
  function cryptoRandom() {
    const c = root.crypto || (typeof require !== 'undefined' && require('crypto').webcrypto);
    const a = new Uint32Array(1); c.getRandomValues(a); return a[0] / 4294967296;
  }
  function shuffle(a, rnd = cryptoRandom) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function spread(list) { // greedy: take the next question whose paper differs from the last one picked
    const left = list.slice(), out = [];
    while (left.length) {
      const last = out.length && out[out.length - 1].source.id;
      const k = left.findIndex(q => q.source.id !== last);
      out.push(left.splice(k < 0 ? 0 : k, 1)[0]);
    }
    return out;
  }
  // pool: questions to choose from · seen: ids already asked from this pool (mutated: the bag)
  // prefer: ids to put first, most important first (e.g. the player's weakest), up to `preferMax`
  function draw(pool, n, { seen = [], prefer = [], preferMax = 3, rnd = cryptoRandom } = {}) {
    const ids = new Set(pool.map(q => q.id));
    for (let k = seen.length - 1; k >= 0; k--) if (!ids.has(seen[k])) seen.splice(k, 1); // forget questions that left the pool
    const want = Math.min(n, pool.length), picked = [], took = new Set();
    const take = q => { picked.push(q); took.add(q.id); };
    const pref = new Set(prefer);
    const rank = new Map(prefer.map((id, k) => [id, k]));
    pool.filter(q => pref.has(q.id)).sort((a, b) => rank.get(a.id) - rank.get(b.id)).slice(0, Math.min(preferMax, want)).forEach(take);
    let fresh = shuffle(pool.filter(q => !took.has(q.id) && !seen.includes(q.id)), rnd);
    if (fresh.length < want - picked.length) {             // bag empty: start a new round of the pool
      fresh.forEach(take); seen.length = 0;
      fresh = shuffle(pool.filter(q => !took.has(q.id)), rnd);
    }
    fresh.slice(0, want - picked.length).forEach(take);
    for (const q of picked) if (!seen.includes(q.id)) seen.push(q.id);
    return spread(shuffle(picked, rnd));
  }

  const Questions = { normalise, load, draw, shuffle, spread, cryptoRandom };
  if (typeof module !== 'undefined' && module.exports) module.exports = Questions;
  else root.Questions = Questions;
})(this);
