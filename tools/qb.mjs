// Compact authoring helper: write questions as short rows, emit ilmu.js QUESTION_SCHEMA JSON.
//   term: [no, diff, ms def, ms term, en def, en term, accept?]
//   fill: [no, diff, ms sentence with ___, ms answer, en sentence, en answer, accept?]
//   mcq:  [no, diff, ms stem, [ms A..D], en stem, [en A..D], correctIndex, ms why, en why]
import fs from 'fs';
export function build(paperId, subject, rows, out) {
  const n = {}, qs = rows.map(([type, no, difficulty, ...r]) => {
    const id = `${paperId}-q${no}${String.fromCharCode(97 + (n[no] = (n[no] ?? -1) + 1))}`;
    const src = { paper_id: paperId, question_no: String(no) };
    if (type === 'mcq') {
      const [msq, mso, enq, eno, a, msw, enw] = r;
      return { id, subject, type, difficulty, answer_index: a, source: src, lang: { ms: { prompt: msq, options: mso, answer: mso[a], explanation: msw }, ...(enq ? { en: { prompt: enq, options: eno, answer: eno[a], explanation: enw } } : {}) } };
    }
    const [msp, msa, enp, ena, accept = []] = r;
    return { id, subject, type, difficulty, accept, source: src, lang: { ms: { prompt: msp, answer: msa }, ...(enp ? { en: { prompt: enp, answer: ena } } : {}) } };
  });
  fs.writeFileSync(out, JSON.stringify({ paper: { id: paperId, subject, author: 'claude' }, questions: qs }, null, 1));
  return qs.length;
}
