"""End-to-end backend tests for Value Stream AI Mapper."""
import os
import time
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://ai-tool-matcher-1.preview.emergentagent.com").rstrip("/")
TOKEN_A = "test_session_vsm_token"
TOKEN_B = "test_session_vsm_token_b"
HEADERS_A = {"Authorization": f"Bearer {TOKEN_A}", "Content-Type": "application/json"}
HEADERS_B = {"Authorization": f"Bearer {TOKEN_B}", "Content-Type": "application/json"}

# Shared state across tests
state = {}


# ---------------- Health ----------------
def test_root_health():
    r = requests.get(f"{BASE_URL}/api/", timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert data.get("status") == "ok"
    assert "Value Stream" in data.get("service", "")


# ---------------- Auth ----------------
def test_auth_me_unauthenticated():
    r = requests.get(f"{BASE_URL}/api/auth/me", timeout=15)
    assert r.status_code == 401


def test_auth_me_with_bearer_token():
    r = requests.get(f"{BASE_URL}/api/auth/me", headers=HEADERS_A, timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert data["user_id"] == "test-user-vsm"
    assert data["email"] == "test.user@example.com"
    assert "_id" not in data


def test_auth_me_invalid_token():
    r = requests.get(
        f"{BASE_URL}/api/auth/me",
        headers={"Authorization": "Bearer nonexistent_token"},
        timeout=15,
    )
    assert r.status_code == 401


# ---------------- Projects CRUD ----------------
def test_create_project():
    payload = {
        "name": "TEST_VSM_Project",
        "industry": "Logistics",
        "workflow_description": (
            "Customer support agents manually triage inbound emails, "
            "look up order status across 3 systems, respond, and log in CRM."
        ),
        "problems": [
            "Support agents spend 20 hrs/wk on repetitive order lookups",
            "Slow first-response time harming CSAT",
            "Manual CRM logging causes missing data and errors",
        ],
        "baseline": {
            "hours_per_week": 20,
            "employees_involved": 5,
            "hourly_cost_usd": 45,
            "current_software_stack": "Zendesk, Shopify, NetSuite",
            "process_volume_per_month": 4000,
            "error_rate_percent": 6,
            "revenue_impact_usd_monthly": 15000,
        },
    }
    r = requests.post(f"{BASE_URL}/api/projects", json=payload, headers=HEADERS_A, timeout=30)
    assert r.status_code == 200, r.text
    doc = r.json()
    assert doc["project_id"].startswith("prj_")
    assert doc["user_id"] == "test-user-vsm"
    assert doc["name"] == "TEST_VSM_Project"
    assert len(doc["problems"]) == 3
    assert doc["baseline"]["hours_per_week"] == 20
    assert "_id" not in doc
    state["project_id"] = doc["project_id"]


def test_list_projects_user_a():
    r = requests.get(f"{BASE_URL}/api/projects", headers=HEADERS_A, timeout=15)
    assert r.status_code == 200
    rows = r.json()
    assert isinstance(rows, list)
    ids = [p["project_id"] for p in rows]
    assert state["project_id"] in ids
    for p in rows:
        assert "_id" not in p
        assert p["user_id"] == "test-user-vsm"


def test_list_projects_user_b_isolated():
    """User B should NOT see User A's project."""
    r = requests.get(f"{BASE_URL}/api/projects", headers=HEADERS_B, timeout=15)
    assert r.status_code == 200
    rows = r.json()
    ids = [p["project_id"] for p in rows]
    assert state["project_id"] not in ids


def test_get_project_detail():
    pid = state["project_id"]
    r = requests.get(f"{BASE_URL}/api/projects/{pid}", headers=HEADERS_A, timeout=15)
    assert r.status_code == 200
    doc = r.json()
    assert doc["project_id"] == pid
    assert "_id" not in doc


def test_get_project_cross_user_404():
    pid = state["project_id"]
    r = requests.get(f"{BASE_URL}/api/projects/{pid}", headers=HEADERS_B, timeout=15)
    assert r.status_code == 404


# ---------------- ROI (fast, deterministic) ----------------
def test_compute_roi():
    pid = state["project_id"]
    r = requests.post(
        f"{BASE_URL}/api/projects/{pid}/roi",
        json={"assumptions": {"monthly_software_cost_usd": 600, "setup_cost_usd": 4000}},
        headers=HEADERS_A,
        timeout=30,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert "scenarios" in data
    for name in ["conservative", "expected", "aggressive"]:
        s = data["scenarios"][name]
        for k in [
            "hours_saved_per_week",
            "labor_savings_per_month_usd",
            "annual_savings_usd",
            "net_annual_benefit_usd",
            "roi_percent",
            "payback_period_months",
            "monthly_cost_current_usd",
            "monthly_cost_future_usd",
        ]:
            assert k in s, f"Missing {k} in {name}"
    # aggressive should save >= expected >= conservative hours
    scen = data["scenarios"]
    assert scen["aggressive"]["hours_saved_per_week"] >= scen["expected"]["hours_saved_per_week"]
    assert scen["expected"]["hours_saved_per_week"] >= scen["conservative"]["hours_saved_per_week"]


def test_roi_cross_user_404():
    pid = state["project_id"]
    r = requests.post(
        f"{BASE_URL}/api/projects/{pid}/roi",
        json={"assumptions": {}},
        headers=HEADERS_B,
        timeout=15,
    )
    assert r.status_code == 404


# ---------------- Analyze (Claude - slow) ----------------
def test_analyze_project():
    pid = state["project_id"]
    r = requests.post(
        f"{BASE_URL}/api/projects/{pid}/analyze",
        headers=HEADERS_A,
        timeout=300,
    )
    assert r.status_code == 200, r.text
    doc = r.json()
    assert doc["status"] == "analyzed"
    assert isinstance(doc.get("recommendations"), list)
    assert len(doc["recommendations"]) >= 1
    for rec in doc["recommendations"]:
        assert rec.get("id"), "Rec missing id"
        assert rec.get("ai_category")
        assert rec.get("implementation_type")
        assert isinstance(rec.get("tools"), list) and len(rec["tools"]) >= 1
        for t in rec["tools"]:
            assert "name" in t
            assert "fit_score" in t
        assert rec.get("tier") in ["quick_win", "mid_level", "advanced"]
        assert isinstance(rec.get("pros"), list)
        assert isinstance(rec.get("cons"), list)
        assert isinstance(rec.get("speed_to_implement_weeks"), list)
    assert doc.get("rollout_plan"), "Missing rollout_plan"
    for day in ["day_30", "day_60", "day_90"]:
        assert day in doc["rollout_plan"]
    assert isinstance(doc.get("root_causes"), list) and len(doc["root_causes"]) >= 1
    assert isinstance(doc.get("risks"), list)
    assert isinstance(doc.get("assumptions"), list)
    assert isinstance(doc.get("final_recommendation"), str) and len(doc["final_recommendation"]) > 0
    assert "_id" not in doc


def test_analyze_cross_user_404():
    pid = state["project_id"]
    r = requests.post(
        f"{BASE_URL}/api/projects/{pid}/analyze",
        headers=HEADERS_B,
        timeout=60,
    )
    assert r.status_code == 404


# ---------------- Discover Tools (Perplexity - slow) ----------------
def test_discover_tools():
    pid = state["project_id"]
    r = requests.post(
        f"{BASE_URL}/api/projects/{pid}/discover-tools",
        headers=HEADERS_A,
        timeout=120,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert "fetched_at" in data
    assert "tools" in data
    if data.get("tools"):
        t = data["tools"][0]
        for k in ["name", "vendor", "category", "one_liner", "pricing_note", "url", "why_relevant", "recency_signal"]:
            assert k in t, f"Missing key {k} in tool"
    # citations should be present (list)
    assert "citations" in data or data.get("error")


# ---------------- Report ----------------
def test_project_report():
    pid = state["project_id"]
    r = requests.get(f"{BASE_URL}/api/projects/{pid}/report", headers=HEADERS_A, timeout=20)
    assert r.status_code == 200
    doc = r.json()
    assert doc["project_id"] == pid
    assert doc.get("recommendations")
    assert doc.get("roi_result")
    assert doc.get("latest_tools")
    assert "_id" not in doc


# ---------------- Delete ----------------
def test_delete_cross_user_404():
    pid = state["project_id"]
    r = requests.delete(f"{BASE_URL}/api/projects/{pid}", headers=HEADERS_B, timeout=15)
    assert r.status_code == 404


def test_delete_project():
    pid = state["project_id"]
    r = requests.delete(f"{BASE_URL}/api/projects/{pid}", headers=HEADERS_A, timeout=15)
    assert r.status_code == 200
    assert r.json().get("ok") is True
    # Verify gone
    r2 = requests.get(f"{BASE_URL}/api/projects/{pid}", headers=HEADERS_A, timeout=15)
    assert r2.status_code == 404
