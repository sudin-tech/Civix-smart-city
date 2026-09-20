import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "@/layouts/AppLayout";
import { RequireAuth, RequireRole, RoleHome } from "./guards";
import { LandingPage } from "@/pages/Landing";
import { LoginPage } from "@/pages/Login";
import { RegisterPage } from "@/pages/Register";
import { ReportDetailPage } from "@/pages/ReportDetailPage";
import { CitizenDashboard } from "@/pages/citizen/CitizenDashboard";
import { ReportCreatePage } from "@/pages/citizen/ReportCreatePage";
import { MyReportsPage } from "@/pages/citizen/MyReportsPage";
import { AdminDashboard } from "@/pages/admin/AdminDashboard";
import { IncidentQueuePage } from "@/pages/admin/IncidentQueuePage";
import { AdminMapPage } from "@/pages/admin/AdminMapPage";
import { AnalyticsPage } from "@/pages/admin/AnalyticsPage";
import { TeamsPage } from "@/pages/admin/TeamsPage";
import { AlertsPage } from "@/pages/admin/AlertsPage";
import { TeamDashboard } from "@/pages/team/TeamDashboard";
import { TeamMapPage } from "@/pages/team/TeamMapPage";
import { Root } from "@/Root";

const citizenRoutes = [
  { path: "/citizen", element: <CitizenDashboard /> },
  { path: "/citizen/new", element: <ReportCreatePage /> },
  { path: "/citizen/reports", element: <MyReportsPage /> },
  { path: "/citizen/reports/:id", element: <ReportDetailPage /> },
];

const adminRoutes = [
  { path: "/admin", element: <AdminDashboard /> },
  { path: "/admin/reports", element: <IncidentQueuePage /> },
  { path: "/admin/reports/:id", element: <ReportDetailPage /> },
  { path: "/admin/map", element: <AdminMapPage /> },
  { path: "/admin/analytics", element: <AnalyticsPage /> },
  { path: "/admin/teams", element: <TeamsPage /> },
  { path: "/admin/alerts", element: <AlertsPage /> },
];

const teamRoutes = [
  { path: "/team", element: <TeamDashboard /> },
  { path: "/team/tasks/:id", element: <ReportDetailPage /> },
  { path: "/team/map", element: <TeamMapPage /> },
];

export const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: "/", element: <LandingPage /> },
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: "/home", element: <RoleHome /> },
          {
            element: <AppLayout />,
            children: [
              {
                element: <RequireRole roles={["CITIZEN"]} />,
                children: citizenRoutes,
              },
              {
                element: <RequireRole roles={["ADMIN"]} />,
                children: adminRoutes,
              },
              {
                element: <RequireRole roles={["TEAM_MEMBER"]} />,
                children: teamRoutes,
              },
            ],
          },
        ],
      },
      { path: "*", element: <RootFallback /> },
    ],
  },
]);

function RootFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <p className="text-sm text-slate-500">
        Page not found. <a href="/" className="font-semibold text-brand-700">Go home</a>.
      </p>
    </div>
  );
}