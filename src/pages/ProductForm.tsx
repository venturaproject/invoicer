import { FormEvent, useEffect, useState } from 'react'
import { ArrowLeft, LoaderCircle, Package } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { listProducts, saveProduct, type ProductInput } from '@/api/products'
import { errorMessage } from '@/api/customers'

const blankProduct = (): ProductInput => ({
  name: '',
  description: '',
  unitPriceCents: 0,
  taxRateBasisPoints: Number(localStorage.getItem('defaultTaxRate') ?? '2100'),
  active: true,
})

export function ProductForm() {
  const navigate = useNavigate()
  const { productId } = useParams()
  const [form, setForm] = useState<ProductInput>(blankProduct)
  const [loading, setLoading] = useState(Boolean(productId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!productId) return
    listProducts()
      .then((products) => {
        const product = products.find((item) => item.id === productId)
        if (!product) throw new Error('No se encontró el producto solicitado.')
        setForm(product)
      })
      .catch((cause: unknown) => setError(errorMessage(cause)))
      .finally(() => setLoading(false))
  }, [productId])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      await saveProduct(form)
      navigate('/products')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-8">
      <header className="flex items-start gap-3">
        <Button type="button" variant="ghost" size="icon" aria-label="Volver a productos" onClick={() => navigate('/products')}>
          <ArrowLeft size={17} />
        </Button>
        <div>
          <p className="text-sm text-muted-foreground">Catálogo</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{productId ? 'Editar producto o servicio' : 'Nuevo producto o servicio'}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Define su descripción, precio e impuesto aplicable.</p>
        </div>
      </header>
      {loading ? (
        <div className="mt-8 flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <LoaderCircle size={16} className="animate-spin" /> Cargando producto…
        </div>
      ) : (
        <form onSubmit={submit} className="mt-8 max-w-3xl space-y-5">
          <section className="grid gap-5 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm sm:col-span-2">
              <span className="font-medium">Nombre</span>
              <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="h-9 w-full rounded-md border border-input bg-background px-3 shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" />
            </label>
            <label className="space-y-1.5 text-sm sm:col-span-2">
              <span className="font-medium">Descripción</span>
              <textarea rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">Precio sin impuestos (€)</span>
              <input required type="number" min="0" step="0.01" value={(form.unitPriceCents / 100).toFixed(2)} onChange={(event) => setForm({ ...form, unitPriceCents: Math.round(Number(event.target.value) * 100) })} className="h-9 w-full rounded-md border border-input bg-background px-3 shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium">IVA (%)</span>
              <Select value={String(form.taxRateBasisPoints)} onValueChange={(value) => setForm({ ...form, taxRateBasisPoints: Number(value) })}>
                <SelectTrigger aria-label="IVA (%)"><SelectValue placeholder="Selecciona IVA" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="2100">21%</SelectItem><SelectItem value="1000">10%</SelectItem>
                  <SelectItem value="400">4%</SelectItem><SelectItem value="0">0%</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="inline-flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} className="size-4 rounded border-input accent-primary" />
              <span>Disponible para nuevas facturas</span>
            </label>
          </section>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <section className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4">
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><Package size={14}/>Catálogo de productos</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={() => navigate('/products')}>Cancelar</Button>
              <Button type="submit" disabled={saving || loading}>
                {saving && <LoaderCircle size={15} className="animate-spin"/>}Guardar producto
              </Button>
            </div>
          </section>
        </form>
      )}
    </div>
  )
}
