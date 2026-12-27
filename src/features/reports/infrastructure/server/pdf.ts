import geistFont from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?inline'

import { renderReportMarkup, escapeHtml } from '../../domain/document-markup'
import { documentStyles } from '../../domain/document-styles'
import type { Report } from '../../domain/report'
import { withBrowser } from './browser'
import type { Context } from './context'
import { bucket, readAttachment } from './files'

export async function exportPdf(ctx: Context, report: Report, published = false) {
  const respond = (bytes: Uint8Array) =>
    new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="informe-${report.id.slice(0, 8)}-r${report.version}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    })
  const storage = published && !ctx.test && ctx.db ? ctx.db.storage.from(bucket) : null
  const path = `${ctx.organizationId}/previews/${report.publication?.token}/pdf1-r${report.publication?.version}.pdf`
  if (storage && report.publication) {
    const cached = await storage.download(path)
    if (cached.data) return respond(new Uint8Array(await cached.data.arrayBuffer()))
  }
  const pdf = await renderPdf(ctx, report, published)
  if (storage && report.publication)
    await storage.upload(path, pdf, { contentType: 'application/pdf', upsert: false })
  return respond(pdf)
}
function renderPdf(ctx: Context, report: Report, published: boolean) {
  return withBrowser(async (browser) => {
    const entries = await Promise.all(
      report.attachments
        .filter((a) => a.includeInPublication && a.mime.startsWith('image/'))
        .map(async (a) => [
          a.id,
          `data:${a.mime};base64,${Buffer.from(await readAttachment(ctx, a)).toString('base64')}`,
        ]),
    )
    const markup = renderReportMarkup(report, Object.fromEntries(entries), published)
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
    return page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate:
        '<div style="font:9px Arial;color:#68756f;width:100%;text-align:right;padding:0 18mm"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      preferCSSPageSize: true,
    })
  })
}
