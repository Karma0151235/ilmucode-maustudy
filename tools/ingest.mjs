// Turn downloaded exam papers into game questions with ILMU.
//   node tools/ingest.mjs papers/biologi/2025-Johor-K1-paper-724.pdf [more paper PDFs…]
// For each paper: find its marking scheme (same name, "scheme"), OCR every page for free on this Mac
// (cached in papers/_cache), then ask ilmu-v3.1 for questions in
// ilmu.js's QUESTION_SCHEMA, validate them with Questions.normalise, and write papers/_out/<id>.json.
// Needs ILMU_API_KEY in .env, poppler (pdftoppm) and macOS with Swift. Prints what every step cost.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const Questions = require('../questions.js');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
for (const l of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) { const m = l.match(/^(\w+)=(.*)$/); if (m) process.env[m[1]] ??= m[2].trim(); }
const KEY = process.env.ILMU_API_KEY;
if (!KEY) throw new Error('ILMU_API_KEY missing from .env');

const PRICE = { 'ilmu-vision-v1.3': [1.6, 4.8], 'ilmu-v3.1': [4, 16] }; // RM per 1M tokens: input, output
const spend = {};
async function ilmu(model, messages, extra = {}) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch('https://api.ilmu.ai/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ model, messages, temperature: 0.1, ...extra }),
    });
    if (r.ok) {
      const j = await r.json(), u = j.usage || {}, s = (spend[model] ||= { calls: 0, in: 0, out: 0 });
      s.calls++; s.in += u.prompt_tokens || 0; s.out += u.completion_tokens || 0;
      return j.choices?.[0]?.message?.content || '';
    }
    const body = (await r.text()).slice(0, 200);
    if (attempt >= 3 || (r.status < 500 && r.status !== 429)) throw new Error(`${model} HTTP ${r.status}: ${body}`);
    await new Promise(res => setTimeout(res, 2000 * attempt));
  }
}
const rm = s => Object.entries(s).reduce((t, [m, v]) => t + (v.in * PRICE[m][0] + v.out * PRICE[m][1]) / 1e6, 0);

// ---------- OCR: free and on-device (Apple Vision via tools/ocr.swift), cached per page ----------
// Pages already read by ilmu-vision in an earlier run (.md) are reused; new pages use Vision (.txt).
const OCR_BIN = path.join(ROOT, 'papers/_cache/ocr-bin');
function ocrBin() {
  if (!fs.existsSync(OCR_BIN)) execFileSync('swiftc', ['-O', path.join(ROOT, 'tools/ocr.swift'), '-o', OCR_BIN]);
  return OCR_BIN;
}
async function ocr(pdf) {
  const dir = path.join(ROOT, 'papers/_cache', path.basename(pdf, '.pdf'));
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.readdirSync(dir).some(f => f.endsWith('.png'))) execFileSync('pdftoppm', ['-r', '150', '-png', pdf, path.join(dir, 'p')]);
  const pages = fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort();
  const cached = f => [f.replace('.png', '.md'), f.replace('.png', '.txt')].map(x => path.join(dir, x)).find(fs.existsSync);
  const todo = pages.filter(f => !cached(f));
  if (todo.length) {
    const out = execFileSync(ocrBin(), todo.map(f => path.join(dir, f)), { maxBuffer: 64 << 20 }).toString().split('\f\n');
    todo.forEach((f, k) => fs.writeFileSync(path.join(dir, f.replace('.png', '.txt')), out[k] || ''));
  }
  return pages.map((f, k) => `--- page ${k + 1} ---\n` + fs.readFileSync(cached(f), 'utf8'));
}

