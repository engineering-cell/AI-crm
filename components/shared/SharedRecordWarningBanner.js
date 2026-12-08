'use client'

import { Button } from '@/components/ui/button'

export function shareInfo(record) {
  if (!record) return { shared: false, studios: [], allStudios: false, global: false }
  const global = record.templateScope === 'global' || record.workflowScope === 'global'
  const fromLocations = (Array.isArray(record.locationID) ? record.locationID : record.locationID ? [record.locationID] : [])
    .map((entry) => ({
      id: String(entry?._id || entry || ''),
      name: typeof entry?.name === 'string' ? entry.name : null,
    }))
    .filter((studio) => studio.id && studio.id !== 'undefined')
  const listed = Array.isArray(record.sharedWithStudios) ? record.sharedWithStudios : []
  const studios = listed.length > 0 ? listed : (fromLocations.length > 1 ? fromLocations : [])
  const locationCount = fromLocations.length
  const orgWide = record.templateScope === 'organization_default' || record.workflowScope === 'organization_default'
  const allStudios = Boolean(record.sharedWithAllStudios || record.allLocations || global || orgWide)
  const shared = Boolean(global || allStudios || studios.length > 0 || locationCount > 1)
  return { shared, studios, allStudios, global }
}

export function studioWarningLabel(studios, { allStudios = false } = {}) {
  if (allStudios && (!studios || studios.length === 0)) {
    return 'every other studio in this organisation'
  }
  const names = (studios || [])
    .map((studio) => (typeof studio === 'string' ? studio : studio?.name))
    .filter(Boolean)
  if (names.length === 0 && studios?.length) {
    return studios.length === 1 ? '1 other studio' : `${studios.length} other studios`
  }
  if (allStudios && names.length === 0) return 'every other studio in this organisation'
  if (names.length === 0) return ''
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
}

/**
 * Warns before a save touches a record that other studios still use.
 * Catalog saves are forked by the API. Shared AI content and templates
 * ask whether to update every studio or keep a copy for this one.
 */
export default function SharedRecordWarningBanner({
  studios = [],
  allStudios = false,
  mode = 'catalog',
  saving = false,
  onSaveAll,
  onSaveCopy,
}) {
  const label = studioWarningLabel(studios, { allStudios })
  if (!label && mode !== 'locked') return null

  return (
    <div
      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-950"
      role="status"
    >
      {mode === 'locked' ? (
        <p>This is shared with every organisation on Cadance. Only an organisation admin can change it.</p>
      ) : (
        <p>This record is also used by {label}.</p>
      )}
      {mode === 'catalog' && (
        <p className="mt-1 text-amber-900/80">
          Saving a name, price, color, or contents here stays on this studio. The other studios keep the current version.
        </p>
      )}
      {mode === 'choice' && (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" size="sm" disabled={saving} onClick={onSaveAll}>
            Update for all studios
          </Button>
          <Button type="button" size="sm" disabled={saving} onClick={onSaveCopy}>
            {saving ? 'Saving…' : 'Save as copy for this studio'}
          </Button>
        </div>
      )}
    </div>
  )
}
