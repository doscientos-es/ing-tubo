import { escapeHtml } from './document-markup'

export function reportEmail({
  title,
  reference,
  revision,
  message,
  url,
}: {
  title: string
  reference: string
  revision: number
  message: string
  url: string
}) {
  const e = escapeHtml
  const pdfUrl = url.replace('/informe/', '/api/public/') + '?pdf=1'
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f4f6f2;font:14px/1.6 Arial,sans-serif;color:#243b31"><table role="presentation" style="width:100%;max-width:600px;margin:32px auto;background:#fff;border:1px solid #e1e6de;border-radius:8px"><tr><td style="padding:32px"><p style="font-size:20px;font-weight:700;margin:0 0 32px">ING-TUBO</p><p style="font-size:12px;color:#68756b">${e(reference)} · Revisión ${revision}</p><h1 style="font-size:24px;line-height:1.3;margin:10px 0 24px">${e(title)}</h1>${message.trim() ? `<p style="white-space:pre-line">${e(message)}</p>` : ''}<p style="margin:30px 0"><a href="${e(url)}" style="display:inline-block;background:#254e3e;color:white;text-decoration:none;padding:12px 20px;border-radius:5px;font-weight:600">Ver informe</a> <a href="${e(pdfUrl)}" style="display:inline-block;color:#254e3e;padding:12px 14px;text-decoration:none">Descargar PDF</a></p><p style="font-size:11px;color:#68756b;margin:32px 0 0">Enlace de consulta compartido por ING-TUBO.</p></td></tr></table></body></html>`
  return {
    html,
    text: `${title}\n${reference} · Revisión ${revision}\n\n${message}\n\nVer informe: ${url}\nDescargar PDF: ${pdfUrl}`,
  }
}
