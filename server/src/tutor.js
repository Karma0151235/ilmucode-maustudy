// POST /ilmu/explain: the browser sends the questions a player missed, the Worker adds the key and asks ILMU.
// The key lives only in the ILMU_API_KEY secret; the browser never sees it.
const MODEL = 'ilmu-v3.1';
const MAX_ITEMS = 20, MAX_BODY = 20000;

const SCHEMA = {
  type: 'object', required: ['explanations'],
  properties: { explanations: { type: 'array', items: {
    type: 'object', required: ['id', 'explanation'],
    properties: { id: { type: 'string' }, topic: { type: 'string' }, explanation: { type: 'string' }, mistake: { type: 'string' }, tip: { type: 'string' }, search: { type: 'string' } },
  } } },
};

const SYSTEM = lang => `You are ilmu, a patient SPM revision tutor for Malaysian Form 4-5 students (KSSM syllabus).
For each question the student missed, write in ${lang === 'en' ? 'English' : 'Bahasa Melayu'}:
- topic: the KSSM topic name and form, max 6 words (e.g. "Kadar Tindak Balas · T5"). No chapter numbers.
- explanation: the concept behind the correct answer, max 2 short sentences. Do not restate the topic or the question.
- mistake: ONLY when "given" is not null: why that answer is wrong or tempting, one sentence. Omit the field otherwise.
- tip: a memory aid, max 12 words.
- search: a YouTube search phrase a student would type to learn this concept for SPM, max 8 words, in the same language.
Use SPM marking-scheme keywords. Stay within the KSSM syllabus; if unsure, say what to check in the textbook rather than guessing.
Reply with JSON only: {"explanations":[{"id","topic","explanation","mistake","tip","search"}]}, one entry per question id.`;

const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';

// Trust nothing from the browser: keep only the fields the prompt needs, capped.
export function cleanItems(items) {
  if (!Array.isArray(items)) return [];
  return items.filter(i => i && typeof i.id === 'string').slice(0, MAX_ITEMS).map(i => ({
    id: str(i.id, 60), subject: str(i.subject, 30), type: str(i.type, 10),
    prompt: str(i.prompt, 600), options: Array.isArray(i.options) ? i.options.slice(0, 4).map(o => str(o, 200)) : null,
    correct: str(i.correct, 200), given: str(i.given, 200) || null,
  }));
}

// Trust nothing from the model either: only known ids, only string fields.
export function cleanExplanations(raw, items) {
  const want = new Set(items.map(i => i.id)), gave = new Set(items.filter(i => i.given).map(i => i.id)), seen = new Set();
  const list = raw && Array.isArray(raw.explanations) ? raw.explanations : [];
  return list.filter(e => e && want.has(e.id) && typeof e.explanation === 'string' && e.explanation.trim() && !seen.has(e.id) && seen.add(e.id))
    .map(e => {
      const o = { id: e.id, explanation: str(e.explanation, 600) };
      for (const [k, n] of [['topic', 60], ['tip', 160], ['search', 80]]) if (str(e[k], n).trim()) o[k] = str(e[k], n).trim();
      if (gave.has(e.id) && str(e.mistake, 300).trim()) o.mistake = str(e.mistake, 300).trim(); // no "you gave no answer" filler
      return o;
    });
}

export async function explain(req, env, cors) {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } });
  const text = await req.text();
  if (text.length > MAX_BODY) return json({ error: 'too large' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ error: 'bad json' }, 400); }
  const lang = body.lang === 'en' ? 'en' : 'ms', items = cleanItems(body.items);
  if (!items.length) return json({ error: 'no items' }, 400);

  const r = await fetch('https://api.ilmu.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.ILMU_API_KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0.3,
      response_format: { type: 'json_schema', json_schema: { name: 'explanations', schema: SCHEMA } },
      messages: [{ role: 'system', content: SYSTEM(lang) }, { role: 'user', content: JSON.stringify(items) }],
    }),
  });
  if (!r.ok) { console.log('ilmu', r.status, (await r.text()).slice(0, 300)); return json({ error: 'ilmu ' + r.status }, 502); }
  const out = await r.json();
  let parsed; try { parsed = JSON.parse((out.choices?.[0]?.message?.content || '').replace(/^\s*```(json)?|```\s*$/g, '')); } catch { return json({ error: 'ilmu returned non-json' }, 502); }
  return json({ explanations: cleanExplanations(parsed, items) });
}
