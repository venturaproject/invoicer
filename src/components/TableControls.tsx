import * as React from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

export type SortDirection = 'asc' | 'desc'

export function SortableHeader({
  label, active, direction, onClick, className,
}: {
  label: string
  active: boolean
  direction: SortDirection
  onClick: () => void
  className?: string
}) {
  return (
    <th className={cn('px-4 py-3 font-medium', className)}>
      <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 hover:text-foreground">
        {label}
        {active ? direction === 'asc' ? <ArrowUp size={13}/> : <ArrowDown size={13}/> : <ArrowUpDown size={13} className="opacity-40"/>}
      </button>
    </th>
  )
}

export function TablePagination({
  page, pageCount, pageSize, total, onPageChange, onPageSizeChange,
}: {
  page: number
  pageCount: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}) {
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)
  return (
    <footer className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">Mostrando {first}–{last} de {total}</p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Filas por página
          <Select value={String(pageSize)} onValueChange={(value) => onPageSizeChange(Number(value))}>
            <SelectTrigger aria-label="Filas por página" className="h-8 w-[72px]"><SelectValue/></SelectTrigger>
            <SelectContent><SelectItem value="10">10</SelectItem><SelectItem value="25">25</SelectItem><SelectItem value="50">50</SelectItem></SelectContent>
          </Select>
        </label>
        <span className="min-w-24 text-center text-sm text-muted-foreground">Página {page} de {pageCount}</span>
        <div className="flex gap-1">
          <Button type="button" variant="outline" size="icon" className="size-8" aria-label="Página anterior" disabled={page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft size={15}/></Button>
          <Button type="button" variant="outline" size="icon" className="size-8" aria-label="Página siguiente" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}><ChevronRight size={15}/></Button>
        </div>
      </div>
    </footer>
  )
}

export function useTableData<T>(
  rows: T[],
  sortValue: (row: T, key: string) => string | number,
  initialSort = 'name',
) {
  const [sortKey, setSortKey] = React.useState(initialSort)
  const [direction, setDirection] = React.useState<SortDirection>('asc')
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(10)
  const sortedRows = React.useMemo(() => [...rows].sort((a, b) => {
    const left = sortValue(a, sortKey)
    const right = sortValue(b, sortKey)
    const result = typeof left === 'number' && typeof right === 'number'
      ? left - right
      : String(left).localeCompare(String(right), 'es', { numeric: true, sensitivity: 'base' })
    return direction === 'asc' ? result : -result
  }), [rows, sortKey, direction, sortValue])
  const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  return {
    rows: sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    sortKey,
    direction,
    page: currentPage,
    pageSize,
    pageCount,
    total: sortedRows.length,
    setPage,
    setPageSize: (size: number) => { setPageSize(size); setPage(1) },
    toggleSort: (key: string) => {
      if (key === sortKey) setDirection((current) => current === 'asc' ? 'desc' : 'asc')
      else { setSortKey(key); setDirection('asc') }
      setPage(1)
    },
  }
}
