<script lang="ts">
	import { get } from 'svelte/store';
	import { goto } from '$app/navigation';
	import { currentUser } from '#lib/stores/user';
	import { uploadBook } from '#lib/files';

	let uploading = $state(false);
	let error = $state('');

	async function handleFile(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		const user = get(currentUser);
		if (!file || !user) return;

		uploading = true;
		error = '';
		try {
			const bookId = await uploadBook(user, file);
			await goto(`/reader/${bookId}`);
		} catch (err) {
			console.error(err);
			error = 'Erro ao enviar arquivo';
		} finally {
			uploading = false;
		}
	}
</script>

<div class="uploader">
	<label class:uploading>
		{uploading ? 'Enviando…' : '📚 Escolha um PDF ou TXT'}
		<input type="file" accept=".pdf,.txt" onchange={handleFile} disabled={uploading} hidden />
	</label>
	{#if error}<p class="error">{error}</p>{/if}
</div>

<style>
	.uploader label {
		display: block;
		padding: 2rem;
		background: var(--surface);
		border: 2px dashed var(--border);
		border-radius: 12px;
		text-align: center;
		cursor: pointer;
		transition: all 0.2s;
	}
	.uploader label:hover {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.uploading {
		opacity: 0.6;
		cursor: wait;
	}
	.error {
		color: var(--bad);
	}
</style>
