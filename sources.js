// MauStudy source catalogue: the papers questions come from (step 1 of sources -> ilmu -> question).
// Every question carries a source so the game can show where it came from (the paper next to the question).
//
// Paper record:
//   id       unique, stable: '<kind>-<year>-<state>-<school>-<subject>-<paper>' for real papers
//   kind     'trial' (sekolah/negeri percubaan) | 'spm' (actual SPM) | 'seed' (our own bank) | 'sample' (placeholder for dev)
//   year     exam session, e.g. 2024
//   school   school that set the paper (trial papers); null for state/national papers
//   state    negeri, e.g. 'Selangor'; null for national SPM papers
//   subject  subject id from data.js (kimia, biologi, fizik, sains, sejarah)
//   paper    'K1' (Kertas 1, objective) | 'K2' | 'K3'
//   url      where the public PDF lives (optional)
//
// `papers` stays empty until real trial papers are added; ilmu indexes the same ids server-side.
(function (root) {
  const SEED = {
    id: 'seed-dskp', kind: 'seed', year: null, school: null, state: null, subject: null, paper: null,
    label: { ms: 'Soalan MauStudy (silibus KSSM)', en: 'MauStudy question (KSSM syllabus)' },
    note: { ms: 'Ditulis sendiri daripada DSKP KSSM, bukan kertas peperiksaan', en: 'Our own words from the KSSM DSKP, not an exam paper' },
  };

  // Placeholders used only in mock mode (?ilmu=mock) so the audit-trail art can be seen before real
  // papers are catalogued. Obviously fake school names on purpose; the paper art stamps them CONTOH.
  const SAMPLES = [];
  const STATES = ['Selangor', 'Johor', 'Pulau Pinang', 'Sabah', 'Kelantan', 'Sarawak'];
  ['kimia', 'biologi', 'fizik', 'sains', 'sejarah'].forEach((subject, s) => [2022, 2023, 2024].forEach((year, y) => {
    const state = STATES[(s + y) % STATES.length];
    SAMPLES.push({ id: `sample-${year}-${subject}`, kind: 'sample', year, school: `SMK Contoh ${'ABC'[y]}`, state, subject, paper: 'K1' });
  }));

  const Sources = {
    papers: (root.PAPER_BANK && root.PAPER_BANK.papers) || [], // trial papers from bank-papers.js
    seed: SEED,
    samples: SAMPLES,
    all() { return [SEED, ...this.papers, ...SAMPLES]; },
    byId(id) { return this.all().find(p => p.id === id) || null; },
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Sources;
  else root.Sources = Sources;
})(this);
