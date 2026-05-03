import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";
import { api, publicApi, fmtUSD } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Calendar, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

const CTA_LABEL = { starter: "Current plan", operator: "Upgrade", consultant: "Upgrade" };

export default function Pricing() {
  const [plans, setPlans] = useState([]);
  const [me, setMe] = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    publicApi.get("/billing/plans").then((r) => setPlans(r.data)).catch(() => {});
    if (user) {
      api.get("/billing/me").then((r) => setMe(r.data)).catch(() => {});
    }
  }, [user]);

  const planMeta = {
    starter: {
      features: [
        "3 projects / month",
        "5 tool discovery runs / month",
        "Claude 4.5 analysis",
        "Three-scenario ROI",
        "Print-to-PDF report",
      ],
      featured: false,
    },
    operator: {
      features: [
        "Unlimited projects",
        "Unlimited tool discovery",
        "Scenario comparison",
        "Branded reports",
        "Priority support",
      ],
      featured: true,
    },
    consultant: {
      features: [
        "Everything in Operator",
        "White-label reports",
        "Client-facing share links",
        "CRM + Google Sheets export",
        "Team collaboration",
      ],
      featured: false,
    },
  };

  const handleUpgrade = async (planId) => {
    if (!user) {
      // Persist upgrade intent so we can resume checkout after Google OAuth.
      try {
        window.sessionStorage.setItem("vsm_pending_plan", planId);
      } catch (err) {
        console.warn("sessionStorage unavailable", err);
      }
      const redirectUrl = window.location.origin + "/pricing";
      window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
      return;
    }
    if (planId === "starter") {
      navigate("/dashboard");
      return;
    }
    setCheckoutLoading(planId);
    try {
      const origin = window.location.origin;
      const { data } = await api.post("/billing/checkout", {
        plan_id: planId,
        origin_url: origin,
      });
      window.location.href = data.url;
    } catch (e) {
      console.error(e);
      toast.error(e?.response?.data?.detail || "Checkout failed");
      setCheckoutLoading(null);
    }
  };

  // Resume checkout if user just came back from OAuth with a pending plan.
  useEffect(() => {
    if (!user) return;
    let pending = null;
    try {
      pending = window.sessionStorage.getItem("vsm_pending_plan");
    } catch {
      return;
    }
    if (pending && pending !== "starter") {
      try {
        window.sessionStorage.removeItem("vsm_pending_plan");
      } catch (err) {
        console.warn(err);
      }
      handleUpgrade(pending);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const currentPlanId = me?.plan?.id;

  return (
    <div className="min-h-screen bg-white" data-testid="pricing-page">
      <TopNav />
      <main className="max-w-[1400px] mx-auto px-6 lg:px-10 py-16">
        <div className="max-w-3xl mb-12">
          <div className="overline mb-3">/ Pricing</div>
          <h1 className="font-display font-black text-5xl sm:text-6xl tracking-tighter leading-[0.95]">
            Built for operators <br />and consultants.
          </h1>
          <p className="mt-6 text-lg text-muted-foreground">
            Start free. Upgrade when you need unlimited analyses, white-labeled
            reports, or client-facing share links.
          </p>
          {me && (
            <div className="mt-5 inline-flex items-center gap-2 border border-border px-3 py-1.5 text-xs font-mono">
              <span className="w-1.5 h-1.5 bg-klein rounded-full" />
              You're on{" "}
              <span className="font-medium text-ink">{me.plan.name}</span> ·{" "}
              {me.usage.projects_this_month} projects · {me.usage.discover_tools_this_month} tool runs this month
            </div>
          )}
        </div>

        <div className="grid md:grid-cols-3 border border-ink">
          {plans.map((p) => {
            const meta = planMeta[p.id] || { features: [], featured: false };
            const isCurrent = currentPlanId === p.id;
            return (
              <div
                key={p.id}
                className={`p-8 border-r last:border-r-0 border-ink ${
                  meta.featured ? "bg-klein text-white" : "bg-white"
                }`}
                data-testid={`plan-${p.id}`}
              >
                <div className={`overline mb-4 ${meta.featured ? "text-white/80" : ""}`}>
                  {p.name}
                </div>
                <div className="flex items-baseline gap-1 mb-2">
                  <span className="font-display font-black text-5xl tracking-tighter">
                    {p.amount_usd === 0 ? "Free" : fmtUSD(p.amount_usd)}
                  </span>
                  {p.amount_usd > 0 && (
                    <span className={`text-sm ${meta.featured ? "text-white/70" : "text-muted-foreground"}`}>
                      /mo
                    </span>
                  )}
                </div>
                <div className={`text-xs font-mono mb-8 ${meta.featured ? "text-white/70" : "text-muted-foreground"}`}>
                  {p.id === "starter" ? "forever" : "per month"}
                </div>
                <ul className="space-y-3 mb-10">
                  {meta.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <Check className={`w-4 h-4 mt-0.5 shrink-0 ${meta.featured ? "text-white" : "text-klein"}`} />
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => handleUpgrade(p.id)}
                  disabled={isCurrent || checkoutLoading === p.id}
                  className={`w-full h-12 text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 ${
                    meta.featured
                      ? "bg-white text-klein hover:bg-paper"
                      : "bg-ink text-white hover:bg-klein"
                  } disabled:opacity-60 disabled:pointer-events-none`}
                  data-testid={`plan-${p.id}-cta`}
                >
                  {checkoutLoading === p.id ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Redirecting…
                    </>
                  ) : isCurrent ? (
                    "Current plan"
                  ) : (
                    CTA_LABEL[p.id] || "Choose"
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex items-center justify-center">
          <a
            href="https://calendly.com/kevinnwisener/30min"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-ink transition-colors"
            data-testid="not-sure-tier-link"
          >
            <span>Not sure which tier fits?</span>
            <span className="font-medium text-ink underline underline-offset-4 decoration-klein decoration-2 group-hover:decoration-ink">
              Talk to us for 30 min →
            </span>
          </a>
        </div>

        <div className="mt-16 border border-ink bg-paper p-8 md:p-10 flex flex-col md:flex-row md:items-center gap-6 md:gap-10" data-testid="custom-consult-banner">
          <div className="flex-1">
            <div className="overline mb-3">/ Custom implementation</div>
            <h2 className="font-display font-black text-3xl sm:text-4xl tracking-tighter leading-[0.95] mb-3">
              Need it built for you?
            </h2>
            <p className="text-muted-foreground text-base max-w-xl">
              Every ops stack is different. Book a free 30-minute consult and we'll scope a custom
              implementation — integrations, workflows, rollout — priced to your operation.
            </p>
          </div>
          <a
            href="https://calendly.com/kevinnwisener/30min"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center justify-center gap-2 h-12 px-6 bg-ink text-white text-sm font-medium hover:bg-klein transition-colors"
            data-testid="book-consult-cta"
          >
            <Calendar className="w-4 h-4" />
            Book a 30-min consult
          </a>
        </div>

        <div className="mt-8 text-xs font-mono text-muted-foreground">
          Subscriptions billed via Stripe. Cancel any time from your dashboard.
        </div>
      </main>
      <Footer />
    </div>
  );
}
