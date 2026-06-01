import React, { useState } from 'react';
import type { Highlight, Book } from '../types';
import { Search, Copy, Check, FileDown, BookOpen } from 'lucide-react';

interface HighlightsManagerProps {
  highlights: Highlight[];
  books: Book[];
}

export const HighlightsManager: React.FC<HighlightsManagerProps> = ({ highlights, books }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Group highlights by Book ID
  const groupedHighlights: { [bookId: string]: { title: string; author: string; list: Highlight[] } } = {};

  highlights
    .filter(hl => {
      const matchedBook = books.find(b => b.id === hl.bookId);
      const bookTitle = matchedBook ? matchedBook.title : hl.bookTitle;
      const bookAuthor = matchedBook ? matchedBook.author : '';
      
      const matchSearch =
        hl.text.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (hl.note && hl.note.toLowerCase().includes(searchTerm.toLowerCase())) ||
        bookTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bookAuthor.toLowerCase().includes(searchTerm.toLowerCase());
        
      return matchSearch;
    })
    .forEach(hl => {
      const matchedBook = books.find(b => b.id === hl.bookId);
      const bookTitle = matchedBook ? matchedBook.title : hl.bookTitle;
      const bookAuthor = matchedBook ? matchedBook.author : 'Bilinmeyen Yazar';

      if (!groupedHighlights[hl.bookId]) {
        groupedHighlights[hl.bookId] = {
          title: bookTitle,
          author: bookAuthor,
          list: [],
        };
      }
      groupedHighlights[hl.bookId].list.push(hl);
    });

  // Handle Copy to Clipboard
  const handleCopy = (id: string, text: string, note: string | null) => {
    let copyText = `"${text}"`;
    if (note) {
      copyText += `\nNot: ${note}`;
    }
    
    navigator.clipboard.writeText(copyText).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  // Export highlights for a specific book as Markdown
  const exportBookHighlights = (bookId: string) => {
    const group = groupedHighlights[bookId];
    if (!group) return;

    let markdown = `# ${group.title}\n`;
    markdown += `## Yazar: ${group.author}\n\n`;
    markdown += `LibriStats tarafından dışa aktarılan alıntılar.\n\n---\n\n`;

    group.list.forEach((hl, idx) => {
      markdown += `### Alıntı #${idx + 1} (${hl.percent ? `%${hl.percent} İlerleme` : 'Bilinmeyen Konum'})\n`;
      markdown += `> ${hl.text}\n\n`;
      if (hl.note) {
        markdown += `**Not:** ${hl.note}\n\n`;
      }
      markdown += `*Oluşturulma Tarihi: ${new Date(hl.dateCreated).toLocaleDateString('tr-TR')}*\n\n---\n\n`;
    });

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${group.title.replace(/[\s\W]+/g, '_')}_alintilar.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Export all filtered highlights as Markdown
  const exportAllHighlights = () => {
    let markdown = `# LibriStats - Tüm Kitap Alıntıları & Notlar\n\n`;
    markdown += `Oluşturulma Tarihi: ${new Date().toLocaleDateString('tr-TR')}\n\n`;
    markdown += `Toplam Kitap: ${Object.keys(groupedHighlights).length}\n\n---\n\n`;

    Object.keys(groupedHighlights).forEach(bookId => {
      const group = groupedHighlights[bookId];
      markdown += `# ${group.title} (${group.author})\n\n`;
      
      group.list.forEach((hl) => {
        markdown += `> ${hl.text}\n`;
        if (hl.note) {
          markdown += `*Not: ${hl.note}*\n`;
        }
        markdown += `*(sf/konum: ${hl.percent ? `%${hl.percent}` : 'N/A'} • ${new Date(hl.dateCreated).toLocaleDateString('tr-TR')}*)\n\n`;
      });
      
      markdown += `\n---\n\n`;
    });

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `libristats_tum_alintilar.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const groupKeys = Object.keys(groupedHighlights);

  return (
    <div className="fade-in">
      {/* Top action row */}
      <div className="book-grid-header">
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flexGrow: 1, maxWidth: '400px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Alıntılarda veya kitaplarda ara..."
            className="search-input"
            style={{ paddingLeft: '36px', width: '100%' }}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>

        {groupKeys.length > 0 && (
          <button className="btn btn-secondary" onClick={exportAllHighlights}>
            <FileDown size={16} />
            Tümünü Dışa Aktar (MD)
          </button>
        )}
      </div>

      {/* Main Highlights List */}
      {groupKeys.length === 0 ? (
        <div className="card empty-state">
          <BookOpen size={48} />
          <h3>Alıntı Bulunamadı</h3>
          <p>Yüklü alıntı verisi bulunamadı. Kobo Reader yedek veritabanınızı yükleyerek notlarınızı buraya aktarabilirsiniz.</p>
        </div>
      ) : (
        <div className="highlights-container">
          {groupKeys.map(bookId => {
            const group = groupedHighlights[bookId];
            return (
              <div key={bookId} className="highlight-book-group">
                <div className="highlight-book-header">
                  <div>
                    <h3 className="highlight-book-title">{group.title}</h3>
                    <span className="highlight-book-author">{group.author}</span>
                  </div>
                  
                  <button 
                    className="btn btn-secondary" 
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                    onClick={() => exportBookHighlights(bookId)}
                  >
                    <FileDown size={14} />
                    Markdown Olarak İndir
                  </button>
                </div>

                <div className="highlight-items-list">
                  {group.list.map(hl => (
                    <div key={hl.id} className="highlight-item">
                      <p className="highlight-text">{hl.text}</p>
                      
                      {hl.note && (
                        <div className="highlight-note">
                          <strong>Not: </strong> {hl.note}
                        </div>
                      )}
                      
                      <div className="highlight-meta">
                        <span>
                          {hl.percent ? `Kitap İlerlemesi: %${hl.percent}` : 'Konum Bilgisi Yok'}
                          {hl.chapter ? ` • Bölüm: ${hl.chapter}` : ''}
                          {` • Eklendi: ${new Date(hl.dateCreated).toLocaleDateString('tr-TR')}`}
                        </span>
                        
                        <button 
                          className="highlight-copy-btn"
                          onClick={() => handleCopy(hl.id, hl.text, hl.note)}
                        >
                          {copiedId === hl.id ? (
                            <>
                              <Check size={14} color="var(--success)" />
                              <span style={{ color: 'var(--success)' }}>Kopyalandı!</span>
                            </>
                          ) : (
                            <>
                              <Copy size={14} />
                              <span>Kopyala</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
