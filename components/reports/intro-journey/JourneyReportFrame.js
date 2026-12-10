'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import MainLayout from '@/components/layout/MainLayout'
import { BackToReportsLink } from '@/components/reports/BackToReportsLink'
import { ReportFilterPanel } from '@/components/reports/ReportFilterPanel'
import { ReportActiveFiltersBar } from '@/components/reports/ReportActiveFiltersBar'
import { ReportSearchInput } from '@/components/reports/ReportSearchInput'
import { ReportExportMenu } from '@/components/reports/ReportExportMenu'
import { ReportFavoriteStar } from '@/components/reports/ReportFavoriteStar'
import { ReportSavedViews } from '@/components/reports/ReportSavedViews'
import ReportPageSuspense from '@/components/reports/ReportPageSuspense'
import { useReportData } from '@/lib/hooks/useReportData'
import { useReportPreferences } from '@/lib/hooks/useReportPreferences'
import { useReportFilterOptions } from '@/lib/hooks/useReportFilterOptions'
import { parseReportFiltersFromSearchParams, buildReportQuery } from '@/lib/reports/reportFilters'
import { countActiveReportFilters } from '@/lib/reports/buildReportQueryParams'
import { getActiveReportFilterChips, removeReportFilterChip } from '@/lib/reports/reportActiveFilterChips'
import { exportCurrentPageToCsv } from '@/lib/reports/exportCsv'
import { exportCurrentPageToPdf } from '@/lib/reports/exportPdf'
import { getStudioTimezone } from '@/lib/studioTimezone'
import { getEffectiveBranch } from '@/lib/auth'
import { ReportTimezoneProvider } from '@/lib/reports/ReportTimezoneContext'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'

const PAGE_SIZE = 50

/**
 * Page frame for the intro-anchored reports: filters, search, export and paging
 * around a custom body. Export fetches every row that matches the filters (not
 * just the visible page), so the file always agrees with the totals on screen.
 */
function FrameContent({ slug, title, subtitle, columns, searchPlaceholder, children }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const filters = parseReportFiltersFromSearchParams(searchParams)
  const [page, setPage] = useState(1)
  const [filterPanelOpen, setFilterPanelOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  const { favorites, toggleFavorite, savedViews, saveView, deleteView } = useReportPreferences()
  const { studios, teachers, programs, defaultActiveWindowDays, timezone: optionsTimezone } = useReportFilterOptions()
  const reportTimezone =
    (filters.studioId && studios.find((s) => s.id === filters.studioId)?.timezone) ||
    getStudioTimezone() ||
    optionsTimezone ||
    'America/New_York'

  const report = useReportData(slug, filters, { page, pageSize: PAGE_SIZE })
  const totalPages = Math.max(1, Math.ceil(report.totalCount / PAGE_SIZE))

  function setFilters(next) {
    setPage(1)
    router.push(`/reports/${slug}?${buildReportQuery(next, { page: 1, pageSize: PAGE_SIZE })}`)
  }

  async function fetchAllRows() {
    const effective = filters.studioId ? filters : { ...filters, studioId: getEffectiveBranch() || '' }
    const res = await api.get(`/api/reports/${slug}?${buildReportQuery(effective, { page: 1, pageSize: 100 })}&all=1`)
    if (!res.success) throw new Error(res.error || 'Export failed')
    return res.data?.rows || []
  }

  async function runExport(kind) {
    setExporting(true)
    setExportError('')
    try {
      const rows = await fetchAllRows()
      if (kind === 'csv') exportCurrentPageToCsv(rows, columns, `${slug}.csv`, reportTimezone)
      else exportCurrentPageToPdf(rows, columns, title, `${slug}.pdf`, reportTimezone)
    } catch (err) {
      setExportError(`Couldn't export: ${err.message}. Try again.`)
    } finally {
      setExporting(false)
    }
  }

  const chips = getActiveReportFilterChips(filters, { studios, teachers, programs, catalogKey: slug, columns, includeSearch: false })
  const favorited = favorites.includes(slug)

  return (
    <ReportTimezoneProvider timeZone={reportTimezone}>
      <MainLayout title={title} subtitle={subtitle}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <BackToReportsLink />
          <ReportFavoriteStar
            favorited={favorited}
            onToggle={() => toggleFavorite(slug).catch(() => {})}
            label={favorited ? 'Remove from favorites' : 'Add to favorites'}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <ReportSearchInput
              value={filters.search || ''}
              onChange={(search) => setFilters({ ...filters, search })}
              placeholder={searchPlaceholder}
            />
            <ReportActiveFiltersBar
              activeCount={countActiveReportFilters(filters)}
              chips={chips}
              onOpenFilters={() => setFilterPanelOpen(true)}
              onRemoveChip={(chip) => setFilters(removeReportFilterChip(filters, chip))}
              onReset={() => setFilters({})}
            />
          </div>
          <div className="flex items-center gap-2">
            {exporting && <span className="text-xs text-muted-foreground">Preparing export…</span>}
            <ReportExportMenu onExportCsv={() => runExport('csv')} onExportPdf={() => runExport('pdf')} />
          </div>
        </div>
        {exportError && <p className="mt-2 text-sm text-destructive">{exportError}</p>}

        <ReportFilterPanel
          open={filterPanelOpen}
          appliedFilters={filters}
          onClose={() => setFilterPanelOpen(false)}
          onApply={(next) => {
            setFilters(next)
            setFilterPanelOpen(false)
          }}
          studios={studios}
          teachers={teachers}
          programs={programs}
          catalogKey={slug}
          columns={columns}
          timeZone={reportTimezone}
          defaultDateRangeDays={defaultActiveWindowDays}
          savedViewsSlot={
            <ReportSavedViews
              compact
              reportSlug={slug}
              savedViews={savedViews}
              currentFilters={filters}
              onApply={(next) => {
                setFilters(next)
                setFilterPanelOpen(false)
              }}
              onResetFilters={() => setFilters({})}
              onSave={(view) => saveView(view).catch(() => {})}
              onDelete={(id) => deleteView(id).catch(() => {})}
            />
          }
        />

        {report.error ? (
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3">
            <p className="text-sm text-foreground">
              Couldn&apos;t load report. <span className="text-muted-foreground">{report.error.message}</span>
            </p>
            <Button variant="outline" size="sm" className="h-8" onClick={() => report.mutate()}>
              Retry
            </Button>
          </div>
        ) : report.isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="mt-5 space-y-6">
            {children({ ...report, filters, setFilters, teachers, programs, timezone: reportTimezone })}
            <div className="flex items-center justify-end gap-2">
              {report.isValidating && <span className="mr-auto text-xs text-muted-foreground">Updating…</span>}
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </MainLayout>
    </ReportTimezoneProvider>
  )
}

export default function JourneyReportFrame(props) {
  return (
    <ReportPageSuspense title={props.title} subtitle={props.subtitle}>
      <FrameContent {...props} />
    </ReportPageSuspense>
  )
}
