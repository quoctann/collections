import { useOutletContext } from 'react-router';
import type { Book } from '@/shared/domain/books';

export type OpenBook = (book: Book, spine: Element) => void;

/** What the shelf gives the page of an open book. The two features only know each other through this. */
export interface ReaderContext {
  onOpen: OpenBook;
  onClose: (book: Book) => void;
}

export const useReaderContext = () => useOutletContext<ReaderContext>();
