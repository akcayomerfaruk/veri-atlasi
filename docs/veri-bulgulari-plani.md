# Veri Bulguları — Uygulama Planı

Bu plan, **Veri bulguları** sekmesini "x sütununda şu sorun var, şu kayıtlarda, şunu yapabilirsin" diyen bir sekmeye dönüştürür. Plan 7 adımdan oluşur. Her adım ayrı bir sohbette uygulanır. Adımlar sırayla yapılmalı, çünkü her adım bir öncekinin üstüne kurulur.

---

## 0. Ortak bağlam (her adımda geçerli)

**Proje.** Veri Atlası, CSV dosyalarını tarayıcıda inceleyen bir React 19 + Vite + TypeScript uygulamasıdır. Arka uç yoktur. Veriler IndexedDB'de saklanır. Dört sekmesi vardır: Genel bakış, Sütunlar, **Veri bulguları** (iç anahtar `quality`) ve Notlar.

**Veri bulgularıyla ilgili dosyalar**

| Dosya | Görevi |
|---|---|
| `src/data/findings.ts` | `checks` listesi (anahtar, başlık, varsayılan öneri), `Finding` tipi, `inspectDataset(data, check)`, `compareColumns(...)` |
| `src/data/findingAdvice.ts` | `advice(dataset, check, item, fallback)`: `[olgu, öneri]` döndürür |
| `src/data/findings.worker.ts` | Tüm kontrolleri Worker'da çalıştırır. `missing`, `outlier` ve `repeat` sonuçlarını kayıt sayısına göre sıralar |
| `src/components/useFindings.ts` | Worker'ı çağırır, sonucu `WeakMap` önbelleğinde tutar |
| `src/components/DatasetFindings.tsx` | Sekme arayüzü: sol menü (`groups`), `Analysis`, `Review`, `Comparison` ve `icons`, `tips`, `headings`, `eligible()`, `summary()` tabloları |
| `src/components/FindingRecords.tsx` | "Kayıtları görüntüle · N" tablosu |
| `src/components/findings.css` | Sekme stilleri |
| `tests/findings.spec.ts` | Playwright testleri. İlk ve üçüncü test saf fonksiyon testidir, sayfa açmaz |

**Yardımcılar.** Şunları kullan, yenilerini yazma:

- `src/data/format.ts`: `formatNumber`, `formatPercent(value, total)` ("%3,47" biçimi), `foldSearch` (Türkçe küçük harf, aksan silme, ı→i)
- `src/data/profile.ts`: `parseNumericValue(value, decimalComma)`, `outlierBounds(summary, present)`
- `src/data/columnTypes.ts`: `dateKey(value)` (geçerli tarih için `YYYY-MM-DD`, değilse `null`)
- Ondalık virgül kuralı: `const decimalComma = data.delimiter !== ','`

**Demo veri.** `src/data/demo.ts` içindeki `demo` 1.500 satır ve 19 sütundan oluşur. Sütun sırası şöyledir:

`0 Sipariş No (id) · 1 Sipariş Tarihi (date) · 2 Şehir · 3 Bölge · 4 Ürün Kategorisi · 5 Ödeme Yöntemi · 6 Müşteri Yaşı (number) · 7 Ürün Adedi · 8 Birim Fiyat · 9 İndirim Oranı (%) · 10 Toplam Tutar · 11 Teslimat Süresi · 12 Müşteri Yorumu (text) · 13 İade Durumu · 14 Kupon Kodu (empty) · 15 Teslimat Tarihi (category) · 16 Fatura Şehri · 17 Satış Kanalı · 18 Müşteri Kodu (id)`

Satır numaraları 0 tabanlıdır, arayüzde +1 gösterilir.

**Bugünkü çıktı (değişiklikten önce).** Eksik değerler: Yaş 52, Teslimat Süresi 41, Yorum 250. Tekrar: 12 grup. Boş sütun: Kupon Kodu. Sabit sütun: Satış Kanalı = Online. Aykırı değer: Birim Fiyat 132, Toplam Tutar 115, Teslimat Süresi 66. Aynı içerik: Şehir = Fatura Şehri. İşaret: Yorum'da "N/A" (satır 1403). Yazım: "Oyuncak" (165) / "OYUNCAK" (1, satır 1400). Biçim: Teslimat Tarihi'nde "31.02.2025" (satır 1401) ve "GG.AA.YYYY" biçiminde 1 kayıt (satır 1402).

**Sabit kurallar**

