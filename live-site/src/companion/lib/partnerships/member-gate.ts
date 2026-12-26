import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLocation, useNavigate } from "@/companion/router";

/** Only an address inside the partnerships pages is ever followed after joining. */
export function safeNext(value: unknown): string | undefined {
  return typeof value === "string" && /^\/partnerships(\/[\w/-]*)?$/.test(value) ? value : undefined;
}

/**
 * Taking part (interest, saving, posting, events) needs a network membership.
 * Sends visitors to sign in and members who have not joined to the join page,
 * and brings both back to the page they were on.
 */
export function useMemberGate() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return async (what: string): Promise<boolean> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast(`Sign in to ${what}.`);
      await navigate({ to: "/login" });
      return false;
    }
    const { data: role, error } = await supabase.rpc("my_partnership_role");
    if (error) {
      toast.error("We could not check your membership. Please try again.");
      return false;
    }
    if (!role) {
      toast(`Join the partnerships network (free) to ${what}.`);
      await navigate({ to: "/partnerships/join", search: { next: pathname } });
      return false;
    }
    return true;
  };
}
