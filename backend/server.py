"""Value Stream AI Mapper - FastAPI server."""
from fastapi import FastAPI, APIRouter, Request, HTTPException, Response, Depends, Cookie
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Any, Dict
import uuid
from datetime import datetime, timezone, timedelta
import httpx

from ai_engine import analyze_workflow
from web_search import discover_latest_tools
from roi_calculator import compute_roi
from billing import PLANS, get_plan, is_paid_plan, limit_for
from pdf_report import render_report_pdf
from fastapi.responses import Response as FastResponse
from emergentintegrations.payments.stripe.checkout import (
    StripeCheckout,
    CheckoutSessionRequest,
    CheckoutStatusResponse,
)


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="Value Stream AI Mapper")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("vsmapper")


# ============================== AUTH ==============================

EMERGENT_AUTH_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"


async def _now():
    return datetime.now(timezone.utc)


async def get_current_user(
    request: Request,
    session_token: Optional[str] = Cookie(default=None),
) -> dict:
    """Resolve user from session cookie or Authorization header."""
    token = session_token
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[len("Bearer ") :]

    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    session_doc = await db.user_sessions.find_one(
        {"session_token": token}, {"_id": 0}
    )
    if not session_doc:
        raise HTTPException(status_code=401, detail="Invalid session")

    expires_at = session_doc.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at and expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")

    user_doc = await db.users.find_one(
        {"user_id": session_doc["user_id"]}, {"_id": 0}
    )
    if not user_doc:
        raise HTTPException(status_code=401, detail="User not found")
    return user_doc


class AuthSessionIn(BaseModel):
    session_id: str


@api_router.post("/auth/session")
async def auth_session(payload: AuthSessionIn, response: Response):
    """Exchange Emergent session_id for our session_token; sets httpOnly cookie."""
    async with httpx.AsyncClient(timeout=20.0) as http:
        r = await http.get(
            EMERGENT_AUTH_URL, headers={"X-Session-ID": payload.session_id}
        )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session_id")
    data = r.json()

    email = data.get("email")
    name = data.get("name")
    picture = data.get("picture")
    session_token = data.get("session_token")

    if not (email and session_token):
        raise HTTPException(status_code=400, detail="Malformed auth payload")

    # Upsert user by email
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture, "updated_at": datetime.now(timezone.utc).isoformat()}},
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one(
            {
                "user_id": user_id,
                "email": email,
                "name": name,
                "picture": picture,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )

    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.update_one(
        {"session_token": session_token},
        {
            "$set": {
                "session_token": session_token,
                "user_id": user_id,
                "expires_at": expires_at,
                "created_at": datetime.now(timezone.utc),
            }
        },
        upsert=True,
    )

    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60,
    )

    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"user": user, "session_token": session_token}


@api_router.get("/auth/me")
async def auth_me(user=Depends(get_current_user)):
    return user


@api_router.post("/auth/logout")
async def auth_logout(
    response: Response, session_token: Optional[str] = Cookie(default=None)
):
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    response.delete_cookie(key="session_token", path="/")
    return {"ok": True}


# ============================== BILLING ==============================

async def _current_plan_for(user: dict) -> str:
    """Resolve current plan: check active subscription, else starter."""
    sub = await db.subscriptions.find_one(
        {"user_id": user["user_id"], "status": "active"},
        {"_id": 0},
        sort=[("expires_at", -1)],
    )
    if not sub:
        return "starter"
    expires_at = sub.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at and expires_at < datetime.now(timezone.utc):
        return "starter"
    return sub.get("plan_id", "starter")


async def _month_usage(user_id: str, collection: str) -> int:
    """Count docs for user in current calendar month."""
    now = datetime.now(timezone.utc)
    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return await db[collection].count_documents(
        {"user_id": user_id, "created_at": {"$gte": start.isoformat()}}
    )


async def _enforce_limit(user: dict, key: str, current: int):
    plan_id = await _current_plan_for(user)
    limit = limit_for(plan_id, key)
    if limit is not None and current >= limit:
        raise HTTPException(
            status_code=402,
            detail=f"Your {plan_id.title()} plan limit for this feature has been reached ({current}/{limit}). Upgrade on the Pricing page.",
        )


