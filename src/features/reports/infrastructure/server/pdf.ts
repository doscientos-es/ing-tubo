import geistFont from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?inline'
import { chromium } from 'playwright'

import { renderReportMarkup, escapeHtml } from '../../domain/document-markup'
import { documentStyles } from '../../domain/document-styles'
import type { Report } from '../../domain/report'
import type { Context } from './context'
import { readAttachment } from './files'

export async function exportPdf(ctx: Context, report: Report, published = false) {
  const entries = await Promise.all(
    report.attachments
      .filter((a) => a.includeInPublication && a.mime.startsWith('image/'))
      .map(async (a) => [
        a.id,
        `data:${a.mime};base64,${Buffer.from(await readAttachment(ctx, a)).toString('base64')}`,
      ]),
  )
  const markup = renderReportMarkup(report, Object.fromEntries(entries), published)
  const browser = await chromium.launch({ headless: true })
  try {
    const page = await browser.newPage()
    await page.route('**/*', (route) => route.abort())
    await page.setContent(
      `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(report.details.title)}</title><style>@font-face{font-family:'Geist Variable';font-style:normal;font-weight:100 900;src:url('${geistFont}') format('woff2')}${documentStyles}</style></head><body>${markup}</body></html>`,
      { waitUntil: 'load' },
    )
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(() =>
      Promise.all(
        Array.from(document.images).map((image) => image.decode().catch(() => undefined)),
      ),
    )
    const buffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate:
        '<div style="font:9px Arial;color:#68756f;width:100%;text-align:right;padding:0 18mm"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      preferCSSPageSize: true,
    })
    return new Response(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="informe-${report.id.slice(0, 8)}-r${report.version}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } finally {
    await browser.close()
  }
}
