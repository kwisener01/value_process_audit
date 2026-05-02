import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";
import { Link } from "react-router-dom";
import { ArrowRight, Calendar } from "lucide-react";

export default function About() {
  return (
    <div className="min-h-screen bg-white" data-testid="about-page">
      <TopNav />
      <main className="max-w-[1100px] mx-auto px-6 lg:px-10 py-16">
        <div className="overline mb-3">/ About</div>
        <h1 className="font-display font-black text-5xl sm:text-6xl tracking-tighter leading-[0.95] mb-8">
          A small, deliberate practice. <br />Not an agency.
        </h1>

        <p className="text-lg text-muted-foreground leading-relaxed max-w-3xl mb-10">
          Fynix Systems runs AI Bottleneck Assessments for small businesses.
          We find the three places your operation is losing time, leads or revenue —
          and deliver a practical AI and automation roadmap to fix them.
        </p>

        <section className="border-t border-border pt-10 mb-16 grid md:grid-cols-3 gap-10">
          {[
            ["Systems thinking", "Every workflow is a system with inputs, handoffs and outputs. We diagnose the system before recommending a tool."],
            ["Process improvement", "Background in improving workflows, reporting and operational visibility in systems-heavy environments — where slack isn't tolerated."],
            ["Measurable outcomes", "Every recommendation ties back to a business metric: faster response, fewer missed leads, fewer manual hours, better visibility."],
          ].map(([t, d]) => (
            <div key={t}>
              <h3 className="font-display font-bold text-xl tracking-tight mb-2">{t}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{d}</p>
            </div>
          ))}
        </section>

        <section className="bg-paper border border-border p-10 mb-16">
          <div className="overline mb-4">What this product is</div>
          <h2 className="font-display font-black text-3xl tracking-tighter mb-5">
            Value Stream AI Mapper = our assessment, on demand.
          </h2>
          <p className="text-muted-foreground leading-relaxed max-w-3xl mb-6">
            The full Fynix AI Bottleneck Assessment is a 45-minute working session that
            ends with a prioritised roadmap. This product takes the same methodology and
            makes it self-serve: describe your workflow, list the bottlenecks, enter your
            baseline — and get a comparable scorecard, AI tool recommendations and ROI
            projection in minutes. For anything deeper, book a call.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/diagnose"
              className="inline-flex items-center gap-2 bg-klein text-white h-12 px-6 text-sm font-medium hover:bg-kleinHover"
            >
              Try the self-serve diagnostic <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="https://calendly.com/kevinnwisener/30min"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 border border-ink h-12 px-6 text-sm font-medium hover:bg-ink hover:text-white"
            >
              <Calendar className="w-4 h-4" /> Book the full assessment
            </a>
          </div>
        </section>

        <section className="border-l-2 border-klein pl-6">
          <p className="font-display text-2xl font-medium leading-snug max-w-2xl">
            "The goal isn't to add AI to your business. It's to remove the things slowing
            it down — and sometimes AI is the cleanest way to do that."
          </p>
          <div className="text-xs font-mono text-muted-foreground mt-3">— Fynix Systems</div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
