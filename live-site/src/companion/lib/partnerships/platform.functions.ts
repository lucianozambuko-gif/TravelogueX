import type { TablesInsert } from "@/integrations/supabase/types";
import { createServerFn, requireSupabaseAuth } from "@/companion/lib/server-fn";
import { supabase } from "@/integrations/supabase/client";
import {
  individualRegistrationSchema,
  validateOrganisationRegistration,
} from "@/companion/lib/partnerships/platform";

export const getPublicDirectory = createServerFn({ method: "GET" }).handler(async () => {
  const client = supabase;
  const [organisations, opportunities, individuals] = await Promise.all([
    client.rpc("get_public_organisation_directory_v2"),
    client
      .from("opportunities")
      .select("id,title,mechanism,country,location,description,custom_mechanisms,featured_until")
      .order("created_at", { ascending: false })
      .limit(100),
    client.rpc("get_public_individual_directory"),
  ]);
  if (organisations.error) throw new Error(organisations.error.message);
  if (opportunities.error) throw new Error(opportunities.error.message);
  if (individuals.error) throw new Error(individuals.error.message);
  return {
    organisations: organisations.data,
    opportunities: opportunities.data,
    individuals: individuals.data,
  };
});

export const saveIndividualProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => individualRegistrationSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: role, error: roleError } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["individual", "cbt", "company"])
      .single();
    if (roleError || role?.role !== "individual")
      throw new Error("This form is for individual members.");
    const { kind: _kind, ...profile } = data;
    const { data: saved, error } = await context.supabase
      .from("profiles")
      .update(profile)
      .eq("id", context.userId)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return saved;
  });

export const saveOrganisationProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => validateOrganisationRegistration(input))
  .handler(async ({ data, context }) => {
    const { data: role, error: roleError } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["individual", "cbt", "company"])
      .single();
    if (roleError || role?.role !== data.kind)
      throw new Error("Your membership type does not match this form.");
    if (data.id) {
      const { id, ...profile } = data;
      const { data: saved, error } = await context.supabase
        .from("organisations")
        .update(profile)
        .eq("id", id)
        .eq("owner_id", context.userId)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return saved;
    }
    const { id: _id, ...profile } = data;
    const { data: existing } = await context.supabase
      .from("organisations")
      .select("id")
      .eq("owner_id", context.userId)
      .eq("kind", data.kind)
      .limit(1)
      .maybeSingle();
    if (existing) {
      const { data: saved, error } = await context.supabase
        .from("organisations")
        .update(profile)
        .eq("id", existing.id)
        .eq("owner_id", context.userId)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return saved;
    }
    const { data: saved, error } = await context.supabase
      .from("organisations")
      .insert({ ...profile, owner_id: context.userId } as TablesInsert<"organisations">)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return saved;
  });
