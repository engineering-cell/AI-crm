"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import LocationSelector from "@/components/shared/LocationSelector";
import api from "@/lib/api";
import { nameWithMembers } from "@/lib/utils";
import { giftItems } from "@/lib/gift-certificates";

const field =
  "h-9 w-full rounded-lg border border-border bg-background px-3 text-[12px] text-foreground outline-none focus:border-primary";

/** Give an unclaimed certificate to a student or couple, creating the account if needed. */
export default function ApplyGiftDialog({ certificate, onClose, onApplied }) {
  const toast = useToast();
  const [mode, setMode] = useState("existing");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState(null);
  const [account, setAccount] = useState({ name: "", phoneNumber: "", email: "", locationID: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMode("existing");
    setSearch(certificate?.recipientName || "");
    setSelected(null);
    setError("");
    setSaving(false);
    setAccount({ name: certificate?.recipientName || "", phoneNumber: "", email: "", locationID: certificate?.locationID?._id || "" });
  }, [certificate]);

  useEffect(() => {
    if (!certificate || mode !== "existing") return undefined;
    let stale = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      const res = await api.get(`/api/customer?limit=20&search=${encodeURIComponent(search.trim())}`);
      if (stale) return;
      setResults(res.success && Array.isArray(res.data) ? res.data : []);
      setSearching(false);
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [certificate, mode, search]);

  const apply = async () => {
    setError("");
    let customer = selected;
    if (mode === "new") {
      if (!account.name.trim() || !account.phoneNumber.trim() || !account.locationID) {
        return setError("A new account needs a name, phone number and studio.");
      }
    } else if (!customer) {
      return setError("Choose the account to apply this gift to.");
    }
    setSaving(true);
    if (mode === "new") {
      const created = await api.post("/api/customer", {
        name: account.name.trim(),
        phoneNumber: account.phoneNumber.trim(),
        email: account.email.trim() || undefined,
        locationID: account.locationID,
      });
      if (!created.success) {
        setSaving(false);
        return setError(created.error || "Couldn't create the account.");
      }
      customer = created.data;
      // If applying fails now, retry against this account instead of creating another.
      setSelected(customer);
      setMode("existing");
      setSearch(customer.name);
    }
    const res = await api.post(`/api/gift-certificate/${certificate._id}/apply`, { customerID: customer._id });
    setSaving(false);
    if (!res.success) return setError(res.error || "Couldn't apply the gift certificate.");
    toast.success(`Gift applied to ${customer.name}`);
    onApplied?.(res.data.certificate);
  };

  return (
    <Dialog open={Boolean(certificate)} onClose={saving ? () => {} : onClose} maxWidth="md">
      {certificate && (
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apply to account</DialogTitle>
            <DialogDescription>
              {certificate.code} · from {certificate.purchaser.name} · {giftItems(certificate).join(", ")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {[["existing", "Existing student"], ["new", "New student"]].map(([value, label]) => (
                <button key={value} type="button" aria-pressed={mode === value} onClick={() => { setMode(value); setError(""); }}
                  className={`h-9 rounded-lg border text-[12px] font-semibold ${mode === value ? "border-brand bg-brand/10 text-brand" : "border-border text-muted-foreground"}`}>
                  {label}
                </button>
              ))}
            </div>

            {mode === "existing" ? (
              <div className="space-y-2">
                <input aria-label="Search students" className={field} placeholder="Search by name, email or phone" value={search} onChange={(e) => { setSearch(e.target.value); setSelected(null); }} />
                <div className="max-h-52 overflow-y-auto rounded-lg border border-border">
                  {searching ? (
                    <p className="px-3 py-2 text-[12px] text-muted-foreground">Searching…</p>
                  ) : !results.length ? (
                    <p className="px-3 py-2 text-[12px] text-muted-foreground">No students found.</p>
                  ) : (
                    results.map((c) => (
                      <button key={c._id} type="button" aria-pressed={selected?._id === c._id} onClick={() => { setSelected(c); setError(""); }}
                        className={`block w-full px-3 py-2 text-left text-[12px] hover:bg-muted/50 ${selected?._id === c._id ? "bg-brand/10 font-semibold text-brand" : ""}`}>
                        {nameWithMembers(c)}
                        <span className="block text-[11px] font-normal text-muted-foreground">{c.email || c.phoneNumber}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <input aria-label="Name" className={field} placeholder="Student or couple name" value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} />
                <input aria-label="Phone" className={field} placeholder="Phone number" value={account.phoneNumber} onChange={(e) => setAccount({ ...account, phoneNumber: e.target.value })} />
                <input aria-label="Email" type="email" className={field} placeholder="Email (optional)" value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} />
                <LocationSelector value={account.locationID} onChange={(v) => setAccount((a) => ({ ...a, locationID: v || "" }))} />
              </div>
            )}

            <p className="text-[11px] text-muted-foreground">
              {certificate.type === "amount"
                ? "The amount goes into this account's wallet. Nothing is spent by applying it."
                : "The lessons are added to this account as a paid program. Nothing is used by applying it."}{" "}
              A certificate can only be applied once.
            </p>
            {error && <p role="alert" className="text-[12px] text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
              <Button type="button" onClick={apply} disabled={saving} className="bg-brand text-brand-foreground hover:bg-brand-dark">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Apply to account
              </Button>
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
