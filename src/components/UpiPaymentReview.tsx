import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, IndianRupee, Loader2, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminGetUpiPayments, adminReviewUpiPayment } from "@/lib/upi.functions";

export function UpiPaymentReview() {
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();
  const loadPayments = useServerFn(adminGetUpiPayments);
  const reviewPayment = useServerFn(adminReviewUpiPayment);
  const payments = useQuery({ queryKey: ["admin-upi-payments"], queryFn: () => loadPayments({}), retry: false });
  const review = useMutation({
    mutationFn: (input: { submissionId: string; decision: "approved" | "rejected"; reason?: string }) => reviewPayment({ data: input }),
    onSuccess: async (result) => {
      toast.success(result.status === "approved" ? "Payment approved and 30 days of access granted." : result.status === "rejected" ? "Payment request rejected." : "Payment was already reviewed.");
      await queryClient.invalidateQueries({ queryKey: ["admin-upi-payments"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return <section className="panel p-5">
    <div className="flex items-center justify-between gap-3">
      <div><p className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground"><IndianRupee className="size-3.5" />UPI payment review</p>
        <p className="mt-1 text-xs text-muted-foreground">Check your bank or UPI statement before approving. Approval grants 30 days.</p></div>
      <Button size="icon" variant="ghost" aria-label="Refresh UPI payments" onClick={() => void payments.refetch()}><RefreshCw className="size-4" /></Button>
    </div>
    {payments.isLoading ? <Loader2 className="mt-5 size-5 animate-spin text-muted-foreground" /> : payments.error ? <p className="mt-4 text-sm text-destructive">{payments.error.message}</p> : <ul className="mt-4 space-y-3">
      {(payments.data ?? []).map((payment) => <li key={payment.id} className="rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="font-medium">{payment.displayName ?? payment.email}</p><p className="text-xs text-muted-foreground">{payment.email}</p></div>
          <div className="text-right"><p className="font-semibold">₹{(payment.amount_paise / 100).toLocaleString("en-IN")} · {payment.tier === "student" ? "Student" : "Organisation"}</p><p className="text-xs capitalize text-muted-foreground">{payment.status}</p></div>
        </div>
        <p className="mt-3 text-sm">UPI reference: <span className="font-mono font-medium">{payment.upi_reference}</span></p>
        <p className="mt-1 text-xs text-muted-foreground">Submitted {new Date(payment.created_at).toLocaleString("en-IN")}{payment.payer_note ? ` · ${payment.payer_note}` : ""}</p>
        {payment.status === "pending" ? <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ submissionId: payment.id, decision: "approved" })}>{review.isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}Approve bank credit</Button>
          <Input className="min-w-52 flex-1" maxLength={200} placeholder="Reason required to reject" value={reasons[payment.id] ?? ""} onChange={(e) => setReasons((current) => ({ ...current, [payment.id]: e.target.value }))} />
          <Button size="sm" variant="outline" disabled={review.isPending || !(reasons[payment.id] ?? "").trim()} onClick={() => review.mutate({ submissionId: payment.id, decision: "rejected", reason: (reasons[payment.id] ?? "").trim() })}><X className="size-4" />Reject</Button>
        </div> : payment.rejection_reason ? <p className="mt-3 text-sm text-destructive">Reason: {payment.rejection_reason}</p> : null}
      </li>)}
      {!payments.data?.length && <li className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No UPI payment requests yet.</li>}
    </ul>}
  </section>;
}
