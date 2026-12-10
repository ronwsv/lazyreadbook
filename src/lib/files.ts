import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase/config';
import type { User } from 'firebase/auth';
import { renderPdfCover } from './extract';

// Arquivos (PDF/TXT) ficam no navegador via IndexedDB; o Firestore guarda só a ficha.
// Na Fase 2 o upload passa a ir para o servidor próprio (ver PRD §Reuso de código).
const DB_NAME = 'lazy-book';
const STORE = 'files';

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, 1);
		req.onupgradeneeded = () => req.result.createObjectStore(STORE);
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

function tx<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	return openDb().then(
		(database) =>
			new Promise<T>((resolve, reject) => {
				const req = fn(database.transaction(STORE, mode).objectStore(STORE));
				req.onsuccess = () => resolve(req.result);
				req.onerror = () => reject(req.error);
			})
	);
}

/** Lê o arquivo salvo localmente (undefined se foi enviado em outro dispositivo). */
export const getFile = (bookId: string) =>
	tx<Blob | undefined>('readonly', (s) => s.get(bookId));

export const deleteFile = (bookId: string) =>
	tx<undefined>('readwrite', (s) => s.delete(bookId));

/** SHA-256 do conteúdo, em hex. Habilita dedup futuro (Fase 2): mesmo hash = mesmo arquivo. */
async function sha256(file: File): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Salva o arquivo no navegador e cria a ficha do livro no Firestore. Retorna o bookId. */
export async function uploadBook(user: User, file: File): Promise<string> {
	const bookId = crypto.randomUUID();
	await tx('readwrite', (s) => s.put(file, bookId));
	const cover = await renderPdfCover(file, file.type); // 1ª pág. do PDF como capa real
	await setDoc(doc(db, 'books', bookId), {
		ownerId: user.uid,
		title: file.name.replace(/\.(pdf|txt)$/i, ''),
		status: 'ready',
		mimeType: file.type,
		fileSize: file.size,
		contentHash: await sha256(file),
		createdAt: serverTimestamp(),
		...(cover ? { coverImage: cover } : {}) // omitido se falhar: undefined quebra o setDoc
	});
	return bookId;
}
