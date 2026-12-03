import { FormEvent, useEffect, useState } from 'react'
import { ArrowLeft, ImagePlus, LoaderCircle, UserRound, X } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { CustomerAvatar } from '@/components/CustomerAvatar'
import { errorMessage, listCustomers, saveCustomer, type CustomerInput } from '@/api/customers'

const emptyCustomer: CustomerInput = {
  legalName: '', taxId: '', address: '', postalCode: '', city: '', province: '', logoDataUrl: '',
  countryCode: 'ES', email: '', phone: '', notes: '',
}

const fields: { key: keyof CustomerInput; label: string; type?: string; required?: boolean }[] = [
  { key: 'legalName', label: 'Nombre o razón social', required: true },
  { key: 'taxId', label: 'NIF / CIF' },
  { key: 'email', label: 'Correo electrónico', type: 'email' },
  { key: 'phone', label: 'Teléfono', type: 'tel' },
  { key: 'address', label: 'Dirección' },
  { key: 'postalCode', label: 'Código postal' },
  { key: 'city', label: 'Localidad' },
  { key: 'province', label: 'Provincia' },
  { key: 'countryCode', label: 'País (código)' },
]

export function CustomerForm() {
  const navigate = useNavigate()
  const { customerId } = useParams()
  const [form, setForm] = useState<CustomerInput>(emptyCustomer)
  const [loading, setLoading] = useState(Boolean(customerId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function selectLogo(file?: File) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError('El logo debe ser PNG, JPG o WebP y no superar 2 MB.')
      return
    }
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('No se pudo leer la imagen.'))
        reader.readAsDataURL(file)
      })
      setForm((current) => ({ ...current, logoDataUrl: dataUrl }))
      setError(null)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  useEffect(() => {
    if (!customerId) return
    listCustomers()
      .then((customers) => {
        const customer = customers.find((item) => item.id === customerId)
        if (!customer) throw new Error('No se encontró el cliente solicitado.')
        setForm(customer)
      })
      .catch((cause: unknown) => setError(errorMessage(cause)))
      .finally(() => setLoading(false))
  }, [customerId])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      await saveCustomer(form)
      navigate('/customers')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-8">
      <header className="flex items-start gap-3">
        <Button type="button" variant="ghost" size="icon" aria-label="Volver a clientes" onClick={() => navigate('/customers')}>
          <ArrowLeft size={17} />
        </Button>
        <div>
          <p className="text-sm text-muted-foreground">Directorio de facturación</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{customerId ? 'Editar cliente' : 'Nuevo cliente'}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Los datos se guardan localmente en este dispositivo.</p>
        </div>
      </header>
      {loading ? (
        <div className="mt-8 flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <LoaderCircle size={16} className="animate-spin" /> Cargando cliente…
        </div>
      ) : (
        <form onSubmit={submit} className="mt-8 max-w-3xl space-y-5">
          <section className="grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
            <div className="flex items-center gap-4 sm:col-span-2">
              <CustomerAvatar logoDataUrl={form.logoDataUrl} alt="Logo del cliente" className="size-16 rounded-full border border-border bg-muted object-cover"/>
              <div className="space-y-2">
                <p className="text-sm font-medium">Logo del cliente</p>
                <div className="flex gap-2">
                  <label className="inline-flex cursor-pointer">
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => { void selectLogo(event.target.files?.[0]); event.currentTarget.value = '' }}/>
                    <span className="inline-flex h-8 items-center gap-2 rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-accent"><ImagePlus size={14}/>Elegir imagen</span>
                  </label>
                  {form.logoDataUrl && <Button type="button" size="sm" variant="ghost" onClick={() => setForm((current) => ({ ...current, logoDataUrl: '' }))}><X size={14}/>Quitar</Button>}
                </div>
                <p className="text-xs text-muted-foreground">PNG, JPG o WebP · máximo 2 MB.</p>
              </div>
            </div>
            {fields.map(({ key, label, type, required }) => (
              <label key={key} className={`space-y-1.5 ${key === 'legalName' || key === 'address' ? 'sm:col-span-2' : ''}`}>
                <span className="text-sm font-medium">{label}{required && <span className="text-destructive"> *</span>}</span>
                <input type={type ?? 'text'} required={required} value={String(form[key] ?? '')}
                  onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" />
              </label>
            ))}
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-sm font-medium">Notas internas</span>
              <textarea rows={3} value={form.notes}
                onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" />
            </label>
          </section>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <section className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4">
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><UserRound size={14}/>Perfil de cliente</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={() => navigate('/customers')}>Cancelar</Button>
              <Button type="submit" disabled={saving || loading}>
                {saving && <LoaderCircle size={15} className="animate-spin"/>}Guardar cliente
              </Button>
            </div>
          </section>
        </form>
      )}
    </div>
  )
}
