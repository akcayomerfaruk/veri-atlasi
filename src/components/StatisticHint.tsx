import { Info } from 'lucide-react'
import { HintButton } from './Tooltip'

const definitions: Record<string, string> = {
  'Ortalama': 'Dolu değerlerin toplamının dolu kayıt sayısına bölümüdür. Çok büyük veya küçük değerlerden etkilenir.',
  'Medyan': 'Sıralı verinin orta değeridir. Kayıt sayısı çiftse ortadaki iki değerin ortalaması alınır.',
  'Standart sapma': 'Değerlerin ortalama çevresindeki yayılımını gösterir. Örneklem standart sapması için en az iki dolu değer gerekir.',
  'Çarpıklık': 'Pozitif değer sağa, negatif değer sola uzanan kuyruğa işaret eder. Düzeltilmiş örneklem çarpıklığı için en az üç dolu gözlem ve sıfırdan farklı yayılım gerekir.',
  'Değer aralığı': 'En yüksek değerden en düşük değer çıkarılır.',
  'Çeyrekler arası açıklık': 'Üst çeyrek ile alt çeyrek arasındaki farktır. Ortadaki %50’nin ne kadar yayıldığını gösterir.',
  'Alt çeyrek (%25)': 'Sıralı değerlerin yüzde 25’lik noktasındaki değerdir. İki kayıt arasına denk gelirse aradaki değer hesaplanır.',
  'Üst çeyrek (%75)': 'Sıralı değerlerin yüzde 75’lik noktasındaki değerdir. İki kayıt arasına denk gelirse aradaki değer hesaplanır.',
  'Aday sınırları': 'Çeyrekler arası açıklığın 1,5 katı alt çeyrekten çıkarılır ve üst çeyreğe eklenir. Bu sınırların dışındaki değerler inceleme adayıdır. Her aday hatalı veri anlamına gelmez.',
  'Fazladan tekrar': 'Her kimliğin ilk kaydı dışındaki tekrarlar sayılır. Üç kez görülen bir kimlik iki fazladan tekrar oluşturur.',
  'Tekrara dahil kayıt': 'Birden fazla görülen kimliklere ait tüm kayıtlar, ilk kayıt da dahil edilerek sayılır.',
  'Tekrarlanan farklı kimlik': 'İki veya daha fazla kez görülen her kimlik bir kez sayılır.',
  'Kayıt olan gün': 'En az bir kaydın bulunduğu farklı takvim günlerinin sayısıdır.',
}

export function StatisticHint({ label }: { label: string }) {
  const text = definitions[label]
  if (!text) return null
  return <HintButton className="statistic-hint" label={label + ' hakkında bilgi'} text={text}>
    <Info size={14} aria-hidden="true" />
  </HintButton>
}
