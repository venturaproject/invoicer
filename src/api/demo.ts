import { invoke } from '@tauri-apps/api/core'

export interface DemoSeedResult {
  companyName: string
  customersCreated: number
}

export const loadDemoData = () => invoke<DemoSeedResult>('load_demo_data')
