'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import SearchableSelect from '@/components/ui/searchable-select'
import api from '@/lib/api'
import { toast } from '@/components/ui/toast'

/**
 * Add the selected packages to one studio, e.g. when opening a new studio.
 * Services inside them that the studio doesn't offer yet are added there too.
 */
export default function AddPackagesToStudioDialog({ open, packageIDs, onClose, onDone }) {
  const [studios, setStudios] = useState([])
  const [studioID, setStudioID] = useState('')
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!open) return
    setStudioID('')
    setResult(null)
    api.get('/api/location?limit=100').then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setStudios(res.data.map((l) => ({ value: String(l._id), label: l.name })))
      }
    })
  }, [open])

  const count = packageIDs.length

  async function handleAdd() {
    setSaving(true)
    try {
      const res = await api.post('/api/package/bulk-add-location', { packageIDs, locationID: studioID })
      if (!res.success) {
        toast.error('Packages not added', { description: res.error })
        return
      }
      setResult(res.data)
      onDone?.()
    } catch {
      toast.error('Packages not added', { description: 'Check your connection and try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md">
      <DialogContent onClose={onClose}>
        <DialogHeader>
          <DialogTitle>{result ? `Added to ${result.studio}` : `Add ${count} ${count === 1 ? 'package' : 'packages'} to a studio`}</DialogTitle>
          {!result && (
            <DialogDescription>
              The packages stay at their current studios too. Any service in them that the studio doesn&apos;t offer yet is added to it, so the lessons can be booked there.
            </DialogDescription>
          )}
        </DialogHeader>

        {!result ? (
          <div className="flex flex-col gap-2 py-4">
            <label className="text-[12px] font-semibold text-foreground">Studio</label>
            <SearchableSelect value={studioID} onChange={setStudioID} options={studios} placeholder="Select studio…" />
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-4 text-sm">
            <ResultGroup title={`Added (${result.added.length})`} items={result.added} />
            <ResultGroup title={`Already at ${result.studio} (${result.alreadyThere.length})`} items={result.alreadyThere} muted />
            <ResultGroup
              title={`Not added (${result.skipped.length})`}
              items={result.skipped.map((s) => `${s.packageName}: ${s.reason}`)}
              tone="text-destructive"
            />
            <ResultGroup title={`Services now offered at ${result.studio} (${result.servicesAdded.length})`} items={result.servicesAdded} muted />
          </div>
        )}

        <DialogFooter>
          {result ? (
            <Button className="bg-brand hover:bg-brand-dark text-brand-foreground" onClick={onClose}>Done</Button>
          ) : (
            <>
              <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
              <Button
                className="bg-brand hover:bg-brand-dark text-brand-foreground"
                onClick={handleAdd}
                disabled={!studioID || saving}
              >
                {saving ? 'Adding…' : `Add to studio`}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ResultGroup({ title, items, muted, tone }) {
  if (!items.length) return null
  return (
    <div>
      <p className={['font-semibold', tone || 'text-foreground'].join(' ')}>{title}</p>
      <ul className={['mt-1 list-disc pl-5', muted ? 'text-muted-foreground' : 'text-foreground'].join(' ')}>
        {items.map((t) => <li key={t}>{t}</li>)}
      </ul>
    </div>
  )
}
