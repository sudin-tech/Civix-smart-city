import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/services/endpoints";
import { getToken, setToken } from "@/services/api";
import type { Role, User } from "@/types";

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: { email: string; password: string; full_name: string; ward?: string }) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function requireRole(user: User | null, roles: Role[]): boolean {
  return user !== null && roles.includes(user.role);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setTokenState] = useState<string | null>(getToken());

  const handleUnauthorized = useCallback(() => {
    setToken(null);
    setTokenState(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    window.addEventListener("civicos:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("civicos:unauthorized", handleUnauthorized);
  }, [handleUnauthorized]);

  const me = useQuery({
    queryKey: ["me"],
    queryFn: authApi.me,
    enabled: token !== null,
    retry: false,
  });

  const loginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (res) => {
      setToken(res.access_token);
      setTokenState(res.access_token);
      queryClient.setQueryData(["me"], res.user);
    },
  });

  const registerMutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: (res) => {
      setToken(res.access_token);
      setTokenState(res.access_token);
      queryClient.setQueryData(["me"], res.user);
    },
  });

  const logout = useCallback(() => {
    setToken(null);
    setTokenState(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<AuthState>(
    () => ({
      user: me.data ?? null,
      token,
      isLoading: me.isLoading,
      login: (email, password) => loginMutation.mutateAsync({ email, password }).then((r) => r.user),
      register: (payload) => registerMutation.mutateAsync(payload).then((r) => r.user),
      logout,
    }),
    [me.data, me.isLoading, token, loginMutation, registerMutation, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}