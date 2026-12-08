<script lang="ts">
	import type { Book } from '#lib/types';
	import { getFile } from '#lib/files';
	import { extractText, buildChunks, type Chunk, type Word } from '#lib/extract';
	import { getProgress, saveProgress } from '#lib/firebase/firestore';
	import { currentUser } from '#lib/stores/user';

	let { book }: { book: Book } = $props();

	let loading = $state(true);
	let error = $state('');
	let chunks = $state<Chunk[]>([]);
	let segIndex = $state(0);
	let currentGlobal = $state(-1);
	let playing = $state(false);
	let rate = $state(1);
	let container = $state<HTMLElement>();

	const uid = $derived($currentUser?.uid ?? '');
	const totalWords = $derived(
		chunks.length ? chunks[chunks.length - 1].words.at(-1)!.global + 1 : 0
	);

	// reagrupa as frases no parágrafo de origem, só para exibição
	const paragraphs = $derived.by(() => {
		const g: { paraId: number; words: Word[] }[] = [];
		for (const c of chunks) {
			const last = g.at(-1);
			if (last && last.paraId === c.paraId) last.words.push(...c.words);
			else g.push({ paraId: c.paraId, words: [...c.words] });
		}
		return g;
	});

	// --- vozes (pt-BR quando houver) ---
	let voices = $state<SpeechSynthesisVoice[]>([]);
	let voiceURI = $state('');
	const voice = $derived(voices.find((v) => v.voiceURI === voiceURI) ?? null);

	function loadVoices() {
		const all = speechSynthesis.getVoices();
		const wanted = all.filter((v) => /^(pt|en)/i.test(v.lang));
		const list = wanted.length ? wanted : all;
		// ordena: neural (Edge "Natural"/"Online") primeiro, e pt-BR antes de inglês.
		const rank = (v: SpeechSynthesisVoice) =>
			(/natural|online/i.test(v.name) ? 2 : 0) + (v.lang.toLowerCase().startsWith('pt') ? 1 : 0);
		list.sort((a, b) => rank(b) - rank(a));
		voices = list;
		if (!voiceURI && voices[0]) voiceURI = voices[0].voiceURI;
	}

	$effect(() => {
		loadVoices();
		speechSynthesis.addEventListener('voiceschanged', loadVoices);
		return () => speechSynthesis.removeEventListener('voiceschanged', loadVoices);
	});

	// --- carrega o arquivo, extrai texto e retoma o progresso ---
	$effect(() => {
		let alive = true;
		loading = true;
		error = '';
		(async () => {
			try {
				const blob = await getFile(book.id);
				if (!blob) {
					error = 'Este arquivo não está neste dispositivo (foi enviado em outro).';
					loading = false;
					return;
				}
				const cs = buildChunks(await extractText(blob, book.mimeType));
				if (!alive) return;
				if (!cs.length) {
					error = 'Não foi possível extrair texto — o PDF pode ser digitalizado (imagem). OCR virá na Fase 2.';
					loading = false;
					return;
				}
				chunks = cs;
				const prog = uid ? await getProgress(book.id, uid) : null;
				if (alive && prog) {
					segIndex = Math.min(prog.paragraphIndex, cs.length - 1);
					currentGlobal = prog.wordIndex;
				}
				loading = false;
			} catch (e) {
				console.error(e);
				if (alive) {
					error = 'Falha ao abrir o arquivo.';
					loading = false;
				}
			}
		})();
		return () => {
			alive = false;
			speechSynthesis.cancel();
		};
	});

	// rola a palavra corrente para o centro
	$effect(() => {
		currentGlobal;
		container?.querySelector('.cur')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	});

	// --- narração ---
	// token invalida o onend de utterances canceladas (cancel também dispara onend).
	let token = 0;

	function speakCurrent() {
		if (segIndex >= chunks.length) {
			playing = false;
			return;
		}
		const myToken = ++token;
		const seg = chunks[segIndex];
		const u = new SpeechSynthesisUtterance(seg.text);
		u.lang = voice?.lang ?? 'pt-BR';
		u.rate = rate;
		if (voice) u.voice = voice;
		u.onboundary = (e) => {
			if (e.name && e.name !== 'word') return;
			let g = seg.firstGlobal;
			for (const w of seg.words) {
				if (w.start <= e.charIndex) g = w.global;
				else break;
			}
			currentGlobal = g;
		};
		u.onend = () => {
			if (myToken !== token) return; // foi cancelada
			if (uid) saveProgress(book.id, uid, currentGlobal, segIndex).catch(() => {});
			segIndex++;
			if (playing) speakCurrent();
		};
		speechSynthesis.speak(u);
	}

	function play() {
		if (!chunks.length) return;
		if (segIndex >= chunks.length) {
			segIndex = 0;
			currentGlobal = -1;
		}
		playing = true;
		if (speechSynthesis.paused && speechSynthesis.speaking) speechSynthesis.resume();
		else speakCurrent();
	}

	function pause() {
		playing = false;
		speechSynthesis.pause();
	}

	function stop() {
		token++;
		playing = false;
		speechSynthesis.cancel();
		segIndex = 0;
		currentGlobal = -1;
		if (uid) saveProgress(book.id, uid, 0, 0).catch(() => {});
	}
