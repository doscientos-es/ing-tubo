import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createReport } from '../../domain/report'
import { initialTemplate } from '../../domain/template'
import { withBrowser } from './browser'
import type { Context } from './context'
import { exportPdf } from './pdf'

const browser = vi.hoisted(() => ({ open: 0, peak: 0, launches: 0 }))
vi.mock('playwright', () => ({
  chromium: {
    launch: async () => {
      browser.launches++
      browser.peak = Math.max(browser.peak, ++browser.open)
      return {
        newPage: async () => ({
          route: async () => undefined,
          setContent: async () => undefined,
          evaluate: async () => undefined,
          pdf: async () => Buffer.from('%PDF-new'),
        }),
        close: async () => {
          browser.open--
        },
      }
    },
  },
}))

const token = '20ab02c5-e80a-460f-a846-6a03a27e61bd'
function fixture() {
  const report = createReport(
    {
      title: 'Obra de prueba',
      client: 'Cliente de prueba',
      reference: 'TEST',
      location: 'Bilbao',
      description: 'Datos sintéticos para probar la exportación.',
      scaffold: 'Multidireccional',
      height: '18 m',
      length: '24 m',
      technician: '',
      observations: '',
    },
    initialTemplate,
    'c301624f-c15e-417d-a8d1-b55513f1cb3a',
    new Date().toISOString(),
  )
  report.publication = { token, version: 3, publishedAt: new Date().toISOString() }
  const stored = new Map<string, Uint8Array<ArrayBuffer>>()
  const storage = {
    download: async (path: string) => {
      const bytes = stored.get(path)
      return { data: bytes ? new Blob([bytes]) : null }
    },
    upload: async (path: string, bytes: Uint8Array) => {
      stored.set(path, new Uint8Array(bytes))
      return { error: null }
    },
  }
  const ctx = {
    test: false,
    organizationId: 'org',
    userId: '',
    role: 'reader',
    db: { storage: { from: () => storage } },
  } as unknown as Context
  return { report, ctx, stored }
}
beforeEach(() => {
  Object.assign(browser, { open: 0, peak: 0, launches: 0 })
})
describe('document rendering', () => {
  it('opens one browser at a time and continues after a failure', async () => {
    const work = (value: number) =>
      withBrowser(async () => {
        await new Promise((done) => setTimeout(done, 5))
        if (value === 1) throw new Error('render failed')
        return value
      })
    const results = await Promise.allSettled([work(0), work(1), work(2)])
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected', 'fulfilled'])
    expect(browser).toEqual({ open: 0, peak: 1, launches: 3 })
  })
  it('stores the published PDF once per revision', async () => {
    const { report, ctx, stored } = fixture()
    await exportPdf(ctx, report, true)
    const again = await exportPdf(ctx, report, true)
    expect(await again.text()).toBe('%PDF-new')
    expect(again.headers.get('content-type')).toBe('application/pdf')
    expect([...stored.keys()]).toEqual([`org/previews/${token}/pdf1-r3.pdf`])
    expect(browser.launches).toBe(1)
    if (report.publication) report.publication.version = 4
    await exportPdf(ctx, report, true)
    expect(browser.launches).toBe(2)
  })
  it('never stores or reuses the PDF of a draft', async () => {
    const { report, ctx, stored } = fixture()
    await exportPdf(ctx, report)
    await exportPdf(ctx, report)
    expect(stored.size).toBe(0)
    expect(browser.launches).toBe(2)
  })
})
