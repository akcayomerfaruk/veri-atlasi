import { parseCsv } from './csv'
import { legacyDemo } from './legacyDemo'
import type { DatasetNote } from './types'

// Keep this seed and the column order stable for saved column notes.
function sampleOrders() {
  let seed = 20251231
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function pick<T>(items: readonly T[]) {
    return items[Math.floor(random() * items.length)]
  }

  // Counts include the duplicate orders. Reserve both copies before sampling.
  const cities = [
    ['İstanbul', 'Marmara', 390], ['Ankara', 'İç Anadolu', 320], ['İzmir', 'Ege', 230],
    ['Bursa', 'Marmara', 160], ['Antalya', 'Akdeniz', 110], ['Adana', 'Akdeniz', 83],
    ['Eskişehir', 'İç Anadolu', 60], ['Muğla', 'Ege', 59], ['Denizli', 'Ege', 13],
    ['Trabzon', 'Karadeniz', 12], ['Mardin', 'Güneydoğu Anadolu', 11], ['Kars', 'Doğu Anadolu', 10],
    ['Rize', 'Karadeniz', 9], ['Van', 'Doğu Anadolu', 8], ['Bolu', 'Karadeniz', 7],
    ['Uşak', 'Ege', 6], ['Sinop', 'Karadeniz', 5], ['Artvin', 'Karadeniz', 4], ['Burdur', 'Akdeniz', 3],
  ] as const
  const duplicates = new Map(Array.from({ length: 12 }, (_, i) => [47 + i * 113, cities[i % 6]] as const))
  const locations = cities.flatMap(location => {
    const pairs = [...duplicates.values()].filter(item => item === location).length
    return Array.from({ length: location[2] - 2 * pairs }, () => location)
  })
  const products = [
    ['Giyim', 550], ['Elektronik', 2100], ['Kitap', 180], ['Ev & Yaşam', 630],
    ['Spor', 750], ['Kozmetik', 360], ['Oyuncak', 420], ['Ayakkabı', 1250], ['Aksesuar', 290],
  ] as const
  const rows: string[] = []
  for (let i = 0; i < 1500 - duplicates.size; i++) {
    // Preserve the original random sequence for non-geographic fields.
    const draw = random()
    const position = draw < .23 ? draw / .23 : random()
    const [city, region] = duplicates.get(i) ?? locations.splice(Math.floor(position * locations.length), 1)[0]
    const [category, base] = pick(products)
    const day = i === 0 ? 0 : i === 1487 ? 364 : Math.floor(random() * 365)
    const date = new Date(Date.UTC(2025, 0, 1 + day)).toISOString().slice(0, 10)
    const age = 18 + Math.floor((random() + random() + random()) * 18)
    const units = pick([1, 1, 1, 1, 2, 2, 3, 4, 5])
    const cents = Math.round(base * (40 + random() * 155) * (random() < .012 ? 6 : 1))
    const discount = pick([0, 0, 0, 5, 10, 15, 20, 25])
    const total = Math.round(cents * units * (100 - discount) / 100)
    const days = pick([1, 2, 2, 3, 3, 4, 5, 6]) + (random() < .04 ? 10 : 0)
    const apparel = category === 'Giyim' || category === 'Ayakkabı'
    const returned = random() < .045 + (apparel ? .15 : 0) + (days > 5 ? .17 : 0)
    const comment = days > 5
      ? pick(['Teslimat gecikti.', 'Paket sağlamdı fakat siparişimi beklediğimden birkaç gün geç teslim aldım.'])
      : pick(['Teşekkürler.', 'Paketleme özenliydi.', 'Ürün açıklaması yeterliydi ve paket hasarsız bir şekilde elime ulaştı.', 'Kargo hızlıydı.'])
    // Keep the distribution fixtures intact and use a few late orders for quality examples.
    const orderedAt = Date.parse(date + 'T00:00:00Z')
    const delivered = new Date(orderedAt + (i === 1400 ? -1 : days) * 86400000).toISOString().slice(0, 10)
    const deliveryDate = i === 1401 ? '31.02.2025'
      : i === 1402 ? delivered.split('-').reverse().join('.') : delivered
    rows.push([
      'S-' + (10001 + i), date, city, region, i === 1400 ? category.toLocaleUpperCase('tr-TR') : category,
      pick(['Kredi kartı', 'Kredi kartı', 'Kredi kartı', 'Banka kartı', 'Havale', 'Dijital cüzdan']),
      random() < .035 ? '' : age, units, (cents / 100).toFixed(2), discount, (total / 100).toFixed(2),
      random() < .02 ? '' : days, (random() < .18 ? '' : comment), returned ? 'İade' : 'İade edilmedi', '',
      deliveryDate, city, 'Online', 'M-' + (i === 1401 ? 1400 : i),
    ].map((value, column) => i === 1403 && column === 12 ? 'N/A' : value).join(';'))
  }
  for (const index of duplicates.keys()) rows.push(rows[index])
  return rows
}

export const demo = parseCsv([
  'Sipariş No;Sipariş Tarihi;Şehir;Bölge;Ürün Kategorisi;Ödeme Yöntemi;Müşteri Yaşı;Ürün Adedi;Birim Fiyat;İndirim Oranı (%);Toplam Tutar;Teslimat Süresi;Müşteri Yorumu;İade Durumu;Kupon Kodu;Teslimat Tarihi;Fatura Şehri;Satış Kanalı;Müşteri Kodu',
  ...sampleOrders(),
].join('\n'), 'demo-siparisler-v2', 'e_ticaret_2025.csv', true)

export const demoNotes: DatasetNote[] = [
  {
    id: 'demo-note-overview',
    title: '2025 e-ticaret veri seti ön inceleme',
    text: 'Veri seti 1.500 satır ve 19 sütundan oluşuyor. 12 tekrarlanan sipariş kaydı bulunuyor; teslimat süresi uzadıkça iade oranının belirgin biçimde arttığı görülüyor.',
    columnIndex: null,
    updatedAt: Date.UTC(2026, 11, 11, 9, 30),
  },
  {
    id: 'demo-note-total',
    title: 'Yüksek tutarlı sipariş adayları',
    text: 'Dağılım sağa çarpık. Üst sınırın üzerindeki siparişlerin kurumsal alım mı yoksa veri giriş hatası mı olduğu Birim Fiyat ve Ürün Adedi sütunlarıyla birlikte doğrulanmalı.',
    columnIndex: 10,
    updatedAt: Date.UTC(2026, 11, 12, 10, 15),
  },
  {
    id: 'demo-note-comment',
    title: 'Eksik yorumlar ve N/A işareti',
    text: 'Müşteri yorumu isteğe bağlı olduğu için boş hücreler doğal. Ancak bir kayıtta metin olarak "N/A" yer alıyor; temizlik adımında eksik değer olarak işlenebilir.',
    columnIndex: 12,
    updatedAt: Date.UTC(2026, 11, 12, 15, 40),
  },
  {
    id: 'demo-note-billing-city',
    title: 'Şehir sütunuyla bire bir aynı',
    text: 'Tüm satırlarda Şehir sütunuyla aynı değerleri taşıyor. Raporlama veya modelleme öncesinde tekrarlayan sütun olarak kapsam dışına alınabilir.',
    columnIndex: 16,
    updatedAt: Date.UTC(2026, 11, 13, 11, 20),
  },
]

export function demoById(id: string) {
  return [demo, legacyDemo].find(item => item.id === id)
}
