'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2, Mail, Phone } from 'lucide-react'
import api from '@/lib/api'
import { getInitials } from '@/lib/utils'
import { callbackInputValue } from '@/lib/location-time'
import { toast } from '@/components/ui/toast'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import GlobalLoader from '@/components/shared/GlobalLoader'

const inputClass =
  'h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-[var(--studio-primary)]/30 disabled:opacity-50'
const primaryButton =
  'inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-[var(--studio-primary)] px-3 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-50'

function noteWhen(value) {
  if (!value) return ''
  return new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

/**
 * Change a customer's callback date and add a note without leaving the Callback Report.
 * Saves through the same endpoints as the customer profile, so it behaves the same.
 * `row` is the report row; it gives the callback day in the customer's studio timezone.
 */
export default function CustomerCallbackSidebar({ row, onClose, onSaved }) {
  const open = Boolean(row)
  const [customer, setCustomer] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [callbackDraft, setCallbackDraft] = useState('')
  const [savingCallback, setSavingCallback] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [savingNote, setSavingNote] = useState(false)

  const current = row ? callbackInputValue(row) : ''

  useEffect(() => {
    if (!row?._id) return
    let cancelled = false
    setCustomer(null)
    setLoadError('')
    setNoteText('')
    setCallbackDraft(callbackInputValue(row))
    setLoading(true)
    api.get(`/api/customer/${row._id}`).then((res) => {
      if (cancelled) return
      if (res.success) setCustomer(res.data)
      else setLoadError(res.error || 'Could not load this student.')
      setLoading(false)
    })
    return () => { cancelled = true }
    // Reload only when a different student is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row?._id])

  async function saveCallback(value) {
    setSavingCallback(true)
    const res = await api.put(`/api/customer/${row._id}`, { callbackDate: value || null })
    setSavingCallback(false)
    if (!res.success) {
      toast.error(res.error || 'Callback date not saved.')
      return
    }
    toast.success(value ? 'Callback date saved.' : 'Callback date cleared.')
    onSaved?.()
  }

  async function addNote(e) {
    e.preventDefault()
    const text = noteText.trim()
    if (!text) return
    setSavingNote(true)
    const res = await api.post(`/api/customer/${row._id}/notes`, { text })
    setSavingNote(false)
    if (!res.success) {
      toast.error(res.error || 'Note not added.')
      return
    }
    setNoteText('')
    setCustomer((c) => ({ ...c, notes: [...(c?.notes || []), { _id: `new-${Date.now()}`, text, createdAt: new Date().toISOString() }] }))
    toast.success('Note added.')
  }

  const notes = [...(customer?.notes || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  const name = row?.name || customer?.name || 'Student'

  return (
    <Sheet open={open} onClose={onClose} side="right" width="420px">
      <SheetContent onClose={onClose} className="flex flex-col overflow-hidden p-0">
        <SheetHeader className="border-b border-border px-5 py-4 pr-12 text-left">
          <div className="flex items-start gap-3">
            <Avatar className="h-11 w-11 shrink-0">
              <AvatarFallback className="bg-[color:var(--studio-primary)] text-white text-sm font-semibold">
                {getInitials(name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <SheetTitle className="truncate">{name}</SheetTitle>
              <SheetDescription className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                {row?.phoneNumber ? (
                  <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{row.phoneNumber}</span>
                ) : null}
                {row?.email ? (
                  <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{row.email}</span>
                ) : null}
              </SheetDescription>
              {row?._id ? (
                <Link
                  href={`/settings/users-roles/customers/${row._id}`}
                  className="mt-1.5 inline-block text-xs font-medium text-[var(--studio-primary)] hover:underline"
                >
                  Open full profile
                </Link>
              ) : null}
            </div>
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <div className="space-y-2">
            <label htmlFor="callback-report-date" className="text-xs font-medium text-muted-foreground">Callback date</label>
            <div className="flex gap-2">
              <input
                id="callback-report-date"
                type="date"
                value={callbackDraft}
                onChange={(e) => setCallbackDraft(e.target.value)}
                disabled={savingCallback}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => saveCallback(callbackDraft)}
                disabled={savingCallback || !callbackDraft || callbackDraft === current}
                className={primaryButton}
              >
                {savingCallback ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
              </button>
            </div>
            {current ? (
              <button
                type="button"
                onClick={() => saveCallback(null)}
                disabled={savingCallback}
                className="text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                Clear callback date
              </button>
            ) : null}
          </div>

          <div className="space-y-3">
            <label htmlFor="callback-report-note" className="text-xs font-medium text-muted-foreground">Notes</label>
            <form onSubmit={addNote} className="flex gap-2">
              <input
                id="callback-report-note"
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add a note…"
                disabled={savingNote || !customer}
                className={inputClass}
              />
              <button type="submit" disabled={savingNote || !noteText.trim() || !customer} className={primaryButton}>
                {savingNote ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Add'}
              </button>
            </form>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <GlobalLoader variant="inline" size="md" text="Loading notes…" />
              </div>
            ) : loadError ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-4 text-center text-xs text-muted-foreground">
                {loadError}
              </div>
            ) : notes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/30 px-3 py-4 text-center text-xs text-muted-foreground">
                No notes yet.
              </div>
            ) : (
              <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {notes.map((note) => (
                  <div key={note._id} className="rounded-xl border border-border bg-muted/40 px-3 py-2.5">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{note.text}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{noteWhen(note.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
