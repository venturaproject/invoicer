import type { Customer } from '@/api/customers'
import { saveCustomerExport, type CustomerExportFormat } from '@/api/customerExport'
import { strToU8, zipSync } from 'fflate'

const columns: { header: string; key: keyof Customer; width: number }[] = [
  { header: 'Nombre o razón social', key: 'legalName', width: 34 },
  { header: 'NIF / CIF', key: 'taxId', width: 18 },
  { header: 'Dirección', key: 'address', width: 35 },
  { header: 'Código postal', key: 'postalCode', width: 14 },
  { header: 'Localidad', key: 'city', width: 20 },
  { header: 'Provincia', key: 'province', width: 20 },
  { header: 'País', key: 'countryCode', width: 10 },
  { header: 'Correo electrónico', key: 'email', width: 32 },
  { header: 'Teléfono', key: 'phone', width: 18 },
]

const value = (customer: Customer, key: keyof Customer) => String(customer[key] ?? '')

async function createCsv(customers: Customer[]) {
  const escape = (text: string) => `"${text.replaceAll('"', '""')}"`
  const lines = [
    columns.map((column) => escape(column.header)).join(','),
    ...customers.map((customer) =>
      columns.map((column) => escape(value(customer, column.key))).join(','),
    ),
  ]
  return new TextEncoder().encode(`\uFEFF${lines.join('\r\n')}`)
}

async function createXlsx(customers: Customer[]) {
  const xmlEscape = (text: string) => text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
  const columnName = (index: number) => String.fromCharCode(65 + index)
  const cell = (reference: string, text: string) =>
    `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(text)}</t></is></c>`
  const rows = [
    columns.map((column, index) => cell(`${columnName(index)}1`, column.header)),
    ...customers.map((customer, rowIndex) =>
      columns.map((column, columnIndex) =>
        cell(`${columnName(columnIndex)}${rowIndex + 2}`, value(customer, column.key)),
      ),
    ),
  ].map((cells, index) => `<row r="${index + 1}">${cells.join('')}</row>`).join('')
  const widths = columns.map((column, index) =>
    `<col min="${index + 1}" max="${index + 1}" width="${column.width}" customWidth="1"/>`,
  ).join('')
  const worksheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
      xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
      <selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>
      <cols>${widths}</cols><sheetData>${rows}</sheetData>
      <autoFilter ref="A1:${columnName(columns.length - 1)}${customers.length + 1}"/>
    </worksheet>`

  const files = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
        <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
        <Default Extension="xml" ContentType="application/xml"/>
        <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
        <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
      </Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
      </Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
        xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
        <sheets><sheet name="Clientes" sheetId="1" r:id="rId1"/></sheets>
      </workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
      </Relationships>`),
    'xl/worksheets/sheet1.xml': strToU8(worksheet),
  }
  return zipSync(files, { level: 6 })
}

async function createPdf(customers: Customer[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  pdf.setFontSize(18)
  pdf.text('Directorio de clientes', 14, 17)
  pdf.setFontSize(9)
  pdf.setTextColor(100)
  pdf.text(`${customers.length} clientes · Exportado desde Invoicer`, 14, 23)
  autoTable(pdf, {
    startY: 29,
    head: [columns.map((column) => column.header)],
    body: customers.map((customer) => columns.map((column) => value(customer, column.key))),
    styles: { fontSize: 7, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: [23, 58, 80] },
    alternateRowStyles: { fillColor: [241, 246, 247] },
    margin: { left: 14, right: 14 },
  })
  return new Uint8Array(pdf.output('arraybuffer'))
}

const creators: Record<CustomerExportFormat, (customers: Customer[]) => Promise<Uint8Array>> = {
  csv: createCsv,
  xlsx: createXlsx,
  pdf: createPdf,
}

export async function exportCustomers(customers: Customer[], format: CustomerExportFormat) {
  if (customers.length === 0) return false
  const bytes = await creators[format](customers)
  return saveCustomerExport(format, bytes)
}
