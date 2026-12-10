<script lang="ts">
	import type { Book } from '#lib/types';
	import { coverArt } from '#lib/coverArt';

	let { book, pct = null }: { book: Book; pct?: number | null } = $props();
	const art = $derived(coverArt(book.title));
	const kind = $derived(book.mimeType.includes('pdf') ? 'PDF' : 'TXT');
</script>

<a class="card" href={`/book/${book.id}`}>
	<div class="cover"><img src={art} alt="" /></div>
	<span class="eyebrow">{kind}</span>
	<strong class="title">{book.title}</strong>
	<div class="foot">
		<span>{book.totalPages ? `${book.totalPages} pág.` : ''}</span>
		{#if pct !== null}
			<span class={pct >= 100 ? 'done' : 'pct'}>{pct >= 100 ? 'Concluído' : `${pct}%`}</span>
		{/if}
	</div>
</a>

<style>
	.card {
		display: flex;
		flex-direction: column;
		padding: 0.9rem;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 14px;
		text-decoration: none;
		color: inherit;
		box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
		transition:
			box-shadow 0.15s,
			border-color 0.15s,
			transform 0.15s;
	}
	.card:hover {
		border-color: var(--accent);
		box-shadow: 0 10px 24px rgba(59, 91, 219, 0.14);
		transform: translateY(-2px);
	}
	.cover {
		aspect-ratio: 3 / 4;
		border-radius: 8px;
		overflow: hidden;
		margin-bottom: 0.85rem;
		box-shadow: 0 8px 20px rgba(30, 42, 86, 0.14);
	}
	.cover img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.eyebrow {
		font-size: 0.72rem;
		color: var(--accent);
	}
	.title {
		margin: 0.15rem 0 0;
		font-size: 0.98rem;
		line-height: 1.25;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.foot {
		display: flex;
		justify-content: space-between;
		margin-top: 0.7rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.done {
		color: var(--good);
	}
</style>
