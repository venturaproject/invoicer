import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { LocaleProvider } from './context/LocaleProvider'
import { ThemeProvider } from './context/ThemeProvider'
const Home = lazy(() => import('./pages/Home').then((module) => ({ default: module.Home })))
const Settings = lazy(() => import('./pages/Settings').then((module) => ({ default: module.Settings })))
const CompanySettings = lazy(() => import('./pages/CompanySettings').then((module) => ({ default: module.CompanySettings })))
const Customers = lazy(() => import('./pages/Customers').then((module) => ({ default: module.Customers })))
const Products = lazy(() => import('./pages/Products').then((module) => ({ default: module.Products })))
const Invoices = lazy(() => import('./pages/Invoices').then((module) => ({ default: module.Invoices })))
const InvoiceCreate = lazy(() => import('./pages/InvoiceCreate').then((module) => ({ default: module.InvoiceCreate })))
const CustomerForm = lazy(() => import('./pages/CustomerForm').then((module) => ({ default: module.CustomerForm })))
const ProductForm = lazy(() => import('./pages/ProductForm').then((module) => ({ default: module.ProductForm })))

export function App() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-muted-foreground">Cargando…</div>}>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="company" element={<CompanySettings />} />
              <Route path="customers" element={<Customers />} />
              <Route path="customers/new" element={<CustomerForm />} />
              <Route path="customers/:customerId/edit" element={<CustomerForm />} />
              <Route path="products" element={<Products />} />
              <Route path="products/new" element={<ProductForm />} />
              <Route path="products/:productId/edit" element={<ProductForm />} />
              <Route path="invoices" element={<Invoices />} />
              <Route path="invoices/new" element={<InvoiceCreate />} />
              <Route path="invoices/:invoiceId/edit" element={<InvoiceCreate />} />
              <Route path="settings" element={<Settings />} />
            </Route>
          </Routes>
          </Suspense>
        </BrowserRouter>
      </ThemeProvider>
    </LocaleProvider>
  )
}
