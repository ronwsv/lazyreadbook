import {
	collection,
	query,
	where,
	orderBy,
	getDocs,
	doc,
	getDoc,
	deleteDoc,
	setDoc,
	serverTimestamp,
	type Timestamp
} from 'firebase/firestore';
import { db } from './config';
import { deleteFile } from '#lib/files';
import type { Book } from '#lib/types';

/** Livros do usuário, mais recentes primeiro. Exige o índice composto em firestore.indexes.json. */
export async function listBooks(uid: string): Promise<Book[]> {
	const q = query(
		collection(db, 'books'),
		where('ownerId', '==', uid),
		orderBy('createdAt', 'desc')
	);
	const snap = await getDocs(q);
	return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Book);
}

/** Id do livro lido mais recentemente (leitura já iniciada), ou null. */
export async function findLastRead(uid: string): Promise<string | null> {
	const books = await listBooks(uid);
	const progs = await Promise.all(
		books.map((b) =>
			getProgress(b.id, uid)
				.then((p) => ({ id: b.id, p }))
				.catch(() => ({ id: b.id, p: null }))
		)
	);
	const read = progs
		.filter((x) => x.p && x.p.wordIndex > 0)
		.sort((a, z) => (z.p!.updatedAt?.toMillis() ?? 0) - (a.p!.updatedAt?.toMillis() ?? 0));
	return read[0]?.id ?? null;
}

export async function getBook(id: string): Promise<Book | null> {
	const snap = await getDoc(doc(db, 'books', id));
	return snap.exists() ? ({ id: snap.id, ...snap.data() } as Book) : null;
}

export async function deleteBook(id: string): Promise<void> {
	await deleteDoc(doc(db, 'books', id));
	await deleteFile(id);
}

/** Persiste no livro quais cabeçalhos/rodapés o usuário escolheu pular. */
export async function saveHeaders(bookId: string, skipKeys: string[]): Promise<void> {
	await setDoc(doc(db, 'books', bookId), { skipHeaders: skipKeys }, { merge: true });
}

/** Persiste no livro quais páginas inteiras o usuário escolheu pular (0-based). */
export async function saveSkipPages(bookId: string, pages: number[]): Promise<void> {
	await setDoc(doc(db, 'books', bookId), { skipPages: pages }, { merge: true });
}

/** Grava metadados da extração: total de palavras (% de progresso) e de páginas (card). */
export async function saveExtractMeta(
	bookId: string,
	totalWords: number,
	totalPages: number
): Promise<void> {
	await setDoc(doc(db, 'books', bookId), { totalWords, totalPages }, { merge: true });
}

/** Salva a posição de leitura em books/{bookId}/progress/{uid}. */
export async function saveProgress(
	bookId: string,
	uid: string,
	wordIndex: number,
	paragraphIndex: number
): Promise<void> {
	await setDoc(doc(db, 'books', bookId, 'progress', uid), {
		wordIndex,
		paragraphIndex,
		updatedAt: serverTimestamp()
	});
}

/** Lê a posição salva (null se nunca leu). */
export async function getProgress(
	bookId: string,
	uid: string
): Promise<{ wordIndex: number; paragraphIndex: number; updatedAt: Timestamp | null } | null> {
	const snap = await getDoc(doc(db, 'books', bookId, 'progress', uid));
	if (!snap.exists()) return null;
	const d = snap.data();
	return {
		wordIndex: d.wordIndex ?? 0,
		paragraphIndex: d.paragraphIndex ?? 0,
		updatedAt: d.updatedAt ?? null
	};
}
