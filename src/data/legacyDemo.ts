import { parseCsv } from './csv'

const regions = ['Marmara', 'Ege', 'İç Anadolu', 'Akdeniz', 'Karadeniz']
const categories = ['Ev & Yaşam', 'Elektronik', 'Giyim', 'Kitap']
const amounts = [329, 245, 189, 520, 140, 289, 219, 410, 480, 72, 310, 199, 735, 268, 319, 118]
const rows = Array.from({ length: 119 }, (_, index) => {
  const id = 1001 + index
  const day = String(2 + (index % 27)).padStart(2, '0')
  return [
    `S-${id}`,
    `2026-03-${day}`,
    regions[(index + Math.floor(index / 11)) % regions.length],
    categories[index % categories.length],
    1 + (index % 4),
    index === 32 ? '' : amounts[index % amounts.length] + Math.floor(index / 16) * 11,
    index % 8 === 7 ? '' : [2, 4, 3, 5, 2, 3, 4][index % 7],
    index % 11 === 10 ? 'İade' : 'Tamamlandı',
  ].join(';')
})

export const legacyDemo = parseCsv([
  'Sipariş No;Tarih;Bölge;Kategori;Adet;Tutar;Teslimat Günü;Durum',
  ...rows,
  rows[42],
].join('\n'), 'demo-siparisler-v1', 'ornek_siparisler.csv', true)
