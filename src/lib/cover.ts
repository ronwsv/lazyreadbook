/** Capa determinística de um livro: gradiente azul/índigo derivado do título. */
export function bookCover(title: string): string {
	const hash = [...title].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
	const h1 = 208 + (hash % 52); // 208–260 (azul → índigo)
	const h2 = (h1 + 26) % 360;
	return (
		`radial-gradient(circle at 28% 22%, rgba(255,255,255,0.35), transparent 60%),` +
		`linear-gradient(135deg, hsl(${h1} 68% 60%), hsl(${h2} 62% 44%))`
	);
}
