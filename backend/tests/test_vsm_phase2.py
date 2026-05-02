"""Phase 2 backend tests: Stripe billing, PDF export, public tool discovery + Phase 1 regression."""
import os
import time
import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://ai-tool-matcher-1.preview.emergentagent.com").rstrip("/")
TOKEN_A = "test_session_vsm_token"
TOKEN_B = "test_session_vsm_token_b"
HEADERS_A = {"Authorization": f"Bearer {TOKEN_A}", "Content-Type": "application/json"}
HEADERS_B = {"Authorization": f"Bearer {TOKEN_B}", "Content-Type": "application/json"}
USER_A = "test-user-vsm"

# Direct mongo for seeding limit-enforcement tests (avoids burning LLM quota)
MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "test_database")
mongo = MongoClient(MONGO_URL)
db = mongo[DB_NAME]

state = {}


# =============================================================
# Phase 2a — Stripe billing
# =============================================================
def test_billing_plans_public():
    """GET /api/billing/plans should return 3 plans with correct amounts."""
    r = requests.get(f"{BASE_URL}/api/billing/plans", timeout=15)
    assert r.status_code == 200
    plans = r.json()
    assert isinstance(plans, list) and len(plans) == 3
    by_id = {p["id"]: p for p in plans}
    assert {"starter", "operator", "consultant"} == set(by_id.keys())
    assert by_id["starter"]["amount_usd"] == 0.0
    assert by_id["operator"]["amount_usd"] == 49.00
    assert by_id["consultant"]["amount_usd"] == 199.00
    # Limits structure
    assert by_id["starter"]["limits"]["projects_per_month"] == 3
    assert by_id["starter"]["limits"]["discover_tools_per_month"] == 5
    assert by_id["operator"]["limits"]["projects_per_month"] is None
    assert by_id["consultant"]["limits"]["projects_per_month"] is None


def test_billing_plans_no_auth_required():
    r = requests.get(f"{BASE_URL}/api/billing/plans", timeout=15)
    assert r.status_code == 200


def test_billing_me_requires_auth():
    r = requests.get(f"{BASE_URL}/api/billing/me", timeout=15)
    assert r.status_code == 401


def test_billing_me_returns_starter_with_usage():
    """Fresh user should be on starter plan with usage counters."""
    # Ensure clean state for user A
    db.projects.delete_many({"user_id": USER_A})
    db.subscriptions.delete_many({"user_id": USER_A})
    db.tool_discoveries.delete_many({"user_id": USER_A})
    db.payment_transactions.delete_many({"user_id": USER_A})

    r = requests.get(f"{BASE_URL}/api/billing/me", headers=HEADERS_A, timeout=15)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "plan" in data and "usage" in data
    assert data["plan"]["id"] == "starter"
    assert data["plan"]["amount_usd"] == 0.0
    assert data["usage"]["projects_this_month"] == 0
    assert data["usage"]["discover_tools_this_month"] == 0


def test_billing_checkout_starter_rejected():
    """plan_id=starter should 400 (free plan invalid for checkout)."""
    r = requests.post(
        f"{BASE_URL}/api/billing/checkout",
        json={"plan_id": "starter", "origin_url": BASE_URL},
        headers=HEADERS_A,
        timeout=15,
    )
    assert r.status_code == 400, r.text
    body = r.json()
    assert "detail" in body


def test_billing_checkout_invalid_plan_rejected():
    r = requests.post(
        f"{BASE_URL}/api/billing/checkout",
        json={"plan_id": "enterprise_unicorn", "origin_url": BASE_URL},
        headers=HEADERS_A,
        timeout=15,
    )
    assert r.status_code == 400


def test_billing_checkout_requires_auth():
    r = requests.post(
        f"{BASE_URL}/api/billing/checkout",
        json={"plan_id": "operator", "origin_url": BASE_URL},
        timeout=15,
    )
    assert r.status_code == 401


