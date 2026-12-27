import { escapeHtml } from './document-markup'
import type { Report } from './report'

export function renderOgMarkup(report: Report, photoDataUrl = '') {
  const e = escapeHtml
  const revision = report.publication?.version ?? report.version
  const photo = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(photoDataUrl)
  return `<div class="og-card ${photo ? 'has-photo' : ''}"><main><div class="og-brand">ING-TUBO</div><h1>${e(report.details.title)}</h1><p>${e(report.template.name)}</p><footer><span>${e(report.details.reference)} · Revisión ${revision}</span><span>Informe online · PDF</span></footer></main>${photo ? `<aside><img src="${photoDataUrl}" alt=""></aside>` : ''}</div>`
}
export const ogStyles = `*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;font-family:'Geist Variable',Arial,sans-serif;background:#f6f7f3;color:#19392f}.og-card{height:630px;display:grid;grid-template-columns:1fr}.og-card.has-photo{grid-template-columns:710px 490px}main{padding:48px 56px;display:flex;flex-direction:column;min-width:0}.og-brand{font-size:27px;font-weight:700;letter-spacing:-.8px;margin-bottom:64px}h1{font-size:64px;line-height:1.12;font-weight:600;letter-spacing:-2px;margin:0 0 24px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.has-photo h1{font-size:48px;letter-spacing:-1.4px;-webkit-line-clamp:4}main>p{font-size:22px;color:#68756b;line-height:1.5;margin:0;max-height:66px;overflow:hidden}footer{display:flex;justify-content:space-between;align-items:center;gap:24px;margin-top:auto;padding-top:24px;font-size:16px;color:#52675a}.has-photo footer{font-size:14px}aside{padding:32px 32px 32px 0;overflow:hidden}aside>img{width:100%;height:566px;object-fit:cover;border-radius:4px}`
