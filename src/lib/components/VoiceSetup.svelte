<script lang="ts">
	import { loadPrefs, savePrefs } from '#lib/prefs';
	import { listVoices } from '#lib/voices';
	import { KOKORO_VOICES } from '#lib/kokoro';
	import { serverTtsEnabled, SERVER_VOICES } from '#lib/ttsServer';

	// setup de narração (persistido por dispositivo; o player lê as mesmas prefs)
	const prefs = loadPrefs();
	const hasServer = serverTtsEnabled();
	let engine = $state<'webspeech' | 'kokoro' | 'server'>(
		prefs.engine === 'kokoro' ? 'kokoro' : prefs.engine === 'server' && hasServer ? 'server' : 'webspeech'
	);
	let voiceURI = $state(prefs.voiceURI ?? '');
	let kokoroVoice = $state(prefs.kokoroVoice ?? 'af_heart');
	let serverVoice = $state(prefs.serverVoice ?? 'pf_dora');
	let voices = $state<SpeechSynthesisVoice[]>([]);

	$effect(() => {
		const load = () => {
			const list = listVoices();
			voices = list;
			if (list.length && !list.some((v) => v.voiceURI === voiceURI)) voiceURI = list[0].voiceURI;
		};
		load();
		speechSynthesis.addEventListener('voiceschanged', load);
		return () => speechSynthesis.removeEventListener('voiceschanged', load);
	});

	// salva sem apagar a velocidade (que o player gerencia)
	$effect(() => {
		savePrefs({ ...loadPrefs(), engine, voiceURI, kokoroVoice, serverVoice });
	});
</script>

<div class="setup">
	<strong>Voz e narração</strong>
	<label>
		Motor
		<select bind:value={engine}>
			<option value="webspeech">Navegador (rápido)</option>
			{#if hasServer}
				<option value="server">Servidor (natural, pt-BR + sotaques)</option>
			{/if}
			<option value="kokoro">Kokoro (inglês, voz natural)</option>
		</select>
	</label>
	{#if engine === 'server'}
		<label>
			Voz
			<select bind:value={serverVoice}>
				{#each SERVER_VOICES as v (v.id)}
					<option value={v.id}>{v.label}</option>
				{/each}
			</select>
		</label>
	{:else if engine === 'kokoro'}
		<label>
			Voz
			<select bind:value={kokoroVoice}>
				{#each KOKORO_VOICES as v (v.id)}
					<option value={v.id}>{v.label}</option>
				{/each}
			</select>
		</label>
	{:else if voices.length > 1}
		<label>
			Voz
			<select bind:value={voiceURI}>
				{#each voices as v (v.voiceURI)}
					<option value={v.voiceURI}>{v.name} ({v.lang})</option>
				{/each}
			</select>
		</label>
	{/if}
</div>

<p class="note">
	A velocidade e a opção de pular cabeçalhos/rodapés ficam no player. A voz escolhida aqui vale para
	todos os livros deste dispositivo.
</p>

<style>
	.setup {
		padding: 1rem 1.1rem;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 12px;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		max-width: 28rem;
	}
	.setup strong {
		font-size: 0.95rem;
	}
	.setup label {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		font-size: 0.9rem;
	}
	.setup select {
		max-width: 16rem;
		padding: 0.45rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 10px;
		background: var(--surface);
		color: var(--text);
		font-size: 0.9rem;
		cursor: pointer;
	}
	.setup select:focus {
		outline: none;
		border-color: var(--accent);
	}
	.note {
		margin-top: 1.25rem;
		font-size: 0.85rem;
		color: var(--muted);
		max-width: 32rem;
	}
</style>
