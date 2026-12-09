<script lang="ts">
	import type { Book } from '#lib/types';
	import { bookCover } from '#lib/cover';

	let { book }: { book: Book } = $props();
	const cover = $derived(bookCover(book.title));
</script>

<a class="card" href={`/book/${book.id}`}>
	<div class="cover" style="background:{cover}">
		<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
			<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H5.5A1.5 1.5 0 0 1 4 18.5z" />
			<path d="M8 3v17" />
		</svg>
	</div>
	<div class="meta">
		<strong>{book.title}</strong>
		<span class="status status-{book.status}">{book.status}</span>
	</div>
</a>

<style>
	.card {
		display: flex;
		flex-direction: column;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 12px;
		overflow: hidden;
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
		box-shadow: 0 6px 16px rgba(59, 91, 219, 0.12);
		transform: translateY(-2px);
	}
	.cover {
		height: 130px;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.cover svg {
		width: 3rem;
		height: 3rem;
		color: #fff;
		opacity: 0.9;
		filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.18));
	}
	.meta {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		padding: 0.85rem 1rem 1rem;
	}
	.status {
		font-size: 0.8rem;
		text-transform: uppercase;
		opacity: 0.7;
	}
	.status-ready {
		color: var(--good);
	}
	.status-error {
		color: var(--bad);
	}
</style>
