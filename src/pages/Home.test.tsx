import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { Home } from './Home'

vi.mock('@/api/customers', () => ({
  listCustomers: vi.fn().mockResolvedValue([]),
}))

vi.mock('@/api/company', () => ({
  getCompanyProfile: vi.fn().mockResolvedValue(null),
  errorMessage: (error: unknown) => String(error),
}))

describe('Dashboard', () => {
  it('shows the empty state and navigates to new invoice creation', () => {
    function CurrentPath() {
      return <span data-testid="current-path">{useLocation().pathname}</span>
    }

    render(
      <MemoryRouter>
        <Home />
        <CurrentPath />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Resumen' })).toBeInTheDocument()
    expect(screen.getByText('Empieza configurando tu negocio')).toBeInTheDocument()
    const newInvoiceButton = screen.getByRole('button', { name: 'Nueva factura' })
    expect(newInvoiceButton).toBeEnabled()
    fireEvent.click(newInvoiceButton)
    expect(screen.getByTestId('current-path')).toHaveTextContent('/invoices/new')
    expect(screen.getByRole('button', { name: /Cargar datos de demostración/ })).toBeEnabled()
  })
})
