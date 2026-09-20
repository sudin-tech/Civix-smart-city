import { Outlet } from "react-router-dom";
import { AuthProvider } from "@/app/auth";

export function Root() {
  return (
    <div className="min-h-screen bg-slate-50">
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </div>
  );
}