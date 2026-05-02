"""Server-side PDF report generator using WeasyPrint (no headless browser needed)."""
from __future__ import annotations
from datetime import datetime, timezone
from html import escape
from weasyprint import HTML, CSS


BASE_CSS = """
@page {
    size: Letter;
    margin: 0.75in 0.7in;
    @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-size: 9pt;
        color: #6b7280;
        font-family: "Helvetica", Arial, sans-serif;
    }
    @bottom-left {
        content: "Fynix Systems · Value Stream AI Mapper";
        font-size: 9pt;
        color: #6b7280;
        font-family: "Helvetica", Arial, sans-serif;
    }
}
* { box-sizing: border-box; }
body {
    font-family: "Helvetica", "Inter", Arial, sans-serif;
    color: #0a0a0a;
    font-size: 10.5pt;
    line-height: 1.5;
    margin: 0;
}
h1, h2, h3 { font-family: "Helvetica", Arial, sans-serif; letter-spacing: -0.02em; margin: 0; }
h1 { font-size: 30pt; font-weight: 900; line-height: 1; }
h2 { font-size: 16pt; font-weight: 800; margin-top: 22pt; margin-bottom: 8pt; }
h3 { font-size: 12pt; font-weight: 700; margin-bottom: 6pt; }
.overline { text-transform: uppercase; letter-spacing: 0.18em; font-size: 8pt; color: #6b7280; font-weight: 500; }
.mono { font-family: "Courier New", monospace; font-size: 9pt; color: #6b7280; }
.cover { border-bottom: 2pt solid #0a0a0a; padding-bottom: 14pt; margin-bottom: 18pt; }
.cover-meta { display: flex; gap: 18pt; color: #6b7280; font-family: "Courier New", monospace; font-size: 9pt; margin-top: 10pt; }
.cover-meta span { margin-right: 18pt; }

.kpi-grid { width: 100%; border-collapse: collapse; margin-top: 10pt; }
.kpi-grid td { border: 1pt solid #0a0a0a; padding: 10pt 12pt; width: 25%; vertical-align: top; }
.kpi-grid td.accent { background: #002FA7; color: #ffffff; }
.kpi-label { text-transform: uppercase; font-size: 7.5pt; letter-spacing: 0.16em; color: #6b7280; }
.kpi-grid td.accent .kpi-label { color: #c7d2fe; }
.kpi-value { font-size: 18pt; font-weight: 900; letter-spacing: -0.02em; margin-top: 4pt; }

.two-col { width: 100%; border-collapse: collapse; margin-top: 10pt; }
.two-col td { width: 50%; vertical-align: top; padding-right: 14pt; padding-left: 0; }
ul.plain { margin: 0; padding: 0; list-style: none; }
ul.plain li { padding: 3pt 0 3pt 9pt; font-size: 10pt; }
ul.scarlet li { border-left: 2pt solid #FF3B30; padding-left: 8pt; margin-bottom: 2pt; }
ul.klein li { border-left: 2pt solid #002FA7; padding-left: 8pt; margin-bottom: 2pt; }

table.recs { width: 100%; border-collapse: collapse; margin-top: 8pt; font-size: 9.5pt; }
table.recs th { text-align: left; border-top: 2pt solid #0a0a0a; border-bottom: 2pt solid #0a0a0a; padding: 6pt 8pt 6pt 0; font-weight: 700; }
table.recs td { border-bottom: 1pt solid #e5e7eb; padding: 6pt 8pt 6pt 0; vertical-align: top; }

.rollout { width: 100%; border-collapse: collapse; border: 1pt solid #0a0a0a; margin-top: 10pt; }
.rollout td { width: 33.33%; border-right: 1pt solid #0a0a0a; padding: 12pt; vertical-align: top; }
.rollout td:last-child { border-right: none; }
.rollout .pill { display: inline-block; padding: 2pt 6pt; margin-bottom: 8pt; font-size: 8pt; letter-spacing: 0.16em; text-transform: uppercase; }
.pill30 { background: #ecfdf5; color: #065f46; }
.pill60 { background: #fffbeb; color: #92400e; }
.pill90 { background: #eef2ff; color: #002FA7; }

.final { background: #002FA7; color: #ffffff; padding: 18pt; margin-top: 22pt; }
.final .label { color: rgba(255,255,255,0.8); }
.final .body { font-size: 12pt; font-weight: 500; margin-top: 6pt; }

.footer { margin-top: 30pt; border-top: 1pt solid #e5e7eb; padding-top: 8pt; font-size: 8.5pt; color: #6b7280; display: flex; justify-content: space-between; font-family: "Courier New", monospace; }

.chart-svg { margin-top: 10pt; }
.page-break { page-break-before: always; }
"""


