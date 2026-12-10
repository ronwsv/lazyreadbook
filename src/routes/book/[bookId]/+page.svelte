<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { getBook, getProgress, deleteBook } from '#lib/firebase/firestore';
	import { currentUser } from '#lib/stores/user';
	import { bookCover } from '#lib/cover';
	import { loadPrefs, savePrefs } from '#lib/prefs';
	import { listVoices } from '#lib/voices';
	import { KOKORO_VOICES } from '#lib/kokoro';
	import type { Book } from '#lib/types';

	let book = $state<Book | null>(null);
	let loading = $state(true);
	let started = $state(false); // já tem progresso salvo → "continuar"
	let confirmDel = $state(false);
	let deleting = $state(false);

	const uid = $derived($currentUser?.uid ?? '');

	// setup de narração (persistido por dispositivo; o player lê as mesmas prefs)
	const prefs = loadPrefs();
	let engine = $state<'webspeech' | 'kokoro'>(prefs.engine === 'kokoro' ? 'kokoro' : 'webspeech');
	let voiceURI = $state(prefs.voiceURI ?? '');
	let kokoroVoice = $state(prefs.kokoroVoice ?? 'af_heart');
	let voices = $state<SpeechSynthesisVoice[]>([]);

	$effect(() => {
		const load = () => {
			const list = listVoices();
			voices = list;
			if (list.length && !list.some((v) => v.voiceURI === voiceURI)) voiceURI = list[0].voiceURI;
		};
		load();
		speechSynthesis.addEventListener('voiceschanged', load);
		return () => speechSynthesis.removeEventListener('voiceschanged', load);
	});

	// salva sem apagar a velocidade (que o player gerencia)
	$effect(() => {
		savePrefs({ ...loadPrefs(), engine, voiceURI, kokoroVoice });
	});

	$effect(() => {
		const id = page.params.bookId;
		if (!id) return;
		loading = true;
		(async () => {
			try {
				book = await getBook(id);
				const prog = book && uid ? await getProgress(id, uid) : null;
				started = !!prog && (prog.wordIndex > 0 || prog.paragraphIndex > 0);
			} catch (e) {
				console.error(e);
			}
			loading = false;
		})();
	});

	const kind = $derived(book?.mimeType.includes('pdf') ? 'PDF' : 'TXT');
	const size = $derived.by(() => {
		const b = book?.fileSize ?? 0;
		return b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;
	});
	const added = $derived(book?.createdAt ? book.createdAt.toDate().toLocaleDateString('pt-BR') : '—');

	async function remove() {
		if (!book) return;
		deleting = true;
		try {
			await deleteBook(book.id);
			await goto('/');
		} catch (e) {
			console.error(e);
			deleting = false;
		}
	}
</script>

{#if loading}
	<p class="muted">Carregando…</p>
{:else if !book}
	<p>Livro não encontrado. <a href="/">Voltar à biblioteca</a></p>
{:else}
	<a class="back" href="/">← Biblioteca</a>

	<section class="details">
		<div class="cover" style="background:{bookCover(book.title)}">
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
				<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H5.5A1.5 1.5 0 0 1 4 18.5z" />
				<path d="M8 3v17" />
			</svg>
		</div>

		<div class="info">
			<h1>{book.title}</h1>
			<ul class="meta">
				<li>{kind}</li>
				<li>{size}</li>
				<li>Adicionado em {added}</li>
				<li class="status status-{book.status}">{book.status}</li>
			</ul>

			<div class="actions">
				<a class="primary" href={`/reader/${book.id}`}>
					{started ? '▶ Continuar de onde parou' : '▶ Começar a ouvir'}
				</a>
				{#if confirmDel}
					<button class="danger" onclick={remove} disabled={deleting}>
						{deleting ? 'Excluindo…' : 'Confirmar exclusão'}
					</button>
					<button class="ghost" onclick={() => (confirmDel = false)} disabled={deleting}>Cancelar</button>
				{:else}
					<button class="ghost" onclick={() => (confirmDel = true)}>Excluir</button>
				{/if}
			</div>

			<div class="setup">
				<strong>Voz e narração</strong>
				<label>
					Motor
					<select bind:value={engine}>
						<option value="webspeech">Navegador (rápido)</option>
						<option value="kokoro">Kokoro (inglês, voz natural)</option>
					</select>
				</label>
				{#if engine === 'kokoro'}
					<label>
						Voz
						<select bind:value={kokoroVoice}>
							{#each KOKORO_VOICES as v (v.id)}
								<option value={v.id}>{v.label}</option>
							{/each}
						</select>
					</label>
				{:else if voices.length > 1}
					<label>
						Voz
						<select bind:value={voiceURI}>
							{#each voices as v (v.voiceURI)}
								<option value={v.voiceURI}>{v.name} ({v.lang})</option>
							{/each}
						</select>
					</label>
				{/if}
			</div>

			<p class="note">
				A velocidade e a opção de pular cabeçalhos/rodapés ficam no player. A voz escolhida aqui
				vale para todos os livros deste dispositivo.
			</p>
		</div>
	</section>
{/if}

<style>
	.back {
		display: inline-block;
		margin-bottom: 1rem;
		text-decoration: none;
		font-size: 0.9rem;
	}
	.details {
		display: flex;
		gap: 1.5rem;
		flex-wrap: wrap;
		max-width: 48rem;
	}
	.cover {
		flex: 0 0 180px;
		height: 240px;
		border-radius: 12px;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 6px 16px rgba(59, 91, 219, 0.18);
	}
	.cover svg {
		width: 3.5rem;
		height: 3.5rem;
		color: #fff;
		opacity: 0.9;
		filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.18));
	}
	.info {
		flex: 1 1 260px;
	}
	.info h1 {
		margin: 0 0 0.75rem;
		font-size: 1.5rem;
	}
	.meta {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		padding: 0;
		margin: 0 0 1.5rem;
	}
	.meta li {
		background: var(--accent-soft);
		color: var(--text);
		border-radius: 999px;
		padding: 0.2rem 0.7rem;
		font-size: 0.8rem;
	}
	.status {
		text-transform: uppercase;
	}
	.status-ready {
		color: var(--good);
	}
	.status-error {
		color: var(--bad);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		align-items: center;
	}
	.primary {
		padding: 0.6rem 1.2rem;
		border-radius: 8px;
		background: var(--accent);
		color: #fff;
		text-decoration: none;
		font-weight: 600;
		transition: background 0.15s;
	}
	.primary:hover {
		background: var(--accent-hover);
	}
	.ghost,
	.danger {
		padding: 0.6rem 1rem;
		border-radius: 8px;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--text);
	}
	.ghost:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	.danger {
		border-color: var(--bad);
		color: #fff;
		background: var(--bad);
	}
	.setup {
		margin-top: 1.75rem;
		padding: 1rem 1.1rem;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 12px;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		max-width: 28rem;
	}
	.setup strong {
		font-size: 0.95rem;
	}
	.setup label {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		font-size: 0.9rem;
	}
	.setup select {
		max-width: 16rem;
		padding: 0.45rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 10px;
		background: var(--surface);
		color: var(--text);
		font-size: 0.9rem;
		cursor: pointer;
	}
	.setup select:focus {
		outline: none;
		border-color: var(--accent);
	}
	.note {
		margin-top: 1.5rem;
		font-size: 0.85rem;
		color: var(--muted);
		max-width: 32rem;
	}
	.muted {
		color: var(--muted);
	}
</style>
