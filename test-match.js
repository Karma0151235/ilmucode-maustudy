// Run: node test-match.js
const assert = require('assert');
const { check } = require('./match.js');

const iso = ['isotope', 'isotop'], isoRel = ['isomer', 'nucleon'];
assert.equal(check('Isotopes', iso, isoRel).kind, 'exact');
assert.equal(check('isotop-isotop', iso, isoRel).kind, 'exact');   // BM reduplicated plural
assert.equal(check('isotpe', iso, isoRel).kind, 'fuzzy');
assert.equal(check('isomer', iso, isoRel).kind, 'hint');
assert.equal(check('iso', iso, isoRel).kind, 'miss');
assert.equal(check('', iso, isoRel).kind, 'miss');

assert.equal(check('mitosiss', ['mitosis'], ['meiosis']).kind, 'fuzzy');
assert.equal(check('meiosis', ['mitosis'], ['meiosis']).kind, 'hint');
assert.equal(check('miosis', ['mitosis'], ['meiosis']).kind, 'hint');   // ambiguous -> no free point

assert.equal(check('mold', ['mole', 'mol'], []).kind, 'miss');          // short words: no fuzzy
assert.equal(check('E.M.F.', ['electromotive force', 'emf'], []).kind, 'exact');
assert.equal(check('archimedes principle', ["Archimedes' principle"], []).kind, 'exact');
assert.equal(check('31/8/1957', ['31 Ogos 1957', '31 8 1957'], []).kind, 'exact');
assert.equal(check('Alkalis', ['alkali'], ['base']).kind, 'exact');
assert.equal(check('antibodies', ['antibody', 'antibodi'], ['antigen']).kind, 'exact');
assert.equal(check('specific heat capasity', ['specific heat capacity'], ['heat capacity']).kind, 'fuzzy');

// word family -> "close" nudge, not a point
const imm = ['immunity', 'keimunan', 'imuniti'];
assert.deepEqual(check('immune system', imm, []), { kind: 'close', word: 'immun' });
assert.equal(check('diffuse', ['diffusion', 'resapan'], []).kind, 'close');
assert.equal(check('neutral', ['neutralisation', 'peneutralan'], []).kind, 'close');
assert.equal(check('system', imm, []).kind, 'miss');
assert.equal(check('imm', imm, []).kind, 'miss');                        // too short to count as a root
assert.equal(check('immune system', imm, ['immune system']).kind, 'hint'); // explicit hint wins

// Whole question bank: every answer/alias matches itself exactly, every hint term fires its hint,
// every MCQ has 4 options and a valid answer index, ids are unique.
const fs = require('fs'), vm = require('vm');
const ctx = {}; vm.runInNewContext(fs.readFileSync(__dirname + '/data.js', 'utf8') + ';this.BANK = BANK;', ctx);
const ids = new Set();
for (const q of [...ctx.BANK.terms, ...ctx.BANK.fill, ...ctx.BANK.mcq]) { assert(!ids.has(q.id), 'duplicate id ' + q.id); ids.add(q.id); }
for (const q of ctx.BANK.fill) for (const l of ['en', 'ms']) if (q[l]) assert.equal((q[l][0].match(/_{3,}/g) || []).length, 1, `${q.id} ${l}: needs exactly one ___`);
for (const q of [...ctx.BANK.terms, ...ctx.BANK.fill]) {
  const acc = [q.en?.[1], q.ms[1], ...(q.alt || [])].filter(Boolean), rel = Object.keys(q.rel || {});
  for (const a of acc) assert.equal(check(a, acc, rel).kind, 'exact', `${q.id}: "${a}" should match itself`);
  for (const w of rel) assert.equal(check(w, acc, rel).kind, 'hint', `${q.id}: "${w}" should give its hint`);
}
for (const m of ctx.BANK.mcq) for (const l of ['en', 'ms']) if (m[l]) assert(m[l][1].length === 4 && m.a >= 0 && m.a < 4, `${m.id} ${l}: bad options`);

console.log(`match.js: all checks pass (${ctx.BANK.terms.length} terms, ${ctx.BANK.fill.length} fill, ${ctx.BANK.mcq.length} MCQs)`);

