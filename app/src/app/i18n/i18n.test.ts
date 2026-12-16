import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatFileSize,
  formatPercent,
  formatVnd,
} from '../../shared/lib/i18n/formatters'
import {
  detectInitialLocale,
  LOCALE_STORAGE_KEY,
  readStoredLocale,
  writeStoredLocale,
} from '../../shared/lib/i18n/locale'
import { changeAppLocale, i18n } from './index'

function flattenEntries(
  obj: Record<string, unknown>,
  prefix = '',
): Array<[string, string]> {
  const out: Array<[string, string]> = []
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (typeof v === 'string') {
      out.push([key, v])
    } else if (v && typeof v === 'object') {
      out.push(...flattenEntries(v as Record<string, unknown>, key))
    }
  }
  return out
}

function extractPlaceholders(text: string): string[] {
  return Array.from(text.matchAll(/\{\{(\w+)\}\}/g))
    .map((m) => m[1])
    .sort()
}

describe('F18 internationalization', () => {
  const files = import.meta.glob<Record<string, unknown>>(
    ['../../features/*/locales/*.json', '../../shared/locales/*/*.json'],
    { eager: true, import: 'default' },
  )

  it('maintains identical keys and placeholders between vi and en in every namespace', () => {
    const english = Object.keys(files).filter((path) =>
      /\/en(\.json$|\/)/.test(path),
    )
    expect(english.length).toBeGreaterThan(2)

    for (const enPath of english) {
      const viPath = enPath.replace(/\/en(\.json$|\/)/, '/vi$1')
      const enMap = new Map(flattenEntries(files[enPath]))
      const viMap = new Map(flattenEntries(files[viPath] ?? {}))
      expect([viPath, [...viMap.keys()].sort()]).toEqual([
        viPath,
        [...enMap.keys()].sort(),
      ])
      for (const [key, enValue] of enMap) {
        expect(extractPlaceholders(viMap.get(key)!)).toEqual(
          extractPlaceholders(enValue),
        )
      }
    }
  })

  it('loads a feature namespace on demand and in the new language after a switch', async () => {
    await i18n.loadNamespaces('workItems')
    await changeAppLocale('vi')
    expect(i18n.hasResourceBundle('vi', 'workItems')).toBe(true)
    await changeAppLocale('en')
    expect(i18n.hasResourceBundle('en', 'workItems')).toBe(true)
  })

  it('follows exact detection order: saved choice -> browser language -> vi default', () => {
    const memory = new Map<string, string>()
    const fakeStorage = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v)
      },
    }

    // No storage, French browser -> fallback vi
    expect(
      detectInitialLocale({ storage: fakeStorage, browserLanguages: ['fr-FR'] }),
    ).toBe('vi')

    // Browser en-US -> en
    expect(
      detectInitialLocale({ storage: fakeStorage, browserLanguages: ['en-US'] }),
    ).toBe('en')

    // Browser vi-VN -> vi
    expect(
      detectInitialLocale({ storage: fakeStorage, browserLanguages: ['vi-VN'] }),
    ).toBe('vi')

    // Saved choice overrides browser language
    writeStoredLocale('vi', fakeStorage)
    expect(memory.get(LOCALE_STORAGE_KEY)).toBe('vi')
    expect(readStoredLocale(fakeStorage)).toBe('vi')
    expect(
      detectInitialLocale({ storage: fakeStorage, browserLanguages: ['en-GB'] }),
    ).toBe('vi')

    // Tolerates throwing storage cleanly
    const brokenStorage = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
    }
    expect(() => writeStoredLocale('en', brokenStorage)).not.toThrow()
    expect(
      detectInitialLocale({
        storage: brokenStorage,
        browserLanguages: ['en-US'],
      }),
    ).toBe('en')
  })

  it('switches locale live, updates <html lang>, and formats dates/VND', async () => {
    await changeAppLocale('vi')
    expect(document.documentElement.lang).toBe('vi')
    expect(i18n.t('nav.items.projects', { ns: 'shell' })).toBe('Dự án')

    await changeAppLocale('en')
    expect(document.documentElement.lang).toBe('en')
    expect(i18n.t('nav.items.projects', { ns: 'shell' })).toBe('Projects')

    expect(formatVnd(300_000, 'vi')).toContain('300.000')
    expect(formatVnd(300_000, 'en')).toContain('300,000')
    expect(formatDate('2026-06-15T00:00:00Z', 'en')).toContain('2026')
    expect(formatPercent(0.85, 'en')).toContain('85')
    expect(formatFileSize(2048, 'en')).toBe('2 KB')
  })
})
