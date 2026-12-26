import type { TablesInsert } from "@/integrations/supabase/types";
import { createServerFn, requireSupabaseAuth } from "@/companion/lib/server-fn";
import {
  canRequestPaidService,
  commercialEnquirySchema,
  enquiryStatusSchema,
  featuredPlacementSchema,
  premiumListingSchema,
} from "@/companion/lib/partnerships/revenue";

export const submitCommercialEnquiry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(commercialEnquirySchema)
  .handler(async ({ data, context }) => {
    const { data: role } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["individual", "cbt", "company"])
      .maybeSingle();
    if (!canRequestPaidService(role?.role))
      throw new Error(
        "TravelogueX Partnerships never charges CBT enterprises, so paid-service enquiries are not available for CBT accounts.",
      );
    const { error } = await context.supabase
      .from("commercial_enquiries")
      .insert({ ...data, user_id: context.userId, status: "new" } as TablesInsert<"commercial_enquiries">);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getCommercialEnquiries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("commercial_enquiries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const updateCommercialEnquiry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(enquiryStatusSchema)
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || admin !== true) throw new Error("Administrator access required");
    const { data: updated, error } = await context.supabase
      .from("commercial_enquiries")
      .update({ status: data.status })
      .eq("id", data.id)
      .select("id")
      .single();
    if (error || !updated) throw new Error(error?.message ?? "Enquiry not found");
    return { ok: true };
  });
export const setPremiumListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(premiumListingSchema)
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || admin !== true) throw new Error("Administrator access required");
    const { data: organisation, error: readError } = await context.supabase
      .from("organisations")
      .select("kind")
      .eq("id", data.id)
      .single();
    if (readError || !organisation) throw new Error("Organisation not found");
    if (organisation.kind !== "company")
      throw new Error("Premium listings are only for private tourism companies");
    const { error } = await context.supabase
      .from("organisations")
      .update({ premium_until: data.premium_until || null })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setFeaturedPlacement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(featuredPlacementSchema)
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || admin !== true) throw new Error("Administrator access required");
    const owner =
      data.target === "opportunities"
        ? (
            await context.supabase
              .from("opportunities")
              .select("owner_id")
              .eq("id", data.id)
              .single()
          ).data?.owner_id
        : (await context.supabase.from("events").select("creator_id").eq("id", data.id).single())
            .data?.creator_id;
    if (!owner) throw new Error("Item not found");
    if (data.featured_until) {
      const { data: role } = await context.supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", owner)
        .in("role", ["individual", "cbt", "company"])
        .maybeSingle();
      if (role?.role !== "company")
        throw new Error("Paid placement is only for private tourism companies");
    }
    const { error } = await context.supabase
      .from(data.target)
      .update({ featured_until: data.featured_until || null })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
