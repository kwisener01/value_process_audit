import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";

const SECTIONS = [
  {
    n: "01",
    title: "Who we are",
    body: `These Terms of Service ("Terms") are entered into between you and Fynix Systems LLC ("Fynix", "we", "us", or "our"), and govern your access to and use of Value Stream AI Mapper (the "Service"). By creating an account, initiating a checkout, or using any part of the Service, you agree to be bound by these Terms.`,
  },
  {
    n: "02",
    title: "Accounts & access",
    body: `You must sign in via Google OAuth to access paid features. You are responsible for all activity under your account and for keeping your credentials secure. You must provide accurate information and notify us promptly of any unauthorised use. You must be at least 18 years old and authorised to act on behalf of any organisation you represent.`,
  },
  {
    n: "03",
    title: "Subscription plans & payment",
    body: `The Service is offered in three tiers: Starter (free, usage-limited), Operator (paid), and Consultant (paid). Paid plans grant access for a fixed period as displayed at checkout (currently 30 days per purchase). All prices are in US Dollars and are charged through Stripe. Amounts are defined server-side by us; any pricing displayed in the user interface is for information only. We may change prices with 30 days' notice for future purchases; your current access period will not be affected. Charges are non-refundable except as stated in our Refund Policy.`,
  },
  {
    n: "04",
    title: "Acceptable use",
    body: `You may not use the Service to (a) upload material you do not have the right to share; (b) extract, reverse-engineer, or re-sell our AI outputs or source code; (c) interfere with or disrupt the Service; (d) violate any law; or (e) attempt to access accounts or data that are not yours. We may suspend or terminate access for violations, effective immediately and without refund.`,
  },
  {
    n: "05",
    title: "Your content",
    body: `You retain all rights to the workflow descriptions, problem statements, baseline metrics, and other inputs you provide ("Inputs"). You grant Fynix a limited, non-exclusive, worldwide licence to process your Inputs solely to provide the Service — including sending them to third-party AI providers (currently Anthropic) and live-research providers (currently Tavily) as described in our Privacy Policy. We do not use your Inputs to train any model.`,
  },
  {
    n: "06",
    title: "AI outputs & decisions",
    body: `The Service uses third-party large-language models to generate recommendations, ROI projections, rollout plans, and executive reports. These outputs are AI-generated and may contain errors, omissions, or inaccuracies. They are provided for informational purposes only. You are responsible for evaluating the suitability of any tool, vendor, or action. Fynix does not provide legal, financial, tax, or professional advice, and AI outputs are not a substitute for such advice.`,
  },
  {
    n: "07",
    title: "Third-party services",
    body: `The Service integrates with third-party providers including Google (authentication), Stripe (payments), Anthropic (AI inference), and Tavily (web research). Your use of those integrations is subject to the providers' own terms and privacy policies. We are not responsible for the acts or omissions of third-party providers.`,
  },
  {
    n: "08",
    title: "Intellectual property",
    body: `All rights in the Service — including software, branding, design, documentation, and aggregated non-personal metrics — are owned by Fynix Systems LLC or its licensors. We grant you a limited, non-transferable, non-exclusive licence to use the Service for your internal business purposes during your subscription. Nothing in these Terms transfers ownership of the Service to you.`,
  },
  {
    n: "09",
    title: "Disclaimer of warranties",
    body: `THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING WITHOUT LIMITATION MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, NON-INFRINGEMENT, OR ACCURACY OF AI-GENERATED CONTENT. YOUR USE OF THE SERVICE IS AT YOUR SOLE RISK.`,
  },
  {
    n: "10",
    title: "Limitation of liability",
    body: `TO THE MAXIMUM EXTENT PERMITTED BY LAW, FYNIX SYSTEMS LLC WILL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, REVENUE, DATA OR GOODWILL, ARISING OUT OF OR RELATED TO YOUR USE OF THE SERVICE. OUR AGGREGATE LIABILITY FOR ANY CLAIM ARISING OUT OF THESE TERMS WILL NOT EXCEED THE AMOUNT YOU PAID US IN THE 12 MONTHS PRECEDING THE CLAIM.`,
  },
  {
    n: "11",
    title: "Indemnification",
    body: `You agree to defend, indemnify and hold harmless Fynix Systems LLC from any claim, demand, or liability (including reasonable attorney fees) arising from your Inputs, your use of the Service, or your breach of these Terms.`,
  },
  {
    n: "12",
    title: "Termination",
    body: `You may stop using the Service at any time. We may suspend or terminate your access if you materially breach these Terms, if required by law, or if we reasonably believe continued access creates risk to us or other users. On termination, your right to use the Service ends; sections that by their nature survive (IP, disclaimers, liability, indemnification, governing law) will continue in effect.`,
  },
  {
    n: "13",
    title: "Changes to these Terms",
    body: `We may update these Terms from time to time. If the changes are material, we will notify you by email or through the Service at least 14 days before they take effect. Continued use of the Service after the effective date constitutes acceptance of the updated Terms.`,
  },
  {
    n: "14",
    title: "Governing law",
    body: `These Terms are governed by the laws of the State in which Fynix Systems LLC is organised, without regard to its conflict-of-laws principles. You agree that any dispute will be resolved exclusively in the courts located in that State, and you consent to their personal jurisdiction.`,
  },
  {
    n: "15",
    title: "Contact",
    body: `Questions about these Terms? Email hello@fynix.systems.`,
  },
];

export default function Terms() {
  return (
    <div className="min-h-screen bg-white" data-testid="terms-page">
      <TopNav />
      <main className="max-w-[900px] mx-auto px-6 lg:px-10 py-16">
        <div className="overline mb-3">/ Legal</div>
        <h1 className="font-display font-black text-5xl tracking-tighter leading-[0.95] mb-2">
          Terms of Service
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