- Yapay zekâ veya dış API kullanılmaz. Her şey yerel kodla çalışır. Yeni npm paketi eklenmez.
- Arayüz ve öneri metinleri Türkçe, kısa ve **koşullu** olur ("doğrulanırsa…", "değerlendirebilirsin", "olabilir"). Kesin hüküm verilmez.
- Sayılar `formatNumber`, oranlar `formatPercent` ile yazılır.
- **Dokunulmayacaklar:** `profile.ts` içindeki `profileData` ve `inferKind` sonuçları (Sütunlar sekmesi bunlara dayanır), `currentProfileVersion`, `demo.ts` ve `legacyDemo.ts` içeriği, `storage.ts` ve `workspace.ts` (kayıtlı veriler ve notlar), Genel bakış, Sütunlar ve Notlar bileşenleri.
- Sütun türü kararı Veri bulguları içinde yerel olarak verilir. `ColumnProfile` değiştirilmez.

**Komutlar**

- Tür denetimi: `npx tsc --noEmit`
- Bulgu testleri: `npx playwright test tests/findings.spec.ts` (önce derleme yapar, 1–2 dakika sürer)
- Tüm testler (yalnızca 7. adımda): `npm test`

---

## Adım 1 — Temizlik

**Amaç.** Gemini döneminden kalan dosyaları ve satırları kaldırmak, depoya girmemesi gereken klasörleri `.gitignore` dosyasına eklemek.

**Değişecek dosyalar**

- Sil: `.env`, boş `api/` ve `server/` klasörleri.
- `README.md`: "Eski hazırlık planları tarayıcı kayıtlarında korunur." satırını sil.
- `.gitignore`: `output/` satırını ekle. `test-results/` ve `.test-dist/` zaten listede.

**Dokunulmayacaklar.** `storage.ts` içindeki `roles` geçişi ve `tests/workspace.spec.ts` içindeki `plan` testi kalır. Eski kayıtların açılmasını güvenceye alıyorlar.

**Kabul ölçütleri**

- [x] `.env`, `api/` ve `server/` yok.
- [x] `npx tsc --noEmit` hatasız.
- [x] Proje genelinde "gemini" araması (büyük/küçük harf duyarsız; `node_modules`, `output` ve `docs` hariç) sonuç vermiyor.

**Kullanıcıya not.** Silinen anahtarı Google AI Studio'dan iptal etmek kullanıcının işidir. Model bunu yapamaz, sadece hatırlatır.

**Model.** Hızlı Gemini, Low/Medium.

---

## Adım 2 — `findings.ts` dosyasını kontrol başına fonksiyonlara bölme (davranış değişmez)

**Amaç.** 100 satırlık `inspectDataset` fonksiyonunu okunabilir, kontrol başına ayrı fonksiyonlara bölmek. **Çıktı birebir aynı kalır.** Bu adım sonraki adımları kolaylaştırır.

**Değişecek dosyalar**

- `src/data/findings.ts`
- Yeni test bloğu: `tests/findings.spec.ts`

**Yapılacak değişiklik**

```ts
// findings.ts — hedef yapı
export function inspectDataset(data: Dataset, check: Check): Finding[] {
  switch (check) {
    case 'missing':  return findMissing(data)
    case 'repeat':   return findRepeatedRows(data)
    case 'constant': return findConstantColumns(data)
    case 'outlier':  return findOutliers(data)
    case 'equal':    return findEqualColumns(data)
    case 'marker':   return findMissingMarkers(data)
    case 'spelling': return findSpellingVariants(data)
    case 'format':   return findFormatIssues(data)
  }
}
```

- Her fonksiyon tek bir kontrolü yapar. Fonksiyonlar en fazla yaklaşık 40 satır olur. Açıklayıcı değişken adları kullanılır (`v`, `c` yerine `value`, `column`).
- Ortak yardımcılar dosyanın üstünde durur: `presentValues(data, index)`, `groupVariants(...)`, `oneEditApart(...)`.
- `checks`, `Check`, `Finding` ve `compareColumns` dışa aktarımları ile imzaları **aynı kalır**.

**Kabul ölçütleri ve testler**

- [x] Mevcut testler değişmeden geçer.
- [x] Yeni test (saf fonksiyon): değişiklikten **önce**, demo için her kontrolün `inspectDataset` çıktısını `JSON.stringify` ile bir değişkene sabitle. Değişiklikten sonra çıktının aynı kaldığını doğrula. Pratik yol şudur: önce yalnızca özet sayılarla bir test yaz ve çalıştır, sonra bölmeyi yap. Özet sayılar şunlardır: bulgu sayısı, `rows` uzunluklarının toplamı ve başlıklar. Beklenen değerler: missing 3 bulgu (52/41/250), repeat 12, constant 2, outlier 3 (132/115/66), equal 1, marker 1, spelling 1 (166 satır), format 2 (1 ve 1.499 satır).

