'use client'

import { Fragment, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { ReportTableShell, reportTableHeadClass, reportTableCellClass } from '@/components/reports/ReportTableShell'
import { cn } from '@/lib/utils'
import { money, studioDay, daysLabel, pctLabel, OUTCOME_LABELS } from './format'

const OUTCOME_ORDER = ['all', 'program', 'private', 'coaching', 'group', 'membership', 'event', 'none']

/** Intros → bought anything → bought a program, as one connected strip. */
function ConversionFunnel({ summary }) {
  const stages = [
    { label: 'Intros attended', value: summary.introsTaken ?? 0, note: `${summary.students ?? 0} students` },
    { label: 'Bought anything', value: summary.totalPurchases ?? 0, note: `${pctLabel(summary.conversionRatePct)} of students` },
    { label: 'Bought a program', value: summary.programPurchases ?? 0, note: `${pctLabel(summary.programConversionRatePct)} of students` },
  ]
  const top = Math.max(1, stages[0].value)
  return (
    <section aria-label="Conversion summary" className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="grid gap-5 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
        {stages.map((s, i) => (
          <div key={s.label} className="min-w-0">
            <p className="text-sm text-muted-foreground">{s.label}</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-foreground">{s.value}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn('h-full rounded-full', i === 0 ? 'bg-foreground/30' : i === 1 ? 'bg-primary/60' : 'bg-primary')}
                style={{ width: `${Math.round((s.value / top) * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{s.note}</p>
          </div>
        ))}
        <div className="border-t border-border pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <p className="text-sm text-muted-foreground">Intro payments collected</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{money(summary.introPaymentsCollected ?? 0)}</p>
          <p className="mt-2 text-xs text-muted-foreground">Paid to date by converts: {money(summary.paidToDate ?? 0)}</p>
        </div>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Each student counts as converted once, on the first intro they bought after. Purchases made after the date range still count.
      </p>
    </section>
  )
}

function OutcomeTabs({ value, counts = {}, onChange }) {
  return (
    <div role="tablist" aria-label="Filter by what was bought" className="flex flex-wrap gap-1.5">
      {OUTCOME_ORDER.map((key) => {
        const active = (value || 'all') === key
        const count = counts[key] ?? 0
        if (key !== 'all' && key !== 'none' && !count && !active) return null
        return (
          <button
            key={key}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key === 'all' ? '' : key)}
            className={cn(
              'rounded-full border px-3 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active ? 'border-foreground bg-foreground text-background' : 'border-border bg-card text-foreground hover:bg-muted'
            )}
          >
            {key === 'all' ? 'All intros' : OUTCOME_LABELS[key]}
            <span className={cn('ml-1.5 tabular-nums', active ? 'text-background/70' : 'text-muted-foreground')}>{count}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Program conversions solid, other purchases lighter, on one bar per teacher. */
function RateBar({ row }) {
  const base = Math.max(1, row.students)
  const programPct = (row.programPurchases / base) * 100
  const otherPct = (row.otherPurchases / base) * 100
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex h-2 w-28 overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={`${row.programPurchases} program and ${row.otherPurchases} other purchases from ${row.students} students`}
      >
        <div className="h-full bg-primary" style={{ width: `${programPct}%` }} />
        <div className="h-full bg-primary/35" style={{ width: `${otherPct}%` }} />
      </div>
      <span className="tabular-nums">{pctLabel(row.conversionRatePct)}</span>
    </div>
  )
}

function TeacherBreakdown({ rows, tz, activeTeacherId, onFilterTeacher }) {
  const [open, setOpen] = useState(() => new Set())
  const toggle = (id) =>
    setOpen((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  if (!rows.length) return null
  return (
    <section aria-labelledby="teacher-breakdown-heading" className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="teacher-breakdown-heading" className="text-base font-semibold">By teacher</h2>
        <p className="text-xs text-muted-foreground">Open a teacher to see their intros. Bar: program sales, then other purchases.</p>
      </div>
      <ReportTableShell>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={reportTableHeadClass}>Teacher</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Intros</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Program sales</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Other sales</TableHead>
                <TableHead className={reportTableHeadClass}>Overall conversion</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Program conversion</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Intro payments</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t) => {
                const isOpen = open.has(t.id)
                return (
                  <Fragment key={t.id}>
                    <TableRow className={cn(isOpen && 'bg-muted/30')}>
                      <TableCell className={reportTableCellClass}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => toggle(t.id)}
                          className="inline-flex items-center gap-1.5 rounded font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          {t.teacherName}
                        </button>
                      </TableCell>
                      <TableCell className={cn(reportTableCellClass, 'text-right tabular-nums')}>{t.intros}</TableCell>
                      <TableCell className={cn(reportTableCellClass, 'text-right tabular-nums')}>{t.programPurchases}</TableCell>
                      <TableCell className={cn(reportTableCellClass, 'text-right tabular-nums')}>{t.otherPurchases}</TableCell>
                      <TableCell className={reportTableCellClass}><RateBar row={t} /></TableCell>
                      <TableCell className={cn(reportTableCellClass, 'text-right tabular-nums')}>{pctLabel(t.programConversionRatePct)}</TableCell>
                      <TableCell className={cn(reportTableCellClass, 'text-right tabular-nums')}>{money(t.introPaymentsCollected)}</TableCell>
                    </TableRow>
                    {isOpen && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={7} className="bg-muted/20 p-0">
                          <ul className="divide-y divide-border/60">
                            {t.introList.map((i) => (
                              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-10 py-2 text-sm">
                                <span className="w-28 shrink-0 tabular-nums text-muted-foreground">{studioDay(i.introDate, tz)}</span>
                                <span className="min-w-40 font-medium">{i.studentName}</span>
                                <span className="text-muted-foreground">{i.introType}</span>
                                <OutcomePill kind={i.outcomeKind} label={i.outcome} repeat={i.repeatConversion} />
                              </li>
                            ))}
                          </ul>
                          {t.teacherId && activeTeacherId !== t.teacherId && (
                            <div className="px-10 pb-3 pt-1">
                              <button
                                type="button"
                                onClick={() => onFilterTeacher(t.teacherId)}
                                className="text-sm font-medium text-primary hover:underline"
                              >
                                Show only {t.teacherName}&apos;s intros
                              </button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </ReportTableShell>
    </section>
  )
}

function OutcomePill({ kind, label, repeat }) {
  const none = kind === 'none'
  return (
    <span
      className={cn(
        'inline-flex max-w-64 items-center gap-1 truncate rounded-md px-2 py-0.5 text-xs',
        none ? 'bg-muted text-muted-foreground' : kind === 'program' ? 'bg-primary/15 text-foreground' : 'bg-secondary text-secondary-foreground'
      )}
      title={repeat ? 'Already counted on an earlier intro' : undefined}
    >
      {label}
      {repeat && <span className="text-muted-foreground">· repeat</span>}
    </span>
  )
}

function IntroDetailTable({ rows, tz, totalCount }) {
  const [open, setOpen] = useState(null)
  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
        <p className="font-medium">No intros match these filters</p>
        <p className="mt-1 text-sm text-muted-foreground">Widen the date range or pick another outcome above.</p>
      </div>
    )
  }
  const num = cn(reportTableCellClass, 'text-right tabular-nums')
  return (
    <section aria-labelledby="intro-detail-heading" className="space-y-2">
      <div className="flex items-baseline justify-between">
        <h2 id="intro-detail-heading" className="text-base font-semibold">Intros</h2>
        <p className="text-xs text-muted-foreground">{totalCount} {totalCount === 1 ? 'intro' : 'intros'}</p>
      </div>
      <ReportTableShell>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={reportTableHeadClass}>Intro date</TableHead>
                <TableHead className={reportTableHeadClass}>Student</TableHead>
                <TableHead className={reportTableHeadClass}>Teacher</TableHead>
                <TableHead className={reportTableHeadClass}>Intro type</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Intro paid</TableHead>
                <TableHead className={reportTableHeadClass}>Bought after intro</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Price</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Paid at sale</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Initial spend</TableHead>
                <TableHead className={cn(reportTableHeadClass, 'text-right')}>Paid to date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const sold = r.purchaseKind !== 'none'
                const hasMore = r.otherPurchases?.length > 0
                return (
                  <Fragment key={r.id}>
                    <TableRow className="even:bg-muted/20">
                      <TableCell className={cn(reportTableCellClass, 'tabular-nums')}>{studioDay(r.introDate, tz)}</TableCell>
                      <TableCell className={cn(reportTableCellClass, 'font-medium')}>{r.studentName}</TableCell>
                      <TableCell className={reportTableCellClass}>{r.teacherName}</TableCell>
                      <TableCell className={reportTableCellClass}>{r.introType}</TableCell>
                      <TableCell className={cn(num, r.introPaid == null && 'text-muted-foreground')}>{money(r.introPaid)}</TableCell>
                      <TableCell className={reportTableCellClass}>
                        <div className="flex items-center gap-2">
                          <OutcomePill kind={r.purchaseKind} label={r.purchaseAfterIntro} repeat={r.repeatConversion} />
                          {sold && <span className="text-xs text-muted-foreground">{daysLabel(r.daysToPurchase)}</span>}
                          {hasMore && (
                            <button
                              type="button"
                              aria-expanded={open === r.id}
                              onClick={() => setOpen(open === r.id ? null : r.id)}
                              className="text-xs font-medium text-primary hover:underline"
                            >
                              +{r.otherPurchases.length} more
                            </button>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className={num}>{sold ? money(r.programPrice) : '—'}</TableCell>
                      <TableCell className={cn(num, sold && r.paidAtSale == null && 'text-muted-foreground')}>{sold ? money(r.paidAtSale) : '—'}</TableCell>
                      <TableCell className={num}>{r.initialSpend == null ? '—' : money(r.initialSpend)}</TableCell>
                      <TableCell className={cn(num, 'font-medium')}>{sold ? money(r.paidToDate) : '—'}</TableCell>
                    </TableRow>
                    {open === r.id && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={10} className="bg-muted/20 px-10 py-2">
                          <ul className="space-y-1 text-sm">
                            {r.otherPurchases.map((p, idx) => (
                              <li key={idx} className="flex gap-4">
                                <span className="w-28 tabular-nums text-muted-foreground">{studioDay(`${p.day}T12:00:00Z`, 'UTC')}</span>
                                <span>{p.name}</span>
                                <span className="text-muted-foreground">{OUTCOME_LABELS[p.kind]}</span>
                                <span className="tabular-nums">{money(p.price)}</span>
                              </li>
                            ))}
                          </ul>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </ReportTableShell>
      <p className="text-xs text-muted-foreground">
        Paid to date is after refunds and covers everything bought after this intro. “Unavailable” means the payment can’t be traced (for example, imported records).
      </p>
    </section>
  )
}

export function IntroConversionBody({ rows, summary, data, totalCount, filters, setFilters, timezone }) {
  return (
    <>
      <ConversionFunnel summary={summary} />
      <TeacherBreakdown
        rows={data?.teacherBreakdown || []}
        tz={timezone}
        activeTeacherId={filters.teacherId}
        onFilterTeacher={(teacherId) => setFilters({ ...filters, teacherId })}
      />
      <div className="space-y-3">
        <OutcomeTabs value={filters.outcome} counts={summary.outcomeCounts} onChange={(outcome) => setFilters({ ...filters, outcome })} />
        <IntroDetailTable rows={rows} tz={timezone} totalCount={totalCount} />
      </div>
    </>
  )
}
