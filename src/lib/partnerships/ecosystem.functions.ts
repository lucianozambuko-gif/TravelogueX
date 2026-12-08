import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  agreementIdSchema,
  agreementSchema,
  commentSchema,
  disputeResolutionSchema,
  disputeSchema,
  eventInterestSchema,
  eventSchema,
  followSchema,
  interestResponseSchema,
  learningModules,
  learningSchema,
  membershipPlanSchema,
  moderationSchema,
  newsletterSchema,
  passportBadges,
  postSchema,
  reactionSchema,
  verificationSchema,
} from "@/lib/partnerships/ecosystem";

function publicClient(url: string, key: string) {
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (data !== true) throw new Error("Administrator access required");
}

export const getCommunityContent = createServerFn({ method: "GET" }).handler(async () => {
  const client = publicClient(
    process.env["SUPABASE_URL"]!,
    process.env["SUPABASE_PUBLISHABLE_KEY"]!,
  );
  const [posts, comments, reactions] = await Promise.all([
    client
      .from("posts")
      .select("id,kind,title,body,country,location,author_name,organisation_id,created_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(100),
    client
      .from("post_comments")
      .select("id,post_id,author_name,body,created_at")
      .eq("status", "approved")
      .order("created_at")
      .limit(300),
    client.rpc("get_public_post_reaction_counts"),
  ]);
  if (posts.error) throw new Error(posts.error.message);
  if (comments.error) throw new Error(comments.error.message);
  if (reactions.error) throw new Error(reactions.error.message);
  return { posts: posts.data, comments: comments.data, reactions: reactions.data };
});

export const createPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(postSchema)
  .handler(async ({ data, context }) => {
    const profile = await context.supabase
      .from("profiles")
      .select("display_name")
      .eq("id", context.userId)
      .single();
    if (profile.error) throw new Error(profile.error.message);
    if (data.organisation_id) {
      const organisation = await context.supabase
        .from("organisations")
        .select("id")
        .eq("id", data.organisation_id)
        .eq("owner_id", context.userId)
        .single();
      if (organisation.error) throw new Error("Select an organisation you own");
    }
    const { error } = await context.supabase.from("posts").insert({
      author_id: context.userId,
      author_name: profile.data.display_name || "Member",
      kind: data.kind,
      title: data.title,
      body: data.body,
      country: data.country,
      location: data.location,
      organisation_id: data.organisation_id ?? null,
      status: "pending",
    });
    if (error) throw new Error(error.message);
    return { status: "pending" as const };
  });

export const createComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(commentSchema)
  .handler(async ({ data, context }) => {
    const profile = await context.supabase
      .from("profiles")
      .select("display_name")
      .eq("id", context.userId)
      .single();
    if (profile.error) throw new Error(profile.error.message);
    const { error } = await context.supabase.from("post_comments").insert({
      ...data,
      author_id: context.userId,
      author_name: profile.data.display_name || "Member",
      status: "pending",
    });
    if (error) throw new Error(error.message);
    return { status: "pending" as const };
  });

export const reactToPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(reactionSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("post_reactions")
      .upsert({ ...data, user_id: context.userId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getPublicEvents = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient(
    process.env["SUPABASE_URL"]!,
    process.env["SUPABASE_PUBLISHABLE_KEY"]!,
  )
    .from("events")
    .select(
      "id,title,description,event_type,country,location,venue,online,starts_at,ends_at,external_url,creator_name,featured_until",
    )
    .eq("status", "approved")
    .gte("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(200);
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const createEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(eventSchema)
  .handler(async ({ data, context }) => {
    if (Date.parse(data.starts_at) <= Date.now()) throw new Error("Choose a future event date");
    const profile = await context.supabase
      .from("profiles")
      .select("display_name")
      .eq("id", context.userId)
      .single();
    if (profile.error) throw new Error(profile.error.message);
    const { error } = await context.supabase.from("events").insert({
      ...data,
      ends_at: data.ends_at || null,
      creator_id: context.userId,
      creator_name: profile.data.display_name || "Member",
      status: "pending",
    });
    if (error) throw new Error(error.message);
    return { status: "pending" as const };
  });

export const registerEventInterest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(eventInterestSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("event_interests")
      .upsert({ ...data, user_id: context.userId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const followOrganisation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(followSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("set_organisation_follow", {
      _organisation_id: data.organisation_id,
      _follow: data.follow,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const completeLearningModule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(learningSchema)
  .handler(async ({ data, context }) => {
    if (!learningModules.some((module) => module.slug === data.module_slug))
      throw new Error("Unknown learning module");
    const { error } = await context.supabase
      .from("learning_completions")
      .upsert({ user_id: context.userId, module_slug: data.module_slug });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveNewsletterPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(newsletterSchema)
  .handler(async ({ data, context }) => {
    const now = new Date().toISOString();
    const { error } = await context.supabase
      .from("newsletter_preferences")
      .upsert({ ...data, user_id: context.userId, updated_at: now });
    if (error) throw new Error(error.message);
    // POPIA s69: record opt-in consent for direct marketing, and clear it when the member opts out.
    const { error: consentError } = await context.supabase
      .from("profiles")
      .update({ marketing_consent_at: data.frequency === "never" ? null : now })
      .eq("id", context.userId);
    if (consentError) throw new Error(consentError.message);
    return { ok: true };
  });

export const getMyPassport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userId = context.userId;
    const [profile, saved, followed, learning, events, contributions, partnerships, newsletter] =
      await Promise.all([
        context.supabase.from("profiles").select("display_name,country").eq("id", userId).single(),
        context.supabase
          .from("saved_organisations")
          .select("organisation_id", { count: "exact", head: true })
          .eq("user_id", userId),
        context.supabase
          .from("organisation_follows")
          .select("organisation_id", { count: "exact", head: true })
          .eq("user_id", userId),
        context.supabase.from("learning_completions").select("module_slug").eq("user_id", userId),
        context.supabase
          .from("event_interests")
          .select("event_id", { count: "exact", head: true })
          .eq("user_id", userId),
        context.supabase
          .from("posts")
          .select("id", { count: "exact", head: true })
          .eq("author_id", userId)
          .eq("status", "approved"),
        context.supabase
          .from("partnership_agreements")
          .select("id", { count: "exact", head: true })
          .eq("status", "active"),
        context.supabase
          .from("newsletter_preferences")
          .select("frequency,topics")
          .eq("user_id", userId)
          .maybeSingle(),
      ]);
    const counts = {
      saved: saved.count ?? 0,
      followed: followed.count ?? 0,
      learning: learning.data?.length ?? 0,
      events: events.count ?? 0,
      contributions: contributions.count ?? 0,
      partnerships: partnerships.count ?? 0,
    };
    return {
      profile: profile.data,
      counts,
      badges: passportBadges(counts),
      completedModules: learning.data?.map((row) => row.module_slug) ?? [],
      newsletter: newsletter.data,
    };
  });

export const getMyPartnerships = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [interests, agreements, disputes, assessments] = await Promise.all([
      context.supabase
        .from("expressions_of_interest")
        .select("opportunity_id,user_id,note,status,created_at,opportunities(title,owner_id)")
        .order("created_at", { ascending: false }),
      context.supabase
        .from("partnership_agreements")
        .select("*")
        .order("updated_at", { ascending: false }),
      context.supabase
        .from("partnership_disputes")
        .select("*")
        .order("created_at", { ascending: false }),
      context.supabase
        .from("partnership_assessments")
        .select("*")
        .order("updated_at", { ascending: false }),
    ]);
    if (interests.error) throw new Error(interests.error.message);
    if (agreements.error) throw new Error(agreements.error.message);
    if (disputes.error) throw new Error(disputes.error.message);
    if (assessments.error) throw new Error(assessments.error.message);
    return {
      interests: interests.data,
      agreements: agreements.data,
      disputes: disputes.data,
      assessments: assessments.data,
      userId: context.userId,
    };
  });

export const respondToInterest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(interestResponseSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("respond_to_partnership_interest", {
      _opportunity_id: data.opportunity_id,
      _counterpart_id: data.counterpart_id,
      _status: data.status,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Generated RPC types mark date args as string, but the function accepts NULL for "no date". */
function optionalDate(value: string) {
  return (value || null) as unknown as string;
}

export const saveAgreement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(agreementSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("save_partnership_agreement", {
      _id: data.id,
      _responsibilities: data.responsibilities,
      _financial_arrangements: data.financial_arrangements, // Optional dates are sent as SQL NULL; an empty string is not a valid date.
      _starts_on: optionalDate(data.starts_on),
      _ends_on: optionalDate(data.ends_on),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const confirmAgreement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(agreementIdSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("confirm_partnership_agreement", { _id: data.id });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const terminateAgreement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(agreementIdSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("terminate_partnership_agreement", {
      _id: data.id,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const createDispute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(disputeSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("partnership_disputes")
      .insert({ ...data, reporter_id: context.userId, status: "open" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getPublicPlans = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient(
    process.env["SUPABASE_URL"]!,
    process.env["SUPABASE_PUBLISHABLE_KEY"]!,
  )
    .from("membership_plans")
    .select("*")
    .eq("active", true)
    .order("price_cents");
  if (error) throw new Error(error.message);
  return data ?? [];
});

export const checkAdminAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return data === true;
  });

export const getAdminWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [
      profiles,
      roles,
      organisations,
      posts,
      comments,
      events,
      disputes,
      agreements,
      subscriptions,
      plans,
      accepted,
      opportunities,
    ] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("id,display_name,country,created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      context.supabase.from("user_roles").select("user_id,role").limit(500),
      context.supabase
        .from("organisations")
        .select(
          "id,name,kind,country,verification_status,verified_at,verification_notes,published,premium_until",
        )
        .order("created_at", { ascending: false })
        .limit(200),
      context.supabase
        .from("posts")
        .select("id,title,kind,author_name,status,created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      context.supabase
        .from("post_comments")
        .select("id,post_id,author_name,body,status,created_at")
        .order("created_at", { ascending: false })
        .limit(300),
      context.supabase
        .from("events")
        .select("id,title,creator_name,creator_id,status,starts_at,featured_until")
        .order("created_at", { ascending: false })
        .limit(200),
      context.supabase
        .from("partnership_disputes")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      context.supabase
        .from("partnership_agreements")
        .select("id,title,status,activated_at,created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      context.supabase
        .from("subscriptions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      context.supabase.from("membership_plans").select("*").order("price_cents"),
      context.supabase
        .from("expressions_of_interest")
        .select("opportunity_id,user_id,responded_at")
        .eq("status", "accepted")
        .limit(500),
      context.supabase
        .from("opportunities")
        .select("id,title,owner_id,featured_until,created_at")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    for (const result of [
      profiles,
      roles,
      organisations,
      posts,
      comments,
      events,
      disputes,
      agreements,
      subscriptions,
      plans,
      accepted,
      opportunities,
    ])
      if (result.error) throw new Error(result.error.message);
    return {
      profiles: profiles.data ?? [],
      roles: roles.data ?? [],
      organisations: organisations.data ?? [],
      posts: posts.data ?? [],
      comments: comments.data ?? [],
      events: events.data ?? [],
      disputes: disputes.data ?? [],
      agreements: agreements.data ?? [],
      subscriptions: subscriptions.data ?? [],
      plans: plans.data ?? [],
      accepted: accepted.data ?? [],
      opportunities: opportunities.data ?? [],
    };
  });

export const moderatePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(moderationSchema)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("posts")
      .update({
        status: data.status,
        moderated_by: context.userId,
        moderated_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const moderateComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(moderationSchema)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("post_comments")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const moderateEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(moderationSchema)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("events")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const verifyOrganisation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(verificationSchema)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("organisations")
      .update({
        verification_status: data.status,
        verification_notes: data.notes,
        verified_at: data.status === "verified" ? new Date().toISOString() : null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const resolveDispute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(disputeResolutionSchema)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("partnership_disputes")
      .update({
        status: data.status,
        admin_notes: data.notes,
        resolved_at: ["resolved", "closed"].includes(data.status) ? new Date().toISOString() : null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveMembershipPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(membershipPlanSchema)
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("membership_plans")
      .upsert({ ...data, currency: "EUR", interval: "year", updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removeLearningModule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(learningSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("learning_completions")
      .delete()
      .eq("user_id", context.userId)
      .eq("module_slug", data.module_slug);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const markEventAttended = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ event_id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("event_interests")
      .update({ status: "attended" })
      .eq("event_id", data.event_id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
