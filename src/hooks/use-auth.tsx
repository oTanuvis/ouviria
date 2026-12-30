import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

type Account = { displayName: string; avatarUrl: string | null; isAdmin: boolean; isBlocked: boolean };

type AuthValue = {
  user: User | null;
  session: Session | null;
  /** True until the stored session has been read in the browser. */
  loading: boolean;
  account: Account | null;
  isAdmin: boolean;
  isBlocked: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();
  const router = useRouter();
  const navigate = useNavigate();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setLoading(false);
      if (event === "SIGNED_OUT") queryClient.removeQueries({ queryKey: ["me"] });
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") void router.invalidate();
      if (event === "SIGNED_IN" || event === "USER_UPDATED") void queryClient.invalidateQueries();
    });
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, [queryClient, router]);

  const userId = session?.user.id ?? null;

  const accountQuery = useQuery({
    queryKey: ["me", "account", userId],
    enabled: !!userId,
    queryFn: async (): Promise<Account> => {
      const id = userId ?? "";
      const [profile, roles, block] = await Promise.all([
        supabase.from("profiles").select("display_name, avatar_url").eq("id", id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", id),
        supabase.from("user_blocks").select("user_id").eq("user_id", id).maybeSingle(),
      ]);
      return {
        displayName: profile.data?.display_name ?? "",
        avatarUrl: profile.data?.avatar_url ?? null,
        isAdmin: (roles.data ?? []).some((r) => r.role === "admin"),
        isBlocked: !!block.data,
      };
    },
  });

  const value = useMemo<AuthValue>(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      account: accountQuery.data ?? null,
      isAdmin: accountQuery.data?.isAdmin ?? false,
      isBlocked: accountQuery.data?.isBlocked ?? false,
      signOut: async () => {
        await queryClient.cancelQueries();
        queryClient.clear();
        await supabase.auth.signOut();
        await navigate({ to: "/auth", replace: true });
      },
    }),
    [session, loading, accountQuery.data, navigate, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
