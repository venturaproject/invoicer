import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Download, FileSpreadsheet, FileText, LoaderCircle, Pencil, Plus, Search, Trash2, X, CircleCheck, CircleX, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { deleteProduct, listProducts, saveProduct, type Product, type ProductInput } from '@/api/products'
import { errorMessage } from '@/api/customers'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { CustomerExportFormat } from '@/api/customerExport'
import { saveGeneratedFile } from '@/api/customerExport'
import { strToU8, zipSync } from 'fflate'
import { readSpreadsheet, cell } from '@/lib/importSpreadsheet'
import { ImportDialog } from '@/components/ImportDialog'
import { SortableHeader, TablePagination, useTableData } from '@/components/TableControls'

const money = (cents: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100)

export function Products() {
  const navigate = useNavigate()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [exporting, setExporting] = useState<CustomerExportFormat | null>(null)
  const [importing, setImporting] = useState(false)
  const [importMessage, setImportMessage] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  async function refresh() {
    try { setProducts(await listProducts()) } catch (e) { setError(errorMessage(e)) } finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])
  const visible = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('es')
    return term ? products.filter((p) => `${p.name} ${p.description}`.toLocaleLowerCase('es').includes(term)) : products
  }, [products, search])
  const table = useTableData(visible, (product, key) => {
    if (key === 'name') return product.name
    if (key === 'price') return product.unitPriceCents
    if (key === 'tax') return product.taxRateBasisPoints
    return product.active ? 1 : 0
  })
  async function exportList(format: CustomerExportFormat) {
    setExporting(format); setError(null)
    try {
      const headers = ['Producto', 'Descripción', 'Precio (EUR)', 'IVA (%)', 'Activo']
      const rows = visible.map((p) => [p.name, p.description, (p.unitPriceCents / 100).toFixed(2), `${p.taxRateBasisPoints / 100}%`, p.active ? 'Sí' : 'No'])
      let bytes: Uint8Array
      if (format === 'csv') {
        const quote = (value: string) => `"${value.replaceAll('"', '""')}"`
        bytes = new TextEncoder().encode(`\uFEFF${[headers, ...rows].map((r) => r.map(quote).join(',')).join('\r\n')}`)
      } else if (format === 'xlsx') {
        const esc = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
        const cols = ['A','B','C','D','E']
        const sheetRows = [headers, ...rows].map((row, ri) => `<row r="${ri+1}">${row.map((v, ci) => `<c r="${cols[ci]}${ri+1}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`).join('')}</row>`).join('')
        bytes = zipSync({
          '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
          '_rels/.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
          'xl/workbook.xml': strToU8('<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Productos" sheetId="1" r:id="rId1"/></sheets></workbook>'),
          'xl/_rels/workbook.xml.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
          'xl/worksheets/sheet1.xml': strToU8(`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>`),
        })
      } else {
        const { jsPDF } = await import('jspdf')
        const { default: autoTable } = await import('jspdf-autotable')
        const pdf = new jsPDF({ orientation: 'landscape' })
        pdf.text('Catálogo de productos', 14, 16)
        autoTable(pdf, { startY: 23, head: [headers], body: rows, styles: { fontSize: 8 } })
        bytes = new Uint8Array(pdf.output('arraybuffer'))
      }
      await saveGeneratedFile(format, 'productos', bytes)
    } catch (e) { setError(errorMessage(e)) } finally { setExporting(null) }
  }
  async function importList(file?: File, parsedRows?: Record<string, unknown>[]) {
    if (!file) return
    setImporting(true); setImportMessage(null); setError(null)
    try {
      const rows = parsedRows ?? await readSpreadsheet(file)
      let imported = 0
      let failed = 0
      const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLocaleLowerCase()
      const seen = new Set(products.map((product) => normalize(product.name)))
      for (const row of rows) {
        const name = cell(row, 'Producto', 'Nombre', 'Producto o servicio', 'Servicio')
        if (!name) { failed++; continue }
        if (seen.has(normalize(name))) { failed++; continue }
        const priceText = cell(row, 'Precio (EUR)', 'Precio', 'Precio sin impuestos', 'Precio unitario').replace(',', '.').replace(/[^\d.-]/g, '')
        const taxText = cell(row, 'IVA (%)', 'IVA', 'Impuesto').replace('%', '').replace(',', '.')
        const price = Number(priceText)
        const tax = taxText ? Number(taxText) : Number(localStorage.getItem('defaultTaxRate') ?? 2100) / 100
        if (!Number.isFinite(price) || price < 0 || !Number.isFinite(tax) || tax < 0 || tax > 100) { failed++; continue }
        const activeText = cell(row, 'Activo', 'Disponible').toLocaleLowerCase()
        const input: ProductInput = {
          name,
          description: cell(row, 'Descripción', 'Descripcion'),
          unitPriceCents: Math.round(price * 100),
          taxRateBasisPoints: Math.round(tax * 100),
          active: !['no', 'false', '0', 'inactivo'].includes(activeText),
        }
        try { await saveProduct(input); imported++ } catch { failed++ }
        seen.add(normalize(name))
      }
      await refresh()
      setImportMessage(`${imported} producto(s) importado(s)${failed ? `; ${failed} fila(s) omitida(s) o con errores` : ''}.`)
    } catch (cause) { setError(errorMessage(cause)) } finally { setImporting(false) }
  }
  async function remove(product: Product) {
    if (!window.confirm(`¿Eliminar ${product.name}?`)) return
    try { await deleteProduct(product.id); setProducts((items) => items.filter((p) => p.id !== product.id)) } catch (e) { setError(errorMessage(e)) }
  }
  return <div className="h-full overflow-y-auto p-8">
    <header className="flex items-start justify-between gap-4">
      <div><p className="text-sm text-muted-foreground">Catálogo</p><h1 className="mt-1 text-2xl font-semibold">Productos y servicios</h1><p className="mt-2 text-sm text-muted-foreground">{products.length} registros · Precios e impuestos configurables</p></div>
      <Button onClick={() => navigate('/products/new')}><Plus size={16}/> Añadir producto</Button>
    </header>
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <div className="relative w-full max-w-sm"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"/><input aria-label="Buscar productos" value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Buscar por producto o descripción" className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-9 text-sm shadow-sm"/>{search && <button type="button" aria-label="Limpiar búsqueda de productos" onClick={()=>setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground"><X size={14}/></button>}</div>
       <div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={importing} onClick={()=>setImportOpen(true)}>{importing?<LoaderCircle size={14} className="animate-spin"/>:<Upload size={14}/>}Importar</Button><DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" variant="outline" disabled={!visible.length || !!exporting}>{exporting ? <LoaderCircle size={14} className="animate-spin"/> : <Download size={14}/>}Exportar<ChevronDown size={14}/></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={()=>void exportList('csv')}><FileText size={14}/>CSV</DropdownMenuItem><DropdownMenuItem onSelect={()=>void exportList('xlsx')}><FileSpreadsheet size={14}/>Excel</DropdownMenuItem><DropdownMenuItem onSelect={()=>void exportList('pdf')}><FileText size={14}/>PDF</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
     </div>
     {importMessage && <p role="status" className="mt-3 text-sm text-muted-foreground">{importMessage}</p>}
     <ImportDialog open={importOpen} onOpenChange={setImportOpen} context="productos y servicios"
       description="Añade productos y servicios al catálogo desde una hoja de cálculo."
       templateName="plantilla-productos" sheetName="Productos"
       headers={['Producto', 'Descripción', 'Precio (EUR)', 'IVA (%)', 'Activo']}
       example={['Servicio de ejemplo', 'Descripción del servicio', '100.00', '21', 'Sí']}
       existingNames={products.map((product) => product.name)}
       onImport={async (file, rows) => { await importList(file, rows) }} importing={importing}/>
    <section className="mt-5 overflow-hidden rounded-xl border border-border bg-card">
      {loading ? <div className="p-12 text-center text-sm text-muted-foreground"><LoaderCircle className="mx-auto animate-spin"/></div> : visible.length === 0 ? <p className="p-12 text-center text-sm text-muted-foreground">{search ? 'No hay coincidencias.' : 'Aún no hay productos. Añade el primero.'}</p> :
       <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><tr><SortableHeader label="Producto" active={table.sortKey === 'name'} direction={table.direction} onClick={() => table.toggleSort('name')}/><SortableHeader label="Precio" active={table.sortKey === 'price'} direction={table.direction} onClick={() => table.toggleSort('price')}/><SortableHeader label="IVA" active={table.sortKey === 'tax'} direction={table.direction} onClick={() => table.toggleSort('tax')}/><SortableHeader label="Estado" active={table.sortKey === 'active'} direction={table.direction} onClick={() => table.toggleSort('active')}/><th className="p-3 text-right">Acciones</th></tr></thead><tbody className="divide-y divide-border">{table.rows.map((p) => <tr key={p.id} className="transition-colors hover:bg-muted/30"><td className="p-3"><b>{p.name}</b><div className="text-xs text-muted-foreground">{p.description}</div></td><td className="p-3 tabular-nums">{money(p.unitPriceCents)}</td><td className="p-3 tabular-nums">{p.taxRateBasisPoints/100}%</td><td className="p-3"><Badge variant={p.active ? 'success' : 'outline'}>{p.active ? <CircleCheck size={12}/> : <CircleX size={12}/ >}{p.active ? 'Activo' : 'Inactivo'}</Badge></td><td className="p-3 text-right"><Button variant="ghost" size="icon" aria-label={`Editar ${p.name}`} onClick={() => navigate(`/products/${p.id}/edit`)}><Pencil size={14}/></Button><Button variant="ghost" size="icon" aria-label={`Eliminar ${p.name}`} onClick={() => void remove(p)}><Trash2 size={14} className="text-destructive"/></Button></td></tr>)}</tbody></table></div>}
       {!loading && visible.length > 0 && <TablePagination page={table.page} pageCount={table.pageCount} pageSize={table.pageSize} total={table.total} onPageChange={table.setPage} onPageSizeChange={table.setPageSize}/>}
    </section>
  </div>
}
