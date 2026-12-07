import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, QrCode, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getUpiPayments, submitUpiPayment } from "@/lib/upi.functions";
import { UPI_QR_PATH, UPI_TIERS, type UpiTier } from "@/lib/upi-payment";

export function UpiPaymentPanel({ tier, onStatusChanged }: { tier: UpiTier; onStatusChanged: () => void }) {
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const loadPayments = useServerFn(getUpiPayments);
  const submit = useServerFn(submitUpiPayment);
  const payments = useQuery({ queryKey: ["upi-payments"], queryFn: () => loadPayments({}) });
  const submission = useMutation({
    mutationFn: () => submit({ data: { tier, reference, ...(note.trim() ? { note: note.trim() } : {}) } }),
    onSuccess: async () => {
      setReference(""); setNote(""); setError("");
      setMessage("Payment reference submitted. Premium will start after the admin confirms your bank credit.");
      await queryClient.invalidateQueries({ queryKey: ["upi-payments"] });
      onStatusChanged();
    },
    onError: (e: Error) => { setMessage(""); setError(e.message); },
  });
  const price = UPI_TIERS[tier].amountPaise / 100;

  return <div className="mt-6 space-y-5">
    <div className="grid gap-5 sm:grid-cols-[180px_1fr] sm:items-center">
      <a href={UPI_QR_PATH} download="edutwin-upi-qr.png" className="block rounded-lg border border-border bg-background p-2">
        <img src={UPI_QR_PATH} alt="EduTwin AI UPI payment QR code" className="mx-auto w-full max-w-40" />
        <span className="mt-1 block text-center text-xs text-muted-foreground">Tap to download QR</span>
      </a>
      <div>
        <h3 className="flex items-center gap-2 font-semibold"><QrCode className="size-5 text-accent" />Pay ₹{price.toLocaleString("en-IN")} by UPI</h3>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Scan the QR with any UPI app.</li>
          <li>Pay exactly ₹{price.toLocaleString("en-IN")} for {UPI_TIERS[tier].label}.</li>
          <li>Enter the transaction ID or UTR below.</li>
        </ol>
      </div>
    </div>
    <div className="space-y-3">
      <label className="block text-sm font-medium" htmlFor="upi-reference">UPI transaction ID / UTR</label>
      <Input id="upi-reference" value={reference} maxLength={64} autoCapitalize="characters" autoComplete="off"
        placeholder="Example: 612345678901" onChange={(e) => setReference(e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase())} />
      <label className="block text-sm font-medium" htmlFor="upi-note">Payment note (optional)</label>
      <Input id="upi-note" value={note} maxLength={200} placeholder="Name shown in your UPI app" onChange={(e) => setNote(e.target.value)} />
      <Button className="w-full" disabled={reference.length < 6 || submission.isPending} onClick={() => submission.mutate()}>
        {submission.isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}Submit payment for verification
      </Button>
      <p className="flex gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 shrink-0" />A reference alone does not prove payment. Access starts only after the platform admin confirms the money arrived. Do not pay twice.</p>
    </div>
    {!!payments.data?.length && <div className="border-t border-border pt-4">
      <p className="mb-2 text-sm font-medium">UPI payment requests</p>
      <ul className="space-y-2">{payments.data.map((payment) => <li key={payment.id} className="rounded-md border border-border p-3 text-sm">
        <div className="flex items-center justify-between gap-3"><span className="font-medium">{payment.upi_reference}</span><span className={payment.status === "approved" ? "text-mastered" : payment.status === "rejected" ? "text-destructive" : "text-warning"}>{payment.status}</span></div>
        <p className="mt-1 text-xs text-muted-foreground">₹{(payment.amount_paise / 100).toLocaleString("en-IN")} · {new Date(payment.created_at).toLocaleString("en-IN")}</p>
        {payment.rejection_reason && <p className="mt-2 text-xs text-destructive">{payment.rejection_reason}</p>}
      </li>)}</ul>
    </div>}
    {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">{error}</p>}
    {message && <p role="status" className="rounded-md border border-mastered/40 bg-mastered/10 p-3 text-sm">{message}</p>}
  </div>;
}
