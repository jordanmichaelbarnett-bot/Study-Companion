"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface AuthContextValue {
  userId: string | null;
  userEmail: string | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextValue>({
  userId: null,
  userEmail: null,
  loading: true,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthContextValue>({
    userId: null,
    userEmail: null,
    loading: true,
  });

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (user) {
        // Claim any orphaned pre-auth data for this user
        await fetch("/api/auth/claim-data", { method: "POST" }).catch(() => {});
      }
      setState({
        userId: user?.id ?? null,
        userEmail: user?.email ?? null,
        loading: false,
      });
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({
        userId: session?.user?.id ?? null,
        userEmail: session?.user?.email ?? null,
        loading: false,
      });
    });

    return () => subscription.unsubscribe();
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}

export function useAuth() {
  return useContext(AuthContext);
}
