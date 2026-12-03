import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Download, FileSpreadsheet, FileText, LoaderCircle, Pencil, Plus, Search, Trash2, UserRound, X, Upload } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  deleteCustomer,
  errorMessage,
  listCustomers,
  type Customer,
  saveCustomer,
  type CustomerInput,
} from '@/api/customers'
import type { CustomerExportFormat } from '@/api/customerExport'
import { readSpreadsheet, cell } from '@/lib/importSpreadsheet'
import { ImportDialog } from '@/components/ImportDialog'
import { CustomerAvatar } from '@/components/CustomerAvatar'
import { SortableHeader, TablePagination, useTableData } from '@/components/TableControls'

export function Customers() {
  const navigate = useNavigate()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState<CustomerExportFormat | null>(null)
  const [importing, setImporting] = useState(false)
  const [importMessage, setImportMessage] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)

  async function refresh() {
    setLoading(true)
    setError(null)
    try {
      setCustomers(await listCustomers())
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('es')
    if (!term) return customers
    return customers.filter((customer) =>
      [customer.legalName, customer.taxId, customer.email, customer.city]
        .some((value) => value.toLocaleLowerCase('es').includes(term)),
    )
  }, [customers, search])
  const table = useTableData(filteredCustomers, (customer, key) => {
    if (key === 'name') return customer.legalName
    if (key === 'taxId') return customer.taxId
    if (key === 'contact') return customer.email || customer.phone
    return customer.city
  })

  async function removeCustomer(customer: Customer) {
    if (!window.confirm(`¿Eliminar a ${customer.legalName}?`)) return
    setError(null)
    try {
      await deleteCustomer(customer.id)
      setCustomers((current) => current.filter((item) => item.id !== customer.id))
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function exportDirectory(format: CustomerExportFormat) {
    if (filteredCustomers.length === 0 || exporting) return
    setExporting(format)
    setError(null)
    try {
      const { exportCustomers } = await import('@/lib/customerExports')
      await exportCustomers(filteredCustomers, format)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setExporting(null)
    }
  }

  async function importDirectory(file?: File, parsedRows?: Record<string, unknown>[]) {
    if (!file) return
    setImporting(true)
    setImportMessage(null)
    setError(null)
    try {
      const rows = parsedRows ?? await readSpreadsheet(file)
      let imported = 0
      let failed = 0
      const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLocaleLowerCase()
      const seen = new Set(customers.flatMap((customer) => [customer.legalName, customer.taxId, customer.email].filter(Boolean).map(normalize)))
      for (const row of rows) {
        const legalName = cell(row, 'Nombre o razón social', 'Nombre', 'Cliente', 'Razón social')
        if (!legalName) { failed++; continue }
        const input: CustomerInput = {
          legalName,
          taxId: cell(row, 'NIF / CIF', 'NIF', 'CIF', 'Identificación fiscal'),
          address: cell(row, 'Dirección', 'Domicilio'),
          postalCode: cell(row, 'Código postal', 'CP'),
          city: cell(row, 'Localidad', 'Ciudad', 'Población'),
          province: cell(row, 'Provincia'),
          countryCode: cell(row, 'País (código)', 'País', 'Country') || 'ES',
          email: cell(row, 'Correo electrónico', 'Email', 'Correo'),
          phone: cell(row, 'Teléfono', 'Telefono', 'Móvil'),
          notes: cell(row, 'Notas', 'Notas internas'),
          logoDataUrl: '',
        }
        const duplicateKeys = [input.legalName, input.taxId, input.email].filter(Boolean).map(normalize)
        if (duplicateKeys.some((key) => seen.has(key))) { failed++; continue }
        try { await saveCustomer(input); imported++ } catch { failed++ }
        duplicateKeys.forEach((key) => seen.add(key))
      }
      await refresh()
      setImportMessage(`${imported} cliente(s) importado(s)${failed ? `; ${failed} fila(s) omitida(s) o con errores` : ''}.`)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Directorio de facturación</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Clientes</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {customers.length} {customers.length === 1 ? 'cliente guardado' : 'clientes guardados'}
          </p>
        </div>
        <Button onClick={() => navigate('/customers/new')}>
          <Plus size={16} /> Añadir cliente
        </Button>
      </header>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            aria-label="Buscar clientes"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nombre, NIF, correo..."
            className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-9 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          {search && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" disabled={importing} onClick={() => setImportOpen(true)}>
          {importing ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />} Importar
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline" disabled={!filteredCustomers.length || !!exporting}>
              {exporting ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />}
              Exportar
              <ChevronDown size={14} className="ml-1 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem disabled={!!exporting} onSelect={() => void exportDirectory('csv')}>
              <FileText size={14} /> Exportar como CSV
              {exporting === 'csv' && <LoaderCircle size={14} className="ml-auto animate-spin" />}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!!exporting} onSelect={() => void exportDirectory('xlsx')}>
              <FileSpreadsheet size={14} /> Exportar a Excel (.xlsx)
              {exporting === 'xlsx' && <LoaderCircle size={14} className="ml-auto animate-spin" />}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!!exporting} onSelect={() => void exportDirectory('pdf')}>
              <FileText size={14} /> Exportar como PDF
              {exporting === 'pdf' && <LoaderCircle size={14} className="ml-auto animate-spin" />}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
      {importMessage && <p role="status" className="mt-3 text-sm text-muted-foreground">{importMessage}</p>}
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} context="clientes"
        description="Añade varios clientes al directorio desde una hoja de cálculo."
        templateName="plantilla-clientes" sheetName="Clientes"
        headers={['Nombre o razón social', 'NIF / CIF', 'Correo electrónico', 'Teléfono', 'Dirección', 'Código postal', 'Localidad', 'Provincia', 'País (código)', 'Notas']}
        example={['Ejemplo S.L.', 'B12345678', 'contacto@ejemplo.es', '600123456', 'Calle Mayor 1', '28001', 'Madrid', 'Madrid', 'ES', '']}
        existingNames={customers.map((customer) => customer.legalName)}
        onImport={async (file, rows) => { await importDirectory(file, rows) }} importing={importing}/>

      <section className="mt-5 overflow-hidden rounded-xl border border-border bg-card">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted-foreground">
            <LoaderCircle size={16} className="animate-spin" /> Cargando clientes…
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <UserRound size={20} />
            </div>
            <h2 className="mt-4 text-base font-semibold">
              {search ? 'No hay coincidencias' : 'Aún no tienes clientes'}
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {search ? 'Prueba con otro término de búsqueda.' : 'Añade clientes para tener sus datos listos al preparar facturas.'}
            </p>
            {!search && <Button className="mt-5" variant="outline" onClick={() => navigate('/customers/new')}><Plus size={15} /> Añadir cliente</Button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <SortableHeader label="Cliente" active={table.sortKey === 'name'} direction={table.direction} onClick={() => table.toggleSort('name')}/>
                  <SortableHeader label="NIF / CIF" active={table.sortKey === 'taxId'} direction={table.direction} onClick={() => table.toggleSort('taxId')}/>
                  <SortableHeader label="Contacto" active={table.sortKey === 'contact'} direction={table.direction} onClick={() => table.toggleSort('contact')}/>
                  <SortableHeader label="Localidad" active={table.sortKey === 'city'} direction={table.direction} onClick={() => table.toggleSort('city')}/>
                  <th className="w-24 px-4 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {table.rows.map((customer) => (
                  <tr key={customer.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-3">
                        <CustomerAvatar logoDataUrl={customer.logoDataUrl} className="size-9 shrink-0 rounded-full border border-border bg-muted object-cover"/>
                        <span className="font-medium">{customer.legalName}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{customer.taxId || '—'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{customer.email || customer.phone || '—'}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {[customer.postalCode, customer.city].filter(Boolean).join(' ') || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Editar ${customer.legalName}`} onClick={() => navigate(`/customers/${customer.id}/edit`)}>
                          <Pencil size={14} />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Eliminar ${customer.legalName}`} onClick={() => void removeCustomer(customer)}>
                          <Trash2 size={14} className="text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && filteredCustomers.length > 0 && <TablePagination page={table.page} pageCount={table.pageCount} pageSize={table.pageSize} total={table.total} onPageChange={table.setPage} onPageSizeChange={table.setPageSize}/>}
      </section>

    </div>
  )
}
