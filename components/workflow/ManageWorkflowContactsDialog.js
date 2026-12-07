'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Plus, UserRound, Users } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
import api from '@/lib/api'
import { formatDateTime, nameWithMembers } from '@/lib/utils'
import { hasPermission } from '@/lib/permissions'
import { cn } from '@/lib/utils'

/**
 * Manage Contacts for a saved workflow: Enrolled / Not enrolled / All tabs,
 * search to add anyone, and switches to enroll or remove.
 */
export default function ManageWorkflowContactsDialog({
  open,
  onClose,
  workflow,
}) {
  const toast = useToast()
  const workflowId = workflow?._id || workflow?.id
  const canEdit =
    hasPermission('AiAndAutomation', 'workflows', 'edit') ||
    hasPermission('AiAndAutomation', 'workflows', 'defaultWorkflows')

  const [entityType, setEntityType] = useState(
    workflow?.entityType === 'customer' ? 'customer' : 'lead',
  )
  const [tab, setTab] = useState('enrolled')
  const [rows, setRows] = useState(null)
  const [counts, setCounts] = useState({ enrolled: 0, notEnrolled: 0, all: 0 })
  const [listSearch, setListSearch] = useState('')
  const [addSearch, setAddSearch] = useState('')
  const [addResults, setAddResults] = useState([])
  const [searchingAdd, setSearchingAdd] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [loading, setLoading] = useState(false)
  const [enrolledIdSet, setEnrolledIdSet] = useState(() => new Set())

  const noun = entityType === 'customer' ? 'customer' : 'lead'
  const nounPlural = entityType === 'customer' ? 'customers' : 'leads'
  const tabStatus =
    tab === 'not_enrolled' ? 'not_enrolled' : tab === 'all' ? 'all' : 'enrolled'

  const load = useCallback(async () => {
    if (!workflowId) return
    setLoading(true)
    setRows(null)
    const params = new URLSearchParams({
      limit: '100',
      page: '1',
      status: tabStatus,
    })
    if (listSearch.trim()) params.set('search', listSearch.trim())
    const res = await api.get(`/api/workflow/${workflowId}/contacts?${params}`)
    if (res?.success) {
      if (res.data?.entityType === 'customer' || res.data?.entityType === 'lead') {
        setEntityType(res.data.entityType)
      }
      const contacts = Array.isArray(res.data?.contacts) ? res.data.contacts : []
      setRows(contacts)
      setCounts({
        enrolled: Number(res.data?.counts?.enrolled) || 0,
        notEnrolled: Number(res.data?.counts?.notEnrolled) || 0,
        all: Number(res.data?.counts?.all) || 0,
      })
      if (tabStatus === 'enrolled' && !listSearch.trim()) {
        setEnrolledIdSet(new Set(contacts.map((c) => String(c.contactID))))
      } else {
        setEnrolledIdSet((prev) => {
          const next = new Set(prev)
          for (const c of contacts) {
            const id = String(c.contactID)
            if (c.enrolled) next.add(id)
            else next.delete(id)
          }
          return next
        })
      }
    } else {
      setRows([])
      toast.error({ title: 'Could not load contacts', message: res?.error || 'Try again.' })
    }
    setLoading(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toast is stable enough; avoid reload loops
  }, [workflowId, listSearch, tabStatus])

  useEffect(() => {
    if (!open) return
    setListSearch('')
    setAddSearch('')
    setAddResults([])
    setRows(null)
    setBusyId(null)
    setTab('enrolled')
    setCounts({ enrolled: 0, notEnrolled: 0, all: 0 })
    setEnrolledIdSet(new Set())
    setEntityType(workflow?.entityType === 'customer' ? 'customer' : 'lead')
  }, [open, workflowId, workflow?.entityType])

  useEffect(() => {
    if (!open || !workflowId) return
    const timer = setTimeout(() => {
      load()
    }, listSearch ? 250 : 0)
    return () => clearTimeout(timer)
  }, [open, workflowId, listSearch, tab, load])

  useEffect(() => {
    if (!open) return undefined
    const term = addSearch.trim()
    if (term.length < 2) {
      setAddResults([])
      setSearchingAdd(false)
      return undefined
    }
    let stale = false
    const timer = setTimeout(async () => {
      setSearchingAdd(true)
      const path =
        entityType === 'customer'
          ? `/api/customer?limit=12&search=${encodeURIComponent(term)}`
          : `/api/lead?limit=12&search=${encodeURIComponent(term)}`
      const res = await api.get(path)
      if (stale) return
      setAddResults(res?.success && Array.isArray(res.data) ? res.data : [])
      setSearchingAdd(false)
    }, 300)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [open, addSearch, entityType])

  async function setEnrollment(contactId, enabled, displayName) {
    if (!canEdit || busyId || !workflowId) return
    setBusyId(String(contactId))
    const res = await api.put(`/api/workflow/${workflowId}/contacts/${contactId}`, { enabled })
    if (!res?.success) {
      toast.error({
        title: enabled ? 'Could not add' : 'Could not remove',
        message: res?.error || 'Try again.',
      })
    } else if (enabled && res.data?.enrolled === false) {
      toast.info({ title: 'Not enrolled yet', message: res.message })
    } else {
      toast.success({
        title: enabled ? 'Added to workflow' : 'Removed from workflow',
        message: res.message || displayName,
      })
      setEnrolledIdSet((prev) => {
        const next = new Set(prev)
        if (enabled && res.data?.enrolled !== false) next.add(String(contactId))
        else next.delete(String(contactId))
        return next
      })
    }
    await load()
    setBusyId(null)
  }

  async function addContact(contact) {
    const id = contact?._id || contact?.id
    if (!id) return
    if (enrolledIdSet.has(String(id))) {
      toast.info({
        title: 'Already enrolled',
        message: `${nameWithMembers(contact)} is already in this workflow.`,
      })
      return
    }
    await setEnrollment(id, true, nameWithMembers(contact))
    setAddSearch('')
    setAddResults([])
  }

  function statusLine(row) {
    if (row.enrolled) {
      if (row.campaignStatus === 'paused') return 'Enrolled · paused'
      return `Enrolled · ${row.upcomingSteps} upcoming step${
        row.upcomingSteps === 1 ? '' : 's'
      }${row.nextStepAt ? ` · next ${formatDateTime(row.nextStepAt)}` : ''}`
    }
    if (row.excluded) return 'Removed — will not be re-enrolled automatically'
    if (tab === 'all') return 'Not enrolled'
    return 'Matches audience · not enrolled'
  }

  const emptyMessage = {
    enrolled: `No ${nounPlural} are enrolled in this workflow yet.`,
    not_enrolled: `No matching ${nounPlural} outside this workflow right now.`,
    all: `No ${nounPlural} found.`,
  }

  const filterPlaceholder = {
    enrolled: 'Filter enrolled…',
    not_enrolled: 'Filter not enrolled…',
    all: `Search all ${nounPlural}…`,
  }

  return (
    <Dialog open={open} onClose={busyId ? undefined : onClose} maxWidth="2xl">
      <DialogContent onClose={busyId ? undefined : onClose} className="space-y-5">
        <DialogHeader>
          <DialogTitle>Manage contacts</DialogTitle>
          <DialogDescription>
            Add or remove {nounPlural} from{' '}
            <span className="font-medium text-foreground">{workflow?.name || 'this workflow'}</span>.
            Removing cancels their upcoming messages and calls from this workflow.
          </DialogDescription>
        </DialogHeader>

        {canEdit ? (
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Add a {noun}</label>
            <input
              aria-label={`Search ${nounPlural}`}
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
              placeholder={`Search ${nounPlural} by name, email or phone`}
              value={addSearch}
              onChange={(e) => setAddSearch(e.target.value)}
              disabled={Boolean(busyId)}
            />
            {addSearch.trim().length >= 2 ? (
              <div className="max-h-40 overflow-y-auto rounded-lg border border-border">
                {searchingAdd ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground">Searching…</p>
                ) : addResults.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground">No matches.</p>
                ) : (
                  addResults.map((c) => {
                    const id = String(c._id || c.id)
                    const already = enrolledIdSet.has(id)
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={already || Boolean(busyId)}
                        onClick={() => addContact(c)}
                        className="flex w-full items-center justify-between gap-3 border-b border-border/60 px-3 py-2 text-left text-sm last:border-0 hover:bg-muted/40 disabled:opacity-50"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{nameWithMembers(c)}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {[c.email, c.phoneNumber].filter(Boolean).join(' · ') || '—'}
                          </span>
                        </span>
                        {already ? (
                          <span className="shrink-0 text-[11px] text-muted-foreground">Enrolled</span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-primary">
                            <Plus className="h-3.5 w-3.5" />
                            Add
                          </span>
                        )}
                      </button>
                    )
                  })
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        <Tabs
          value={tab}
          onValueChange={(next) => {
            setListSearch('')
            setTab(next)
          }}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TabsList className="h-9">
              <TabsTrigger value="enrolled" type="button" className="gap-1.5 text-xs sm:text-sm">
                {entityType === 'customer' ? (
                  <Users className="h-3.5 w-3.5" />
                ) : (
                  <UserRound className="h-3.5 w-3.5" />
                )}
                Enrolled ({counts.enrolled})
              </TabsTrigger>
              <TabsTrigger value="not_enrolled" type="button" className="text-xs sm:text-sm">
                Not enrolled ({counts.notEnrolled})
              </TabsTrigger>
              <TabsTrigger value="all" type="button" className="text-xs sm:text-sm">
                All {nounPlural} ({counts.all})
              </TabsTrigger>
            </TabsList>
            <input
              aria-label={`Filter ${tab} contacts`}
              className="h-8 w-full max-w-[220px] rounded-lg border border-border bg-background px-2.5 text-xs outline-none focus:border-primary"
              placeholder={filterPlaceholder[tab] || 'Filter…'}
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
            />
          </div>

          {['enrolled', 'not_enrolled', 'all'].map((value) => (
            <TabsContent key={value} value={value} className="mt-0">
              <div className="max-h-[320px] overflow-y-auto rounded-lg border border-border">
                {tab !== value ? null : rows === null || loading ? (
                  <div className="flex items-center justify-center gap-2 px-3 py-8 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading contacts…
                  </div>
                ) : rows.length === 0 ? (
                  <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                    {emptyMessage[value]}
                  </p>
                ) : (
                  <div className="divide-y divide-border/70">
                    {rows.map((row) => {
                      const on = Boolean(row.enrolled)
                      const busy = busyId === String(row.contactID)
                      return (
                        <div
                          key={row.contactID}
                          className="flex items-center justify-between gap-4 px-3 py-3"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium">{row.name}</div>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {[row.email, row.phoneNumber].filter(Boolean).join(' · ') || '—'}
                            </p>
                            <p
                              className={cn(
                                'mt-0.5 text-xs text-muted-foreground',
                                row.excluded && !on && 'text-amber-700 dark:text-amber-400',
                              )}
                            >
                              {statusLine(row)}
                            </p>
                          </div>
                          <Switch
                            checked={on}
                            onCheckedChange={(checked) =>
                              setEnrollment(row.contactID, checked, row.name)
                            }
                            disabled={!canEdit || busy}
                            aria-label={`${on ? 'Remove' : 'Add'} ${row.name}`}
                          />
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>

        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={onClose} disabled={Boolean(busyId)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
