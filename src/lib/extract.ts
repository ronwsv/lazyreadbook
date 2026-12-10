export type Word = { text: string; start: number; end: number; global: number };
export type Chunk = { text: string; words: Word[]; firstGlobal: number; paraId: number; page?: number };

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

/** Chave para comparar linhas entre páginas: minúsculas, dígitos→'#' (une "Pág. 2"/"Pág. 3"), espaços normalizados. */
export const lineKey = (s: string) => s.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();

export type Repeated = { key: string; sample: string; count: number; where: 'topo' | 'rodapé' };

/**
 * Linhas que se repetem no topo ou no rodapé de muitas páginas — provável
 * cabeçalho/rodapé (ou número de página). O usuário decide o que pular.
 * Função pura: testada em extract.selfcheck.ts.
 */
export function findRepeatedEdges(pages: string[][]): Repeated[] {
	const n = pages.length;
	if (n < 3) return []; // precisa de páginas suficientes para "repetição" fazer sentido
	const min = Math.max(3, Math.ceil(n * 0.5));
	const tally = (pick: (l: string[]) => string | undefined, where: 'topo' | 'rodapé') => {
		const m = new Map<string, { sample: string; count: number }>();
		for (const lines of pages) {
			const raw = pick(lines);
			const k = raw ? lineKey(raw) : '';
			if (!k) continue;
			const e = m.get(k) ?? { sample: raw!, count: 0 };
			e.count++;
			m.set(k, e);
		}
		return [...m.entries()]
			.filter(([, e]) => e.count >= min)
			.map(([key, e]) => ({ key, sample: e.sample, count: e.count, where }));
	};
	const all = [...tally((l) => l[0], 'topo'), ...tally((l) => l.at(-1), 'rodapé')];
	const seen = new Set<string>(); // página de 1 linha pode cair nos dois lados: fica 1 só
	return all.filter((c) => !seen.has(c.key) && seen.add(c.key));
}

export type SkipSuggestion = { page: number; reason: string };

const deburr = (s: string) =>
	s
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase();

/**
 * Motivo para sugerir pular a página inteira (front/back matter que não vale
 * narrar), ou null. Reconhece ficha catalográfica/copyright, títulos de seção
 * (sumário/índice/agradecimentos) em linha própria, e sumário sem título
 * (muitas linhas terminando em número de página). Pura: testada.
 */
export function pageSkipReason(lines: string[]): string | null {
	const joined = lines.join(' ');
	const d = deburr(joined);
	// sinais fortes de página de direitos/ficha (não aparecem em prosa comum;
	// "copyright"/"printed in" sozinhos saíam em frases de exemplo → falso positivo)
	if (
		/\bisbn\b|all rights reserved|todos os direitos reservados|catalogacao na publicacao|dados internacionais de catalogacao|impresso no brasil/.test(
			d
		) ||
		joined.includes('©')
	)
		return 'Ficha catalográfica / copyright';
	for (const l of lines) {
		const h = deburr(l).replace(/[^a-z ]/g, '').trim();
		if (h === 'sumario' || h === 'indice' || h === 'contents' || h === 'table of contents')
			return 'Sumário';
		if (
			h === 'agradecimentos' ||
			h === 'agradecimento' ||
			h.startsWith('acknowledgment') ||
			h.startsWith('acknowledgement')
		)
			return 'Agradecimentos';
	}
	// sumário sem título: muitas linhas terminando em número de página
	if (lines.filter((l) => /\s\d{1,4}$/.test(l.trim())).length >= 5) return 'Sumário';
	return null;
}

/** Páginas sugeridas para pular (com o motivo), para o usuário confirmar/corrigir. */
export function suggestSkipPages(pages: string[][]): SkipSuggestion[] {
	const out: SkipSuggestion[] = [];
	pages.forEach((lines, page) => {
		if (!lines.join('').trim()) return;
		const reason = pageSkipReason(lines);
		if (reason) out.push({ page, reason });
	});
	return out;
}

/**
 * Extrai o documento como páginas de linhas. PDF via pdf.js (carregado sob
 * demanda), agrupando os itens por coordenada Y em linhas; senão, uma única
 * página com as linhas do texto. As linhas alimentam findRepeatedEdges().
 */
const WORDS_PER_PAGE = 300; // ~ uma página de livro; fatia TXT grande p/ o DOM não travar

/**
 * Fatia linhas de um TXT em "páginas" de ~WORDS_PER_PAGE palavras, quebrando de
 * preferência numa linha em branco (mantém o parágrafo inteiro); se o texto não
 * tiver linhas em branco, força a quebra ao dobrar o limite. Pura: testada.
 */
export function paginateText(lines: string[]): string[][] {
	const pages: string[][] = [];
	let cur: string[] = [];
	let words = 0;
	for (const line of lines) {
		cur.push(line);
		words += (line.match(/\S+/g) ?? []).length;
		if (words >= WORDS_PER_PAGE && (line.trim() === '' || words >= WORDS_PER_PAGE * 2)) {
			pages.push(cur);
			cur = [];
			words = 0;
		}
	}
	if (cur.length) pages.push(cur);
	return pages.length ? pages : [lines];
}

/** Carrega o PDF com o pdf.js (worker sob demanda). Compartilhado por extractDoc e renderPdfCover. */
async function getPdf(blob: Blob) {
	const pdfjs = await import('pdfjs-dist');
	const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
	pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
	const data = new Uint8Array(await blob.arrayBuffer());
	return pdfjs.getDocument({ data }).promise;
}

/**
 * Renderiza a 1ª página do PDF (= capa) como JPEG data URL de ~300px de largura.
 * null se não for PDF, falhar, ou passar do teto do doc do Firestore (~1MB).
 */
export async function renderPdfCover(blob: Blob, mimeType: string): Promise<string | null> {
	if (!mimeType.includes('pdf')) return null;
	try {
		const pdf = await getPdf(blob);
		const page = await pdf.getPage(1);
		const base = page.getViewport({ scale: 1 });
		const vp = page.getViewport({ scale: 300 / base.width });
		const canvas = document.createElement('canvas');
		canvas.width = vp.width;
		canvas.height = vp.height;
		const ctx = canvas.getContext('2d');
		if (!ctx) return null;
		await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
		const url = canvas.toDataURL('image/jpeg', 0.72);
		return url.length > 900_000 ? null : url;
	} catch {
		return null;
	}
}

export async function extractDoc(blob: Blob, mimeType: string): Promise<string[][]> {
	if (!mimeType.includes('pdf')) return paginateText((await blob.text()).split(/\r?\n/));

	const pdf = await getPdf(blob);
	const pages: string[][] = [];
	for (let i = 1; i <= pdf.numPages; i++) {
		const page = await pdf.getPage(i);
		const content = await page.getTextContent();
		// agrupa itens por Y (mesma linha) e ordena de cima (Y maior) para baixo
		const byY = new Map<number, { x: number; s: string }[]>();
		for (const it of content.items) {
			if (!('str' in it) || !it.str.trim()) continue;
			const y = Math.round(it.transform[5]);
			const arr = byY.get(y) ?? [];
			arr.push({ x: it.transform[4], s: it.str });
			byY.set(y, arr);
		}
		const lines = [...byY.entries()]
			.sort((a, b) => b[0] - a[0])
			.map(([, items]) =>
				items
					.sort((a, b) => a.x - b.x)
					.map((t) => t.s)
					.join(' ')
					.replace(/\s+/g, ' ')
					.trim()
			)
			.filter(Boolean);
		pages.push(lines);
	}
	return pages;
}
