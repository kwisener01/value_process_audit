import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";

const SECTIONS = [
  {
    n: "01",
    title: "Who we are & scope",
    body: `This Privacy Policy describes how Fynix Systems LLC ("Fynix", "we", "us") collects, uses and shares information when you use Value Stream AI Mapper (the "Service"). It applies to visitors of our website, users of the free self-serve diagnostic, and subscribers to paid plans.`,
  },
  {
    n: "02",
    title: "Information we collect",
    body: `Account information: name, email, and profile picture provided by Google during sign-in.
Workflow inputs: workflow descriptions, problems, baseline metrics, and any other text you enter into the Service.
Billing information: Stripe processes your card details; we only store a Stripe customer/session reference, the plan selected, and your payment status. We never see or store your card number, CVC or expiry.
Usage data: pages visited, requests made, project counts, and feature usage, retained for service operation, analytics and debugging.
Leads captured: if you use the anonymous /diagnose flow and submit your email for the PDF report, we store your email, optional name and company, and the diagnostic snapshot.
Technical data: IP address, user agent, referrer, and event logs collected server-side.`,
  },
  {
    n: "03",
    title: "How we use information",
    body: `We use your information to (a) operate and secure the Service; (b) generate AI analysis, tool recommendations, ROI projections and reports; (c) process payments and manage subscriptions; (d) communicate with you about the Service; (e) follow up on leads captured from the /diagnose flow; and (f) improve the Service through aggregated, non-personal analytics. We do not sell your personal information.`,
  },
  {
    n: "04",
    title: "Third-party processors",
    body: `We share information only with the processors necessary to operate the Service:
• Google (authentication) — receives the OAuth exchange only.
• Stripe, Inc. (payments) — receives customer email and transaction data required to process card payments.
• Anthropic, PBC (AI inference via Claude) — receives the workflow inputs you submit for analysis. Claude does not train on API data per Anthropic's terms.
• Tavily AI (live web research) — receives sanitised search queries built from your workflow text. Tavily does not receive your identity.
• Our hosting and logging infrastructure providers, which may incidentally process information in transit.
Each processor operates under its own terms and security commitments.`,
  },
  {
    n: "05",
    title: "Cookies & local storage",
    body: `We do not use tracking cookies. The Service uses browser localStorage to store your session token after you sign in; this token is cleared when you log out. We use session-storage to briefly remember your upgrade intent during the Stripe checkout redirect. We use PostHog analytics on our website in aggregate, with cross-origin recording limited and performance capture disabled.`,
  },
  {
    n: "06",
    title: "Data retention",
    body: `Account and project data: retained for as long as your account is active, plus 30 days after deletion to accommodate recovery requests.
Payment records: retained as required by Stripe and applicable tax/accounting laws (typically 7 years).
Leads captured from /diagnose: retained up to 24 months from capture unless you request earlier deletion.
Backups: encrypted backups may persist information for an additional 30 days beyond the retention periods above.`,
  },
  {
    n: "07",
    title: "Your rights",
    body: `You can (a) access the personal data we hold about you, (b) correct inaccurate data, (c) request deletion of your account and associated data, (d) export your projects, (e) opt out of marketing email at any time, and (f) object to processing in limited circumstances. Residents of the EEA, UK and California have additional rights under GDPR, UK GDPR and the CCPA respectively, including the right to lodge a complaint with a supervisory authority. To exercise any right, email hello@fynix.systems.`,
  },
  {
    n: "08",
    title: "Security",
    body: `We use HTTPS for all data in transit, store credentials in encrypted environment variables, and restrict production database access to authorised personnel. We do not and cannot guarantee absolute security. If we become aware of a data breach that affects you, we will notify you in compliance with applicable law.`,
  },
  {
    n: "09",
    title: "International data transfers",
    body: `Our service providers may process data in the United States, the European Union or other jurisdictions. Where data is transferred out of your country, we rely on the appropriate safeguards (such as Standard Contractual Clauses) offered by our processors.`,
  },
  {
    n: "10",
    title: "Children",
    body: `The Service is not directed to children under 13 (or 16 in the EEA). We do not knowingly collect personal information from children. If you believe a child has provided us personal information, contact us and we will delete it.`,
  },
  {
    n: "11",
    title: "Changes to this Policy",
    body: `We may update this Policy. Material changes will be notified by email or a prominent notice in the Service at least 14 days before they take effect. The "Last updated" date at the top reflects the latest revision.`,
  },
  {
    n: "12",
    title: "Contact",
    body: `Questions or requests about your privacy? Email hello@fynix.systems. We respond within one business day.`,
  },
];

export default function Privacy() {
  return (
    <div className="min-h-screen bg-white" data-testid="privacy-page">
      <TopNav />
      <main className="max-w-[900px] mx-auto px-6 lg:px-10 py-16">
        <div className="overline mb-3">/ Legal</div>
        <h1 className="font-display font-black text-5xl tracking-tighter leading-[0.95] mb-2">
          Privacy Policy
        </h1>
        <div className="text-sm font-mono text-muted-foreground mb-12">
          Last updated: {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })} · Fynix Systems LLC
        </div>

        <div className="space-y-10">
          {SECTIONS.map((s) => (
            <section key={s.n} className="border-l-2 border-border pl-6 hover:border-klein transition-colors">
              <div className="flex items-baseline gap-3 mb-3">
                <span className="font-mono text-xs text-muted-foreground">{s.n}</span>
                <h2 className="font-display font-bold text-xl tracking-tight">{s.title}</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                {s.body}
              </p>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
