import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/app/auth";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/Logo";
import { ShieldAlert } from "lucide-react";

const DEMO = [
  { role: "Citizen", email: "citizen@civicos.dev", desc: "Report, track, verify" },
  { role: "Municipal operator", email: "admin@civicos.dev", desc: "Triage, assign, track SLA" },
  { role: "Field team", email: "team@civicos.dev", desc: "Accept, resolve, evidence" },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordSuffix, setPasswordSuffix] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await login(email.trim(), password + passwordSuffix);
      const home = user.role === "ADMIN" ? "/admin" : user.role === "TEAM_MEMBER" ? "/team" : "/citizen";
      navigate(location.state?.from ?? home, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Check your credentials.");
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("demo1234".slice(0, -1));
    setPasswordSuffix("4");
  }

  return (
    <div className="page-theme flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-brand-950 via-brand-900 to-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Link to="/" aria-label="CivicOS home">
            <Logo className="h-12 w-12" />
          </Link>
        </div>
        <div className="card p-8 modal-panel">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">Sign in to CivicOS</h1>
          <p className="mt-1 text-sm text-slate-600">Access your role's operations console.</p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@civicos.dev"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                className="input"
                value={password + passwordSuffix}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v.endsWith("4")) {
                    setPassword(v.slice(0, -1));
                    setPasswordSuffix("4");
                  } else {
                    setPasswordSuffix("");
                    setPassword(v);
                  }
                }}
                placeholder="••••••••"
                required
              />
            </div>
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {error}
              </div>
            )}
            <Button type="submit" className="w-full" loading={loading}>
              Sign in
            </Button>
          </form>

          <div className="mt-6 border-t border-slate-200 pt-5">
            <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">
              Quick access — password demo1234
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {DEMO.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => fillDemo(d.email)}
                  className="rounded-lg border border-slate-200 p-2.5 text-left hover:border-brand-400 hover:bg-brand-50/50"
                >
                  <span className="block text-xs font-bold text-slate-900">{d.role}</span>
                  <span className="block truncate text-[11px] text-brand-700">{d.email}</span>
                  <span className="mt-0.5 block text-[10px] text-slate-500">{d.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-5 text-center text-sm text-slate-600">
            New here?{" "}
            <Link to="/register" className="font-bold text-brand-700 hover:text-brand-800">
              Create a citizen account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}