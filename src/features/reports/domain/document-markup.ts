import type { Report } from './report'

export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  )
}
function safeUrl(url: string) {
  return /^(https?:\/\/|\/api\/files\/|data:image\/(png|jpeg|webp);base64,)/.test(url)
    ? escapeHtml(url)
    : ''
}
export function renderReportMarkup(
  report: Report,
  urls: Record<string, string>,
  published = false,
) {
  const e = escapeHtml
  const detail = report.details
  const sections = report.template.sections
    .map((definition, index) => {
      const section = report.sections.find((s) => s.id === definition.id)
      const blocks =
        section?.blocks
          .map((block) => {
            if (block.type === 'paragraph')
              return block.text
                .split(/\n\s*\n/)
                .map((text) => `<p>${e(text).replace(/\n/g, '<br>')}</p>`)
                .join('')
            if (block.type === 'list')
              return `<ul>${block.items.map((text) => `<li>${e(text)}</li>`).join('')}</ul>`
            return `<div class="report-table-wrap"><table><thead><tr>${block.columns.map((c) => `<th>${e(c)}</th>`).join('')}</tr></thead><tbody>${block.rows.map((row) => `<tr>${row.map((c) => `<td>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
          })
          .join('') ?? '<p class="report-muted">Contenido pendiente de preparar.</p>'
      const images = report.attachments
        .filter(
          (a) =>
            a.sectionId === definition.id && a.includeInPublication && a.mime.startsWith('image/'),
        )
        .map(
          (a) =>
            `<figure><img src="${safeUrl(urls[a.id] ?? '')}" alt="${e(a.caption || a.name)}"><figcaption>${a.origin === 'ai' ? '<span class="report-ai-label">IA</span> · ' : ''}${e(a.caption || a.name)}</figcaption></figure>`,
        )
        .join('')
      const sources = report.attachments
        .filter(
          (a) =>
            a.sectionId === definition.id && a.includeInPublication && !a.mime.startsWith('image/'),
        )
        .map((a) => `<li><a href="${safeUrl(urls[a.id] ?? '')}">${e(a.caption || a.name)}</a></li>`)
        .join('')
      const warnings =
        !published && section?.warnings.length
          ? `<aside class="report-pending"><strong>Pendiente de revisión</strong><ul>${section.warnings.map((w) => `<li>${e(w)}</li>`).join('')}</ul></aside>`
          : ''
      return `<section id="section-${e(definition.id)}" class="report-section"><h2><span>${String(index + 1).padStart(2, '0')}</span>${e(definition.title)}</h2>${blocks}${images}${sources ? `<ul class="report-sources">${sources}</ul>` : ''}${warnings}</section>`
    })
    .join('')
  return `<article class="report-document"><header class="report-cover"><div class="report-brand">ING<span>—</span>TUBO<small>Ingeniería de andamios</small></div><div class="report-cover-rule"></div><p class="report-reference">${e(detail.reference)} · ${published ? 'Versión publicada' : 'Borrador para revisión'}</p><h1>${e(report.template.name)}</h1><p class="report-project">${e(detail.title)}</p><dl class="report-cover-details"><div><dt>Cliente</dt><dd>${e(detail.client)}</dd></div><div><dt>Emplazamiento</dt><dd>${e(detail.location)}</dd></div><div><dt>Técnico responsable</dt><dd>${e(detail.technician || 'Pendiente de asignar')}</dd></div><div><dt>Revisión</dt><dd>${report.version} · ${e(new Date(report.updatedAt).toLocaleDateString('es-ES'))}</dd></div></dl><p class="report-cover-note">${report.sections.some((s) => s.origin === 'example') ? 'Expediente ficticio de demostración. Sin validez técnica.' : 'Documento preparado para su revisión por el técnico responsable.'}</p></header><nav class="report-index" aria-label="Índice del informe"><h2>Contenido</h2>${report.template.sections.map((s, i) => `<a href="#section-${e(s.id)}"><span>${String(i + 1).padStart(2, '0')}</span>${e(s.title)}</a>`).join('')}</nav>${sections}<footer class="report-footer"><strong>ING—TUBO</strong><span>${e(detail.reference)} · Revisión ${report.version}</span></footer></article>`
}
