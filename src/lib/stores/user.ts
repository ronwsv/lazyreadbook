import { writable } from 'svelte/store';
import type { User } from 'firebase/auth';
import { watchAuth } from '#lib/firebase/auth';

export const currentUser = writable<User | null>(null);
/** Vira true depois que o Firebase resolve o estado de auth na primeira vez. */
export const authReady = writable(false);

// App é SPA (ssr off), mas o guard evita rodar o SDK fora do navegador.
if (typeof window !== 'undefined') {
	watchAuth((user) => {
		currentUser.set(user);
		authReady.set(true);
	});
}
