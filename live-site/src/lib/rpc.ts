import { supabase } from "@/integrations/supabase/client";

/** Calls a database function that is newer than the generated types file, and throws its error message. */
export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)(name, args);
  if (error) throw error;
  return data as T;
}

export function errorText(e: unknown, fallback = "Something went wrong. Please try again."): string {
  const message = (e as { message?: unknown } | null)?.message;
  return typeof message === "string" && message ? message : fallback;
}
