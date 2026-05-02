import { useState } from "react";
import { useNavigate } from "react-router-dom";
import TopNav from "@/components/TopNav";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Sparkles, Plus, X } from "lucide-react";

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
  { n: "03", label: "Baseline metrics" },
  { n: "04", label: "Analyze" },
];

export default function NewAnalysis() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);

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
    if (step === 0) return form.name.trim() && form.workflow_description.trim().length > 10;
    if (step === 1) return form.problems.some((p) => p.trim().length > 3);
    if (step === 2) return Number(form.baseline.hours_per_week) > 0;
    return true;
  };

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      const cleaned = {
        ...form,
        problems: form.problems.map((p) => p.trim()).filter(Boolean),
      };
      const { data: proj } = await api.post("/projects", cleaned);
      toast.info("Running AI analysis…");
      await api.post(`/projects/${proj.project_id}/analyze`);
      // kick off tool discovery asynchronously (non-blocking)
      api.post(`/projects/${proj.project_id}/discover-tools`).catch(() => {});
      await api.post(`/projects/${proj.project_id}/roi`, { assumptions: {} });
      toast.success("Analysis complete");
      navigate(`/project/${proj.project_id}`);
    } catch (e) {
      console.error(e);
      if (e?.isPlanLimit) {
        toast.error(e.planLimitDetail);
        setTimeout(() => navigate("/pricing"), 1200);
      } else {
        toast.error(e?.response?.data?.detail || "Analysis failed");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white" data-testid="new-analysis-page">
      <TopNav />
      <main className="max-w-[1100px] mx-auto px-6 lg:px-10 py-12">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-ink mb-6"
          data-testid="back-btn"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="overline mb-3">/ New analysis</div>
        <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter mb-10">
          Describe the workflow.
        </h1>

        {/* Stepper */}
        <div className="grid grid-cols-4 border-y border-ink mb-12">
          {STEPS.map((s, i) => (
            <div
              key={s.n}
              className={`border-r last:border-r-0 border-border px-4 py-5 ${i === step ? "bg-klein text-white" : ""}`}
              data-testid={`step-indicator-${i}`}
            >
              <div className="font-mono text-xs opacity-70">{s.n}</div>
              <div className="font-display font-bold mt-1 text-lg tracking-tight leading-none">
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {/* STEP CONTENT */}
        {step === 0 && (
          <div className="space-y-6" data-testid="step-workflow">
            <div>
              <label className="overline block mb-2">Project name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Inbound lead follow-up audit"
                className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                data-testid="input-project-name"
              />
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="md:col-span-1">
                <label className="overline block mb-2">Industry</label>
                <select
                  value={form.industry}
                  onChange={(e) => setForm({ ...form, industry: e.target.value })}
                  className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                  data-testid="select-industry"
                >
                  {INDUSTRIES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="overline block mb-2">
                  Workflow / value stream description
                </label>
                <textarea
                  value={form.workflow_description}
                  onChange={(e) =>
                    setForm({ ...form, workflow_description: e.target.value })
                  }
                  rows={6}
                  placeholder="Describe the process end-to-end. e.g. Leads come in from website forms and Meta ads into a shared inbox. A rep reviews, copies into Salesforce, sends a first email, books a demo via Calendly, then updates CRM after the call..."
                  className="w-full px-4 py-3 border border-border focus:border-klein text-base bg-white leading-relaxed"
                  data-testid="textarea-workflow"
                />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4" data-testid="step-problems">
            <p className="text-muted-foreground max-w-2xl">
              List the specific bottlenecks, inefficiencies, or pain points. Be concrete.
            </p>
            {form.problems.map((p, i) => (
              // eslint-disable-next-line react/no-array-index-key -- input slots are positional
              <div key={`problem-slot-${i}`} className="flex items-start gap-3">
                <div className="font-mono text-xs text-muted-foreground pt-4 w-8">
                  {String(i + 1).padStart(2, "0")}
                </div>
                <input
                  value={p}
                  onChange={(e) => updateProblem(i, e.target.value)}
                  placeholder="e.g. Leads wait 4+ hours for first reply"
                  className="flex-1 h-12 px-4 border border-border focus:border-klein text-base bg-white"
                  data-testid={`input-problem-${i}`}
                />
                {form.problems.length > 1 && (
                  <button
                    onClick={() => removeProblem(i)}
                    className="w-12 h-12 flex items-center justify-center border border-border hover:bg-paper"
                    data-testid={`remove-problem-${i}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
            <button
              onClick={addProblem}
              className="inline-flex items-center gap-2 border border-ink px-4 h-10 text-sm hover:bg-ink hover:text-white transition-colors"
              data-testid="add-problem-btn"
            >
              <Plus className="w-4 h-4" /> Add problem
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="grid md:grid-cols-2 gap-6" data-testid="step-baseline">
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
                  data-testid={`input-${k}`}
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
                data-testid="input-software-stack"
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="border border-ink p-10 text-center" data-testid="step-analyze">
            <Sparkles className="w-8 h-8 mx-auto text-klein mb-4" />
            <h3 className="font-display text-3xl font-black tracking-tighter mb-3">
              Ready to analyze
            </h3>
            <p className="text-muted-foreground mb-8 max-w-xl mx-auto">
              Claude 4.5 will diagnose root causes, recommend AI tool stacks,
              generate a 30-60-90 rollout, and compute three-scenario ROI.
              Live tool discovery runs in parallel.
            </p>
            <button
              onClick={handleAnalyze}
              disabled={loading}
              className="inline-flex items-center gap-3 bg-klein text-white h-14 px-8 text-base font-medium hover:bg-kleinHover transition-colors disabled:opacity-60"
              data-testid="run-analysis-btn"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent animate-spin" />
                  Analyzing…
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Run AI analysis
                </>
              )}
            </button>
          </div>
        )}

        {/* NAV */}
        {step < 3 && (
          <div className="mt-12 flex items-center justify-between border-t border-border pt-6">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="inline-flex items-center gap-2 px-5 h-11 border border-ink text-sm font-medium hover:bg-ink hover:text-white transition-colors disabled:opacity-40 disabled:pointer-events-none"
              data-testid="wizard-prev"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <button
              onClick={() => setStep((s) => Math.min(3, s + 1))}
              disabled={!canNext()}
              className="inline-flex items-center gap-2 bg-ink text-white px-6 h-11 text-sm font-medium hover:bg-klein transition-colors disabled:opacity-40 disabled:pointer-events-none"
              data-testid="wizard-next"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
