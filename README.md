# 📚 LibriStats

**E-okuyucu istatistik ve kitap takip uygulaması.** Kobo ve Xteink (CrossPoint) cihazlarınızdaki okuma verilerini içeri aktarıp; okuma sürelerinizi, serilerinizi, alıntılarınızı ve hedeflerinizi tek bir panoda analiz edin.

> 🔒 **Gizlilik önce:** Tüm verileriniz tamamen tarayıcınızda, `localStorage` içinde işlenir ve saklanır. Hiçbir veri sunucuya gönderilmez.

---

## ✨ Özellikler

- **İstatistik panosu** — toplam kitap, okuma süresi, okunan sayfa ve güncel okuma serisi (streak) gibi KPI'lar.
- **Okuma takvimi** — GitHub tarzı, son 1 yılın günlük okuma yoğunluğu ısı haritası.
- **Grafikler** — yıla göre aylık okuma dağılımı ve cihaz/format dağılımı.
- **Hedefler** — yıllık kitap ve günlük dakika hedefi belirleme ve takibi.
- **Kitaplığım** — arama, durum/format filtreleme, sıralama, puanlama, ilerleme güncelleme ve hızlı okuma günlüğü.
- **Alıntılar & Notlar** — Kobo'dan içeri aktarılan satır başları; kitap bazında veya toplu olarak Markdown dışa aktarma.
- **İçe/dışa aktarma** — Kobo `KoboReader.sqlite`, Xteink `.crosspoint` ZIP ve JSON yedekle/geri yükle desteği.
- **Demo verisi** — uygulamayı tek tıkla örnek verilerle deneyin.

## 🔌 Desteklenen Cihazlar

| Cihaz | Kaynak dosya | Nasıl elde edilir |
| --- | --- | --- |
| **Kobo** | `KoboReader.sqlite` | Cihazı USB ile bağlayın; gizli `.kobo` klasöründeki dosyayı yükleyin. Kitaplar, okuma süreleri ve alıntılar aktarılır. |
| **Xteink / CrossPoint** | `.crosspoint` klasörü (ZIP) | SD kart kökündeki gizli `.crosspoint` klasörünü ZIP'leyip yükleyin. Kitaplar ve okuma istatistikleri aktarılır. |
| **Manuel** | — | Fiziksel veya diğer formatlardaki kitapları "Kitaplarım" bölümünden elle ekleyin. |

> Kobo veritabanı, bundle boyutunu küçük tutmak için CDN'den yüklenen [`sql.js`](https://sql.js.org/) ile tarayıcıda ayrıştırılır.

## 🛠️ Teknolojiler

- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) (derleme & geliştirme sunucusu)
- [Chart.js](https://www.chartjs.org/) + [react-chartjs-2](https://react-chartjs-2.js.org/) (grafikler)
- [sql.js](https://sql.js.org/) (Kobo SQLite ayrıştırma) · [JSZip](https://stuk.github.io/jszip/) (Xteink ZIP)
- [lucide-react](https://lucide.dev/) (ikonlar)

## 🚀 Başlarken

Gereksinim: Node.js 18+ ve npm.

```bash
# Bağımlılıkları kur
npm install

# Geliştirme sunucusunu başlat (http://localhost:5173)
npm run dev

# Üretim için derle
npm run build

# Derlenmiş çıktıyı önizle
npm run preview

# Lint
npm run lint
```

## 📂 Proje Yapısı

```
src/
├── components/
│   ├── Dashboard.tsx        # KPI'lar, ısı haritası, grafikler, hedefler
│   ├── BookList.tsx         # Kitaplık: filtre, sıralama, detay & günlük
│   ├── HighlightsManager.tsx# Alıntılar ve Markdown dışa aktarma
│   ├── DataImporter.tsx     # Kobo / Xteink / yedek içe-dışa aktarma
│   └── ManualLogger.tsx     # Manuel kitap ekleme formu
├── utils/
│   ├── koboParser.ts        # KoboReader.sqlite ayrıştırıcı (sql.js)
│   └── xteinkParser.ts      # .crosspoint ikili dosya ayrıştırıcı (JSZip)
├── types/index.ts           # Book, Session, Highlight, ReadingGoal, AppState
├── App.tsx                  # Uygulama kabuğu, durum yönetimi, localStorage
└── main.tsx                 # Giriş noktası
```

## 🔐 Gizlilik

LibriStats bir sunucuya veri göndermez. İçeri aktardığınız tüm kitaplar, okuma kayıtları ve notlar yalnızca tarayıcınızın `localStorage` alanında tutulur. Verilerinizi istediğiniz zaman JSON olarak yedekleyebilir veya "Verileri Sıfırla" ile tamamen silebilirsiniz.

## 📝 Notlar

- Kobo ve Xteink yalnızca toplam okuma süresi tuttuğundan, ısı haritasındaki günlük seanslar bu toplamdan **yeniden üretilir** (tahminîdir); manuel eklenen seanslar gerçek tarihlidir.
- Kobo, yeniden akan (reflowable) EPUB'larda her zaman sayfa sayısı tutmaz; bu durumda sayfa sayısı için varsayılan bir değer kullanılır.