// ---------- Generate: paper text + scheme -> questions ----------
const SUBJECT = { biologi: 'biologi', kimia: 'kimia', fizik: 'fizik', sains: 'sains', sejarah: 'sejarah' };
function meta(pdf) {
  const [, year, state, paper] = path.basename(pdf).match(/^(\d{4})-(.+?)-(K\d)-paper/) || [];
  const subject = path.basename(path.dirname(pdf)).toLowerCase();
  return { year, state, paper, subject, id: `trial-${year}-${state.toLowerCase()}-${subject}-${paper}` };
}
const RULES = (m) => `You turn a Malaysian SPM trial exam (${m.subject}, ${m.paper}, ${m.state} ${m.year}) into revision questions for a quiz game.
Use the MARKING SCHEME as the only source of truth for answers. Never invent an answer the scheme does not support.
${m.paper === 'K1'
    ? `This is Paper 1 (objective). For every question that still makes sense in text alone, output type "mcq" with all 4 options and answer_index (0-3) from the scheme. Skip every question that refers to a diagram, graph, photograph or table (Rajah/Diagram/Graf/Jadual), unless you can rewrite it so all needed information is in the text without mentioning the figure.`
    : `This is Paper 2 (structured/essay). Do not copy long questions. Extract the key facts the scheme rewards and turn each into a short item: type "term" (prompt = a precise definition or description, answer = the term, 1-4 words) or type "fill" (prompt = one sentence with exactly one ___ blank, answer = the missing words). Aim for 2-4 items per question.`}
Write "ms" in Bahasa Melayu and "en" in English (the paper is bilingual; translate if one side is missing). Keep answers short and exact.
difficulty: easy (recall), medium (understanding/apply), hard (analyse/evaluate or multi-step).
explanation (in each language): one sentence on why the answer is right, using marking-scheme keywords.
id: "${m.id}-q<question number>" plus a letter if several items come from one question (e.g. -q3a).
source: {"paper_id":"${m.id}","question_no":"<question number>"}. subject: "${SUBJECT[m.subject] || m.subject}".
Reply with JSON only: {"questions":[{"id","subject","type","difficulty","lang":{"ms":{"prompt","answer","options","explanation"},"en":{...}},"answer_index","accept","source"}]}`;

async function generate(m, paper, scheme) {
  const chunk = m.paper === 'K1' ? 12 : 8, schemeText = scheme.join('\n'), all = [];
  for (let i = 0; i < paper.length; i += chunk) {
    const txt = await ilmu('ilmu-v3.1', [
      { role: 'system', content: RULES(m) },
      { role: 'user', content: `MARKING SCHEME:\n${schemeText}\n\nEXAM PAGES ${i + 1}-${Math.min(i + chunk, paper.length)}:\n${paper.slice(i, i + chunk).join('\n')}` },
    ], { response_format: { type: 'json_object' } });
    try { all.push(...(JSON.parse(txt.replace(/^\s*```(json)?|```\s*$/g, '')).questions || [])); }
    catch { console.warn(`  pages ${i + 1}+: model did not return JSON, skipped`); }
  }
  return all;
}

// Players cannot see the paper's figures, so drop any question that points at one.
const NEEDS_FIGURE = /\b(Rajah|Diagram|Graf|Graph|Gambar foto|Photograph|Jadual|Table)\s*\d|\b(struktur|bahagian|sel|organ|proses|tisu|label|di|structure|part|cell|process|tissue|at)\s+[A-Z]\b(?![a-z])/;

