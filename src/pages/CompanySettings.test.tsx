import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CompanySettings } from './CompanySettings'

const api = vi.hoisted(() => ({
  getCompanyProfile: vi.fn(),
  saveCompanyProfile: vi.fn(),
}))

vi.mock('@/api/company', () => ({
  getCompanyProfile: api.getCompanyProfile,
  saveCompanyProfile: api.saveCompanyProfile,
  errorMessage: (error: unknown) => String(error),
}))

describe('CompanySettings', () => {
  beforeEach(() => {
    api.getCompanyProfile.mockResolvedValue(null)
    api.saveCompanyProfile.mockImplementation(async (profile) => profile)
  })

  it('loads and saves company profile fields', async () => {
    render(<CompanySettings />)

    fireEvent.change(await screen.findByLabelText(/Nombre o razón social/), {
      target: { value: 'Empresa Ejemplo SL' },
    })
    fireEvent.change(screen.getByLabelText(/NIF \/ CIF/), {
      target: { value: 'B12345678' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar datos' }))

    await waitFor(() => {
      expect(api.saveCompanyProfile).toHaveBeenCalledWith(
        expect.objectContaining({ legalName: 'Empresa Ejemplo SL', taxId: 'B12345678' }),
      )
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Cambios guardados')
  })
})