**Model.** En güçlü Gemini, Medium/High. Davranışı bozmadan yeniden yapılandırma gerektiriyor.

---

## Adım 3 — Kanıt düzeltmeleri

**Amaç.** Bulguların doğru sütunlarda çalışmasını ve kayıt listesinin **yalnızca sorunlu satırları** göstermesini sağlamak.

**Değişecek dosyalar**

- `src/data/findings.ts`
- `src/data/findingAdvice.ts`: yalnızca yeni alanların okunması
- `src/components/DatasetFindings.tsx`: yalnızca aykırı değer sınırı gösterimi
- `tests/findings.spec.ts`

### 3.1 `Finding` tipine isteğe bağlı alanlar ekle

```ts
export interface Finding {
  title: string
  columns: number[]
  rows: number[]                                 // YALNIZCA incelenmesi gereken satırlar
  detail: string
  issue?: string
  variants?: { value: string; count: number }[]  // çoktan aza sıralı; ilki çoğunluk
  majority?: string                              // önerilen ortak yazım/biçim
}
```

### 3.2 Yazım kontrolü daha geniş ve Türkçeye uygun

- Kontrolün uygulanacağı sütunlar: `kind === 'category'` **veya** şu koşulların hepsini sağlayan `kind === 'text'` sütunları:
  - benzersiz değer sayısı ≤ 200,
  - dolu değerlerin ortalama uzunluğu ≤ 30 karakter,
  - hiçbir değerde 5'ten fazla kelime yok.

  `id`, `number`, `date` ve `empty` türleri hariç tutulur. Böylece serbest yorum sütunları elenir.
- Gruplama anahtarı: `foldSearch(value).replace(/\s+/g, ' ')`. Bu anahtar `Ankara`, `ankara` ve `"Ankara "` değerlerini bir araya getirir. `İzmir`, `Izmir` ve `izmir` değerlerini de (ı→i dönüşümüyle) birleştirir.
- Grupta 2 veya daha fazla farklı ham yazım varsa bulgu oluşur. Kenar boşluğu olan tek bir yazım da bulgudur.
- `variants`: ham yazımlar sayılarıyla, çoktan aza sıralı. `majority = variants[0].value.trim()`.
- **`rows`: çoğunluk yazımı dışındaki tüm satırlar.** Çoğunluk yazımında kenar boşluğu varsa o satırlar da dahil edilir.
- Tek karakter farkı (`oneEditApart`) taraması aynen kalır. Bu taramada `rows` olarak **daha az görülen etiketin** satırları kullanılır.

### 3.3 Biçim kontrolünde yalnızca azınlık biçimi

- "Birden fazla biçim" bulgusunda `variants` biçim desenleri olur, örneğin `YYYY-00-00` (1.498) ve `00.00.YYYY` (1). `majority` en sık desendir.
- **`rows`: yalnızca çoğunluk deseni dışındaki satırlar.** Demoda bu 1 satırdır (1402), bugün 1.499.
- "Geçersiz veya tanınmayan tarih" ve "Sayısal değer bekleniyor" bulguları aynen kalır.

### 3.4 "Çoğunluğu sayısal" sütunlar

Yeni yardımcı fonksiyon:

```ts
// Sütunun dolu değerlerinin en az %90'ı sayıysa ve en az 4 sayı varsa
// sayısal bir görünüm döndürür. Sayı olmayan değerler ayrıca listelenir.
export function numericView(data: Dataset, index: number):
  { sorted: number[]; summary: NumericSummary; nonNumericRows: number[] } | null
```

- `column.kind` değeri `id` veya `date` ise `null` döner. `column.numeric` zaten doluysa onu kullanır, `nonNumericRows` boş olur.
- Özet için `profile.ts` içindeki `summarize` fonksiyonunu `export` et. Bu, mevcut davranışı değiştirmez.
- **Aykırı değer kontrolü** `column.numeric ?? numericView(...)?.summary` üzerinden çalışır. Böylece "bilinmiyor" değeri içeren bir yaş sütununda `999` yakalanır.
- `findingAdvice.ts` içinde eksik değer önerisi için aynı mantık kullanılır: `numericView` dolu ise sütun sayısal kabul edilir (metin önerisi verilmez).

### 3.5 Aykırı değer sınırının gösterimi

