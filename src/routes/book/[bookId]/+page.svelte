<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { getBook, getProgress, deleteBook } from '#lib/firebase/firestore';
	import { currentUser } from '#lib/stores/user';
	import { coverArt } from '#lib/coverArt';
	import VoiceSetup from '#lib/components/VoiceSetup.svelte';
	import type { Book } from '#lib/types';

	let book = $state<Book | null>(null);
	let loading = $state(true);
	let started = $state(false); // já tem progresso salvo → "continuar"
	let confirmDel = $state(false);
	let deleting = $state(false);

	const uid = $derived($currentUser?.uid ?? '');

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
		<div class="cover"><img src={coverArt(book.title)} alt="" /></div>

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

			<div class="setup-wrap"><VoiceSetup /></div>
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
		aspect-ratio: 3 / 4;
		border-radius: 12px;
		overflow: hidden;
		box-shadow: 0 6px 16px rgba(30, 42, 86, 0.18);
	}
	.cover img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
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
	.setup-wrap {
		margin-top: 1.75rem;
	}
	.muted {
		color: var(--muted);
	}
</style>
