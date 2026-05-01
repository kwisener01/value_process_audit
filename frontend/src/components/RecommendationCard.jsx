import { Clock, CheckCircle2, AlertTriangle } from "lucide-react";

const tierColors = {
  quick_win: { label: "Quick win", bg: "bg-green-50", text: "text-green-800", border: "border-green-600" },
  mid_level: { label: "Mid-level", bg: "bg-amber-50", text: "text-amber-800", border: "border-amber-600" },
  advanced: { label: "Transformation", bg: "bg-klein/5", text: "text-klein", border: "border-klein" },
};

export default function RecommendationCard({ rec }) {
  const tier = tierColors[rec.tier] || tierColors.mid_level;
  const weeksLow = rec.speed_to_implement_weeks?.[0] ?? "?";
  const weeksHigh = rec.speed_to_implement_weeks?.[1] ?? "?";

  return (
    <article
      className="bg-white border border-border p-6 hover-hard"
      data-testid={`rec-card-${rec.id}`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`inline-flex items-center ${tier.bg} ${tier.text} border ${tier.border} text-xs font-mono px-2 py-1 uppercase tracking-wider`}
          >
            {tier.label}
          </span>
          <span className="text-xs font-mono text-muted-foreground">{rec.ai_category}</span>
        </div>
        <div className="text-right">
          <div className="font-display font-black text-2xl tracking-tighter text-klein leading-none">
            {rec.fit_score ?? rec.confidence_score ?? "—"}
          </div>
          <div className="overline text-[10px]">fit score</div>
        </div>
      </div>

      <div className="overline text-muted-foreground mb-1">Problem</div>
      <p className="text-sm mb-4 leading-snug">{rec.problem_ref}</p>

      <div className="overline text-muted-foreground mb-2">Implementation</div>
      <div className="text-sm font-medium mb-4 capitalize">{rec.implementation_type}</div>

      <div className="overline text-muted-foreground mb-2">Why it fits</div>
      <p className="text-sm text-muted-foreground mb-5 leading-relaxed">{rec.why_it_fits}</p>

      {rec.tools?.length > 0 && (
        <div className="mb-5">
          <div className="overline text-muted-foreground mb-2">Tools</div>
          <div className="flex flex-wrap gap-2">
            {rec.tools.map((t, i) => (
              <div
                key={`${rec.id}-tool-${i}-${t.name}`}
                className="inline-flex items-center gap-2 border border-border px-2.5 py-1 text-xs"
                data-testid={`rec-tool-${rec.id}-${i}`}
              >
                <span className="font-medium">{t.name}</span>
                {t.pricing_range_monthly_usd?.[1] > 0 && (
                  <span className="text-muted-foreground font-mono">
                    ${t.pricing_range_monthly_usd[0]}–${t.pricing_range_monthly_usd[1]}/mo
                  </span>
                )}
                {t.pricing_certainty === "estimated" && (
                  <span className="text-amber-700">~est</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4 mb-5">
        {rec.pros?.length > 0 && (
          <div>
            <div className="overline text-green-800 mb-2 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Pros
            </div>
            <ul className="text-xs space-y-1 text-muted-foreground">
              {rec.pros.slice(0, 3).map((p, i) => (
                <li key={`${rec.id}-pro-${i}`}>— {p}</li>
              ))}
            </ul>
          </div>
        )}
        {rec.cons?.length > 0 && (
          <div>
            <div className="overline text-scarlet mb-2 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> Cons
            </div>
            <ul className="text-xs space-y-1 text-muted-foreground">
              {rec.cons.slice(0, 2).map((c, i) => (
                <li key={`${rec.id}-con-${i}`}>— {c}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="border-t border-border pt-3 flex items-center justify-between text-xs">
        <div className="flex items-center gap-1 text-muted-foreground">
          <Clock className="w-3 h-3" />
          {weeksLow}–{weeksHigh} weeks to implement
        </div>
        <div className="font-mono text-muted-foreground">
          Conf {rec.confidence_score ?? "—"}/100
        </div>
      </div>
    </article>
  );
}
