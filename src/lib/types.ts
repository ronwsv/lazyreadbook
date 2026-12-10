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
	skipHeaders?: string[]; // lineKeys de cabeçalho/rodapé que o usuário escolheu pular (undefined = nunca escolheu)
	skipPages?: number[]; // índices (0-based) de páginas inteiras a pular na leitura (undefined = usa as sugestões)
	totalWords?: number; // nº de palavras após extração; gravado pelo leitor, usado para a % na home
	totalPages?: number; // nº de páginas após extração; gravado pelo leitor, exibido no card
	coverImage?: string; // capa real (1ª pág. do PDF) em JPEG data URL; ausente = usa a arte gerada
}
