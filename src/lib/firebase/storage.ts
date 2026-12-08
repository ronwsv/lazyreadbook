import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { storage, db } from './config';
import type { User } from 'firebase/auth';

/**
 * Sobe o arquivo original ao Cloud Storage e cria o metadado do livro no Firestore
 * com status 'processing'. Retorna o bookId. O worker (Fase 2) muda para 'ready'.
 */
export async function uploadBook(user: User, file: File): Promise<string> {
	const path = `books/${user.uid}/${Date.now()}_${file.name}`;
	const fileRef = ref(storage, path);
	const snapshot = await uploadBytes(fileRef, file);
	const url = await getDownloadURL(snapshot.ref);

	const bookId = crypto.randomUUID();
	await setDoc(doc(db, 'books', bookId), {
		ownerId: user.uid,
		title: file.name.replace(/\.(pdf|txt)$/i, ''),
		originalFileUrl: url,
		storagePath: path,
		status: 'processing',
		mimeType: file.type,
		fileSize: file.size,
		createdAt: serverTimestamp()
	});

	return bookId;
}
