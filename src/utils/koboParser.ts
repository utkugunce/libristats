import type { Book, Highlight, Session } from '../types';

// Minimal typings for the subset of sql.js we actually use
type SqlValue = string | number | Uint8Array | null;
interface SqlJsResult {
  columns: string[];
  values: SqlValue[][];
}
interface SqlJsDatabase {
  exec: (sql: string) => SqlJsResult[];
  close: () => void;
}
interface SqlJsStatic {
  Database: new (data: Uint8Array) => SqlJsDatabase;
}
type InitSqlJs = (config?: { locateFile?: (file: string) => string }) => Promise<SqlJsStatic>;

declare global {
  interface Window {
    initSqlJs?: InitSqlJs;
  }
}

// Dynamically load sql.js from CDN to avoid bundle size issues and Vite WebAssembly configuration headaches
const loadSqlJsScript = (): Promise<InitSqlJs> => {
  return new Promise((resolve, reject) => {
    if (window.initSqlJs) {
      resolve(window.initSqlJs);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/sql-wasm.js';
    script.async = true;
    script.onload = () => {
      if (window.initSqlJs) {
        resolve(window.initSqlJs);
      } else {
        reject(new Error('initSqlJs script loaded but not initialized.'));
      }
    };
    script.onerror = () => reject(new Error('Failed to load sql.js CDN script.'));
    document.body.appendChild(script);
  });
};

export const parseKoboDatabase = async (arrayBuffer: ArrayBuffer): Promise<{
  books: Book[];
  highlights: Highlight[];
  sessions: Session[];
}> => {
  try {
    const initSqlJs = await loadSqlJsScript();
    const SQL = await initSqlJs({
      locateFile: (file: string) => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`,
    });

    const uInt8Array = new Uint8Array(arrayBuffer);
    const db = new SQL.Database(uInt8Array);

    // Get books
    // We execute a broad select to introspect columns dynamically, protecting against Kobo schema versions.
    const booksQuery = db.exec(`
      SELECT * FROM content 
      WHERE ContentType = 6 AND Title IS NOT NULL AND Title != ''
    `);

    const books: Book[] = [];
    const dbSessions: Session[] = [];

    if (booksQuery.length > 0) {
      const result = booksQuery[0];
      const columns = result.columns;
      const values = result.values;

      // Map column indexes for safety
      const colMap = (colName: string) => columns.indexOf(colName);
      
      const idxId = colMap('ContentID');
      const idxTitle = colMap('Title');
      const idxAuthor = colMap('Attribution');
      const idxReadStatus = colMap('ReadStatus');
      const idxLastRead = colMap('DateLastRead');
      const idxPublisher = colMap('Publisher');
      const idxVolumeId = colMap('VolumeID');
      
      // Kobo stores percent read in '___PercentRead' or 'PercentRead'
      let idxPercent = colMap('___PercentRead');
      if (idxPercent === -1) idxPercent = colMap('PercentRead');
      
      // Kobo stores time spent in seconds in 'TimeSpentReading'
      const idxTimeSpent = colMap('TimeSpentReading');

      // Page count column varies by Kobo schema version (often absent for reflowable epubs)
      let idxNumPages = colMap('___NumPages');
      if (idxNumPages === -1) idxNumPages = colMap('NumPages');

      values.forEach((row) => {
        const id = row[idxId] as string;
        const title = row[idxTitle] as string;
        const author = (row[idxAuthor] || 'Bilinmeyen Yazar') as string;
        const readStatus = (row[idxReadStatus] || 0) as number; // 0=unread, 1=reading, 2=finished
        const lastRead = row[idxLastRead] as string || null;
        const publisher = row[idxPublisher] as string || null;
        const volumeId = row[idxVolumeId] as string || id;
        
        let percent = 0;
        if (idxPercent !== -1 && row[idxPercent] !== null) {
          percent = row[idxPercent] as number;
        } else if (readStatus === 2) {
          percent = 100;
        }

        let timeSpentSeconds = 0;
        if (idxTimeSpent !== -1 && row[idxTimeSpent] !== null) {
          timeSpentSeconds = row[idxTimeSpent] as number;
        }
        const totalTimeRead = Math.round(timeSpentSeconds / 60); // minutes

        // Use the real page count when the schema exposes it; otherwise fall back to a default
        let totalPage = 300;
        if (idxNumPages !== -1 && row[idxNumPages] !== null) {
          const np = Number(row[idxNumPages]);
          if (np > 0) totalPage = np;
        }

        let status: 'reading' | 'completed' | 'wishlist' | 'onhold' = 'wishlist';
        if (readStatus === 1) status = 'reading';
        else if (readStatus === 2 || percent >= 100) status = 'completed';
        else if (percent > 0) status = 'reading';

        // Reconstruct sessions for heatmap if time spent exists
        // Distribute time spent backwards from the lastRead date (or current date if null)
        if (totalTimeRead > 0) {
          const endDate = lastRead ? new Date(lastRead) : new Date();
          const sessionsCount = Math.max(1, Math.round(totalTimeRead / 25)); // assume avg 25 mins per session
          const timePerSession = Math.round(totalTimeRead / sessionsCount);

          for (let i = 0; i < sessionsCount; i++) {
            const sessionDate = new Date(endDate);
            // Stagger sessions over previous days
            sessionDate.setDate(endDate.getDate() - (i * 2));
            const dateStr = sessionDate.toISOString().split('T')[0];

            dbSessions.push({
              id: `${id}-session-${i}`,
              bookId: id,
              bookTitle: title,
              date: dateStr,
              timestamp: sessionDate.toISOString(),
              duration: timePerSession,
              pagesRead: Math.max(1, Math.round(timePerSession * 0.8)), // Estimate pages read (0.8 pages/min)
            });
          }
        }

        books.push({
          id,
          title,
          author,
          format: 'kobo',
          totalPage,
          currentPage: Math.round((percent / 100) * totalPage),
          percent,
          status,
          dateAdded: new Date().toISOString(),
          dateStarted: percent > 0 ? (lastRead || new Date().toISOString()) : null,
          dateCompleted: status === 'completed' ? (lastRead || new Date().toISOString()) : null,
          rating: status === 'completed' ? 4 : null, // Default rating to fill charts nicely
          notes: '',
          lastRead,
          totalTimeRead,
          sessionsCount: Math.max(1, Math.round(totalTimeRead / 25)),
          publisher,
          volumeId,
        });
      });
    }

    // Get highlights
    const highlightsQuery = db.exec(`
      SELECT * FROM Bookmark WHERE Text IS NOT NULL AND Text != ''
    `);

    const highlights: Highlight[] = [];

    if (highlightsQuery.length > 0) {
      const result = highlightsQuery[0];
      const columns = result.columns;
      const values = result.values;

      const colMap = (colName: string) => columns.indexOf(colName);

      const idxId = colMap('BookmarkID');
      const idxContentId = colMap('ContentID');
      const idxVolumeId = colMap('VolumeID');
      const idxText = colMap('Text');
      const idxAnnotation = colMap('Annotation');
      const idxDateCreated = colMap('DateCreated');
      const idxChapterProgress = colMap('ChapterProgress');

      values.forEach((row) => {
        const id = row[idxId] as string;
        // Associate by VolumeID (file name) or ContentID
        const volumeId = row[idxVolumeId] as string || '';
        const contentId = row[idxContentId] as string || '';
        
        // Find matching book
        const matchedBook = books.find(b => b.volumeId === volumeId || b.id === contentId || contentId.includes(b.id));
        const bookId = matchedBook ? matchedBook.id : (volumeId || contentId || 'unknown');
        const bookTitle = matchedBook ? matchedBook.title : 'Bilinmeyen Kitap';

        const text = row[idxText] as string;
        const note = row[idxAnnotation] as string || null;
        const dateCreated = row[idxDateCreated] as string || new Date().toISOString();
        const percentRaw = idxChapterProgress !== -1 ? row[idxChapterProgress] as number : null;
        const percent = percentRaw ? Math.round(percentRaw * 100) : null;

        highlights.push({
          id,
          bookId,
          bookTitle,
          text,
          note,
          dateCreated,
          percent,
        });
      });
    }

    // Clean up DB
    db.close();

    return {
      books,
      highlights,
      sessions: dbSessions,
    };
  } catch (error) {
    console.error('Error parsing Kobo database:', error);
    throw error;
  }
};
