import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { Customers } from './Customers'
import { CustomerForm } from './CustomerForm'

const api = vi.hoisted(() => ({
  listCustomers: vi.fn(),
  saveCustomer: vi.fn(),
  deleteCustomer: vi.fn(),
  exportCustomers: vi.fn(),
}))

vi.mock('@/api/customers', () => ({
  ...api,
  errorMessage: (error: unknown) => String(error),
}))

vi.mock('@/lib/customerExports', () => ({
  exportCustomers: api.exportCustomers,
}))

function renderCustomerRoutes(path = '/customers') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/customers" element={<Customers />} />
        <Route path="/customers/new" element={<CustomerForm />} />
        <Route path="/customers/:customerId/edit" element={<CustomerForm />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Customers', () => {
  beforeEach(() => {
    api.listCustomers.mockResolvedValue([])
    api.exportCustomers.mockResolvedValue(true)
    api.saveCustomer.mockImplementation(async (input) => {
      const saved = { id: 'customer-1', ...input, createdAt: '2026-12-03', updatedAt: '2026-12-03' }
      api.listCustomers.mockResolvedValue([saved])
      return saved
    })
  })

  it('creates a customer and shows it in the directory', async () => {
    renderCustomerRoutes()

    fireEvent.click(await screen.findByRole('button', { name: 'Añadir cliente' }))
    await screen.findByRole('heading', { name: 'Nuevo cliente' })
    fireEvent.change(screen.getByLabelText(/Nombre o razón social/), {
      target: { value: '  Cliente de Prueba  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cliente' }))

    await waitFor(() => {
      expect(api.saveCustomer).toHaveBeenCalledWith(
        expect.objectContaining({ legalName: '  Cliente de Prueba  ' }),
      )
    })
    expect(await screen.findByText('Cliente de Prueba')).toBeInTheDocument()
  })

  it('exports the visible directory to the selected formats', async () => {
    api.listCustomers.mockResolvedValue([{
      id: 'customer-1',
      legalName: 'Cliente de Prueba',
      taxId: 'DEMO-1',
      address: '',
      postalCode: '',
      city: '',
      province: '',
      countryCode: 'ES',
      email: '',
      phone: '',
      notes: '',
      createdAt: '2026-12-03',
      updatedAt: '2026-12-03',
    }])
    renderCustomerRoutes()

    const user = userEvent.setup()
    await screen.findByText('Cliente de Prueba')
    await user.click(screen.getByRole('button', { name: 'Exportar' }))
    await user.click(await screen.findByRole('menuitem', { name: /Exportar como CSV/ }))
    await waitFor(() => expect(api.exportCustomers).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ legalName: 'Cliente de Prueba' })]),
      'csv',
    ))
    await user.click(screen.getByRole('button', { name: 'Exportar' }))
    await user.click(await screen.findByRole('menuitem', { name: /Exportar a Excel/ }))
    await waitFor(() => expect(api.exportCustomers).toHaveBeenLastCalledWith(
      expect.any(Array),
      'xlsx',
    ))
    await user.click(screen.getByRole('button', { name: 'Exportar' }))
    await user.click(await screen.findByRole('menuitem', { name: /Exportar como PDF/ }))
    await waitFor(() => expect(api.exportCustomers).toHaveBeenLastCalledWith(
      expect.any(Array),
      'pdf',
    ))
  })

  it('clears the client search using the inline clear button', async () => {
    api.listCustomers.mockResolvedValue([
      { id: 'one', legalName: 'Cliente Alfa', taxId: '', address: '', postalCode: '', city: '', province: '', countryCode: 'ES', email: '', phone: '', notes: '', createdAt: '', updatedAt: '' },
      { id: 'two', legalName: 'Cliente Beta', taxId: '', address: '', postalCode: '', city: '', province: '', countryCode: 'ES', email: '', phone: '', notes: '', createdAt: '', updatedAt: '' },
    ])
    renderCustomerRoutes()

    await screen.findByText('Cliente Alfa')
    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar clientes' }), {
      target: { value: 'Alfa' },
    })
    expect(screen.queryByText('Cliente Beta')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }))
    expect(screen.getByText('Cliente Beta')).toBeInTheDocument()
  })
})
