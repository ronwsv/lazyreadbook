<script lang="ts">
	import type { Book } from '#lib/types';

	let { book }: { book: Book } = $props();

	// TODO Fase 1: extrair texto com pdf.js, narrar com a Web Speech API
	// (speechSynthesis) e grifar a palavra corrente pelo evento `boundary`.
	// TODO Fase 1: salvar/retomar progresso com saveProgress() de #lib/firebase/firestore.
</script>

<article class="reader">
	<h1>{book.title}</h1>
	<p class="todo">Leitor (TTS + grifo sincronizado) — a implementar na Fase 1.</p>
</article>

<style>
	.reader {
		max-width: 48rem;
		margin: 0 auto;
	}
	.todo {
		opacity: 0.6;
		font-style: italic;
	}
</style>
