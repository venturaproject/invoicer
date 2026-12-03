import { invoke } from '@tauri-apps/api/core'

export interface Invoice {
  id: string
  series: string
  number: number | null
  customerNameSnapshot: string
  sellerNameSnapshot: string
  sellerTaxIdSnapshot: string
  sellerAddressSnapshot: string
  sellerPostalCodeSnapshot: string
  sellerCitySnapshot: string
  sellerProvinceSnapshot: string
  sellerCountryCodeSnapshot: string
  sellerEmailSnapshot: string
  sellerPhoneSnapshot: string
  sellerLogoDataUrlSnapshot: string
  customerTaxIdSnapshot: string
  customerAddressSnapshot: string
  customerPostalCodeSnapshot: string
  customerCitySnapshot: string
  customerProvinceSnapshot: string
  customerCountryCodeSnapshot: string
  customerEmailSnapshot: string
  customerPhoneSnapshot: string
  issueDate: string
  dueDate: string | null
  status: string
  issuedAt: string | null
  currency: string
  totalCents: number
  notes: string
  lineSummaries: string
  linesJson: string
  paidCents: number
  outstandingCents: number
}

export interface InvoiceLineInput {
  description: string
  quantityMilliunits: number
  unitPriceCents: number
  taxRateBasisPoints: number
}

export interface InvoiceDraft {
  id: string
  customerId: string
  series: string
  issueDate: string
  dueDate: string | null
  notes: string
  lines: InvoiceLineInput[]
}

export const listInvoices = () => invoke<Invoice[]>('list_invoices')
export const issueInvoice = (id: string) => invoke<{ series: string; number: number }>('issue_invoice', { id })
export const getInvoiceDraft = (id: string) => invoke<InvoiceDraft>('get_invoice_draft', { id })
export const addInvoicePayment = (input: {
  invoiceId: string
  amountCents: number
  paidAt: string
  method: string
  notes: string
}) => invoke<void>('add_invoice_payment', { input })
export const createInvoiceDraft = (input: {
  id?: string
  customerId: string
  series: string
  issueDate: string
  dueDate: string | null
  notes: string
  lines: InvoiceLineInput[]
}) => invoke<string>('create_invoice_draft', { input })
export const deleteInvoiceDraft = (id: string) => invoke<void>('delete_invoice_draft', { id })
