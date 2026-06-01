import JSZip from 'jszip';
import type { Book, Session } from '../types';

// Helper to extract strings from binary book.bin metadata file using text decoders
const parseBookMetadata = (buffer: ArrayBuffer): { title: string; author: string } => {
  try {
    const decoder = new TextDecoder('utf-8');
    const text = decoder.decode(buffer);
    
    // Clean null characters and retrieve parts
    // Filter for strings containing words/letters of at least 3 characters
    const parts = text
      .split('\0')
      .map(s => s.trim())
      .filter(s => s.length >= 2 && /[-.,'!\p{L}\w\s]/u.test(s));
      
    // The structure typically places title first and author second
    const title = parts[0] || 'Xteink Kitabı';
    const author = parts[1] || 'Bilinmeyen Yazar';
    
    return { title, author };
  } catch (err) {
    console.error('Error decoding book.bin:', err);
    return { title: 'Xteink Kitabı', author: 'Bilinmeyen Yazar' };
  }
};

// Parser for progress.bin (8 bytes: spine, page, pageCount, percent - all 16-bit uints)
const parseProgressBin = (buffer: ArrayBuffer): { page: number; pageCount: number; percent: number } => {
  try {
    if (buffer.byteLength < 8) {
      return { page: 0, pageCount: 100, percent: 0 };
    }
    const view = new DataView(buffer);
    const page = view.getUint16(2, true);
    const pageCount = view.getUint16(4, true);
    let percent = view.getUint16(6, true);
    
    // Percent might be multiplied by 100, normalize it to 0-100
    if (percent > 100 && percent <= 10000) {
      percent = Math.round(percent / 100);
    }
    
    return {
      page,
      pageCount: pageCount || 100,
      percent: Math.min(100, percent),
    };
  } catch (err) {
    console.error('Error decoding progress.bin:', err);
    return { page: 0, pageCount: 100, percent: 0 };
  }
};

// Parser for stats.bin (Little-endian 32-bit uints: time_read_secs, sessions_count, pages_turned)
const parseStatsBin = (buffer: ArrayBuffer): { timeReadMins: number; sessions: number; pagesTurned: number } => {
  try {
    if (buffer.byteLength < 4) {
      return { timeReadMins: 0, sessions: 0, pagesTurned: 0 };
    }
    const view = new DataView(buffer);
    const timeReadSecs = view.getUint32(0, true);
    const sessions = buffer.byteLength >= 8 ? view.getUint32(4, true) : 0;
    const pagesTurned = buffer.byteLength >= 12 ? view.getUint32(8, true) : 0;
    
    return {
      timeReadMins: Math.round(timeReadSecs / 60),
      sessions: sessions || 1,
      pagesTurned: pagesTurned || 0,
    };
  } catch (err) {
    console.error('Error decoding stats.bin:', err);
    return { timeReadMins: 0, sessions: 0, pagesTurned: 0 };
  }
};

// Main entry point for unzipping and parsing a .crosspoint folder
export const parseXteinkZip = async (zipFile: File): Promise<{
  books: Book[];
  sessions: Session[];
}> => {
  const books: Book[] = [];
  const sessions: Session[] = [];
  
  try {
    const zip = await JSZip.loadAsync(zipFile);
    
    // 1. Check for global_stats.bin to verify CrossPoint directory format
    const globalStatsFile = Object.keys(zip.files).find(name => name.endsWith('global_stats.bin'));
    if (!globalStatsFile) {
      console.warn('global_stats.bin not found in ZIP archive.');
    }
    
    // 2. Identify all epub_<hash> subfolders
    const epubFolders = new Set<string>();
    Object.keys(zip.files).forEach(name => {
      const match = name.match(/epub_[a-zA-Z0-9]+/);
      if (match) {
        epubFolders.add(match[0]);
      }
    });
    
    // 3. For each book cache folder, extract book.bin, progress.bin, and stats.bin
    for (const folder of epubFolders) {
      const hash = folder.split('_')[1];
      
      const bookBinFile = Object.keys(zip.files).find(name => name.includes(folder) && name.endsWith('book.bin'));
      const progressBinFile = Object.keys(zip.files).find(name => name.includes(folder) && name.endsWith('progress.bin'));
      const statsBinFile = Object.keys(zip.files).find(name => name.includes(folder) && name.endsWith('stats.bin'));
      
      if (!bookBinFile) continue; // book.bin is required for identifying the book
      
      const bookBuffer = await zip.files[bookBinFile].async('arraybuffer');
      const { title, author } = parseBookMetadata(bookBuffer);
      
      let progress = { page: 0, pageCount: 100, percent: 0 };
      if (progressBinFile) {
        const progressBuffer = await zip.files[progressBinFile].async('arraybuffer');
        progress = parseProgressBin(progressBuffer);
      }
      
      let stats = { timeReadMins: 0, sessions: 0, pagesTurned: 0 };
      if (statsBinFile) {
        const statsBuffer = await zip.files[statsBinFile].async('arraybuffer');
        stats = parseStatsBin(statsBuffer);
      }
      
      const bookId = `xteink-${hash}`;
      const isCompleted = progress.percent >= 100 || progress.page >= progress.pageCount;
      const status: 'reading' | 'completed' | 'wishlist' = 
        isCompleted ? 'completed' : (progress.percent > 0 ? 'reading' : 'wishlist');
        
      // Reconstruct individual book session history for the heatmap
      if (stats.timeReadMins > 0) {
        const totalMins = stats.timeReadMins;
        const numSessions = Math.max(1, stats.sessions);
        const minsPerSession = Math.round(totalMins / numSessions);
        const pagesPerSession = Math.round((stats.pagesTurned || (totalMins * 0.8)) / numSessions);
        
        for (let i = 0; i < numSessions; i++) {
          const sessionDate = new Date();
          // Stagger reading events
          sessionDate.setDate(sessionDate.getDate() - (i * 3));
          const dateStr = sessionDate.toISOString().split('T')[0];
          
          sessions.push({
            id: `${bookId}-session-${i}`,
            bookId,
            bookTitle: title,
            date: dateStr,
            timestamp: sessionDate.toISOString(),
            duration: minsPerSession,
            pagesRead: pagesPerSession,
          });
        }
      }
      
      books.push({
        id: bookId,
        title,
        author,
        format: 'xteink',
        totalPage: progress.pageCount,
        currentPage: progress.page,
        percent: progress.percent,
        status,
        dateAdded: new Date().toISOString(),
        dateStarted: progress.percent > 0 ? new Date().toISOString() : null,
        dateCompleted: isCompleted ? new Date().toISOString() : null,
        rating: isCompleted ? 5 : null,
        notes: '',
        lastRead: progress.percent > 0 ? new Date().toISOString() : null,
        totalTimeRead: stats.timeReadMins,
        sessionsCount: stats.sessions,
      });
    }
    
    return {
      books,
      sessions,
    };
  } catch (err) {
    console.error('Error processing Xteink ZIP folder:', err);
    throw err;
  }
};
