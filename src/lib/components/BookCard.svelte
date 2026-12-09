<script lang="ts">
	import type { Book } from '#lib/types';

	let { book }: { book: Book } = $props();
</script>

<a class="card" href={`/reader/${book.id}`}>
	<strong>{book.title}</strong>
	<span class="status status-{book.status}">{book.status}</span>
</a>

<style>
	.card {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding: 1rem;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 12px;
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
