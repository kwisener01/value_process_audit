"""Tavily web search + Claude synthesis for discovering latest AI tools."""
import os
import re
import json
import uuid
import httpx
from emergentintegrations.llm.chat import LlmChat, UserMessage


TAVILY_URL = "https://api.tavily.com/search"

SYNTHESIS_SYSTEM = """You distill live web search results into a curated list of AI tools
that solve a specific business workflow problem.

Given raw web search results, return ONLY valid JSON matching this exact schema
(no prose, no markdown fences):
{
  "tools": [
    {
      "name": string,
      "vendor": string,
      "category": string,
      "one_liner": string,
      "pricing_note": string,
      "url": string,
      "why_relevant": string,
      "recency_signal": string
    }
  ]
}

Rules:
- Return 6-10 distinct, real AI tools. Deduplicate aggressively.
- Prefer tools mentioned in the provided search results; only add widely-known
  tools as supplements if the search results are thin.
- Use the URL from the search result that best represents the tool's official site.
- If pricing is not stated in results, set pricing_note to "See vendor site".
- recency_signal should cite something from the results ("launched 2025", "trending 2026", "recent update", etc).
- Do NOT hallucinate features. If unsure, be generic ("AI automation platform").
- Output JSON only."""


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1:
        text = text[start : end + 1]
    return json.loads(text)


async def _tavily_search(query: str, api_key: str) -> dict:
    body = {
        "api_key": api_key,
        "query": query,
        "search_depth": "advanced",
        "include_answer": True,
        "max_results": 10,
        "topic": "general",
    }
    async with httpx.AsyncClient(timeout=45.0) as client:
        r = await client.post(TAVILY_URL, json=body)
        r.raise_for_status()
        return r.json()


async def discover_latest_tools(workflow: str, problems: list[str]) -> dict:
    """Tavily search → Claude synthesis → structured tools JSON."""
    data: dict = {"tools": []}
    tavily_key = os.environ.get("TAVILY_API_KEY")
    llm_key = os.environ.get("EMERGENT_LLM_KEY")
    if not tavily_key:
        raise RuntimeError("TAVILY_API_KEY missing")
    if not llm_key:
        raise RuntimeError("EMERGENT_LLM_KEY missing")

    # Compose a web query focused on recency; Tavily enforces a 400-char max on `query`.
    problems_str = "; ".join(problems[:3]) if problems else workflow
    query = f"latest AI tools 2025 2026 for {problems_str}. {workflow}"
    if len(query) > 380:
        query = query[:380]

    tav = await _tavily_search(query, tavily_key)
    raw_results = tav.get("results", [])
    answer = tav.get("answer", "")

    # Compact results for LLM context
    compact = [
        {
            "title": r.get("title"),
            "url": r.get("url"),
            "snippet": (r.get("content") or "")[:600],
        }
        for r in raw_results[:10]
    ]

    # Claude synthesis
    session_id = f"discover-{uuid.uuid4().hex[:6]}"
    chat = LlmChat(
        api_key=llm_key,
        session_id=session_id,
        system_message=SYNTHESIS_SYSTEM,
    ).with_model("anthropic", "claude-haiku-4-5-20251001")

    prompt = (
        f"Workflow: {workflow}\n\n"
        f"Problems: {problems_str}\n\n"
        f"Tavily answer summary: {answer}\n\n"
        f"Search results (raw):\n{json.dumps(compact, indent=2)}\n\n"
        "Return the required JSON now."
    )
    resp = await chat.send_message(UserMessage(text=prompt))
    try:
        data = _extract_json(resp)
    except Exception as e:
        return {
            "tools": [],
            "error": f"Synthesis parse failed: {e}",
            "raw": resp[:400],
        }

    # Attach citations from Tavily
    data["citations"] = [r.get("url") for r in raw_results if r.get("url")][:10]
    return data
