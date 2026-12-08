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
		border: 1px solid #e5e5e5;
		border-radius: 10px;
		text-decoration: none;
		color: inherit;
	}
	.card:hover {
		border-color: #ff6b35;
	}
	.status {
		font-size: 0.8rem;
		text-transform: uppercase;
		opacity: 0.7;
	}
	.status-ready {
		color: #27ae60;
	}
	.status-error {
		color: #c0392b;
	}
</style>
