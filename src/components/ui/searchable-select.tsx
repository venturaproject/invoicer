import { useMemo, useState } from 'react'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SearchableOption {
  value: string
  label: string
  keywords?: string
}

interface SearchableSelectProps {
  value: string
  options: SearchableOption[]
  onValueChange: (value: string) => void
  placeholder: string
  searchPlaceholder: string
  emptyText?: string
  ariaLabel: string
}

export function SearchableSelect({
  value, options, onValueChange, placeholder, searchPlaceholder, emptyText = 'No se encontraron resultados.',
  ariaLabel,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = options.find((option) => option.value === value)
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    return term
      ? options.filter((option) => `${option.label} ${option.keywords ?? ''}`.toLocaleLowerCase().includes(term))
      : options
  }, [options, query])

  return (
    <div className="relative">
      <button type="button" aria-label={ariaLabel} aria-expanded={open} aria-haspopup="listbox"
        onClick={() => { setOpen((current) => !current); setQuery('') }}
        className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring">
        <span className={cn('truncate', !selected && 'text-muted-foreground')}>{selected?.label ?? placeholder}</span>
        <ChevronsUpDown size={14} className="ml-2 shrink-0 text-muted-foreground" />
      </button>
      {open && <>
        <button type="button" aria-label="Cerrar opciones" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
        <div className="absolute z-40 mt-1 w-full rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md">
          <div className="flex items-center gap-2 border-b border-border px-2">
            <Search size={14} className="shrink-0 text-muted-foreground" />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder} aria-label={searchPlaceholder}
              className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          </div>
          <div role="listbox" aria-label={ariaLabel} className="max-h-60 overflow-y-auto py-1">
            {filtered.length ? filtered.map((option) => (
              <button type="button" role="option" aria-selected={value === option.value} key={option.value}
                onClick={() => { onValueChange(option.value); setOpen(false); setQuery('') }}
                className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground">
                <Check size={14} className={cn('shrink-0', value === option.value ? 'opacity-100' : 'opacity-0')} />
                <span className="truncate">{option.label}</span>
              </button>
            )) : <p className="px-3 py-5 text-center text-sm text-muted-foreground">{emptyText}</p>}
          </div>
        </div>
      </>}
    </div>
  )
}