def _fmt_usd(v) -> str:
    try:
        if v is None:
            return "—"
        return f"${float(v):,.0f}"
    except (TypeError, ValueError):
        return "—"


def _fmt_num(v, digits=1) -> str:
    try:
        if v is None:
            return "—"
        return f"{float(v):,.{digits}f}"
    except (TypeError, ValueError):
        return "—"


def _roi_bar_svg(scenarios: dict) -> str:
    """Inline SVG bar chart comparing ROI percent across scenarios."""
    labels = ["Conservative", "Expected", "Aggressive"]
    keys = ["conservative", "expected", "aggressive"]
    values = [max(0.0, scenarios[k].get("roi_percent") or 0.0) for k in keys]
    width, height = 560, 180
    pad_l, pad_b, pad_t = 50, 30, 16
    max_v = max(values + [1.0])
    bar_w = 90
    gap = 40
    bars = []
    for i, (lbl, v) in enumerate(zip(labels, values)):
        x = pad_l + 30 + i * (bar_w + gap)
        h = (v / max_v) * (height - pad_b - pad_t) if max_v else 0
        y = height - pad_b - h
        bars.append(
            f'<rect x="{x}" y="{y}" width="{bar_w}" height="{h}" fill="#002FA7"/>'
            f'<text x="{x + bar_w/2}" y="{y - 4}" text-anchor="middle" font-size="10" fill="#0a0a0a">{v:.0f}%</text>'
            f'<text x="{x + bar_w/2}" y="{height - 10}" text-anchor="middle" font-size="9" fill="#6b7280">{lbl}</text>'
        )
    return (
        f'<svg class="chart-svg" viewBox="0 0 {width} {height}" width="100%" height="180" xmlns="http://www.w3.org/2000/svg">'
        f'<line x1="{pad_l}" y1="{pad_t}" x2="{pad_l}" y2="{height - pad_b}" stroke="#e5e7eb"/>'
        f'<line x1="{pad_l}" y1="{height - pad_b}" x2="{width - 10}" y2="{height - pad_b}" stroke="#e5e7eb"/>'
        + "".join(bars)
        + "</svg>"
    )


