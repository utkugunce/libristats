import { useState, useEffect, lazy, Suspense } from 'react';
import { LayoutDashboard, BookOpen, MessageSquare, Import, Settings, X } from 'lucide-react';
import type { Book, Session, Highlight, ReadingGoal, AppState } from './types';

// Lazy-load views so heavy deps (chart.js, jszip) stay out of the initial bundle
const Dashboard = lazy(() => import('./components/Dashboard').then(m => ({ default: m.Dashboard })));
const BookList = lazy(() => import('./components/BookList').then(m => ({ default: m.BookList })));
const HighlightsManager = lazy(() => import('./components/HighlightsManager').then(m => ({ default: m.HighlightsManager })));
const DataImporter = lazy(() => import('./components/DataImporter').then(m => ({ default: m.DataImporter })));
const ManualLogger = lazy(() => import('./components/ManualLogger').then(m => ({ default: m.ManualLogger })));

const SuspenseFallback = (
  <div className="card" style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
    Yükleniyor…
  </div>
);

const LOCAL_STORAGE_KEY = 'libristats_app_state';

const DEFAULT_GOAL: ReadingGoal = {
  annualTarget: 12,
  dailyMinutesTarget: 30,
};

export default function App() {
  // Initialize directly from LocalStorage so we avoid a setState-in-effect on mount
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          books: parsed.books || [],
          sessions: parsed.sessions || [],
          highlights: parsed.highlights || [],
          goal: parsed.goal || DEFAULT_GOAL,
          lastSynced: parsed.lastSynced || null,
          syncSource: parsed.syncSource || null,
        };
      } catch (e) {
        console.error('Error loading state from localStorage:', e);
      }
    }
    return {
      books: [],
      sessions: [],
      highlights: [],
      goal: DEFAULT_GOAL,
      lastSynced: null,
      syncSource: null,
    };
  });

  const [activeTab, setActiveTab] = useState<'dashboard' | 'books' | 'highlights' | 'import'>('dashboard');
  const [showManualLogger, setShowManualLogger] = useState(false);
  const [showGoalModal, setShowGoalModal] = useState(false);
  
  // Goal edit states
  const [editAnnual, setEditAnnual] = useState(12);
  const [editDaily, setEditDaily] = useState(30);

  // Save to LocalStorage on state changes
  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  // Handle data import from e-readers
  const handleDataLoaded = (loaded: {
    books: Book[];
    sessions: Session[];
    highlights: Highlight[];
    source: 'kobo' | 'xteink' | 'manual';
  }) => {
    setState(prev => {
      // Merge books: keep manual ones, overwrite/add imported ones
      const manualBooks = prev.books.filter(b => b.format === 'manual');
      const importedBookIds = new Set(loaded.books.map(b => b.id));
      const filteredManualBooks = manualBooks.filter(b => !importedBookIds.has(b.id));
      const mergedBooks = [...filteredManualBooks, ...loaded.books];

      // Merge sessions: filter out old sessions from the same source to avoid duplicates
      const otherSessions = prev.sessions.filter(s => {
        const matchingBook = prev.books.find(b => b.id === s.bookId);
        return matchingBook ? matchingBook.format === 'manual' : true;
      });
      const mergedSessions = [...otherSessions, ...loaded.sessions];

      // Merge highlights
      const mergedHighlights = [...prev.highlights.filter(h => {
        const matchingBook = prev.books.find(b => b.id === h.bookId);
        return matchingBook ? matchingBook.format === 'manual' : true;
      }), ...loaded.highlights];

      return {
        ...prev,
        books: mergedBooks,
        sessions: mergedSessions,
        highlights: mergedHighlights,
        lastSynced: new Date().toISOString(),
        syncSource: loaded.source,
      };
    });
    
    // Switch to dashboard view to see stats
    setActiveTab('dashboard');
  };

  // Handle manual book addition
  const handleAddBook = (book: Book) => {
    setState(prev => ({
      ...prev,
      books: [book, ...prev.books],
      syncSource: prev.syncSource || 'manual',
    }));
  };

  // Handle book modification/update
  const handleUpdateBook = (updatedBook: Book) => {
    setState(prev => ({
      ...prev,
      books: prev.books.map(b => (b.id === updatedBook.id ? updatedBook : b)),
    }));
  };

  // Handle book deletion
  const handleDeleteBook = (id: string) => {
    setState(prev => ({
      ...prev,
      books: prev.books.filter(b => b.id !== id),
      sessions: prev.sessions.filter(s => s.bookId !== id),
      highlights: prev.highlights.filter(h => h.bookId !== id),
    }));
  };

  // Handle manual session tracking
  const handleAddSession = (session: Session) => {
    setState(prev => ({
      ...prev,
      sessions: [session, ...prev.sessions],
    }));
  };

  // Update Reading Goals
  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    setState(prev => ({
      ...prev,
      goal: {
        annualTarget: editAnnual,
        dailyMinutesTarget: editDaily,
      },
    }));
    setShowGoalModal(false);
  };

  // Clear all data
  const handleClearAllData = () => {
    if (confirm('Tüm verilerinizi, eklediğiniz kitapları ve yüklediğiniz e-okuyucu istatistiklerini silmek istediğinizden emin misiniz? Bu işlem geri alınamaz!')) {
      setState({
        books: [],
        sessions: [],
        highlights: [],
        goal: DEFAULT_GOAL,
        lastSynced: null,
        syncSource: null,
      });
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      setActiveTab('import');
    }
  };

  // Load beautiful demo data
  const handleLoadDemoData = () => {
    const mockBooks: Book[] = [
      {
        id: 'kobo-epub-1',
        title: 'Kendime Düşünceler',
        author: 'Marcus Aurelius',
        format: 'kobo',
        totalPage: 220,
        currentPage: 220,
        percent: 100,
        status: 'completed',
        dateAdded: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
        dateStarted: new Date(Date.now() - 55 * 24 * 60 * 60 * 1000).toISOString(),
        dateCompleted: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
        rating: 5,
        notes: 'Stoa felsefesinin en kıymetli eserlerinden biri.',
        lastRead: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
        totalTimeRead: 320,
        sessionsCount: 12,
        publisher: 'İş Bankası Kültür Yayınları',
        volumeId: 'file:///mnt/onboard/Marcus_Aurelius_Meditations.epub',
      },
      {
        id: 'kobo-epub-2',
        title: '1984',
        author: 'George Orwell',
        format: 'kobo',
        totalPage: 350,
        currentPage: 245,
        percent: 70,
        status: 'reading',
        dateAdded: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        dateStarted: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
        dateCompleted: null,
        rating: null,
        notes: 'Big Brother izliyor...',
        lastRead: new Date().toISOString(),
        totalTimeRead: 280,
        sessionsCount: 10,
        publisher: 'Can Yayınları',
        volumeId: 'file:///mnt/onboard/Orwell_1984.epub',
      },
      {
        id: 'xteink-epub-3',
        title: 'Simyacı',
        author: 'Paulo Coelho',
        format: 'xteink',
        totalPage: 188,
        currentPage: 188,
        percent: 100,
        status: 'completed',
        dateAdded: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
        dateStarted: new Date(Date.now() - 88 * 24 * 60 * 60 * 1000).toISOString(),
        dateCompleted: new Date(Date.now() - 80 * 24 * 60 * 60 * 1000).toISOString(),
        rating: 4,
        notes: 'Kendi kişisel menkıbesinin peşinden giden bir çobanın hikayesi.',
        lastRead: new Date(Date.now() - 80 * 24 * 60 * 60 * 1000).toISOString(),
        totalTimeRead: 190,
        sessionsCount: 6,
      },
      {
        id: 'xteink-epub-4',
        title: 'Ulusların Zenginliği',
        author: 'Adam Smith',
        format: 'xteink',
        totalPage: 600,
        currentPage: 60,
        percent: 10,
        status: 'reading',
        dateAdded: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
        dateStarted: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
        dateCompleted: null,
        rating: null,
        notes: 'Ekonomi felsefesi klasiklerindendir.',
        lastRead: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        totalTimeRead: 90,
        sessionsCount: 3,
      },
      {
        id: 'manual-book-5',
        title: 'Sapiens: Hayvanlardan Tanrılara',
        author: 'Yuval Noah Harari',
        format: 'manual',
        totalPage: 480,
        currentPage: 480,
        percent: 100,
        status: 'completed',
        dateAdded: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString(),
        dateStarted: new Date(Date.now() - 110 * 24 * 60 * 60 * 1000).toISOString(),
        dateCompleted: new Date(Date.now() - 95 * 24 * 60 * 60 * 1000).toISOString(),
        rating: 5,
        notes: 'İnsanlık tarihi üzerine ufuk açıcı bir eser. Fiziksel kopyadan okudum.',
        lastRead: new Date(Date.now() - 95 * 24 * 60 * 60 * 1000).toISOString(),
        totalTimeRead: 560,
        sessionsCount: 22,
        publisher: 'Kolektif Kitap',
      },
      {
        id: 'manual-book-6',
        title: 'Dune',
        author: 'Frank Herbert',
        format: 'manual',
        totalPage: 700,
        currentPage: 0,
        percent: 0,
        status: 'wishlist',
        dateAdded: new Date().toISOString(),
        dateStarted: null,
        dateCompleted: null,
        rating: null,
        notes: 'Bilimkurgu klasiği, okumak için heyecanlıyım.',
        lastRead: null,
        totalTimeRead: 0,
        sessionsCount: 0,
        publisher: 'İthaki Yayınları',
      }
    ];

    // Generate realistic reading sessions over the past 3 months
    const mockSessions: Session[] = [];
    const today = new Date();

    // Loop through past 90 days and add sessions with varied durations (producing levels 1-4)
    for (let i = 0; i < 90; i++) {
      const currentDate = new Date(today);
      currentDate.setDate(today.getDate() - i);
      
      // Let's create reading events on about 60% of the days
      const shouldRead = Math.random() > 0.4;
      if (shouldRead) {
        const dateStr = currentDate.toISOString().split('T')[0];
        const duration = Math.floor(Math.random() * 50) + 10; // 10 to 60 minutes
        const pagesRead = Math.round(duration * (Math.random() * 0.4 + 0.6)); // avg 0.8 pages/min
        
        // Randomly assign to a book that was active
        let bookId = 'kobo-epub-2'; // 1984
        let bookTitle = '1984';
        
        if (i > 40 && i < 80) {
          bookId = 'kobo-epub-1'; // Meditations
          bookTitle = 'Kendime Düşünceler';
        } else if (i >= 80) {
          bookId = 'xteink-epub-3'; // Simyacı
          bookTitle = 'Simyacı';
        } else if (i < 15 && Math.random() > 0.5) {
          bookId = 'xteink-epub-4'; // Adam Smith
          bookTitle = 'Ulusların Zenginliği';
        } else if (i > 70 && Math.random() > 0.7) {
          bookId = 'manual-book-5'; // Sapiens
          bookTitle = 'Sapiens: Hayvanlardan Tanrılara';
        }

        mockSessions.push({
          id: `session-mock-${i}`,
          bookId,
          bookTitle,
          date: dateStr,
          timestamp: currentDate.toISOString(),
          duration,
          pagesRead,
        });
      }
    }

    const mockHighlights: Highlight[] = [
      {
        id: 'hl-1',
        bookId: 'kobo-epub-1',
        bookTitle: 'Kendime Düşünceler',
        text: 'Evren değişimdir; yaşamımız ise düşüncelerimizin eseridir.',
        note: 'Stoa felsefesinin temel ilkesi. Harika bir farkındalık.',
        dateCreated: new Date(Date.now() - 50 * 24 * 60 * 60 * 1000).toISOString(),
        percent: 15,
      },
      {
        id: 'hl-2',
        bookId: 'kobo-epub-1',
        bookTitle: 'Kendime Düşünceler',
        text: 'Bir insanın değeri, meşgul olduğu şeylerin değerine göre ölçülür.',
        note: null,
        dateCreated: new Date(Date.now() - 48 * 24 * 60 * 60 * 1000).toISOString(),
        percent: 42,
      },
      {
        id: 'hl-3',
        bookId: 'kobo-epub-2',
        bookTitle: '1984',
        text: 'Savaş barıştır. Özgürlük köleliktir. Bilgisizlik kuvvettir.',
        note: 'Parti sloganları. Distopyanın gücünü yansıtan tezatlar.',
        dateCreated: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
        percent: 10,
      },
      {
        id: 'hl-4',
        bookId: 'kobo-epub-2',
        bookTitle: '1984',
        text: 'Bağlılık, düşünmemek demektir; düşünmeye gerek duymamak demektir. Bağlılık bilinçsizliktir.',
        note: null,
        dateCreated: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
        percent: 54,
      }
    ];

    setState({
      books: mockBooks,
      sessions: mockSessions,
      highlights: mockHighlights,
      goal: { annualTarget: 15, dailyMinutesTarget: 30 },
      lastSynced: new Date().toISOString(),
      syncSource: 'kobo',
    });
    
    setEditAnnual(15);
    setEditDaily(30);
    setActiveTab('dashboard');
  };

  // Export current local database as JSON file backup
  const handleExportBackup = () => {
    const backupString = JSON.stringify(state, null, 2);
    const blob = new Blob([backupString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `libristats_yedek_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Restore state from a backup JSON file
  const handleImportBackup = (books: Book[], sessions: Session[], highlights: Highlight[]) => {
    setState({
      books,
      sessions,
      highlights,
      goal: state.goal,
      lastSynced: new Date().toISOString(),
      syncSource: 'manual',
    });
    setActiveTab('dashboard');
  };

  return (
    <div className="app-container">
      {/* Sidebar navigation */}
      <div className="sidebar">
        <div className="logo-container">
          <div className="logo-icon">
            <BookOpen size={20} />
          </div>
          <span className="logo-text">LibriStats</span>
        </div>

        <ul className="nav-links">
          <li
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard />
            İstatistikler
          </li>
          <li
            className={`nav-item ${activeTab === 'books' ? 'active' : ''}`}
            onClick={() => setActiveTab('books')}
          >
            <BookOpen />
            Kitaplarım
          </li>
          <li
            className={`nav-item ${activeTab === 'highlights' ? 'active' : ''}`}
            onClick={() => setActiveTab('highlights')}
          >
            <MessageSquare />
            Alıntılarım
          </li>
          <li
            className={`nav-item ${activeTab === 'import' ? 'active' : ''}`}
            onClick={() => setActiveTab('import')}
          >
            <Import />
            Cihaz Eşitle
          </li>
        </ul>

        {/* Sidebar Footer Details */}
        <div className="sidebar-footer">
          <div className="sync-badge">
            <span>EŞİTLEME KAYNAĞI</span>
            {state.syncSource ? (
              <span style={{ color: 'var(--success)' }}>
                {state.syncSource === 'kobo' ? 'Kobo Reader' : state.syncSource === 'xteink' ? 'Xteink e-Ink' : 'Manuel'}
              </span>
            ) : (
              'Eşitlenmedi'
            )}
          </div>
          {state.lastSynced && (
            <div className="sync-badge">
              <span>SON EŞİTLEME</span>
              {new Date(state.lastSynced).toLocaleDateString('tr-TR')}
            </div>
          )}

          <button
            className="btn btn-secondary nav-item"
            style={{ padding: '8px 12px', fontSize: '13px', width: '100%', gap: '8px', border: '1px solid var(--card-border)', background: 'transparent', cursor: 'pointer', marginTop: '10px' }}
            onClick={() => {
              setEditAnnual(state.goal.annualTarget);
              setEditDaily(state.goal.dailyMinutesTarget);
              setShowGoalModal(true);
            }}
          >
            <Settings size={14} />
            Hedefleri Düzenle
          </button>

          {state.books.length > 0 && (
            <button
              className="btn btn-danger"
              style={{ padding: '8px 12px', fontSize: '13px', width: '100%', border: 'none', cursor: 'pointer' }}
              onClick={handleClearAllData}
            >
              Verileri Sıfırla
            </button>
          )}
        </div>
      </div>

      {/* Main viewport panels */}
      <div className="main-content">
        {/* Active tab routing */}
        <Suspense fallback={SuspenseFallback}>
        {activeTab === 'dashboard' && (
          <>
            <div className="view-header">
              <div className="view-title">
                <h1>Okuma İstatistikleri</h1>
                <p>Okuma serüveninizin detaylı analizleri, süreleri ve alışkanlıkları.</p>
              </div>
            </div>
            
            {state.books.length === 0 ? (
              <div className="card empty-state" style={{ padding: '80px 20px' }}>
                <LayoutDashboard size={48} />
                <h3>Veri Bulunamadı</h3>
                <p>Henüz analiz edilecek kitap veya okuma kaydı yüklenmedi. Cihaz eşitleme sekmesinden verilerinizi yükleyebilirsiniz.</p>
                <button className="btn" onClick={() => setActiveTab('import')} style={{ marginTop: '10px' }}>
                  Veri Yükleme Sayfasına Git
                </button>
              </div>
            ) : (
              <Dashboard books={state.books} sessions={state.sessions} goal={state.goal} />
            )}
          </>
        )}

        {activeTab === 'books' && (
          <>
            <div className="view-header">
              <div className="view-title">
                <h1>Kitap Kitaplığım</h1>
                <p>Okuduğunuz, okumakta olduğunuz ve listenizdeki kitapların takibi.</p>
              </div>
            </div>
            <BookList
              books={state.books}
              sessions={state.sessions}
              onUpdateBook={handleUpdateBook}
              onDeleteBook={handleDeleteBook}
              onAddSession={handleAddSession}
              onOpenManualLogger={() => setShowManualLogger(true)}
            />
          </>
        )}

        {activeTab === 'highlights' && (
          <>
            <div className="view-header">
              <div className="view-title">
                <h1>Kitap Alıntıları & Notlar</h1>
                <p>Kobo e-okuyucunuzdan içeri aktardığınız satır başları ve kişisel notlarınız.</p>
              </div>
            </div>
            <HighlightsManager highlights={state.highlights} books={state.books} />
          </>
        )}

        {activeTab === 'import' && (
          <>
            <div className="view-header">
              <div className="view-title">
                <h1>Cihaz Eşitleme</h1>
                <p>Kobo veya Xteink e-okuyucunuzdaki verileri içeri aktararak senkronize edin.</p>
              </div>
            </div>
            <DataImporter
              onDataLoaded={handleDataLoaded}
              onLoadDemoData={handleLoadDemoData}
              onImportBackup={handleImportBackup}
              onExportBackup={handleExportBackup}
              currentSource={state.syncSource}
              lastSynced={state.lastSynced}
            />
          </>
        )}
        </Suspense>
      </div>

      {/* Manual Logger Modal */}
      {showManualLogger && (
        <Suspense fallback={null}>
          <ManualLogger
            onAddBook={handleAddBook}
            onClose={() => setShowManualLogger(false)}
          />
        </Suspense>
      )}

      {/* Goal Edit Modal */}
      {showGoalModal && (
        <div className="modal-backdrop" onClick={() => setShowGoalModal(false)}>
          <div className="modal-content card" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Hedefleri Düzenle</h2>
              <button className="close-btn" aria-label="Kapat" onClick={() => setShowGoalModal(false)}><X size={20} /></button>
            </div>
            
            <form onSubmit={handleSaveGoal} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div className="form-group">
                <label htmlFor="annualTarget">Yıllık Okuma Hedefi (Kitap)</label>
                <input
                  type="number"
                  id="annualTarget"
                  min="1"
                  className="form-control"
                  value={editAnnual}
                  onChange={e => setEditAnnual(parseInt(e.target.value) || 1)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="dailyMinutesTarget">Günlük Okuma Hedefi (Dakika)</label>
                <input
                  type="number"
                  id="dailyMinutesTarget"
                  min="1"
                  className="form-control"
                  value={editDaily}
                  onChange={e => setEditDaily(parseInt(e.target.value) || 1)}
                  required
                />
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowGoalModal(false)}>
                  Vazgeç
                </button>
                <button type="submit" className="btn">
                  Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
