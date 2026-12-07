// Run: node server/test.js  -- drives the room referee without Cloudflare.
import assert from 'assert';
import BANK from '../data.js';
import { Game } from './src/room.js';

const inbox = {}, all = [];
const g = new Game({ send: (id, m) => (inbox[id] ||= []).push(m), broadcast: m => all.push(m), swatMs: 10, countMs: 20 });
const wait = ms => new Promise(r => setTimeout(r, ms));
const last = () => all.at(-1);
const answerOf = () => BANK.terms.find(q => q.ms[0] === last().q.ms).ms[1];

g.message('a', { t: 'hello', name: 'Ali', av: 0, token: 'secret-a', cfg: { sub: 'kimia', base: 8, strict: false } });
g.message('b', { t: 'hello', name: '<b>Siti</b>', av: 99, token: 'secret-b' });
assert.equal(last().players.length, 2);
assert.equal(last().host, inbox.a[0].pid, 'first in is host');
assert(!JSON.stringify(last()).includes('secret-'), 'tokens never broadcast');

// "Selamat pagi, cikgu!": more than half must be ready. 1 of 2 is exactly half -> no countdown.
g.message('b', { t: 'ready', on: true }); assert.equal(last().startIn, 0, 'half is not enough');
g.message('a', { t: 'ready', on: true }); assert(last().startIn > 0, '2 of 2 starts the countdown');
g.message('a', { t: 'ready', on: false }); assert.equal(last().startIn, 0, 'un-ready cancels');
g.message('a', { t: 'ready', on: true }); await wait(40);
assert.equal(last().phase, 'play'); assert.equal(last().set.sub, 'kimia', "host's settings used");
assert(last().players.every(p => !p.ready), 'ready resets for the next game');
assert(!('ms' in BANK.terms[0] && JSON.stringify(last()).includes(`"${answerOf()}"`)), 'answer not leaked');

g.message('b', { t: 'answer', text: answerOf() }); assert.equal(last().cur, 0, 'not your turn');
// every turn gets at least 10 s; spamming wrong answers can't take it below 7 s
assert(g.fuseEnd - g.turnAt >= 10000, 'turn starts with at least 10 s');
for (let k = 0; k < 8; k++) g.message('a', { t: 'answer', text: 'zzzz' });
assert(g.fuseEnd - g.turnAt >= 7000, 'wrong answers stop at 7 s');
g.message('a', { t: 'answer', text: 'zzzz' }); assert.equal(last().ev.k, 'wrong');
g.message('a', { t: 'answer', text: answerOf() });
assert.equal(last().ev.k, 'right'); assert.equal(last().cur, 1, 'turn passes');
assert.equal(g.players[0].bonus, 1, 'right answer banks +1 s for your next turn');
g.fuseEnd = 0; g.cur = 0; g.turn(); assert(g.fuseEnd - g.turnAt >= 11000, 'bonus turn gets 11 s'); assert.equal(g.players[0].bonus, 0, 'bonus used once');
g.cur = 1; g.turn();

// refresh mid-game keeps the seat; strangers can't join a started room
g.close('b'); assert.equal(last().players[1].on, false);
g.message('b2', { t: 'hello', name: 'Siti', av: 1, token: 'secret-b' }); assert.equal(last().players[1].on, true);
g.message('c', { t: 'hello', name: 'Late', token: 'tc' }); assert.equal(inbox.c[0].why, 'started');

// fuse pops on Siti 3 times -> Ali wins
g.fuseEnd = Date.now(); g.arm();
await new Promise(r => setTimeout(r, 60));
assert.equal(all.findLast(m => m.ev?.k === 'pop').ev.seat, 1);
for (let i = 0; i < 2; i++) { g.cur = 1; g.fuseEnd = Date.now(); g.arm(); await new Promise(r => setTimeout(r, 60)); }
assert.equal(last().phase, 'over'); assert.equal(last().ev.k, 'win'); assert.equal(last().ev.seat, 0);
// between games: a newcomer can join, and 2 of 3 ready is a majority
g.message('d', { t: 'hello', name: 'Mei', av: 2, token: 'td' }); assert.equal(last().players.length, 3);
g.message('a', { t: 'ready', on: true }); assert.equal(last().startIn, 0, '1 of 3 is not enough');
g.message('d', { t: 'ready', on: true }); assert(last().startIn > 0, '2 of 3 starts');
await wait(40); assert.equal(last().phase, 'play'); assert.equal(last().players.length, 3);
console.log('room: all checks pass');

const { cleanItems, cleanExplanations } = await import('./src/tutor.js');
const items = cleanItems([{ id: 'b1', prompt: 'x'.repeat(5000), options: ['a', 'b', 'c', 'd', 'e'], correct: 'a', extra: 'drop me' }, { prompt: 'no id' }, ...Array(30).fill({ id: 'z' })]);
assert.equal(items.length, 20, 'capped at 20 items, id-less dropped');
assert.equal(items[0].prompt.length, 600); assert.equal(items[0].options.length, 4); assert(!('extra' in items[0]));
const asked = [{ id: 'b1', given: 'kloroplas' }, { id: 'b2', given: null }, { id: 'b3', given: null }];
const ex = cleanExplanations({ explanations: [{ id: 'b1', explanation: 'ok', tip: 't', mistake: 'm', search: 's', topic: 7 }, { id: 'b1', explanation: 'dup' }, { id: 'evil', explanation: 'x' }, { id: 'b2', explanation: 7 }, { id: 'b3', explanation: 'e', mistake: 'No answer was given.' }] }, asked);
assert.deepEqual(ex, [{ id: 'b1', explanation: 'ok', tip: 't', search: 's', mistake: 'm' }, { id: 'b3', explanation: 'e' }], 'known ids, no dupes, strings only, mistake only when answered');
assert.deepEqual(cleanExplanations('garbage', asked), []);
console.log('tutor: all checks pass');
process.exit(0);
