function formatDate(value) {
  if (!value) return 'Unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleString()
}

function ReplyField({ label, value }) {
  return (
    <div className="space-y-1 rounded-lg border border-border p-3">
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="whitespace-pre-wrap break-words text-sm">{value || 'Unavailable'}</dd>
    </div>
  )
}

function AvailabilityEvidence({ evidence }) {
  const items = Array.isArray(evidence) ? evidence : []
  return (
    <section className="space-y-2" aria-label="Current availability evidence">
      <h4 className="text-sm font-semibold">Current availability evidence</h4>
      {items.length === 0 && <p className="text-sm text-muted-foreground">No current availability result was returned.</p>}
      {items.map((item, index) => (
        <div key={`${item.name || 'availability'}-${item.checkedAt || index}`} className="space-y-2 rounded-lg border border-border p-3 text-sm">
          <p><span className="font-semibold">Checked:</span> {formatDate(item.checkedAt)}</p>
          <p className="whitespace-pre-wrap break-words">{item.result || 'No availability details returned.'}</p>
          {Array.isArray(item.requestedSlots) && <p className="whitespace-pre-wrap break-words"><span className="font-semibold">Requested openings:</span> {item.requestedSlots.length ? item.requestedSlots.join(', ') : 'None returned'}</p>}
          {Array.isArray(item.alternativeSlots) && <p className="whitespace-pre-wrap break-words"><span className="font-semibold">Alternatives:</span> {item.alternativeSlots.length ? item.alternativeSlots.join(', ') : 'None returned'}</p>}
        </div>
      ))}
    </section>
  )
}

export default function ClonedReplySimulationResult({ result }) {
  return (
    <section className="space-y-3 rounded-lg border border-primary/30 bg-card p-3" aria-label="Simulation using current availability">
      <h3 className="text-base font-semibold">Simulation using current availability</h3>
      <p className="text-xs text-muted-foreground">This preview cannot show what was available when the original reply was sent. No SMS is sent or booking created.</p>
      {result.retrievalUnavailable && <p role="alert" className="text-sm text-destructive">Knowledge retrieval failed, so the draft may be incomplete.</p>}
      <dl className="space-y-2">
        <ReplyField label="Original sent reply" value={result.originalReply} />
        <ReplyField label="First agent draft" value={result.firstDraft} />
      </dl>
      <AvailabilityEvidence evidence={result.availabilityEvidence} />
      <dl className="space-y-2">
        <ReplyField label="Second agent decision: history" value={result.decisions?.history} />
        <ReplyField label="Second agent decision: availability" value={result.decisions?.tools} />
        <ReplyField label="Second agent reason" value={result.reviewReason || 'No reason provided.'} />
        <ReplyField label="Final simulated reply" value={result.finalReply} />
      </dl>
    </section>
  )
}
