import React, { useRef, useState } from 'react';
import { BookOpen, FolderArchive, FileCode, CheckCircle, AlertCircle, Database } from 'lucide-react';
import type { Book, Session, Highlight } from '../types';

interface DataImporterProps {
  onDataLoaded: (data: {
    books: Book[];
    sessions: Session[];
    highlights: Highlight[];
    source: 'kobo' | 'xteink' | 'manual';
  }) => void;
  onLoadDemoData: () => void;
  onImportBackup: (books: Book[], sessions: Session[], highlights: Highlight[]) => void;
  onExportBackup: () => void;
  currentSource: 'kobo' | 'xteink' | 'manual' | null;
  lastSynced: string | null;
}

export const DataImporter: React.FC<DataImporterProps> = ({
  onDataLoaded,
  onLoadDemoData,
  onImportBackup,
  onExportBackup,
  currentSource,
}) => {
  const koboInputRef = useRef<HTMLInputElement>(null);
  const xteinkInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleKoboFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading('Kobo Veritabanı Ayrıştırılıyor...');
    setError(null);
    setSuccess(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      // Loaded on demand so sql.js parsing code stays out of the initial bundle
      const { parseKoboDatabase } = await import('../utils/koboParser');
      const parsed = await parseKoboDatabase(arrayBuffer);
      
      onDataLoaded({
        books: parsed.books,
        sessions: parsed.sessions,
        highlights: parsed.highlights,
        source: 'kobo',
      });
      
      setSuccess(`Başarılı! Kobo veritabanından ${parsed.books.length} kitap ve ${parsed.highlights.length} alıntı yüklendi.`);
    } catch (err) {
      console.error(err);
      setError('Kobo veritabanı okunamadı. Doğru KoboReader.sqlite dosyasını seçtiğinizden emin olun.');
    } finally {
      setLoading(null);
    }
  };

  const handleXteinkFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading('Xteink/CrossPoint Dosyası Çözülüyor...');
    setError(null);
    setSuccess(null);

    try {
      // Loaded on demand so JSZip stays out of the initial bundle
      const { parseXteinkZip } = await import('../utils/xteinkParser');
      const parsed = await parseXteinkZip(file);
      onDataLoaded({
        books: parsed.books,
        sessions: parsed.sessions,
        highlights: [], // Xteink doesn't natively support highlights yet
        source: 'xteink',
      });
      setSuccess(`Başarılı! Xteink cihazınızdan ${parsed.books.length} kitap ve okuma istatistiği yüklendi.`);
    } catch (err) {
      console.error(err);
      setError('ZIP arşivi okunamadı. Lütfen .crosspoint klasörünü sıkıştırıp (ZIP) yüklediğinizden emin olun.');
    } finally {
      setLoading(null);
    }
  };

  const handleBackupFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading('Yedek JSON Dosyası Yükleniyor...');
    setError(null);
    setSuccess(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.books) && Array.isArray(parsed.sessions)) {
        onImportBackup(parsed.books, parsed.sessions, parsed.highlights || []);
        setSuccess('Yedek dosyasından tüm verileriniz başarıyla geri yüklendi.');
      } else {
        throw new Error('Geçersiz yedek dosyası yapısı.');
      }
    } catch (err) {
      console.error(err);
      setError('Yedek dosyası yüklenirken hata oluştu. Lütfen geçerli bir LibriStats JSON dosyası yükleyin.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="fade-in">
      <div className="dropzone-container">
        {/* Kobo Dropzone */}
        <div className="card dropzone" onClick={() => koboInputRef.current?.click()}>
          <input
            type="file"
            ref={koboInputRef}
            className="dropzone-file-input"
            accept=".sqlite,.sqlite3"
            onChange={handleKoboFileChange}
            disabled={loading !== null}
          />
          <div className="dropzone-icon">
            <BookOpen size={28} />
          </div>
          <h3>Kobo Cihazınızı Bağlayın</h3>
          <p>
            Kobo e-okuyucunuzu bilgisayara USB ile bağlayın ve içerisindeki gizli <code>.kobo</code> klasöründe yer alan <code>KoboReader.sqlite</code> dosyasını buraya yükleyin.
          </p>
        </div>

        {/* Xteink Dropzone */}
        <div className="card dropzone" onClick={() => xteinkInputRef.current?.click()}>
          <input
            type="file"
            ref={xteinkInputRef}
            className="dropzone-file-input"
            accept=".zip"
            onChange={handleXteinkFileChange}
            disabled={loading !== null}
          />
          <div className="dropzone-icon">
            <FolderArchive size={28} />
          </div>
          <h3>Xteink / CrossPoint ZIP Yükleyin</h3>
          <p>
            Xteink cihazınızın SD kartını bağlayın. SD kart kökündeki gizli <code>.crosspoint</code> klasörünü ZIP formatında arşivleyerek buraya yükleyin.
          </p>
        </div>
      </div>

      {/* Loading, Success and Error Indicators */}
      {loading && (
        <div className="card" style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '15px', borderColor: 'var(--accent-secondary)' }}>
          <div className="loader" style={{ border: '3px solid rgba(255,255,255,0.1)', borderTop: '3px solid var(--accent-secondary)', borderRadius: '50%', width: '24px', height: '24px', animation: 'spin 1s linear infinite' }} />
          <span>{loading}</span>
        </div>
      )}

      {success && (
        <div className="card" style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '15px', borderColor: 'var(--success)' }}>
          <CheckCircle size={24} color="var(--success)" />
          <span style={{ color: 'var(--success)', fontWeight: 500 }}>{success}</span>
        </div>
      )}

      {error && (
        <div className="card" style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '15px', borderColor: 'var(--error)' }}>
          <AlertCircle size={24} color="var(--error)" />
          <span style={{ color: 'var(--error)', fontWeight: 500 }}>{error}</span>
        </div>
      )}

      {/* Manual / Backup & Demo Row */}
      <div className="card" style={{ marginBottom: '30px' }}>
        <h3 style={{ marginBottom: '15px', fontWeight: 600 }}>Diğer Seçenekler</h3>
        <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={onLoadDemoData}>
            <Database size={16} />
            Demo Verisi Yükle
          </button>
          
          <button className="btn btn-secondary" onClick={onExportBackup} disabled={!currentSource}>
            <FileCode size={16} />
            Verileri Yedekle (JSON)
          </button>
          
          <button className="btn btn-secondary" onClick={() => backupInputRef.current?.click()}>
            <FileCode size={16} />
            Yedeği Geri Yükle (JSON)
          </button>
          
          <input
            type="file"
            ref={backupInputRef}
            className="dropzone-file-input"
            accept=".json"
            onChange={handleBackupFileChange}
          />
        </div>

        <div className="guide-card card">
          <h4>Kullanım Rehberi & İpuçları:</h4>
          <ol>
            <li>Verileriniz <strong>tamamen yerel olarak tarayıcınızda</strong> işlenir. Sunucularımıza hiçbir veri gönderilmez, tamamen güvenli ve gizlidir.</li>
            <li>Kobo veritabanını yüklediğinizde, kitaplarınızla beraber altını çizdiğiniz satırlar ve notlarınız da otomatik olarak içeri aktarılır.</li>
            <li>Xteink için <code>.crosspoint</code> klasörünü ZIP yaparken içinde <code>global_stats.bin</code> ve <code>epub_xxx/book.bin</code> dosyalarının olmasına dikkat edin.</li>
            <li>Okuduğunuz fiziksel veya diğer formatlardaki kitapları yan menüdeki "Kitaplarım" bölümünden manuel olarak da ekleyip takip edebilirsiniz.</li>
          </ol>
        </div>
      </div>
      
      {/* Keyframe injection for loader spinner */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
