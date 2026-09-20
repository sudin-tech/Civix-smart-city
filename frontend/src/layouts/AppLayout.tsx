import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "@/app/auth";
import { DASHBOARD_BY_ROLE } from "@/app/guards";
import { NotificationBell } from "@/components/NotificationBell";
import { HeaderLogo } from "@/components/Logo";
import { roleName } from "@/utils/roles";
import {
  ArrowUp,
  Bell,
  BarChart3,
  ClipboardList,
  Home,
  LogOut,
  Map as MapIcon,
  PlusCircle,
  Shield,
  Users,
  Wrench,
} from "lucide-react";

function navItems(role: string) {
  if (role === "ADMIN") {
    return [
      { to: "/admin", label: "Operations", icon: Home },
      { to: "/admin/reports", label: "Incident queue", icon: ClipboardList },
      { to: "/admin/map", label: "Incident map", icon: MapIcon },
      { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
      { to: "/admin/teams", label: "Field teams", icon: Users },
      { to: "/admin/alerts", label: "Alerts", icon: Bell },
    ];
  }
  if (role === "TEAM_MEMBER") {
    return [
      { to: "/team", label: "My tasks", icon: Wrench },
      { to: "/team/map", label: "Field map", icon: MapIcon },
    ];
  }
  return [
    { to: "/citizen", label: "Overview", icon: Home },
    { to: "/citizen/new", label: "Report a problem", icon: PlusCircle },
    { to: "/citizen/reports", label: "My reports", icon: ClipboardList },
  ];
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  if (!user) return null;

  const items = navItems(user.role);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 lg:px-8">
          <NavLink to={DASHBOARD_BY_ROLE[user.role]} className="flex items-center" aria-label="Civix home">
            <HeaderLogo />
          </NavLink>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    isActive ? "bg-brand-50 text-brand-800" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`
                }
              >
                <item.icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <div className="hidden items-center gap-2 sm:flex">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">
                {user.full_name.charAt(0).toUpperCase()}
              </div>
              <div className="leading-tight">
                <p className="text-sm font-bold text-slate-900">{user.full_name}</p>
                <p className="text-xs text-slate-500">{roleName(user.role)}</p>
              </div>
            </div>
            <button
              onClick={() => {
                logout();
                navigate("/");
              }}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Sign out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {user.role === "ADMIN" && (
        <div className="border-b border-brand-900/20 bg-brand-950 px-4 py-1.5 text-xs text-brand-100/90">
          <div className="mx-auto flex max-w-7xl items-center">
            <Shield className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
            Municipal operator view · {user.municipality_name ?? "NAGPUR"}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">
        <div key={location.pathname} className="page-theme">
          <Outlet />
        </div>
      </main>
      <div className="pt-12 lg:hidden" aria-hidden="true" />
      <BackToTop />
      <AppLayoutMobileNav />
    </div>
  );
}

function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 420);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Back to top"
      title="Back to top"
      className={`fixed bottom-20 right-4 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-lift transition-[opacity,transform,color] duration-200 hover:text-brand-700 lg:bottom-6 lg:right-6 ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
      }`}
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

export function AppLayoutMobileNav() {
  const { user } = useAuth();
  if (!user) return null;
  const items = navItems(user.role);
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white px-2 py-2 lg:hidden"
      aria-label="Mobile primary"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `flex flex-col items-center gap-0.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold ${
              isActive ? "text-brand-800" : "text-slate-500"
            }`
          }
        >
          <item.icon className="h-5 w-5" aria-hidden="true" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}