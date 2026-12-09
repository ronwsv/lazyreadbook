// Self-check de wordBounds. Rode: npx tsx src/lib/kokoro.selfcheck.ts
import assert from 'node:assert/strict';
import { wordBounds } from './kokoro';

const ws = [
	{ text: 'Oi', global: 0 }, // 2 chars
	{ text: 'mundo', global: 1 }, // 5
	{ text: 'ok', global: 2 } // 2
]; // total 9, duração 9s → fronteiras em 0, 2, 7
const b = wordBounds(ws, 9);
assert.deepEqual(
	b.map((x) => x.start),
	[0, 2, 7]
);
assert.deepEqual(
	b.map((x) => x.g),
	[0, 1, 2]
);
// monotônico e dentro da duração
assert.ok(b.every((x, i) => i === 0 || x.start >= b[i - 1].start));
assert.ok(b.at(-1)!.start < 9);
// lista vazia não quebra (sem divisão por zero)
assert.deepEqual(wordBounds([], 5), []);

console.log('OK — wordBounds');
