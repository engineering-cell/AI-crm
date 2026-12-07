/**
 * Builds the "here are your lessons" message staff send a student by text or email,
 * from the lessons currently shown (Quick View → Upcoming, or the student's Lessons
 * list with its filter applied). Pure, so it can be tested without the UI.
 */

// Twilio's hard limit for one message body (it splits into segments up to this).
export const SMS_MAX_CHARS = 1600;

function firstName(name) {
  return String(name || "").trim().split(/\s+/)[0] || "";
}

function teacherOf(lesson) {
  const t = lesson?.teacherID;
  if (t && typeof t === "object" && t.name) return t.name;
  const many = (lesson?.teacherIDs || []).map((x) => (x && typeof x === "object" ? x.name : "")).filter(Boolean);
  return many.join(" & ");
}

/** One line per lesson: "Mon, Dec 14 · 12:00 PM – 12:50 PM with Brian Booth". */
export function formatLessonLine(lesson, timezone) {
  const tz = timezone || undefined;
  const start = new Date(lesson.startDateTime);
  const day = start.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: tz });
  const time = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
  const range = lesson.endDateTime ? `${time(start)} – ${time(new Date(lesson.endDateTime))}` : time(start);
  const teacher = teacherOf(lesson);
  const kind = lesson.type === "lesson" && lesson.title ? ` (${lesson.title})` : "";
  return `${day} · ${range}${kind}${teacher ? ` with ${teacher}` : ""}`;
}

/** Lessons in date order, soonest first, whatever order the screen showed them in. */
export function sortLessons(lessons) {
  return [...(lessons || [])]
    .filter((l) => l?.startDateTime)
    .sort((a, b) => new Date(a.startDateTime) - new Date(b.startDateTime));
}

const idOf = (v) => (v && typeof v === "object" ? String(v._id ?? "") : v ? String(v) : "");

/**
 * Only lessons the student should still turn up for: scheduled (not a temporary
 * hold, cancelled, missed or completed), not an old-system import, not a to-do,
 * and not already over. Compared with the current moment, so it doesn't depend on
 * which timezone the staff member's computer is in.
 */
export function upcomingLessonsToSend(lessons, now = new Date()) {
  return (lessons || []).filter((l) => {
    if (!l?.startDateTime || l.status !== "scheduled") return false;
    if (l.importBatchID || l.todoID || l.type === "todo") return false;
    const end = new Date(l.endDateTime || l.startDateTime);
    return end > now;
  });
}

/**
 * @param timezone  fallback zone (the studio being worked in)
 * @param timezoneOf optional (lesson) => zone of that lesson's own studio
 * @returns {{ sms: string, subject: string, emailBody: string, count: number }}
 */
export function buildLessonListMessage({ studentName, studioName, lessons, timezone, timezoneOf }) {
  const list = sortLessons(lessons);
  const hi = firstName(studentName) ? `Hi ${firstName(studentName)},` : "Hi,";
  const from = studioName ? ` at ${studioName}` : "";
  const noun = list.length === 1 ? "lesson" : "lessons";
  const lines = list.map((l) => `• ${formatLessonLine(l, timezoneOf?.(l) || timezone)}`).join("\n");
  const intro = `${hi} here ${list.length === 1 ? "is" : "are"} your ${noun}${from}:`;

  const sms = `${intro}\n${lines}`;
  const emailBody =
    `${hi}\n\nHere ${list.length === 1 ? "is" : "are"} your ${noun}${from}:\n\n${lines}\n\n` +
    `If you need to change anything, just reply to this email.\n\nSee you soon!`;
  const subject = `Your ${noun}${from}`;
  return { sms, subject, emailBody, count: list.length };
}

export { idOf };

/**
 * Why a channel can't be used for this student, or null when it can.
 * Mirrors the opt-out rules the rest of the CRM applies.
 */
export function channelBlockReason(customer, channel) {
  if (!customer) return "Student not loaded.";
  if (customer.doNotContact) return "This student is marked Do Not Contact.";
  if (channel === "sms") {
    if (!customer.phoneNumber) return "This student has no phone number on file.";
    if (customer.smsOptOut) return "This student has opted out of texts.";
  } else {
    if (!customer.email) return "This student has no email on file.";
    if (customer.emailUnsubscribed) return "This student has unsubscribed from email.";
  }
  return null;
}
