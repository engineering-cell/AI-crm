// The endpoint caps a response at `limit` events (oldest first). A busy studio has
// more than that in the calendar's window, so one request silently dropped the latest
// lessons. Paid/Unpaid and the "N left" counters are worked out from a student's whole
// lesson history, so a truncated list made them wrong (a paid lesson read "0 Paid").
const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

/**
 * Every event between two dates, or null if any page failed: a partial calendar must
 * never be shown as if it were complete. The first page says how many there are, and
 * the rest are fetched together.
 */
export async function loadCalendarEvents(get, start, end) {
  const loadPage = async (page) => {
    const params = new URLSearchParams({
      start: start.toISOString(),
      end: end.toISOString(),
      limit: PAGE_SIZE,
      page,
    });
    const res = await get(`/api/calendar?${params}`);
    return res.success && Array.isArray(res.data) ? res : null;
  };

  const first = await loadPage(1);
  if (!first) return null;
  if (first.data.length < PAGE_SIZE) return first.data;

  const total = Number(first.pagination?.total);
  const pages = Number.isFinite(total) ? Math.min(MAX_PAGES, Math.ceil(total / PAGE_SIZE)) : MAX_PAGES;
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => loadPage(i + 2)),
  );
  if (rest.includes(null)) return null;
  return [first, ...rest].flatMap((res) => res.data);
}
