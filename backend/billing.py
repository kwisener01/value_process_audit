"""Subscription plan definitions and entitlements for Value Stream AI Mapper."""
from typing import Optional

# Backend-defined fixed prices — NEVER accept these from the frontend
PLANS = {
    "starter": {
        "id": "starter",
        "name": "Starter",
        "amount_usd": 0.0,
        "period_days": 30,
        "limits": {
            "projects_per_month": 3,
            "discover_tools_per_month": 5,
        },
    },
    "operator": {
        "id": "operator",
        "name": "Operator",
        "amount_usd": 49.00,
        "period_days": 30,
        "limits": {
            "projects_per_month": None,  # unlimited
            "discover_tools_per_month": None,
        },
    },
    "consultant": {
        "id": "consultant",
        "name": "Consultant",
        "amount_usd": 199.00,
        "period_days": 30,
        "limits": {
            "projects_per_month": None,
            "discover_tools_per_month": None,
        },
    },
}


def get_plan(plan_id: str) -> Optional[dict]:
    return PLANS.get(plan_id)


def is_paid_plan(plan_id: str) -> bool:
    return plan_id in ("operator", "consultant")


def limit_for(plan_id: str, key: str):
    plan = PLANS.get(plan_id) or PLANS["starter"]
    return plan["limits"].get(key)
