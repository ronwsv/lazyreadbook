/**
 * Tempo de início (s) de cada palavra dentro do áudio da frase, estimado
 * proporcionalmente ao nº de caracteres (o TTS não expõe timestamps reais).
 * shortcut: estimativa por tamanho, trocar por timestamps do modelo se o servidor passar a expô-los.
 */
export function wordBounds(
	words: { text: string; global: number }[],
	duration: number
): { g: number; start: number }[] {
	const total = words.reduce((s, w) => s + w.text.length, 0) || 1;
	let acc = 0;
	return words.map((w) => {
		const start = (acc / total) * duration;
		acc += w.text.length;
		return { g: w.global, start };
	});
}
