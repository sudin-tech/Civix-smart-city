import { Link } from "react-router-dom";
import { HeaderLogo } from "@/components/Logo";
import { ReportMap } from "@/components/ReportMap";
import { KTM_CENTER } from "@/utils/geo";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  CloudFog,
  Gauge,
  MapPin,
  ScanSearch,
  TrafficCone,
  Trash2,
  Trees,
  Users2,
  Waves,
  Wrench,
} from "lucide-react";

const LOOP = [
  { icon: MapPin, title: "Report", text: "Citizens report with photo, map pin and category-specific details." },
  { icon: Gauge, title: "Prioritize", text: "An explainable engine scores severity from answers and evidence." },
  { icon: ScanSearch, title: "Assign", text: "The right field team is recommended from category, ward and load." },
  { icon: Wrench, title: "Resolve", text: "Teams accept, act and upload after-photos as they work." },
  { icon: ClipboardCheck, title: "Verify", text: "The reporting citizen confirms the problem is actually fixed." },
  { icon: AlertCircle, title: "Measure", text: "SLAs, hotspots and impact analytics close the loop." },
];

const CATEGORIES = [
  { code: "WASTE", label: "Waste & illegal dumping", icon: Trash2 },
  { code: "WATER_DRAINAGE", label: "Water & drainage", icon: Waves },
  { code: "AIR_POLLUTION", label: "Air pollution", icon: CloudFog },
  { code: "GREEN_SPACE", label: "Green space & nature", icon: Trees },
  { code: "ENVIRONMENTAL_HAZARD", label: "Environmental hazard", icon: AlertTriangle },
  { code: "ROAD_OBSTRUCTION", label: "Road obstruction", icon: TrafficCone },
];

const DECORATIVE_MARKERS = [
  { id: 1, latitude: 27.715, longitude: 85.32, priority: "CRITICAL" as const },
  { id: 2, latitude: 27.705, longitude: 85.345, priority: "HIGH" as const },
  { id: 3, latitude: 27.732, longitude: 85.365, priority: "MEDIUM" as const },
  { id: 4, latitude: 27.665, longitude: 85.31, priority: "HIGH" as const },
  { id: 5, latitude: 27.76, longitude: 85.42, priority: "LOW" as const },
  { id: 6, latitude: 27.7172, longitude: 85.324, priority: "CRITICAL" as const },
];

export function LandingPage() {
  return (
    <div className="page-theme min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 lg:px-8">
          <HeaderLogo />
          <nav className="flex items-center gap-2" aria-label="Site">
            <Link to="/login" className="btn-secondary">Sign in</Link>
            <Link to="/register" className="btn-primary">Get started</Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 py-16 lg:grid-cols-2 lg:px-8 lg:py-24">
          <div className="hero-enter">
            <h1 className="font-display text-5xl font-bold leading-[1.04] tracking-tight text-slate-900 sm:text-6xl">
              From environmental problem to{" "}
              <span className="text-brand-700">measurable action.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
              Civix connects citizens, municipal operators and field teams in one response loop —
              every report scored, assigned, resolved, verified and measured.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/register" className="btn-primary btn-lg">
                Start as a citizen
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/login" className="btn-secondary btn-lg">
                View the console
              </Link>
            </div>
          </div>

          <div className="relative hero-enter" style={{ animationDelay: "140ms" }}>
            <div className="overflow-hidden rounded-2xl bg-white p-3 shadow-lift">
              <div className="flex items-center justify-between gap-2 px-2 pb-2">
                <p className="text-sm font-bold text-slate-800">Live incidents — near you</p>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="badge bg-red-50 text-red-700">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
                    Live feed
                  </span>
                  <span className="badge bg-brand-800 text-white">6-step loop</span>
                </div>
              </div>
              <ReportMap
                height="h-80"
                center={KTM_CENTER}
                zoom={11}
                markers={DECORATIVE_MARKERS}
                interactive={false}
              />
            </div>
          </div>
        </section>

        {/* The loop */}
        <section id="loop" className="scroll-mt-16 border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 lg:px-8 lg:py-20">
            <h2 className="max-w-2xl font-display text-3xl font-bold tracking-tight text-slate-900 lg:text-4xl">
              Every incident moves through one disciplined pipeline.
            </h2>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {LOOP.map((step, i) => (
                <div
                  key={step.title}
                  className="card relative p-5 card-hover"
                >
                  <span className="absolute right-4 top-4 font-display text-4xl font-bold text-brand-900/10">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-700 text-white">
                    <step.icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-slate-900">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Categories */}
        <section id="categories" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16 lg:px-8 lg:py-20">
          <h2 className="max-w-2xl font-display text-3xl font-bold tracking-tight text-slate-900 lg:text-4xl">
            Built for the environmental problems of a city.
          </h2>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((c) => (
              <div key={c.code} className="card flex items-center gap-3 p-4 card-hover">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <c.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-bold text-slate-900">{c.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Personas */}
        <section id="roles" className="scroll-mt-16 bg-brand-950">
          <div className="mx-auto max-w-6xl px-4 py-16 lg:px-8 lg:py-20">
            <h2 className="max-w-2xl font-display text-3xl font-bold tracking-tight text-white lg:text-4xl">
              Three roles, one shared picture of the city.
            </h2>
            <div className="mt-10 grid gap-5 lg:grid-cols-3">
              {[
                {
                  icon: MapPin,
                  title: "Citizens",
                  text: "Report in under a minute from a phone, add photos on location, and verify the fix when it lands.",
                },
                {
                  icon: Users2,
                  title: "Municipal operators",
                  text: "Triage a scored queue, redistribute work across field teams, and watch SLAs without spreadsheets.",
                },
                {
                  icon: Wrench,
                  title: "Field teams",
                  text: "A focused task list per team — accept, act, upload after-evidence and close the case.",
                },
              ].map((p) => (
                <div key={p.title} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/20 text-brand-200">
                    <p.icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-xl font-bold text-white">{p.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-brand-100/80">{p.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 lg:px-8">
          <div className="grid gap-10 py-12 lg:grid-cols-2 lg:items-start">
            <div>
              <HeaderLogo />
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600">
                One municipal response loop for environmental problems — reported, prioritised,
                assigned, resolved, verified and measured in the open.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-x-10 gap-y-8 lg:justify-self-end">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Explore</h4>
                <ul className="mt-3 space-y-2 text-sm">
                  <li>
                    <a href="#loop" className="text-slate-600 transition-colors hover:text-brand-700">The response loop</a>
                  </li>
                  <li>
                    <a href="#categories" className="text-slate-600 transition-colors hover:text-brand-700">What can be reported</a>
                  </li>
                  <li>
                    <a href="#roles" className="text-slate-600 transition-colors hover:text-brand-700">Roles</a>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Get started</h4>
                <ul className="mt-3 space-y-2 text-sm">
                  <li>
                    <Link to="/register" className="text-slate-600 transition-colors hover:text-brand-700">Report a problem</Link>
                  </li>
                  <li>
                    <Link to="/login" className="text-slate-600 transition-colors hover:text-brand-700">Sign in</Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>
          <div className="border-t border-slate-200 py-6">
            <p className="text-xs text-slate-500">© {new Date().getFullYear()} Civix. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}