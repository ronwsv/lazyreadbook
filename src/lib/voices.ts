/** Vozes do Web Speech filtradas (pt/en) e ordenadas: neural (Edge) e pt-BR primeiro. */
export function listVoices(): SpeechSynthesisVoice[] {
	const all = speechSynthesis.getVoices();
	const wanted = all.filter((v) => /^(pt|en)/i.test(v.lang));
	const list = wanted.length ? wanted : all;
	const rank = (v: SpeechSynthesisVoice) =>
		(/natural|online/i.test(v.name) ? 2 : 0) + (v.lang.toLowerCase().startsWith('pt') ? 1 : 0);
	return [...list].sort((a, b) => rank(b) - rank(a));
}
