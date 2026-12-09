<script lang="ts">
	import type { Book } from '#lib/types';

	let { book }: { book: Book } = $props();

	// capa determinística: hash do título → matiz dentro da família azul/índigo
	const cover = $derived.by(() => {
		const hash = [...book.title].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
		const h1 = 208 + (hash % 52); // 208–260 (azul → índigo)
		const h2 = (h1 + 26) % 360;
		return (
			`radial-gradient(circle at 28% 22%, rgba(255,255,255,0.35), transparent 60%),` +
			`linear-gradient(135deg, hsl(${h1} 68% 60%), hsl(${h2} 62% 44%))`
		);
	});
	const initial = $derived(book.title.match(/\p{L}|\p{N}/u)?.[0].toUpperCase() ?? '?');
</script>

<a class="card" href={`/reader/${book.id}`}>
	<div class="cover" style="background:{cover}"><span>{initial}</span></div>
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
	.cover span {
		font-size: 2.75rem;
		font-weight: 800;
		color: #fff;
		opacity: 0.9;
		text-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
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
