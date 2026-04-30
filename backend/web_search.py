"""Perplexity Sonar web search for discovering latest AI tools."""
import os
import re
import json
import httpx


PPLX_URL = "https://api.perplexity.ai/chat/completions"

DISCOVERY_SYSTEM = """You are an AI tooling researcher. Given a business workflow and its problems,
search the live web and return the MOST CURRENT, relevant AI tools and platforms that could help.

Return ONLY valid JSON matching this schema:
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
- Return 6-10 tools, prioritizing ones that are newer, recently launched, or trending in 2025/2026.
- Use the most recent web sources.
- Use canonical vendor URLs.
- Do NOT hallucinate pricing; if unsure, set pricing_note to "See vendor site".
- Output JSON only, no markdown."""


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


async def discover_latest_tools(workflow: str, problems: list[str]) -> dict:
    """Use Perplexity Sonar to fetch recent AI tools."""
    api_key = os.environ.get("PERPLEXITY_API_KEY")
    if not api_key:
        raise RuntimeError("PERPLEXITY_API_KEY missing")

    user_prompt = (
        f"Business workflow: {workflow}\n\n"
        f"Problems to solve: {'; '.join(problems)}\n\n"
        "Find the most current AI tools, platforms, and agents (2025-2026) that address these problems. "
        "Favor recently launched, trending, or well-reviewed tools. Include both established leaders and new entrants."
    )

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    body = {
        "model": "sonar",
        "messages": [
            {"role": "system", "content": DISCOVERY_SYSTEM},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.2,
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        r = await client.post(PPLX_URL, headers=headers, json=body)
        r.raise_for_status()
        resp = r.json()

    content = resp["choices"][0]["message"]["content"]
    citations = resp.get("citations") or resp.get("search_results") or []
    try:
        data = _extract_json(content)
    except Exception as e:
        # fallback: return empty with raw so frontend can show notice
        return {"tools": [], "error": f"Parse failed: {e}", "raw": content[:400]}

    if isinstance(citations, list):
        data["citations"] = [
            c if isinstance(c, str) else c.get("url") or c.get("link") or ""
            for c in citations
        ][:10]
    return data
