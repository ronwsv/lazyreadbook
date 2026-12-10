<script lang="ts">
	import { goto } from '$app/navigation';
	import { currentUser } from '#lib/stores/user';
	import { findLastRead } from '#lib/firebase/firestore';

	let status = $state<'loading' | 'empty'>('loading');

	$effect(() => {
		const user = $currentUser;
		if (!user) return;
		(async () => {
			try {
				const id = await findLastRead(user.uid);
				if (id) await goto(`/reader/${id}`);
				else status = 'empty';
			} catch (e) {
				console.error(e);
				status = 'empty';
			}
		})();
	});
</script>

{#if status === 'loading'}
	<p class="muted">Abrindo sua leitura…</p>
{:else}
	<h1>Nenhuma leitura em andamento</h1>
	<p class="muted">Abra um livro no <a href="/">Acervo</a> para começar a ouvir.</p>
{/if}

<style>
	.muted {
		color: var(--muted);
	}
</style>
