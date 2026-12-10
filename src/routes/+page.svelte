<script lang="ts">
	import { currentUser } from '#lib/stores/user';
	import { listBooks } from '#lib/firebase/firestore';
	import FileUploader from '#lib/components/FileUploader.svelte';
	import BookCard from '#lib/components/BookCard.svelte';
	import type { Book } from '#lib/types';

	let books = $state<Book[]>([]);
	let loading = $state(true);
	let search = $state('');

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
			.then((b) => {
				books = b;
				loading = false;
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

<FileUploader />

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
				<BookCard {book} />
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
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 1rem;
	}
</style>
