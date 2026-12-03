import { invoke } from '@tauri-apps/api/core'

export interface Customer {
  id: string
  legalName: string
  taxId: string
  address: string
  postalCode: string
  city: string
  province: string
  countryCode: string
  email: string
  phone: string
  notes: string
  logoDataUrl: string
  createdAt: string
  updatedAt: string
}

export type CustomerInput = Omit<Customer, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: string
}

export const listCustomers = () => invoke<Customer[]>('list_customers')
export const saveCustomer = (input: CustomerInput) =>
  invoke<Customer>('save_customer', { input })
export const deleteCustomer = (id: string) =>
  invoke<void>('delete_customer', { id })

export function errorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String(error.message)
  }
  return String(error)
}
