import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';

// Em DEV os emuladores aceitam qualquer credencial, então caímos num valor
// 'demo-' quando o .env está vazio — assim o app sobe sem config real.
const firebaseConfig = {
	apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-key',
	authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
	projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-lazyreadbook',
	messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
	appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// getApps() evita reinicializar durante o HMR do Vite.
const firstInit = !getApps().length;
export const app = firstInit ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);

// Emulador só com VITE_USE_EMULATORS=true (reconectar no HMR lança erro, daí o firstInit).
if (import.meta.env.VITE_USE_EMULATORS === 'true' && firstInit) {
	connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
	connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
