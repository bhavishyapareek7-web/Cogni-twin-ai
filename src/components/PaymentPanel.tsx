import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CreditCard, ShieldCheck, Loader2, Check, TriangleAlert, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getBilling, getPaymentConfiguration, startSubscription, confirmSubscription, cancelSubscription } from "@/lib/billing.functions";
import { cn } from "@/lib/utils";

type CheckoutOptions = {
  key: string; subscription_id: string; name: string; description: string;
  handler: () => void; modal: { ondismiss: () => void };
};
type Checkout = { open: () => void; on: (event: string, callback: (result: { error?: { description?: string } }) => void) => void };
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

export function PaymentPanel() {
  const [tier, setTier] = useState<"student" | "organization">("student");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [cancelPrompt, setCancelPrompt] = useState(false);
  const queryClient = useQueryClient();
  const loadBilling = useServerFn(getBilling);
  const loadConfiguration = useServerFn(getPaymentConfiguration);
  const start = useServerFn(startSubscription);
  const confirm = useServerFn(confirmSubscription);
  const cancel = useServerFn(cancelSubscription);
  const billing = useQuery({ queryKey: ["billing"], queryFn: () => loadBilling({}) });
  const configuration = useQuery({ queryKey: ["payment-configuration"], queryFn: () => loadConfiguration({}) });
  const checked = useRef(new Set<string>());
  const refresh = async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["billing"] }), queryClient.invalidateQueries({ queryKey: ["access"] }), queryClient.invalidateQueries({ queryKey: ["payment-configuration"] })]);
  };
  const sync = useMutation({
    mutationFn: (id: string) => confirm({ data: { subscriptionId: id } }),
    onSuccess: async (result) => {
      setMessage(result?.until ? "Premium access verified. Your subscription is ready." : "No completed subscription yet. You have not been granted paid access.");
      await refresh();
    },
    onError: (e: Error) => setError(e.message),
  });
  const sub = billing.data;
  useEffect(() => {
    if (!sub || !["created", "authenticated", "pending"].includes(sub.status) || checked.current.has(sub.razorpay_subscription_id)) return;
    checked.current.add(sub.razorpay_subscription_id);
    sync.mutate(sub.razorpay_subscription_id);
  }, [sub?.razorpay_subscription_id, sub?.status]);
  const subscribe = useMutation({
    mutationFn: async () => {
      setError(""); setMessage("");
      const { subscriptionId, keyId } = await start({ data: { tier } });
      await loadCheckout();
      const Razorpay = (window as RazorpayWindow).Razorpay;
      if (!Razorpay) throw new Error("Razorpay is unavailable. Please try again.");
      const finish = () => { setCheckoutOpen(false); sync.mutate(subscriptionId); };
      const checkout = new Razorpay({ key: keyId, subscription_id: subscriptionId, name: "EduTwin AI",
        description: tier === "student" ? "Student · ₹50/month" : "Organisation · ₹1,000/month",
        handler: finish, modal: { ondismiss: finish } });
      checkout.on("payment.failed", (result) => setError(result.error?.description ?? "Payment failed. Please try again."));
      setCheckoutOpen(true); checkout.open();
    },
    onError: (e: Error) => {
      setCheckoutOpen(false);
      setError(e.message.includes("Unauthorized") ? "Razorpay monthly subscriptions are not enabled on this account. The owner needs to activate Subscriptions in Razorpay before checkout can open." : e.message);
    },
  });
  const stop = useMutation({
    mutationFn: (id: string) => cancel({ data: { subscriptionId: id } }),
    onSuccess: async () => { setCancelPrompt(false); toast.success("Cancellation requested."); await refresh(); },
    onError: (e: Error) => setError(e.message),
  });
  const running = sub && ["active", "authenticated", "pending", "halted"].includes(sub.status);
  const price = tier === "student" ? "₹50" : "₹1,000";
  const busy = subscribe.isPending || checkoutOpen || sync.isPending;
  const loading = billing.isLoading || configuration.isLoading;
  return <div className="rounded-lg border border-border bg-card p-5 sm:p-7">
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><CreditCard className="size-5 text-accent" /> Razorpay payment</h2>
      <ShieldCheck className="size-5 text-mastered" />
    </div>
    {loading ? <div className="py-10 text-center"><Loader2 className="mx-auto size-6 animate-spin" /></div> : <>
      {configuration.data?.mode === "test" && <p className="mt-4 flex gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-muted-foreground"><TriangleAlert className="size-4 shrink-0 text-warning" />Test mode — no real money is collected.</p>}
      {running ? <div className="mt-6 space-y-4">
        <p className="text-xl font-semibold">{sub.tier === "student" ? "Student · ₹50/month" : "Organisation · ₹1,000/month"}</p>
        <p className="text-sm text-muted-foreground">Subscription status: <span className="text-foreground">{sub.status}</span></p>
        {sub.trial_ends_at && new Date(sub.trial_ends_at) > new Date() && <p className="text-sm">Trial ends {new Date(sub.trial_ends_at).toLocaleDateString("en-IN")}</p>}
        {sub.current_end && <p className="text-sm text-muted-foreground">{sub.cancel_at_cycle_end ? "Cancels on" : "Current period ends"} {new Date(sub.current_end).toLocaleDateString("en-IN")}</p>}
        <Button variant="outline" disabled={sync.isPending} onClick={() => sync.mutate(sub.razorpay_subscription_id)}><RefreshCw className="size-4" />Check payment status</Button>
        {["active", "authenticated", "pending"].includes(sub.status) && !sub.cancel_at_cycle_end && <div className="border-t border-border pt-4">
          {cancelPrompt ? <div className="space-y-3"><p className="text-sm">Cancel this subscription? {sub.status === "authenticated" ? "Your trial will end immediately." : "Access stays until your current period ends."}</p><div className="flex gap-2"><Button variant="destructive" disabled={stop.isPending} onClick={() => stop.mutate(sub.razorpay_subscription_id)}>Confirm cancellation</Button><Button variant="outline" onClick={() => setCancelPrompt(false)}>Keep plan</Button></div></div> : <Button variant="ghost" onClick={() => setCancelPrompt(true)}>Cancel subscription</Button>}
        </div>}
      </div> : <>
        <fieldset className="mt-6"><legend className="mb-3 text-sm font-medium">Choose your plan</legend>
          <div className="grid grid-cols-2 gap-3">{(["student", "organization"] as const).map((value) => <label key={value} className={cn("cursor-pointer rounded-md border p-4", tier === value ? "border-accent bg-accent/10" : "border-border")}>
            <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{value === "student" ? "Student" : "Organisation"}</span><input type="radio" name="payment-plan" value={value} checked={tier === value} onChange={() => setTier(value)} disabled={busy} className="accent-accent" /></div>
            <p className="mt-2 text-xl font-bold">{value === "student" ? "₹50" : "₹1,000"}<span className="block text-xs font-normal text-muted-foreground">per month</span></p>
          </label>)}</div>
        </fieldset>
        <dl className="my-6 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Monthly plan</dt><dd>{price} / month</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Free trial</dt><dd>{configuration.data?.trialEligible ? "7 days" : "Already used"}</dd></div><div className="flex justify-between gap-3 border-t border-border pt-3"><dt className="font-medium">First plan charge</dt><dd className="font-semibold">{configuration.data?.trialEligible ? `${price} after 7 days` : price}</dd></div></dl>
        <Button className="w-full" size="lg" disabled={busy || !configuration.data?.connected || !!configuration.error || !!billing.error} onClick={() => subscribe.mutate()}>{busy ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}{configuration.data?.connected ? "Continue with Razorpay" : "Payments are not set up yet"}</Button>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{configuration.data?.trialEligible ? "Approve recurring payments with Razorpay today. Monthly billing begins after your 7-day trial. " : "Monthly billing begins when your subscription is activated. "}Auto-renews monthly. Cancel anytime.</p>
        {sub?.status === "created" && <Button variant="ghost" className="mt-3" disabled={sync.isPending} onClick={() => sync.mutate(sub.razorpay_subscription_id)}><RefreshCw className="size-4" />Check previous attempt</Button>}
      </>}
    </>}
    {(error || configuration.error || billing.error) && <p role="alert" className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">{error || configuration.error?.message || billing.error?.message}</p>}
    {message && <p role="status" className="mt-4 flex gap-2 text-sm text-muted-foreground"><Check className="size-4 shrink-0" />{message}</p>}
    <p className="mt-6 flex items-center justify-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground"><ShieldCheck className="size-3.5" />Payment details stay with Razorpay</p>
  </div>;
}