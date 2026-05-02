import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import TopNav from "@/components/TopNav";
import { ArrowRight, Calendar, Target, LineChart, Workflow, Sparkles, CheckCircle2 } from "lucide-react";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function Landing() {
  const heroRef = useRef(null);
  const navigate = useNavigate();

  const handleStart = () => {
    navigate("/diagnose");
  };

  useEffect(() => {
    let lenis;
    (async () => {
      try {
        const Lenis = (await import("lenis")).default;
        lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
        const raf = (t) => {
          lenis.raf(t);
          requestAnimationFrame(raf);
        };
        requestAnimationFrame(raf);
      } catch (err) {
        console.warn("lenis init skipped", err);
      }
    })();
    return () => lenis?.destroy?.();
  }, []);

  return (
    <div className="min-h-screen bg-white" data-testid="landing-page">
      <TopNav variant="marketing" />

      {/* HERO */}
      <section className="relative border-b border-border overflow-hidden">
        <div className="absolute inset-0 grid-bg opacity-40 pointer-events-none" />
        <div className="relative max-w-[1400px] mx-auto px-6 lg:px-10 pt-20 pb-28 grid lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-8">
            <div className="flex items-center gap-2 mb-8">
              <div className="w-2 h-2 bg-scarlet" />
              <span className="overline">ISSUE 01 / VALUE STREAM MAPPER</span>
            </div>
            <h1 className="font-display font-black text-5xl sm:text-6xl lg:text-[88px] leading-[0.92] tracking-tighter">
              Turn workflow <br />
              <span className="text-klein">bottlenecks</span> into <br />
              AI implementation plans.
            </h1>
            <p className="mt-8 max-w-2xl text-lg text-muted-foreground leading-relaxed">
              Map any process, identify waste, and instantly see which AI tools can
              replace manual steps — complete with projected cost, time savings,
              ROI, and payback period. Boardroom-ready in minutes.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <button
                onClick={handleStart}
                className="group inline-flex items-center gap-3 bg-klein text-white px-7 h-14 text-base font-medium hover:bg-kleinHover transition-colors"
                data-testid="hero-cta-btn"
              >
                Start free analysis
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
              <a
                href="#how"
                className="inline-flex items-center gap-2 border border-ink h-14 px-6 text-base font-medium hover:bg-ink hover:text-white transition-colors"
                data-testid="hero-secondary-btn"
              >
                See how it works
              </a>
              <a
                href="https://calendly.com/kevinnwisener/30min"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 h-14 px-6 text-base font-medium text-ink hover:text-klein transition-colors"
                data-testid="hero-book-call-btn"
              >
                <Calendar className="w-4 h-4" />
                Book a call
              </a>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
              {["Claude 4.5 reasoning", "Live web tool discovery", "Executive-ready reports"].map((t) => (
                <div className="flex items-center gap-2" key={t}>
                  <CheckCircle2 className="w-4 h-4 text-klein" />
                  {t}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 lg:border-l lg:border-ink lg:pl-8" ref={heroRef}>
            <div className="overline mb-3">Live metric</div>
            <div className="font-display font-black text-6xl tracking-tighter">
              342%
            </div>
            <div className="text-sm text-muted-foreground mt-1">
              Median projected ROI from AI automation of repetitive ops work.
            </div>
            <div className="mt-8 border-t border-ink pt-4 flex items-center justify-between text-xs">
              <span className="overline">Payback</span>
              <span className="font-mono">4–9 months</span>
            </div>
            <div className="mt-2 border-t border-border pt-4 flex items-center justify-between text-xs">
              <span className="overline">Hours saved / FTE / wk</span>
              <span className="font-mono">8–22</span>
            </div>
            <div className="mt-2 border-t border-border pt-4 flex items-center justify-between text-xs">
              <span className="overline">Categories mapped</span>
              <span className="font-mono">10+</span>
            </div>
          </div>
        </div>
      </section>

      {/* TRUST BAR */}
      <section className="border-b border-border py-8 bg-paper">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10 flex items-center gap-10 flex-wrap">
          <span className="overline">Reasons over</span>
          <img src="https://upload.wikimedia.org/wikipedia/commons/4/4d/OpenAI_Logo.svg" alt="OpenAI" className="h-5 opacity-70" />
          <img src="https://upload.wikimedia.org/wikipedia/commons/e/e8/Anthropic_logo.svg" alt="Anthropic" className="h-5 opacity-70" />
          <img src="https://upload.wikimedia.org/wikipedia/commons/f/fd/Microsoft_logo_%282012%29.svg" alt="Microsoft" className="h-4 opacity-70" />
          <span className="font-mono text-xs text-muted-foreground">+ 100s of vetted AI tools via live web research</span>
        </div>
      </section>

      {/* FEATURES GRID */}
      <section id="features" className="border-b border-border">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-20">
          <div className="max-w-3xl mb-16">
            <div className="overline mb-4">/ 02 Capability</div>
            <h2 className="font-display font-black text-4xl sm:text-5xl tracking-tighter leading-[1.02]">
              Not a prompt box.<br />
              A value-stream diagnostic.
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 border-t border-l border-border">
            {[
              {
                icon: <Workflow className="w-5 h-5" />,
                kicker: "INTAKE",
                title: "Map the workflow",
                body: "Describe any business process — lead intake, invoicing, claims, recruiting, scheduling — and the bottlenecks slowing it down.",
              },
              {
                icon: <Target className="w-5 h-5" />,
                kicker: "DIAGNOSE",
                title: "AI classifies root causes",
                body: "Claude 4.5 dissects each problem, maps to AI solution categories, and scores confidence, fit, and implementation speed.",
              },
              {
                icon: <Sparkles className="w-5 h-5" />,
                kicker: "DISCOVER",
                title: "Live tool research",
                body: "Tavily-powered web search surfaces recently launched AI tools — not just what was hot in 2024.",
              },
              {
                icon: <LineChart className="w-5 h-5" />,
                kicker: "QUANTIFY",
                title: "Three-scenario ROI",
                body: "Conservative, expected, and aggressive models with editable assumptions. See payback period in months, not theories.",
              },
              {
                icon: <CheckCircle2 className="w-5 h-5" />,
                kicker: "PRIORITIZE",
                title: "Quick wins vs strategic bets",
                body: "Every recommendation is tiered into quick win, mid-level, or transformation — with a 30-60-90 day rollout plan.",
              },
              {
                icon: <ArrowRight className="w-5 h-5" />,
                kicker: "DELIVER",
                title: "Board-ready report",
                body: "Executive layout with charts, cost breakdowns, risks, and a final recommendation. One click to print-to-PDF.",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="border-b border-r border-border p-8 hover:bg-paper transition-colors"
                data-testid={`feature-${f.kicker.toLowerCase()}`}
              >
                <div className="flex items-center gap-2 text-klein mb-6">
                  {f.icon}
                  <span className="overline">{f.kicker}</span>
                </div>
                <h3 className="font-display text-2xl font-bold tracking-tight mb-3">{f.title}</h3>
                <p className="text-muted-foreground leading-relaxed text-sm">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="border-b border-border bg-paper">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-20">
          <div className="grid lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4">
              <div className="overline mb-4">/ 03 Process</div>
              <h2 className="font-display font-black text-4xl tracking-tighter leading-tight">
                From vague pain point to ROI case, in four moves.
              </h2>
            </div>
            <div className="lg:col-span-8 grid sm:grid-cols-2 gap-px bg-border">
              {[
                ["01", "Describe the process", "Lead intake, support triage, invoicing, recruiting — whatever bleeds time."],
                ["02", "List the problems", "Slow follow-up, duplicate entry, missed handoffs, reporting delays."],
                ["03", "Enter baseline metrics", "Hours per week, team size, hourly cost, software stack, error rate."],
                ["04", "Get the plan + report", "Tool recommendations, rollout plan, ROI scenarios, exportable."],
              ].map(([n, t, d]) => (
                <div key={n} className="bg-white p-8">
                  <div className="font-mono text-xs text-muted-foreground mb-4">{n}</div>
                  <div className="font-display text-xl font-bold mb-2 tracking-tight">{t}</div>
                  <div className="text-sm text-muted-foreground leading-relaxed">{d}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* BIG CTA */}
      <section className="border-b border-border">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-24 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <div className="overline mb-4">/ 04 Begin</div>
            <h2 className="font-display font-black text-5xl lg:text-6xl tracking-tighter leading-[0.95]">
              Your next process audit <br />shouldn't take a week.
            </h2>
            <p className="mt-6 text-muted-foreground max-w-xl">
              Free to start. Sign in with Google. First analysis takes under 5 minutes.
            </p>
          </div>
          <div className="lg:col-span-5 lg:border-l lg:border-ink lg:pl-10">
            <button
              onClick={handleStart}
              className="w-full bg-klein text-white h-16 text-lg font-medium hover:bg-kleinHover transition-colors inline-flex items-center justify-between px-6"
              data-testid="footer-cta-btn"
            >
              Start free analysis
              <ArrowRight className="w-5 h-5" />
            </button>
            <a
              href="https://calendly.com/kevinnwisener/30min"
              target="_blank"
              rel="noreferrer"
              className="mt-3 w-full border border-ink h-12 text-sm font-medium hover:bg-ink hover:text-white transition-colors inline-flex items-center justify-center gap-2"
              data-testid="footer-book-call-btn"
            >
              <Calendar className="w-4 h-4" />
              Or book a 30-min call
            </a>
            <div className="mt-4 text-xs text-muted-foreground font-mono">
              No credit card · No sign-up needed to try · Sign in to save
            </div>
          </div>
        </div>
      </section>

      <footer className="py-10">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10 flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground font-mono">
          <div>© 2026 Fynix Systems · Value Stream AI Mapper</div>
          <div className="flex items-center gap-6">
            <span>Built with Claude 4.5</span>
            <span>Live research via Tavily</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