Sütunun en küçük değeri 0 veya üstüyse ve `lowerFence < 0` ise alt sınır gösterilmez. Detay metni şu olur: `"N aday · üst sınır X (tüm değerler 0 veya üstünde olduğu için alt sınır uygulanmadı)"`. "Alt sınırın altı" sekmesi bu durumda gizlenir.

### 3.6 Gizli eksik işaretlerini eksik değerlere bağlama

- Eksik değer bulgusu oluşurken aynı sütunda işaret değerleri (`markers` kümesi) varsa detay metnine eklenir: `"250 eksik · %16,67 · ayrıca 1 olası işaret (N/A)"`.
- Hiç boş hücresi olmayıp yalnızca işaret içeren sütunlar eksik bulgusu **oluşturmaz**, onlar işaret kontrolünde kalır.
- `rows` yalnızca gerçekten boş satırlardır. Mevcut test (`isaret` → `[1]`) bozulmaz.

**Örnek test CSV'si** (`tests/findings.spec.ts` içine ekle):

```
id;yas;sehir;tarih;skor;durum
1;25;Ankara;2025-01-01;3;aktif
2;;ankara;01.02.2025;1;Aktif
3;31;Ankara ;2025-13-01;0;pasif
4;bilinmiyor;İstanbul;2025-02-28;2;aktif
5;40;istanbul;2025-03-01;-;aktif
6;999;Izmir;2025-03-02;5;aktif
7;28;İzmir;2025-03-03;6;aktif
8;27;İzmir;2025-03-04;7;aktif
9;33;İzmir;2025-03-05;4;aktif
```

**Beklenen sonuçlar**

| Kontrol | Beklenen |
|---|---|
| spelling | `sehir` sütunu için 3 bulgu (ankara, istanbul ve izmir grupları). Ankara grubunda `rows` = `[1, 2]`, `majority` = "Ankara". İzmir grubunda `rows` = `[5]` (Izmir). `durum` için `rows` = `[1]` |
| outlier | `yas` sütununda satır 5 (999) aday |
| demo spelling | `rows` = `[1400]` (1 satır) |
| demo format | çoklu biçim bulgusunun `rows` değeri = `[1402]` |
| demo missing | Müşteri Yorumu detayında "N/A" geçer |

**Kabul ölçütleri**

- [x] Yukarıdaki test ve mevcut testler geçer.
- [x] Adım 2'deki özet testinde yalnızca **bilinçli değişen** değerler güncellenir: spelling 166→1, format 1.499→1. Değişiklik test içinde yorumla açıklanır.
- [x] Sütunlar sekmesinde hiçbir sütunun türü veya istatistiği değişmez.

**Model.** En güçlü Gemini, High. Yalnızca bu adım için Claude limiti varsa Sonnet Medium.

---

## Adım 4 — Veriye özgü öneriler

**Amaç.** "Ne yapabilirsin?" metni her bulguda o sütunun gerçek sayılarını ve somut bir düzeltme örneğini göstersin.

**Değişecek dosyalar**

- `src/data/findingAdvice.ts` (yeniden yazılır, kontrol başına bir fonksiyon)
- `tests/findings.spec.ts`

`advice()` imzası ve `[olgu, öneri]` dönüşü aynı kalır.

**Kurallar ve metin şablonları.** Köşeli parantezli yerler hesaplanır.

**missing (eksik değerler).** Ortak giriş cümlesi: `"Eksikliğin anlamını araştır."` Bu cümle bir testte aranıyor, **korunmalı**. Ardından ilk uyan kural kullanılır:

1. Eksik oranı ≥ %50 ise: `"Kayıtların [%oran] kadarı boş. Önce veri aktarımını kontrol et; alan kullanılmıyorsa sütunu analizden çıkarmayı değerlendirebilirsin."`
2. Sayısal sütun (`column.numeric` veya `numericView`):
   - Varsayılan: `"Doldurma gerekiyorsa medyanı ([medyan]) değerlendirebilirsin."` "medyanı" kelimesi bir testte aranıyor.
   - |çarpıklık| ≥ 1 veya aykırı değer adayı varsa ekle: `"Ortalama ([ortalama]) uç değerlerden etkilendiği için medyan daha güvenli olabilir."`
   - Aksi hâlde ekle: `"Ortalama ([ortalama]) medyana yakın; ikisi de makul olabilir."`
