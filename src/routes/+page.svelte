<script lang="ts">
	import { currentUser } from '#lib/stores/user';
	import { listBooks } from '#lib/firebase/firestore';
	import FileUploader from '#lib/components/FileUploader.svelte';
	import BookCard from '#lib/components/BookCard.svelte';
	import type { Book } from '#lib/types';

	let books = $state<Book[]>([]);
	let loading = $state(true);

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

<h1>Minha biblioteca</h1>

<FileUploader />

{#if loading}
	<p>Carregando…</p>
{:else if books.length === 0}
	<p>Nenhum livro ainda. Envie seu primeiro PDF ou TXT acima.</p>
{:else}
	<div class="grid">
		{#each books as book (book.id)}
			<BookCard {book} />
		{/each}
	</div>
{/if}

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 1rem;
		margin-top: 1.5rem;
	}
</style>
