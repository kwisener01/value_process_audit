import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { api, setToken } from "@/lib/api";

export default function AuthCallback() {
  const navigate = useNavigate();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const hash = window.location.hash || "";
    const match = hash.match(/session_id=([^&]+)/);
    const sessionId = match ? decodeURIComponent(match[1]) : null;

    (async () => {
      if (!sessionId) {
        navigate("/", { replace: true });
        return;
      }
      try {
        const { data } = await api.post("/auth/session", { session_id: sessionId });
        if (data?.session_token) setToken(data.session_token);
        navigate("/dashboard", { replace: true, state: { user: data.user } });
      } catch (err) {
        console.error("Auth exchange failed", err);
        navigate("/", { replace: true });
      }
    })();
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-white" data-testid="auth-callback">
      <div className="flex items-center gap-3 text-ink">
        <div className="w-4 h-4 border-2 border-klein border-t-transparent animate-spin" />
        <span className="font-mono text-sm">Signing you in…</span>
      </div>
    </div>
  );
}
