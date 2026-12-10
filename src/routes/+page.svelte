<script lang="ts">
	import { currentUser } from '#lib/stores/user';
	import { listBooks, getProgress } from '#lib/firebase/firestore';
	import { coverArt } from '#lib/coverArt';
	import { importOpen } from '#lib/stores/ui';
	import FileUploader from '#lib/components/FileUploader.svelte';
	import BookCard from '#lib/components/BookCard.svelte';
	import type { Book } from '#lib/types';

	let books = $state<Book[]>([]);
	let loading = $state(true);
	let search = $state('');
	// livro lido mais recentemente (hero "continue"); pct null quando o total ainda não foi gravado
	let cont = $state<{ book: Book; pct: number | null } | null>(null);
	// % de progresso por livro, para o rodapé de cada card
	let pctById = $state<Record<string, number>>({});

	const filtered = $derived(
		search.trim()
			? books.filter((b) => b.title.toLowerCase().includes(search.trim().toLowerCase()))
			: books
	);

	$effect(() => {
		const user = $currentUser;
		if (!user) return;
		loading = true;
		listBooks(user.uid)
			.then(async (b) => {
				books = b;
				loading = false;
				// progresso de cada livro em paralelo; escolhe o mais recente com leitura iniciada
				const progs = await Promise.all(
					b.map((bk) =>
						getProgress(bk.id, user.uid)
							.then((p) => ({ bk, p }))
							.catch(() => ({ bk, p: null }))
					)
				);
				// % por livro (precisa do total gravado pelo leitor)
				const map: Record<string, number> = {};
				for (const { bk, p } of progs) {
					if (p && p.wordIndex > 0 && bk.totalWords)
						map[bk.id] = Math.min(100, Math.round(((p.wordIndex + 1) / bk.totalWords) * 100));
				}
				pctById = map;
				const read = progs
					.filter((x) => x.p && x.p.wordIndex > 0)
					.sort((a, z) => (z.p!.updatedAt?.toMillis() ?? 0) - (a.p!.updatedAt?.toMillis() ?? 0));
				if (read.length) {
					const { bk, p } = read[0];
					const pct = bk.totalWords
						? Math.min(100, Math.round(((p!.wordIndex + 1) / bk.totalWords) * 100))
						: null;
					cont = { book: bk, pct };
				} else {
					cont = null;
				}
			})
			.catch((e) => {
				console.error(e);
				loading = false;
			});
	});
</script>

<header class="shelf-head">
	<div>
		<h1>Sua estante</h1>
		<p class="sub">Seus livros, ouvidos do seu jeito.</p>
	</div>
	{#if books.length}
		<input class="search" type="search" placeholder="Buscar por título…" bind:value={search} />
	{/if}
</header>

{#if cont}
	<a class="hero" href={`/reader/${cont.book.id}`}>
		<div class="hero-cover"><img src={coverArt(cont.book.title)} alt="" /></div>
		<div class="hero-body">
			<span class="eyebrow">Continue de onde parou</span>
			<h2>{cont.book.title}</h2>
			{#if cont.pct !== null}
				<div class="bar"><div class="fill" style="width:{cont.pct}%"></div></div>
				<span class="pct">{cont.pct}% lido</span>
			{/if}
			<span class="cta">▶ Continuar</span>
		</div>
	</a>
{/if}

{#if $importOpen}
	<div class="import-panel">
		<FileUploader />
		<button class="cancel" onclick={() => importOpen.set(false)}>Cancelar</button>
	</div>
{/if}

{#if loading}
	<p class="empty">Carregando…</p>
{:else if books.length === 0}
	<p class="empty">Nenhum livro ainda. Envie seu primeiro PDF ou TXT acima.</p>
{:else}
	<h2 class="section">Todos os livros ({filtered.length})</h2>
	{#if filtered.length === 0}
		<p class="empty">Nenhum livro corresponde a “{search}”.</p>
	{:else}
		<div class="grid">
			{#each filtered as book (book.id)}
				<BookCard {book} pct={pctById[book.id] ?? null} />
			{/each}
		</div>
	{/if}
{/if}

<style>
	.shelf-head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
		flex-wrap: wrap;
		margin-bottom: 1.25rem;
	}
	.shelf-head h1 {
		margin: 0;
	}
	.sub {
		margin: 0.25rem 0 0;
		color: var(--muted);
	}
	.search {
		padding: 0.55rem 0.9rem;
		min-width: 240px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface);
		color: var(--text);
		font-size: 0.95rem;
	}
	.search:focus {
		outline: none;
		border-color: var(--accent);
	}
	.hero {
		display: flex;
		gap: 1.25rem;
		align-items: stretch;
		margin-bottom: 1.25rem;
		padding: 1rem;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 14px;
		box-shadow: 0 6px 20px rgba(59, 91, 219, 0.08);
		text-decoration: none;
		color: var(--text);
	}
	.hero:hover {
		border-color: var(--accent);
	}
	.hero-cover {
		flex: 0 0 96px;
		align-self: center;
		aspect-ratio: 3 / 4;
		border-radius: 10px;
		overflow: hidden;
		box-shadow: 0 6px 16px rgba(30, 42, 86, 0.16);
	}
	.hero-cover img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.hero-body {
		display: flex;
		flex-direction: column;
		min-width: 0;
		flex: 1;
	}
	.eyebrow {
		color: var(--accent);
		font-size: 0.75rem;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.hero-body h2 {
		margin: 0.25rem 0 0.75rem;
		font-size: 1.3rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.bar {
		height: 8px;
		border-radius: 999px;
		background: var(--accent-soft);
		overflow: hidden;
	}
	.fill {
		height: 100%;
		background: var(--accent);
	}
	.pct {
		margin-top: 0.35rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.cta {
		margin-top: auto;
		align-self: flex-start;
		padding: 0.5rem 1.1rem;
		border-radius: 8px;
		background: var(--accent);
		color: #fff;
		font-size: 0.9rem;
	}
	.import-panel {
		margin-bottom: 0.5rem;
	}
	.cancel {
		display: block;
		margin: 0.5rem auto 0;
		padding: 0.3rem 0.8rem;
		border: 0;
		background: transparent;
		color: var(--muted);
		font-size: 0.85rem;
		cursor: pointer;
	}
	.cancel:hover {
		color: var(--accent);
	}
	.section {
		margin: 1.75rem 0 1rem;
		font-size: 1.05rem;
		color: var(--muted);
	}
	.empty {
		color: var(--muted);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 1rem;
	}
</style>
