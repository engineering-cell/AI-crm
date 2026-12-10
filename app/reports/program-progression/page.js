'use client'

import JourneyReportFrame from '@/components/reports/intro-journey/JourneyReportFrame'
import { StudentProgressionBody } from '@/components/reports/intro-journey/StudentProgressionReport'
import { withMoneyFormat } from '@/components/reports/intro-journey/format'
import { REPORT_COLUMNS } from '@/lib/reports/reportColumns'

const COLUMNS = withMoneyFormat(REPORT_COLUMNS['program-progression'])

export default function StudentProgressionReportPage() {
  return (
    <JourneyReportFrame
      slug="program-progression"
      title="Student Progression Report"
      subtitle="Each student's path from intro through every program"
      columns={COLUMNS}
      searchPlaceholder="Search student, program or teacher…"
    >
      {(report) => <StudentProgressionBody {...report} />}
    </JourneyReportFrame>
  )
}
