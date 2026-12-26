import { createContext, useContext } from "react";
import type { User } from "@supabase/supabase-js";
import type { QueryClient } from "@tanstack/react-query";

export const AuthSessionContext = createContext<User | null>(null);
export const useSessionUser = () => useContext(AuthSessionContext);

export async function clearSessionAndSignOut(
  queryClient: Pick<QueryClient, "cancelQueries" | "clear">,
  signOut: () => Promise<{ error: Error | null }>,
  goToSignIn: () => Promise<unknown>,
) {
  await queryClient.cancelQueries();
  queryClient.clear();
  const { error } = await signOut();
  if (error) throw error;
  await goToSignIn();
}
