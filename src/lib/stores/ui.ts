import { writable } from 'svelte/store';

// Uploader da home: oculto por padrão, revelado pelo botão "Importar Texto" do header.
export const importOpen = writable(false);
