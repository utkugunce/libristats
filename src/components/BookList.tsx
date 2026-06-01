import React, { useState } from 'react';
import type { Book, Session } from '../types';
import { Search, Plus, Trash2, Calendar, Clock, Star, ChevronRight, X } from 'lucide-react';

interface BookListProps {
  books: Book[];
  sessions: Session[];
  onUpdateBook: (updatedBook: Book) => void;
  onDeleteBook: (id: string) => void;
  onAddSession: (session: Session) => void;
  onOpenManualLogger: () => void;
}

export const BookList: React.FC<BookListProps> = ({
  books,
  sessions,
  onUpdateBook,
  onDeleteBook,
  onAddSession,
  onOpenManualLogger,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [formatFilter, setFormatFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('title');

  // Modal State for viewing details
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [quickLogMins, setQuickLogMins] = useState<number>(20);
  const [quickLogPages, setQuickLogPages] = useState<number>(15);

  // Filter & Sort books
  const filteredBooks = books
    .filter(book => {
      const matchSearch =
        book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        book.author.toLowerCase().includes(searchTerm.toLowerCase());
      const matchStatus = statusFilter === 'all' || book.status === statusFilter;
      const matchFormat = formatFilter === 'all' || book.format === formatFilter;
      return matchSearch && matchStatus && matchFormat;
    })
    .sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'author') return a.author.localeCompare(b.author);
      if (sortBy === 'progress') return b.percent - a.percent;
      if (sortBy === 'time') return b.totalTimeRead - a.totalTimeRead;
      if (sortBy === 'dateAdded') return new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime();
      return 0;
    });

  // Handle rating click
  const handleRatingChange = (book: Book, rating: number) => {
    onUpdateBook({
      ...book,
      rating: book.rating === rating ? null : rating, // toggle rating
    });
    if (selectedBook && selectedBook.id === book.id) {
      setSelectedBook({
        ...selectedBook,
        rating: selectedBook.rating === rating ? null : rating,
      });
    }
  };

  // Handle page progress quick update
  const handlePageProgressUpdate = (book: Book, newPage: number) => {
    const pageVal = Math.max(0, Math.min(book.totalPage, newPage));
    const percent = Math.round((pageVal / book.totalPage) * 100);
    const isCompleted = pageVal >= book.totalPage;
    
    onUpdateBook({
      ...book,
      currentPage: pageVal,
      percent,
      status: isCompleted ? 'completed' : 'reading',
      dateCompleted: isCompleted ? new Date().toISOString() : book.dateCompleted,
    });

    if (selectedBook && selectedBook.id === book.id) {
      setSelectedBook({
        ...selectedBook,
        currentPage: pageVal,
        percent,
        status: isCompleted ? 'completed' : 'reading',
        dateCompleted: isCompleted ? new Date().toISOString() : book.dateCompleted,
      });
    }
  };

  // Handle quick reading session logging
  const handleLogQuickSession = (e: React.FormEvent, book: Book) => {
    e.preventDefault();
    
    const newSession: Session = {
      id: `${book.id}-session-manual-${Date.now()}`,
      bookId: book.id,
      bookTitle: book.title,
      date: new Date().toISOString().split('T')[0],
      timestamp: new Date().toISOString(),
      duration: quickLogMins,
      pagesRead: quickLogPages,
    };

    onAddSession(newSession);

    // Update book progress info
    const updatedCurrentPage = Math.min(book.totalPage, book.currentPage + quickLogPages);
    const updatedPercent = Math.round((updatedCurrentPage / book.totalPage) * 100);
    const isCompleted = updatedCurrentPage >= book.totalPage;

    onUpdateBook({
      ...book,
      currentPage: updatedCurrentPage,
      percent: updatedPercent,
      totalTimeRead: book.totalTimeRead + quickLogMins,
      sessionsCount: book.sessionsCount + 1,
      status: isCompleted ? 'completed' : 'reading',
      dateStarted: book.dateStarted || new Date().toISOString(),
      dateCompleted: isCompleted ? new Date().toISOString() : book.dateCompleted,
      lastRead: new Date().toISOString(),
    });

    // Reset log states
    setQuickLogMins(20);
    setQuickLogPages(15);
    
    // Close detail modal or update it
    if (selectedBook && selectedBook.id === book.id) {
      setSelectedBook(null);
    }
  };

  const getBookSessions = (bookId: string) => {
    return sessions.filter(s => s.bookId === bookId).sort((a, b) => new Date(b.timestamp || b.date).getTime() - new Date(a.timestamp || a.date).getTime());
  };

  const formatLastReadDate = (dateStr: string | null) => {
    if (!dateStr) return 'Hiç okunmadı';
    const date = new Date(dateStr);
    return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  return (
    <div className="fade-in">
      {/* Top Filter and Search Bar */}
      <div className="book-grid-header">
        <div className="filter-bar">
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Kitap veya yazar ara..."
              className="search-input"
              style={{ paddingLeft: '36px' }}
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            className="select-input"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="all">Tüm Durumlar</option>
            <option value="reading">Okunuyor</option>
            <option value="completed">Bitti</option>
            <option value="wishlist">İstek Listesi</option>
            <option value="onhold">Beklemede</option>
          </select>

          <select
            className="select-input"
            value={formatFilter}
            onChange={e => setFormatFilter(e.target.value)}
          >
            <option value="all">Tüm Formatlar</option>
            <option value="kobo">Kobo</option>
            <option value="xteink">Xteink</option>
            <option value="manual">Manuel Giriş</option>
          </select>

          <select
            className="select-input"
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
          >
            <option value="title">Ada Göre Sırala</option>
            <option value="author">Yazara Göre Sırala</option>
            <option value="progress">İlerlemeye Göre</option>
            <option value="time">Okuma Süresine Göre</option>
            <option value="dateAdded">Eklenme Tarihine Göre</option>
          </select>
        </div>

        <button className="btn" onClick={onOpenManualLogger}>
          <Plus size={16} />
          Kitap Ekle
        </button>
      </div>

      {/* Grid of Books */}
      {filteredBooks.length === 0 ? (
        <div className="card empty-state">
          <Plus size={48} />
          <h3>Kitap Bulunamadı</h3>
          <p>Seçilen filtrelere uyan kitap bulunamadı. Yeni bir kitap ekleyebilir veya dosyalarınızı yükleyebilirsiniz.</p>
        </div>
      ) : (
        <div className="book-grid">
          {filteredBooks.map(book => {
            const bookSessions = getBookSessions(book.id);
            return (
              <div key={book.id} className="card book-card">
                <span className={`book-format-tag tag-${book.format}`}>
                  {book.format === 'kobo' ? 'Kobo' : book.format === 'xteink' ? 'Xteink' : 'Manuel'}
                </span>

                <div className="book-details-mini">
                  <h3 className="book-title" title={book.title}>{book.title}</h3>
                  <p className="book-author">{book.author}</p>
                </div>

                <div className="book-progress-wrapper">
                  <div className="progress-stats-row">
                    <span>%{book.percent} tamamlandı</span>
                    <span>
                      {book.currentPage} / {book.totalPage} sf
                    </span>
                  </div>
                  
                  <div className="progress-bar-container">
                    <div 
                      className="progress-bar" 
                      style={{ width: `${book.percent}%` }} 
                    />
                  </div>
                </div>

                <div className="book-meta-footer">
                  <div className="book-meta-item">
                    <Clock />
                    <span>{book.totalTimeRead} dk</span>
                  </div>
                  <div className="book-meta-item">
                    <Calendar />
                    <span>{bookSessions.length} seans</span>
                  </div>
                </div>

                {/* Rating Stars Row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '15px', borderTop: '1px solid var(--card-border)', paddingTop: '10px' }}>
                  <div style={{ display: 'flex', gap: '3px' }}>
                    {[1, 2, 3, 4, 5].map(star => (
                      <Star
                        key={star}
                        size={15}
                        className={`star-icon ${book.rating && star <= book.rating ? 'filled' : ''}`}
                        onClick={() => handleRatingChange(book, star)}
                      />
                    ))}
                  </div>
                  
                  <button 
                    className="btn btn-secondary" 
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                    onClick={() => setSelectedBook(book)}
                  >
                    Detaylar
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Book Details Modal */}
      {selectedBook && (
        <div className="modal-backdrop" onClick={() => setSelectedBook(null)}>
          <div className="modal-content card" onClick={e => e.stopPropagation()} style={{ maxWidth: '650px' }}>
            <div className="modal-header">
              <h2>Kitap Detayları</h2>
              <button className="close-btn" aria-label="Kapat" onClick={() => setSelectedBook(null)}><X size={20} /></button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '20px' }}>
              <div>
                <span className={`book-format-tag tag-${selectedBook.format}`} style={{ position: 'static', display: 'inline-block', marginBottom: '10px' }}>
                  {selectedBook.format === 'kobo' ? 'Kobo' : selectedBook.format === 'xteink' ? 'Xteink' : 'Manuel Giriş'}
                </span>
                <h3 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '6px' }}>{selectedBook.title}</h3>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '15px' }}>Yazar: {selectedBook.author}</p>

                {/* Progress bar and manual updater inside details */}
                <div className="progress-stats-row" style={{ marginTop: '10px' }}>
                  <span>Tamamlanma Oranı: %{selectedBook.percent}</span>
                  <span>{selectedBook.currentPage} / {selectedBook.totalPage} sayfa</span>
                </div>
                <div className="progress-bar-container" style={{ margin: '8px 0 15px' }}>
                  <div className="progress-bar" style={{ width: `${selectedBook.percent}%` }} />
                </div>

                {/* Slider to edit progress directly if manual or editable */}
                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label>Mevcut Sayfa İlerlemesi:</label>
                  <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                    <input
                      type="range"
                      min="0"
                      max={selectedBook.totalPage}
                      value={selectedBook.currentPage}
                      onChange={e => handlePageProgressUpdate(selectedBook, parseInt(e.target.value))}
                      style={{ flexGrow: 1, accentColor: 'var(--accent-primary)' }}
                    />
                    <input
                      type="number"
                      min="0"
                      max={selectedBook.totalPage}
                      value={selectedBook.currentPage}
                      onChange={e => handlePageProgressUpdate(selectedBook, parseInt(e.target.value) || 0)}
                      className="form-control"
                      style={{ width: '80px', padding: '6px' }}
                    />
                  </div>
                </div>

                {/* Stars */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                  <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 600 }}>Değerlendirmeniz:</span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {[1, 2, 3, 4, 5].map(star => (
                      <Star
                        key={star}
                        size={20}
                        className={`star-icon ${selectedBook.rating && star <= selectedBook.rating ? 'filled' : ''}`}
                        onClick={() => handleRatingChange(selectedBook, star)}
                      />
                    ))}
                  </div>
                </div>
                
                {/* Book Notes */}
                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label>Kişisel Notlar ve Alıntılar:</label>
                  <textarea
                    rows={3}
                    className="form-control"
                    placeholder="Bu kitap hakkında fikirlerinizi veya beğendiğiniz satırları buraya yazabilirsiniz..."
                    value={selectedBook.notes}
                    onChange={e => onUpdateBook({ ...selectedBook, notes: e.target.value })}
                  />
                </div>
              </div>

              {/* Reading Session Logger for this book */}
              <div style={{ borderTop: '1px solid var(--card-border)', paddingTop: '20px' }}>
                <h4 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '15px' }}>Okuma Günlüğü Ekle</h4>
                <form onSubmit={e => handleLogQuickSession(e, selectedBook)} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '12px', alignItems: 'end' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Okuma Süresi (Dk)</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      value={quickLogMins}
                      onChange={e => setQuickLogMins(parseInt(e.target.value) || 1)}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>Okunan Sayfa</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      value={quickLogPages}
                      onChange={e => setQuickLogPages(parseInt(e.target.value) || 1)}
                    />
                  </div>
                  <button type="submit" className="btn" style={{ height: '40px' }}>Günlük Ekle</button>
                </form>
              </div>

              {/* Reading Log History */}
              <div style={{ borderTop: '1px solid var(--card-border)', paddingTop: '20px' }}>
                <h4 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px' }}>Okuma Geçmişi</h4>
                <div style={{ maxHeight: '150px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {getBookSessions(selectedBook.id).length === 0 ? (
                    <p style={{ fontStyle: 'italic', fontSize: '13px', color: 'var(--text-muted)' }}>Okuma seansı kaydı bulunmuyor.</p>
                  ) : (
                    getBookSessions(selectedBook.id).map(session => (
                      <div key={session.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.02)', borderRadius: '6px', fontSize: '13px', border: '1px solid var(--card-border)' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Calendar size={13} color="var(--text-muted)" />
                          {new Date(session.timestamp || session.date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span style={{ fontWeight: 500 }}>
                          {session.duration} dk • {session.pagesRead} sayfa
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Danger Zone: Delete Book */}
              <div style={{ borderTop: '1px solid var(--card-border)', paddingTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Son Okuma: {formatLastReadDate(selectedBook.lastRead)}
                </span>
                <button
                  className="btn btn-danger"
                  style={{ padding: '8px 16px', fontSize: '12px' }}
                  onClick={() => {
                    if (confirm('Bu kitabı ve ilgili tüm okuma istatistiklerini silmek istediğinizden emin misiniz?')) {
                      onDeleteBook(selectedBook.id);
                      setSelectedBook(null);
                    }
                  }}
                >
                  <Trash2 size={13} />
                  Kitabı Sil
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
