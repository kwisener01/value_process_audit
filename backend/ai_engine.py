"""Claude-powered recommendation engine for Value Stream AI Mapper."""
import os
import json
import re
import uuid
from emergentintegrations.llm.chat import LlmChat, UserMessage


SYSTEM_PROMPT = """You are an elite value stream / AI implementation consultant.
You analyze a business workflow and specific problems, then return a rigorous,
structured analysis that maps each problem to concrete AI solutions.

OUTPUT: Return ONLY valid JSON matching this exact schema (no prose, no markdown fences):
{
  "root_causes": [string, ...],                        // 3-6 root causes identified
  "impacted_stages": [string, ...],                    // workflow stages most impacted
  "recommendations": [
    {
      "id": "rec_<short>",
      "problem_ref": string,                           // which user-entered problem this solves
      "ai_category": string,                           // e.g. "Workflow Automation", "Voice AI", "Document AI", "CRM Copilot"
      "implementation_type": string,                   // e.g. "chatbot","workflow automation","voice agent","document AI","CRM copilot","outbound agent","internal knowledge assistant","analytics copilot"
      "tools": [
        {
          "name": string,
          "vendor": string,
          "pricing_range_monthly_usd": [int, int],     // [low, high], use [0,0] if unknown
          "setup_effort": "low"|"medium"|"high",
          "fit_score": int,                            // 0-100
          "pricing_certainty": "known"|"estimated"|"unknown"
        }
      ],
      "why_it_fits": string,                           // 1-2 sentences
      "pros": [string, string, string],
      "cons": [string, string],
      "confidence_score": int,                         // 0-100
      "speed_to_implement_weeks": [int, int],          // [low, high]
      "tier": "quick_win"|"mid_level"|"advanced"
    }
  ],
  "rollout_plan": {
    "day_30": [string, ...],                           // 3 items
    "day_60": [string, ...],                           // 3 items
    "day_90": [string, ...]                            // 3 items
  },
  "risks": [string, ...],
  "assumptions": [string, ...],
  "final_recommendation": string                       // 2-3 sentences
}

Rules:
- Return EXACTLY 4 recommendations total — prioritize by impact, do NOT produce one per problem.
- Include a mix of quick_win, mid_level, and advanced tiers when possible.
- Each recommendation must list 2-3 specific named tools (e.g. "Zapier","Make","Retell AI","Vapi","n8n","Gumloop","Clay","Apollo","HubSpot","Salesforce Einstein","Intercom Fin","Zendesk AI","Glean","Notion AI","Fireflies","Gong","Hebbia","Rossum","Docsumo","Humata","GitHub Copilot","Cursor","Hex","ThoughtSpot","Mode","Tableau Pulse","ElevenLabs","Bland AI", etc).
- Use implementation_type from the listed set.
- Keep every string field concise (≤ 200 chars). why_it_fits, pros, cons, risks, assumptions must be terse.
- Mark pricing_certainty as "estimated" when you aren't fully sure; "unknown" if you have no signal.
- Do NOT invent features a tool doesn't have.
- Response must parse as strict JSON.
- BE FAST: prefer shorter, clearer content over exhaustive detail."""


def _extract_json(text: str) -> dict:
    """Strip markdown fences and parse."""
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    # find first { to last }
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1:
        text = text[start : end + 1]
    return json.loads(text)


async def analyze_workflow(project: dict) -> dict:
    """Run Claude on the project and return structured analysis."""
    data: dict = {"recommendations": []}
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise RuntimeError("EMERGENT_LLM_KEY missing")

    session_id = f"analyze-{project.get('project_id','x')}-{uuid.uuid4().hex[:6]}"
    chat = LlmChat(
        api_key=api_key,
        session_id=session_id,
        system_message=SYSTEM_PROMPT,
    ).with_model("anthropic", "claude-haiku-4-5-20251001")

    baseline = project.get("baseline") or {}
    payload = {
        "industry": project.get("industry"),
        "workflow": project.get("workflow_description"),
        "problems": project.get("problems", []),
        "baseline_metrics": {
            "hours_per_week": baseline.get("hours_per_week"),
            "employees_involved": baseline.get("employees_involved"),
            "hourly_cost_usd": baseline.get("hourly_cost_usd"),
            "current_software_stack": baseline.get("current_software_stack"),
            "process_volume_per_month": baseline.get("process_volume_per_month"),
            "error_rate_percent": baseline.get("error_rate_percent"),
            "revenue_impact_usd_monthly": baseline.get("revenue_impact_usd_monthly"),
        },
    }
    user_text = (
        "Analyze this workflow and return the required JSON. "
        "Context:\n" + json.dumps(payload, indent=2)
    )

    resp = await chat.send_message(UserMessage(text=user_text))
    try:
        data = _extract_json(resp)
    except Exception as e:
        raise RuntimeError(f"Failed to parse LLM response: {e}\nRaw: {resp[:500]}")

    # Ensure ids on recommendations
    for rec in data.get("recommendations", []):
        if not rec.get("id"):
            rec["id"] = f"rec_{uuid.uuid4().hex[:8]}"
    return data
