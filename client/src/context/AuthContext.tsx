import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { User } from "../types";
import api, { getErrorMessage, TOKEN_KEY, USER_KEY } from "../lib/api";

export interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (userData: Partial<User>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// read the saved user safely (bad JSON must not crash the app)
const readSavedUser = (): User | null => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
};

// the backend sends "id" on login and "_id" on /me
const normalizeUser = (data: any): User => ({ ...data, id: data.id ?? data._id });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(readSavedUser);
  const [loading, setLoading] = useState<boolean>(!!localStorage.getItem(TOKEN_KEY));

  const saveUser = (u: User) => {
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    setUser(u);
  };

  const saveSession = (newToken: string, newUser: User) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    saveUser(normalizeUser(newUser));
  };

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  // on page load: confirm the saved token is still valid
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setLoading(false);
      return;
    }

    api
      .get("/auth/me")
      .then(({ data }) => saveUser(normalizeUser(data)))
      .catch((err) => {
        // 401 is already handled by the api interceptor; clear state on any failure
        if (err?.response?.status === 401) logout();
      })
      .finally(() => setLoading(false));
  }, [logout]);

  const login = async (email: string, password: string) => {
    try {
      const { data } = await api.post("/auth/login", { email, password });
      saveSession(data.token, data.user);
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  };

  const register = async (name: string, email: string, password: string) => {
    try {
      const { data } = await api.post("/auth/register", { name, email, password });
      saveSession(data.token, data.user);
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  };

  const updateUser = async (userData: Partial<User>) => {
    try {
      const { data } = await api.put("/auth/profile", userData);
      saveUser(normalizeUser(data));
    } catch (err) {
      throw new Error(getErrorMessage(err));
    }
  };

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout, updateUser }),
    [user, token, loading, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;