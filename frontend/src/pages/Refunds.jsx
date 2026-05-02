import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";
import { Calendar, Mail } from "lucide-react";

export default function Refunds() {
  return (
    <div className="min-h-screen bg-white" data-testid="refunds-page">
      <TopNav />
      <main className="max-w-[900px] mx-auto px-6 lg:px-10 py-16">
        <div className="overline mb-3">/ Legal</div>
        <h1 className="font-display font-black text-5xl tracking-tighter leading-[0.95] mb-2">
          Refund Policy
        </h1>
        <div className="text-sm font-mono text-muted-foreground mb-10">
          Last updated: {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })} · Fynix Systems LLC
        </div>

        <p className="text-lg text-muted-foreground leading-relaxed mb-10">
          We want you to get real value from Value Stream AI Mapper. If the product
          isn't working for you, we'd rather refund you than hold a subscription fee.
          The terms below describe how.
        </p>

        <div className="space-y-10">
          <section className="border-l-2 border-klein pl-6">
            <h2 className="font-display font-bold text-xl tracking-tight mb-3">
              7-day no-questions refund on your first paid period
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              If you're unhappy with your first Operator or Consultant purchase, email
              <a href="mailto:hello@fynix.systems" className="text-klein"> hello@fynix.systems</a>{" "}
              within 7 days of the charge. We'll issue a full refund without asking why,
              and your plan will revert to Starter. This applies only to the first
              purchase of each plan — subsequent periods are not eligible.
            </p>
          </section>

          <section className="border-l-2 border-border pl-6">
            <h2 className="font-display font-bold text-xl tracking-tight mb-3">
              After 7 days: pro-rata only if the Service is materially broken
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Paid plans grant a fixed period of access (currently 30 days per purchase).
              If the Service is substantially unavailable for more than 72 consecutive
              hours during your paid period because of our infrastructure — not your
              account, network, or a third-party provider whose outage is publicly
              acknowledged — we will issue a pro-rata credit or refund at your choice.
            </p>
          </section>

          <section className="border-l-2 border-border pl-6">
            <h2 className="font-display font-bold text-xl tracking-tight mb-3">
              No refunds for usage-based consumption
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Claude analysis runs, Tavily tool-discovery searches, and PDF generations
              are metered against our third-party providers the moment you request them.
              Those consumed API calls are non-refundable.
            </p>
          </section>

          <section className="border-l-2 border-border pl-6">
            <h2 className="font-display font-bold text-xl tracking-tight mb-3">
              Chargebacks
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Please contact us before filing a chargeback. Chargebacks cost us
              disproportionately more than the disputed amount and will result in
              immediate account suspension while we investigate. Refunds requested
              directly via email are processed within 3 business days.
            </p>
          </section>

          <section className="border-l-2 border-border pl-6">
            <h2 className="font-display font-bold text-xl tracking-tight mb-3">
              How to request a refund
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-4">
              Email <a href="mailto:hello@fynix.systems" className="text-klein">hello@fynix.systems</a>{" "}
              from the address on your account. Include the plan you purchased and the
              approximate date. We reply within one business day and refunds land on
              the original card within 5–10 business days after approval.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href="mailto:hello@fynix.systems?subject=Refund%20request"
                className="inline-flex items-center gap-2 bg-klein text-white h-11 px-5 text-sm font-medium hover:bg-kleinHover"
                data-testid="refunds-email"
              >
                <Mail className="w-4 h-4" /> Email support
              </a>
              <a
                href="https://calendly.com/kevinnwisener/30min"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 border border-ink h-11 px-5 text-sm font-medium hover:bg-ink hover:text-white"
                data-testid="refunds-book-call"
              >
                <Calendar className="w-4 h-4" /> Or book a call
              </a>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
