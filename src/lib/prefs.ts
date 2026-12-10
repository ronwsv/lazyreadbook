// Preferências de narração, por dispositivo (voiceURI só existe no aparelho que
// tem aquela voz, então localStorage é o lugar certo — não sincroniza entre aparelhos).
const KEY = 'lazybook:prefs';

export type Prefs = {
	engine?: string;
	voiceURI?: string;
	kokoroVoice?: string;
	serverVoice?: string;
	rate?: number;
};

export function loadPrefs(): Prefs {
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? '{}');
	} catch {
		return {};
	}
}

export function savePrefs(p: Prefs): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(p));
	} catch {
		// localStorage indisponível (modo privado/cota) — preferência só vale na sessão
	}
}
