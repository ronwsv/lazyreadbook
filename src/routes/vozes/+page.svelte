<script lang="ts">
	import VoiceSetup from '#lib/components/VoiceSetup.svelte';
</script>

<h1>Vozes & Áudio</h1>
<p class="sub">Escolha o motor e a voz da narração. Vale para todos os livros deste dispositivo.</p>

<VoiceSetup />

<style>
	h1 {
		margin: 0 0 0.25rem;
	}
	.sub {
		margin: 0 0 1.5rem;
		color: var(--muted);
	}
</style>
