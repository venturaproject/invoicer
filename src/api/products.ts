import { invoke } from '@tauri-apps/api/core'

export interface Product {
  id: string
  name: string
  description: string
  unitPriceCents: number
  taxRateBasisPoints: number
  active: boolean
}

export type ProductInput = Omit<Product, 'id'> & { id?: string }
export const listProducts = () => invoke<Product[]>('list_products')
export const saveProduct = (input: ProductInput) => invoke<Product>('save_product', { input })
export const deleteProduct = (id: string) => invoke<void>('delete_product', { id })
