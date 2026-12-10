// Capa abstrata determinística em tons claros de azul, a partir do título.
// Devolve um data URI de SVG, usável em background-image ou <img src>.
function hash(s: string): number {
	return [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
}

export function coverArt(title: string): string {
	const h = hash(title);
	const hue = 212 + (h % 28);
	const c1 = `hsl(${hue} 52% 56%)`;
	const c2 = `hsl(${hue} 44% 70%)`;
	const c3 = `hsl(${hue} 38% 84%)`;
	const bg = `hsl(${hue} 30% 96%)`;

	let art: string;
	switch (h % 4) {
		case 0: // ondas
			art =
				`<path d="M0 230 C 80 190 150 270 300 215 L300 400 L0 400Z" fill="${c3}"/>` +
				`<path d="M0 265 C 90 230 170 300 300 250 L300 400 L0 400Z" fill="${c2}"/>` +
				`<path d="M0 300 C 100 270 180 330 300 295 L300 400 L0 400Z" fill="${c1}"/>`;
			break;
		case 1: // círculos concêntricos
			art = Array.from(
				{ length: 6 },
				(_, i) =>
					`<circle cx="150" cy="200" r="${28 + i * 27}" fill="none" stroke="${i % 2 ? c1 : c2}" stroke-width="2"/>`
			).join('');
			break;
		case 2: // barras (blueprint)
			art = Array.from(
				{ length: 7 },
				(_, i) =>
					`<rect x="${28 + i * 36}" y="${120 + (i % 3) * 22}" width="20" height="${180 - (i % 3) * 32}" fill="${i % 2 ? c1 : c2}" opacity="0.85"/>`
			).join('');
			break;
		default: // blocos geométricos
			art =
				`<circle cx="118" cy="172" r="68" fill="${c1}"/>` +
				`<rect x="140" y="150" width="108" height="108" fill="${c2}" opacity="0.85"/>` +
				`<path d="M150 258 L250 258 L200 168Z" fill="${c3}"/>`;
	}

	const svg =
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400">` +
		`<rect width="300" height="400" fill="${bg}"/>${art}</svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Capa a exibir: a real (1ª pág. do PDF) se houver, senão a arte gerada do título. */
export function bookCover(book: { title: string; coverImage?: string }): string {
	return book.coverImage || coverArt(book.title);
}
