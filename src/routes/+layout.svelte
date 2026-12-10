<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { currentUser, authReady } from '#lib/stores/user';
	import { importOpen } from '#lib/stores/ui';
	import { logout } from '#lib/firebase/auth';

	let { children } = $props();

	// revela o uploader na home (vai pra home antes, se estiver em outra rota)
	function openImport() {
		importOpen.set(true);
		if (page.url.pathname !== '/') goto('/');
	}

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
	<a href="/" class="brand">
		<span class="logo" aria-hidden="true">
			<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="1.7">
				<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6a2 2 0 0 0-2 2z" />
				<path d="M4 19.5A1.5 1.5 0 0 1 5.5 18H20" />
			</svg>
		</span>
		<span class="brand-text">
			<strong>Lazy Book</strong>
			<small>Santuário de Leitura</small>
		</span>
	</a>

	{#if $currentUser}
		<nav class="tabs">
			<a href="/" class="tab" class:active={page.url.pathname === '/'}>Acervo</a>
			<a
				href="/leitura"
				class="tab"
				class:active={page.url.pathname.startsWith('/leitura') ||
					page.url.pathname.startsWith('/reader')}>Leitura Ativa</a
			>
			<a href="/vozes" class="tab" class:active={page.url.pathname.startsWith('/vozes')}>
				Vozes & Áudio
			</a>
		</nav>

		<div class="right">
			<button class="import" onclick={openImport}>
				<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
					<path d="M12 3v12m0 0 4-4m-4 4-4-4" />
					<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
				</svg>
				Importar Texto
			</button>
			<button class="signout" onclick={logout}>Sair</button>
		</div>
	{/if}
</header>

<main>
	{@render children()}
</main>

<style>
	header {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.75rem 1.5rem;
		background: var(--surface);
		border-bottom: 1px solid var(--border);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		text-decoration: none;
		color: var(--text);
	}
	.logo {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 11px;
		background: var(--accent);
	}
	.brand-text {
		display: flex;
		flex-direction: column;
		line-height: 1.15;
	}
	.brand-text strong {
		font-size: 1rem;
	}
	.brand-text small {
		font-size: 0.72rem;
		color: var(--muted);
	}
	/* nav central em pílulas */
	.tabs {
		margin: 0 auto;
		display: flex;
		gap: 0.15rem;
		padding: 0.25rem;
		background: var(--accent-soft);
		border-radius: 999px;
	}
	.tab {
		padding: 0.4rem 1rem;
		border-radius: 999px;
		font-size: 0.9rem;
		text-decoration: none;
		color: var(--muted);
		white-space: nowrap;
	}
	.tab.active {
		background: var(--surface);
		color: var(--text);
		font-weight: 600;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
	}
	.right {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.import {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.5rem 1rem;
		border: 0;
		border-radius: 999px;
		background: #1e2a56;
		color: #fff;
		text-decoration: none;
		font: inherit;
		font-size: 0.9rem;
		cursor: pointer;
	}
	.import:hover {
		background: #27356b;
	}
	.signout {
		padding: 0.4rem 0.8rem;
		border: 0;
		background: transparent;
		color: var(--muted);
		font-size: 0.85rem;
		cursor: pointer;
	}
	.signout:hover {
		color: var(--accent);
	}
	main {
		padding: 1.5rem;
		max-width: 1100px;
		margin: 0 auto;
	}
</style>
