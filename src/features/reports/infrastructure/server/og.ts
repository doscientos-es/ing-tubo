import geistFont from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?inline'
import { chromium } from 'playwright'

import { ogStyles, renderOgMarkup } from '../../domain/og-markup'
import { config } from './config'
import { bucket, readAttachment } from './files'
import { readPublication } from './publication'

export async function publicationMetadata(token: string) {
  const { report } = await readPublication(token)
  const revision = report.publication?.version ?? report.version
  const origin = new URL(config().origin).origin
  return {
    title: `${report.details.reference} · ${report.details.title} | ING-TUBO`,
    description: `${report.template.name} · Revisión ${revision}. Consulta el informe y descarga su PDF.`,
    url: `${origin}/informe/${token}`,
    image: `${origin}/api/og/${token}?v=${revision}&design=2`,
    imageAlt: `${report.details.reference} · ${report.details.title}`,
  }
}
export async function publicationOgImage(token: string) {
  const { report, ctx } = await readPublication(token)
  const revision = report.publication?.version ?? report.version
  const path = `${ctx.organizationId}/previews/${token}/og2-r${revision}.png`
  const respond = (bytes: Uint8Array) =>
    new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
      },
    })
  if (!ctx.test && ctx.db) {
    const cached = await ctx.db.storage.from(bucket).download(path)
    if (cached.data) return respond(new Uint8Array(await cached.data.arrayBuffer()))
  }
  const photo = report.attachments.find(
    (a) => a.includeInPublication && a.mime.startsWith('image/'),
  )
  const data = photo
    ? `data:${photo.mime};base64,${Buffer.from(await readAttachment(ctx, photo)).toString('base64')}`
    : ''
  const browser = await chromium.launch({ headless: true })
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
    })
    await page.route('**/*', (route) => route.abort())
    await page.setContent(
      `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>@font-face{font-family:'Geist Variable';font-weight:100 900;src:url('${geistFont}') format('woff2')}${ogStyles}</style></head><body>${renderOgMarkup(report, data)}</body></html>`,
      { waitUntil: 'load' },
    )
    await page.evaluate(() => document.fonts.ready)
    await page.evaluate(() =>
      Promise.all(
        Array.from(document.images).map((image) => image.decode().catch(() => undefined)),
      ),
    )
    const png = await page.screenshot({ type: 'png', animations: 'disabled' })
    if (!ctx.test && ctx.db)
      await ctx.db.storage
        .from(bucket)
        .upload(path, png, { contentType: 'image/png', upsert: false })
    return respond(new Uint8Array(png))
  } finally {
    await browser.close()
  }
}
