import { invoke } from '@tauri-apps/api/core'

export type CustomerExportFormat = 'csv' | 'pdf' | 'xlsx'

export const saveCustomerExport = (format: CustomerExportFormat, bytes: Uint8Array) =>
  invoke<boolean>('save_customer_export', { format, bytes: Array.from(bytes) })

export const saveGeneratedFile = (format: CustomerExportFormat, filename: string, bytes: Uint8Array) =>
  invoke<boolean>('save_generated_file', { format, filename, bytes: Array.from(bytes) })
