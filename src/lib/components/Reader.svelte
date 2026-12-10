<script lang="ts">
	import type { Book } from '#lib/types';
	import { getFile } from '#lib/files';
	import {
		extractDoc,
		findRepeatedEdges,
		suggestSkipPages,
		lineKey,
		buildChunks,
		type Chunk,
		type Word,
		type Repeated,
		type SkipSuggestion
	} from '#lib/extract';
	import {
		getProgress,
		saveProgress,
		saveHeaders,
		saveSkipPages,
		saveExtractMeta
	} from '#lib/firebase/firestore';
	import { currentUser } from '#lib/stores/user';
	import { wordBounds } from '#lib/audio';
	import { synthesizeRemote } from '#lib/ttsServer';
	import { loadPrefs, savePrefs } from '#lib/prefs';
	import { listVoices } from '#lib/voices';

	let { book }: { book: Book } = $props();

	const prefs = loadPrefs();

	let loading = $state(true);
	let error = $state('');
	let chunks = $state<Chunk[]>([]);
	// páginas de linhas + cabeçalhos/rodapés repetidos; skip[key]=true → pula na leitura
	let pages = $state<string[][]>([]);
	let candidates = $state<Repeated[]>([]);
	let skip = $state<Record<string, boolean>>({});
	// páginas inteiras a pular: sugestões da heurística + o que o usuário marcar
	let suggestions = $state<SkipSuggestion[]>([]);
	let skipPage = $state<Record<number, boolean>>({});
	let segIndex = $state(0);
	let currentGlobal = $state(-1);
	let viewPage = $state(0); // página do documento exibida (0-based)
	let playing = $state(false);
	let rate = $state(prefs.rate ?? 1);
	let container = $state<HTMLElement>();

	// motor: Web Speech (padrão) ou servidor (voz natural pt-BR + sotaques)
	let engine = $state<'webspeech' | 'server'>(prefs.engine === 'server' ? 'server' : 'webspeech');
	let serverVoice = $state(prefs.serverVoice ?? 'pf_dora');
	// gera o áudio de um trecho conforme o motor ativo (buffer/grifo são comuns)
	let gen: ((text: string) => Promise<{ url: string; duration: number }>) | null = null;
	let audioEl: HTMLAudioElement | null = null;
	let curBounds: { g: number; start: number }[] = [];
	// buffer de áudio pré-gerado, algumas frases à frente: uma frase longa cobre a
	// geração de várias curtas, então não há silêncio entre frases (tira as paradas)
	const AUDIO_LOOKAHEAD = 3;
	let genBuf: { idx: number; p: Promise<{ url: string; duration: number }> }[] = [];
	let rafId = 0;

	const uid = $derived($currentUser?.uid ?? '');
	const totalWords = $derived(
		chunks.length ? chunks[chunks.length - 1].words.at(-1)!.global + 1 : 0
	);

	// reagrupa as frases no parágrafo de origem, só para exibição
	const paragraphs = $derived.by(() => {
		const g: { paraId: number; page: number; words: Word[] }[] = [];
		for (const c of chunks) {
			const last = g.at(-1);
			if (last && last.paraId === c.paraId) last.words.push(...c.words);
			else g.push({ paraId: c.paraId, page: c.page ?? 0, words: [...c.words] });
		}
		return g;
	});

	// paginação: mostra só a página atual (livros grandes não travam o DOM)
	const pageCount = $derived(pages.length);
	const visibleParagraphs = $derived(paragraphs.filter((p) => p.page === viewPage));
	// página sendo narrada; vira a página exibida quando a narração cruza de página
	const narratedPage = $derived(playing && chunks[segIndex] ? chunks[segIndex].page ?? 0 : null);
	$effect(() => {
		if (narratedPage !== null) viewPage = narratedPage;
	});
	function goPage(d: number) {
		viewPage = Math.max(0, Math.min(pageCount - 1, viewPage + d));
	}

	// --- vozes (pt-BR quando houver) ---
	let voices = $state<SpeechSynthesisVoice[]>([]);
	let voiceURI = $state(prefs.voiceURI ?? '');
	const voice = $derived(voices.find((v) => v.voiceURI === voiceURI) ?? null);

	function loadVoices() {
		const list = listVoices();
		voices = list;
		// se a voz salva/atual não existe neste dispositivo, usa a primeira disponível.
		// lê o local `list`, não o estado `voices` (evita o effect reler o que escreve → loop)
		if (list.length && !list.some((v) => v.voiceURI === voiceURI)) voiceURI = list[0].voiceURI;
	}

	$effect(() => {
		loadVoices();
		speechSynthesis.addEventListener('voiceschanged', loadVoices);
		return () => speechSynthesis.removeEventListener('voiceschanged', loadVoices);
	});

	// persiste as preferências de narração (por dispositivo) a cada mudança
	$effect(() => {
		savePrefs({ engine, voiceURI, serverVoice, rate });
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
				const ps = await extractDoc(blob, book.mimeType);
				if (!alive) return;
				pages = ps;
				// cabeçalho/rodapé só faz sentido em PDF; em TXT as páginas são fatias nossas
				candidates = book.mimeType.includes('pdf') ? findRepeatedEdges(ps) : [];
				// honra a escolha salva; se nunca escolheu (undefined), pula todos por padrão
				const saved = book.skipHeaders;
				skip = Object.fromEntries(
					candidates.map((c) => [c.key, saved ? saved.includes(c.key) : true])
				);
				// páginas a pular: sugestões da heurística (só PDF); se o usuário já escolheu,
				// honra a escolha salva, senão pré-marca as sugeridas
				suggestions = book.mimeType.includes('pdf') ? suggestSkipPages(ps) : [];
				const savedPages = book.skipPages;
				skipPage = {};
				if (savedPages) for (const p of savedPages) skipPage[p] = true;
				else for (const s of suggestions) skipPage[s.page] = true;
				rebuild();
				if (!chunks.length) {
					error = 'Não foi possível extrair texto — o PDF pode ser digitalizado (imagem). OCR virá na Fase 2.';
					loading = false;
					return;
				}
				// grava total de palavras (% na home) e de páginas (card) no livro, se mudou
				const tw = chunks.length ? chunks[chunks.length - 1].words.at(-1)!.global + 1 : 0;
				if (tw && (book.totalWords !== tw || book.totalPages !== pages.length))
					saveExtractMeta(book.id, tw, pages.length).catch(() => {});
				const prog = uid ? await getProgress(book.id, uid) : null;
				if (alive && prog) {
					segIndex = Math.min(prog.paragraphIndex, chunks.length - 1);
					currentGlobal = prog.wordIndex;
				}
				viewPage = chunks[segIndex]?.page ?? 0;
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
			token++;
			speechSynthesis.cancel();
			audioStop();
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

	// Fluidez: mantém algumas frases já na fila do speechSynthesis, que as toca
	// back-to-back sem gap. Frases curtas (evitam o corte do Chrome) + sem silêncio.
	const LOOKAHEAD = 2; // frases enfileiradas à frente da que toca
	let queuedTo = -1; // último índice já enfileirado

	function enqueue(j: number, myToken: number) {
		const seg = chunks[j];
		const u = new SpeechSynthesisUtterance(seg.text);
		u.lang = voice?.lang ?? 'pt-BR';
		u.rate = rate;
		if (voice) u.voice = voice;
		u.onstart = () => {
			if (myToken === token) segIndex = j; // a que está tocando (move a página exibida)
		};
		u.onboundary = (e) => {
			if (myToken !== token || (e.name && e.name !== 'word')) return;
			let g = seg.firstGlobal;
			for (const w of seg.words) {
				if (w.start <= e.charIndex) g = w.global;
				else break;
			}
			currentGlobal = g;
		};
		u.onend = () => {
			if (myToken !== token) return; // fila cancelada
			if (uid) saveProgress(book.id, uid, currentGlobal, j).catch(() => {});
			if (!playing) return;
			if (queuedTo + 1 < chunks.length) enqueue(++queuedTo, myToken); // reabastece a fila
			else if (j === chunks.length - 1) playing = false; // fim do livro
		};
		speechSynthesis.speak(u);
	}

	function speakCurrent() {
		if (segIndex >= chunks.length) {
			playing = false;
			return;
		}
		const myToken = ++token;
		queuedTo = segIndex - 1;
		const upto = Math.min(chunks.length - 1, segIndex + LOOKAHEAD);
		while (queuedTo < upto) enqueue(++queuedTo, myToken);
	}

	function play() {
		if (!chunks.length) return;
		if (segIndex >= chunks.length) {
			segIndex = 0;
			currentGlobal = -1;
		}
		playing = true;
		if (engine !== 'webspeech') audioResumeOrStart();
		else if (speechSynthesis.paused && speechSynthesis.speaking) speechSynthesis.resume();
		else speakCurrent();
	}

	function pause() {
		playing = false;
		if (engine !== 'webspeech') {
			audioEl?.pause();
			cancelAnimationFrame(rafId);
		} else {
			speechSynthesis.pause();
		}
	}

	function stop() {
		token++;
		playing = false;
		speechSynthesis.cancel();
		audioStop();
		segIndex = 0;
		currentGlobal = -1;
		viewPage = 0;
		if (uid) saveProgress(book.id, uid, 0, 0).catch(() => {});
	}

	// (re)monta os chunks por página (pulando linhas marcadas em skip), numerando
	// palavra/parágrafo continuamente e marcando a página de cada chunk — para o
	// display mostrar uma página por vez e seguir a narração.
	function rebuild() {
		const out: Chunk[] = [];
		let g = 0;
		let pid = 0;
		pages.forEach((lines, page) => {
			if (skipPage[page]) return; // página pulada: sem chunks (a narração passa por cima)
			const text = lines.filter((l) => !skip[lineKey(l)]).join('\n');
			const pc = buildChunks(text);
			for (const c of pc) {
				for (const w of c.words) w.global = g++;
				out.push({ ...c, firstGlobal: c.words[0].global, paraId: pid + c.paraId, page });
			}
			if (pc.length) pid += pc[pc.length - 1].paraId + 1;
		});
		chunks = out;
	}

	// usuário marcou/desmarcou um cabeçalho: os índices mudam, então reinicia (sem zerar o progresso salvo)
	function onHeadersChange() {
		token++;
		playing = false;
		speechSynthesis.cancel();
		audioStop();
		segIndex = 0;
		currentGlobal = -1;
		viewPage = 0;
		rebuild();
		// persiste a escolha no livro (vale entre sessões)
		saveHeaders(book.id, candidates.filter((c) => skip[c.key]).map((c) => c.key)).catch(() => {});
	}

	// páginas atualmente puladas (0-based, ordenadas), com o motivo sugerido quando houver
	const reasonOf = $derived(new Map(suggestions.map((s) => [s.page, s.reason])));
	const skippedPages = $derived(
		Object.keys(skipPage)
			.map(Number)
			.filter((p) => skipPage[p])
			.sort((a, b) => a - b)
	);

	// usuário marcou/desmarcou uma página inteira: reinicia (sem zerar o progresso) e persiste
	function onSkipPagesChange() {
		token++;
		playing = false;
		speechSynthesis.cancel();
		audioStop();
		segIndex = 0;
		currentGlobal = -1;
		rebuild();
		saveSkipPages(book.id, skippedPages).catch(() => {});
	}

	function toggleCurrentPage() {
		skipPage[viewPage] = !skipPage[viewPage];
		onSkipPagesChange();
	}

	// linhas do painel: sugestões + páginas marcadas à mão, para revisar/corrigir num lugar só
	const pageRows = $derived.by(() => {
		const set = new Set<number>([...suggestions.map((s) => s.page), ...skippedPages]);
		return [...set]
			.sort((a, b) => a - b)
			.map((page) => ({ page, reason: reasonOf.get(page) ?? 'Você marcou' }));
	});

	// --- motor por áudio gerado (servidor): buffer + grifo por duração ---
	function audioStop() {
		audioEl?.pause();
		audioEl = null;
		cancelAnimationFrame(rafId);
		for (const e of genBuf) e.p.then((r) => URL.revokeObjectURL(r.url)).catch(() => {});
		genBuf = [];
	}

	// mantém o buffer cheio, gerando as próximas frases à frente da que toca. Em
	// CADEIA (cada geração só começa quando a anterior termina): inferência em CPU
	// usa todos os núcleos, então gerar em paralelo causa contenção e fica mais lento
	// que o tempo real; serializado, cada clipe sai a ~1,6× e o buffer fica à frente.
	function fillBuf() {
		if (!gen) return;
		while (genBuf.length < AUDIO_LOOKAHEAD) {
			const idx = genBuf.length ? genBuf[genBuf.length - 1].idx + 1 : segIndex;
			if (idx >= chunks.length) break;
			const prev = genBuf.length ? genBuf[genBuf.length - 1].p : Promise.resolve(null);
			const g = gen;
			genBuf.push({ idx, p: prev.then(() => g(chunks[idx].text)) });
		}
	}

	function audioTick() {
		if (!audioEl) return;
		const t = audioEl.currentTime;
		let g = currentGlobal;
		for (const b of curBounds) {
			if (b.start <= t) g = b.g;
			else break;
		}
		currentGlobal = g;
		if (!audioEl.paused && !audioEl.ended) rafId = requestAnimationFrame(audioTick);
	}

	async function audioResumeOrStart() {
		// retoma a frase atual de onde pausou
		if (audioEl && audioEl.paused && !audioEl.ended && audioEl.currentTime > 0) {
			await audioEl.play();
			rafId = requestAnimationFrame(audioTick);
			return;
		}
		gen = (t) => synthesizeRemote(t, serverVoice, rate, async () => $currentUser?.getIdToken());
		playChunk();
	}

	async function playChunk() {
		if (!gen || segIndex >= chunks.length) {
			playing = false;
			return;
		}
		const myToken = ++token;
		const seg = chunks[segIndex];
		fillBuf();
		let url: string, duration: number;
		try {
			const entry = genBuf.find((e) => e.idx === segIndex);
			({ url, duration } = await (entry ? entry.p : gen(seg.text)));
		} catch (e) {
			console.error(e);
			error = 'Falha ao gerar o áudio no servidor.';
			playing = false;
			return;
		}
		if (myToken !== token) {
			URL.revokeObjectURL(url);
			return;
		}
		genBuf = genBuf.filter((e) => e.idx > segIndex); // consumidas saem do buffer
		fillBuf(); // repõe à frente enquanto esta toca

		curBounds = wordBounds(seg.words, duration);
		const el = new Audio(url);
		audioEl = el;
		el.onended = () => {
			URL.revokeObjectURL(url);
			if (myToken !== token) return;
			if (uid) saveProgress(book.id, uid, currentGlobal, segIndex).catch(() => {});
			segIndex++;
			if (playing) playChunk();
		};
		await el.play();
		rafId = requestAnimationFrame(audioTick);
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

			<span class="pos">🔊 {engine === 'server' ? serverVoice : (voice?.name ?? 'voz padrão')}</span>

			{#if totalWords}
				<span class="pos">{Math.max(0, currentGlobal + 1)} / {totalWords}</span>
			{/if}
		</div>
	</header>

	{#if !loading && !error && candidates.length}
		<details class="headers" open>
			<summary>
				{candidates.length} trecho(s) se repetem nas páginas — <strong>marcados são pulados</strong> na leitura
			</summary>
			{#each candidates as c (c.key)}
				<label class="hrow">
					<input type="checkbox" bind:checked={skip[c.key]} onchange={onHeadersChange} />
					<span class="hsample">{c.sample}</span>
					<span class="hmeta">{c.where} · {c.count} pág.</span>
				</label>
			{/each}
		</details>
	{/if}

	{#if !loading && !error && pageCount > 1 && pageRows.length}
		<details class="headers" open>
			<summary>
				{pageRows.length} página(s) sugeridas para pular — <strong>marcadas são puladas</strong> na leitura (use "Pular esta página" abaixo para outras)
			</summary>
			{#each pageRows as r (r.page)}
				<label class="hrow">
					<input type="checkbox" bind:checked={skipPage[r.page]} onchange={onSkipPagesChange} />
					<span class="hsample">Página {r.page + 1}</span>
					<span class="hmeta">{r.reason}</span>
				</label>
			{/each}
		</details>
	{/if}

	{#if loading}
		<p class="muted">Extraindo texto…</p>
	{:else if error}
		<p class="error">{error}</p>
	{:else}
		{#if skipPage[viewPage]}
			<p class="skipnote">Esta página está sendo <strong>pulada</strong> na leitura.</p>
			<div class="text skipped">
				{#each pages[viewPage] as l}<p>{l}</p>{/each}
				{#if !pages[viewPage]?.join('').trim()}<p class="muted">(sem texto nesta página)</p>{/if}
			</div>
		{:else}
			<div class="text" bind:this={container}>
				{#each visibleParagraphs as p (p.paraId)}
					<p>
						{#each p.words as w (w.global)}<span class:cur={w.global === currentGlobal}
								>{w.text}</span
							>{' '}{/each}
					</p>
				{/each}
				{#if !visibleParagraphs.length}
					<p class="muted">(sem texto nesta página)</p>
				{/if}
			</div>
		{/if}
		{#if pageCount > 1}
			<nav class="pager">
				<button class="pg" onclick={() => goPage(-1)} disabled={viewPage === 0}>
					<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
					Anterior
				</button>
				<span class="pos">Página {viewPage + 1} de {pageCount}</span>
				<button class="pg" onclick={() => goPage(1)} disabled={viewPage >= pageCount - 1}>
					Próxima
					<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6" /></svg>
				</button>
			</nav>
			<label class="skiptoggle">
				<input type="checkbox" checked={!!skipPage[viewPage]} onchange={toggleCurrentPage} />
				Pular esta página na leitura
			</label>
		{/if}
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
		border-bottom: 1px solid var(--border);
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
		background: var(--accent);
		color: #fff;
		cursor: pointer;
	}
	.controls button:hover:not(:disabled) {
		background: var(--accent-hover);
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
	.headers {
		margin: 1rem 0 0;
		padding: 0.6rem 0.9rem;
		background: var(--accent-soft);
		border: 1px solid var(--border);
		border-radius: 8px;
		font-size: 0.9rem;
	}
	.headers summary {
		cursor: pointer;
		opacity: 0.85;
	}
	.hrow {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		margin-top: 0.5rem;
		font-size: 0.9rem;
	}
	.hsample {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.hmeta {
		opacity: 0.55;
		font-size: 0.8rem;
		white-space: nowrap;
	}
	.skipnote {
		margin: 1rem 0 0;
		padding: 0.5rem 0.8rem;
		background: var(--accent-soft);
		border: 1px dashed var(--border);
		border-radius: 8px;
		font-size: 0.9rem;
	}
	.text.skipped {
		opacity: 0.5;
	}
	.skiptoggle {
		justify-content: center;
		margin: 0.5rem 0 0;
		color: var(--muted);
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
		background: var(--highlight);
		border-radius: 3px;
		box-shadow: 0 0 0 2px var(--highlight);
	}
	.pager {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 0 3rem;
	}
	.pg {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.6rem 1.1rem;
		border: 1px solid var(--border);
		border-radius: 12px;
		background: var(--surface);
		color: var(--text);
		font-size: 0.9rem;
		font-weight: 500;
		box-shadow: 0 1px 2px rgba(16, 24, 40, 0.05);
		cursor: pointer;
		transition:
			border-color 0.15s,
			color 0.15s,
			box-shadow 0.15s,
			transform 0.15s;
	}
	.pg:hover:not(:disabled) {
		border-color: var(--accent);
		color: var(--accent);
		box-shadow: 0 6px 16px rgba(59, 91, 219, 0.14);
		transform: translateY(-1px);
	}
	.pg:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.muted {
		opacity: 0.6;
	}
	.error {
		color: var(--bad);
	}
</style>