def _cost_line_svg(monthly_current: float, monthly_future: float) -> str:
    """12-month cost-over-time comparison line chart."""
    width, height = 560, 180
    pad_l, pad_b, pad_t, pad_r = 50, 30, 16, 12
    inner_w = width - pad_l - pad_r
    inner_h = height - pad_t - pad_b
    months = 12
    series = [
        ("Current", monthly_current, "#FF3B30"),
        ("Future", monthly_future, "#002FA7"),
    ]
    max_v = max(monthly_current, monthly_future, 1.0) * 1.1
    step = inner_w / (months - 1)
    parts = [
        f'<line x1="{pad_l}" y1="{pad_t}" x2="{pad_l}" y2="{height - pad_b}" stroke="#e5e7eb"/>',
        f'<line x1="{pad_l}" y1="{height - pad_b}" x2="{width - pad_r}" y2="{height - pad_b}" stroke="#e5e7eb"/>',
    ]
    for idx in range(months):
        x = pad_l + idx * step
        parts.append(f'<line x1="{x}" y1="{height - pad_b}" x2="{x}" y2="{height - pad_b + 3}" stroke="#9ca3af"/>')
        if idx % 3 == 0:
            parts.append(f'<text x="{x}" y="{height - pad_b + 14}" text-anchor="middle" font-size="8" fill="#6b7280">M{idx+1}</text>')
    legend_x = pad_l + 10
    for i, (name, value, color) in enumerate(series):
        y = pad_t + inner_h - (value / max_v) * inner_h
        points = " ".join(f"{pad_l + j*step},{y}" for j in range(months))
        parts.append(f'<polyline points="{points}" fill="none" stroke="{color}" stroke-width="2"/>')
        parts.append(f'<rect x="{legend_x + i*110}" y="{pad_t - 10}" width="10" height="10" fill="{color}"/>')
        parts.append(f'<text x="{legend_x + i*110 + 14}" y="{pad_t - 1}" font-size="9" fill="#0a0a0a">{name} ${value:,.0f}</text>')
    return f'<svg class="chart-svg" viewBox="0 0 {width} {height}" width="100%" height="180" xmlns="http://www.w3.org/2000/svg">{"".join(parts)}</svg>'


def _rec_row(r: dict) -> str:
    tools = ", ".join(escape(t.get("name", "")) for t in (r.get("tools") or []))
    weeks = r.get("speed_to_implement_weeks") or [None, None]
    weeks_str = f"{weeks[0]}–{weeks[1]}" if weeks[0] is not None else "—"
    tier = (r.get("tier") or "").replace("_", " ")
    return (
        "<tr>"
        f"<td style='max-width:140pt'>{escape(r.get('problem_ref') or '')}</td>"
        f"<td>{escape((r.get('implementation_type') or '').title())}</td>"
        f"<td>{tools}</td>"
        f"<td class='mono'>{r.get('fit_score') or '—'}</td>"
        f"<td>{escape(tier)}</td>"
        f"<td class='mono'>{weeks_str}</td>"
        "</tr>"
    )


def build_report_html(project: dict) -> str:
    roi = project.get("roi_result") or {}
    scenarios = roi.get("scenarios") or {}
    s = scenarios.get("expected") or {}
    current_state = roi.get("current_state") or {}
    recs = project.get("recommendations") or []
    rollout = project.get("rollout_plan") or {}

    generated = datetime.now(timezone.utc).strftime("%B %d, %Y")

    problems_html = "".join(
        f"<li>{escape(p)}</li>" for p in (project.get("problems") or [])
    )
    root_causes_html = "".join(
        f"<li>{escape(p)}</li>" for p in (project.get("root_causes") or [])
    )
    risks_html = "".join(
        f"<li>— {escape(r)}</li>" for r in (project.get("risks") or [])
    )
    assum_html = "".join(
        f"<li>— {escape(r)}</li>" for r in (project.get("assumptions") or [])
    )
    recs_html = "".join(_rec_row(r) for r in recs)

    rollout_cells = []
    for key, pill_cls, title in [
        ("day_30", "pill pill30", "Day 30"),
        ("day_60", "pill pill60", "Day 60"),
        ("day_90", "pill pill90", "Day 90"),
    ]:
        items = rollout.get(key) or []
        items_html = "".join(f"<li>— {escape(x)}</li>" for x in items)
        rollout_cells.append(
            f"<td><span class='{pill_cls}'>{title}</span><ul class='plain'>{items_html}</ul></td>"
        )
    rollout_html = "<table class='rollout'><tr>" + "".join(rollout_cells) + "</tr></table>"

    chart_roi = _roi_bar_svg(scenarios) if scenarios else ""
    chart_cost = (
        _cost_line_svg(
            current_state.get("monthly_labor_cost_usd") or 0.0,
            s.get("monthly_cost_future_usd") or 0.0,
        )
        if s
        else ""
    )

    final_rec = project.get("final_recommendation") or ""
    final_block = (
        f"<div class='final'><div class='overline label'>Final recommendation</div>"
        f"<div class='body'>{escape(final_rec)}</div></div>"
        if final_rec
        else ""
    )

    kpis_html = ""
    if s:
        kpis_html = (
            "<table class='kpi-grid'><tr>"
            f"<td class='accent'><div class='kpi-label'>Annual savings</div><div class='kpi-value'>{_fmt_usd(s.get('annual_savings_usd'))}</div></td>"
            f"<td><div class='kpi-label'>ROI</div><div class='kpi-value'>{_fmt_num(s.get('roi_percent'), 0)}%</div></td>"
            f"<td><div class='kpi-label'>Payback</div><div class='kpi-value'>{_fmt_num(s.get('payback_period_months'))} mo</div></td>"
            f"<td><div class='kpi-label'>Hours saved / wk</div><div class='kpi-value'>{_fmt_num(s.get('hours_saved_per_week'))}</div></td>"
            "</tr><tr>"
            f"<td><div class='kpi-label'>Monthly savings</div><div class='kpi-value'>{_fmt_usd(s.get('labor_savings_per_month_usd'))}</div></td>"
            f"<td><div class='kpi-label'>Annual software</div><div class='kpi-value'>{_fmt_usd(s.get('annual_software_cost_usd'))}</div></td>"
            f"<td><div class='kpi-label'>Amortized setup</div><div class='kpi-value'>{_fmt_usd(s.get('annualized_setup_cost_usd'))}</div></td>"
            f"<td><div class='kpi-label'>Net benefit</div><div class='kpi-value'>{_fmt_usd(s.get('net_annual_benefit_usd'))}</div></td>"
            "</tr></table>"
        )

    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>{escape(project.get('name') or 'Report')}</title></head>
