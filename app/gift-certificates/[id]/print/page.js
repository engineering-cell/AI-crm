"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Printer } from "lucide-react";
import GiftCertificateCard from "@/components/gift-certificates/GiftCertificateCard";
import { Button } from "@/components/ui/button";
import api from "@/lib/api";
import { isAuthenticated } from "@/lib/auth";
import { isPaidGift } from "@/lib/gift-certificates";

/** Only the certificate, so the printed page carries nothing from the CRM around it. */
export default function PrintGiftCertificatePage() {
  const { id } = useParams();
  const router = useRouter();
  const [certificate, setCertificate] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push("/auth/login");
      return;
    }
    api.get(`/api/gift-certificate/${id}`).then((res) => {
      if (!res.success) return setError(res.error || "Couldn't load the certificate.");
      if (!isPaidGift(res.data.certificate)) return setError("Only a paid certificate can be printed.");
      setCertificate(res.data.certificate);
    });
  }, [id, router]);

  return (
    <main className="mx-auto max-w-xl p-6">
      {/* Browsers drop background colours when printing unless asked to keep them. */}
      <style>{`@media print { @page { margin: 14mm } .gift-card { -webkit-print-color-adjust: exact; print-color-adjust: exact } }`}</style>
      {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
      {!certificate && !error && <p className="text-center text-sm text-muted-foreground">Loading…</p>}
      {certificate && (
        <>
          <div className="mb-4 flex justify-end print:hidden">
            <Button type="button" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</Button>
          </div>
          <GiftCertificateCard certificate={certificate} />
        </>
      )}
    </main>
  );
}
