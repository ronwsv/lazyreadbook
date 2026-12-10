// Cliente do servidor TTS (Kokoro no servidor): voz natural pt-BR + sotaques.
// A URL vem de VITE_TTS_URL; vazia = recurso desativado (o motor nem aparece no app).
const BASE = (import.meta.env.VITE_TTS_URL ?? '').replace(/\/$/, '');

export function serverTtsEnabled(): boolean {
	return !!BASE;
}

// Catálogo exibido no seletor. Mantido em sincronia com server/tts_core.py (VOICES).
export const SERVER_VOICES = [
	{ id: 'pf_dora', label: 'Português BR — Dora (F)' },
	{ id: 'pm_alex', label: 'Português BR — Alex (M)' },
	{ id: 'af_heart', label: 'English US — Heart (F)' },
	{ id: 'am_michael', label: 'English US — Michael (M)' },
	{ id: 'bf_emma', label: 'English UK — Emma (F)' },
	{ id: 'em_alex', label: 'Español — Alex (M)' },
	{ id: 'ff_siwis', label: 'Français — Siwis (F)' },
	{ id: 'if_sara', label: 'Italiano — Sara (F)' }
] as const;

function audioDuration(url: string): Promise<number> {
	return new Promise((resolve, reject) => {
		const a = new Audio();
		a.preload = 'metadata';
		a.onloadedmetadata = () => resolve(isFinite(a.duration) ? a.duration : 0);
		a.onerror = () => reject(new Error('metadados de áudio'));
		a.src = url;
	});
}

/** Gera o áudio de um trecho no servidor. Retorna URL do blob WAV e a duração em segundos. */
export async function synthesizeRemote(
	text: string,
	voice: string,
	speed: number,
	getToken?: () => Promise<string | undefined>
): Promise<{ url: string; duration: number }> {
	const headers: Record<string, string> = { 'Content-Type': 'application/json' };
	const tok = await getToken?.();
	if (tok) headers.Authorization = `Bearer ${tok}`;
	const res = await fetch(`${BASE}/tts`, {
		method: 'POST',
		headers,
		body: JSON.stringify({ text, voice, speed })
	});
	if (!res.ok) throw new Error(`servidor TTS ${res.status}`);
	const url = URL.createObjectURL(await res.blob());
	return { url, duration: await audioDuration(url) };
}
