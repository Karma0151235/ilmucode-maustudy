# MauStudy

A pixel-art revision game for Malaysian SPM students. Read a definition, type the term, and boost your ride down the road from toy bike to spaceship.

- **Modes:** Latih Tubi (practice with spaced repetition), Cabaran Harian (same 7 questions for everyone each day), Ujian Gaya SPM (objective test with estimated grade), Parti Kelas (2–6 players online: share a 4-letter room code, pass the turn before a hidden fuse runs out).
- **Bilingual:** BM and English (Sejarah is BM only). Answers are accepted in either language, with tight typo tolerance and hints for near-miss terms.
- **Difficulty:** Easy 10 s, Medium 15 s, Hard 20 s a question. Each question carries its own difficulty tag.
- **Question types:** term (definition → type the term), fill in the blank, and MCQ.
- **Source trail:** a pixel paper next to each question shows the paper it came from (year, school, state).
- **Tutor:** after a round, ilmu explains each missed question (falls back to the bank's own notes offline).
- **Saves:** progress stays in the browser (localStorage). No import, so players can't edit their own XP.

## Run

Open `index.html` in a browser. No build step. GSAP and Google Fonts load from CDNs; the game still runs without them.

Parti Kelas needs the room server in `server/` (Cloudflare Worker + Durable Objects via PartyServer). One Durable Object per room code is the referee: it holds the hidden fuse, picks definitions and checks answers, so browsers never see the answer.

```sh
cd server && npm install
npm run dev                      # room server on :8787
python3 -m http.server 8000      # in the repo root; open http://localhost:8000
npm test                         # room logic check, no Cloudflare needed
```

Deploy: `npx wrangler login`, add the site's URL to `ORIGINS` in `server/wrangler.jsonc`, `npm run deploy`, then put the worker URL in `PARTY_URL` in `game.js`.

## Files

| File | What it does |
|---|---|
| `index.html` | Page layout and styles |
| `game.js` | Screens, rounds, scoring, saves |
| `data.js` | Seed question bank (terms, fill-in-the-blank, MCQs): the offline fallback |
| `sources.js` | Catalogue of source papers (year, school, state, paper) |
| `ilmu.js` | ilmu API client: retrieve, generate (JSON schema incl. `difficulty`), explain; local fallback |
| `questions.js` | Validates ilmu output into game questions; random picker (crypto RNG, no repeats until the pool is used up) |
| `match.js` | Answer matcher (normalise, aliases, fuzzy) |
| `scene.js` | Road scene: zones, vehicles, effects |
| `classroom.js` | Classroom scene for Parti Kelas |
| `audio.js` | Synthesised sound effects |
| `test-match.js` | Matcher, bank, pipeline and picker checks: `node test-match.js` |
| `server/` | Parti Kelas room server (`src/room.js` game rules, `src/index.js` Worker) |

## Question pipeline

```
sources.js (past-year papers) -> Ilmu.retrieve -> Ilmu.generate -> Questions.normalise -> game
missed questions after a round -> Ilmu.explain -> tutor notes on the summary
```

Until the API is connected, `ilmu.js` serves the seed bank through the same JSON shape. To connect it, set
`window.ILMU_CONFIG = { endpoint: 'https://…' }` before `ilmu.js` loads; the endpoint should be a proxy that
holds the API key (`POST /retrieve`, `/generate`, `/explain`; schemas in `ilmu.js`). Open the game with
`?ilmu=mock` to tag questions with placeholder papers and preview the source trail.

## Caveats (temporary, until ilmu and real papers are in)

- **No real past-year papers yet.** Every question comes from our own seed bank and is labelled "MauStudy bank · KSSM DSKP". The school/year/state papers shown with `?ilmu=mock` are placeholders (fake "SMK Contoh" schools, stamped CONTOH), for previewing only.
- **Difficulty tags are a heuristic.** Seed questions are tagged easy/medium/hard by a rough rule (answer length, number of near-miss hints, calculations). Real tags should come from ilmu.
- **The tutor is offline.** Until `/explain` is connected, the after-match notes are the bank's own explanations, and the summary says so.
- **The new fill-in-the-blank questions** (6) need a subject teacher's check, like the rest of the bank.

## Content

Definitions are written in our own words from the KSSM DSKP learning standards, not copied from textbooks or past papers. They still need checking by a subject teacher.
