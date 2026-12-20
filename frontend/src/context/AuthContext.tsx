import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from "../api/client";
import { authApi } from "../api/services";
import type { User } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: Record<string, string>) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await authApi.me();
      setUser(me);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    const handleExpired = () => {
      setUser(null);
    };
    window.addEventListener("voyageai:session-expired", handleExpired);
    return () => window.removeEventListener("voyageai:session-expired", handleExpired);
  }, [refreshUser]);

  const login = async (email: string, password: string): Promise<User> => {
    const data = await authApi.login({ email, password });
    setTokens(data.access, data.refresh);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: Record<string, string>): Promise<User> => {
    const data = await authApi.register(payload);
    setTokens(data.access, data.refresh);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    const refresh = getRefreshToken();
    try {
      if (refresh) {
        await authApi.logout(refresh);
      }
    } catch {
      // Ignore blacklist error on expired token during logout
    } finally {
      clearTokens();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
