import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CreditCard, ShieldCheck, Loader2, Check, TriangleAlert, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getBilling, getPaymentConfiguration, startOrder, confirmPayment, getTrialStatus, startTrial } from "@/lib/billing.functions";
import { cn } from "@/lib/utils";

type CheckoutOptions = {
  key: string; order_id: string; amount: number; currency: string; name: string; description: string;
  handler: () => void; modal: { ondismiss: () => void };
};
type Checkout = { open: () => void; on: (event: string, cb: (r: { error?: { description?: string } }) => void) => void };
type RazorpayWindow = Window & { Razorpay?: new (options: CheckoutOptions) => Checkout };
let checkoutScript: Promise<void> | undefined;
function loadCheckout() {
  if ((window as RazorpayWindow).Razorpay) return Promise.resolve();
  checkoutScript ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => { checkoutScript = undefined; script.remove(); reject(new Error("Could not load Razorpay. Please try again.")); };
    document.body.appendChild(script);
  });
  return checkoutScript;
}
const label = (t: string) => (t === "student" ? "Student · ₹50 / 30 days" : "Organisation · ₹1,000 / 30 days");

export function PaymentPanel() {
  const [tier, setTier] = useState<"student" | "organization">("student");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const queryClient = useQueryClient();
  const loadBilling = useServerFn(getBilling);
  const loadConfiguration = useServerFn(getPaymentConfiguration);
  const start = useServerFn(startOrder);
  const confirm = useServerFn(confirmPayment);
  const billing = useQuery({ queryKey: ["billing"], queryFn: () => loadBilling({}) });
  const configuration = useQuery({ queryKey: ["payment-configuration"], queryFn: () => loadConfiguration({}) });
  const loadTrial = useServerFn(getTrialStatus);
  const beginTrial = useServerFn(startTrial);
  const trial = useQuery({ queryKey: ["trial"], queryFn: () => loadTrial({}) });
  const trialStart = useMutation({
    mutationFn: () => beginTrial({}),
    onSuccess: async () => { setMessage("Your 7-day free trial is active."); await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: ["trial"] })]); },
    onError: (e: Error) => setError(e.message),
  });
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["billing"] }), queryClient.invalidateQueries({ queryKey: ["access"] })]);
  const sync = useMutation({
    mutationFn: (orderId: string) => confirm({ data: { orderId } }),
    onSuccess: async (r) => { setMessage(r?.status === "paid" ? "Payment verified. Premium is active." : "Payment not completed yet. No access was granted."); await refresh(); },
    onError: (e: Error) => setError(e.message),
  });
  const checked = useRef(new Set<string>());
  const pending = billing.data?.orders.find((o) => o.status === "pending" && o.razorpay_order_id);
  useEffect(() => {
    const id = pending?.razorpay_order_id;
    if (!id || checked.current.has(id)) return;
    checked.current.add(id);
    confirm({ data: { orderId: id } }).then((r) => { if (r?.status === "paid") void refresh(); }).catch(() => {});
  }, [pending?.razorpay_order_id]);
  const pay = useMutation({
    mutationFn: async () => {
      setError(""); setMessage("");
      const { orderId, amount, keyId } = await start({ data: { tier } });
      await loadCheckout();
      const Razorpay = (window as RazorpayWindow).Razorpay;
      if (!Razorpay) throw new Error("Razorpay is unavailable. Please try again.");
      const finish = () => { setCheckoutOpen(false); sync.mutate(orderId); };
      const checkout = new Razorpay({ key: keyId, order_id: orderId, amount, currency: "INR", name: "EduTwin AI",
        description: label(tier), handler: finish, modal: { ondismiss: finish } });
      checkout.on("payment.failed", (r) => setError(r.error?.description ?? "Payment failed. Please try again."));
      setCheckoutOpen(true); checkout.open();
    },
    onError: (e: Error) => { setCheckoutOpen(false); setError(e.message); },
  });
  const b = billing.data;
  const busy = pay.isPending || checkoutOpen || sync.isPending;
  const price = tier === "student" ? "₹50" : "₹1,000";
  return <div className="rounded-lg border border-border bg-card p-5 sm:p-7">
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><CreditCard className="size-5 text-accent" /> Razorpay payment</h2>
      <ShieldCheck className="size-5 text-mastered" />
    </div>
    {billing.isLoading || configuration.isLoading ? <div className="py-10 text-center"><Loader2 className="mx-auto size-6 animate-spin" /></div> : <>
      {configuration.data?.mode === "test" && <p className="mt-4 flex gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-muted-foreground"><TriangleAlert className="size-4 shrink-0 text-warning" />Test mode — no real money is collected.</p>}
      {b?.activeUntil && <div className="mt-4 rounded-md border border-mastered/40 bg-mastered/10 p-3 text-sm">
        <p className="font-semibold">Premium active · {b.activePlan === "organization" ? "Organisation" : "Student"}</p>
        <p className="text-muted-foreground">Valid until {new Date(b.activeUntil).toLocaleDateString("en-IN")}. Paying again adds 30 more days.</p>
      </div>}
      {trial.data?.eligible && !b?.activeUntil && <div className="mt-4 rounded-md border border-accent/40 bg-accent/10 p-3 text-sm">
        <p className="font-semibold">New here? Try Premium free for 7 days.</p>
        <Button size="sm" variant="outline" className="mt-2" disabled={trialStart.isPending} onClick={() => trialStart.mutate()}>Start free trial</Button>
      </div>}
      <fieldset className="mt-6"><legend className="mb-3 text-sm font-medium">Choose your plan</legend>
        <div className="grid grid-cols-2 gap-3">{(["student", "organization"] as const).map((v) => <label key={v} className={cn("cursor-pointer rounded-md border p-4", tier === v ? "border-accent bg-accent/10" : "border-border")}>
          <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{v === "student" ? "Student" : "Organisation"}</span><input type="radio" name="payment-plan" checked={tier === v} onChange={() => setTier(v)} disabled={busy} className="accent-accent" /></div>
          <p className="mt-2 text-xl font-bold">{v === "student" ? "₹50" : "₹1,000"}<span className="block text-xs font-normal text-muted-foreground">for 30 days</span></p>
        </label>)}</div>
      </fieldset>
      <Button className="mt-6 w-full" size="lg" disabled={busy || !configuration.data?.connected} onClick={() => pay.mutate()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
        {configuration.data?.connected ? `Pay ${price} with Razorpay` : "Payments are not set up yet"}
      </Button>
      <p className="mt-3 text-xs text-muted-foreground">One-time payment via UPI, card or netbanking. No auto-renewal.</p>
      {pending?.razorpay_order_id && <Button variant="ghost" className="mt-2" disabled={sync.isPending} onClick={() => { if (pending.razorpay_order_id) sync.mutate(pending.razorpay_order_id); }}><RefreshCw className="size-4" />Check last payment</Button>}
      {!!b?.orders.length && <div className="mt-6 border-t border-border pt-4"><p className="mb-2 text-sm font-medium">Payment history</p>
        <ul className="space-y-1 text-sm">{b.orders.map((o, i) => <li key={o.razorpay_order_id ?? i} className="flex justify-between gap-3 text-muted-foreground">
          <span>{new Date(o.created_at).toLocaleDateString("en-IN")} · ₹{(o.amount_paise / 100).toLocaleString("en-IN")}</span>
          <span className={o.status === "paid" ? "text-mastered" : ""}>{o.status === "paid" ? "Paid" : "Not completed"}</span></li>)}</ul></div>}
    </>}
    {(error || configuration.error || billing.error) && <p role="alert" className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">{error || configuration.error?.message || billing.error?.message}</p>}
    {message && <p role="status" className="mt-4 flex gap-2 text-sm text-muted-foreground"><Check className="size-4 shrink-0" />{message}</p>}
  </div>;
}
