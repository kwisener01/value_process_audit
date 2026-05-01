import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import TopNav from "@/components/TopNav";
import { api } from "@/lib/api";
import { Plus, ArrowUpRight, Trash2, Sparkles } from "lucide-react";
import { toast } from "sonner";

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/projects");
      setProjects(data);
    } catch (err) {
      console.error("projects load failed", err);
      toast.error("Failed to load projects");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this project?")) return;
    try {
      await api.delete(`/projects/${id}`);
      toast.success("Project deleted");
      load();
    } catch {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="min-h-screen bg-white" data-testid="dashboard-page">
      <TopNav />
      <main className="max-w-[1400px] mx-auto px-6 lg:px-10 py-12">
        <div className="flex items-end justify-between gap-6 mb-10">
          <div>
            <div className="overline mb-3">/ Projects</div>
            <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter">
              Your analyses
            </h1>
          </div>
          <button
            onClick={() => navigate("/new")}
            className="inline-flex items-center gap-2 bg-klein text-white h-12 px-6 text-sm font-medium hover:bg-kleinHover transition-colors"
            data-testid="new-analysis-btn"
          >
            <Plus className="w-4 h-4" />
            New analysis
          </button>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-border border border-border">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-white p-8 h-48 animate-pulse">
                <div className="h-4 w-24 bg-paper mb-4" />
                <div className="h-6 w-full bg-paper mb-3" />
                <div className="h-3 w-3/4 bg-paper" />
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="border border-ink p-16 text-center" data-testid="empty-state">
            <Sparkles className="w-8 h-8 mx-auto text-klein mb-4" />
            <h3 className="font-display text-2xl font-bold tracking-tight mb-2">
              No analyses yet
            </h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Create your first project to map a workflow, identify bottlenecks,
              and get AI tool recommendations with ROI.
            </p>
            <button
              onClick={() => navigate("/new")}
              className="inline-flex items-center gap-2 bg-klein text-white h-12 px-6 text-sm font-medium hover:bg-kleinHover transition-colors"
              data-testid="empty-new-btn"
            >
              <Plus className="w-4 h-4" />
              Start first analysis
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-border border border-border">
            {projects.map((p) => (
              <div
                key={p.project_id}
                className="bg-white p-7 flex flex-col hover:bg-paper transition-colors"
                data-testid={`project-card-${p.project_id}`}
              >
                <div className="flex items-center justify-between mb-4">
                  <span
                    className={`overline ${p.status === "analyzed" ? "text-klein" : "text-muted-foreground"}`}
                  >
                    {p.status === "analyzed" ? "Analyzed" : "Draft"}
                  </span>
                  <button
                    onClick={() => handleDelete(p.project_id)}
                    className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:text-scarlet"
                    title="Delete"
                    data-testid={`delete-${p.project_id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <Link to={`/project/${p.project_id}`} className="flex-1">
                  <h3 className="font-display font-bold text-xl tracking-tight leading-tight mb-2">
                    {p.name}
                  </h3>
                  <div className="text-xs text-muted-foreground font-mono mb-4">
                    {p.industry}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed">
                    {p.workflow_description}
                  </p>
                </Link>
                <div className="mt-6 pt-4 border-t border-border flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    {(p.problems || []).length} problems ·{" "}
                    {(p.recommendations || []).length} recs
                  </span>
                  <Link
                    to={`/project/${p.project_id}`}
                    className="inline-flex items-center gap-1 text-klein hover:text-kleinHover font-medium"
                  >
                    Open <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
