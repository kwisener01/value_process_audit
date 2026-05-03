# Value Stream AI Mapper - PRD

## Original Problem Statement
SaaS web app where businesses/consultants enter a workflow + bottlenecks + baseline metrics. App uses AI to map problems to AI tool categories, recommend specific tools, fetch live "latest tools" from the web, compute three-scenario ROI, and generate a board-ready report.

Positioning: "Turn workflow problems into AI implementation plans with projected ROI."

## User Choices
- Stack: React + FastAPI + MongoDB
- LLM: Claude Haiku 4.5 via Emergent Universal LLM key (fast, < 30s per analyze)
- Web search: Tavily (sonar-style search) + Claude synthesis
- Auth: Emergent-managed Google OAuth → Bearer tokens in localStorage (cookies don't work behind Cloudflare wildcard CORS)
- Billing: Stripe Checkout (test mode)

## User Personas
1. Operator — internal innovation / ops lead
2. Consultant / agency — diagnosing client processes
3. Founder — sizing AI implementation upside

## Architecture
- React 19 + Tailwind + shadcn/ui + recharts + lenis
- FastAPI + Motor (Mongo)
- Integrations: emergentintegrations (Claude + Stripe), Tavily REST, Emergent OAuth
- PDF: WeasyPrint (server-side HTML→PDF, inline SVG charts, no headless browser)
- Design: Swiss High-Contrast — Cabinet Grotesk + IBM Plex Sans, Klein-blue primary #002FA7, scarlet accent #FF3B30

## Data Model
**Mongo collections**: users, user_sessions, projects, subscriptions, payment_transactions, tool_discoveries

## Implemented (v1.2 - Feb 2026)

### Phase 1 (MVP)
- Landing page (hero, features, how-it-works, CTA, lenis smooth scroll)
- Pricing page (3-tier)
- Public `/diagnose` route (no auth required, runs analysis + ROI inline)
- Emergent Google OAuth with Bearer-token auth
- Dashboard (project list + delete)
- 4-step New Analysis wizard (workflow / problems / baseline / analyze)
- Project detail page: tabs Recommendations | Latest tools | ROI | Rollout
  - Tiered recommendations (quick win / mid / advanced)
  - Live tool discovery (Tavily + Claude synthesis) with citations
  - Editable 3-scenario ROI with live recompute + charts
  - 30-60-90 rollout, risks, assumptions
- Boardroom-ready report page (HTML view)
- Settings page (profile + plan/usage + logout)

### Phase 2 (Feb 2026)
- **Stripe billing**: 3 plans (Starter free / Operator $49 / Consultant $199)
  - Starter limits: 3 projects/month, 5 tool-discovery runs/month
  - Operator/Consultant: unlimited
  - Enforcement via 402 Payment Required → toast + redirect to pricing
  - `/api/billing/{plans, me, checkout, status/{id}}` + `/api/webhook/stripe`
  - BillingReturn.jsx with polling UX
  - Graceful degradation when Stripe GET fails (Emergent proxy bug) — returns DB state + webhook still promotes
- **Native PDF export**: server-side WeasyPrint rendering at `/api/projects/{id}/report.pdf`
  - Inline SVG ROI bar chart + 12-mo cost line chart
  - Full KPI grid, rec table, 30/60/90, risks, assumptions, final reco
  - ~30KB PDF output, proper fonts, boardroom-ready
- **Public tool discovery** at `/api/public/discover-tools` — `/diagnose` results now also show 8 live Tavily-sourced AI tools + citations, non-blocking (runs in parallel with analyze)

## Backend Routes
- Auth: POST /api/auth/session, GET /api/auth/me, POST /api/auth/logout
- Projects: GET/POST /api/projects, GET/DELETE /api/projects/{id}
  - POST /api/projects/{id}/{analyze, discover-tools, roi}
  - GET /api/projects/{id}/report (JSON) + /api/projects/{id}/report.pdf
- Public: POST /api/public/{diagnose, discover-tools}
- Billing: GET /api/billing/{plans, me}, POST /api/billing/checkout, GET /api/billing/status/{id}
- Webhook: POST /api/webhook/stripe

## Test Status
- Iteration 3: 26/27 pass (96.3%). One failure was Emergent platform Stripe proxy (POST OK / GET 404 on same session_id) — fixed by graceful degradation: billing/status now returns DB state on Stripe GET failure; webhook promotes subscriptions on real payment.

## Known Platform Issues
- Emergent Stripe proxy `GET /stripe/v1/checkout/sessions/{id}` returns 404 for sessions that were created via `POST` at the same proxy. Workaround implemented: `/billing/status` checks our DB first, falls back to Stripe GET, and if that fails returns cached DB state with pending status instead of 502. Webhook handler is the source of truth for paid-promotion.

## Phase 3 (Feb 2026) — Fynix Rebrand + Sales-Led Hybrid
- Full rebrand to "Fynix Systems" (logo, colors, nav, footer)
- Legitimacy pages: About, Contact, Terms, Privacy, Refunds
- Global "Book a call" Calendly CTAs (https://calendly.com/kevinnwisener/30min)
- Email lead capture gate on public `/diagnose` PDF download
- **Pricing hybrid model**: Keep $49 Operator / $199 Consultant Stripe self-serve AND
  add "Custom Implementation" banner on /pricing with "Book a 30-min consult" → Calendly
  (for businesses that need bespoke integrations/rollout at variable pricing)

## P1 Backlog
- Fynix favicon pack (16x16, 32x32) from fynix-logo.png
- Subtle phoenix watermark on executive PDF report cover
- Admin `/admin/leads` dashboard to view captured `/diagnose` emails
- Industry templates (Home Services, Ecommerce, Real Estate, Ops-heavy Small Teams)
- Consultant white-label mode + client-facing share links
- Scenario comparison side-by-side viewer

## P2 Backlog
- CRM + Google Sheets export
- Team collaboration / comments / approval workflow
- Benchmark library by department
- Admin tool category management
- Auto-renewing Stripe subscriptions via Price IDs (current implementation is one-time monthly)

## Security & Production Notes
- Tokens in localStorage work fine behind Cloudflare's wildcard CORS but are XSS-vulnerable. When you move to a custom domain where frontend + backend share an origin, switch back to httpOnly cookies (5-minute change in `api.js`).
- All Mongo queries use `{"_id": 0}` projection. User isolation via `user_id` filters on every protected route.
- Stripe amounts are backend-only (never trusted from the client).
