import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Download, FileSpreadsheet, FileText, LoaderCircle, Plus, Search, Trash2, X, Eye, CircleDashed, CircleCheck, Ban, Pencil, Copy, CreditCard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useNavigate } from 'react-router-dom'
import { listCustomers, type Customer } from '@/api/customers'
import { addInvoicePayment, deleteInvoiceDraft, issueInvoice, listInvoices, type Invoice } from '@/api/invoices'
import { listProducts, type Product } from '@/api/products'
import { errorMessage } from '@/api/customers'
import { saveGeneratedFile } from '@/api/customerExport'
import type { CustomerExportFormat } from '@/api/customerExport'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { strToU8, zipSync } from 'fflate'
import { SortableHeader, TablePagination, useTableData } from '@/components/TableControls'

const euros = (cents: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100)
const formatDate = (date: string) => {
  const [year, month, day] = date.slice(0, 10).split('-')
  return localStorage.getItem('dateFormat') === 'dd/MM/yyyy'
    ? `${day}/${month}/${year}`
    : `${year}-${month}-${day}`
}

export function Invoices() {
  const navigate = useNavigate()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [exporting, setExporting] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10))
  const [paymentMethod, setPaymentMethod] = useState('')
  const [savingPayment, setSavingPayment] = useState(false)
  const [issuingId, setIssuingId] = useState<string | null>(null)
  async function refresh() {
    try {
      const [inv, cust, prod] = await Promise.all([listInvoices(), listCustomers(), listProducts()])
      setInvoices(inv); setCustomers(cust); setProducts(prod.filter((p) => p.active))
    } catch (e) { setError(errorMessage(e)) }
  }
  useEffect(() => { void refresh() }, [])
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])
  const visibleInvoices = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('es')
    return term ? invoices.filter((i) => `${i.customerNameSnapshot} ${i.issueDate} ${i.status} ${i.lineSummaries}`.toLocaleLowerCase('es').includes(term)) : invoices
  }, [invoices, search])
  const table = useTableData(visibleInvoices, (invoice, key) => {
    if (key === 'customer') return invoice.customerNameSnapshot
    if (key === 'date') return invoice.issueDate
    if (key === 'status') return invoice.status
    return invoice.totalCents
  }, 'date')
  async function remove(invoice: Invoice) {
    if (!window.confirm('¿Eliminar este borrador?')) return
    try { await deleteInvoiceDraft(invoice.id); setInvoices((items) => items.filter((i) => i.id !== invoice.id)) } catch (e) { setError(errorMessage(e)) }
  }
  async function issue(invoice: Invoice) {
    if (!window.confirm(
      `Se asignará el siguiente número disponible de la serie ${invoice.series}. Una vez emitida, la factura no se podrá editar ni eliminar. Esta emisión local no envía datos a la AEAT ni acredita cumplimiento VERI*FACTU. ¿Continuar?`,
    )) return
    setIssuingId(invoice.id)
    setError(null)
    try {
      await issueInvoice(invoice.id)
      await refresh()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setIssuingId(null)
    }
  }
  async function savePayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!paymentInvoice || savingPayment) return
    setSavingPayment(true)
    setError(null)
    try {
      await addInvoicePayment({
        invoiceId: paymentInvoice.id,
        amountCents: Math.round(Number(paymentAmount) * 100),
        paidAt: paymentDate,
        method: paymentMethod,
        notes: '',
      })
      setPaymentInvoice(null)
      setPaymentAmount('')
      await refresh()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSavingPayment(false)
    }
  }
  async function makeInvoicePdf(invoice: Invoice) {
    const { jsPDF } = await import('jspdf')
    const { default: autoTable } = await import('jspdf-autotable')
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
    const pageWidth = pdf.internal.pageSize.getWidth()
    const navy: [number, number, number] = [30, 41, 59]
    const muted: [number, number, number] = [100, 116, 139]
    const border: [number, number, number] = [226, 232, 240]
    let logoAdded = false
    if (invoice.sellerLogoDataUrlSnapshot) {
      try {
        const image = new Image()
        image.src = invoice.sellerLogoDataUrlSnapshot
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth; canvas.height = image.naturalHeight
        canvas.getContext('2d')?.drawImage(image, 0, 0)
        const png = canvas.toDataURL('image/png')
        const ratio = image.naturalWidth / image.naturalHeight
        const width = Math.min(32, 21 * ratio)
        const height = width / ratio
        pdf.addImage(png, 'PNG', 14, 14, width, height, undefined, 'FAST')
        logoAdded = true
      } catch { /* Logo opcional: el documento se genera aunque no se pueda decodificar. */ }
    }
    const companyInfo = [invoice.sellerNameSnapshot, invoice.sellerTaxIdSnapshot ? `NIF ${invoice.sellerTaxIdSnapshot}` : '', invoice.sellerAddressSnapshot, [invoice.sellerPostalCodeSnapshot, invoice.sellerCitySnapshot, invoice.sellerProvinceSnapshot, invoice.sellerCountryCodeSnapshot].filter(Boolean).join(' · '), invoice.sellerEmailSnapshot, invoice.sellerPhoneSnapshot].filter(Boolean)
    const companyX = logoAdded ? 54 : 14
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12); pdf.setTextColor(...navy)
    pdf.text(invoice.sellerNameSnapshot || 'Empresa', companyX, 18, { maxWidth: 92 })
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.5); pdf.setTextColor(...muted)
    pdf.text(companyInfo.slice(1, 5), companyX, 24, { maxWidth: 92, lineHeightFactor: 1.4 })
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8); pdf.setTextColor(...muted)
    pdf.text(invoice.status === 'draft' ? 'BORRADOR' : 'EMITIDA · PRUEBA LOCAL', pageWidth - 14, 17, { align: 'right' })
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(19); pdf.setTextColor(...navy)
    pdf.text(invoice.number === null ? 'Factura' : `Factura ${invoice.series}-${invoice.number}`, pageWidth - 14, 29, { align: 'right' })
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.5); pdf.setTextColor(...muted)
    pdf.text(`Fecha  ${formatDate(invoice.issueDate)}`, pageWidth - 14, 36, { align: 'right' })
    if (invoice.dueDate) pdf.text(`Vence  ${formatDate(invoice.dueDate)}`, pageWidth - 14, 42, { align: 'right' })
    pdf.setDrawColor(...border); pdf.setLineWidth(0.3); pdf.line(14, 50, pageWidth - 14, 50)

    const cardY = 63
    const cardW = (pageWidth - 35) / 2
    const customerInfo = [invoice.customerNameSnapshot, invoice.customerTaxIdSnapshot ? `NIF ${invoice.customerTaxIdSnapshot}` : '', invoice.customerAddressSnapshot, [invoice.customerPostalCodeSnapshot, invoice.customerCitySnapshot, invoice.customerProvinceSnapshot, invoice.customerCountryCodeSnapshot].filter(Boolean).join(' · '), invoice.customerEmailSnapshot, invoice.customerPhoneSnapshot].filter(Boolean)
    const drawInfoCard = (x: number, title: string, lines: string[]) => {
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8); pdf.setTextColor(...muted)
      pdf.text(title, x, cardY + 4)
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(...navy)
      pdf.text(lines.slice(0, 5), x, cardY + 11, { maxWidth: cardW, lineHeightFactor: 1.5 })
    }
    drawInfoCard(14, 'EMISOR', companyInfo.slice(1))
    drawInfoCard(21 + cardW, 'FACTURAR A', customerInfo)

    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9); pdf.setTextColor(...navy)
    pdf.text('Conceptos', 14, 103)
    const pdfLines = JSON.parse(invoice.linesJson || '[]') as {
      description: string
      quantityMilliunits: number
      unitPriceCents: number
      taxRateBasisPoints: number
    }[]
    autoTable(pdf, {
      startY: 108,
      head: [['DESCRIPCIÓN', 'CANTIDAD', 'PRECIO', 'IVA', 'IMPORTE']],
      body: pdfLines.map((line) => [
        line.description,
        (line.quantityMilliunits / 1000).toLocaleString('es-ES'),
        euros(line.unitPriceCents),
        `${(line.taxRateBasisPoints / 100).toLocaleString('es-ES')}%`,
        euros(Math.round(line.quantityMilliunits * line.unitPriceCents / 1000 * (1 + line.taxRateBasisPoints / 10000))),
      ]),
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 9, textColor: navy, cellPadding: { top: 5, right: 4, bottom: 5, left: 4 }, lineColor: border, lineWidth: { bottom: 0.25 } },
      headStyles: { fillColor: [255, 255, 255], textColor: muted, fontStyle: 'bold', fontSize: 8, lineWidth: 0 },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
      didParseCell: (hookData) => {
        if (hookData.section === 'head') {
          hookData.cell.styles.halign = hookData.column.index === 0 ? 'left' : 'right'
        }
      },
      margin: { left: 14, right: 14 },
    })
    const endY = (pdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 125
    const totalY = endY + 15
    pdf.setDrawColor(...border); pdf.line(pageWidth - 82, totalY, pageWidth - 14, totalY)
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(...muted)
    pdf.text('Total (IVA incluido)', pageWidth - 82, totalY + 8)
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(13); pdf.setTextColor(...navy)
    pdf.text(euros(invoice.totalCents), pageWidth - 14, totalY + 8, { align: 'right' })
    if (invoice.notes) {
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.5); pdf.setTextColor(...muted)
      pdf.text('Notas', 14, totalY + 8)
      pdf.setTextColor(...navy); pdf.text(invoice.notes, 14, totalY + 14, { maxWidth: 100 })
    }
    if (localStorage.getItem('invoiceFooterEnabled') !== 'false') {
      const footerCompany = [
        invoice.sellerNameSnapshot,
        invoice.sellerTaxIdSnapshot ? `NIF ${invoice.sellerTaxIdSnapshot}` : '',
        invoice.sellerAddressSnapshot,
        [invoice.sellerPostalCodeSnapshot, invoice.sellerCitySnapshot, invoice.sellerProvinceSnapshot, invoice.sellerCountryCodeSnapshot].filter(Boolean).join(' · '),
        invoice.sellerEmailSnapshot,
        invoice.sellerPhoneSnapshot,
      ].filter(Boolean).join('  ·  ')
      const footerWidth = pageWidth - 28
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7); pdf.setTextColor(...muted)
      const companyFooterLines = footerCompany ? pdf.splitTextToSize(footerCompany, footerWidth) as string[] : []
      const footerText = localStorage.getItem('invoiceFooterText') ?? 'Gracias por su confianza.'
      const customFooterLines = footerText.trim()
        ? pdf.splitTextToSize(footerText.trim(), footerWidth) as string[]
        : []
      let footerY = 252
      if (companyFooterLines.length) {
        pdf.text(companyFooterLines, 14, footerY, { lineHeightFactor: 1.25 })
        footerY += companyFooterLines.length * 3.5 + 2
      }
      if (customFooterLines.length) {
        pdf.text(customFooterLines, 14, footerY, { lineHeightFactor: 1.25 })
      }
    }
    pdf.setDrawColor(...border); pdf.line(14, 278, pageWidth - 14, 278)
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(...muted)
    pdf.text(
      invoice.status === 'draft'
        ? 'BORRADOR DE DEMOSTRACIÓN · No es una factura emitida ni válida para facturación.'
        : 'EMISIÓN LOCAL DE PRUEBA · Sin envío a la AEAT ni integración VERI*FACTU.',
      14,
      285,
    )
    return { bytes: new Uint8Array(pdf.output('arraybuffer')), blob: pdf.output('blob') as Blob }
  }
  async function showPreview(invoice: Invoice) {
    try {
      const result = await makeInvoicePdf(invoice)
      setPreviewUrl((current) => { if (current) URL.revokeObjectURL(current); return URL.createObjectURL(result.blob) })
    } catch (e) { setError(errorMessage(e)) }
  }
  async function downloadInvoice(invoice: Invoice) {
    try {
      const { bytes } = await makeInvoicePdf(invoice)
      await saveGeneratedFile('pdf', `factura-${invoice.issueDate}`, bytes)
    } catch (e) { setError(errorMessage(e)) }
  }
  async function exportInvoices(format: CustomerExportFormat) {
    setExporting(true)
    try {
      const headers = ['Cliente', 'Fecha', 'Vencimiento', 'Estado', 'Conceptos', 'Total EUR']
      const rows = visibleInvoices.map((i) => [i.customerNameSnapshot, i.issueDate, i.dueDate ?? '', i.status, i.lineSummaries, (i.totalCents / 100).toFixed(2)])
      let bytes: Uint8Array
      if (format === 'csv') {
        const q = (s: string) => `"${s.replaceAll('"', '""')}"`
        bytes = new TextEncoder().encode(`\uFEFF${[headers, ...rows].map((r) => r.map(q).join(',')).join('\r\n')}`)
      } else if (format === 'xlsx') {
        const esc = (s: string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
        const cols = ['A','B','C','D','E','F']
        const rowsXml = [headers, ...rows].map((r, ri) => `<row r="${ri+1}">${r.map((v, ci) => `<c r="${cols[ci]}${ri+1}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`).join('')}</row>`).join('')
        bytes = zipSync({
          '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
          '_rels/.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
          'xl/workbook.xml': strToU8('<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Facturas" sheetId="1" r:id="rId1"/></sheets></workbook>'),
          'xl/_rels/workbook.xml.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
          'xl/worksheets/sheet1.xml': strToU8(`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`),
        })
      } else {
        const { jsPDF } = await import('jspdf'); const { default: autoTable } = await import('jspdf-autotable')
        const pdf = new jsPDF({ orientation: 'landscape' }); pdf.text('Listado de facturas', 14, 16)
        autoTable(pdf, { startY: 23, head: [headers], body: rows, styles: { fontSize: 8 } })
        bytes = new Uint8Array(pdf.output('arraybuffer'))
      }
      await saveGeneratedFile(format, 'facturas', bytes)
    } catch (e) { setError(errorMessage(e)) } finally { setExporting(false) }
  }
  return <div className="h-full overflow-y-auto p-8">
    <header className="flex items-start justify-between gap-4"><div><p className="text-sm text-muted-foreground">Ventas</p><h1 className="mt-1 text-2xl font-semibold">Facturas</h1><p className="mt-2 text-sm text-muted-foreground">{invoices.length} facturas · Los nuevos documentos se guardan como borradores</p></div><Button onClick={() => navigate('/invoices/new')} disabled={!customers.length || !products.length}><Plus size={16}/> Nueva factura</Button></header>
    {!customers.length && <p className="mt-4 text-sm text-muted-foreground">Añade al menos un cliente antes de crear facturas.</p>}
    {!products.length && <p className="mt-2 text-sm text-muted-foreground">Añade al menos un producto o servicio antes de crear facturas.</p>}
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <div className="relative w-full max-w-sm"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"/><input aria-label="Buscar facturas" value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Buscar por cliente, fecha o concepto" className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-9 text-sm shadow-sm"/>{search && <button type="button" aria-label="Limpiar búsqueda de facturas" onClick={()=>setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground"><X size={14}/></button>}</div>
       <DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" variant="outline" disabled={!visibleInvoices.length || exporting}>{exporting ? <LoaderCircle size={14} className="animate-spin"/> : <Download size={14}/>}Exportar<ChevronDown size={14}/></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={()=>void exportInvoices('csv')}><FileText size={14}/>CSV</DropdownMenuItem><DropdownMenuItem onSelect={()=>void exportInvoices('xlsx')}><FileSpreadsheet size={14}/>Excel</DropdownMenuItem><DropdownMenuItem onSelect={()=>void exportInvoices('pdf')}><FileText size={14}/>PDF</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    </div>
    <section className="mt-5 overflow-hidden rounded-xl border border-border bg-card">
      {!visibleInvoices.length ? <div className="flex flex-col items-center p-12 text-center"><FileText size={22} className="text-muted-foreground"/><p className="mt-3 text-sm text-muted-foreground">{search ? 'No hay coincidencias.' : 'Todavía no hay facturas.'}</p></div> :
      <>
        <div className="overflow-x-auto"><table className="w-full min-w-[810px] text-left text-sm"><thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground"><tr><SortableHeader label="Cliente" active={table.sortKey === 'customer'} direction={table.direction} onClick={() => table.toggleSort('customer')}/><SortableHeader label="Fecha" active={table.sortKey === 'date'} direction={table.direction} onClick={() => table.toggleSort('date')}/><th className="p-3">N.º</th><SortableHeader label="Estado" active={table.sortKey === 'status'} direction={table.direction} onClick={() => table.toggleSort('status')}/><SortableHeader label="Total" active={table.sortKey === 'total'} direction={table.direction} onClick={() => table.toggleSort('total')} className="text-right"/><th className="p-3 text-right">Acciones</th></tr></thead><tbody className="divide-y divide-border">{table.rows.map((i)=><tr key={i.id}><td className="p-3 font-medium">{i.customerNameSnapshot}</td><td className="p-3">{formatDate(i.issueDate)}</td><td className="p-3 font-mono tabular-nums">{i.number === null ? '—' : `${i.series}-${i.number}`}</td><td className="p-3"><Badge variant={i.status === 'issued' ? 'success' : i.status === 'void' ? 'destructive' : 'muted'}>{i.status === 'issued' ? <CircleCheck size={12}/> : i.status === 'void' ? <Ban size={12}/> : <CircleDashed size={12}/ >}{i.status === 'draft' ? 'Borrador' : i.status === 'issued' ? 'Emitida · local' : i.status === 'void' ? 'Anulada' : i.status === 'rectified' ? 'Rectificativa' : i.status}</Badge>{i.paidCents > 0 && <p className="mt-1 text-xs text-muted-foreground">Cobrado {euros(i.paidCents)}</p>}</td><td className="p-3 text-right font-medium tabular-nums">{euros(i.totalCents)}</td><td className="p-3 text-right"><div className="flex justify-end"><Button size="icon" variant="ghost" aria-label="Vista previa de factura" onClick={()=>void showPreview(i)}><Eye size={14}/></Button><Button size="icon" variant="ghost" aria-label="Descargar factura PDF" onClick={()=>void downloadInvoice(i)}><Download size={14}/></Button>{(i.status === 'issued' || i.status === 'rectified') && i.outstandingCents > 0 && <Button size="icon" variant="ghost" aria-label="Registrar cobro" onClick={()=>{setPaymentInvoice(i);setPaymentAmount((i.outstandingCents/100).toFixed(2))}}><CreditCard size={14}/></Button>}{i.status === 'draft' && <><Button size="sm" variant="outline" aria-label={`Emitir factura para ${i.customerNameSnapshot}`} disabled={issuingId !== null} onClick={()=>void issue(i)}><CircleCheck size={14}/>{issuingId === i.id ? 'Emitiendo…' : 'Emitir'}</Button><Button size="icon" variant="ghost" aria-label="Editar borrador" onClick={()=>navigate(`/invoices/${i.id}/edit`)}><Pencil size={14}/></Button><Button size="icon" variant="ghost" aria-label="Duplicar borrador" onClick={()=>navigate(`/invoices/new?duplicate=${i.id}`)}><Copy size={14}/></Button><Button size="icon" variant="ghost" aria-label="Eliminar borrador" onClick={()=>void remove(i)}><Trash2 size={14} className="text-destructive"/></Button></>}</div></td></tr>)}</tbody></table></div>
        <TablePagination page={table.page} pageCount={table.pageCount} pageSize={table.pageSize} total={table.total} onPageChange={table.setPage} onPageSizeChange={table.setPageSize}/>
      </>}
    </section>
    {previewUrl && <div role="dialog" aria-modal="true" aria-label="Vista previa de factura" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><div className="flex h-[90vh] w-full max-w-5xl flex-col rounded-xl bg-background p-3 shadow-xl"><div className="mb-2 flex justify-end"><Button variant="outline" onClick={()=>setPreviewUrl(null)}><X size={15}/>Cerrar vista previa</Button></div><iframe title="Vista previa de factura PDF" src={previewUrl} className="min-h-0 flex-1 rounded border"/></div></div>}
    {paymentInvoice && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(event)=>{if(event.target===event.currentTarget&&!savingPayment)setPaymentInvoice(null)}}><form role="dialog" aria-modal="true" aria-labelledby="payment-title" onSubmit={(event)=>void savePayment(event)} className="w-full max-w-md space-y-4 rounded-xl border border-border bg-card p-5 shadow-xl"><header><h2 id="payment-title" className="font-semibold">Registrar cobro</h2><p className="mt-1 text-sm text-muted-foreground">{paymentInvoice.customerNameSnapshot} · Pendiente {euros(paymentInvoice.outstandingCents)}</p></header><label className="block space-y-1.5 text-sm"><span className="font-medium">Importe (€)</span><input required type="number" min="0.01" max={(paymentInvoice.outstandingCents/100).toFixed(2)} step="0.01" value={paymentAmount} onChange={(event)=>setPaymentAmount(event.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3"/></label><label className="block space-y-1.5 text-sm"><span className="font-medium">Fecha de cobro</span><input required type="date" value={paymentDate} onChange={(event)=>setPaymentDate(event.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3"/></label><label className="block space-y-1.5 text-sm"><span className="font-medium">Método (opcional)</span><input value={paymentMethod} onChange={(event)=>setPaymentMethod(event.target.value)} placeholder="Transferencia, efectivo…" className="h-9 w-full rounded-md border border-input bg-background px-3"/></label>{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}<footer className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={savingPayment} onClick={()=>setPaymentInvoice(null)}>Cancelar</Button><Button disabled={savingPayment}>{savingPayment&&<LoaderCircle size={14} className="animate-spin"/>}Guardar cobro</Button></footer></form></div>}
  </div>
}
