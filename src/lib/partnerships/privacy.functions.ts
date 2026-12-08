import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  PRIVACY_VERSION,
  deleteAccountSchema,
  popiaConsentSchema,
  privacyRequestSchema,
  privacyResponseSchema,
} from "@/lib/partnerships/privacy";

export const acceptPrivacyNotice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(popiaConsentSchema)
  .handler(async ({ data, context }) => {
    const now = new Date().toISOString();
    const { error } = await context.supabase
      .from("profiles")
      .update({
        privacy_version: PRIVACY_VERSION,
        privacy_accepted_at: now,
        adult_confirmed: true,
        ...(data.marketing ? { marketing_consent_at: now } : {}),
      })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    if (data.marketing) {
      const { error: newsletterError } = await context.supabase
        .from("newsletter_preferences")
        .upsert({ user_id: context.userId, frequency: "monthly", updated_at: now });
      if (newsletterError) throw new Error(newsletterError.message);
    }
    return { ok: true };
  });

export const getMyPrivacy = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, requests] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("privacy_version,privacy_accepted_at,adult_confirmed,marketing_consent_at")
        .eq("id", context.userId)
        .single(),
      context.supabase
        .from("privacy_requests")
        .select("*")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false }),
    ]);
    if (profile.error) throw new Error(profile.error.message);
    if (requests.error) throw new Error(requests.error.message);
    return {
      consent: profile.data,
      requests: requests.data ?? [],
      currentVersion: PRIVACY_VERSION,
    };
  });

export const submitPrivacyRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(privacyRequestSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("privacy_requests")
      .insert({ ...data, user_id: context.userId });
    if (error) throw new Error(error.message);
    if (data.kind === "marketing_opt_out" || data.kind === "withdraw_consent") {
      await context.supabase.from("newsletter_preferences").upsert({
        user_id: context.userId,
        frequency: "never",
        updated_at: new Date().toISOString(),
      });
      await context.supabase
        .from("profiles")
        .update({ marketing_consent_at: null })
        .eq("id", context.userId);
    }
    return { ok: true };
  });

/** Everything the member's own access rights allow them to read, as one downloadable record (POPIA s23). */
export const exportMyData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const id = context.userId;
    const db = context.supabase;
    const [
      user,
      profile,
      role,
      organisations,
      saves,
      follows,
      opportunities,
      interests,
      posts,
      comments,
      reactions,
      events,
      eventInterests,
      learning,
      newsletter,
      agreements,
      assessments,
      disputes,
      certifications,
      subscriptions,
      enquiries,
      requests,
    ] = await Promise.all([
      db.auth.getUser(),
      db.from("profiles").select("*").eq("id", id).maybeSingle(),
      db
        .from("user_roles")
        .select("role")
        .eq("user_id", id)
        .in("role", ["individual", "cbt", "company"]),
      db.from("organisations").select("*").eq("owner_id", id),
      db.from("saved_organisations").select("*").eq("user_id", id),
      db.from("organisation_follows").select("*").eq("user_id", id),
      db.from("opportunities").select("*").eq("owner_id", id),
      db.from("expressions_of_interest").select("*").eq("user_id", id),
      db.from("posts").select("*").eq("author_id", id),
      db.from("post_comments").select("*").eq("author_id", id),
      db.from("post_reactions").select("*").eq("user_id", id),
      db.from("events").select("*").eq("creator_id", id),
      db.from("event_interests").select("*").eq("user_id", id),
      db.from("learning_completions").select("*").eq("user_id", id),
      db.from("newsletter_preferences").select("*").eq("user_id", id),
      db.from("partnership_agreements").select("*").or(`owner_id.eq.${id},counterpart_id.eq.${id}`),
      db.from("partnership_assessments").select("*").eq("assessor_id", id),
      db.from("partnership_disputes").select("*").eq("reporter_id", id),
      db.from("certification_applications").select("*").eq("applicant_id", id),
      db.from("subscriptions").select("*").eq("user_id", id),
      db.from("commercial_enquiries").select("*").eq("user_id", id),
      db.from("privacy_requests").select("*").eq("user_id", id),
    ]);
    return {
      exported_at: new Date().toISOString(),
      account: {
        id,
        email: user.data.user?.email ?? null,
        created_at: user.data.user?.created_at ?? null,
      },
      profile: profile.data,
      membership: role.data,
      organisations: organisations.data,
      saved_organisations: saves.data,
      follows: follows.data,
      opportunities: opportunities.data,
      expressions_of_interest: interests.data,
      posts: posts.data,
      comments: comments.data,
      reactions: reactions.data,
      events: events.data,
      event_interests: eventInterests.data,
      learning_completions: learning.data,
      newsletter_preferences: newsletter.data,
      partnership_agreements: agreements.data,
      partnership_assessments: assessments.data,
      partnership_disputes: disputes.data,
      certification_applications: certifications.data,
      subscriptions: subscriptions.data,
      commercial_enquiries: enquiries.data,
      privacy_requests: requests.data,
    };
  });

/** Self-service erasure (POPIA s24): removes the member's records, then the sign-in account itself. */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(deleteAccountSchema)
  .handler(async ({ context }) => {
    const { error } = await context.supabase.rpc("delete_my_account_data");
    if (error) throw new Error(error.message);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(context.userId);
    if (authError)
      throw new Error(
        "Your information was erased, but the sign-in account could not be closed. Please send a privacy request or contact the Information Officer.",
      );
    return { ok: true };
  });

async function assertAdmin(context: {
  supabase: {
    rpc: (
      name: "has_role",
      args: { _user_id: string; _role: "admin" },
    ) => PromiseLike<{ data: unknown; error: unknown }>;
  };
  userId: string;
}) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || data !== true) throw new Error("Administrator access required");
}

export const getPrivacyRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data, error } = await context.supabase
      .from("privacy_requests")
      .select("*, profiles(display_name)")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const updatePrivacyRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(privacyResponseSchema)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const done = data.status === "completed" || data.status === "declined";
    const { data: updated, error } = await context.supabase
      .from("privacy_requests")
      .update({
        status: data.status,
        response: data.response,
        responded_at: done ? new Date().toISOString() : null,
      })
      .eq("id", data.id)
      .select("id")
      .single();
    if (error || !updated) throw new Error(error?.message ?? "Request not found");
    return { ok: true };
  });

export const privacyIdSchema = z.object({ id: z.string().uuid() });
