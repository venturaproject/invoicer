import { es } from 'date-fns/locale'
import { format, parseISO } from 'date-fns'
import { CalendarDays, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { DayPicker } from 'react-day-picker'
import { Button } from '@/components/ui/button'

interface DatePickerProps {
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  required?: boolean
}

export function DatePicker({ value, onChange, ariaLabel, required = false }: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const selected = value ? parseISO(value) : undefined

  return (
    <div className="relative">
      <Button
        type="button"
        variant="outline"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="w-full justify-between font-normal"
      >
        <span className="flex items-center gap-2">
          <CalendarDays size={15} className="text-muted-foreground" />
          {selected && !Number.isNaN(selected.getTime())
            ? format(selected, 'd MMM yyyy', { locale: es })
            : <span className="text-muted-foreground">Selecciona una fecha</span>}
        </span>
        <ChevronDown size={14} className="text-muted-foreground" />
      </Button>
      {required && <input tabIndex={-1} aria-hidden="true" required value={value} onChange={() => {}} className="pointer-events-none absolute h-px w-px opacity-0" />}
      {open && (
        <div
          role="dialog"
          aria-label={ariaLabel}
          className="absolute left-0 top-full z-50 mt-2 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-lg"
        >
          <DayPicker
            mode="single"
            selected={selected}
            onSelect={(date) => {
              if (!date) return
              const year = date.getFullYear()
              const month = String(date.getMonth() + 1).padStart(2, '0')
              const day = String(date.getDate()).padStart(2, '0')
              onChange(`${year}-${month}-${day}`)
              setOpen(false)
            }}
            locale={es}
            classNames={{
              root: 'text-sm',
              month_caption: 'flex h-9 items-center justify-center font-medium',
              nav: 'absolute left-3 right-3 top-3 flex items-center justify-between',
              button_previous: 'inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-accent',
              button_next: 'inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-accent',
              month_grid: 'w-full border-collapse',
              weekdays: 'flex',
              weekday: 'w-9 text-center text-xs font-normal text-muted-foreground',
              week: 'mt-1 flex w-full',
              day: 'h-9 w-9 p-0 text-center text-sm',
              day_button: 'h-9 w-9 rounded-md hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              selected: 'bg-primary text-primary-foreground',
              today: 'font-semibold text-primary',
              outside: 'text-muted-foreground opacity-50',
              disabled: 'text-muted-foreground opacity-40',
            }}
          />
        </div>
      )}
    </div>
  )
}