3. Kategorik sütun: `"En sık değer '[mod]' ([%pay]). Doldurma gerekiyorsa bu değeri ya da ayrı bir 'Bilinmiyor' kategorisini değerlendirebilirsin."` Mod, ham değer frekanslarından hesaplanır.
4. Metin sütunu: `"Bu alan isteğe bağlıysa boş bırakabilirsin; uydurulmuş metin analizleri yanıltabilir."`
5. Tarih ve kimlik sütunları: mevcut metinler kalır.
6. Eksik oranı < %5 ise ve 1. kural uymadıysa sona ekle: `"Oran düşük olduğu için bu [n] kaydı analiz dışında bırakmak da bir seçenek."`
7. Adım 3.6'daki işaretler varsa sona ekle: `"[işaretler] da eksik sayılırsa oran [%yeni] olur."`

**repeat (tekrarlanan satırlar)**

- Olgu: `"[k] kopya · Kayıtlar [satır listesi]"`
- Öneri: `"Aynı işlemin mükerrer kaydı olduğu doğrulanırsa bir kopyasını tutabilirsin. Veri setinde toplam [grup] grup ve [fazla] fazladan kopya var; hepsi kaldırılırsa [satır − fazla] satır kalır."`

**constant (boş ve sabit sütunlar).** Mevcut metinler kalır.

**outlier (aykırı değer adayları).** Olgu mevcut detay metnidir. Öneri, ilk uyan kurala göre seçilir:

- Adaylar dolu kayıtların %5'inden fazlası ve çarpıklık ≥ 1 ise: `"Dağılım sağa çarpık; adayların çoğu gerçek yüksek değerler olabilir. Değerleri gruplara (ör. kategori) göre ya da logaritmik ölçekte incelemeyi değerlendirebilirsin."`
- Aday sayısı ≤ 5 ise: `"Az sayıda aday var: [ilk 3 değer]. Kaynak kaydı ve ölçü birimini kontrol et; giriş hatası doğrulanırsa düzeltebilir, geçerliyse koruyabilirsin."`
- Diğer durumlar: mevcut metin.

Her durumda sona eklenir: `"Oran dolu kayıtlar üzerinden hesaplandı."`

**equal (aynı içerikli sütunlar)**

`"'[B]' sütunu '[A]' ile [n] kayıtta birebir aynı. Aynı bilgiyi taşıdıkları doğrulanırsa '[B]' sütununu analizden çıkarmayı değerlendirebilirsin."` Burada A ilk sütun, B ikinci sütundur.

**marker (olası eksik değer işaretleri)**

`"[işaretler ve sayıları] eksiklik anlamına geliyorsa bu hücreleri boş kabul edebilirsin; sütunun eksik oranı [%eski] → [%yeni] olur."` Eğer `numericView` yalnızca bu işaretler yüzünden `null` dönüyorsa (işaretler çıkarıldığında %100 sayı kalıyorsa) şu eklenir: `"Bu işaretler çıkarılırsa sütun sayısal olarak incelenebilir."`

**spelling (yazım ve boşluk farkları)**

`"[azınlık yazımlar ve sayıları] yazımlarını çoğunluk yazımı '[majority]' ([n]) ile birleştirmeyi değerlendirebilirsin."` Yalnızca boşluk farkı varsa: `"Baştaki/sondaki boşlukları silmek yeterli olabilir."`

**format (tür ve biçim tutarlılığı)**

- Çoklu tarih biçimi: `"[n] kayıt '[desen]' biçiminde. Çoğunluk biçimi '[majority]'; örneğin '[ilk azınlık değer]' → '[dönüştürülmüş hali]'."` Dönüşüm için `dateKey` kullanılır.
- Geçersiz tarih: `"'[değer]' takvimde geçerli bir tarih değil. Kaynak kayıttan doğrulayıp düzeltebilirsin."`
- Sayısal değer bekleniyor: `"'[değer]' sayıya çevrilemedi. Ondalık/binlik ayırıcıyı ya da metin girişini kontrol et."`
- Çoklu ondalık ayırıcı: `"Hem virgül hem nokta kullanılmış. Tek bir ondalık ayırıcıya dönüştürmeyi değerlendirebilirsin."`

**Kabul ölçütleri ve testler** (saf fonksiyon, demo ile)

| Durum | Bulgu | Önerinin içermesi gereken |
|---|---|---|
| [x] | Müşteri Yaşı eksik | "medyanı (45)" ve "Ortalama" |
| [x] | Müşteri Yorumu eksik | "isteğe bağlıysa" ve "N/A" |
| [x] | Tekrar | "1.488 satır kalır" |
| [x] | Aynı içerik | "'Fatura Şehri'" |
| [x] | Yazım | "'Oyuncak'" |
| [x] | Biçim | "→ '2025-" |
| [x] | Birim Fiyat aykırı | "sağa çarpık". Çarpıklık koşulu sağlanmazsa test bu durumu kontrol edip uygun metni bekler |