def _stripe_client(request: Request) -> StripeCheckout:
    api_key = os.environ.get("STRIPE_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="STRIPE_API_KEY not configured")
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    return StripeCheckout(api_key=api_key, webhook_url=webhook_url)


class CheckoutIn(BaseModel):
    plan_id: str
    origin_url: str


@api_router.get("/billing/plans")
async def billing_plans():
    """Public: list available plans."""
    return list(PLANS.values())


@api_router.get("/billing/me")
async def billing_me(user=Depends(get_current_user)):
    plan_id = await _current_plan_for(user)
    plan = get_plan(plan_id) or PLANS["starter"]
    projects_used = await _month_usage(user["user_id"], "projects")
    discover_used = await db.tool_discoveries.count_documents(
        {"user_id": user["user_id"], "created_at": {"$gte": datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0).isoformat()}}
    )
    return {
        "plan": plan,
        "usage": {
            "projects_this_month": projects_used,
            "discover_tools_this_month": discover_used,
        },
    }


@api_router.post("/billing/checkout")
async def billing_checkout(
    payload: CheckoutIn, request: Request, user=Depends(get_current_user)
):
    plan = get_plan(payload.plan_id)
    if not plan or not is_paid_plan(payload.plan_id):
        raise HTTPException(status_code=400, detail="Invalid or free plan selected")

    stripe = _stripe_client(request)
    origin = payload.origin_url.rstrip("/")
    success_url = f"{origin}/billing/return?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/pricing"

    req = CheckoutSessionRequest(
        amount=float(plan["amount_usd"]),  # backend-defined, never from client
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "plan_id": plan["id"],
            "user_id": user["user_id"],
            "user_email": user["email"],
        },
    )
    session = await stripe.create_checkout_session(req)

    # MANDATORY: persist transaction as initiated
    await db.payment_transactions.insert_one(
        {
            "transaction_id": f"tx_{uuid.uuid4().hex[:12]}",
            "session_id": session.session_id,
            "user_id": user["user_id"],
            "user_email": user["email"],
            "plan_id": plan["id"],
            "amount_usd": plan["amount_usd"],
            "currency": "usd",
            "payment_status": "initiated",
            "status": "open",
            "metadata": {"plan_id": plan["id"], "user_id": user["user_id"]},
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
    )
    return {"url": session.url, "session_id": session.session_id}


@api_router.get("/billing/status/{session_id}")
async def billing_status(
    session_id: str, request: Request, user=Depends(get_current_user)
):
    tx = await db.payment_transactions.find_one(
        {"session_id": session_id, "user_id": user["user_id"]}, {"_id": 0}
    )
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")

    # Already finalized — return cached
    if tx.get("payment_status") == "paid":
        return {
            "payment_status": "paid",
            "status": tx.get("status"),
            "plan_id": tx.get("plan_id"),
        }

    # Fast path: if the webhook already activated a subscription tied to this session
    # (or the user already has an active subscription for this plan), consider it paid.
    sub = await db.subscriptions.find_one(
        {
            "user_id": user["user_id"],
            "plan_id": tx.get("plan_id"),
            "status": "active",
        },
        {"_id": 0},
    )
    if sub and (sub.get("last_session_id") == session_id or sub.get("expires_at")):
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"payment_status": "paid", "status": "complete"}},
        )
        return {
            "payment_status": "paid",
            "status": "complete",
            "plan_id": tx.get("plan_id"),
        }

    # Otherwise, try Stripe. If it fails (e.g. platform proxy bug), fall back to pending —
    # webhook will promote when payment actually completes.
    payment_status = None
    session_status = None
    try:
        stripe = _stripe_client(request)
        try:
            status_resp: CheckoutStatusResponse = await stripe.get_checkout_status(session_id)
            payment_status = status_resp.payment_status
            session_status = status_resp.status
        except Exception as wrapper_err:
            # Wrapper has a Pydantic parsing bug for StripeObject — fall back to raw stripe SDK.
            logger.info("emergentintegrations parse failed, retrying via stripe SDK: %s", wrapper_err)
            import stripe as stripe_sdk
            stripe_sdk.api_key = os.environ["STRIPE_API_KEY"]
            sess = stripe_sdk.checkout.Session.retrieve(session_id)
            payment_status = getattr(sess, "payment_status", None) or sess["payment_status"]
            session_status = getattr(sess, "status", None) or sess["status"]
    except Exception as e:
        logger.warning("Stripe status check failed, returning pending: %s", e)
        return {
            "payment_status": tx.get("payment_status") or "unpaid",
            "status": tx.get("status") or "open",
            "plan_id": tx.get("plan_id"),
        }

    # Idempotent update — only promote the plan once
    if payment_status == "paid" and tx.get("payment_status") != "paid":
        plan = get_plan(tx["plan_id"]) or PLANS["starter"]
        expires_at = datetime.now(timezone.utc) + timedelta(days=plan["period_days"])
        await db.subscriptions.update_one(
            {"user_id": user["user_id"], "plan_id": plan["id"]},
            {
                "$set": {
                    "user_id": user["user_id"],
                    "plan_id": plan["id"],
                    "status": "active",
                    "expires_at": expires_at.isoformat(),
                    "last_session_id": session_id,
                    "updated_at": datetime.now(timezone.utc).isoformat(),
                }
            },
            upsert=True,
        )

    await db.payment_transactions.update_one(
        {"session_id": session_id},
        {
            "$set": {
                "payment_status": payment_status,
                "status": session_status,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        },
    )

    return {
        "payment_status": payment_status,
        "status": session_status,
        "plan_id": tx.get("plan_id"),
    }


@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    sig = request.headers.get("Stripe-Signature") or ""
    stripe = _stripe_client(request)
    try:
        evt = await stripe.handle_webhook(body, sig)
    except Exception as e:
        logger.exception("webhook parse failed")
        raise HTTPException(status_code=400, detail=f"Invalid webhook: {e}")

    # Mirror the same idempotent promotion as /billing/status
    if evt.payment_status == "paid" and evt.session_id:
        tx = await db.payment_transactions.find_one(
            {"session_id": evt.session_id}, {"_id": 0}
        )
        if tx and tx.get("payment_status") != "paid":
            plan_id = (evt.metadata or {}).get("plan_id") or tx.get("plan_id")
            user_id = (evt.metadata or {}).get("user_id") or tx.get("user_id")
            plan = get_plan(plan_id) or PLANS["starter"]
            expires_at = datetime.now(timezone.utc) + timedelta(days=plan["period_days"])
            await db.subscriptions.update_one(
                {"user_id": user_id, "plan_id": plan_id},
                {
                    "$set": {
                        "user_id": user_id,
                        "plan_id": plan_id,
                        "status": "active",
                        "expires_at": expires_at.isoformat(),
                        "last_session_id": evt.session_id,
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    }
                },
                upsert=True,
            )
            await db.payment_transactions.update_one(
                {"session_id": evt.session_id},
                {"$set": {"payment_status": "paid", "status": "complete"}},
            )
    return {"ok": True}


# ============================== PROJECTS ==============================

class BaselineMetrics(BaseModel):
    hours_per_week: Optional[float] = 0
    employees_involved: Optional[float] = 1
    hourly_cost_usd: Optional[float] = 50
    current_software_stack: Optional[str] = ""
    process_volume_per_month: Optional[float] = 0
    error_rate_percent: Optional[float] = 0
    revenue_impact_usd_monthly: Optional[float] = 0


class ProjectIn(BaseModel):
    name: str
    industry: Optional[str] = "General"
    workflow_description: str
    problems: List[str] = []
    baseline: Optional[BaselineMetrics] = None


@api_router.post("/projects")
async def create_project(payload: ProjectIn, user=Depends(get_current_user)):
    # Gate: projects_per_month
    used = await _month_usage(user["user_id"], "projects")
    await _enforce_limit(user, "projects_per_month", used)

    project_id = f"prj_{uuid.uuid4().hex[:12]}"
    now_iso = datetime.now(timezone.utc).isoformat()
    doc = {
        "project_id": project_id,
        "user_id": user["user_id"],
        "name": payload.name,
        "industry": payload.industry,
        "workflow_description": payload.workflow_description,
        "problems": payload.problems,
        "baseline": payload.baseline.model_dump() if payload.baseline else {},
        "recommendations": None,
        "rollout_plan": None,
        "root_causes": None,
        "impacted_stages": None,
        "risks": None,
        "assumptions": None,
        "final_recommendation": None,
        "latest_tools": None,
        "roi_result": None,
        "status": "draft",
        "created_at": now_iso,
        "updated_at": now_iso,
    }
    await db.projects.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/projects")
async def list_projects(user=Depends(get_current_user)):
    rows = await db.projects.find(
        {"user_id": user["user_id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(200)
    return rows


@api_router.get("/projects/{project_id}")
async def get_project(project_id: str, user=Depends(get_current_user)):
    doc = await db.projects.find_one(
        {"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    return doc


@api_router.delete("/projects/{project_id}")
async def delete_project(project_id: str, user=Depends(get_current_user)):
    res = await db.projects.delete_one(
        {"project_id": project_id, "user_id": user["user_id"]}
    )
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"ok": True}


@api_router.post("/projects/{project_id}/analyze")
async def analyze_project(project_id: str, user=Depends(get_current_user)):
    doc = await db.projects.find_one(
        {"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    try:
        result = await analyze_workflow(doc)
    except Exception as e:
        logger.exception("analyze failed")
        msg = str(e).lower()
        if any(k in msg for k in ("budget", "exceeded", "quota", "insufficient", "unauthorized", "401", "429", "badgateway", "502", "503")):
            raise HTTPException(
                status_code=502,
                detail="LLM provider rejected the request (budget/quota issue with EMERGENT_LLM_KEY). Please top up the Universal Key and retry.",
            )
        raise HTTPException(status_code=500, detail=f"Analysis failed: {e}")

    now_iso = datetime.now(timezone.utc).isoformat()
    await db.projects.update_one(
        {"project_id": project_id, "user_id": user["user_id"]},
        {
            "$set": {
                "recommendations": result.get("recommendations", []),
                "rollout_plan": result.get("rollout_plan"),
                "root_causes": result.get("root_causes"),
                "impacted_stages": result.get("impacted_stages"),
                "risks": result.get("risks"),
                "assumptions": result.get("assumptions"),
                "final_recommendation": result.get("final_recommendation"),
                "status": "analyzed",
                "analyzed_at": now_iso,
                "updated_at": now_iso,
            }
        },
    )
    updated = await db.projects.find_one(
        {"project_id": project_id}, {"_id": 0}
    )
    return updated


@api_router.post("/projects/{project_id}/discover-tools")
async def discover_tools(project_id: str, user=Depends(get_current_user)):
    # Gate: discover_tools_per_month
    now = datetime.now(timezone.utc)
    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    used = await db.tool_discoveries.count_documents(
        {"user_id": user["user_id"], "created_at": {"$gte": start.isoformat()}}
    )
    await _enforce_limit(user, "discover_tools_per_month", used)

    doc = await db.projects.find_one(
        {"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    try:
        data = await discover_latest_tools(
            workflow=doc.get("workflow_description", ""),
            problems=doc.get("problems", []),
        )
    except Exception as e:
        logger.exception("discover failed")
        msg = str(e)
        low = msg.lower()
        if any(k in low for k in ("401", "quota", "insufficient", "unauthorized", "429", "budget", "exceeded", "badgateway", "502", "503")):
            raise HTTPException(
                status_code=502,
                detail="Web research provider rejected the request (Tavily/LLM key/quota issue). Please verify TAVILY_API_KEY / EMERGENT_LLM_KEY and retry.",
            )
        raise HTTPException(status_code=500, detail=f"Discovery failed: {e}")

    fetched_at = datetime.now(timezone.utc).isoformat()
    payload = {"fetched_at": fetched_at, **data}
    await db.projects.update_one(
        {"project_id": project_id, "user_id": user["user_id"]},
        {"$set": {"latest_tools": payload, "updated_at": fetched_at}},
    )
    # Track usage for plan limits
    await db.tool_discoveries.insert_one(
        {
            "user_id": user["user_id"],
            "project_id": project_id,
            "created_at": fetched_at,
        }
    )
    return payload


class ROIRequest(BaseModel):
    assumptions: Optional[Dict[str, Any]] = None


@api_router.post("/projects/{project_id}/roi")
async def project_roi(
    project_id: str, payload: ROIRequest, user=Depends(get_current_user)
):
    doc = await db.projects.find_one(
        {"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    result = compute_roi(doc.get("baseline") or {}, payload.assumptions or {})
    now_iso = datetime.now(timezone.utc).isoformat()
    await db.projects.update_one(
        {"project_id": project_id, "user_id": user["user_id"]},
        {"$set": {"roi_result": result, "updated_at": now_iso}},
    )
    return result


@api_router.get("/projects/{project_id}/report")
async def project_report(project_id: str, user=Depends(get_current_user)):
    doc = await db.projects.find_one(
        {"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    # Ensure ROI exists; if not, compute defaults
    if not doc.get("roi_result"):
        doc["roi_result"] = compute_roi(doc.get("baseline") or {}, {})
    return doc


@api_router.get("/projects/{project_id}/report.pdf")
async def project_report_pdf(project_id: str, user=Depends(get_current_user)):
    doc = await db.projects.find_one(
        {"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    if not doc.get("roi_result"):
        doc["roi_result"] = compute_roi(doc.get("baseline") or {}, {})
    try:
        pdf_bytes = render_report_pdf(doc)
    except Exception as e:
        logger.exception("pdf render failed")
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {e}")
    safe_name = "".join(c if c.isalnum() or c in "-_ " else "_" for c in (doc.get("name") or "report"))
    filename = f"{safe_name}.pdf"
    return FastResponse(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@api_router.post("/public/diagnose")
async def public_diagnose(payload: ProjectIn):
    """Run analysis + ROI WITHOUT auth or DB save. For anonymous landing-page diagnose flow."""
    analysis: dict = {}
    doc = {
        "project_id": "anon",
        "name": payload.name or "Diagnostic",
        "industry": payload.industry,
        "workflow_description": payload.workflow_description,
        "problems": payload.problems,
        "baseline": payload.baseline.model_dump() if payload.baseline else {},
    }
    try:
        analysis = await analyze_workflow(doc)
    except Exception as e:
        logger.exception("public diagnose analyze failed")
        msg = str(e).lower()
        if any(k in msg for k in ("budget", "exceeded", "quota", "insufficient", "unauthorized", "401", "429", "badgateway", "502", "503")):
            raise HTTPException(status_code=502, detail="LLM provider rejected the request. Please try again later.")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {e}")

    roi = compute_roi(doc["baseline"], {})
    return {
        "input": doc,
        "analysis": analysis,
        "roi": roi,
    }


@api_router.post("/public/discover-tools")
async def public_discover(payload: ProjectIn):
    """Anonymous Tavily-powered tool discovery for the /diagnose landing flow."""
    try:
        data = await discover_latest_tools(
            workflow=payload.workflow_description,
            problems=payload.problems or [],
        )
    except Exception as e:
        logger.exception("public discover failed")
        low = str(e).lower()
        if any(k in low for k in ("401", "quota", "insufficient", "unauthorized", "429", "budget", "exceeded")):
            raise HTTPException(status_code=502, detail="Web research provider rejected the request.")
        raise HTTPException(status_code=500, detail=f"Discovery failed: {e}")
    fetched_at = datetime.now(timezone.utc).isoformat()
    return {"fetched_at": fetched_at, **data}


class LeadIn(BaseModel):
    email: str
    name: Optional[str] = ""
    company: Optional[str] = ""
    diagnostic: Dict[str, Any]  # {input, analysis, roi, tools?}


@api_router.post("/public/leads")
async def capture_lead(payload: LeadIn, request: Request):
    """Anonymous lead capture — stores email + diagnostic snapshot, returns lead_id for PDF download."""
    email = (payload.email or "").strip().lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    lead_id = f"lead_{uuid.uuid4().hex[:14]}"
    doc = {
        "lead_id": lead_id,
        "email": email,
        "name": (payload.name or "").strip()[:120],
        "company": (payload.company or "").strip()[:120],
        "diagnostic": payload.diagnostic,
        "user_agent": request.headers.get("user-agent", "")[:250],
        "referrer": request.headers.get("referer", "")[:250],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.leads.insert_one(doc)
    return {"lead_id": lead_id}


@api_router.get("/public/leads/{lead_id}/report.pdf")
async def public_lead_pdf(lead_id: str):
    """Generate and return a PDF of the anonymous diagnostic for a captured lead."""
    lead = await db.leads.find_one({"lead_id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    diag = lead.get("diagnostic") or {}
    analysis = diag.get("analysis") or {}
    roi = diag.get("roi") or {}
    source_input = diag.get("input") or {}
    tools = diag.get("tools") or {}

    project_shape = {
        "project_id": lead_id,
        "name": source_input.get("name") or "Diagnostic report",
        "industry": source_input.get("industry") or "General",
        "workflow_description": source_input.get("workflow_description") or "",
        "problems": source_input.get("problems") or [],
        "baseline": source_input.get("baseline") or {},
        "recommendations": analysis.get("recommendations") or [],
        "rollout_plan": analysis.get("rollout_plan"),
        "root_causes": analysis.get("root_causes") or [],
        "risks": analysis.get("risks") or [],
        "assumptions": analysis.get("assumptions") or [],
        "final_recommendation": analysis.get("final_recommendation") or "",
        "roi_result": roi,
        "latest_tools": tools if tools else None,
    }
    try:
        pdf_bytes = render_report_pdf(project_shape)
    except Exception as e:
        logger.exception("lead pdf render failed")
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {e}")

    safe_name = "".join(c if c.isalnum() or c in "-_ " else "_" for c in project_shape["name"])
    return FastResponse(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}.pdf"'},
    )


@api_router.get("/")
async def root():
    return {"service": "Value Stream AI Mapper", "status": "ok"}


# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origin_regex=".*",
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
