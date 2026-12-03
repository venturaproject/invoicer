import { FormEvent, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, FilePlus2, LoaderCircle, Plus, Trash2 } from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { listCustomers, type Customer } from '@/api/customers'
import { createInvoiceDraft, getInvoiceDraft } from '@/api/invoices'
import { listProducts, type Product } from '@/api/products'
import { errorMessage } from '@/api/customers'

const today = new Date().toISOString().slice(0, 10)
const dueDateFromPreference = () => {
  const date = new Date()
  date.setDate(date.getDate() + Number(localStorage.getItem('defaultDueDays') ?? '30'))
  return date.toISOString().slice(0, 10)
}
const money = (cents: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100)

export function InvoiceCreate() {
  const navigate = useNavigate()
  const { invoiceId } = useParams()
  const [searchParams] = useSearchParams()
  const duplicateId = searchParams.get('duplicate')
  const draftId = invoiceId ?? duplicateId
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [customerId, setCustomerId] = useState('')
  const [lines, setLines] = useState([{ productId: '', quantity: '1', description: '', unitPriceCents: 0, taxRateBasisPoints: 2100 }])
  const [issueDate, setIssueDate] = useState(today)
  const [dueDate, setDueDate] = useState(dueDateFromPreference)
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([listCustomers(), listProducts()])
      .then(([customerRows, productRows]) => {
        setCustomers(customerRows)
        const activeProducts = productRows.filter((product) => product.active)
        setProducts(activeProducts)
        if (customerRows[0]) setCustomerId(customerRows[0].id)
        if (draftId) {
          return getInvoiceDraft(draftId).then((draft) => {
            setCustomerId(draft.customerId)
            setIssueDate(draft.issueDate)
            setDueDate(draft.dueDate ?? '')
            setNotes(draft.notes)
            setLines(draft.lines.map((line) => ({
              productId: activeProducts.find((product) => product.name === line.description)?.id ?? '',
              quantity: String(line.quantityMilliunits / 1000),
              description: line.description,
              unitPriceCents: line.unitPriceCents,
              taxRateBasisPoints: line.taxRateBasisPoints,
            })))
          })
        }
        if (activeProducts[0]) setLines([{ productId: activeProducts[0].id, quantity: '1', description: activeProducts[0].name, unitPriceCents: activeProducts[0].unitPriceCents, taxRateBasisPoints: activeProducts[0].taxRateBasisPoints }])
      })
      .catch((cause: unknown) => setError(errorMessage(cause)))
      .finally(() => setLoading(false))
  }, [draftId])

  const total = useMemo(() => lines.reduce((sum, line) => {
    return sum + (line.description
      ? Math.round(line.unitPriceCents * Number(line.quantity || 0) * (1 + line.taxRateBasisPoints / 10000))
      : 0)
  }, 0), [lines])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!customerId || saving || lines.some((line) => !line.description.trim() || Number(line.quantity) <= 0)) return
    setSaving(true)
    setError(null)
    try {
      await createInvoiceDraft({
        ...(invoiceId ? { id: invoiceId } : {}),
        customerId,
        series: localStorage.getItem('invoiceSeries') || 'F',
        issueDate,
        dueDate: dueDate || null,
        notes,
        lines: lines.map((line) => ({
          description: line.description,
          quantityMilliunits: Math.round(Number(line.quantity) * 1000),
          unitPriceCents: line.unitPriceCents,
          taxRateBasisPoints: line.taxRateBasisPoints,
        })),
      })
      navigate('/invoices')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-8">
      <header className="flex items-start gap-3">
        <Button type="button" variant="ghost" size="icon" aria-label="Volver a facturas" onClick={() => navigate('/invoices')}>
          <ArrowLeft size={17} />
        </Button>
        <div>
          <p className="text-sm text-muted-foreground">Ventas · Facturas</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{invoiceId ? 'Editar borrador' : duplicateId ? 'Duplicar borrador' : 'Nueva factura'}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Completa los datos para guardar un nuevo borrador.</p>
        </div>
      </header>

      {loading ? (
        <div className="mt-8 flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <LoaderCircle size={16} className="animate-spin" /> Cargando clientes y productos…
        </div>
      ) : (customers.length === 0 || products.length === 0) && !draftId ? (
        <div className="mt-8 rounded-xl border border-border bg-card p-8">
          <h2 className="font-medium">Faltan datos para crear la factura</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Necesitas al menos un cliente y un producto o servicio activo en el catálogo.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {customers.length === 0 && <Button variant="outline" onClick={() => navigate('/customers')}>Ir a Clientes</Button>}
            {products.length === 0 && <Button variant="outline" onClick={() => navigate('/products')}>Ir a Productos</Button>}
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-8 max-w-3xl space-y-5">
          <section className="grid gap-5 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span className="font-medium">Cliente</span>
              <SearchableSelect value={customerId} onValueChange={setCustomerId}
                options={customers.map((customer) => ({
                  value: customer.id,
                  label: customer.legalName,
                  keywords: `${customer.taxId} ${customer.email} ${customer.city}`,
                }))}
                placeholder="Selecciona un cliente" searchPlaceholder="Buscar cliente por nombre, NIF o correo…"
                ariaLabel="Cliente" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">Fecha de factura</span>
              <DatePicker required value={issueDate} onChange={setIssueDate} ariaLabel="Fecha de factura" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">Fecha de vencimiento</span>
              <DatePicker value={dueDate} onChange={setDueDate} ariaLabel="Fecha de vencimiento" />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium">Notas</span>
              <input value={notes} onChange={(event) => setNotes(event.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" />
            </label>
          </section>

          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <header className="flex items-center justify-between border-b border-border p-5">
              <div><h2 className="font-semibold">Líneas de factura</h2><p className="mt-1 text-sm text-muted-foreground">Añade uno o varios productos o servicios.</p></div>
              <Button type="button" variant="outline" size="sm" onClick={() => {
                const product = products[0]
                setLines((current) => [...current, { productId: product?.id ?? '', quantity: '1', description: product?.name ?? '', unitPriceCents: product?.unitPriceCents ?? 0, taxRateBasisPoints: product?.taxRateBasisPoints ?? 2100 }])
              }}>
                <Plus size={14}/> Añadir línea
              </Button>
            </header>
            <div className="divide-y divide-border">
              {lines.map((line, index) => {
                const lineTotal = Math.round(line.unitPriceCents * Number(line.quantity || 0) * (1 + line.taxRateBasisPoints / 10000))
                return <div key={index} className="grid min-w-0 gap-x-4 gap-y-4 p-5 sm:grid-cols-2">
                  <label className="min-w-0 space-y-2 text-sm">
                    <span className="font-medium">Producto o servicio</span>
                    <SearchableSelect value={line.productId} onValueChange={(value) => setLines((current) => current.map((item, i) => {
                      if (i !== index) return item
                      const product = products.find((candidate) => candidate.id === value)
                      return product ? { ...item, productId: value, description: product.name, unitPriceCents: product.unitPriceCents, taxRateBasisPoints: product.taxRateBasisPoints } : item
                    }))}
                      options={products.map((item) => ({ value: item.id, label: `${item.name} · ${money(item.unitPriceCents)}`, keywords: item.description }))}
                      placeholder="Selecciona un producto" searchPlaceholder="Buscar producto o servicio…" ariaLabel={`Producto de línea ${index + 1}`} />
                  </label>
                  <label className="min-w-0 space-y-2 text-sm">
                    <span className="font-medium">Descripción</span>
                    <input required value={line.description} onChange={(event) => setLines((current) => current.map((item, i) => i === index ? { ...item, description: event.target.value } : item))}
                      className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" />
                  </label>
                  <div className="grid min-w-0 items-end gap-3 sm:col-span-2 sm:grid-cols-[minmax(76px,0.8fr)_minmax(100px,1fr)_minmax(72px,0.75fr)_minmax(96px,auto)_36px]">
                    <label className="min-w-0 space-y-2 text-sm">
                      <span className="font-medium">Cantidad</span>
                      <input required type="number" min="0.001" step="0.001" value={line.quantity}
                        onChange={(event) => setLines((current) => current.map((item, i) => i === index ? { ...item, quantity: event.target.value } : item))}
                        className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" />
                    </label>
                    <label className="min-w-0 space-y-2 text-sm">
                      <span className="font-medium">Precio (€)</span>
                      <input required type="number" min="0" step="0.01" value={(line.unitPriceCents / 100).toFixed(2)}
                        onChange={(event) => setLines((current) => current.map((item, i) => i === index ? { ...item, unitPriceCents: Math.round(Number(event.target.value) * 100) } : item))}
                        className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" />
                    </label>
                    <label className="min-w-0 space-y-2 text-sm">
                      <span className="font-medium">IVA (%)</span>
                      <input required type="number" min="0" max="100" step="0.01" value={(line.taxRateBasisPoints / 100).toFixed(2)}
                        onChange={(event) => setLines((current) => current.map((item, i) => i === index ? { ...item, taxRateBasisPoints: Math.round(Number(event.target.value) * 100) } : item))}
                        className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" />
                    </label>
                    <div className="min-w-0 pb-1 text-right text-sm">
                      <span className="block text-xs leading-4 text-muted-foreground">Total con IVA</span>
                      <p className="font-medium tabular-nums">{money(lineTotal)}</p>
                    </div>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Eliminar línea ${index + 1}`}
                      disabled={lines.length === 1} onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>
                      <Trash2 size={15} className="text-destructive"/>
                    </Button>
                  </div>
                </div>
              })}
            </div>
          </section>

          <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Total estimado · IVA incluido</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{money(total)}</p>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => navigate('/invoices')}>Cancelar</Button>
              <Button type="submit" disabled={saving || !customerId || lines.some((line) => !line.description.trim() || Number(line.quantity) <= 0)}>
                {saving ? <LoaderCircle size={15} className="animate-spin" /> : <FilePlus2 size={15} />}
                {invoiceId ? 'Guardar cambios' : 'Guardar borrador'}
              </Button>
            </div>
          </section>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>
      )}
    </div>
  )
}
