import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = { session: Session | null; ready: boolean };

const AuthContext = createContext<AuthState>({ session: null, ready: false });

/** The app's single auth listener: keeps session state fresh and refreshes data on identity changes. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ session: null, ready: false });

  useEffect(() => {
    let disposed = false;
    let authEventVersion = 0;

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Auth events are authoritative. Do not let a slower initial getSession()
      // response overwrite a newer sign-in, sign-out, or token-refresh event.
      authEventVersion += 1;
      setState({ session, ready: true });
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });

    const initialVersion = authEventVersion;
    void supabase.auth.getSession()
      .then(({ data: { session } }) => {
        if (!disposed && authEventVersion === initialVersion) {
          setState({ session, ready: true });
        }
      })
      .catch(() => {
        if (!disposed && authEventVersion === initialVersion) {
          setState({ session: null, ready: true });
        }
      });

    return () => {
      disposed = true;
      data.subscription.unsubscribe();
    };
  }, [router, queryClient]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await router.navigate({ to: "/login", replace: true });
  };
}
