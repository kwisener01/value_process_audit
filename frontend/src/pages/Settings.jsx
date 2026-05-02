import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import TopNav from "@/components/TopNav";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { LogOut, Sparkles } from "lucide-react";

export default function Settings() {
  const { user, logout } = useAuth();
  const [me, setMe] = useState(null);

  useEffect(() => {
    api.get("/billing/me").then((r) => setMe(r.data)).catch(() => {});
  }, []);

  const plan = me?.plan;
  const usage = me?.usage;

  return (
    <div className="min-h-screen bg-white" data-testid="settings-page">
      <TopNav />
      <main className="max-w-[900px] mx-auto px-6 lg:px-10 py-14">
        <div className="overline mb-3">/ Settings</div>
        <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter mb-10">
          Account
        </h1>

        <div className="border border-border p-8 mb-8">
          <div className="flex items-center gap-5">
            {user?.picture ? (
              <img src={user.picture} alt="" className="w-16 h-16 object-cover border border-border" />
            ) : (
              <div className="w-16 h-16 bg-paper" />
            )}
            <div>
              <div className="font-display font-bold text-xl tracking-tight" data-testid="settings-name">
                {user?.name || "—"}
              </div>
              <div className="text-sm text-muted-foreground" data-testid="settings-email">
                {user?.email}
              </div>
            </div>
          </div>
        </div>

        <div className="border border-ink p-8 mb-8" data-testid="settings-plan">
          <div className="flex items-start justify-between gap-6 flex-wrap">
            <div>
              <div className="overline mb-3">Subscription</div>
              <div className="flex items-baseline gap-3 mb-2">
                <span className="font-display font-black text-3xl tracking-tighter">
                  {plan?.name || "Starter"}
                </span>
                {plan?.amount_usd > 0 && (
                  <span className="text-sm font-mono text-muted-foreground">
                    ${plan.amount_usd.toFixed(0)} / month
                  </span>
                )}
              </div>
              {usage && (
                <div className="text-sm text-muted-foreground font-mono">
                  This month: {usage.projects_this_month} projects
                  {plan?.limits?.projects_per_month != null && ` / ${plan.limits.projects_per_month}`}
                  {" · "}
                  {usage.discover_tools_this_month} tool runs
                  {plan?.limits?.discover_tools_per_month != null && ` / ${plan.limits.discover_tools_per_month}`}
                </div>
              )}
            </div>
            <Link
              to="/pricing"
              className="inline-flex items-center gap-2 bg-klein text-white h-11 px-5 text-sm font-medium hover:bg-kleinHover"
              data-testid="settings-upgrade"
            >
              <Sparkles className="w-4 h-4" />
              {plan?.id === "starter" ? "Upgrade" : "Manage plans"}
            </Link>
          </div>
        </div>

        <div className="border border-border p-8">
          <div className="overline mb-3">Session</div>
          <p className="text-sm text-muted-foreground mb-5">
            Signed in via Google (7-day session).
          </p>
          <button
            onClick={logout}
            className="inline-flex items-center gap-2 border border-scarlet text-scarlet h-10 px-4 text-sm font-medium hover:bg-scarlet hover:text-white transition-colors"
            data-testid="settings-logout-btn"
          >
            <LogOut className="w-4 h-4" /> Log out
          </button>
        </div>
      </main>
    </div>
  );
}
