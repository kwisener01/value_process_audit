import TopNav from "@/components/TopNav";
import { useAuth } from "@/context/AuthContext";
import { LogOut } from "lucide-react";

export default function Settings() {
  const { user, logout } = useAuth();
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

        <div className="border border-border p-8 mb-8">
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

        <div className="border border-border p-8">
          <div className="overline mb-3">Plan</div>
          <div className="flex items-center justify-between">
            <div>
              <div className="font-display font-bold text-lg">Starter</div>
              <div className="text-sm text-muted-foreground">Free · unlimited during MVP</div>
            </div>
            <a
              href="/pricing"
              className="inline-flex items-center bg-ink text-white h-10 px-4 text-sm font-medium hover:bg-klein"
            >
              See plans
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