// ---------- Pipeline: sources -> ilmu (local adapter) -> normalise ----------
const Ilmu = require('./ilmu.js'), Questions = require('./questions.js');
const total = ctx.BANK.terms.length + ctx.BANK.fill.length + ctx.BANK.mcq.length;
(async () => {
  const warns = [];
  const Q = await Questions.load(ctx.BANK, w => warns.push(w));
  assert.deepEqual(warns, [], 'seed bank should normalise cleanly: ' + warns.join('; '));
  assert.equal(Q.length, total, 'every seed question survives the pipeline');
  for (const q of Q) {
    assert(Ilmu.TYPES.includes(q.type) && Ilmu.DIFFICULTY[q.difficulty] === q.time, `${q.id}: type/difficulty/time`);
    assert(q.source && q.source.id === 'seed-dskp', `${q.id}: source`);
    if (q.type === 'mcq') assert.equal(q.ms.options[q.answerIndex], q.ms.answer, `${q.id}: mcq answer`);
    else for (const a of q.accept) assert.equal(check(a, q.accept, Object.keys(q.related)).kind, 'exact', `${q.id}: accepts "${a}"`);
  }
  for (const d of ['easy', 'medium', 'hard']) assert(Q.some(q => q.difficulty === d), `some ${d} questions`);
  assert.deepEqual(Ilmu.DIFFICULTY, { easy: 10, medium: 15, hard: 20 });

  // validation drops what the game cannot play and defaults a missing difficulty
  const ok = { id: 'x1', subject: 'kimia', type: 'term', difficulty: 'hard', lang: { ms: { prompt: 'p', answer: 'a' } }, source: { paper_id: 'nope' } };
  assert.equal(Questions.normalise(ok).time, 20);
  assert.equal(Questions.normalise(ok).source.id, 'seed-dskp', 'unknown paper -> seed');
  assert.equal(Questions.normalise({ ...ok, difficulty: 'extreme' }, () => {}).difficulty, 'medium');
  assert.equal(Questions.normalise({ ...ok, type: 'essay' }, () => {}), null);
  assert.equal(Questions.normalise({ ...ok, type: 'fill' }, () => {}), null, 'fill without ___');
  assert.equal(Questions.normalise({ ...ok, type: 'mcq', answer_index: 1, lang: { ms: { prompt: 'p', answer: 'a', options: ['a', 'b'] } } }, () => {}), null, 'mcq needs 4 options');
  assert.equal(Questions.normalise({ ...ok, type: 'mcq', answer_index: 2, lang: { ms: { prompt: 'p', answer: '?', options: ['a', 'b', 'c', 'd'] } } }).ms.answer, 'c');

  // randomiser: no repeats until the pool runs out, then a fresh round
  const pool = Q.slice(0, 12), seen = [];
  const a = Questions.draw(pool, 5, { seen }), b = Questions.draw(pool, 5, { seen });
  assert.equal(new Set([...a, ...b].map(q => q.id)).size, 10, 'second draw avoids the first');
  const c = Questions.draw(pool, 5, { seen });
  assert.equal(c.length, 5);
  assert(pool.every(q => [...a, ...b, ...c].some(x => x.id === q.id)), 'third draw finishes the pool before repeating');
  assert.equal(Questions.draw(pool, 50, { seen: [] }).length, 12, 'never more than the pool');
  assert(Questions.draw(pool, 3, { seen: [], prefer: [pool[7].id] }).some(q => q.id === pool[7].id), 'preferred (missed) question comes back');
  const order = [pool[9].id, pool[2].id, pool[5].id, pool[0].id];
  const weakest = Questions.draw(pool, 5, { seen: [], prefer: order, preferMax: 2 }).map(q => q.id);
  assert(weakest.includes(pool[9].id) && weakest.includes(pool[2].id), 'prefer is taken in the order given (weakest first)');

  // placeholder papers never reach the real API
  let sent = null; const realRetrieve = Ilmu.retrieve;
  Ilmu.retrieve = async a => { sent = a.papers; return realRetrieve(a); };
  await Questions.load(ctx.BANK);
  assert(sent.every(p => p.kind !== 'sample'), 'no sample papers outside mock mode');
  Ilmu.config.mock = true; await Questions.load(ctx.BANK); Ilmu.config.mock = false;
  assert(sent.some(p => p.kind === 'sample'), 'sample papers in mock mode');
  Ilmu.retrieve = realRetrieve;
  // spread: back-to-back questions from different papers when possible
  const mk = (id, paper) => ({ id, source: { id: paper } });
  const sp = Questions.spread([mk(1, 'A'), mk(2, 'A'), mk(3, 'A'), mk(4, 'B'), mk(5, 'B'), mk(6, 'C')]);
  for (let k = 1; k < 5; k++) assert.notEqual(sp[k].source.id, sp[k - 1].source.id, 'spread');
  // uniformity: each of 12 questions picked ~1/12 of the time
  const hits = {}; for (let k = 0; k < 6000; k++) { const id = Questions.draw(pool, 1, { seen: [] })[0].id; hits[id] = (hits[id] || 0) + 1; }
  for (const id in hits) assert(hits[id] > 350 && hits[id] < 650, `uniform pick (${id}: ${hits[id]})`);

  // tutor fallback works offline
  const ex = await Ilmu.explain({ lang: 'ms', items: [{ id: 'k1', fallback: 'nota' }] });
  assert(ex.offline && ex.explanations[0].explanation === 'nota');
  console.log(`pipeline: all checks pass (${Q.length} questions: ${['easy', 'medium', 'hard'].map(d => `${Q.filter(q => q.difficulty === d).length} ${d}`).join(', ')})`);
})().catch(e => { console.error(e); process.exit(1); });
