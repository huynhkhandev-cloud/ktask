const FORMULA_PREFIXES = new Set(['=', '+', '-', '@', '\t', '\r'])

/** Neutralizes spreadsheet formula injection (CSV/Excel cells starting with = + - @). */
export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  const raw =
    typeof value === 'string'
      ? value
      : typeof value === 'number' || typeof value === 'boolean'
        ? String(value)
        : ''
  if (raw.length > 0 && FORMULA_PREFIXES.has(raw[0])) {
    return `'${raw}`
  }
  return raw
}

export function buildCsvContent(
  headers: readonly string[],
  rows: ReadonlyArray<readonly unknown[]>,
): string {
  const escapeCsv = (val: unknown): string => {
    const safe = sanitizeSpreadsheetCell(val)
    if (/[",\r\n]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`
    }
    return safe
  }
  const lines = [
    headers.map(escapeCsv).join(','),
    ...rows.map((r) => r.map(escapeCsv).join(',')),
  ]
  return `\uFEFF${lines.join('\r\n')}`
}

export function downloadCsv(
  filename: string,
  headers: readonly string[],
  rows: ReadonlyArray<readonly unknown[]>,
): void {
  const csv = buildCsvContent(headers, rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  triggerDownload(filename.endsWith('.csv') ? filename : `${filename}.csv`, blob)
}

/** Exports an Excel-compatible SpreadsheetML `.xls` XML workbook with formula escaping. */
export function downloadExcel(
  filename: string,
  sheetName: string,
  headers: readonly string[],
  rows: ReadonlyArray<readonly unknown[]>,
): void {
  const xmlEscape = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')

  const renderRow = (cells: readonly unknown[]) =>
    `<Row>${cells
      .map(
        (c) =>
          `<Cell><Data ss:Type="String">${xmlEscape(sanitizeSpreadsheetCell(c))}</Data></Cell>`,
      )
      .join('')}</Row>`

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
    `<Worksheet ss:Name="${xmlEscape(sheetName.slice(0, 31))}"><Table>`,
    renderRow(headers),
    ...rows.map(renderRow),
    '</Table></Worksheet></Workbook>',
  ].join('')

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' })
  triggerDownload(filename.endsWith('.xls') ? filename : `${filename}.xls`, blob)
}

function triggerDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
