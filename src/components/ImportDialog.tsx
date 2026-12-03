import { useRef, useState } from 'react'
import { Download, FileSpreadsheet, LoaderCircle, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { downloadImportTemplate } from '@/lib/importSpreadsheet'
import { errorMessage } from '@/api/customers'
import { cell, readSpreadsheet } from '@/lib/importSpreadsheet'

interface ImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  context: string
  description: string
  templateName: string
  sheetName: string
  headers: string[]
  example: string[]
  existingNames: string[]
  onImport: (file: File, rows: Record<string, unknown>[]) => Promise<void>
  importing: boolean
}

export function ImportDialog({
  open, onOpenChange, context, description, templateName, sheetName, headers, example, existingNames, onImport, importing,
}: ImportDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [previewFile, setPreviewFile] = useState<File | null>(null)
  const [previewRows, setPreviewRows] = useState<Record<string, unknown>[]>([])
  const existingNameSet = new Set(existingNames.map((name) =>
    name.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLocaleLowerCase(),
  ))

  if (!open) return null

  async function downloadTemplate() {
    setDownloading(true)
    setError(null)
    try {
      await downloadImportTemplate(templateName, sheetName, headers, example)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setDownloading(false)
    }
  }

  async function chooseFile(file?: File) {
    if (!file) return
    setError(null)
    try {
      const rows = await readSpreadsheet(file)
      if (!rows.length) throw new Error('El archivo no contiene filas de datos.')
      setPreviewFile(file)
      setPreviewRows(rows)
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function confirmImport() {
    if (!previewFile) return
    setError(null)
    try {
      await onImport(previewFile, previewRows)
      onOpenChange(false)
      setPreviewFile(null)
      setPreviewRows([])
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  const previewName = (row: Record<string, unknown>) =>
    cell(row, 'Nombre o razón social', 'Nombre', 'Cliente', 'Razón social', 'Producto', 'Producto o servicio', 'Servicio')
  const duplicateCount = previewRows.filter((row) =>
    existingNameSet.has(previewName(row).normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLocaleLowerCase()),
  ).filter((row) => previewName(row)).length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !importing && !downloading) onOpenChange(false)
    }} onKeyDown={(event) => {
      if (event.key === 'Escape' && !importing && !downloading) onOpenChange(false)
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="import-dialog-title"
        className="w-full max-w-lg rounded-xl border border-border bg-card shadow-xl">
        <header className="flex items-start justify-between border-b border-border px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileSpreadsheet size={18}/></div>
            <div>
              <h2 id="import-dialog-title" className="font-semibold">Importar {context}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            </div>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Cerrar importador"
            disabled={importing || downloading} onClick={() => onOpenChange(false)}><X size={16}/></Button>
        </header>
        <div className="space-y-5 p-5">
          <div className="rounded-lg border border-border bg-muted/30 p-4">
            <h3 className="text-sm font-medium">1. Prepara el archivo</h3>
            <p className="mt-1 text-sm text-muted-foreground">Usa la plantilla para respetar los encabezados. También puedes importar CSV con esos mismos nombres de columna.</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" disabled={downloading || importing} onClick={() => void downloadTemplate()}>
              {downloading ? <LoaderCircle size={14} className="animate-spin"/> : <Download size={14}/>}
              Descargar plantilla Excel
            </Button>
          </div>
          {!previewFile ? <div className="rounded-lg border border-border p-4">
            <h3 className="text-sm font-medium">2. Selecciona el archivo</h3>
            <p className="mt-1 text-sm text-muted-foreground">Se leerá la primera hoja. Las filas sin nombre o con datos no válidos se omitirán.</p>
            <input ref={inputRef} type="file" accept=".csv,.xlsx" className="sr-only"
              onChange={(event) => { void chooseFile(event.target.files?.[0]); event.currentTarget.value = '' }}/>
            <Button type="button" className="mt-3" disabled={importing || downloading} onClick={() => inputRef.current?.click()}>
              {importing ? <LoaderCircle size={14} className="animate-spin"/> : <Upload size={14}/>}
              {importing ? 'Importando…' : 'Elegir archivo CSV o Excel'}
            </Button>
          </div> : <div className="rounded-lg border border-border p-4">
            <div className="flex items-start justify-between gap-3">
              <div><h3 className="text-sm font-medium">Vista previa</h3><p className="mt-1 text-sm text-muted-foreground">{previewFile.name} · {previewRows.length} filas detectadas.</p></div>
              <Button type="button" size="sm" variant="ghost" onClick={() => { setPreviewFile(null); setPreviewRows([]); inputRef.current?.click() }}>Cambiar archivo</Button>
            </div>
            {duplicateCount > 0 && <p className="mt-3 rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">{duplicateCount} fila(s) parecen coincidir con registros existentes por nombre y se omitirán para evitar duplicados.</p>}
            <div className="mt-3 overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-xs"><thead className="bg-muted/50"><tr>{Object.keys(previewRows[0] ?? {}).slice(0, 4).map((header) => <th key={header} className="px-2 py-2 font-medium">{header}</th>)}</tr></thead>
                <tbody className="divide-y divide-border">{previewRows.slice(0, 4).map((row, index) => <tr key={index}>{Object.keys(previewRows[0] ?? {}).slice(0, 4).map((header) => <td key={header} className="max-w-40 truncate px-2 py-2">{String(row[header] ?? '—')}</td>)}</tr>)}</tbody>
              </table>
            </div>
            {previewRows.length > 4 && <p className="mt-2 text-xs text-muted-foreground">Mostrando las primeras 4 filas.</p>}
            <Button type="button" className="mt-4" disabled={importing || downloading} onClick={() => void confirmImport()}>
              {importing ? <LoaderCircle size={14} className="animate-spin"/> : <Upload size={14}/>}
              {importing ? 'Importando…' : `Importar ${previewRows.length} filas`}
            </Button>
          </div>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      </section>
    </div>
  )
}
