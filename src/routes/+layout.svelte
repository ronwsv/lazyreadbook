<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { currentUser, authReady } from '#lib/stores/user';
	import { importOpen } from '#lib/stores/ui';

	let { children } = $props();

	// revela o uploader na home (vai pra home antes, se estiver em outra rota)
	function openImport() {
		importOpen.set(true);
		if (page.url.pathname !== '/') goto('/');
	}

	// contexto de livro: /book/[id] e /reader/[id] compartilham o param bookId
	const bookId = $derived(page.params.bookId ?? '');
	const inBook = $derived(page.url.pathname.startsWith('/book') && !!bookId);
	const inReader = $derived(page.url.pathname.startsWith('/reader') && !!bookId);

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
		</nav>

		<div class="right">
			<button class="import" onclick={openImport}>
	<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
					<path d="M12 3v12m0 0 4-4m-4 4-4-4" />
					<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
				</svg>
				<span class="label">Importar Texto</span>
			</button>
			<a href="/perfil" class="profile-link" class:active={page.url.pathname.startsWith('/perfil')} title="Minha conta">
				{#if $currentUser.photoURL}
					<img src={$currentUser.photoURL} alt="" referrerpolicy="no-referrer" />
				{:else}
					<span class="pfallback">{($currentUser.displayName || $currentUser.email || '?').charAt(0).toUpperCase()}</span>
				{/if}
			</a>
		</div>
	{/if}
</header>

{#if $currentUser && (inBook || inReader)}
	<div class="context">
		<a href="/" class="crumb">‹ Acervo</a>
		<span class="sep" aria-hidden="true">/</span>
		<a href={`/book/${bookId}`} class="seg" class:active={inBook}>Detalhes</a>
		<a href={`/reader/${bookId}`} class="seg" class:active={inReader}>Ouvir</a>
	</div>
{/if}

<main>
	{@render children()}
</main>

{#if $currentUser}
	<nav class="bottomnav">
		<a href="/" class:active={page.url.pathname === '/'}>
			<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7">
				<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6a2 2 0 0 0-2 2z" />
			</svg>
			<span>Biblioteca</span>
		</a>
		<a
			href="/leitura"
			class:active={page.url.pathname.startsWith('/leitura') || page.url.pathname.startsWith('/reader')}
		>
			<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7">
				<path d="M4 14v-2a8 8 0 0 1 16 0v2" />
				<rect x="3" y="14" width="4" height="6" rx="1" />
				<rect x="17" y="14" width="4" height="6" rx="1" />
			</svg>
			<span>Leitor</span>
		</a>
		<a href="/perfil" class:active={page.url.pathname.startsWith('/perfil')}>
			<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7">
				<circle cx="12" cy="8" r="4" />
				<path d="M4 21a8 8 0 0 1 16 0" />
			</svg>
			<span>Perfil</span>
		</a>
	</nav>
{/if}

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
	.profile-link {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		overflow: hidden;
		border: 2px solid transparent;
	}
	.profile-link.active {
		border-color: var(--accent);
	}
	.profile-link img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.pfallback {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		background: var(--accent);
		color: #fff;
		font-size: 0.95rem;
		font-weight: 600;
	}
	/* barra de contexto do livro (consolida os "voltar" das páginas) */
	.context {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.55rem 1.5rem;
		max-width: 1100px;
		margin: 0 auto;
		font-size: 0.9rem;
	}
	.context .crumb {
		text-decoration: none;
		color: var(--muted);
	}
	.context .crumb:hover {
		color: var(--accent);
	}
	.context .sep {
		color: var(--border);
	}
	.context .seg {
		padding: 0.3rem 0.85rem;
		border-radius: 999px;
		text-decoration: none;
		color: var(--muted);
	}
	.context .seg:hover {
		color: var(--accent);
	}
	.context .seg.active {
		background: var(--accent-soft);
		color: var(--text);
		font-weight: 600;
	}
	main {
		padding: 1.5rem;
		max-width: 1100px;
		margin: 0 auto;
	}

	/* barra de navegação inferior: só no mobile */
	.bottomnav {
		display: none;
	}

	@media (max-width: 640px) {
		header {
			padding: 0.6rem 1rem;
		}
		.tabs {
			display: none;
		}
		.right {
			margin-left: auto; /* sem a pílula central, encosta os ícones na direita */
		}
		.import {
			padding: 0.5rem;
		}
		.import .label {
			display: none;
		}
		main {
			padding: 1rem 1rem 5rem; /* espaço para a barra inferior fixa */
		}
		.context {
			padding: 0.5rem 1rem;
		}
		.bottomnav {
			position: fixed;
			bottom: 0;
			left: 0;
			right: 0;
			z-index: 10;
			display: flex;
			justify-content: space-around;
			background: var(--surface);
			border-top: 1px solid var(--border);
			padding: 0.4rem 0 calc(0.4rem + env(safe-area-inset-bottom));
		}
		.bottomnav a {
			display: flex;
			flex-direction: column;
			align-items: center;
			gap: 0.15rem;
			padding: 0.25rem 0.75rem;
			text-decoration: none;
			color: var(--muted);
			font-size: 0.7rem;
		}
		.bottomnav a.active {
			color: var(--accent);
		}
	}
</style>
