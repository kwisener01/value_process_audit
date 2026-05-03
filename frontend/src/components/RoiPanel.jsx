import { useState } from "react";
import { api, fmtUSD, fmtInt, fmtNum } from "@/lib/api";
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
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";

const CHART_TICK = { fontSize: 12 };

export default function RoiPanel({ projectId, initialRoi, onUpdate }) {
  const [roi, setRoi] = useState(initialRoi);
  const [scenario, setScenario] = useState("expected");
  const [saving, setSaving] = useState(false);

  const initAssumptions = initialRoi?.inputs?.assumptions || {
    monthly_software_cost_usd: 500,
    setup_cost_usd: 5000,
    setup_amortization_months: 12,
    automation_success_rate: 0.75,
    adoption_rate: 0.8,
    percent_workflow_replaced: 0.6,
  };
  const [a, setA] = useState(initAssumptions);

  const recompute = async (next) => {
    setSaving(true);
    try {
      const { data } = await api.post(`/projects/${projectId}/roi`, {
        assumptions: next,
      });
      setRoi(data);
      onUpdate?.(data);
    } catch (e) {
      toast.error("ROI update failed");
    } finally {
      setSaving(false);
    }
  };

  const updateNum = (key, value) => {
    const next = { ...a, [key]: Number(value) };
    setA(next);
    recompute(next);
  };

  if (!roi) {
    return (
      <div className="border border-border p-8 text-center text-muted-foreground" data-testid="roi-empty">
        ROI not computed yet.
      </div>
    );
  }

  const s = roi.scenarios[scenario];
  const compareData = ["conservative", "expected", "aggressive"].map((k) => ({
    name: k.charAt(0).toUpperCase() + k.slice(1),
    ROI: roi.scenarios[k].roi_percent,
    Savings: roi.scenarios[k].annual_savings_usd,
    Payback: roi.scenarios[k].payback_period_months,
  }));

  const costTrend = Array.from({ length: 12 }, (_, i) => ({
    month: `M${i + 1}`,
    current: roi.current_state.monthly_labor_cost_usd,
    future: s.monthly_cost_future_usd,
  }));

  return (
    <div className="space-y-8" data-testid="roi-panel">
      {/* Scenario toggle */}
      <div className="flex items-center gap-4 flex-wrap">
        <span className="overline">Scenario</span>
        <div className="flex border border-ink">
          {["conservative", "expected", "aggressive"].map((k) => (
            <button
              key={k}
              onClick={() => setScenario(k)}
              className={`px-4 h-10 text-sm font-medium border-r last:border-r-0 border-ink ${
                scenario === k ? "bg-klein text-white" : "bg-white hover:bg-paper"
              }`}
              data-testid={`scenario-${k}`}
            >
              {k.charAt(0).toUpperCase() + k.slice(1)}
            </button>
          ))}
        </div>
        {saving && (
          <span className="text-xs text-muted-foreground font-mono flex items-center gap-1">
            <RefreshCw className="w-3 h-3 animate-spin" /> updating
          </span>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 border-t border-l border-ink">
        <Kpi label="Annual savings" value={fmtUSD(s.annual_savings_usd)} accent />
        <Kpi label="ROI" value={`${fmtNum(s.roi_percent)}%`} />
        <Kpi
          label="Payback"
          value={s.payback_period_months != null ? `${fmtNum(s.payback_period_months)} mo` : "—"}
        />
        <Kpi label="Hours saved / wk" value={fmtNum(s.hours_saved_per_week)} />
        <Kpi label="Net annual benefit" value={fmtUSD(s.net_annual_benefit_usd)} />
        <Kpi label="Monthly labor savings" value={fmtUSD(s.labor_savings_per_month_usd)} />
        <Kpi label="Annual software cost" value={fmtUSD(s.annual_software_cost_usd)} />
        <Kpi label="Amortized setup" value={fmtUSD(s.annualized_setup_cost_usd)} />
      </div>

      {/* Assumptions */}
      <div className="grid md:grid-cols-2 gap-8">
        <div className="border border-border p-6">
          <div className="overline mb-4">Editable assumptions</div>
          <div className="space-y-5">
            <Slider
              label="Automation success rate"
              value={a.automation_success_rate}
              min={0.2}
              max={0.95}
              step={0.05}
              onChange={(v) => updateNum("automation_success_rate", v)}
              testId="assum-success"
            />
            <Slider
              label="Adoption rate"
              value={a.adoption_rate}
              min={0.2}
              max={1}
              step={0.05}
              onChange={(v) => updateNum("adoption_rate", v)}
              testId="assum-adoption"
            />
            <Slider
              label="% of workflow replaced"
              value={a.percent_workflow_replaced}
              min={0.1}
              max={0.95}
              step={0.05}
              onChange={(v) => updateNum("percent_workflow_replaced", v)}
              testId="assum-replace"
            />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="overline block mb-2">Software / mo (USD)</label>
                <input
                  type="number"
                  value={a.monthly_software_cost_usd}
                  onChange={(e) => updateNum("monthly_software_cost_usd", e.target.value)}
                  className="w-full h-10 px-3 border border-border focus:border-klein text-sm"
                  data-testid="assum-software-cost"
                />
              </div>
              <div>
                <label className="overline block mb-2">Setup cost (USD)</label>
                <input
                  type="number"
                  value={a.setup_cost_usd}
                  onChange={(e) => updateNum("setup_cost_usd", e.target.value)}
                  className="w-full h-10 px-3 border border-border focus:border-klein text-sm"
                  data-testid="assum-setup-cost"
                />
              </div>
            </div>
          </div>
        </div>
        <div className="border border-border p-6">
          <div className="overline mb-4">Current state baseline</div>
          <dl className="text-sm space-y-3">
            <Row k="Total hours / week" v={fmtNum(roi.current_state.total_weekly_hours)} />
            <Row k="Weekly labor cost" v={fmtUSD(roi.current_state.weekly_labor_cost_usd)} />
            <Row k="Monthly labor cost" v={fmtUSD(roi.current_state.monthly_labor_cost_usd)} />
            <Row k="Annual labor cost" v={fmtUSD(roi.current_state.annual_labor_cost_usd)} />
          </dl>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-8">
        <div className="border border-border p-6">
          <div className="overline mb-4">Scenario comparison — ROI %</div>
          <div className="h-64">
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
          <div className="overline mb-4">Monthly cost — current vs future</div>
          <div className="h-64">
            <ResponsiveContainer>
              <LineChart data={costTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="month" tick={CHART_TICK} />
                <YAxis tick={CHART_TICK} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="current" stroke="#FF3B30" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="future" stroke="#002FA7" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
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

function Row({ k, v }) {
  return (
    <div className="flex items-center justify-between border-b border-border pb-2">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="font-mono font-medium">{v}</dd>
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange, testId }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="overline">{label}</label>
        <span className="font-mono text-sm">{Math.round(value * 100)}%</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full accent-klein"
        data-testid={testId}
      />
    </div>
  );
}