def test_billing_checkout_operator_creates_session():
    """Operator checkout should return Stripe URL + session_id and persist a payment_transactions row."""
    r = requests.post(
        f"{BASE_URL}/api/billing/checkout",
        json={"plan_id": "operator", "origin_url": BASE_URL},
        headers=HEADERS_A,
        timeout=30,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert "url" in data and "session_id" in data
    assert data["url"].startswith("http")
    assert "stripe.com" in data["url"].lower() or "checkout" in data["url"].lower()
    assert isinstance(data["session_id"], str) and len(data["session_id"]) > 5
    state["session_id"] = data["session_id"]

    # Verify transaction persisted with payment_status='initiated' and backend-defined amount
    tx = db.payment_transactions.find_one({"session_id": data["session_id"]})
    assert tx is not None, "payment_transactions row not persisted"
    assert tx["user_id"] == USER_A
    assert tx["plan_id"] == "operator"
    assert tx["amount_usd"] == 49.00  # backend-defined, not from client
    assert tx["currency"] == "usd"
    assert tx["payment_status"] == "initiated"


def test_billing_checkout_consultant_creates_session():
    r = requests.post(
        f"{BASE_URL}/api/billing/checkout",
        json={"plan_id": "consultant", "origin_url": BASE_URL},
        headers=HEADERS_A,
        timeout=30,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert "session_id" in data
    tx = db.payment_transactions.find_one({"session_id": data["session_id"]})
    assert tx["amount_usd"] == 199.00


def test_billing_status_returns_shape():
    """Polling status of an unpaid session should return payment_status='unpaid'."""
    sid = state.get("session_id")
    if not sid:
        pytest.skip("No session_id from earlier test")
    r = requests.get(
        f"{BASE_URL}/api/billing/status/{sid}", headers=HEADERS_A, timeout=20
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert "payment_status" in data
    assert "status" in data
    assert data.get("plan_id") == "operator"
    # Should not be 'paid' since no real Stripe redirect happened
    assert data["payment_status"] in ("unpaid", "open", "incomplete", "initiated")


def test_billing_status_unknown_session_404():
    r = requests.get(
        f"{BASE_URL}/api/billing/status/cs_test_unknown_abc123",
        headers=HEADERS_A,
        timeout=15,
    )
    assert r.status_code == 404


def test_billing_status_cross_user_404():
    sid = state.get("session_id")
    if not sid:
        pytest.skip("No session_id")
    r = requests.get(
        f"{BASE_URL}/api/billing/status/{sid}", headers=HEADERS_B, timeout=15
    )
    assert r.status_code == 404


def test_stripe_webhook_endpoint_exists():
    """POST /api/webhook/stripe should exist (no auth) and reject invalid signature with 400 (not 404/401/405)."""
    r = requests.post(
        f"{BASE_URL}/api/webhook/stripe",
        data=b'{"type":"checkout.session.completed"}',
        headers={"Stripe-Signature": "t=0,v1=invalid", "Content-Type": "application/json"},
        timeout=15,
    )
    # Endpoint exists -> not 404/405. Invalid sig -> 400. (Allow 400 or 500 from sig verification).
    assert r.status_code not in (404, 405), f"Webhook missing: {r.status_code}"
    assert r.status_code in (200, 400, 500), f"Unexpected status: {r.status_code} {r.text[:200]}"


# =============================================================
# Phase 2a — Limit enforcement (seed via mongo to avoid LLM cost)
# =============================================================
def test_starter_project_limit_enforced_402():
    """After 3 projects this month, the 4th POST /api/projects should 402."""
    # Wipe and seed exactly 3 projects in current month
    db.projects.delete_many({"user_id": USER_A})
    db.subscriptions.delete_many({"user_id": USER_A})
    from datetime import datetime, timezone
    now_iso = datetime.now(timezone.utc).isoformat()
    for i in range(3):
        db.projects.insert_one({
            "project_id": f"prj_seed_{i}",
            "user_id": USER_A,
            "name": f"TEST_seed_{i}",
            "industry": "General",
            "workflow_description": "x",
            "problems": [],
            "baseline": {},
            "status": "draft",
            "created_at": now_iso,
            "updated_at": now_iso,
        })

    # /billing/me should now show 3
    r = requests.get(f"{BASE_URL}/api/billing/me", headers=HEADERS_A, timeout=15)
    assert r.json()["usage"]["projects_this_month"] == 3

    # 4th project should be blocked with 402
    payload = {
        "name": "TEST_should_be_blocked",
        "industry": "General",
        "workflow_description": "blocked",
        "problems": [],
    }
    r = requests.post(f"{BASE_URL}/api/projects", json=payload, headers=HEADERS_A, timeout=15)
    assert r.status_code == 402, f"Expected 402, got {r.status_code}: {r.text}"
    detail = r.json().get("detail", "").lower()
    assert "starter" in detail or "limit" in detail or "upgrade" in detail


def test_paid_subscription_bypasses_project_limit():
    """An active operator subscription should bypass the 3-project limit."""
    from datetime import datetime, timezone, timedelta
    # Ensure 3 projects still seeded from previous test
    assert db.projects.count_documents({"user_id": USER_A}) >= 3
    # Insert active operator subscription
    db.subscriptions.update_one(
        {"user_id": USER_A, "plan_id": "operator"},
        {"$set": {
            "user_id": USER_A,
            "plan_id": "operator",
            "status": "active",
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
        }},
        upsert=True,
    )
    # billing/me should now report operator
    r = requests.get(f"{BASE_URL}/api/billing/me", headers=HEADERS_A, timeout=15)
    assert r.json()["plan"]["id"] == "operator"

    # 4th project should now succeed
    r = requests.post(
        f"{BASE_URL}/api/projects",
        json={
            "name": "TEST_operator_unlimited",
            "industry": "General",
            "workflow_description": "should pass",
            "problems": [],
        },
        headers=HEADERS_A,
        timeout=15,
    )
    assert r.status_code == 200, r.text
    state["pdf_project_id"] = r.json()["project_id"]

    # Cleanup subscription so other tests run on starter
    db.subscriptions.delete_many({"user_id": USER_A})


def test_starter_discover_tools_limit_enforced_402():
    """After 5 tool discoveries this month, the 6th should 402 (no LLM call)."""
    db.tool_discoveries.delete_many({"user_id": USER_A})
    db.subscriptions.delete_many({"user_id": USER_A})
    from datetime import datetime, timezone
    now_iso = datetime.now(timezone.utc).isoformat()
    for i in range(5):
        db.tool_discoveries.insert_one({
            "user_id": USER_A,
            "project_id": f"prj_seed_{i % 3}",
            "created_at": now_iso,
        })

    r = requests.get(f"{BASE_URL}/api/billing/me", headers=HEADERS_A, timeout=15)
    assert r.json()["usage"]["discover_tools_this_month"] == 5

    # Need an existing project to call discover-tools on; seeded projects exist
    pid = "prj_seed_0"
    r = requests.post(
        f"{BASE_URL}/api/projects/{pid}/discover-tools",
        headers=HEADERS_A,
        timeout=20,
    )
    assert r.status_code == 402, f"Expected 402, got {r.status_code}: {r.text[:300]}"
    detail = r.json().get("detail", "").lower()
    assert "starter" in detail or "limit" in detail


# =============================================================
# Phase 2b — PDF export
# =============================================================
def test_pdf_report_with_minimal_project():
    """PDF generation should work with a minimal project (just baseline, no recommendations)."""
    # Activate operator subscription so we can create a project (still over starter limit)
    from datetime import datetime, timezone, timedelta
    db.subscriptions.update_one(
        {"user_id": USER_A, "plan_id": "operator"},
        {"$set": {
            "user_id": USER_A, "plan_id": "operator", "status": "active",
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
        }},
        upsert=True,
    )

    payload = {
        "name": "TEST_pdf_minimal",
        "industry": "Logistics",
        "workflow_description": "Simple workflow for PDF test.",
        "problems": ["Slow process"],
        "baseline": {
            "hours_per_week": 10, "employees_involved": 2, "hourly_cost_usd": 50,
            "process_volume_per_month": 1000, "error_rate_percent": 5,
            "revenue_impact_usd_monthly": 5000,
        },
    }
    r = requests.post(f"{BASE_URL}/api/projects", json=payload, headers=HEADERS_A, timeout=15)
    assert r.status_code == 200, r.text
    pid = r.json()["project_id"]
    state["pdf_pid_minimal"] = pid

    # Fetch PDF
    r = requests.get(f"{BASE_URL}/api/projects/{pid}/report.pdf", headers=HEADERS_A, timeout=60)
    assert r.status_code == 200, r.text[:300]
    assert r.headers["content-type"].startswith("application/pdf")
    body = r.content
    assert body[:4] == b"%PDF", f"Body does not start with %PDF: {body[:20]!r}"
    assert len(body) > 5000, f"PDF too small: {len(body)} bytes"
    # Filename header
    cd = r.headers.get("content-disposition", "")
    assert "TEST_pdf_minimal" in cd or "attachment" in cd.lower()


def test_pdf_report_cross_user_404():
    pid = state.get("pdf_pid_minimal")
    if not pid:
        pytest.skip("No project_id")
    r = requests.get(f"{BASE_URL}/api/projects/{pid}/report.pdf", headers=HEADERS_B, timeout=20)
    assert r.status_code == 404


def test_pdf_report_unknown_project_404():
    r = requests.get(f"{BASE_URL}/api/projects/prj_does_not_exist/report.pdf", headers=HEADERS_A, timeout=20)
    assert r.status_code == 404


# =============================================================
# Phase 2c — Public tool discovery (Tavily)
# =============================================================
def test_public_discover_tools_no_auth():
    """Public endpoint should return tools[] + citations[] + fetched_at without auth."""
    payload = {
        "name": "anon",
        "industry": "Logistics",
        "workflow_description": "Customer support agents triage emails and respond manually.",
        "problems": ["Slow first-response time", "Manual order lookup"],
    }
    r = requests.post(f"{BASE_URL}/api/public/discover-tools", json=payload, timeout=120)
    assert r.status_code == 200, r.text[:500]
    data = r.json()
    assert "fetched_at" in data
    assert "tools" in data
    assert "citations" in data or data.get("error")
    if data.get("tools"):
        t = data["tools"][0]
        for k in ["name", "vendor", "category", "one_liner", "url", "why_relevant", "recency_signal"]:
            assert k in t, f"Missing key {k} in tool: {list(t.keys())}"


def test_public_discover_tools_long_query_handled():
    """A long workflow string (>400 chars) should still be accepted (Tavily caps internally)."""
    long_text = "Customer support workflow. " * 30  # ~810 chars
    payload = {
        "name": "anon",
        "industry": "General",
        "workflow_description": long_text,
        "problems": ["Manual triage", "Slow response"],
    }
    r = requests.post(f"{BASE_URL}/api/public/discover-tools", json=payload, timeout=120)
    # Should either 200 or 502 (upstream quota); never 4xx for valid input
    assert r.status_code in (200, 502), r.text[:300]


# =============================================================
# Phase 1 regression — auth + projects basic flow
# =============================================================
def test_phase1_root_health():
    r = requests.get(f"{BASE_URL}/api/", timeout=15)
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


def test_phase1_auth_me_bearer():
    r = requests.get(f"{BASE_URL}/api/auth/me", headers=HEADERS_A, timeout=15)
    assert r.status_code == 200
    assert r.json()["user_id"] == USER_A
    assert "_id" not in r.json()


def test_phase1_auth_me_invalid_token():
    r = requests.get(
        f"{BASE_URL}/api/auth/me",
        headers={"Authorization": "Bearer nope_invalid"},
        timeout=15,
    )
    assert r.status_code == 401


def test_phase1_roi_compute():
    pid = state.get("pdf_pid_minimal")
    if not pid:
        pytest.skip("No project")
    r = requests.post(
        f"{BASE_URL}/api/projects/{pid}/roi",
        json={"assumptions": {"monthly_software_cost_usd": 300, "setup_cost_usd": 2000}},
        headers=HEADERS_A,
        timeout=15,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert "scenarios" in data
    for name in ["conservative", "expected", "aggressive"]:
        s = data["scenarios"][name]
        assert "roi_percent" in s and "annual_savings_usd" in s


def test_phase1_report_json():
    pid = state.get("pdf_pid_minimal")
    if not pid:
        pytest.skip("No project")
    r = requests.get(f"{BASE_URL}/api/projects/{pid}/report", headers=HEADERS_A, timeout=15)
    assert r.status_code == 200
    doc = r.json()
    assert doc.get("roi_result")
    assert "_id" not in doc


# =============================================================
# Cleanup
# =============================================================
def test_zz_cleanup():
    db.projects.delete_many({"user_id": USER_A})
    db.subscriptions.delete_many({"user_id": USER_A})
    db.tool_discoveries.delete_many({"user_id": USER_A})
    db.payment_transactions.delete_many({"user_id": USER_A})
