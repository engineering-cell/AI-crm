// Shared rules for the gift certificate screens. The server prices every sale; the totals here
// are what staff see while building it, and the server refuses a sale if they differ.

// Card and Terminal are charged through the studio's Stripe account; the rest are recorded.
export const GIFT_PAYMENT_METHODS = [
  { value: "card", label: "Card" },
  { value: "terminal", label: "Terminal" },
  { value: "cash", label: "Cash" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];
export const isStripeMethod = (method) => method === "card" || method === "terminal";
/** Only a paid certificate can be shown, printed or sent. */
export const isPaidGift = (certificate) => ["unclaimed", "applied"].includes(certificate?.status);
/** How a voided gift's money can go back: to the card only if Stripe took it. */
export const refundOptions = (certificate) => [
  ...(isStripeMethod(certificate.payment.method)
    ? [{ value: certificate.payment.method, label: "Back to the card (Stripe)" }]
    : []),
  ...GIFT_PAYMENT_METHODS.filter((m) => !isStripeMethod(m.value)),
];

export const GIFT_STATUS = {
  pending_payment: { label: "Awaiting payment", className: "bg-brand/10 text-brand" },
  not_paid: { label: "Not paid", className: "bg-muted text-muted-foreground" },
  unclaimed: { label: "Unclaimed", className: "bg-warning/15 text-warning" },
  applied: { label: "Applied", className: "bg-success/15 text-success" },
  voided: { label: "Voided", className: "bg-muted text-muted-foreground" },
};

export const money = (n) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(n) || 0);

const cents = (n) => Math.round((Number(n) || 0) * 100);

/** Price of one service line after its discount, matching the server. */
export function lineTotal(service, line) {
  if (!service) return 0;
  const unit = service.isChargeable === false ? 0 : cents(service.price);
  const gross = unit * (Number(line.quantity) || 0);
  const discount = Number(line.discountAmount) || 0;
  const off =
    line.discountType === "percentage"
      ? Math.round((gross * Math.min(discount, 100)) / 100)
      : line.discountType === "fixed"
        ? cents(discount)
        : 0;
  return Math.max(0, gross - off) / 100;
}

export const giftTotal = (lines, servicesByID) =>
  lines.reduce((sum, line) => sum + cents(lineTotal(servicesByID.get(line.serviceID), line)), 0) / 100;

/** What the gift is, without prices. */
export const giftItems = (certificate) =>
  certificate.type === "amount"
    ? [`${money(certificate.amount)} gift balance`]
    : (certificate.services || []).map((s) => `${s.quantity} × ${s.serviceName}`);

/** Services a studio can put on a certificate. */
export const sellableServices = (services, locationID) =>
  services.filter((s) => {
    if (s.isActive === false || s.type === "todo") return false;
    if (s.isChargeable === false || !(Number(s.price) > 0)) return false;
    const studios = (s.locationID || []).map((l) => String(l?._id ?? l));
    return !locationID || !studios.length || studios.includes(String(locationID));
  });
