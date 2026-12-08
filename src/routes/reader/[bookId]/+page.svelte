<script lang="ts">
	import { page } from '$app/state';
	import { getBook } from '#lib/firebase/firestore';
	import Reader from '#lib/components/Reader.svelte';
	import type { Book } from '#lib/types';

	let book = $state<Book | null>(null);
	let loading = $state(true);

	$effect(() => {
		const id = page.params.bookId;
		if (!id) return;
		loading = true;
		getBook(id)
			.then((b) => {
				book = b;
				loading = false;
			})
			.catch((e) => {
				console.error(e);
				loading = false;
			});
	});
</script>

{#if loading}
	<p>Carregando…</p>
{:else if book}
	<Reader {book} />
{:else}
	<p>Livro não encontrado.</p>
{/if}
