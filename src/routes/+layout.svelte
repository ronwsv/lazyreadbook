<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { currentUser, authReady } from '#lib/stores/user';
	import { logout } from '#lib/firebase/auth';

	let { children } = $props();

	// Guarda de rota: sem usuário autenticado, manda para /login (exceto na própria /login).
	$effect(() => {
		if ($authReady && !$currentUser && page.url.pathname !== '/login') {
			goto('/login');
		}
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<header>
	<a href="/" class="brand">Lazy - Book</a>
	{#if $currentUser}
		<button onclick={logout}>Sair</button>
	{/if}
</header>

<main>
	{@render children()}
</main>

<style>
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 1rem 1.5rem;
		background: var(--surface);
		border-bottom: 1px solid var(--border);
	}
	.brand {
		font-weight: 700;
		text-decoration: none;
		color: var(--accent);
	}
	header button {
		padding: 0.4rem 0.9rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface);
		color: var(--text);
	}
	header button:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	main {
		padding: 1.5rem;
		max-width: 1100px;
		margin: 0 auto;
	}
</style>
