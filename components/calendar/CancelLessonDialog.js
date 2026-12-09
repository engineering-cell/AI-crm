'use client'

import { useId, useState } from 'react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { formatStudioDate, formatStudioTime } from '@/lib/studioLocalDate'

export const MAX_REASON_LENGTH = 500

const CANCEL_REASONS = ['Sick', 'Schedule conflict', 'Family emergency', 'Transport trouble']
const NO_SHOW_REASONS = ['No call or message', 'Forgot', 'Sick', 'Running late']

// The credit outcome was picked by the button that opened this, so it is stated, not asked again.
const OUTCOMES = {
  cancelled_no_charge: { noShow: false, charged: false },
  cancelled_charged: { noShow: false, charged: true },
  no_show_no_charge: { noShow: true, charged: false },
  no_show_charged: { noShow: true, charged: true },
}

export const isCancellationStatus = (status) => Object.hasOwn(OUTCOMES, status)

/**
 * Asks why a lesson is being cancelled (or why the student didn't show) before saving it.
 * Mount it only while it is wanted, so each opening starts blank.
 */
export default function CancelLessonDialog({
  status,
  lesson,
  studentNames,
  series = false,
  teacherName,
  teacherHasNoPhone = false,
  studioTz,
  busy = false,
  error,
  onClose,
  onConfirm,
}) {
  const [reason, setReason] = useState('')
  const [notifyTeacher, setNotifyTeacher] = useState(false)
  const [callbackDate, setCallbackDate] = useState('')
  const reasonId = useId()
  const callbackId = useId()
  const titleId = useId()

  const { noShow, charged } = OUTCOMES[status]
  const start = new Date(lesson.startDateTime)
  const tile = (options) =>
    start.toLocaleDateString('en-US', { ...options, ...(studioTz ? { timeZone: studioTz } : {}) })
  const who = studentNames || 'the student'
  // A no-show only ever applies to the one lesson, even from an "All in series" edit.
  const wholeSeries = series && !noShow
  const chips = noShow ? NO_SHOW_REASONS : CANCEL_REASONS

  // A chip fills an empty box; it never wipes something staff typed themselves.
  const pickReason = (chip) =>
    setReason((current) => {
      const typed = current.trim()
      if (!typed || chips.includes(typed)) return typed === chip ? '' : chip
      return `${typed}. ${chip}`.slice(0, MAX_REASON_LENGTH)
    })

  const close = () => {
    if (!busy) onClose()
  }

  const submit = (e) => {
    e.preventDefault()
    onConfirm({
      cancellationReason: reason.trim(),
      notifyTeacher: !noShow && notifyTeacher && !teacherHasNoPhone,
      // Saved as each student's callback date, the same as the profile's "Callback date".
      ...(!noShow && callbackDate ? { callbackDate } : {}),
    })
  }

  return (
    <Dialog open onClose={close} maxWidth="md">
      <DialogContent onClose={close} className="p-0 border border-border">
        <form onSubmit={submit} aria-labelledby={titleId}>
          <div className="space-y-4 p-5">
            <h2 id={titleId} className="pr-10 text-[18px] font-semibold text-foreground">
              {noShow ? 'Mark as no-show' : wholeSeries ? 'Cancel the series' : 'Cancel this lesson'}
            </h2>

            <div className="flex items-stretch gap-3 rounded-xl bg-primary/5 p-3">
              <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-card py-1.5">
                <span className="text-[11px] font-medium text-primary">{tile({ month: 'short' })}</span>
                <span className="text-[22px] font-semibold leading-none text-foreground">{tile({ day: 'numeric' })}</span>
              </div>
              <div className="min-w-0 self-center">
                <p className="truncate text-[14px] font-semibold text-foreground">{lesson.title || 'Lesson'}</p>
                <p className="text-[12px] text-muted-foreground">
                  {formatStudioDate(lesson.startDateTime, studioTz)}, {formatStudioTime(lesson.startDateTime, studioTz)}
                </p>
                {(studentNames || teacherName) && (
                  <p className="truncate text-[12px] text-muted-foreground">
                    {[studentNames, teacherName && `with ${teacherName}`].filter(Boolean).join(' ')}
                  </p>
                )}
              </div>
            </div>

            <p className={`text-[13px] font-medium ${charged ? 'text-destructive' : 'text-foreground'}`}>
              {charged ? '1 lesson credit will be used' : 'No charge. No lesson credit is used'}
              {wholeSeries ? (charged ? ' for each lesson.' : ' for any of them.') : '.'}
            </p>
            {wholeSeries && (
              <p className="rounded-lg bg-warning/10 px-3 py-2 text-[12px] text-foreground">
                This lesson and every upcoming lesson in the series will be cancelled. Finished lessons stay as they are.
              </p>
            )}

            <div className="space-y-2">
              <label htmlFor={reasonId} className="block text-[13px] font-semibold text-foreground">
                {noShow ? 'What happened?' : 'Why was it cancelled?'}{' '}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {chips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => pickReason(chip)}
                    aria-pressed={reason.trim() === chip}
                    className={`rounded-full border px-3 py-1 text-[12px] transition-colors ${
                      reason.trim() === chip
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-foreground hover:bg-muted'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <textarea
                id={reasonId}
                rows={3}
                maxLength={MAX_REASON_LENGTH}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Add any details"
                className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2.5 text-[13px] text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
              />
              <p className="text-[12px] text-muted-foreground">
                Saved to the notes for {who}, with your name and the time.
              </p>
            </div>

            {!noShow && (
              <div className="space-y-2">
                <label htmlFor={callbackId} className="block text-[13px] font-semibold text-foreground">
                  Callback date <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <input
                  id={callbackId}
                  type="date"
                  value={callbackDate}
                  onChange={(e) => setCallbackDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-[13px] text-foreground outline-none focus:border-primary"
                />
                <p className="text-[12px] text-muted-foreground">
                  Sets the callback date for {who}, the same as on their profile.
                </p>
              </div>
            )}

            {!noShow && teacherName && (
              <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-foreground">Text {teacherName}</p>
                  <p className="text-[12px] text-muted-foreground">
                    {teacherHasNoPhone
                      ? 'No phone number on file for this teacher.'
                      : 'Sends the lesson time and your reason.'}
                  </p>
                </div>
                <Switch
                  checked={notifyTeacher && !teacherHasNoPhone}
                  onChange={setNotifyTeacher}
                  disabled={teacherHasNoPhone}
                  aria-label={`Text ${teacherName}`}
                  className="disabled:opacity-50"
                />
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
                {error}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-border px-5 py-4">
            <button
              type="button"
              onClick={close}
              disabled={busy}
              className="h-10 rounded-lg border border-border bg-background px-4 text-[13px] font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              Keep as is
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-10 rounded-lg bg-destructive px-4 text-[13px] font-semibold text-white hover:bg-destructive/90 disabled:opacity-60"
            >
              {busy ? 'Saving…' : noShow ? 'Mark no-show' : wholeSeries ? 'Cancel series' : 'Cancel lesson'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
