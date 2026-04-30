# Value Stream AI Mapper - PRD

## Original Problem Statement
SaaS web app where businesses/consultants enter a workflow + bottlenecks + baseline metrics. App uses AI to map problems to AI tool categories, recommend specific tools, fetch live "latest tools" from the web, compute three-scenario ROI, and generate a board-ready report.

Positioning: "Turn workflow problems into AI implementation plans with projected ROI."

## User Choices (locked in)
- Stack: React + FastAPI + MongoDB
- LLM: Claude Sonnet 4.5 via Emergent Universal LLM key
- Web search: Perplexity Sonar (live)
- Auth: Emergent-managed Google OAuth
- Stripe + native PDF: Phase 2 (MVP uses browser print-to-PDF)

## User Personas
1. **Operator** — internal innovation / ops lead analyzing own workflows
2. **Consultant / agency** — diagnosing client processes for AI implementation projects
3. **Founder** — sizing AI implementation upside for board / investors

## Architecture
- Frontend: React 19 + Tailwind + shadcn/ui + recharts + lenis
- Backend: FastAPI + Motor (Mongo)
- Integrations: emergentintegrations (Claude), Perplexity REST (sonar), Emergent OAuth
- Design: Swiss & High-Contrast — Cabinet Grotesk + IBM Plex Sans, primary #002FA7, accent #FF3B30

## Data Model
**Mongo collections**: users, user_sessions, projects (embeds: problems[], baseline{}, recommendations[], rollout_plan{}, latest_tools{}, roi_result{}, root_causes[], risks[], assumptions[]).

## Implemented (v1.0 - Feb 2026)
- Landing page (hero, features, how-it-works, CTA, lenis smooth scroll)
- Pricing page (3-tier static)
- Emergent Google OAuth (cookie-based session, /api/auth/session, /me, /logout)
- Dashboard (project list + delete)
- New analysis wizard (4 steps: workflow, problems, baseline, analyze)
- Project detail page with tabs: Recommendations | Latest tools | ROI | Rollout
  - Tiered recommendations (quick win / mid / advanced) with fit score, pros/cons, tools, weeks
  - Live tool discovery feed (Perplexity Sonar) with citations
  - ROI panel with 3 scenarios + editable assumptions (live recompute) + bar/line charts
  - 30-60-90 rollout, risks, assumptions
- Boardroom-ready report page (cover, KPIs, charts, rec table, rollout, risks, final reco) with print-to-PDF
- Settings page (profile + logout)
- Backend graceful 502 mapping for upstream LLM/Perplexity quota issues

## Backend Routes
- POST /api/auth/session, GET /api/auth/me, POST /api/auth/logout
- GET/POST /api/projects, GET/DELETE /api/projects/{id}
- POST /api/projects/{id}/analyze (Claude)
- POST /api/projects/{id}/discover-tools (Perplexity)
- POST /api/projects/{id}/roi (deterministic)
- GET /api/projects/{id}/report

## Test Status (iteration 1)
13/17 pytest pass. 4 failures all from external credential exhaustion (Perplexity 401 insufficient_quota, Emergent LLM Universal Key budget exceeded). Backend code itself is correct — _id projection clean, cross-user isolation enforced, ROI deterministic. Action: user must top up Universal Key (Profile → Universal Key → Add Balance) AND refresh Perplexity key.

## P0 Backlog
- Top up Emergent Universal Key + Perplexity quota (user action)
- Re-run testing agent after credentials work
- Frontend e2e test pass (auth callback → wizard → analyze → report)

## P1 Backlog
- Stripe billing for Operator + Consultant tiers
- Native PDF export (server-side via WeasyPrint or playwright)
- Industry templates (real estate, legal, recruiting, ecommerce…)
- Consultant white-label mode + client share links

## P2 Backlog
- CRM + Google Sheets export
- Team collaboration / comments / approval workflow
- Benchmark library by department
- Admin tool category management
