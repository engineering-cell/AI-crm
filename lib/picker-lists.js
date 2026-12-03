import api from "@/lib/api";

// Student pickers filter in the browser, so they need every student. Both lists come
// newest first: a smaller limit silently hides the older students from the search.
// ponytail: 5000 is the customer API's maximum (largest studio group was ~940 in Dec 2026);
// past that, switch the pickers to server-side search (?search=).
export const ALL_CUSTOMERS_URL = "/api/customer?limit=5000";
export const ALL_ENROLLMENTS_URL = "/api/customer-package?limit=5000";

const inFlight = new Map();

/**
 * GET a list that several panels load at the same moment, sending one request for all of
 * them. Only a request still in progress is shared, nothing is kept afterwards. Not for
 * refetching after a change: that must not pick up a request sent before it.
 */
export function getShared(url) {
  if (!inFlight.has(url)) {
    inFlight.set(url, api.get(url).finally(() => inFlight.delete(url)));
  }
  return inFlight.get(url);
}
