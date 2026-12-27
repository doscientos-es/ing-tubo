import { renderReportMarkup } from '../domain/document-markup'
import { documentStyles } from '../domain/document-styles'
import type { Report } from '../domain/report'

export function ReportDocument({
  report,
  assetUrls,
  published = false,
}: {
  report: Report
  assetUrls: Record<string, string>
  published?: boolean
}) {
  // Only application-owned markup is rendered. Every text value and URL is escaped by the renderer.
  return (
    <>
      <style>{documentStyles}</style>
      <div
        className="report-render"
        dangerouslySetInnerHTML={{ __html: renderReportMarkup(report, assetUrls, published) }}
      />
    </>
  )
}
