export type Word = { text: string; start: number; end: number; global: number };
export type Paragraph = { text: string; words: Word[]; firstGlobal: number };

/**
 * Quebra o texto cru em parágrafos (separados por linha em branco) e numera cada
 * palavra globalmente. `start`/`end` são offsets dentro do texto do parágrafo —
 * é como o evento `boundary` do speechSynthesis localiza a palavra corrente.
 * Função pura: testada em extract.selfcheck.ts.
 */
export function buildParagraphs(raw: string): Paragraph[] {
	const parts = raw
		.split(/\n\s*\n/)
		.map((s) => s.replace(/\s+/g, ' ').trim())
		.filter(Boolean);

	let global = 0;
	const out: Paragraph[] = [];
	for (const text of parts) {
		const words: Word[] = [];
		const re = /\S+/g;
		let m: RegExpExecArray | null;
		while ((m = re.exec(text))) {
			words.push({ text: m[0], start: m.index, end: m.index + m[0].length, global: global++ });
		}
		if (words.length) out.push({ text, words, firstGlobal: words[0].global });
	}
	return out;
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
