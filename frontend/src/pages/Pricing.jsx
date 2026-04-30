import TopNav from "@/components/TopNav";
import { Check } from "lucide-react";

const plans = [
  {
    name: "Starter",
    price: "Free",
    period: "forever",
    features: [
      "3 projects / month",
      "Claude Sonnet 4.5 analysis",
      "Live tool discovery (5 runs)",
      "Three-scenario ROI",
      "Print-to-PDF report",
    ],
    cta: "Start free",
    featured: false,
  },
  {
    name: "Operator",
    price: "$49",
    period: "per month",
    features: [
      "Unlimited projects",
      "Unlimited tool discovery",
      "Scenario comparison",
      "Branded reports",
      "Priority support",
    ],
    cta: "Upgrade",
    featured: true,
  },
  {
    name: "Consultant",
    price: "$199",
    period: "per month",
    features: [
      "Everything in Operator",
      "White-label reports",
      "Client-facing share links",
      "CRM + Google Sheets export",
      "Team collaboration",
    ],
    cta: "Talk to us",
    featured: false,
  },
];

export default function Pricing() {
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
        </div>

        <div className="grid md:grid-cols-3 border border-ink">
          {plans.map((p) => (
            <div
              key={p.name}
              className={`p-8 border-r last:border-r-0 border-ink ${p.featured ? "bg-klein text-white" : "bg-white"}`}
              data-testid={`plan-${p.name.toLowerCase()}`}
            >
              <div className={`overline mb-4 ${p.featured ? "text-white/80" : ""}`}>
                {p.name}
              </div>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="font-display font-black text-5xl tracking-tighter">
                  {p.price}
                </span>
              </div>
              <div className={`text-xs font-mono mb-8 ${p.featured ? "text-white/70" : "text-muted-foreground"}`}>
                {p.period}
              </div>
              <ul className="space-y-3 mb-10">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className={`w-4 h-4 mt-0.5 shrink-0 ${p.featured ? "text-white" : "text-klein"}`} />
                    {f}
                  </li>
                ))}
              </ul>
              <button
                className={`w-full h-12 text-sm font-medium transition-colors ${
                  p.featured
                    ? "bg-white text-klein hover:bg-paper"
                    : "bg-ink text-white hover:bg-klein"
                }`}
              >
                {p.cta}
              </button>
            </div>
          ))}
        </div>

        <div className="mt-8 text-xs font-mono text-muted-foreground">
          Paid plans launching soon. Starter is fully functional today.
        </div>
      </main>
    </div>
  );
}
