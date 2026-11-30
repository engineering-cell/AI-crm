import { giftItems } from "@/lib/gift-certificates";

/** The customer's copy. It never shows a price, so it can be handed straight to the recipient. */
export default function GiftCertificateCard({ certificate }) {
  const studio = certificate.locationID || {};
  const contact = [
    [studio.address, studio.city].filter(Boolean).join(", "),
    studio.publicPhone || studio.phoneNumber,
  ].filter(Boolean).join(" · ");
  // Always light: it is a printed document, whatever the screen theme.
  return (
    <div className="gift-card rounded-2xl border-2 border-[#c6a15b] bg-[#fffdf8] p-2 text-[#2b2433]">
      <div className="rounded-xl border border-[#e5d6b3] px-5 py-8 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em]">{studio.name || "Our studio"}</p>
        <p className="mt-5 font-serif text-[30px] leading-tight">A gift of dance</p>
        <p className="mt-4 text-[17px]">For {certificate.recipientName || "someone special"}</p>
        <div className="my-5 space-y-1">
          {giftItems(certificate).map((item) => (
            <p key={item} className="text-[16px] font-semibold">{item}</p>
          ))}
        </div>
        <p className="text-[13px]">With love from {certificate.purchaser?.name}</p>
        {certificate.message && (
          <p className="mx-auto mt-4 max-w-sm whitespace-pre-line text-[13px] italic">{certificate.message}</p>
        )}
        <div className="mx-auto my-5 h-px w-2/3 bg-[#e5d6b3]" />
        <p className="text-[10px] tracking-[0.2em]">GIFT CERTIFICATE NUMBER</p>
        <p className="mt-1 font-mono text-[19px] font-semibold tracking-[0.14em]">{certificate.code}</p>
        <p className="mt-3 text-[11px] text-[#6b6475]">Contact the studio to book and give them this number.</p>
        {contact && <p className="text-[11px] text-[#6b6475]">{contact}</p>}
      </div>
    </div>
  );
}