<body>
  <section class="cover">
    <div class="overline">Executive AI Implementation Report</div>
    <h1>{escape(project.get('name') or '')}</h1>
    <div class="cover-meta">
      <span>Industry · {escape(project.get('industry') or '')}</span>
      <span>Generated · {generated}</span>
      <span>Project ID · {escape(project.get('project_id') or '')}</span>
    </div>
  </section>

  <h2>Workflow analyzed</h2>
  <p>{escape(project.get('workflow_description') or '')}</p>

  <table class="two-col"><tr>
    <td><div class="overline" style="margin-bottom:6pt">Problems identified</div>
      <ul class="plain scarlet">{problems_html}</ul></td>
    <td><div class="overline" style="margin-bottom:6pt">Root causes</div>
      <ul class="plain klein">{root_causes_html}</ul></td>
  </tr></table>

  {f'<h2>Projected ROI — expected scenario</h2>{kpis_html}' if kpis_html else ''}

  <table class="two-col"><tr>
    <td><h3>ROI by scenario</h3>{chart_roi}</td>
    <td><h3>Monthly cost — current vs future</h3>{chart_cost}</td>
  </tr></table>

  <h2>Recommended AI stack</h2>
  <table class="recs">
    <thead><tr><th>Problem</th><th>Approach</th><th>Tools</th><th>Fit</th><th>Tier</th><th>Weeks</th></tr></thead>
    <tbody>{recs_html}</tbody>
  </table>

  <h2>30-60-90 day rollout</h2>
  {rollout_html}

  <table class="two-col" style="margin-top:16pt"><tr>
    <td><div class="overline" style="color:#FF3B30; margin-bottom:6pt">Risks</div>
      <ul class="plain">{risks_html}</ul></td>
    <td><div class="overline" style="margin-bottom:6pt">Assumptions</div>
      <ul class="plain">{assum_html}</ul></td>
  </tr></table>

  {final_block}

  <div class="footer">
    <span>Value Stream AI Mapper · {generated}</span>
    <span>Generated with Claude 4.5 + live web research</span>
  </div>
</body></html>"""


def render_report_pdf(project: dict) -> bytes:
    html_str = build_report_html(project)
    return HTML(string=html_str).write_pdf(stylesheets=[CSS(string=BASE_CSS)])
