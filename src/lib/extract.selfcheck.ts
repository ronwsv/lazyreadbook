// Self-check de buildParagraphs. Rode: npx tsx src/lib/extract.selfcheck.ts
import assert from 'node:assert/strict';
import { buildParagraphs } from './extract';

const ps = buildParagraphs('O rato roeu.\n\n  A roupa\tdo rei.  \n\n\n');
assert.equal(ps.length, 2, 'dois parágrafos');
assert.deepEqual(
	ps[0].words.map((w) => w.text),
	['O', 'rato', 'roeu.']
);
// numeração global é contínua entre parágrafos
assert.equal(ps[1].firstGlobal, 3);
assert.equal(ps[1].words.at(-1)!.global, 6);
// offsets apontam para a palavra certa dentro do texto do parágrafo
const w = ps[1].words[2]; // "do"
assert.equal(ps[1].text.slice(w.start, w.end), 'do');
// parágrafo só com espaços é descartado
assert.equal(buildParagraphs('   \n\n \t ').length, 0);

console.log('OK — buildParagraphs');
