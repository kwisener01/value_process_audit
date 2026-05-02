# Value Stream AI Mapper — Deploy Checklist

**Product**: Fynix · Value Stream AI Mapper
**Business**: Fynix Systems LLC
**Stripe**: LIVE mode (secret key `sk_live_...` active as of Feb 2026)

---

## 🚨 Read these BEFORE pointing real customers at the app

### 1. Stripe webhook (REQUIRED for live)
Live-mode async payments (Klarna, bank debits, Link with delayed capture) won't activate a subscription through polling alone. Without a webhook, a user who pays via Klarna could be charged but never see their Operator/Consultant plan activate.

- [ ] Go to https://dashboard.stripe.com/webhooks (**confirm top-right is set to Live mode, not Test**)
- [ ] Click **Add endpoint**
- [ ] URL: `https://<your-deployed-domain>/api/webhook/stripe`
- [ ] Events to select:
  - `checkout.session.completed`
  - `checkout.session.async_payment_succeeded`
  - `checkout.session.expired`
- [ ] After creating, click **Reveal** next to **Signing secret** → copy `whsec_...`
- [ ] Send the `whsec_...` to me → I'll add it to `/app/backend/.env` as `STRIPE_WEBHOOK_SECRET` and enable signature verification

### 2. Auto-renewing subscriptions (STRONGLY recommended)
Current state: each $49/$199 purchase grants 30 days of access. After 30 days, access reverts to Starter until the user manually re-purchases. This is NOT what most SaaS users expect.

To switch to real auto-renewing subscriptions:
- [ ] In Stripe Dashboard (Live mode), go to **Products → Add product**
  - Product: "Operator"; Price: $49.00 USD **recurring monthly**
  - Product: "Consultant"; Price: $199.00 USD **recurring monthly**
- [ ] Copy each resulting **price ID** (format: `price_1Abc...`)
- [ ] Send me both price IDs → I'll swap the checkout call from `amount=49` to `stripe_price_id="price_1Abc..."` with `mode=subscription`, and add a `customer.subscription.updated/deleted` webhook handler so cancellations flip users back to Starter automatically

### 3. Stripe business settings
- [ ] Stripe Dashboard → **Settings → Business details** → complete all fields (required for payouts)
- [ ] Stripe Dashboard → **Settings → Branding** → upload Fynix logo + set primary color (`#002FA7`)
- [ ] Stripe Dashboard → **Settings → Public details** → link Terms: `https://<your-domain>/terms` and Privacy: `https://<your-domain>/privacy`
- [ ] Stripe Dashboard → **Payouts** → confirm bank account is verified

### 4. Domain & DNS
- [ ] Acquire a custom domain (recommend `app.fynix.systems` for this product, keeping `fynix.systems` for the consulting landing page)
- [ ] Point DNS to the Emergent deployment (or your chosen host)
- [ ] Update these places once you have the final domain:
  - The Stripe webhook URL (step 1 above)
  - `REACT_APP_BACKEND_URL` in `/app/frontend/.env`
  - Privacy/Terms email references if you move off `hello@fynix.systems`

### 5. Auth (when off preview URL)
- [ ] Currently uses Bearer tokens in `localStorage` because Cloudflare's wildcard CORS on preview URLs blocks cookies. Once you're on a custom domain where frontend + backend share an origin, I'd recommend switching back to **httpOnly cookies** (5-min change in `api.js`) for XSS protection.

### 6. Email / support
- [ ] Set up `hello@fynix.systems` to actually receive mail (Google Workspace, Fastmail, etc.)
- [ ] Consider adding a shared inbox for `billing@fynix.systems` for refund requests
- [ ] Contact form (`/contact`) currently writes to the `leads` collection — add an email notifier (Resend/SendGrid) so you actually see them

### 7. Legal & compliance
- [x] Terms of Service published at `/terms`
- [x] Privacy Policy published at `/privacy`
- [x] Refund Policy published at `/refunds`
- [x] Contact page at `/contact`
- [x] About page at `/about`
- [ ] Confirm the **governing state** in Terms §14 matches your LLC registration state
- [ ] (Optional) Review pages with a lawyer before high-volume launch
- [ ] Make sure Stripe checkout links to both Terms and Privacy (Settings → Public details)

### 8. Observability before launch
- [ ] Sentry or equivalent error reporting on the backend — currently errors only go to `/var/log/supervisor/backend.err.log`
- [ ] Uptime monitoring (UptimeRobot, Better Stack) on `/api/` health endpoint
- [ ] Set up Stripe email notifications for failed payments / chargebacks

### 9. AI cost ceiling
- [ ] Emergent Universal Key budget: check **Profile → Universal Key** and enable auto top-up, OR set a monthly spend alert
- [ ] Tavily: monitor usage at https://app.tavily.com — free tier = 1,000 searches/month; move to paid before you hit it

### 10. Data backups
- [ ] Confirm MongoDB backup strategy in production (Emergent should handle this but verify)
- [ ] Export the `leads` collection periodically (CSV or to a CRM) so you actually action them

---

## Cost of goods sold (per-call, verified Feb 2026)

| Flow | Cost | Notes |
|---|---|---|
| Full signed-in analysis (/analyze + /discover-tools + /roi) | **~$0.026** | ~1.2¢ Claude + ~1.4¢ Tavily+Claude |
| Anonymous /diagnose only | **~$0.012** | ~1.2¢ Claude |
| Anonymous /diagnose + discover-tools | **~$0.026** | same as above |
| PDF generation | **$0.00** | local WeasyPrint |

Margin math: even a single **Operator $49** subscription covers ~1,900 full analyses of API cost → essentially 100% gross margin once infra is covered.

---

## Reminder trigger
When the user says any of: "deploy", "going live", "ready to launch", "publish" — surface this entire checklist and walk through the open items starting from the top.
