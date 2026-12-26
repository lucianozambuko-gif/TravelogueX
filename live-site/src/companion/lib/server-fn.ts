/**
 * The companion app ran these helpers as TanStack Start server functions, but
 * every one of them used the signed-in member's own token and the public key,
 * so row-level security already did all the checking. In the main app they run
 * in the browser with the same Supabase client and the same checks.
 */
import { supabase } from "@/integrations/supabase/client";

type Validator<T> = ((input: unknown) => T) | { parse: (input: unknown) => T };

export type ServerFnContext = { supabase: typeof supabase; userId: string };

/** Marker kept so the moved code reads the same: the call needs a signed-in member. */
export const requireSupabaseAuth = { requiresAuth: true } as const;

function validate<T>(validator: Validator<T> | undefined, input: unknown): T {
  if (!validator) return input as T;
  return typeof validator === "function" ? validator(input) : validator.parse(input);
}

async function signedInContext(): Promise<ServerFnContext> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in to continue.");
  return { supabase, userId: user.id };
}

class Builder<TInput, TAuth extends boolean> {
  constructor(
    private auth: TAuth,
    private validator?: Validator<TInput>,
  ) {}

  middleware(_list: readonly unknown[]): Builder<TInput, true> {
    return new Builder<TInput, true>(true, this.validator);
  }

  inputValidator<T>(validator: Validator<T>): Builder<T, TAuth> {
    return new Builder<T, TAuth>(this.auth, validator);
  }

  handler<R>(
    fn: (args: {
      data: TInput;
      context: TAuth extends true ? ServerFnContext : Record<string, never>;
    }) => Promise<R> | R,
  ): (args?: { data?: unknown }) => Promise<R> {
    const { auth, validator } = this;
    return async (args) => {
      const data = validate(validator, args?.data);
      const context = (auth ? await signedInContext() : {}) as TAuth extends true
        ? ServerFnContext
        : Record<string, never>;
      return fn({ data, context });
    };
  }
}

export function createServerFn(_options?: { method?: "GET" | "POST" }) {
  return new Builder<undefined, false>(false);
}