// ---------- main ----------
//   --ocr-only  OCR paper + scheme into papers/_text/<id>.txt (free) so questions can be written by hand or another model
//   --check     validate papers/_out/*.json with the game's own rules and report counts
const flags = new Set(process.argv.slice(2).filter(a => a.startsWith('--')));
if (flags.has('--check')) {
  const dir = path.join(ROOT, 'papers/_out');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    const { questions = [] } = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), warns = [];
    const kept = questions.filter(q => !NEEDS_FIGURE.test(JSON.stringify(q.lang || {})));
    for (const q of kept) if (q.type === 'mcq') for (const v of Object.values(q.lang || {})) if (v && Array.isArray(v.options)) v.answer = v.options[q.answer_index];
    const good = kept.map(q => Questions.normalise(q, w => warns.push(w))).filter(Boolean);
    console.log(`${f}: ${good.length} valid of ${questions.length}${warns.length ? ' · ' + warns.slice(0, 2).join('; ') : ''}`);
  }
  process.exit(0);
}
if (flags.has('--bank')) { // papers/_out/*.json -> bank-papers.js, loaded by the game next to data.js
  const SUBJECTS = ['kimia', 'biologi', 'fizik', 'sains', 'sejarah']; // ponytail: only subjects data.js knows; add more there first
  const STATE = { johor: 'Johor', perlis: 'Perlis', 'w.p.kualalumpur': 'W.P. Kuala Lumpur', 'w.p.putrajaya': 'W.P. Putrajaya', terengganu: 'Terengganu', selangor: 'Selangor', pulaupinang: 'Pulau Pinang', yayasanislamkelantan: 'YIK Kelantan', unknown: null };
  const papers = [], questions = [], ids = new Set(), dir = path.join(ROOT, 'papers/_out');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    const [, year, st, subject, paper] = f.match(/^trial-(\d{4})-(.+)-([a-z]+)-(K\d)\.json$/) || [];
    if (!SUBJECTS.includes(subject)) continue;
    const id = f.replace('.json', '');
    papers.push({ id, kind: 'trial', year: +year, school: null, state: STATE[st] ?? st, subject, paper });
    for (const q of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).questions || []) {
      if (NEEDS_FIGURE.test(JSON.stringify(q.lang || {}))) continue;
      if (q.type === 'mcq') for (const v of Object.values(q.lang || {})) if (v && Array.isArray(v.options)) v.answer = v.options[q.answer_index];
      if (ids.has(q.id)) { let k = 2; while (ids.has(`${q.id}-${k}`)) k++; q.id = `${q.id}-${k}`; } // chunked generation can repeat ids
      ids.add(q.id);
      if (Questions.normalise(q)) questions.push(q);
    }
  }
  fs.writeFileSync(path.join(ROOT, 'bank-papers.js'), `// Generated by \`node tools/ingest.mjs --bank\` from papers/_out. Do not edit by hand.\n// Questions written from SPM trial papers' marking schemes; answers come from the schemes.\nthis.PAPER_BANK = ${JSON.stringify({ papers, questions })};\nif (typeof module !== 'undefined') module.exports = this.PAPER_BANK;\n`);
  console.log(`bank-papers.js: ${questions.length} questions from ${papers.length} papers`);
  process.exit(0);
}
const pdfs = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (!pdfs.length) { console.log('usage: node tools/ingest.mjs <paper.pdf>…'); process.exit(1); }
fs.mkdirSync(path.join(ROOT, 'papers/_out'), { recursive: true });
for (const pdf of pdfs) {
  const m = meta(pdf), schemePdf = pdf.replace('-paper-', '-scheme-');
  console.log(`\n${m.id}`);
  const before = rm(spend);
  const paper = await ocr(pdf), scheme = fs.existsSync(schemePdf) ? await ocr(schemePdf) : [];
  if (!scheme.length) { console.warn('  no marking scheme, skipped'); continue; }
  console.log(`  OCR: ${paper.length} + ${scheme.length} pages`);
  if (flags.has('--ocr-only')) {
    fs.mkdirSync(path.join(ROOT, 'papers/_text'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'papers/_text', m.id + '.txt'), `# ${m.id}\n\n## MARKING SCHEME\n${scheme.join('\n')}\n\n## PAPER\n${paper.join('\n')}`);
    continue;
  }
  const raw = (await generate(m, paper, scheme)).filter(q => !NEEDS_FIGURE.test(JSON.stringify(q.lang || {}))), warns = [];
  for (const q of raw) if (q.type === 'mcq') for (const v of Object.values(q.lang || {})) if (v && Array.isArray(v.options)) v.answer = v.options[q.answer_index]; // the index is the truth
  const good = raw.map(q => Questions.normalise(q, w => warns.push(w))).filter(Boolean);
  fs.writeFileSync(path.join(ROOT, 'papers/_out', m.id + '.json'), JSON.stringify({ paper: m, questions: raw }, null, 1));
  const types = good.reduce((c, q) => (c[q.type] = (c[q.type] || 0) + 1, c), {});
  console.log(`  questions: ${good.length} valid of ${raw.length} (${JSON.stringify(types)})${warns.length ? `, dropped: ${warns.slice(0, 3).join('; ')}` : ''}`);
  console.log(`  cost: RM${(rm(spend) - before).toFixed(3)}`);
}
console.log('\nspend by model:', JSON.stringify(spend), `\nTOTAL RM${rm(spend).toFixed(3)}`);
