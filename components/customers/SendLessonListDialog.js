'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Mail, MessageSquare, Send } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import api from '@/lib/api'
import { getEffectiveBranch } from '@/lib/auth'
import { normalizeLocationIDs } from '@/lib/emailSend'
import {
  buildLessonListMessage,
  channelBlockReason,
  idOf,
  sortLessons,
  upcomingLessonsToSend,
  SMS_MAX_CHARS,
} from '@/lib/lessonListMessage'

/**
 * Text or email a student the lessons the screen is showing. Staff see the
 * message first and can edit it; it goes out through the same send-one APIs
 * as the Inbox, so it lands in the student's message history.
 */
export default function SendLessonListDialog({
  open,
  onClose,
  customer,
  lessons,
  timezone,
  leadId = null,
  onSent,
  studioName: studioNameProp,
  locations: locationsProp,
}) {
  // Whatever list the screen passes, only lessons the student should still attend go out.
  const list = useMemo(() => sortLessons(upcomingLessonsToSend(lessons)), [lessons])

  // Studios (name + timezone). Given by the screen, or loaded once when the dialog opens.
  const [fetchedLocations, setFetchedLocations] = useState(null)
  const locations = locationsProp?.length ? locationsProp : fetchedLocations || []
  useEffect(() => {
    if (!open || locationsProp?.length || fetchedLocations) return
    let live = true
    api
      .get('/api/location?limit=200')
      .then((res) => live && setFetchedLocations(Array.isArray(res?.data) ? res.data : []))
      .catch(() => live && setFetchedLocations([]))
    return () => {
      live = false
    }
  }, [open, locationsProp, fetchedLocations])
  const byId = useMemo(() => new Map(locations.map((l) => [String(l._id), l])), [locations])

  // Each lesson is written in its own studio's timezone; the screen's zone is the fallback.
  const timezoneOf = useCallback((lesson) => byId.get(idOf(lesson.locationID))?.timezone || null, [byId])

  // Named only when the student belongs to exactly one studio. Worked out fresh for
  // each student, so a name never carries over from the previous one.
  const studentLocs = normalizeLocationIDs(customer?.locationID)
  const embedded = Array.isArray(customer?.locationID) ? customer.locationID[0] : customer?.locationID
  const studioName =
    studioNameProp ||
    (studentLocs.length === 1
      ? byId.get(studentLocs[0])?.name || (embedded && typeof embedded === 'object' ? embedded.name || '' : '')
      : '')

  const draft = useMemo(
    () => buildLessonListMessage({ studentName: customer?.name, studioName, lessons: list, timezone, timezoneOf }),
    [customer?.name, studioName, list, timezone, timezoneOf],
  )

  const smsBlocked = channelBlockReason(customer, 'sms')
  const emailBlocked = channelBlockReason(customer, 'email')
  const [channel, setChannel] = useState('sms')
  const [channelChosen, setChannelChosen] = useState(false)
  const [smsText, setSmsText] = useState('')
  const [subject, setSubject] = useState('')
  const [emailBody, setEmailBody] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [sent, setSent] = useState(null)

  const [edited, setEdited] = useState(false)

  // Fresh draft each time the dialog opens.
  useEffect(() => {
    if (!open) return
    setEdited(false)
    setChannelChosen(false)
    setError(null)
    setSent(null)
  }, [open])

  // Start on a channel that can be used, and keep choosing until staff pick one
  // (the student may still have been loading when the dialog opened).
  useEffect(() => {
    if (!open || channelChosen) return
    setChannel(smsBlocked && !emailBlocked ? 'email' : 'sms')
  }, [open, channelChosen, smsBlocked, emailBlocked])

  // Keep the draft current (e.g. once the studio name is looked up) until staff edit it.
  useEffect(() => {
    if (!open || edited) return
    setSmsText(draft.sms)
    setSubject(draft.subject)
    setEmailBody(draft.emailBody)
  }, [open, edited, draft])

  const blocked = channel === 'sms' ? smsBlocked : emailBlocked
  const tooLong = channel === 'sms' && smsText.length > SMS_MAX_CHARS
  const empty = channel === 'sms' ? !smsText.trim() : !subject.trim() || !emailBody.trim()
  const canSend = !blocked && !tooLong && !empty && !sending && list.length > 0

  async function send() {
    if (!canSend) return
    setSending(true)
    setError(null)
    const locationIDs = normalizeLocationIDs(customer.locationID)
    // Send as the studio staff are working in when the student belongs to it, so the
    // message comes from (and replies go to) that studio.
    const branch = getEffectiveBranch()
    const sendAs = branch && locationIDs.includes(String(branch)) ? String(branch) : locationIDs[0]
    const opts = sendAs ? { headers: { 'x-location-id': sendAs } } : {}
    const who = {
      ...(leadId ? { _id: leadId } : {}),
      name: customer.name,
      email: customer.email,
      ...(locationIDs.length ? { locationID: locationIDs } : {}),
    }
    try {
      const result =
        channel === 'sms'
          ? await api.post('/api/sms/send-one', { lead: { ...who, phoneNumber: customer.phoneNumber }, message: smsText.trim(), scheduleNow: true }, opts)
          : await api.post('/api/email/send-one', { lead: who, subject: subject.trim(), body: emailBody.trim(), scheduleNow: true }, opts)
      if (result?.success) {
        const to = channel === 'sms' ? customer.phoneNumber : customer.email
        setSent(channel === 'sms' ? `Text sent to ${to}.` : `Email sent to ${to}.`)
        onSent?.(channel)
      } else if (result?.status === 403) {
        setError(`You don't have permission to send ${channel === 'sms' ? 'texts' : 'emails'}.`)
      } else {
        setError(result?.error || result?.message || 'The message was not sent. Try again.')
      }
    } catch (err) {
      setError(err?.message || 'The message was not sent. Try again.')
    } finally {
      setSending(false)
    }
  }

  const tab = (key, Icon, label, reason) => (
    <button
      type="button"
      role="tab"
      aria-selected={channel === key}
      onClick={() => { setChannel(key); setChannelChosen(true); setError(null) }}
      title={reason || undefined}
      className={`flex items-center gap-1.5 h-8 px-3 rounded-md text-[12px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        channel === key ? 'bg-brand text-brand-foreground' : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  )

  const field = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-ring'

  return (
    <Dialog open={open} onClose={sending ? undefined : onClose} maxWidth="lg">
      <DialogContent onClose={sending ? undefined : onClose} className="p-5">
        <div className="space-y-4" data-testid="send-lesson-list">
          <div className="pr-8">
            <h2 className="text-[16px] font-semibold text-foreground">Send schedule</h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              {list.length} upcoming {list.length === 1 ? 'lesson' : 'lessons'} for {customer?.name || 'this student'}
            </p>
          </div>

          {list.length === 0 ? (
            <p className="rounded-lg border border-border bg-muted/30 px-3 py-6 text-center text-[13px] text-muted-foreground">
              There are no upcoming lessons in this list to send. Change the filter and try again.
            </p>
          ) : sent ? (
            <div className="rounded-lg border border-success/30 bg-success/10 px-3 py-4 text-[13px] text-success" role="status">
              {sent}
            </div>
          ) : (
            <>
              <div className="inline-flex rounded-lg border border-border p-0.5" role="tablist" aria-label="Send by">
                {tab('sms', MessageSquare, 'Text', smsBlocked)}
                {tab('email', Mail, 'Email', emailBlocked)}
              </div>

              {blocked ? (
                <p className="rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-[12px] text-warning" role="alert">
                  {blocked}
                </p>
              ) : channel === 'sms' ? (
                <div className="space-y-1">
                  <label htmlFor="lesson-list-sms" className="text-[12px] font-medium text-foreground">
                    Message to {customer.phoneNumber}
                  </label>
                  <textarea id="lesson-list-sms" rows={9} value={smsText} onChange={(e) => { setEdited(true); setSmsText(e.target.value) }} className={field} />
                  <p className={`text-right text-[11px] ${tooLong ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {smsText.length} / {SMS_MAX_CHARS}
                    {tooLong ? ' — too long for one text. Remove some lessons with the filter or shorten it.' : ''}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="space-y-1">
                    <label htmlFor="lesson-list-subject" className="text-[12px] font-medium text-foreground">
                      Subject
                    </label>
                    <input id="lesson-list-subject" value={subject} onChange={(e) => { setEdited(true); setSubject(e.target.value) }} className={field} />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="lesson-list-email" className="text-[12px] font-medium text-foreground">
                      Email to {customer.email}
                    </label>
                    <textarea id="lesson-list-email" rows={10} value={emailBody} onChange={(e) => { setEdited(true); setEmailBody(e.target.value) }} className={field} />
                  </div>
                </div>
              )}

              {error && (
                <p className="text-[12px] text-destructive" role="alert">
                  {error}
                </p>
              )}
            </>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={sending}
              className="h-9 rounded-lg border border-border px-4 text-[13px] font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              {sent ? 'Done' : 'Cancel'}
            </button>
            {!sent && list.length > 0 && (
              <button
                type="button"
                onClick={send}
                disabled={!canSend}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-[13px] font-medium text-brand-foreground hover:bg-brand/90 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {sending ? 'Sending…' : channel === 'sms' ? 'Send text' : 'Send email'}
              </button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
