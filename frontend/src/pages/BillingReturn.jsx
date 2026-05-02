import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import TopNav from "@/components/TopNav";
import { api } from "@/lib/api";
import { CheckCircle2, XCircle, Loader2, ArrowRight } from "lucide-react";

const MAX_ATTEMPTS = 10;
const POLL_MS = 2000;

export default function BillingReturn() {
  const [state, setState] = useState({ status: "checking", plan_id: null, message: "" });
  const navigate = useNavigate();
  const pollRef = useRef(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (!sessionId) {
      setState({ status: "error", message: "No session_id in URL" });
      return;
    }

    let cancelled = false;
    const poll = async () => {
      if (cancelled) return;
      try {
        const { data } = await api.get(`/billing/status/${sessionId}`);
        if (data.payment_status === "paid") {
          setState({ status: "paid", plan_id: data.plan_id, message: "Payment successful!" });
          return;
        }
        if (data.status === "expired") {
          setState({ status: "expired", message: "Session expired. Please try again." });
          return;
        }
        pollRef.current += 1;
        if (pollRef.current >= MAX_ATTEMPTS) {
          setState({
            status: "pending",
            message: "Still processing. Check back in a minute or refresh this page.",
          });
          return;
        }
        setTimeout(poll, POLL_MS);
      } catch (e) {
        console.error("status poll failed", e);
        setState({ status: "error", message: e?.response?.data?.detail || "Status check failed" });
      }
    };
    poll();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-white" data-testid="billing-return-page">
      <TopNav />
      <main className="max-w-[700px] mx-auto px-6 lg:px-10 py-24">
        <div className="border border-ink p-10 text-center">
          {state.status === "checking" && (
            <>
              <Loader2 className="w-8 h-8 mx-auto text-klein mb-5 animate-spin" />
              <h1 className="font-display font-black text-3xl tracking-tighter mb-2">
                Verifying payment…
              </h1>
              <p className="text-muted-foreground">
                Checking with Stripe. This takes a few seconds.
              </p>
            </>
          )}
          {state.status === "paid" && (
            <>
              <CheckCircle2 className="w-10 h-10 mx-auto text-klein mb-5" />
              <div className="overline mb-2">Plan activated</div>
              <h1 className="font-display font-black text-4xl tracking-tighter mb-3">
                Welcome to {state.plan_id?.toUpperCase()}
              </h1>
              <p className="text-muted-foreground mb-8">
                Your subscription is active for 30 days. Time to map some workflows.
              </p>
              <button
                onClick={() => navigate("/dashboard")}
                className="inline-flex items-center gap-2 bg-klein text-white h-12 px-6 text-sm font-medium hover:bg-kleinHover"
                data-testid="billing-return-continue"
              >
                Go to dashboard <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}
          {(state.status === "pending" || state.status === "expired" || state.status === "error") && (
            <>
              <XCircle className="w-10 h-10 mx-auto text-scarlet mb-5" />
              <h1 className="font-display font-black text-3xl tracking-tighter mb-3">
                {state.status === "expired" ? "Session expired" : state.status === "pending" ? "Still processing" : "Something went wrong"}
              </h1>
              <p className="text-muted-foreground mb-8">{state.message}</p>
              <button
                onClick={() => navigate("/pricing")}
                className="inline-flex items-center gap-2 bg-ink text-white h-12 px-6 text-sm font-medium hover:bg-klein"
                data-testid="billing-return-retry"
              >
                Back to pricing
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
