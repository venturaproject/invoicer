import { NavLink, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Building2, FileText, Package, Settings, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLocale } from '@/context/LocaleProvider'
import { getCompanyProfile, type CompanyProfile } from '@/api/company'

export function Sidebar() {
  const { t } = useLocale()
  const location = useLocation()
  const [company, setCompany] = useState<CompanyProfile | null>(null)

  useEffect(() => {
    let active = true
    getCompanyProfile().then((profile) => {
      if (active) setCompany(profile)
    }).catch(() => {})
    const updateCompany = (event: Event) => {
      const profile = (event as CustomEvent<CompanyProfile>).detail
      if (profile) setCompany(profile)
    }
    window.addEventListener('company-profile-updated', updateCompany)
    return () => {
      active = false
      window.removeEventListener('company-profile-updated', updateCompany)
    }
  }, [location.pathname])

  return (
    <nav className="w-48 bg-card text-muted-foreground flex flex-col flex-shrink-0 select-none border-r border-border">
      <div className="flex min-h-[65px] items-center gap-2.5 border-b border-border px-3 py-3">
        <img
          src={company?.logoDataUrl || '/invoicer.svg'}
          alt=""
          className="size-8 shrink-0 rounded object-contain"
        />
        <span className="line-clamp-2 text-sm font-semibold leading-tight text-foreground" title={company?.legalName || 'Invoicer'}>
          {company?.legalName || 'Invoicer'}
        </span>
      </div>
      <ul className="flex flex-1 flex-col gap-0.5 p-2">
        <NavItem to="/" end icon={<FileText size={14} />} label="Resumen" />
        <NavItem to="/customers" icon={<Users size={14} />} label="Clientes" />
        <NavItem to="/products" icon={<Package size={14} />} label="Productos" />
        <NavItem to="/invoices" icon={<FileText size={14} />} label="Facturas" />
        <NavItem to="/company" icon={<Building2 size={14} />} label="Empresa" />
      </ul>
      <ul className="border-t border-border p-2">
        <NavItem to="/settings" icon={<Settings size={14} />} label={t('nav.settings')} />
      </ul>
    </nav>
  )
}

function NavItem({
  to,
  icon,
  label,
  end,
}: {
  to: string
  icon: React.ReactNode
  label: string
  end?: boolean
}) {
  return (
    <li>
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors',
            isActive
              ? 'bg-primary/10 text-primary font-medium'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )
        }
      >
        {icon}
        {label}
      </NavLink>
    </li>
  )
}
