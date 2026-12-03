import { invoke } from '@tauri-apps/api/core'

export interface MonthlyMetric {
  month: string
  billedCents: number
  outstandingCents: number
  draftsCents: number
  customersCount: number
}

export interface DashboardMetrics {
  billedCents: number
  outstandingCents: number
  draftsCents: number
  draftsCount: number
  customersCount: number
  months: MonthlyMetric[]
}

export const getDashboardMetrics = () => invoke<DashboardMetrics>('get_dashboard_metrics')
