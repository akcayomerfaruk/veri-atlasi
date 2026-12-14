# Veri Atlası

**Veri Atlası**, CSV veri setlerini doğrudan tarayıcı içinde incelemek, sütun dağılımlarını görselleştirmek, otomatik veri kalitesi bulgularını değerlendirmek ve veri setine ya da sütunlara özel notlar tutmak için geliştirilmiş yerel bir web uygulamasıdır.

## Canlı Uygulama

- **Canlı site:** https://veri-atlasi.netlify.app

*(Uygulama ilk açıldığında 1.500 satır ve 19 sütundan oluşan kurgusal `e_ticaret_2025.csv` örnek veri seti ve 4 örnek inceleme notu ile gelir.)*

---

## Amaç

Küçük ve orta ölçekli CSV dosyalarını harici bir sunucuya yüklemeden hızlıca tanımak; eksik değerler, tekrarlanan kayıtlar, aykırı değer adayları ve sütun türü sorunları gibi veri kalitesi risklerini erken aşamada görünür kılmaktır. Tüm inceleme süreci tek bir çalışma alanında toplanır ve alınan notlar sonraki oturumlar için tarayıcıda saklanır.

---

## Temel Özellikler

- **Genel Bakış:** Satır/sütun sayısı, eksik hücre ve tekrarlanan satır metrikleri; sütun bazlı etkileşimli değer dağılımı grafikleri ve veri kalitesi doluluk özeti.
- **Etkileşimli Veri Önizleme:** Sayfalama, sayfa atlama, çoklu koşul destekli filtreleme (`Tümü` / `Herhangi biri`), sütun görünürlüğü seçimi ve sütun bazlı artan/azalan/özgün sıralama.
- **Sütun Analizi:** Her sütun için otomatik tür çıkarımı (`Sayısal`, `Kategorik`, `Tarih`, `Kimlik`, `Metin`, `Boş`), elle tür değiştirme, histogram, değer sıklığı, kümülatif dağılım, kutu grafiği (çeyrekler ve aykırı değer adayları), kimlik tekrar analizi ve örnek değerler.
- **Otomatik Veri Bulguları:** 5 temel kontrol (**Eksik değerler**, **Tekrarlanan satırlar**, **Boş ve sabit sütunlar**, **Aykırı değer adayları**, **Aynı içerikli sütunlar**), etkilenen kayıtların kaynak satır numaralarıyla listelenmesi ve bağlama göre koşullu öneriler.
- **İnceleme Notları:** Veri seti geneline veya tek bir sütuna bağlı not oluşturma, düzenleme, silme, kapsam/metin araması, sıralama ve birden fazla sekmede açıkken çakışma uyarısı.
- **Veri Seti Kütüphanesi:** Birden fazla CSV dosyasını tarayıcıda saklama, arama, sıralama, aktif veri seti değiştirme ve silme.

---

## Ekran Görüntüleri

| Genel Bakış | Sütunlar |
| :---: | :---: |
| ![Genel Bakış](docs/screenshots/01-genel-bakis.png) | ![Sütunlar](docs/screenshots/02-sutunlar.png) |

| Veri Bulguları | Notlar |
| :---: | :---: |
| ![Veri Bulguları](docs/screenshots/03-veri-bulgulari.png) | ![Notlar](docs/screenshots/04-notlar.png) |

---

## Teknolojiler

- **Arayüz:** React 19, TypeScript 6, Vite 8
- **Stil:** Saf CSS (Vanilla CSS — harici CSS çatısı kullanılmadan özel değişkenler ve bileşen bazlı stil dosyaları)
- **CSV Ayrıştırma:** PapaParse
- **İkon ve Yazı Tipi:** Lucide React, `@fontsource-variable/manrope`
- **Arka Plan İşleme:** Web Workers (`analysis.worker.ts`, `findings.worker.ts`)
- **Yerel Depolama:** IndexedDB ve `localStorage`
- **Test ve Otomasyon:** Playwright

---

## Kurulum ve Çalıştırma

Gereksinim: **Node.js 22.12** veya daha yeni bir sürüm.

```bash
# Bağımlılıkları kur
npm install

# Geliştirme sunucusunu başlat
npm run dev

# Tip kontrolü ve üretim derlemesi oluştur (dist/)
npm run build

# Üretim derlemesini yerelde önizle
npm run preview

# Playwright testlerini çalıştır
npm test
```

İsteğe bağlı olarak dört sekmenin `1440×900` ekran görüntülerini `docs/screenshots/` altına yeniden üretmek için:

```bash
npm run screenshots
```

---

## Mimari (Klasör Yapısı)

