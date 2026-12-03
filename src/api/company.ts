import { invoke } from '@tauri-apps/api/core'

export interface CompanyProfile {
  legalName: string
  taxId: string
  address: string
  postalCode: string
  city: string
  province: string
  countryCode: string
  email: string
  phone: string
  logoDataUrl: string
}

export const getCompanyProfile = () =>
  invoke<CompanyProfile | null>('get_company_profile')

export async function saveCompanyProfile(profile: CompanyProfile) {
  const saved = await invoke<CompanyProfile>('save_company_profile', { profile })
  window.dispatchEvent(new CustomEvent('company-profile-updated', { detail: saved }))
  return saved
}

export function errorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String(error.message)
  }
  return String(error)
}