- [x] Mevcut UI testleri ("Eksikliğin anlamını araştır", "medyanı") geçer.

**Model.** Hızlı veya güçlü Gemini, Medium.

---

## Adım 5 — Yeni kontroller: kimlik tekrarı ve mantıksal aralık

**Amaç.** Kısmi tekrarları yakalamak (aynı kimlikle farklı içerik) ve imkânsız değerleri (negatif fiyat, 150 yaş gibi) işaretlemek.

**Değişecek dosyalar**

- `src/data/findings.ts`: `checks` listesine 2 yeni kayıt ve 2 yeni fonksiyon
- `src/data/findingAdvice.ts`
- `src/components/DatasetFindings.tsx`: `icons`, `tips`, `headings` ve `eligible()` girdileri. `summary()` varsayılan dalı yeterli.
- `tests/findings.spec.ts`

`findings.worker.ts` tüm `checks` listesini zaten döngüyle işler. Sadece `key` sonuçlarının satır sayısına göre sıralanmasını ekle.

### 5.1 `key`: Kimlik tekrarları

- `checks` girdisi: `['key', 'Kimlik tekrarları', 'Bu sütun her kayıtta benzersiz olmalıysa tekrarları kaynaktan doğrula.']`
- Uygulandığı sütunlar: `kind === 'id'`.
- Bir sütunda 1'den fazla geçen dolu değerler varsa o sütun için tek bir bulgu oluşur:
  - `rows`: bu değerlerin geçtiği tüm satırlar
  - `detail`: `"[d] değer tekrar ediyor · [r] kayıt"`
- Ayrıca hesapla:
  - **tam tekrar**: aynı kimliğe sahip satırların tamamı birebir aynı
  - **kısmi**: aynı kimlik, en az bir alanı farklı

  Bu iki sayıyı `issue` alanında `"[t] tam tekrar, [k] kısmi çakışma"` biçiminde tut.
- Öneri:
  - Kısmi çakışma varsa: `"[k] kimlik farklı içerikle tekrar ediyor. Kimlik benzersiz olmalıysa bu kayıtları kaynaktan doğrula; aynı kişinin/ürünün birden çok işlemi olabilir."`
  - Yalnızca tam tekrar varsa: `"Tekrarların tamamı birebir aynı satırlar; 'Tekrarlanan satırlar' kontrolüyle birlikte ele alabilirsin."`
- İkon: `KeyRound`. Tip açıklaması: `"Kimlik türündeki sütunlarda birden fazla geçen değerler aranır."`
- Demo beklentisi: `Sipariş No` için 12 değer, 0 kısmi. `Müşteri Kodu` için kısmi çakışma ≥ 1 (M-1400; satır 1400 ve 1401).

### 5.2 `range`: Mantıksal aralık dışı değerler

- `checks` girdisi: `['range', 'Mantıksal aralık dışı değerler', 'Değerin kaynağını kontrol et; giriş hatası doğrulanırsa düzeltebilirsin.']`
- Uygulandığı sütunlar: sayısal sütunlar (`column.numeric` veya `numericView`). Ad eşleşmesi `foldSearch(name)` üzerinden yapılır:

| Ad deseni (fold edilmiş) | Kural | `issue` metni |
|---|---|---|
| `/yas|age/` | 0 ≤ x ≤ 120 | "Yaş 0–120 aralığı dışında" |
| `/oran|yuzde|%|percent|rate/` | 0 ≤ x ≤ 100 | "Oran 0–100 aralığı dışında" |
| `/fiyat|tutar|ucret|adet|miktar|sure|price|amount|qty|quantity|count|total/` | x ≥ 0 | "Negatif değer" |

- Bir sütun birden fazla desene uyuyorsa ilk satır geçerlidir.
- Bulgu: sütun başına bir tane. `detail` = `"[n] değer · [issue]"`, `rows` = aralık dışındaki satırlar.
- Öneri: `"[ilk 3 değer] [issue]. Birim veya giriş hatası doğrulanırsa düzeltebilir; alanın anlamı farklıysa bu kuralı yok sayabilirsin."`
- İkon: `ShieldAlert`. Tip açıklaması: `"Sütun adından anlaşılan basit kurallar uygulanır: yaş 0–120, oran 0–100, tutar ve miktarlar negatif olamaz."`
- Demo beklentisi: muhtemelen 0 bulgu. Bu normaldir.

**Testler**

