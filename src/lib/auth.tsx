import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

type StaffRole = "admin" | "secretary";
type AuthContextValue = {
  user: User | null;
  session: Session | null;
  role: StaffRole | null;
  loading: boolean;
  demoMode: boolean;
  demoAuthenticated: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const demoMode = import.meta.env.VITE_DEMO_MODE === "true";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<StaffRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [demoAuthenticated, setDemoAuthenticated] = useState(false);

  useEffect(() => {
    if (demoMode) {
      setLoading(false);
      return;
    }
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
      setUser(data.session?.user ?? null);
      const appRole = data.session?.user.app_metadata?.role;
      setRole(appRole === "admin" || appRole === "secretary" ? appRole : null);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      const appRole = nextSession?.user.app_metadata?.role;
      setRole(appRole === "admin" || appRole === "secretary" ? appRole : null);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null);
    if (demoMode) {
      if (email.trim().toLowerCase() !== "demo@ifp.ht" || password !== "ifp-demo-2027") {
        throw new Error("Identifiants de démonstration invalides.");
      }
      setDemoAuthenticated(true);
      return;
    }
    if (!supabase || !isSupabaseConfigured) {
      throw new Error("Configurez les variables Supabase dans .env.local avant de vous connecter.");
    }
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) throw signInError;
    const appRole = data.user.app_metadata?.role;
    if (appRole !== "admin" && appRole !== "secretary") {
      await supabase.auth.signOut();
      throw new Error("Ce compte n'a pas de rôle IFP autorisé. Contactez l'administrateur.");
    }
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setRole(null);
    setDemoAuthenticated(false);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user, session, role: demoMode && demoAuthenticated ? "admin" : role, loading, demoMode, demoAuthenticated, error, signIn, signOut,
  }), [user, session, role, loading, demoAuthenticated, error, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}