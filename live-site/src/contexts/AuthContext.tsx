import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isReady: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  isReady: false,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isReady, setIsReady] = useState(false);

  const initialSessionResolvedRef = useRef(false);
  const authEventVersionRef = useRef(0);

  const applySession = useCallback((nextSession: Session | null) => {
    // Only update session state when the access_token actually changes
    // This prevents re-renders from TOKEN_REFRESHED events that just rotate the token
    setSession((prev) => {
      if (prev?.access_token === nextSession?.access_token) return prev;
      return nextSession;
    });
    // Only update user state when the identity actually changes
    setUser((prev) => {
      const nextUser = nextSession?.user ?? null;
      if (prev?.id === nextUser?.id) return prev;
      return nextUser;
    });
    setIsReady(true);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;

      authEventVersionRef.current += 1;

      // Recovery sessions are NO LONGER suppressed here. The reset-password
      // email link should auto-sign-in the user so they land directly on
      // /dashboard?focus=password with an active session — that lets
      // ProtectedRoute admit them and PasswordChangeCard call
      // `supabase.auth.updateUser({ password })` against the live session.
      //
      // The recovery flag (`password_recovery_in_progress`) stays in
      // sessionStorage and is enforced downstream by:
      //   - DashboardPage (recoveryLock: restricts UI to the password card)
      //   - PasswordChangeCard (mustChange: signs out on unmount if not done)
      // so the user still cannot browse the rest of the app until they
      // complete the password change.

      if (nextSession) {
        applySession(nextSession);
        return;
      }

      if (event === "SIGNED_OUT") {
        applySession(null);
        return;
      }

      if (initialSessionResolvedRef.current) {
        setIsReady(true);
      }
    });

    const bootstrapVersion = authEventVersionRef.current;

    void supabase.auth.getSession().then(({ data: { session: initialSession } }) => {
      if (!isMounted) return;

      initialSessionResolvedRef.current = true;

      if (!initialSession && bootstrapVersion !== authEventVersionRef.current) {
        setIsReady(true);
        return;
      }

      applySession(initialSession ?? null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [applySession]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({ user, session, loading: !isReady, isReady, signOut }),
    [user, session, isReady, signOut]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
