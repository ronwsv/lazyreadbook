<script lang="ts">
	import { currentUser } from '#lib/stores/user';
	import { logout } from '#lib/firebase/auth';
	import VoiceSetup from '#lib/components/VoiceSetup.svelte';

	const u = $derived($currentUser);
	const initial = $derived((u?.displayName || u?.email || '?').charAt(0).toUpperCase());
</script>

<section class="profile">
	<header class="head">
		{#if u?.photoURL}
			<img class="avatar" src={u.photoURL} alt="" referrerpolicy="no-referrer" />
		{:else}
			<span class="avatar fallback">{initial}</span>
		{/if}
		<div class="who">
			<h1>{u?.displayName ?? 'Minha conta'}</h1>
			<p class="email">{u?.email ?? ''}</p>
		</div>
		<button class="signout" onclick={logout}>Sair</button>
	</header>

	<h2>Configurações de voz</h2>
	<VoiceSetup />
</section>

<style>
	.profile {
		max-width: 48rem;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-bottom: 2rem;
	}
	.avatar {
		width: 64px;
		height: 64px;
		border-radius: 50%;
		object-fit: cover;
		flex: 0 0 auto;
	}
	.fallback {
		display: grid;
		place-items: center;
		background: var(--accent);
		color: #fff;
		font-size: 1.6rem;
		font-weight: 600;
	}
	.who {
		flex: 1 1 auto;
		min-width: 0;
	}
	.who h1 {
		margin: 0;
		font-size: 1.35rem;
	}
	.email {
		margin: 0.15rem 0 0;
		color: var(--muted);
		font-size: 0.9rem;
	}
	.signout {
		padding: 0.5rem 1rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface);
		color: var(--text);
		cursor: pointer;
	}
	.signout:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
	h2 {
		font-size: 1rem;
		margin: 0 0 0.75rem;
	}
</style>
