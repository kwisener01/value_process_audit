import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import TopNav from "@/components/TopNav";
import { api, fmtUSD } from "@/lib/api";
import RecommendationCard from "@/components/RecommendationCard";
import RoiPanel from "@/components/RoiPanel";
import { toast } from "sonner";
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  RefreshCw,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";

const TABS = [
  { id: "recs", label: "Recommendations" },
  { id: "tools", label: "Latest tools" },
  { id: "roi", label: "ROI" },
  { id: "rollout", label: "Rollout" },
];

export default function Project() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("recs");
  const [refreshing, setRefreshing] = useState(false);
  const [fetchingTools, setFetchingTools] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/projects/${id}`);
      setProject(data);
    } catch (err) {
      console.error("project load failed", err);
      toast.error("Project not found");
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  const reanalyze = async () => {
    setRefreshing(true);
    try {
      await api.post(`/projects/${id}/analyze`);
      toast.success("Re-analyzed");
      await load();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Re-analyze failed");
    } finally {
      setRefreshing(false);
    }
  };

  const discover = async () => {
    setFetchingTools(true);
    try {
      await api.post(`/projects/${id}/discover-tools`);
      toast.success("Tools refreshed");
      await load();
    } catch (e) {
      if (e?.isPlanLimit) {
        toast.error(e.planLimitDetail);
        setTimeout(() => navigate("/pricing"), 1200);
      } else {
        toast.error("Tool discovery failed");
      }
    } finally {
      setFetchingTools(false);
    }
  };

  if (loading || !project) {
    return (
      <div className="min-h-screen bg-white">
        <TopNav />
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-12 animate-pulse">
          <div className="h-4 w-24 bg-paper mb-4" />
          <div className="h-10 w-96 bg-paper mb-8" />
          <div className="h-64 bg-paper" />
        </div>
      </div>
    );
  }

  const recs = project.recommendations || [];
  const quickWins = recs.filter((r) => r.tier === "quick_win");
  const midLevel = recs.filter((r) => r.tier === "mid_level");
  const advanced = recs.filter((r) => r.tier === "advanced");

  const s = project.roi_result?.scenarios?.expected;

  return (
    <div className="min-h-screen bg-white" data-testid="project-page">
      <TopNav />

      <main className="max-w-[1400px] mx-auto px-6 lg:px-10 py-10">
        <button
          onClick={() => navigate("/dashboard")}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-ink mb-6"
          data-testid="back-to-dashboard"
        >
          <ArrowLeft className="w-4 h-4" /> Back to projects
        </button>

        <div className="flex items-start justify-between gap-6 flex-wrap mb-6">
          <div className="flex-1 min-w-0">
            <div className="overline mb-2 flex items-center gap-2">
              <span>{project.industry}</span>
              <span className="w-1 h-1 bg-muted-foreground rounded-full" />
              <span>{project.status === "analyzed" ? "Analyzed" : "Draft"}</span>
            </div>
            <h1 className="font-display font-black text-4xl lg:text-5xl tracking-tighter mb-4">
              {project.name}
            </h1>
            <p className="text-muted-foreground max-w-3xl leading-relaxed">
              {project.workflow_description}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={reanalyze}
              disabled={refreshing}
              className="inline-flex items-center gap-2 border border-ink h-11 px-4 text-sm font-medium hover:bg-ink hover:text-white transition-colors disabled:opacity-60"
              data-testid="reanalyze-btn"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              Re-analyze
            </button>
            <Link
              to={`/report/${project.project_id}`}
              className="inline-flex items-center gap-2 bg-klein text-white h-11 px-5 text-sm font-medium hover:bg-kleinHover transition-colors"
              data-testid="view-report-btn"
            >
              <FileText className="w-4 h-4" />
              View report
            </Link>
          </div>
        </div>

        {/* Problems pills */}
        <div className="flex flex-wrap gap-2 mb-8">
          {(project.problems || []).map((p, i) => (
            <span
              key={`prob-${i}-${p.slice(0, 20)}`}
              className="inline-flex items-center gap-2 border border-border bg-paper px-3 py-1.5 text-sm"
            >
              <Zap className="w-3 h-3 text-scarlet" /> {p}
            </span>
          ))}
        </div>

        {/* Summary strip */}
        {s && (
          <div className="grid grid-cols-2 md:grid-cols-4 border border-ink mb-10">
            <Summary label="Annual savings" value={fmtUSD(s.annual_savings_usd)} accent />
            <Summary label="ROI" value={`${Math.round(s.roi_percent)}%`} />
            <Summary
              label="Payback"
              value={s.payback_period_months != null ? `${s.payback_period_months.toFixed(1)} mo` : "—"}
            />
            <Summary label="Recommendations" value={recs.length} />
          </div>
        )}

        {/* TABS */}
        <div className="border-b border-ink flex items-center gap-0 mb-10 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-6 h-12 text-sm font-medium border-r border-ink ${
                tab === t.id ? "bg-ink text-white" : "bg-white hover:bg-paper"
              }`}
              data-testid={`tab-${t.id}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "recs" && (
          <div className="space-y-10">
            {project.root_causes?.length > 0 && (
              <section>
                <div className="overline mb-3">Root causes identified</div>
                <ul className="grid md:grid-cols-2 gap-2">
                  {project.root_causes.map((r, i) => (
                    <li key={`rc-${i}-${r.slice(0, 20)}`} className="border-l-2 border-klein pl-4 py-2 text-sm">
                      {r}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {[
              ["Quick wins", quickWins, <Sparkles className="w-4 h-4" key="s" />],
              ["Mid-level implementations", midLevel, null],
              ["Strategic transformations", advanced, null],
            ].map(([title, list, icon]) => (
              list.length > 0 && (
                <section key={title}>
                  <div className="flex items-center gap-2 mb-4">
                    {icon}
                    <h2 className="font-display font-bold text-2xl tracking-tight">{title}</h2>
                    <span className="text-sm text-muted-foreground font-mono">({list.length})</span>
                  </div>
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {list.map((r) => (
                      <RecommendationCard rec={r} key={r.id} />
                    ))}
                  </div>
                </section>
              )
            ))}

            {recs.length === 0 && (
              <div className="border border-border p-10 text-center">
                <p className="text-muted-foreground mb-4">No recommendations yet.</p>
                <button
                  onClick={reanalyze}
                  className="inline-flex items-center gap-2 bg-klein text-white h-11 px-5 text-sm font-medium hover:bg-kleinHover"
                  data-testid="empty-analyze-btn"
                >
                  <Sparkles className="w-4 h-4" /> Run analysis
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "tools" && (
          <div>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-display font-bold text-2xl tracking-tight">Latest AI tools</h2>
                {project.latest_tools?.fetched_at && (
                  <div className="text-xs font-mono text-muted-foreground mt-1">
                    Last fetched {new Date(project.latest_tools.fetched_at).toLocaleString()}
                  </div>
                )}
              </div>
              <button
                onClick={discover}
                disabled={fetchingTools}
                className="inline-flex items-center gap-2 border border-ink h-11 px-4 text-sm font-medium hover:bg-ink hover:text-white disabled:opacity-60"
                data-testid="refresh-tools-btn"
              >
                <Search className={`w-4 h-4 ${fetchingTools ? "animate-spin" : ""}`} />
                {project.latest_tools ? "Refresh" : "Discover"}
              </button>
            </div>

            {!project.latest_tools ? (
              <div className="border border-border p-10 text-center text-muted-foreground">
                Click Discover to fetch the latest AI tools via live web research.
              </div>
            ) : (
              <>
                <div className="grid md:grid-cols-2 gap-4">
                  {(project.latest_tools.tools || []).map((t, i) => (
                    <a
                      href={t.url}
                      target="_blank"
                      rel="noreferrer"
                      key={t.url || `tool-${i}-${t.name}`}
                      className="border border-border bg-white p-5 hover-hard block"
                      data-testid={`latest-tool-${i}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="overline">{t.category}</div>
                          <div className="font-display font-bold text-lg tracking-tight mt-1">
                            {t.name}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono">{t.vendor}</div>
                        </div>
                        <ExternalLink className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
                        {t.one_liner}
                      </p>
                      <div className="mt-4 pt-3 border-t border-border text-xs space-y-1">
                        <div className="flex items-start gap-1">
                          <span className="overline w-16 pt-0.5">Fit</span>
                          <span>{t.why_relevant}</span>
                        </div>
                        <div className="flex items-start gap-1">
                          <span className="overline w-16 pt-0.5">Pricing</span>
                          <span>{t.pricing_note}</span>
                        </div>
                        {t.recency_signal && (
                          <div className="flex items-start gap-1">
                            <span className="overline w-16 pt-0.5">Recency</span>
                            <span>{t.recency_signal}</span>
                          </div>
                        )}
                      </div>
                    </a>
                  ))}
                </div>
                {project.latest_tools.citations?.length > 0 && (
                  <div className="mt-8 border-t border-border pt-4">
                    <div className="overline mb-2">Sources</div>
                    <div className="flex flex-wrap gap-3 text-xs">
                      {project.latest_tools.citations.map((c, i) => (
                        <a
                          key={c || `cite-${i}`}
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
          </div>
        )}

        {tab === "roi" && (
          <RoiPanel
            projectId={project.project_id}
            initialRoi={project.roi_result}
            onUpdate={(data) => setProject({ ...project, roi_result: data })}
          />
        )}

        {tab === "rollout" && (
          <div>
            <h2 className="font-display font-bold text-2xl tracking-tight mb-6">
              30-60-90 day rollout
            </h2>
            {!project.rollout_plan ? (
              <div className="border border-border p-10 text-center text-muted-foreground">
                Run analysis to generate rollout.
              </div>
            ) : (
              <div className="grid md:grid-cols-3 gap-px bg-border border border-border">
                {[
                  ["Day 30", project.rollout_plan.day_30, "bg-green-50"],
                  ["Day 60", project.rollout_plan.day_60, "bg-amber-50"],
                  ["Day 90", project.rollout_plan.day_90, "bg-klein/5"],
                ].map(([title, items, bg]) => (
                  <div key={title} className={`p-8 bg-white`}>
                    <div className={`inline-block ${bg} px-3 py-1 overline mb-6`}>
                      {title}
                    </div>
                    <ul className="space-y-3">
                      {(items || []).map((x, i) => (
                        <li key={`${title}-${i}-${x.slice(0, 16)}`} className="flex gap-3 text-sm">
                          <span className="font-mono text-muted-foreground shrink-0 w-6">
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <span className="leading-relaxed">{x}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {project.risks?.length > 0 && (
              <div className="mt-12 grid md:grid-cols-2 gap-8">
                <div className="border border-border p-6">
                  <div className="overline text-scarlet mb-3">Risks</div>
                  <ul className="space-y-2 text-sm">
                    {project.risks.map((r, i) => (
                      <li key={`risk-${i}-${r.slice(0, 20)}`} className="leading-relaxed">— {r}</li>
                    ))}
                  </ul>
                </div>
                <div className="border border-border p-6">
                  <div className="overline mb-3">Assumptions</div>
                  <ul className="space-y-2 text-sm">
                    {(project.assumptions || []).map((r, i) => (
                      <li key={`assum-${i}-${r.slice(0, 20)}`} className="leading-relaxed">— {r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function Summary({ label, value, accent = false }) {
  return (
    <div
      className={`border-r border-ink last:border-r-0 p-5 ${accent ? "bg-klein text-white" : "bg-white"}`}
    >
      <div className={`overline ${accent ? "text-white/80" : ""}`}>{label}</div>
      <div className="font-display font-black text-2xl tracking-tighter mt-1 leading-none">
        {value}
      </div>
    </div>
  );
}
