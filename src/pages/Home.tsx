import { ArrowDownToLine, ArrowUpRight, FilePlus2, FileText, LoaderCircle, Users, ClipboardList, Package, Clock3 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useNavigate } from 'react-router-dom'
import { loadDemoData } from '@/api/demo'
import { errorMessage, getCompanyProfile } from '@/api/company'
import { listCustomers } from '@/api/customers'
import { getDashboardMetrics, type DashboardMetrics, type MonthlyMetric } from '@/api/dashboard'
import { listInvoices, type Invoice } from '@/api/invoices'
import { listProducts, type Product } from '@/api/products'
import { Badge } from '@/components/ui/badge'

const money = (cents: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100)

function MiniSparkline({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(...values, 1)
  const points = values.map((value, index) => {
    const x = values.length < 2 ? 40 : 2 + (index * 76) / (values.length - 1)
    const y = 25 - (value / max) * 21
    return `${x},${y}`
  })
  const path = points.map((point, index) => `${index ? 'L' : 'M'}${point}`).join(' ')
  return (
    <svg role="img" aria-label={label} viewBox="0 0 80 28" className="h-8 w-24 shrink-0 overflow-visible">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary" />
      {points.length > 0 && <circle cx={points[points.length - 1].split(',')[0]} cy={points[points.length - 1].split(',')[1]} r="2.5" className="fill-primary" />}
    </svg>
  )
}

export function Home() {
  const navigate = useNavigate()
  const [customersCount, setCustomersCount] = useState(0)
  const [companyConfigured, setCompanyConfigured] = useState(false)
  const [loadingDemo, setLoadingDemo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dashboard, setDashboard] = useState<DashboardMetrics | null>(null)
  const [recentInvoices, setRecentInvoices] = useState<Invoice[]>([])
  const [products, setProducts] = useState<Product[]>([])

  useEffect(() => {
    Promise.all([listCustomers(), getCompanyProfile(), getDashboardMetrics(), listInvoices(), listProducts()])
      .then(([customers, company, summary, invoices, productRows]) => {
        setCustomersCount(customers.length)
        setCompanyConfigured(Boolean(company?.legalName.trim()))
        setDashboard(summary)
        setRecentInvoices(invoices.slice(0, 3))
        setProducts(productRows)
      })
      .catch(() => {})
  }, [])

  const monthly: MonthlyMetric[] = dashboard?.months ?? []
  const metrics = [
    { label: 'Facturado este mes', value: dashboard ? money(dashboard.billedCents) : '—', icon: ArrowUpRight, detail: dashboard?.billedCents ? 'Facturas emitidas este mes' : 'Sin facturas emitidas', series: monthly.map((month) => month.billedCents), chartLabel: 'Facturación mensual de los últimos seis meses' },
    { label: 'Pendiente de cobro', value: dashboard ? money(dashboard.outstandingCents) : '—', icon: ArrowDownToLine, detail: dashboard?.outstandingCents ? 'Saldo de facturas emitidas' : 'Sin pagos pendientes', series: monthly.map((month) => month.outstandingCents), chartLabel: 'Saldo pendiente mensual de los últimos seis meses' },
    { label: 'Borradores', value: dashboard ? money(dashboard.draftsCents) : '—', icon: ClipboardList, detail: dashboard?.draftsCount ? `${dashboard.draftsCount} borradores · no emitidos` : 'Sin borradores', series: monthly.map((month) => month.draftsCents), chartLabel: 'Importe de borradores creados en los últimos seis meses' },
    {
      label: 'Clientes',
      value: dashboard ? String(dashboard.customersCount) : String(customersCount),
      icon: Users,
      detail: customersCount === 1 ? 'Cliente en tu directorio' : customersCount ? 'Clientes en tu directorio' : 'Añade tu primer cliente',
      series: monthly.map((month) => month.customersCount),
      chartLabel: 'Crecimiento acumulado de clientes en los últimos seis meses',
    },
  ]

  async function seedDemo() {
    setLoadingDemo(true)
    setError(null)
    try {
      await loadDemoData()
      setCustomersCount((await listCustomers()).length)
      const [invoices, productRows, company] = await Promise.all([listInvoices(), listProducts(), getCompanyProfile()])
      setRecentInvoices(invoices.slice(0, 3))
      setProducts(productRows)
      setCompanyConfigured(Boolean(company?.legalName.trim()))
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setLoadingDemo(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Tu negocio, de un vistazo</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Resumen</h1>
        </div>
        <Button onClick={() => navigate('/invoices/new')}>
          <FilePlus2 size={16} />
          Nueva factura
        </Button>
      </header>

      <section aria-label="Indicadores" className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon, detail, series, chartLabel }) => (
          <article key={label} className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{label}</span>
              <Icon size={16} />
            </div>
            <div className="mt-3 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-2xl font-semibold">{value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
              </div>
              <MiniSparkline values={series} label={chartLabel} />
            </div>
          </article>
        ))}
      </section>

      {!companyConfigured ? <section className="mt-8 rounded-xl border border-dashed border-border bg-card/50 p-8 text-center">
        <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
          <FileText size={20} />
        </div>
        <h2 className="mt-4 text-base font-semibold">Empieza configurando tu negocio</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
          Completa los datos de tu empresa y después añade clientes y productos
          para preparar tus primeras facturas.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={() => navigate('/company')}>Configurar empresa</Button>
          {!customersCount && (
            <Button variant="secondary" onClick={() => void seedDemo()} disabled={loadingDemo}>
              {loadingDemo ? <LoaderCircle size={15} className="animate-spin" /> : <Users size={15} />}
              Cargar datos de demostración
            </Button>
          )}
        </div>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
      </section> : (
        <section aria-label="Información del negocio" className="mt-8 grid gap-4 lg:grid-cols-2">
          <article className="rounded-xl border border-border bg-card text-card-foreground shadow-sm">
            <header className="flex items-start justify-between gap-3 border-b border-border p-5">
              <div>
                <h2 className="flex items-center gap-2 font-semibold"><Clock3 size={17} className="text-muted-foreground"/>Actividad reciente</h2>
                <p className="mt-1 text-sm text-muted-foreground">Últimas facturas guardadas en tu espacio.</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/invoices')}>Ver facturas <ArrowUpRight size={14}/></Button>
            </header>
            {recentInvoices.length ? (
              <ul className="divide-y divide-border">
                {recentInvoices.map((invoice) => (
                  <li key={invoice.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{invoice.customerNameSnapshot}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{invoice.issueDate} · {invoice.lineSummaries || 'Factura'}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <Badge variant={invoice.status === 'issued' ? 'success' : 'muted'}>
                        {invoice.status === 'draft' ? 'Borrador' : invoice.status === 'issued' ? 'Emitida' : invoice.status}
                      </Badge>
                      <span className="text-sm font-medium tabular-nums">{money(invoice.totalCents)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-8 text-center">
                <FileText size={20} className="mx-auto text-muted-foreground"/>
                <p className="mt-2 text-sm text-muted-foreground">Aún no hay facturas.</p>
                <Button className="mt-3" size="sm" variant="outline" onClick={() => navigate('/invoices/new')}>Crear primera factura</Button>
              </div>
            )}
          </article>

          <article className="rounded-xl border border-border bg-card text-card-foreground shadow-sm">
            <header className="flex items-start justify-between gap-3 border-b border-border p-5">
              <div>
                <h2 className="flex items-center gap-2 font-semibold"><Package size={17} className="text-muted-foreground"/>Catálogo</h2>
                <p className="mt-1 text-sm text-muted-foreground">Productos y servicios disponibles para facturar.</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/products')}>Abrir catálogo <ArrowUpRight size={14}/></Button>
            </header>
            <div className="p-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="mt-1 text-sm text-muted-foreground">productos y servicios activos</p>
                </div>
                <Badge variant="outline">{products.length} en total</Badge>
              </div>
              {products.length ? (
                <ul className="mt-5 divide-y divide-border rounded-md border border-border">
                  {products.slice(0, 3).map((product) => (
                    <li key={product.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                      <span className="truncate font-medium">{product.name}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{money(product.unitPriceCents)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-5 rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
                  Añade productos o servicios para preparar tus facturas.
                </p>
              )}
            </div>
          </article>
        </section>
      )}
    </div>
  )
}
