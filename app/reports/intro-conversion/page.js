'use client'

import JourneyReportFrame from '@/components/reports/intro-journey/JourneyReportFrame'
import { IntroConversionBody } from '@/components/reports/intro-journey/IntroConversionReport'
import { withMoneyFormat } from '@/components/reports/intro-journey/format'
import { REPORT_COLUMNS } from '@/lib/reports/reportColumns'

const COLUMNS = withMoneyFormat(REPORT_COLUMNS['intro-conversion'])

export default function IntroConversionReportPage() {
  return (
    <JourneyReportFrame
      slug="intro-conversion"
      title="Intro Conversion Report"
      subtitle="Attended intros and what each student bought next"
      columns={COLUMNS}
      searchPlaceholder="Search student, teacher, intro type or purchase…"
    >
      {(report) => <IntroConversionBody {...report} />}
    </JourneyReportFrame>
  )
}
