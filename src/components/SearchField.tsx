import type { ComponentPropsWithRef } from 'react'
import { Search, X } from 'lucide-react'
import './SearchField.css'

type SearchFieldProps = Omit<ComponentPropsWithRef<'input'>, 'type' | 'value' | 'onChange'> & {
  value: string
  onValueChange: (value: string) => void
  type?: 'text' | 'search'
}

export function SearchField({ value, onValueChange, ...props }: SearchFieldProps) {
  return (
    <div className="search-field">
      <Search size={16} aria-hidden="true" />
      <input type="text" autoComplete="off" {...props} value={value}
        onChange={event => onValueChange(event.target.value)} />
      {value && (
        <button type="button" className="search-clear" aria-label="Aramayı temizle"
          onClick={event => {
            event.currentTarget.parentElement?.querySelector('input')?.focus({ preventScroll: true })
            onValueChange('')
          }}>
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
