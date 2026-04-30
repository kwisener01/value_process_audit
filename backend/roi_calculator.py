"""Deterministic ROI calculator with conservative / expected / aggressive scenarios."""
from typing import Optional


def _safe_num(v, default=0.0):
    try:
        if v is None or v == "":
            return default
        return float(v)
    except (TypeError, ValueError):
        return default


def compute_roi(baseline: dict, assumptions: Optional[dict] = None) -> dict:
    """
    baseline: {
        hours_per_week, employees_involved, hourly_cost_usd,
        process_volume_per_month, error_rate_percent,
        revenue_impact_usd_monthly
    }
    assumptions: {
        monthly_software_cost_usd, setup_cost_usd, setup_amortization_months,
        automation_success_rate,   # 0-1
        adoption_rate,             # 0-1
        percent_workflow_replaced, # 0-1
        ramp_months
    }
    """
    a = assumptions or {}

    hours_week = _safe_num(baseline.get("hours_per_week"))
    employees = _safe_num(baseline.get("employees_involved"), 1.0) or 1.0
    hourly_cost = _safe_num(baseline.get("hourly_cost_usd"), 50.0) or 50.0

    monthly_software_cost = _safe_num(a.get("monthly_software_cost_usd"), 500.0)
    setup_cost = _safe_num(a.get("setup_cost_usd"), 5000.0)
    setup_months = _safe_num(a.get("setup_amortization_months"), 12.0) or 12.0

    base_success = _safe_num(a.get("automation_success_rate"), 0.75)
    base_adoption = _safe_num(a.get("adoption_rate"), 0.8)
    base_replace = _safe_num(a.get("percent_workflow_replaced"), 0.6)

    # Total current weekly hours across involved employees
    total_hours_week = hours_week * employees
    current_weekly_labor_cost = total_hours_week * hourly_cost
    current_monthly_labor_cost = current_weekly_labor_cost * 4.33
    current_annual_labor_cost = current_monthly_labor_cost * 12

    scenario_multipliers = {
        "conservative": 0.7,
        "expected": 1.0,
        "aggressive": 1.25,
    }

    scenarios = {}
    for name, mult in scenario_multipliers.items():
        effective = min(base_success * base_adoption * base_replace * mult, 0.95)
        hours_saved_week = total_hours_week * effective
        hours_saved_month = hours_saved_week * 4.33
        labor_savings_month = hours_saved_month * hourly_cost
        annual_savings = labor_savings_month * 12
        annual_software = monthly_software_cost * 12
        annualized_setup = setup_cost * (12.0 / max(setup_months, 1))
        total_annual_cost = annual_software + annualized_setup
        net_annual_benefit = annual_savings - total_annual_cost
        total_initial_investment = setup_cost + monthly_software_cost  # first month outlay
        monthly_net_savings = labor_savings_month - monthly_software_cost
        roi_percent = (
            (net_annual_benefit / total_annual_cost) * 100
            if total_annual_cost > 0
            else 0.0
        )
        payback_months = (
            total_initial_investment / monthly_net_savings
            if monthly_net_savings > 0
            else None
        )
        future_monthly_cost = current_monthly_labor_cost - labor_savings_month + monthly_software_cost

        scenarios[name] = {
            "effective_automation_rate": round(effective, 3),
            "hours_saved_per_week": round(hours_saved_week, 1),
            "hours_saved_per_month": round(hours_saved_month, 1),
            "labor_savings_per_month_usd": round(labor_savings_month, 2),
            "annual_savings_usd": round(annual_savings, 2),
            "annual_software_cost_usd": round(annual_software, 2),
            "annualized_setup_cost_usd": round(annualized_setup, 2),
            "net_annual_benefit_usd": round(net_annual_benefit, 2),
            "roi_percent": round(roi_percent, 1),
            "payback_period_months": round(payback_months, 1) if payback_months else None,
            "monthly_cost_current_usd": round(current_monthly_labor_cost, 2),
            "monthly_cost_future_usd": round(future_monthly_cost, 2),
        }

    return {
        "inputs": {
            "baseline": baseline,
            "assumptions": {
                "monthly_software_cost_usd": monthly_software_cost,
                "setup_cost_usd": setup_cost,
                "setup_amortization_months": setup_months,
                "automation_success_rate": base_success,
                "adoption_rate": base_adoption,
                "percent_workflow_replaced": base_replace,
            },
        },
        "current_state": {
            "total_weekly_hours": round(total_hours_week, 1),
            "weekly_labor_cost_usd": round(current_weekly_labor_cost, 2),
            "monthly_labor_cost_usd": round(current_monthly_labor_cost, 2),
            "annual_labor_cost_usd": round(current_annual_labor_cost, 2),
        },
        "scenarios": scenarios,
    }
