import { saveGeneratedFile } from '@/api/customerExport'

export async function readSpreadsheet(file: File): Promise<Record<string, unknown>[]> {
  const XLSX = await import('xlsx')
  const bytes = await file.arrayBuffer()
  const workbook = XLSX.read(bytes, { type: 'array', cellDates: false })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  if (!sheet) throw new Error('El archivo no contiene ninguna hoja.')
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
}

export async function downloadImportTemplate(
  filename: string,
  sheetName: string,
  headers: string[],
  example: string[],
) {
  const XLSX = await import('xlsx')
  const sheet = XLSX.utils.aoa_to_sheet([headers, example])
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName)
  const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  await saveGeneratedFile('xlsx', filename, new Uint8Array(bytes))
}

export function cell(row: Record<string, unknown>, ...names: string[]): string {
  const normalized = new Map(Object.entries(row).map(([key, value]) => [
    key.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLocaleLowerCase(),
    String(value ?? '').trim(),
  ]))
  for (const name of names) {
    const value = normalized.get(name.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLocaleLowerCase())
    if (value) return value
  }
  return ''
}