```text
.
├── docs/
│   └── screenshots/          # 4 sekmenin README ekran görüntüleri
├── public/
│   └── favicon.png           # Uygulama simgesi
├── scripts/
│   └── screenshots.mjs       # Playwright ekran görüntüsü üretim betiği
├── src/
│   ├── components/
│   │   ├── preview/          # Önizleme tablosu, filtre, tarih seçici, sayfalama
│   │   ├── DatasetOverview.tsx
│   │   ├── ColumnDetails.tsx
│   │   ├── DatasetFindings.tsx
│   │   ├── DatasetNotes.tsx
│   │   └── ...               # Grafikler, diyaloglar, seçiciler ve saf CSS dosyaları
│   ├── data/
│   │   ├── analysis.ts       # Web Worker üzerinden CSV okuma ve profil oluşturma
│   │   ├── analysis.worker.ts
│   │   ├── columnTypes.ts    # Sütun türü çıkarımı ve geçerli tarih doğrulaması
│   │   ├── columnStatistics.ts
│   │   ├── csv.ts            # PapaParse ayrıştırma ve başlık/satır doğrulaması
│   │   ├── demo.ts           # Örnek e-ticaret veri seti ve başlangıç notları
│   │   ├── findings.ts       # 5 otomatik veri kalitesi kontrolü
│   │   ├── findings.worker.ts
│   │   ├── findingAdvice.ts  # Bulgulara özel koşullu öneri metinleri
│   │   ├── profile.ts        # Sayısal özetler, dağılım aralıkları ve profilleme
│   │   ├── storage.ts        # IndexedDB ve localStorage kalıcılık katmanı
│   │   └── workspace.ts      # Çalışma alanı ve not güncelleme/çakışma mantığı
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── tests/                    # Playwright regresyon testleri (*.spec.ts)
├── index.html
├── package.json
├── playwright.config.ts
├── tsconfig.json
└── vite.config.ts
```

---

## Veri Gizliliği ve Yerel Depolama

- **Veriler tarayıcıdan çıkmaz:** Uygulamanın herhangi bir arka uç sunucusu veya dış API çağrısı yoktur. CSV ayrıştırma, istatistik hesaplama ve veri bulguları tamamen kullanıcının tarayıcısında (Web Worker'lar aracılığıyla) çalışır.
- **Kalıcılık:** Yüklenen veri setleri, hesaplanan sütun profilleri, elle değiştirilen sütun türleri ve notlar tarayıcının **IndexedDB** (`veri-atlasi`) deposunda; son açılan aktif veri seti kimliği ise **`localStorage`** (`veri-atlasi.active.v1`) içinde saklanır.
- **Tekrar yükleme ve çakışma koruması:** Aynı dosya içeriği yeniden yüklendiğinde önceki sütun seçimleri ve notlar korunur. Depolama kotası aşılırsa uygulama çökmeden bellek içinde çalışmaya devam eder. Kayıtlar yalnızca kullanılan tarayıcı profiline ve site adresine bağlıdır.

---

## Analiz Yöntemleri ve Sınırlamalar

### Analiz Yöntemleri
- **CSV Okuma:** İlk satır başlık kabul edilir; virgül (`,`), noktalı virgül (`;`) ve sekme (`\t`) ayırıcıları ile UTF-8 ve Windows-1254 karakter kodlamaları desteklenir.
- **Sütun Türü Çıkarımı:** Tarih biçimi tutarlılığı, kimlik adı/kod desenleri, sayısal ayrıştırma (ondalık virgül ve Türkçe binlik ayırıcı desteği), kategori benzersizlik oranı ve metin uzunluğu dikkate alınarak 6 türden biri atanır.
- **Sayısal Özetler ve Aykırı Değerler:** Ortalama, medyan, örneklem standart sapması, düzeltilmiş örneklem çarpıklığı, alt/üst çeyrekler (%25 / %75) ve çeyrekler arası açıklık (IQR) hesaplanır. Alt ve üst çeyreklerden `1,5 × IQR` dışında kalan değerler *aykırı değer adayı* olarak işaretlenir.
- **Eksik Değerler ve Tekrarlar:** Boş veya yalnızca boşluk içeren hücreler eksik sayılır; `N/A`, `null`, `-` gibi olası eksik işaretleri ayrıca raporlanır. Tekrarlanan satır sayısı, tüm hücreleri bire bir aynı olan satırların ilkinden sonraki kopyalarını sayar.

### Sınırlamalar
- **Dosya boyutu sınırı:** En fazla **15 MB** boyutundaki tekil `.csv` dosyaları kabul edilir.
- **Uzun tamsayılar:** JavaScript güvenli tamsayı aralığını aşan değerler, uzun kimlik/kod numaralarında yuvarlama hatasını önlemek için metin olarak korunur.
- **İstatistiksel adaylar:** Aykırı değer adayları ve olası eksik işaretleri otomatik olarak silinmez veya değiştirilmez; kesin hata tespiti yerine inceleme önceliği sunar.
- **Tarayıcıya bağlı depolama:** Veriler yalnızca yerel tarayıcıda tutulur; tarayıcı verileri temizlendiğinde veya farklı bir cihazdan girildiğinde yerel kayıtlar taşınmaz.

---

## Testler

Projede Playwright ile yazılmış 8 test dosyasında toplam **69 regresyon testi** bulunur (`charts`, `columns`, `dataset`, `dialog`, `findings`, `notes`, `preview`, `workspace`). Testler, üretim derlemesini ayrı bir yerel portta (`127.0.0.1:4237`) ve temiz tarayıcı bağlamlarında çalıştırır.

```bash
# İlk kurulumda Chromium tarayıcısını indir
npx playwright install chromium

# Tüm testleri çalıştır
npm test
```

---

## Yapay Zekânın Geliştirme Sürecinde Kullanımı

Bu projenin geliştirme sürecinde farklı aşamalarda aşağıdaki yapay zekâ araçlarından yararlanılmıştır:

- **Planlama:** Claude Opus
- **Kod üretimi:** Codex Astra ve Sol
- **Hata ayıklama ve gözden geçirme:** Claude Sonnet ve Gemini Carbon
