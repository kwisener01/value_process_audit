import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import TopNav from "@/components/TopNav";
import { API, api, publicApi, fmtUSD, fmtNum } from "@/lib/api";
import RecommendationCard from "@/components/RecommendationCard";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Plus,
  X,
  CheckCircle2,
  LogIn,
  Save,
  Download,
  Mail,
} from "lucide-react";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

const INDUSTRIES = [
  "General",
  "Real Estate",
  "Healthcare Admin",
  "Law Firm",
  "Agency / Consulting",
  "Home Services",
  "Recruiting / HR",
  "Ecommerce",
  "SaaS",
  "Finance / Accounting",
  "Manufacturing",
  "Logistics",
];

const STEPS = [
  { n: "01", label: "Workflow" },
  { n: "02", label: "Problems" },
  { n: "03", label: "Baseline" },
  { n: "04", label: "Results" },
];

const CHART_TICK = { fontSize: 12 };

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function Diagnose() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [tools, setTools] = useState(null);
  const [toolsLoading, setToolsLoading] = useState(false);
  const [lead, setLead] = useState({ email: "", name: "", company: "" });
  const [leadCaptured, setLeadCaptured] = useState(false);
  const [leadSubmitting, setLeadSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    industry: "General",
    workflow_description: "",
    problems: [""],
    baseline: {
      hours_per_week: 20,
      employees_involved: 3,
      hourly_cost_usd: 50,
      current_software_stack: "",
      process_volume_per_month: 200,
      error_rate_percent: 5,
      revenue_impact_usd_monthly: 0,
    },
  });

  const updateProblem = (i, v) => {
    const arr = [...form.problems];
    arr[i] = v;
    setForm({ ...form, problems: arr });
  };
  const addProblem = () => setForm({ ...form, problems: [...form.problems, ""] });
  const removeProblem = (i) => {
    const arr = form.problems.filter((_, idx) => idx !== i);
    setForm({ ...form, problems: arr.length ? arr : [""] });
  };

  const canNext = () => {
    if (step === 0) return form.workflow_description.trim().length > 10;
    if (step === 1) return form.problems.some((p) => p.trim().length > 3);
    if (step === 2) return Number(form.baseline.hours_per_week) > 0;
    return true;
  };

  const handleRun = async () => {
    setLoading(true);
    try {
      const cleaned = {
        ...form,
        name: form.name || "Quick diagnostic",
        problems: form.problems.map((p) => p.trim()).filter(Boolean),
      };
      const { data } = await publicApi.post("/public/diagnose", cleaned);
      setResult(data);
      setStep(3);
      // Kick off tool discovery in parallel — non-blocking.
      setToolsLoading(true);
      publicApi
        .post("/public/discover-tools", cleaned)
        .then((r) => setTools(r.data))
        .catch((err) => console.warn("tool discovery failed", err?.response?.status))
        .finally(() => setToolsLoading(false));
    } catch (e) {
      console.error("diagnose failed", e);
      const status = e?.response?.status;
      const detail = e?.response?.data?.detail;
      let msg;
      if (detail) msg = detail;
      else if (status === 502 || status === 504) msg = "Our AI model timed out. Please try again — shorter inputs help.";
      else if (e?.code === "ECONNABORTED") msg = "Request took too long. Please retry.";
      else msg = "Analysis failed. Please retry in a moment.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSignIn = () => {
    const redirectUrl = window.location.origin + "/dashboard";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const handleCaptureAndDownload = async (e) => {
    e?.preventDefault?.();
    const email = lead.email.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Please enter a valid email address.");
      return;
    }
    setLeadSubmitting(true);
    try {
      const payload = {
        email,
        name: lead.name.trim(),
        company: lead.company.trim(),
        diagnostic: {
          input: result?.input,
          analysis: result?.analysis,
          roi: result?.roi,
          tools: tools || undefined,
        },
      };
      const { data } = await publicApi.post("/public/leads", payload);
      setLeadCaptured(true);
      toast.success("Report unlocked — downloading…");
      // Trigger PDF download
      const res = await fetch(`${API}/public/leads/${data.lead_id}/report.pdf`);
      if (!res.ok) throw new Error(`PDF request failed: ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${result?.input?.name || "diagnostic"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("lead capture failed", err);
      toast.error(err?.response?.data?.detail || "Couldn't generate the report. Please retry.");
    } finally {
      setLeadSubmitting(false);
    }
  };

  const s = result?.roi?.scenarios?.expected;
  const compareData = result
    ? ["conservative", "expected", "aggressive"].map((k) => ({
        name: k.charAt(0).toUpperCase() + k.slice(1),
        ROI: result.roi.scenarios[k].roi_percent,
      }))
    : [];

  return (
    <div className="min-h-screen bg-white" data-testid="diagnose-page">
      <TopNav />
      <main className="max-w-[1100px] mx-auto px-6 lg:px-10 py-12">
        <button
          onClick={() => navigate("/")}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-ink mb-6"
          data-testid="diagnose-back"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="overline mb-3">/ Free diagnostic · no sign-up</div>
        <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter mb-3">
          Map your workflow.
        </h1>
        <p className="text-muted-foreground max-w-2xl mb-10">
          Three minutes. Get AI tool recommendations and projected ROI. Sign in
          afterward to save it, refresh tools, or generate the executive report.
        </p>

        <div className="grid grid-cols-4 border-y border-ink mb-12">
          {STEPS.map((sx, i) => (
            <div
              key={sx.n}
              className={`border-r last:border-r-0 border-border px-4 py-5 ${i === step ? "bg-klein text-white" : ""}`}
              data-testid={`diagnose-step-${i}`}
            >
              <div className="font-mono text-xs opacity-70">{sx.n}</div>
              <div className="font-display font-bold mt-1 text-lg tracking-tight leading-none">
                {sx.label}
              </div>
            </div>
          ))}
        </div>

        {step === 0 && (
          <div className="space-y-6" data-testid="diagnose-step-workflow">
            <div className="grid md:grid-cols-3 gap-6">
              <div className="md:col-span-1">
                <label className="overline block mb-2">Industry</label>
                <select
                  value={form.industry}
                  onChange={(e) => setForm({ ...form, industry: e.target.value })}
                  className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                  data-testid="diagnose-industry"
                >
                  {INDUSTRIES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="overline block mb-2">
                  Describe the workflow / value stream
                </label>
                <textarea
                  value={form.workflow_description}
                  onChange={(e) =>
                    setForm({ ...form, workflow_description: e.target.value })
                  }
                  rows={6}
                  placeholder="e.g. Inbound leads come in from website forms and Meta ads into a shared inbox. A rep reviews, copies into Salesforce, sends a first email, books a demo via Calendly..."
                  className="w-full px-4 py-3 border border-border focus:border-klein text-base bg-white leading-relaxed"
                  data-testid="diagnose-workflow"
                />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4" data-testid="diagnose-step-problems">
            <p className="text-muted-foreground max-w-2xl">
              List the specific bottlenecks or pain points. Be concrete.
            </p>
            {form.problems.map((p, i) => (
              // eslint-disable-next-line react/no-array-index-key -- input slots are positional
              <div key={`diagnose-problem-slot-${i}`} className="flex items-start gap-3">
                <div className="font-mono text-xs text-muted-foreground pt-4 w-8">
                  {String(i + 1).padStart(2, "0")}
                </div>
                <input
                  value={p}
                  onChange={(e) => updateProblem(i, e.target.value)}
                  placeholder="e.g. Leads wait 4+ hours for first reply"
                  className="flex-1 h-12 px-4 border border-border focus:border-klein text-base bg-white"
                  data-testid={`diagnose-problem-${i}`}
                />
                {form.problems.length > 1 && (
                  <button
                    onClick={() => removeProblem(i)}
                    className="w-12 h-12 flex items-center justify-center border border-border hover:bg-paper"
                    data-testid={`diagnose-remove-${i}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
            <button
              onClick={addProblem}
              className="inline-flex items-center gap-2 border border-ink px-4 h-10 text-sm hover:bg-ink hover:text-white transition-colors"
              data-testid="diagnose-add-problem"
            >
              <Plus className="w-4 h-4" /> Add problem
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="grid md:grid-cols-2 gap-6" data-testid="diagnose-step-baseline">
            {[
              ["hours_per_week", "Hours / week on this workflow"],
              ["employees_involved", "Employees involved"],
              ["hourly_cost_usd", "Average hourly cost (USD)"],
              ["process_volume_per_month", "Process volume / month"],
              ["error_rate_percent", "Error / rework rate (%)"],
              ["revenue_impact_usd_monthly", "Revenue impact / month (USD, optional)"],
            ].map(([k, label]) => (
              <div key={k}>
                <label className="overline block mb-2">{label}</label>
                <input
                  type="number"
                  value={form.baseline[k]}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      baseline: { ...form.baseline, [k]: e.target.value },
                    })
                  }
                  className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                  data-testid={`diagnose-baseline-${k}`}
                />
              </div>
            ))}
            <div className="md:col-span-2">
              <label className="overline block mb-2">Current software stack</label>
              <input
                value={form.baseline.current_software_stack}
                onChange={(e) =>
                  setForm({
                    ...form,
                    baseline: {
                      ...form.baseline,
                      current_software_stack: e.target.value,
                    },
                  })
                }
                placeholder="e.g. Salesforce, Gmail, Calendly, Zapier, Notion"
                className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                data-testid="diagnose-stack"
              />
            </div>
            <div className="md:col-span-2 mt-4">
              <button
                onClick={handleRun}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-3 bg-klein text-white h-14 px-8 text-base font-medium hover:bg-kleinHover transition-colors disabled:opacity-60"
                data-testid="diagnose-run-btn"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent animate-spin" />
                    Analyzing… (10–25s)
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Run free analysis
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {step === 3 && result && (
          <div className="space-y-12" data-testid="diagnose-results">
            {/* KPIs */}
            {s && (
              <section>
                <div className="overline mb-3">Projected ROI — expected scenario</div>
                <div className="grid grid-cols-2 md:grid-cols-4 border-t border-l border-ink">
                  <Kpi label="Annual savings" value={fmtUSD(s.annual_savings_usd)} accent />
                  <Kpi label="ROI" value={`${Math.round(s.roi_percent)}%`} />
                  <Kpi
                    label="Payback"
                    value={s.payback_period_months != null ? `${fmtNum(s.payback_period_months)} mo` : "—"}
                  />
                  <Kpi label="Hours saved / wk" value={fmtNum(s.hours_saved_per_week)} />
                </div>
              </section>
            )}

            {/* Scenario chart */}
            <section className="grid md:grid-cols-2 gap-8">
              <div className="border border-border p-6">
                <div className="overline mb-4">ROI by scenario</div>
                <div className="h-56">
                  <ResponsiveContainer>
                    <BarChart data={compareData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="name" tick={CHART_TICK} />
                      <YAxis tick={CHART_TICK} />
                      <Tooltip />
                      <Bar dataKey="ROI" fill="#002FA7" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="border border-border p-6">
                <div className="overline mb-4">Root causes identified</div>
                <ul className="space-y-2 text-sm">
                  {(result.analysis.root_causes || []).map((r, i) => (
                    <li key={`drc-${i}-${r.slice(0, 20)}`} className="border-l-2 border-klein pl-3 py-1">
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            {/* Recommendations */}
            <section>
              <h2 className="font-display font-bold text-2xl tracking-tight mb-5 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-klein" />
                Recommended AI stack ({(result.analysis.recommendations || []).length})
              </h2>
              <div className="grid md:grid-cols-2 gap-6">
              {(result.analysis.recommendations || []).map((r) => (
                  <RecommendationCard rec={r} key={r.id} />
                ))}
              </div>
            </section>

            {/* Latest tools — Tavily live research */}
            <section>
              <h2 className="font-display font-bold text-2xl tracking-tight mb-5 flex items-center gap-2">
                Latest tools
                {toolsLoading && (
                  <span className="text-sm font-mono text-muted-foreground">
                    fetching live results…
                  </span>
                )}
              </h2>
              {toolsLoading && !tools && (
                <div className="border border-border p-6 text-center text-sm text-muted-foreground" data-testid="diagnose-tools-loading">
                  Searching the web for the most relevant AI tools…
                </div>
              )}
              {tools && tools.tools?.length > 0 && (
                <>
                  <div className="grid md:grid-cols-2 gap-4">
                    {tools.tools.map((t, i) => (
                      <a
                        href={t.url}
                        target="_blank"
                        rel="noreferrer"
                        key={t.url || `diagnose-tool-${i}-${t.name}`}
                        className="border border-border bg-white p-5 hover-hard block"
                        data-testid={`diagnose-tool-${i}`}
                      >
                        <div className="overline">{t.category}</div>
                        <div className="font-display font-bold text-lg tracking-tight mt-1">
                          {t.name}
                        </div>
                        <div className="text-xs text-muted-foreground font-mono mb-3">{t.vendor}</div>
                        <p className="text-sm text-muted-foreground leading-relaxed">{t.one_liner}</p>
                        <div className="mt-3 pt-3 border-t border-border text-xs space-y-1">
                          <div><span className="overline w-14 inline-block">Fit</span> {t.why_relevant}</div>
                          <div><span className="overline w-14 inline-block">Pricing</span> {t.pricing_note}</div>
                        </div>
                      </a>
                    ))}
                  </div>
                  {tools.citations?.length > 0 && (
                    <div className="mt-6 border-t border-border pt-3 text-xs">
                      <div className="overline mb-2">Sources</div>
                      <div className="flex flex-wrap gap-3">
                        {tools.citations.map((c, i) => (
                          <a
                            key={c || `diagnose-cite-${i}`}
                            href={c}
                            target="_blank"
                            rel="noreferrer"
                            className="text-klein hover:underline font-mono truncate max-w-xs"
                          >
                            [{i + 1}] {c}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* 30-60-90 */}
            {result.analysis.rollout_plan && (
              <section>
                <h2 className="font-display font-bold text-2xl tracking-tight mb-5">
                  30-60-90 day rollout
                </h2>
                <div className="grid md:grid-cols-3 gap-px bg-border border border-border">
                  {[
                    ["Day 30", result.analysis.rollout_plan.day_30, "bg-green-50"],
                    ["Day 60", result.analysis.rollout_plan.day_60, "bg-amber-50"],
                    ["Day 90", result.analysis.rollout_plan.day_90, "bg-klein/5"],
                  ].map(([title, items, bg]) => (
                    <div key={title} className="p-7 bg-white">
                      <div className={`inline-block ${bg} px-3 py-1 overline mb-5`}>
                        {title}
                      </div>
                      <ul className="space-y-2 text-sm">
                        {(items || []).map((x, i) => (
                          <li key={`${title}-${i}-${x.slice(0, 16)}`} className="flex gap-2">
                            <span className="font-mono text-muted-foreground shrink-0 w-5">
                              {String(i + 1).padStart(2, "0")}
                            </span>
                            <span className="leading-relaxed">{x}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Final + Save CTA */}
            {result.analysis.final_recommendation && (
              <section className="bg-klein text-white p-10">
                <div className="overline text-white/80 mb-3">Final recommendation</div>
                <p className="text-xl font-display font-medium leading-relaxed mb-8">
                  {result.analysis.final_recommendation}
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    onClick={handleSignIn}
                    className="inline-flex items-center gap-2 bg-white text-klein h-12 px-6 text-sm font-medium hover:bg-paper transition-colors"
                    data-testid="diagnose-save-btn"
                  >
                    <Save className="w-4 h-4" />
                    Sign in to save & generate full report
                  </button>
                  <button
                    onClick={() => {
                      setResult(null);
                      setStep(0);
                    }}
                    className="inline-flex items-center gap-2 border border-white/40 h-12 px-6 text-sm font-medium hover:bg-white/10"
                    data-testid="diagnose-restart-btn"
                  >
                    Run another diagnostic
                  </button>
                </div>
              </section>
            )}

            {/* Email-gated PDF download */}
            <section className="border-2 border-ink p-8" data-testid="diagnose-lead-capture">
              <div className="grid md:grid-cols-5 gap-8 items-start">
                <div className="md:col-span-2">
                  <div className="overline mb-3">Download the full report</div>
                  <h2 className="font-display font-black text-3xl tracking-tighter leading-tight mb-3">
                    Get the executive PDF.
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Boardroom-ready. Full rec table, KPI grid, 30-60-90 rollout, and charts.
                    Drop your email and we'll unlock the download.
                  </p>
                </div>
                {leadCaptured ? (
                  <div className="md:col-span-3 border border-klein p-6 bg-klein/5">
                    <div className="flex items-center gap-3 mb-3">
                      <CheckCircle2 className="w-5 h-5 text-klein" />
                      <span className="font-display font-bold text-lg">Report unlocked</span>
                    </div>
                    <p className="text-sm text-muted-foreground mb-5">
                      Your PDF just downloaded. If it didn't, click below to re-download.
                    </p>
                    <button
                      onClick={handleCaptureAndDownload}
                      disabled={leadSubmitting}
                      className="inline-flex items-center gap-2 bg-ink text-white h-11 px-5 text-sm font-medium hover:bg-klein disabled:opacity-60"
                      data-testid="diagnose-redownload-btn"
                    >
                      <Download className="w-4 h-4" />
                      {leadSubmitting ? "Generating…" : "Re-download PDF"}
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleCaptureAndDownload}
                    className="md:col-span-3 space-y-4"
                    data-testid="diagnose-lead-form"
                  >
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label className="overline block mb-2">Work email</label>
                        <input
                          type="email"
                          required
                          value={lead.email}
                          onChange={(e) => setLead({ ...lead, email: e.target.value })}
                          placeholder="you@company.com"
                          className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                          data-testid="diagnose-lead-email"
                        />
                      </div>
                      <div>
                        <label className="overline block mb-2">Name (optional)</label>
                        <input
                          type="text"
                          value={lead.name}
                          onChange={(e) => setLead({ ...lead, name: e.target.value })}
                          className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                          data-testid="diagnose-lead-name"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="overline block mb-2">Company (optional)</label>
                      <input
                        type="text"
                        value={lead.company}
                        onChange={(e) => setLead({ ...lead, company: e.target.value })}
                        className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                        data-testid="diagnose-lead-company"
                      />
                    </div>
                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={leadSubmitting}
                        className="inline-flex items-center gap-2 bg-klein text-white h-12 px-6 text-sm font-medium hover:bg-kleinHover transition-colors disabled:opacity-60"
                        data-testid="diagnose-lead-submit"
                      >
                        {leadSubmitting ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent animate-spin" />
                            Generating…
                          </>
                        ) : (
                          <>
                            <Download className="w-4 h-4" />
                            Unlock PDF report
                          </>
                        )}
                      </button>
                      <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <Mail className="w-3 h-3" />
                        We won't spam. One-time lead capture.
                      </div>
                    </div>
                  </form>
                )}
              </div>
            </section>

            {/* What you unlock */}
            <section className="border border-border p-8">
              <div className="overline mb-4">Sign in to unlock</div>
              <div className="grid md:grid-cols-2 gap-4 text-sm">
                {[
                  "Save unlimited diagnostics",
                  "Live web tool discovery (Tavily)",
                  "Editable ROI assumptions with live recompute",
                  "Boardroom-ready exportable report",
                ].map((x) => (
                  <div key={x} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-klein" />
                    {x}
                  </div>
                ))}
              </div>
              <button
                onClick={handleSignIn}
                className="mt-6 inline-flex items-center gap-2 bg-ink text-white h-11 px-5 text-sm font-medium hover:bg-klein"
                data-testid="diagnose-bottom-signin"
              >
                <LogIn className="w-4 h-4" /> Sign in with Google
              </button>
            </section>
          </div>
        )}

        {/* NAV */}
        {step < 2 && (
          <div className="mt-12 flex items-center justify-between border-t border-border pt-6">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="inline-flex items-center gap-2 px-5 h-11 border border-ink text-sm font-medium hover:bg-ink hover:text-white transition-colors disabled:opacity-40 disabled:pointer-events-none"
              data-testid="diagnose-prev"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              onClick={() => setStep((s) => Math.min(3, s + 1))}
              disabled={!canNext()}
              className="inline-flex items-center gap-2 bg-ink text-white px-6 h-11 text-sm font-medium hover:bg-klein transition-colors disabled:opacity-40 disabled:pointer-events-none"
              data-testid="diagnose-next"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

function Kpi({ label, value, accent = false }) {
  return (
    <div
      className={`border-r border-b border-ink p-6 ${accent ? "bg-klein text-white" : "bg-white"}`}
    >
      <div className={`overline ${accent ? "text-white/80" : ""}`}>{label}</div>
      <div className="font-display font-black text-3xl tracking-tighter mt-2 leading-none">
        {value}
      </div>
    </div>
  );
}
