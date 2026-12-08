export type Word = { text: string; start: number; end: number; global: number };
export type Chunk = { text: string; words: Word[]; firstGlobal: number; paraId: number };

const MAX = 240; // frase longa é fatiada para a voz começar rápido e não cortar

/** Frases de um parágrafo, fatiando as muito longas no último espaço antes de MAX. */
function splitSentences(para: string): string[] {
	const sentences = para.match(/[^.!?…]+[.!?…]+|\S[^.!?…]*$/g) ?? [para];
	const out: string[] = [];
	for (let s of sentences.map((x) => x.trim()).filter(Boolean)) {
		while (s.length > MAX) {
			let cut = s.lastIndexOf(' ', MAX);
			if (cut <= 0) cut = MAX;
			out.push(s.slice(0, cut).trim());
			s = s.slice(cut).trim();
		}
		out.push(s);
	}
	return out;
}

/**
 * Quebra o texto cru em frases (unidade de narração) e numera cada palavra
 * globalmente. `start`/`end` são offsets dentro do texto da frase — é como o
 * evento `boundary` do speechSynthesis localiza a palavra corrente. `paraId`
 * reagrupa as frases no parágrafo de origem para exibição.
 * Função pura: testada em extract.selfcheck.ts.
 */
export function buildChunks(raw: string): Chunk[] {
	const paras = raw
		.split(/\n\s*\n/)
		.map((s) => s.replace(/\s+/g, ' ').trim())
		.filter(Boolean);

	const chunks: Chunk[] = [];
	let global = 0;
	paras.forEach((para, paraId) => {
		for (const text of splitSentences(para)) {
			const words: Word[] = [];
			const re = /\S+/g;
			let m: RegExpExecArray | null;
			while ((m = re.exec(text))) {
				words.push({ text: m[0], start: m.index, end: m.index + m[0].length, global: global++ });
			}
			if (words.length) chunks.push({ text, words, firstGlobal: words[0].global, paraId });
		}
	});
	return chunks;
}

/** Extrai o texto do arquivo. PDF via pdf.js (carregado sob demanda); senão lê como texto. */
export async function extractText(blob: Blob, mimeType: string): Promise<string> {
	if (!mimeType.includes('pdf')) return blob.text();

	const pdfjs = await import('pdfjs-dist');
	const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
	pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

	const data = new Uint8Array(await blob.arrayBuffer());
	const pdf = await pdfjs.getDocument({ data }).promise;
	let out = '';
	for (let i = 1; i <= pdf.numPages; i++) {
		const page = await pdf.getPage(i);
		const content = await page.getTextContent();
		out += content.items.map((it) => ('str' in it ? it.str : '')).join(' ') + '\n\n';
	}
	return out;
}
