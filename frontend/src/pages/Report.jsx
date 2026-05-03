import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, API, fmtUSD, fmtNum, getToken } from "@/lib/api";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from "recharts";
import { ArrowLeft, Printer } from "lucide-react";
import { toast } from "sonner";

const CHART_TICK = { fontSize: 11 };

export default function Report() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const downloadPdf = async () => {
    setDownloading(true);
    try {
      const token = getToken();
      const res = await fetch(`${API}/projects/${id}/report.pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`PDF request failed: ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project?.name || "report"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("pdf download failed", e);
      toast.error("PDF download failed");
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get(`/projects/${id}/report`);
        if (!cancelled) setProject(data);
      } catch (err) {
        console.error("report load failed", err);
        toast.error("Report load failed");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!project)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-4 h-4 border-2 border-klein border-t-transparent animate-spin" />
      </div>
    );

  const roi = project.roi_result;
  const s = roi?.scenarios?.expected;
  const recs = project.recommendations || [];

  const compareData = ["conservative", "expected", "aggressive"].map((k) => ({
    name: k.charAt(0).toUpperCase() + k.slice(1),
    ROI: roi.scenarios[k].roi_percent,
    Savings: roi.scenarios[k].annual_savings_usd,
  }));
  const costTrend = Array.from({ length: 12 }, (_, i) => ({
    month: `M${i + 1}`,
    Current: roi.current_state.monthly_labor_cost_usd,
    Future: s.monthly_cost_future_usd,
  }));

  return (
    <div className="min-h-screen bg-white" data-testid="report-page">
      {/* top bar (hidden on print) */}
      <div className="no-print border-b border-border sticky top-0 bg-white/90 backdrop-blur z-30">
        <div className="max-w-[1000px] mx-auto px-6 lg:px-10 h-14 flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 text-sm hover:text-klein"
            data-testid="report-back"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <button
            onClick={downloadPdf}
            disabled={downloading}
            className="inline-flex items-center gap-2 bg-klein text-white h-10 px-4 text-sm font-medium hover:bg-kleinHover disabled:opacity-60"
            data-testid="report-download-pdf"
          >
            <Printer className="w-4 h-4" />
            {downloading ? "Generating…" : "Download PDF"}
          </button>
        </div>
      </div>

      <article className="max-w-[1000px] mx-auto px-6 lg:px-12 py-14">
        {/* Cover */}
        <header className="border-b-2 border-ink pb-8 mb-12">
          <div className="overline mb-3">Executive AI Implementation Report</div>
          <h1 className="font-display font-black text-5xl md:text-6xl tracking-tighter leading-[0.95] mb-4">
            {project.name}
          </h1>
          <div className="flex flex-wrap gap-6 text-sm font-mono text-muted-foreground">
            <span>Industry · {project.industry}</span>
            <span>Generated · {new Date().toLocaleDateString()}</span>
            <span>Project ID · {project.project_id}</span>
          </div>
        </header>

        {/* Workflow analyzed */}
        <section className="mb-12">
          <div className="overline mb-2">Workflow analyzed</div>
          <p className="text-base leading-relaxed">{project.workflow_description}</p>
        </section>

        {/* Problems + pain summary */}
        <section className="mb-12 grid md:grid-cols-2 gap-8">
          <div>
            <div className="overline mb-3">Problems identified</div>
            <ul className="space-y-2 text-sm">
              {(project.problems || []).map((p, i) => (
                <li key={`prob-${i}-${p.slice(0, 20)}`} className="border-l-2 border-scarlet pl-3">{p}</li>
              ))}
            </ul>
          </div>
          <div>
            <div className="overline mb-3">Root causes</div>
            <ul className="space-y-2 text-sm">
              {(project.root_causes || []).map((p, i) => (
                <li key={`rc-${i}-${p.slice(0, 20)}`} className="border-l-2 border-klein pl-3">{p}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* ROI KPI band */}
        {s && (
          <section className="mb-12">
            <div className="overline mb-3">Projected ROI — expected scenario</div>
            <div className="grid grid-cols-2 md:grid-cols-4 border-t border-l border-ink">
              <Kpi label="Annual savings" value={fmtUSD(s.annual_savings_usd)} accent />
              <Kpi label="ROI" value={`${Math.round(s.roi_percent)}%`} />
              <Kpi
                label="Payback"
                value={s.payback_period_months != null ? `${fmtNum(s.payback_period_months)} mo` : "—"}
              />
              <Kpi label="Hours saved / wk" value={fmtNum(s.hours_saved_per_week)} />
              <Kpi label="Monthly savings" value={fmtUSD(s.labor_savings_per_month_usd)} />
              <Kpi label="Annual software" value={fmtUSD(s.annual_software_cost_usd)} />
              <Kpi label="Amortized setup" value={fmtUSD(s.annualized_setup_cost_usd)} />
              <Kpi label="Net benefit" value={fmtUSD(s.net_annual_benefit_usd)} />
            </div>
          </section>
        )}

        {/* Charts */}
        {roi && (
          <section className="mb-12 grid md:grid-cols-2 gap-8">
            <div className="border border-border p-5">
              <div className="overline mb-3">ROI by scenario</div>
              <div className="h-60">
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
            <div className="border border-border p-5">
              <div className="overline mb-3">Monthly cost — current vs future</div>
              <div className="h-60">
                <ResponsiveContainer>
                  <LineChart data={costTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="month" tick={CHART_TICK} />
                    <YAxis tick={CHART_TICK} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="Current" stroke="#FF3B30" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="Future" stroke="#002FA7" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>
        )}

        {/* Recommendations table */}
        <section className="mb-12">
          <div className="overline mb-3">Recommended AI stack</div>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-t-2 border-b-2 border-ink text-left">
                <th className="py-3 pr-4 font-display font-bold">Problem</th>
                <th className="py-3 pr-4 font-display font-bold">Approach</th>
                <th className="py-3 pr-4 font-display font-bold">Tools</th>
                <th className="py-3 pr-4 font-display font-bold">Fit</th>
                <th className="py-3 pr-4 font-display font-bold">Tier</th>
                <th className="py-3 font-display font-bold">Weeks</th>
              </tr>
            </thead>
            <tbody>
              {recs.map((r) => (
                <tr key={r.id} className="border-b border-border align-top">
                  <td className="py-3 pr-4 max-w-[200px]">{r.problem_ref}</td>
                  <td className="py-3 pr-4 capitalize">{r.implementation_type}</td>
                  <td className="py-3 pr-4">
                    {(r.tools || []).map((t) => t.name).join(", ")}
                  </td>
                  <td className="py-3 pr-4 font-mono">{r.fit_score ?? "—"}</td>
                  <td className="py-3 pr-4 capitalize">{r.tier?.replace("_", " ")}</td>
                  <td className="py-3 font-mono">
                    {r.speed_to_implement_weeks?.[0]}–{r.speed_to_implement_weeks?.[1]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* 30-60-90 */}
        {project.rollout_plan && (
          <section className="mb-12">
            <div className="overline mb-3">30-60-90 day rollout</div>
            <div className="grid md:grid-cols-3 border border-ink">
              {[
                ["Day 30", project.rollout_plan.day_30],
                ["Day 60", project.rollout_plan.day_60],
                ["Day 90", project.rollout_plan.day_90],
              ].map(([t, arr]) => (
                <div key={t} className="p-5 border-r last:border-r-0 border-ink">
                  <div className="font-display font-bold text-lg tracking-tight mb-3">{t}</div>
                  <ul className="text-sm space-y-2">
                    {(arr || []).map((x, i) => (
                      <li key={`${t}-${i}-${x.slice(0, 16)}`}>— {x}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Risks + assumptions */}
        <section className="mb-12 grid md:grid-cols-2 gap-8">
          <div>
            <div className="overline text-scarlet mb-3">Risks</div>
            <ul className="space-y-2 text-sm">
              {(project.risks || []).map((r, i) => (
                <li key={`risk-${i}-${r.slice(0, 20)}`}>— {r}</li>
              ))}
            </ul>
          </div>
          <div>
            <div className="overline mb-3">Assumptions</div>
            <ul className="space-y-2 text-sm">
              {(project.assumptions || []).map((r, i) => (
                <li key={`assum-${i}-${r.slice(0, 20)}`}>— {r}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Final */}
        {project.final_recommendation && (
          <section className="bg-klein text-white p-8 mb-10">
            <div className="overline text-white/80 mb-3">Final recommendation</div>
            <p className="text-xl font-display font-medium leading-relaxed">
              {project.final_recommendation}
            </p>
          </section>
        )}

        <footer className="border-t border-border pt-5 text-xs font-mono text-muted-foreground flex items-center justify-between">
          <span>Fynix Systems · Value Stream AI Mapper · {new Date().toLocaleDateString()}</span>
          <span>Generated with Claude 4.5 + live web research</span>
        </footer>
      </article>
    </div>
  );
}

function Kpi({ label, value, accent = false }) {
  return (
    <div
      className={`border-r border-b border-ink p-5 ${accent ? "bg-klein text-white" : "bg-white"}`}
    >
      <div className={`overline ${accent ? "text-white/80" : ""}`}>{label}</div>
      <div className="font-display font-black text-2xl tracking-tighter mt-1 leading-none">
        {value}
      </div>
    </div>
  );
}