- [x] `tests/findings.spec.ts` içindeki "the existing example demonstrates every local check" testinin döngüsü, sabit bir liste olarak kalır ve `range` içermez. `key` eklenir.
- [x] Yeni saf test CSV'si:

```
musteri_id;yas;fiyat;indirim_orani;sehir
M1;25;100;10;Ankara
M2;150;-5;120;İzmir
M1;30;80;5;Bursa
M3;-1;50;0;Ankara
M4;40;60;15;Ankara
```

  Beklenen sonuçlar:
  - `range`: `yas` için `rows` `[1, 3]`, `fiyat` için `[1]`, `indirim_orani` için `[1]`
  - `key`: `musteri_id` için `rows` `[0, 2]`, `issue` "0 tam tekrar, 1 kısmi çakışma"

  `musteri_id` sütununun `kind === 'id'` olarak algılandığını testte ayrıca doğrula. Algılanmıyorsa CSV'yi değiştir, `inferKind` fonksiyonunu **değiştirme**.
- [x] UI testi: "Kimlik tekrarları" menüde görünür, demoda tıklanınca "Kayıtları görüntüle" çıkar.

**Model.** En güçlü Gemini, Medium/High.

---

## Adım 6 — Özet şeridi ve arayüz okunabilirliği

**Amaç.** Sekme açıldığında kullanıcı tüm tabloyu tek bakışta görsün: kaç kontrolde bulgu var, hangi sütunlar en çok etkileniyor. Bileşen kodu da okunabilir hâle gelsin.

**Değişecek dosyalar**

- `src/components/DatasetFindings.tsx`
- Yeni dosya: `src/components/FindingsSummary.tsx`
- `src/components/findings.css`
- `tests/findings.spec.ts`

### 6.1 Özet şeridi

Şerit, `.detail-layout` öğesinin **üstünde**, tüm genişlikte yer alan bir `panel` olur.

- Satır 1: `"[x] kontrolün [y] tanesinde bulgu var"`. Burada x = `compare` hariç uygun (`eligible > 0`) kontrol sayısıdır.
- Satır 2 (en çok etkilenen sütunlar): en fazla 3 çip. Bulgu sayısına göre sıralanır, örneğin `"Teslimat Tarihi · 3 bulgu"`. Çip tıklanınca `inspect(index)` ile Sütunlar sekmesine gider.
- Satır 3 (bulgulu kontroller): her biri için küçük bir buton, örneğin `"Eksik değerler 3"`. Butona tıklanınca o kontrol seçilir (mevcut `change(key)`). Bulgusu olmayan kontroller burada gösterilmez.
- Hesap, sadece `report` üzerinden yapılır. Yeni bir Worker gerekmez.
- Mobilde (≤ 640px) çipler alt satıra kayar, yatay taşma olmaz. Mevcut mobil test `scrollWidth === 390` kontrolünü yapıyor ve geçmeye devam etmeli.

### 6.2 Okunabilirlik

Yeniden adlandırma yapılır, **davranış değişmez**.

| Eski | Yeni |
|---|---|
| `n` | `formatNumber` (import takma adı kaldırılır) |
| `pct` | `formatPercent` |
| `select` | `setChoice` |
| `extend` | `setLimit` |
| `filter` | `setDirection` |
| `change` | `setSelected` |

Ek düzenlemeler:

- Tek satıra sıkıştırılmış JSX blokları çok satıra açılır.
- `Analysis` içindeki tablo ve liste kısımları `FindingTable` ve `FindingList` adlı iki küçük bileşene ayrılır (aynı dosyada olabilir).
- Butonlara `type="button"` eklenir.

**Kabul ölçütleri ve testler**

- [x] Tüm `tests/findings.spec.ts` testleri geçer.
- [x] Yeni UI testi: demoda özet şeridinde "Eksik değerler" butonuna tıklanınca eksik değer ayrıntısı açılır. "Teslimat Tarihi" çipine tıklanınca `#column-detail-title` "Teslimat Tarihi" olur.

**Model.** Hızlı veya güçlü Gemini, Medium.

---

## Adım 7 — Tam regresyon ve gözden geçirme

**Amaç.** Bütün değişikliklerin diğer sekmeleri bozmadığını doğrulamak ve planla karşılaştırmak.

**Yapılacaklar**