</script>

<article class="reader">
	<header>
		<h1>{book.title}</h1>
		<div class="controls">
			{#if playing}
				<button onclick={pause}>⏸ Pausar</button>
			{:else}
				<button onclick={play} disabled={loading || !!error}>▶ Ler</button>
			{/if}
			<button onclick={stop} disabled={loading || !!error}>⏹ Parar</button>

			<label>
				Velocidade {rate.toFixed(1)}×
				<input type="range" min="0.5" max="2" step="0.1" bind:value={rate} />
			</label>

			{#if voices.length > 1}
				<label>
					Voz
					<select bind:value={voiceURI}>
						{#each voices as v (v.voiceURI)}
							<option value={v.voiceURI}>{v.name} ({v.lang})</option>
						{/each}
					</select>
				</label>
			{/if}

			{#if totalWords}
				<span class="pos">{Math.max(0, currentGlobal + 1)} / {totalWords}</span>
			{/if}
		</div>
	</header>

	{#if loading}
		<p class="muted">Extraindo texto…</p>
	{:else if error}
		<p class="error">{error}</p>
	{:else}
		<div class="text" bind:this={container}>
			{#each paragraphs as p (p.paraId)}
				<p>
					{#each p.words as w (w.global)}<span class:cur={w.global === currentGlobal}
							>{w.text}</span
						>{' '}{/each}
				</p>
			{/each}
		</div>
	{/if}
</article>

<style>
	.reader {
		max-width: 44rem;
		margin: 0 auto;
	}
	header {
		position: sticky;
		top: 0;
		background: var(--bg, #fff);
		padding: 0.5rem 0 1rem;
		border-bottom: 1px solid #eee;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
	}
	.controls button {
		padding: 0.4rem 0.9rem;
		border: 0;
		border-radius: 6px;
		background: #ff6b35;
		color: #fff;
		cursor: pointer;
	}
	.controls button:disabled {
		opacity: 0.5;
		cursor: default;
	}
	label {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.85rem;
	}
	.pos {
		font-variant-numeric: tabular-nums;
		opacity: 0.6;
		font-size: 0.85rem;
	}
	.text {
		font-size: 1.25rem;
		line-height: 2;
		padding: 1.5rem 0 4rem;
	}
	.text p {
		margin: 0 0 1.2rem;
	}
	.cur {
		background: #ffe08a;
		border-radius: 3px;
		box-shadow: 0 0 0 2px #ffe08a;
	}
	.muted {
		opacity: 0.6;
	}
	.error {
		color: #c0392b;
	}
</style>
