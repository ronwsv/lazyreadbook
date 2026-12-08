# Lazy - Book

App web que lê PDFs e TXTs em voz alta (TTS) com grifo sincronizado palavra a palavra.
Front-end **SvelteKit** (SPA estático) + **Firebase** (Auth, Firestore). Os arquivos ficam
no navegador via IndexedDB (sem Cloud Storage; ver [PRD.md](PRD.md)).

## Rodar localmente

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie `.env.example` para `.env` e preencha com as credenciais do app web
   (Console do Firebase → Project Settings → Your apps → Web) do projeto `lazyreadbook-d3991`.
3. Suba o dev server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — servidor de desenvolvimento
- `npm run build` — build estático em `build/` (adapter-static, SPA)
- `npm run preview` — pré-visualiza o build
- `npm run check` — type-check (svelte-check)

## Firebase

- `firebase.json` — Hosting (SPA, `public: build`), regras e emuladores.
- `firestore.rules` — acesso restrito ao dono (`ownerId == auth.uid`).
- `firestore.indexes.json` — índice composto para listar livros por data.
- Emuladores locais: `firebase emulators:start` (Auth, Firestore, Storage).
- Deploy: `npm run build && firebase deploy`.

## Estrutura

```
src/
  lib/
    firebase/   config, auth, firestore
    files.ts    arquivos no navegador (IndexedDB) + criação da ficha
    stores/     user (estado de auth global)
    components/ FileUploader, BookCard, Reader
    types.ts
  routes/
    +layout.svelte   guarda de auth
    +page.svelte     biblioteca
    login/           tela de login (Google)
    reader/[bookId]/ leitor (TTS + grifo — a implementar)
```

> Imports usam o alias `#lib` (node imports map do template), mapeado no `tsconfig.json`.
