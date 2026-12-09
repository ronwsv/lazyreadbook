import type { KokoroTTS } from 'kokoro-js';

// kokoro-js só registra vozes em INGLÊS (VOICES tem 28, todas en); os .bin pt
// existem na pasta mas generate() os rejeita. Por isso o Kokoro aqui é inglês-only.
export const KOKORO_VOICES = [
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
			// shortcut: WASM q8, não WebGPU — a inferência WebGPU do Kokoro sai como
			// chiado/estática em vários GPUs; WASM é mais lento, mas gera voz correta.
			// Rever se a lib corrigir o backend WebGPU. q8 ~86 MB; fp32 soa melhor porém ~326 MB.
			return KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
				dtype: 'q8',
				device: 'wasm',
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
