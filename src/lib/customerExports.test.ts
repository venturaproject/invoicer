import { beforeEach, describe, expect, it, vi } from 'vitest'
import { exportCustomers } from './customerExports'
import { strFromU8, unzipSync } from 'fflate'

const save = vi.hoisted(() => vi.fn())
vi.mock('@/api/customerExport', () => ({ saveCustomerExport: save }))

const customer = {
  id: 'customer-1',
  legalName: 'Cliente de prueba',
  taxId: 'DEMO-1',
  address: 'Calle de Ejemplo, 1',
  postalCode: '28000',
  city: 'Madrid',
  province: 'Madrid',
  countryCode: 'ES',
  email: 'cliente@example.com',
  phone: '+34 000 000 001',
  notes: '',
  logoDataUrl: '',
  createdAt: '2026-12-03',
  updatedAt: '2026-12-03',
}

describe('customer exports', () => {
  beforeEach(() => {
    save.mockClear()
    save.mockResolvedValue(true)
  })

  it('creates a UTF-8 CSV with a header row', async () => {
    await exportCustomers([customer], 'csv')
    const [format, bytes] = save.mock.calls[0] as ['csv', Uint8Array]
    const csv = new TextDecoder().decode(bytes)

    expect(format).toBe('csv')
    expect(csv).toContain('Nombre o razón social')
    expect(csv).toContain('Cliente de prueba')
  })

  it('creates a real XLSX workbook', async () => {
    await exportCustomers([customer], 'xlsx')
    const [format, bytes] = save.mock.calls[0] as ['xlsx', Uint8Array]
    const workbookFiles = unzipSync(bytes)
    const worksheet = strFromU8(workbookFiles['xl/worksheets/sheet1.xml'])

    expect(format).toBe('xlsx')
    expect(Array.from(bytes.slice(0, 2))).toEqual([0x50, 0x4b])
    expect(worksheet).toContain('Cliente de prueba')
    expect(worksheet).toContain('autoFilter')
  })

  it('creates a PDF document', async () => {
    await exportCustomers([customer], 'pdf')
    const [format, bytes] = save.mock.calls[0] as ['pdf', Uint8Array]
    const signature = new TextDecoder().decode(bytes.slice(0, 5))

    expect(format).toBe('pdf')
    expect(signature).toBe('%PDF-')
  })
})