- [x] 1. `npx tsc --noEmit` ve `npm test` çalıştırılır. Bütün testler geçmeli. Başarısız olan test için önce **uygulama kodundaki** hata aranır. Bir testin beklentisi ancak bu planda bilinçli olarak değiştirilen bir davranışla ilgiliyse güncellenir.
- [x] 2. `docs/veri-bulgulari-plani.md` dosyasındaki her adımın kabul ölçütleri tek tek işaretlenir. Eksik kalanlar listelenir. (Eksik kalan kabul ölçütü yok.)
- [x] 3. Dokunulmayacak dosyaların değişmediği kontrol edilir: `profile.ts` (yalnızca `summarize` export'u eklenmiş olmalı), `columnTypes.ts`, `demo.ts`, `storage.ts`, `workspace.ts`.
- [x] 4. Uygulama `npm run dev` ile açılır ve elle kontrol edilir: demo verisinde 10 kontrolün hepsine tıklanır, birer küçük test CSV'si yüklenir.
- [x] 5. `README.md` içindeki "Veri bulguları" maddesi yeni kontrolleri (kimlik tekrarı, mantıksal aralık) kapsayacak şekilde **tek cümleyle** güncellenir.

**Model.** Claude limiti varsa Sonnet Low, yoksa en güçlü Gemini Medium.

---

## Hazır başlangıç promptları

Her adım için **yeni bir sohbet** aç ve ilgili metni olduğu gibi yapıştır.

**Adım 1**

```
03_Web_Gelistirme/docs/veri-bulgulari-plani.md dosyasının "0. Ortak bağlam" ve "Adım 1 — Temizlik" bölümlerini oku ve yalnızca Adım 1'i uygula. Başka dosyaya dokunma. Bitince kabul ölçütlerini tek tek kontrol et ve kısa bir özet ver. Silinen API anahtarını iptal etmemi hatırlat.
```

**Adım 2**

```
03_Web_Gelistirme/docs/veri-bulgulari-plani.md dosyasının "0. Ortak bağlam" ve "Adım 2" bölümlerini oku ve yalnızca Adım 2'yi uygula. Önce özet testini yazıp mevcut kodla geçtiğini doğrula, sonra findings.ts'i böl. Davranış değişmemeli. npx tsc --noEmit ve npx playwright test tests/findings.spec.ts çalıştır. Gereksiz dosya okuma, kısa özet ver.
```

**Adım 3**

```
03_Web_Gelistirme/docs/veri-bulgulari-plani.md dosyasının "0. Ortak bağlam" ve "Adım 3" bölümlerini oku ve yalnızca Adım 3'ü uygula (3.1–3.6). profile.ts'te yalnızca summarize'ı export et, başka bir şey değiştirme. Plandaki test CSV'sini ve beklenen sonuçları testlere ekle. npx tsc --noEmit ve npx playwright test tests/findings.spec.ts çalıştır. Kısa özet ver.
```

**Adım 4**

```
03_Web_Gelistirme/docs/veri-bulgulari-plani.md dosyasının "0. Ortak bağlam" ve "Adım 4" bölümlerini oku ve yalnızca Adım 4'ü uygula. findingAdvice.ts'i plandaki şablonlarla, kontrol başına bir fonksiyon olacak şekilde yeniden yaz. Metinler Türkçe, kısa ve koşullu olsun. Testleri ekle ve npx playwright test tests/findings.spec.ts çalıştır. Kısa özet ver.
```

**Adım 5**

```
03_Web_Gelistirme/docs/veri-bulgulari-plani.md dosyasının "0. Ortak bağlam" ve "Adım 5" bölümlerini oku ve yalnızca Adım 5'i uygula: 'key' ve 'range' kontrolleri. inferKind ve demo.ts'e dokunma. Testleri ekle ve npx tsc --noEmit ile npx playwright test tests/findings.spec.ts çalıştır. Kısa özet ver.
```

**Adım 6**

```
03_Web_Gelistirme/docs/veri-bulgulari-plani.md dosyasının "0. Ortak bağlam" ve "Adım 6" bölümlerini oku ve yalnızca Adım 6'yı uygula: özet şeridi ve DatasetFindings.tsx okunabilirliği. Davranış değişmemeli, mobilde yatay taşma olmamalı. Testleri ekle ve npx playwright test tests/findings.spec.ts çalıştır. Kısa özet ver.
```

**Adım 7**

```
03_Web_Gelistirme/docs/veri-bulgulari-plani.md dosyasını oku ve "Adım 7 — Tam regresyon ve gözden geçirme" bölümünü uygula. npm test'in tamamını çalıştır, her adımın kabul ölçütlerini işaretle, dokunulmaması gereken dosyaları kontrol et. Bulduğun sorunları önem sırasıyla listele; küçük olanları düzelt, büyük olanlar için bana sor.
```
