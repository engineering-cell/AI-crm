// How overlapping bookings are placed in one teacher's day column. Every card keeps its own
// start time. A booking that starts later is layered over the earlier one, indented so the
// earlier card stays visible and clickable. Bookings that start (nearly) together would hide
// each other's names that way, so they share the width side by side.

/** Starts closer than this are "together". */
export const SIDE_BY_SIDE_MINS = 15;

const ms = (d) => new Date(d).getTime();
const isCancelled = (e) =>
  ["cancelled_no_charge", "cancelled_charged"].includes(e.extendedProps?.effectiveStatus);

/**
 * Each event plus: depth (layer, 0 = bottom), lane / totalLanes (side-by-side position) and
 * isPeekingBehind (a cancelled booking tucked behind the live one that took its exact slot).
 */
export function layoutDayEvents(events) {
  const sorted = [...events].sort(
    (a, b) => ms(a.start) - ms(b.start) || isCancelled(a) - isCancelled(b) || ms(a.end) - ms(b.end),
  );

  const groups = [];
  for (const event of sorted) {
    const last = groups[groups.length - 1];
    if (last && ms(event.start) - last.start < SIDE_BY_SIDE_MINS * 60000) last.events.push(event);
    else groups.push({ start: ms(event.start), events: [event] });
  }

  const earlier = [];
  return groups.flatMap((group) => {
    const under = earlier.filter((g) => g.end > group.start);
    const depth = under.length ? Math.max(...under.map((g) => g.depth)) + 1 : 0;

    const placed = [];
    for (const event of group.events) {
      const replacedBy =
        isCancelled(event) &&
        placed.find(
          (p) => !isCancelled(p) && ms(p.start) === ms(event.start) && ms(p.end) === ms(event.end),
        );
      let lane = replacedBy ? replacedBy.lane : 0;
      const taken = (l) =>
        placed.some((p) => p.lane === l && ms(p.start) < ms(event.end) && ms(p.end) > ms(event.start));
      if (!replacedBy) while (taken(lane)) lane += 1;
      placed.push({ ...event, depth, lane, isPeekingBehind: Boolean(replacedBy) });
    }

    earlier.push({ depth, end: Math.max(...group.events.map((e) => ms(e.end))) });
    const totalLanes = Math.max(...placed.map((p) => p.lane)) + 1;
    return placed.map((p) => ({ ...p, totalLanes }));
  });
}
