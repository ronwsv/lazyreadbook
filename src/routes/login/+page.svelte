<script lang="ts">
	import { goto } from '$app/navigation';
	import { loginWithGoogle } from '#lib/firebase/auth';
	import { currentUser } from '#lib/stores/user';

	let error = $state('');

	// Já autenticado: volta para a biblioteca.
	$effect(() => {
		if ($currentUser) goto('/');
	});

	async function login() {
		error = '';
		try {
			await loginWithGoogle();
		} catch (e) {
			console.error(e);
			error = 'Falha no login';
		}
	}
</script>

<div class="login">
	<h1>Lazy - Book</h1>
	<p>Leia seus PDFs e TXTs em voz alta, com o grifo acompanhando palavra a palavra.</p>
	<button onclick={login}>Entrar com Google</button>
	{#if error}<p class="error">{error}</p>{/if}
</div>

<style>
	.login {
		max-width: 28rem;
		margin: 4rem auto;
		text-align: center;
	}
	button {
		margin-top: 1rem;
		padding: 0.75rem 1.5rem;
		font-size: 1rem;
		border: 0;
		border-radius: 8px;
		background: var(--accent);
		color: #fff;
		cursor: pointer;
		transition: background 0.15s;
	}
	button:hover {
		background: var(--accent-hover);
	}
	.error {
		color: var(--bad);
	}
</style>
