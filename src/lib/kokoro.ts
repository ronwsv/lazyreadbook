import type { KokoroTTS } from 'kokoro-js';

// Vozes curadas (pt-BR primeiro). IDs conferidos em node_modules/kokoro-js/voices.
export const KOKORO_VOICES = [
	{ id: 'pf_dora', label: 'Dora — PT-BR (F)' },
	{ id: 'pm_alex', label: 'Alex — PT-BR (M)' },
	{ id: 'pm_santa', label: 'Santa — PT-BR (M)' },
	{ id: 'af_heart', label: 'Heart — EN-US (F)' },
	{ id: 'am_michael', label: 'Michael — EN-US (M)' },
	{ id: 'bf_emma', label: 'Emma — EN-GB (F)' }
] as const;

let ttsPromise: Promise<KokoroTTS> | null = null;

/** Carrega o modelo uma vez (lazy). onProgress recebe 0..1 do download. WebGPU quando houver. */
export function loadKokoro(onProgress?: (p: number) => void): Promise<KokoroTTS> {
	if (!ttsPromise) {
		ttsPromise = (async () => {
			const { KokoroTTS } = await import('kokoro-js');
			const webgpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
			return KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
				dtype: webgpu ? 'fp32' : 'q8', // q8 é menor/mais rápido no WASM
				device: webgpu ? 'webgpu' : 'wasm',
				progress_callback: (p: { status: string; progress?: number }) => {
					if (onProgress && p.progress != null) onProgress(p.progress / 100);
				}
			});
		})();
	}
	return ttsPromise;
}

/** Gera o áudio de um trecho. Retorna URL do blob WAV e a duração em segundos. */
export async function synthesize(
	tts: KokoroTTS,
	text: string,
	voice: string,
	speed: number
): Promise<{ url: string; duration: number }> {
	// voice é um dos KOKORO_VOICES.id; o cast evita reescrever o union gigante da lib.
	const raw = await tts.generate(text, {
		voice: voice as NonNullable<Parameters<KokoroTTS['generate']>[1]>['voice'],
		speed
	});
	return { url: URL.createObjectURL(raw.toBlob()), duration: raw.audio.length / raw.sampling_rate };
}

/**
 * Tempo de início (s) de cada palavra dentro do áudio da frase, estimado
 * proporcionalmente ao nº de caracteres (kokoro-js não expõe timestamps reais).
 * shortcut: estimativa por tamanho, trocar por timestamps do modelo se a lib passar a expô-los.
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
