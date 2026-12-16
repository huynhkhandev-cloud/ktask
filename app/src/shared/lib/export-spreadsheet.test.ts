import { describe, expect, it } from 'vitest'
import { buildCsvContent, sanitizeSpreadsheetCell } from './export-spreadsheet'

describe('spreadsheet export safety', () => {
  it('prefixes cells starting with = + - @ to prevent formula injection', () => {
    expect(sanitizeSpreadsheetCell('=CMD()')).toBe("'=CMD()")
    expect(sanitizeSpreadsheetCell('+1+2')).toBe("'+1+2")
    expect(sanitizeSpreadsheetCell('-sum(A1)')).toBe("'-sum(A1)")
    expect(sanitizeSpreadsheetCell('@malicious')).toBe("'@malicious")
    expect(sanitizeSpreadsheetCell('Normal text')).toBe('Normal text')
  })

  it('builds RFC-4180 CSV with UTF-8 BOM and escaped quotes', () => {
    const csv = buildCsvContent(
      ['Key', 'Title'],
      [
        ['CORE-1', '=1+1'],
        ['CORE-2', 'Say "hello", team'],
      ],
    )
    expect(csv.startsWith('\uFEFFKey,Title\r\n')).toBe(true)
    expect(csv).toContain("CORE-1,'=1+1")
    expect(csv).toContain('CORE-2,"Say ""hello"", team"')
  })
})
