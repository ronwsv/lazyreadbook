// Self-check de buildChunks e findRepeatedEdges. Rode: npx tsx src/lib/extract.selfcheck.ts
import assert from 'node:assert/strict';
import { buildChunks, findRepeatedEdges, lineKey } from './extract';

// duas frases no mesmo parágrafo viram dois chunks, mesmo paraId
const c = buildChunks('O rato roeu. A roupa do rei.\n\nFim.');
assert.equal(c.length, 3);
assert.deepEqual(
	c[0].words.map((w) => w.text),
	['O', 'rato', 'roeu.']
);
assert.equal(c[0].paraId, 0);
assert.equal(c[1].paraId, 0); // mesma origem
assert.equal(c[2].paraId, 1); // outro parágrafo

// numeração global contínua entre chunks
assert.equal(c[0].firstGlobal, 0);
assert.equal(c[1].firstGlobal, 3);
assert.equal(c[2].words[0].global, 7);

// offsets apontam para a palavra certa dentro do texto do chunk
const w = c[1].words[2]; // "do"
assert.equal(c[1].text.slice(w.start, w.end), 'do');

// frase sem pontuação ainda maior que o limite é fatiada
const long = buildChunks('a '.repeat(300).trim());
assert.ok(long.length > 1, 'frase longa é fatiada');
assert.ok(long.every((x) => x.text.length <= 240));

// só espaços => nada
assert.equal(buildChunks('   \n\n \t ').length, 0);

// --- findRepeatedEdges ---
// 4 páginas: mesmo cabeçalho no topo, número de página no rodapé, conteúdo único no meio
const pages = [
	['Livro X — Cap 1', 'conteudo da pagina um aqui', '1'],
	['Livro X — Cap 1', 'outro conteudo diferente', '2'],
	['Livro X — Cap 1', 'mais conteudo ainda', '3'],
	['Livro X — Cap 1', 'fim do conteudo', '4']
];
const rep = findRepeatedEdges(pages);
// detecta o cabeçalho repetido (topo, nas 4)
assert.ok(rep.some((c) => c.where === 'topo' && c.key === lineKey('Livro X — Cap 1') && c.count === 4));
// detecta o número de página no rodapé (1/2/3/4 colapsam em '#')
assert.ok(rep.some((c) => c.where === 'rodapé' && c.key === '#' && c.count === 4));
// não acusa conteúdo único do meio
assert.ok(!rep.some((c) => c.sample.includes('conteudo da pagina um')));
// menos de 3 páginas => sem detecção
assert.equal(findRepeatedEdges(pages.slice(0, 2)).length, 0);

console.log('OK — buildChunks, findRepeatedEdges');
