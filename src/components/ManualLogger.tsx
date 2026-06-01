import React, { useState } from 'react';
import type { Book } from '../types';
import { Star, X } from 'lucide-react';

interface ManualLoggerProps {
  onAddBook: (book: Book) => void;
  onClose: () => void;
}

export const ManualLogger: React.FC<ManualLoggerProps> = ({ onAddBook, onClose }) => {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [totalPage, setTotalPage] = useState<number>(300);
  const [currentPage, setCurrentPage] = useState<number>(0);
  const [status, setStatus] = useState<'reading' | 'completed' | 'wishlist' | 'onhold'>('reading');
  const [rating, setRating] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [publisher, setPublisher] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    // Validation checks
    if (!title.trim()) {
      setValidationError('Kitap adı boş bırakılamaz.');
      return;
    }
    if (!author.trim()) {
      setValidationError('Yazar adı boş bırakılamaz.');
      return;
    }
    if (totalPage <= 0) {
      setValidationError('Toplam sayfa sayısı 0\'dan büyük olmalıdır.');
      return;
    }
    if (currentPage < 0) {
      setValidationError('Mevcut sayfa 0 veya daha fazla olmalıdır.');
      return;
    }
    if (currentPage > totalPage) {
      setValidationError('Mevcut sayfa toplam sayfa sayısından büyük olamaz.');
      return;
    }

    const percent = Math.round((currentPage / totalPage) * 100);
    const dateStr = new Date().toISOString();

    const newBook: Book = {
      id: `manual-book-${Date.now()}`,
      title: title.trim(),
      author: author.trim(),
      format: 'manual',
      totalPage,
      currentPage,
      percent,
      status: currentPage === totalPage ? 'completed' : status,
      dateAdded: dateStr,
      dateStarted: currentPage > 0 ? dateStr : null,
      dateCompleted: currentPage === totalPage || status === 'completed' ? dateStr : null,
      rating: currentPage === totalPage ? rating : null,
      notes: notes.trim(),
      lastRead: currentPage > 0 ? dateStr : null,
      totalTimeRead: 0,
      sessionsCount: 0,
      publisher: publisher.trim() || null,
      volumeId: null,
    };

    onAddBook(newBook);
    onClose();
  };

  const handleStarClick = (val: number) => {
    setRating(rating === val ? null : val);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content card" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Yeni Kitap Ekle</h2>
          <button type="button" className="close-btn" aria-label="Kapat" onClick={onClose}><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {validationError && (
            <div style={{ color: 'var(--error)', fontSize: '13px', padding: '10px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '6px' }}>
              {validationError}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="title">Kitap Adı *</label>
            <input
              type="text"
              id="title"
              className="form-control"
              placeholder="Örn. Savaş ve Barış"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="author">Yazar *</label>
            <input
              type="text"
              id="author"
              className="form-control"
              placeholder="Örn. Lev Tolstoy"
              value={author}
              onChange={e => setAuthor(e.target.value)}
              required
            />
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="totalPage">Toplam Sayfa</label>
              <input
                type="number"
                id="totalPage"
                min="1"
                className="form-control"
                value={totalPage}
                onChange={e => setTotalPage(parseInt(e.target.value) || 0)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="currentPage">Okunan Sayfa</label>
              <input
                type="number"
                id="currentPage"
                min="0"
                className="form-control"
                value={currentPage}
                onChange={e => setCurrentPage(parseInt(e.target.value) || 0)}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="status">Durum</label>
              <select
                id="status"
                className="form-control select-input"
                value={status}
                onChange={e => setStatus(e.target.value as Book['status'])}
                style={{ width: '100%' }}
              >
                <option value="reading">Okunuyor</option>
                <option value="completed">Tamamlandı</option>
                <option value="wishlist">İstek Listesi</option>
                <option value="onhold">Beklemede</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="publisher">Yayınevi (İsteğe Bağlı)</label>
              <input
                type="text"
                id="publisher"
                className="form-control"
                placeholder="Örn. İletişim Yayınları"
                value={publisher}
                onChange={e => setPublisher(e.target.value)}
              />
            </div>
          </div>

          {(currentPage === totalPage || status === 'completed') && (
            <div className="form-group">
              <label>Kitap Puanı</label>
              <div className="rating-select">
                {[1, 2, 3, 4, 5].map(val => (
                  <Star
                    key={val}
                    size={26}
                    className={`star-icon ${rating && val <= rating ? 'filled' : ''}`}
                    onClick={() => handleStarClick(val)}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="notes">Kişisel Notlar / Açıklama</label>
            <textarea
              id="notes"
              className="form-control"
              placeholder="Kitap hakkında kişisel notlarınızı buraya ekleyebilirsiniz..."
              rows={3}
              value={notes}
              onChange={e => setNotes(e.target.value)}
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Vazgeç
            </button>
            <button type="submit" className="btn">
              Kitabı Ekle
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
