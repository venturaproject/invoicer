import { Monitor, Sun, Moon, Check, Pipette, Download, LoaderCircle, AlertCircle, Shield, SlidersHorizontal, ReceiptText, Percent, FileText, Info, Upload } from 'lucide-react'
import { useTheme, ACCENT_COLORS } from '@/context/ThemeProvider'
import { cn } from '@/lib/utils'
import { useLocale, type Locale } from '@/context/LocaleProvider'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { errorMessage } from '@/api/company'
import { Button } from '@/components/ui/button'

type ThemeOption = { value: 'system' | 'light' | 'dark'; labelKey: 'settings.theme.system' | 'settings.theme.light' | 'settings.theme.dark'; icon: React.ReactNode }

const THEME_OPTIONS: ThemeOption[] = [
  { value: 'system', labelKey: 'settings.theme.system', icon: <Monitor size={14} /> },
  { value: 'light',  labelKey: 'settings.theme.light',  icon: <Sun size={14} /> },
  { value: 'dark',   labelKey: 'settings.theme.dark',   icon: <Moon size={14} /> },
]

function hexToHsl(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h = 0, s = 0
  const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break
      case g: h = ((b - r) / d + 2) / 6; break
      case b: h = ((r - g) / d + 4) / 6; break
    }
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`
}

function hslToHex(hsl: string): string {
  const [h, s, l] = hsl.split(/[\s%]+/).map(Number)
  const sl = s / 100, ll = l / 100
  const a = sl * Math.min(ll, 1 - ll)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const color = ll - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)
    return Math.round(255 * color).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

export function Settings() {
  const { theme, setTheme, accent, setAccent, fontSize, setFontSize } = useTheme()
  const { locale, setLocale, t } = useLocale()
  const customHex = accent.id === 'custom' ? hslToHex(accent.primary) : '#6d28d9'
  const [area, setArea] = useState('facturacion')
  const [series, setSeries] = useState(() => localStorage.getItem('invoiceSeries') ?? 'F')
  const [dueDays, setDueDays] = useState(() => localStorage.getItem('defaultDueDays') ?? '30')
  const [taxRate, setTaxRate] = useState(() => localStorage.getItem('defaultTaxRate') ?? '2100')
  const [dateFormat, setDateFormat] = useState(() => localStorage.getItem('dateFormat') ?? 'dd/MM/yyyy')
  const [invoiceFooterEnabled, setInvoiceFooterEnabled] = useState(
    () => localStorage.getItem('invoiceFooterEnabled') !== 'false',
  )
  const [invoiceFooterText, setInvoiceFooterText] = useState(
    () => localStorage.getItem('invoiceFooterText') ?? 'Gracias por su confianza.',
  )
  const [backupBusy, setBackupBusy] = useState(false)
  const [backupError, setBackupError] = useState<string | null>(null)
  const [restoreBusy, setRestoreBusy] = useState(false)
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null)

  const areas = [
    { id: 'facturacion', label: 'Facturación', icon: ReceiptText },
    { id: 'impuestos', label: 'Impuestos', icon: Percent },
    { id: 'documentos', label: 'Documentos', icon: FileText },
    { id: 'apariencia', label: 'Apariencia', icon: SlidersHorizontal },
    { id: 'datos', label: 'Datos y privacidad', icon: Shield },
    { id: 'aplicacion', label: 'Aplicación', icon: Info },
  ]

  function store(key: string, value: string, update: (value: string) => void) {
    localStorage.setItem(key, value)
    update(value)
  }

  async function exportBackup() {
    setBackupBusy(true)
    setBackupError(null)
    try {
      await invoke<boolean>('backup_database')
    } catch (error) {
      setBackupError(errorMessage(error))
    } finally {
      setBackupBusy(false)
    }
  }

  async function restoreBackup() {
    if (!window.confirm('Restaurar una copia reemplazará los datos actuales. Antes se guardará una copia de seguridad automática. ¿Continuar?')) return
    setRestoreBusy(true)
    setBackupError(null)
    setRestoreMessage(null)
    try {
      const restored = await invoke<boolean>('restore_database')
      if (restored) setRestoreMessage('Copia restaurada. Cierra y vuelve a abrir la aplicación para actualizar todas las vistas.')
    } catch (error) {
      setBackupError(errorMessage(error))
    } finally {
      setRestoreBusy(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-8">
      <header>
        <p className="text-sm text-muted-foreground">Preferencias de la aplicación</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{t('settings.title')}</h1>
      </header>
      <div role="tablist" aria-label="Áreas de ajustes" className="mt-6 flex flex-wrap gap-1 border-b border-border">
        {areas.map(({ id, label, icon: Icon }) => (
          <button key={id} role="tab" aria-selected={area === id} onClick={() => setArea(id)}
            className={cn('inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors',
              area === id ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            <Icon size={15}/>{label}
          </button>
        ))}
      </div>

      <section role="tabpanel" className="mt-6 max-w-3xl space-y-6">
      {area === 'facturacion' && <>
        <div><h2 className="font-semibold">Facturación</h2><p className="mt-1 text-sm text-muted-foreground">Valores predeterminados para nuevos documentos.</p></div>
        <div className="grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm"><span className="font-medium">Serie predeterminada</span><input value={series} maxLength={10} onChange={(e) => store('invoiceSeries', e.target.value.toUpperCase(), setSeries)} className="h-9 w-full rounded-md border border-input bg-background px-3"/></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium">Plazo de pago predeterminado (días)</span><input type="number" min="0" max="365" value={dueDays} onChange={(e) => store('defaultDueDays', e.target.value, setDueDays)} className="h-9 w-full rounded-md border border-input bg-background px-3"/></label>
        </div>
        <p className="text-xs text-muted-foreground">La serie se aplicará a los nuevos borradores. La numeración fiscal definitiva requiere un flujo de emisión y validación específico.</p>
      </>}
      {area === 'impuestos' && <>
        <div><h2 className="font-semibold">Impuestos</h2><p className="mt-1 text-sm text-muted-foreground">Configura el tipo sugerido al dar de alta productos.</p></div>
        <div className="rounded-xl border border-border bg-card p-5">
          <label className="flex items-center justify-between gap-6 text-sm"><span><span className="block font-medium">IVA predeterminado para productos nuevos</span><span className="mt-1 block text-xs text-muted-foreground">Podrás cambiarlo individualmente en cada producto.</span></span>
            <Select value={taxRate} onValueChange={(value) => store('defaultTaxRate', value, setTaxRate)}><SelectTrigger className="w-32" aria-label="IVA predeterminado"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="2100">21%</SelectItem><SelectItem value="1000">10%</SelectItem><SelectItem value="400">4%</SelectItem><SelectItem value="0">0%</SelectItem></SelectContent></Select>
          </label>
        </div>
        <p className="text-xs text-muted-foreground">Los tipos y su aplicación deben revisarse según la operación y la normativa aplicable. La aplicación no está certificada fiscalmente.</p>
      </>}
      {area === 'documentos' && <>
        <div><h2 className="font-semibold">Documentos</h2><p className="mt-1 text-sm text-muted-foreground">Preferencias de presentación de facturas y fechas.</p></div>
        <div className="grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
          <div className="space-y-1.5 text-sm"><span className="font-medium">Moneda</span><div className="flex h-9 items-center rounded-md border border-input bg-muted/40 px-3">EUR · Euro</div><p className="text-xs text-muted-foreground">La gestión de múltiples monedas todavía no está disponible.</p></div>
          <label className="space-y-1.5 text-sm"><span className="font-medium">Formato de fecha</span><Select value={dateFormat} onValueChange={(value) => store('dateFormat', value, setDateFormat)}><SelectTrigger aria-label="Formato de fecha"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="dd/MM/yyyy">DD/MM/AAAA</SelectItem><SelectItem value="yyyy-MM-dd">AAAA-MM-DD</SelectItem></SelectContent></Select></label>
        </div>
        <div className="space-y-4 rounded-xl border border-border bg-card p-5">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={invoiceFooterEnabled}
              onChange={(event) => {
                setInvoiceFooterEnabled(event.target.checked)
                localStorage.setItem('invoiceFooterEnabled', String(event.target.checked))
              }}
              className="mt-0.5 size-4 accent-primary"
            />
            <span>
              <span className="block font-medium">{t('settings.documents.footerEnabled')}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{t('settings.documents.footerDescription')}</span>
            </span>
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">{t('settings.documents.footerText')}</span>
            <textarea
              value={invoiceFooterText}
              maxLength={160}
              rows={2}
              onChange={(event) => {
                setInvoiceFooterText(event.target.value)
                localStorage.setItem('invoiceFooterText', event.target.value)
              }}
              placeholder={t('settings.documents.footerPlaceholder')}
              className="w-full resize-y rounded-md border border-input bg-background px-3 py-2"
            />
            <span className="block text-xs text-muted-foreground">
              {t('settings.documents.footerNote')}
            </span>
          </label>
        </div>
      </>}
      {area === 'apariencia' && <>
      <section className="space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('settings.language.section')}
        </h3>
        <div className="flex items-center justify-between gap-6">
          <div>
            <p className="text-sm font-medium">{t('settings.language.label')}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{t('settings.language.description')}</p>
          </div>
          <Select value={locale} onValueChange={(value) => setLocale(value as Locale)}>
            <SelectTrigger className="w-36" aria-label={t('settings.language.label')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="es">{t('settings.language.es')}</SelectItem>
              <SelectItem value="en">{t('settings.language.en')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </section>

      <section className="space-y-6">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('settings.appearance')}
        </h3>

        {/* Tema */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{t('settings.theme.label')}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{t('settings.theme.description')}</p>
          </div>
          <div className="flex items-center gap-px rounded-lg border border-border bg-muted p-0.5">
            {THEME_OPTIONS.map((opt) => (
              <button key={opt.value} onClick={() => setTheme(opt.value)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all',
                  theme === opt.value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}>
                {opt.icon}{t(opt.labelKey)}
              </button>
            ))}
          </div>
        </div>

        {/* Color de acento */}
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-sm font-medium">{t('settings.color.label')}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{t('settings.color.description')}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {ACCENT_COLORS.map((color) => (
              <button key={color.id} title={color.label} onClick={() => setAccent(color)}
                className="relative w-7 h-7 rounded-full transition-transform hover:scale-110 focus:outline-none"
                style={{ backgroundColor: `hsl(${color.primary})` }}>
                {accent.id === color.id && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <Check size={13} strokeWidth={3} className="text-white drop-shadow" />
                  </span>
                )}
              </button>
            ))}
            <label title={t('settings.color.custom')}
              className="relative w-7 h-7 rounded-full transition-transform hover:scale-110 cursor-pointer overflow-hidden border-2 border-dashed border-border flex items-center justify-center"
              style={accent.id === 'custom' ? { backgroundColor: `hsl(${accent.primary})`, borderStyle: 'solid', borderColor: 'transparent' } : {}}>
              {accent.id === 'custom'
                ? <Check size={13} strokeWidth={3} className="text-white drop-shadow relative z-10 pointer-events-none" />
                : <Pipette size={12} className="text-muted-foreground relative z-10 pointer-events-none" />}
              <input type="color" value={customHex}
                onChange={(e) => setAccent({ id: 'custom', label: 'Personalizado', primary: hexToHsl(e.target.value), primaryFg: '210 20% 98%' })}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
            </label>
          </div>
        </div>

        {/* Tamaño de fuente */}
        <div className="flex items-center justify-between gap-6">
          <div>
            <p className="text-sm font-medium">{t('settings.fontSize.label')}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{t('settings.fontSize.description')}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground w-4 text-right">A</span>
            <input
              type="range" min={12} max={20} step={1} value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-28 accent-primary"
            />
            <span className="text-sm font-medium w-4 text-right">A</span>
            <span className="text-xs text-muted-foreground w-8">{fontSize}px</span>
          </div>
        </div>
      </section>
      </>}
      {area === 'datos' && <>
        <div><h2 className="font-semibold">Datos y privacidad</h2><p className="mt-1 text-sm text-muted-foreground">Los datos se guardan localmente en este dispositivo.</p></div>
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="text-sm font-medium">Copia de seguridad</h3>
          <p className="mt-1 text-sm text-muted-foreground">Guarda una copia completa de la base SQLite: empresa, logo, clientes, productos, facturas y cobros.</p>
          <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => void exportBackup()} disabled={backupBusy || restoreBusy}>
            {backupBusy ? <LoaderCircle size={15} className="animate-spin"/> : <Download size={15}/>}Exportar copia
          </Button>
          <Button variant="outline" onClick={() => void restoreBackup()} disabled={backupBusy || restoreBusy}>
            {restoreBusy ? <LoaderCircle size={15} className="animate-spin"/> : <Upload size={15}/>}Restaurar copia
          </Button>
          </div>
          {backupError && <p role="alert" className="mt-3 text-sm text-destructive">{backupError}</p>}
          {restoreMessage && <p role="status" className="mt-3 text-sm text-muted-foreground">{restoreMessage}</p>}
          <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground"><AlertCircle size={14} className="mt-0.5 shrink-0"/>Antes de restaurar se validará la base y se guardará una copia automática de seguridad. Las preferencias de apariencia de este dispositivo no forman parte de la copia.</p>
        </div>
      </>}
      {area === 'aplicacion' && <>
        <div><h2 className="font-semibold">Aplicación</h2><p className="mt-1 text-sm text-muted-foreground">Información de esta instalación.</p></div>
        <div className="divide-y divide-border rounded-xl border border-border bg-card px-5">
          <div className="flex justify-between py-4 text-sm"><span className="text-muted-foreground">Nombre</span><span>Invoicer</span></div>
          <div className="flex justify-between py-4 text-sm"><span className="text-muted-foreground">Versión</span><span>0.1.0</span></div>
          <div className="flex justify-between py-4 text-sm"><span className="text-muted-foreground">Actualizaciones</span><span className="text-muted-foreground">No configuradas</span></div>
        </div>
      </>}
      </section>
    </div>
  )
}
