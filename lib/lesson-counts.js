// The one rule for the lesson counts on the calendar (day header, week total, week view).

/** Cancelled lessons (charged or not) and no-charge no-shows are not lessons on the schedule. */
const UNCOUNTED_STATUSES = ["cancelled", "cancelled_no_charge", "cancelled_charged", "no_show_no_charge"];

export const isCountedEvent = (e) =>
  !e.extendedProps?.isTodo && !UNCOUNTED_STATUSES.includes(e.extendedProps?.effectiveStatus);

/**
 * "private" | "intro" | "group" | null (a to-do). Same order of rules as the Lessons Taught
 * report (SERVICE_TYPE_EXPR in the backend): the service's type first, then the event's.
 */
export function lessonKind(e) {
  if (e.extendedProps?.isTodo) return null;
  const raw = e.extendedProps?.raw ?? {};
  const serviceType = raw.calendarServiceID?.type;
  if (serviceType === "todo") return null;
  if (serviceType === "group" || serviceType === "intro") return serviceType;
  if (!serviceType) {
    if (raw.type === "trial") {
      if (/^private_lesson/.test(raw.title ?? "")) return "private";
      return /^group_class/.test(raw.title ?? "") ? "group" : "intro";
    }
    if (raw.type === "lesson") return "group";
  }
  return "private";
}

/** { private, intro, group } for the events that count. */
export function countLessons(events) {
  const counts = { private: 0, intro: 0, group: 0 };
  events.forEach((event) => {
    const kind = lessonKind(event);
    if (kind && isCountedEvent(event)) counts[kind] += 1;
  });
  return counts;
}
