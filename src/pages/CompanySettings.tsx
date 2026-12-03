import { FormEvent, useEffect, useState } from 'react'
import { Check, ImagePlus, LoaderCircle, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { errorMessage, getCompanyProfile, saveCompanyProfile, type CompanyProfile } from '@/api/company'

const emptyProfile: CompanyProfile = {
  legalName: '',
  taxId: '',
  address: '',
  postalCode: '',
  city: '',
  province: '',
  countryCode: 'ES',
  email: '',
  phone: '',
  logoDataUrl: '',
}

const fields: { key: keyof CompanyProfile; label: string; required?: boolean; autoComplete?: string }[] = [
  { key: 'legalName', label: 'Nombre o razón social', required: true, autoComplete: 'organization' },
  { key: 'taxId', label: 'NIF / CIF', required: true, autoComplete: 'off' },
  { key: 'address', label: 'Dirección', autoComplete: 'street-address' },
  { key: 'postalCode', label: 'Código postal', autoComplete: 'postal-code' },
  { key: 'city', label: 'Localidad', autoComplete: 'address-level2' },
  { key: 'province', label: 'Provincia', autoComplete: 'address-level1' },
  { key: 'countryCode', label: 'País (código)', autoComplete: 'country' },
  { key: 'email', label: 'Correo electrónico', autoComplete: 'email' },
  { key: 'phone', label: 'Teléfono', autoComplete: 'tel' },
]

export function CompanySettings() {
  const [profile, setProfile] = useState(emptyProfile)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)

  useEffect(() => {
    getCompanyProfile()
      .then((savedProfile) => {
        if (savedProfile) setProfile(savedProfile)
      })
      .catch((cause: unknown) => setError(errorMessage(cause)))
      .finally(() => setLoading(false))
  }, [])

  function updateField(key: keyof CompanyProfile, value: string) {
    setProfile((current) => ({ ...current, [key]: value }))
    setSaved(false)
  }

  async function persistLogo(logoDataUrl: string) {
    const updatedProfile = { ...profile, logoDataUrl }
    setProfile(updatedProfile)
    setSaved(false)
    setSaving(true)
    setError(null)
    try {
      setProfile(await saveCompanyProfile(updatedProfile))
      setSaved(true)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  function selectLogo(file?: File) {
    setLogoError(null)
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setLogoError('Selecciona una imagen PNG, JPG o WebP.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError('El logo no puede superar los 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') void persistLogo(reader.result)
    }
    reader.onerror = () => setLogoError('No se pudo leer la imagen seleccionada.')
    reader.readAsDataURL(file)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      setProfile(await saveCompanyProfile(profile))
      setSaved(true)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-8">
      <header>
        <p className="text-sm text-muted-foreground">Configuración fiscal</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Mi empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Estos datos identifican al emisor y se usarán al preparar tus facturas.
        </p>
      </header>

      <form onSubmit={submit} className="mt-8 max-w-3xl space-y-6">
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">Logo de la empresa</h2>
          <p className="mt-1 text-sm text-muted-foreground">PNG, JPG o WebP. Tamaño máximo: 2 MB.</p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            {profile.logoDataUrl ? (
              <img src={profile.logoDataUrl} alt="Vista previa del logo" className="h-20 w-20 rounded-md border border-border bg-white object-contain p-1" />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-md border border-dashed border-border text-muted-foreground">
                <ImagePlus size={24} />
              </div>
            )}
            <label className="inline-flex cursor-pointer">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={loading || saving}
                onChange={(event) => {
                  selectLogo(event.currentTarget.files?.[0])
                  event.currentTarget.value = ''
                }}
              />
              <span className="inline-flex h-9 items-center gap-2 rounded-md border border-input px-3 text-sm hover:bg-accent">
                <ImagePlus size={15} /> Elegir imagen
              </span>
            </label>
            {profile.logoDataUrl && (
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => void persistLogo('')}>
                <Trash2 size={14} /> Quitar logo
              </Button>
            )}
          </div>
          {logoError && <p role="alert" className="mt-3 text-sm text-destructive">{logoError}</p>}
        </section>
        <section className="grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
          {fields.map(({ key, label, required, autoComplete }) => (
            <label key={key} className={`space-y-1.5 ${key === 'address' ? 'sm:col-span-2' : ''}`}>
              <span className="text-sm font-medium">
                {label}{required && <span className="text-destructive"> *</span>}
              </span>
              <input
                autoComplete={autoComplete}
                required={required}
                disabled={loading || saving}
                value={profile[key]}
                onChange={(event) => updateField(key, event.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60"
              />
            </label>
          ))}
        </section>

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {saved && <p role="status" className="inline-flex items-center gap-1.5 text-sm text-emerald-600"><Check size={15} /> Cambios guardados</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={loading || saving}>
            {saving && <LoaderCircle size={15} className="animate-spin" />}
            Guardar datos
          </Button>
        </div>
      </form>
    </div>
  )
}
