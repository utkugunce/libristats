export interface Session {
  id: string;
  bookId: string;
  bookTitle: string;
  date: string; // YYYY-MM-DD
  timestamp: string; // ISO date-time
  duration: number; // in minutes
  pagesRead: number;
  startPage?: number;
  endPage?: number;
}

export interface Highlight {
  id: string;
  bookId: string;
  bookTitle: string;
  text: string;
  note: string | null;
  dateCreated: string; // ISO date-time
  percent?: number | null;
  chapter?: string | null;
}

export interface Book {
  id: string; // ContentID, hash, or random uuid
  title: string;
  author: string;
  format: 'kobo' | 'xteink' | 'manual';
  totalPage: number;
  currentPage: number;
  percent: number; // 0 to 100
  status: 'reading' | 'completed' | 'wishlist' | 'onhold';
  dateAdded: string; // ISO date
  dateStarted: string | null; // ISO date
  dateCompleted: string | null; // ISO date
  rating: number | null; // 0 to 5
  notes: string;
  lastRead: string | null; // ISO date
  totalTimeRead: number; // in minutes
  sessionsCount: number;
  publisher?: string | null;
  volumeId?: string | null; // Kobo filepath
  isbn?: string | null;
}

export interface ReadingGoal {
  annualTarget: number;
  dailyMinutesTarget: number;
}

export interface AppState {
  books: Book[];
  sessions: Session[];
  highlights: Highlight[];
  goal: ReadingGoal;
  lastSynced: string | null;
  syncSource: 'kobo' | 'xteink' | 'manual' | null;
}
