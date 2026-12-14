import { CalendarDays, Fingerprint, Hash, Minus, Shapes, Type } from 'lucide-react'
import type { ColumnKind } from '../data/types'

export const columnIcons = {
  number: Hash, date: CalendarDays, id: Fingerprint, category: Shapes, text: Type, empty: Minus,
} satisfies Record<ColumnKind, typeof Hash>
