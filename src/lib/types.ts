import type { Timestamp } from 'firebase/firestore';

export type BookStatus = 'processing' | 'ready' | 'error';

export interface Book {
	id: string;
	ownerId: string;
	title: string;
	status: BookStatus;
	mimeType: string;
	fileSize: number;
	contentHash: string;
	createdAt: Timestamp | null;
}
