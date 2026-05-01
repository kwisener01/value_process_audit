import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { LogOut, User2 } from "lucide-react";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function TopNav({ variant = "app" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogin = () => {
    const redirectUrl = window.location.origin + "/dashboard";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const handleStartFree = () => {
    navigate("/diagnose");
  };

  return (
    <header
      className="sticky top-0 z-40 bg-white/70 backdrop-blur-xl border-b border-border"
      data-testid="top-nav"
    >
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between">
        <Link
          to={user ? "/dashboard" : "/"}
          className="flex items-center gap-3 group"
          data-testid="brand-link"
        >
          <div className="w-8 h-8 bg-klein flex items-center justify-center">
            <span className="font-display font-black text-white text-lg leading-none">VS</span>
          </div>
          <span className="font-display font-bold tracking-tighter text-lg">
            Value Stream<span className="text-klein">.</span>AI
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-10 text-sm font-medium">
          {!user && (
            <>
              <a href="#features" className="hover:text-klein transition-colors" data-testid="nav-features">
                Features
              </a>
              <a href="#how" className="hover:text-klein transition-colors" data-testid="nav-how">
                How it works
              </a>
              <Link to="/pricing" className="hover:text-klein transition-colors" data-testid="nav-pricing">
                Pricing
              </Link>
            </>
          )}
          {user && (
            <>
              <Link to="/dashboard" className="hover:text-klein transition-colors" data-testid="nav-dashboard">
                Projects
              </Link>
              <Link to="/new" className="hover:text-klein transition-colors" data-testid="nav-new">
                New analysis
              </Link>
              <Link to="/pricing" className="hover:text-klein transition-colors" data-testid="nav-pricing">
                Pricing
              </Link>
              <Link to="/settings" className="hover:text-klein transition-colors" data-testid="nav-settings">
                Settings
              </Link>
            </>
          )}
        </nav>

        <div className="flex items-center gap-3">
          {!user ? (
            <>
              <button
                onClick={handleLogin}
                className="hidden sm:inline-flex items-center text-sm font-medium hover:text-klein"
                data-testid="nav-login-btn"
              >
                Log in
              </button>
              <button
                onClick={handleStartFree}
                className="inline-flex items-center gap-2 bg-ink text-white px-4 h-10 text-sm font-medium hover:bg-klein transition-colors"
                data-testid="nav-cta-btn"
              >
                Start free
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate("/new")}
                className="hidden sm:inline-flex items-center gap-2 bg-ink text-white px-4 h-10 text-sm font-medium hover:bg-klein transition-colors"
                data-testid="nav-new-analysis-btn"
              >
                New analysis
              </button>
              <div className="flex items-center gap-2 border border-border pl-2 pr-1 h-10">
                {user.picture ? (
                  <img src={user.picture} alt="" className="w-7 h-7 object-cover" />
                ) : (
                  <div className="w-7 h-7 bg-paper flex items-center justify-center">
                    <User2 className="w-4 h-4 text-muted-foreground" />
                  </div>
                )}
                <span className="hidden md:inline text-sm max-w-[120px] truncate" data-testid="nav-user-name">
                  {user.name || user.email}
                </span>
                <button
                  onClick={logout}
                  className="w-8 h-8 flex items-center justify-center hover:bg-paper"
                  title="Log out"
                  data-testid="nav-logout-btn"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
