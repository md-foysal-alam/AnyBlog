import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { api } from "../api/auth.js";

const AuthContext = createContext(null);
const TOKEN_KEY = "anyblog_token";
const EMPTY_STATS = { totalPosts: 0, publishedPosts: 0, draftPosts: 0 };

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [account, setAccount] = useState(null);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [myPosts, setMyPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  // FIX: lets the UI show a "couldn't load, retry" screen when token exists but account failed to load
  const [loadError, setLoadError] = useState(null);

  // FIX: one place to wipe everything so no data leaks between users
  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setAccount(null);
    setStats(EMPTY_STATS);
    setMyPosts([]);
    setLoadError(null);
  }, []);

  const loadUser = useCallback(async (authToken) => {
    try {
      const res = await api.me(authToken);
      setAccount(res.data.account);
      setStats(res.data.stats);
      setMyPosts(res.data.posts);
      setLoadError(null);
      return res.data;
    } catch (err) {
      console.error("Auth load failed:", err.message);
      if (err.status === 401) {
        clearSession(); // only log out when the server explicitly says so
      } else {
        setLoadError(err.message || "Couldn't load your account.");
      }
    }
  }, [clearSession]);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setAccount(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    loadUser(token).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [token, loadUser]);

  const signIn = useCallback((newToken, accountData) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    if (accountData) setAccount(accountData);
  }, []);

  const signOut = useCallback(async () => {
    try {
      if (token) await api.logout(token);
    } catch { /* ignore */ }
    clearSession();
  }, [token, clearSession]);

  const refreshAccount = useCallback(() => loadUser(token), [loadUser, token]);

  const value = useMemo(
    () => ({ token, account, stats, myPosts, loading, loadError, signIn, signOut, refreshAccount }),
    [token, account, stats, myPosts, loading, loadError, signIn, signOut, refreshAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}