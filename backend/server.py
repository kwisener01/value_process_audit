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
    return {"user": user}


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


@api_router.get("/")
async def root():
    return {"service": "Value Stream AI Mapper", "status": "ok"}


# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
