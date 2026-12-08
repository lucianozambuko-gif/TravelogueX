import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  certificationInputSchema,
  certificationReviewSchema,
  partnershipAssessmentSchema,
} from "@/lib/partnerships/assessment";
import { partnerCertificationSchema } from "@/lib/partnerships/mechanisms";

export const getMyCertificationWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [organisations, applications] = await Promise.all([
      context.supabase
        .from("organisations")
        .select("id,name,kind,country")
        .eq("owner_id", context.userId)
        .order("name"),
      context.supabase
        .from("certification_applications")
        .select("*")
        .eq("applicant_id", context.userId)
        .order("submitted_at", { ascending: false }),
    ]);
    if (organisations.error) throw new Error(organisations.error.message);
    if (applications.error) throw new Error(applications.error.message);
    return { organisations: organisations.data ?? [], applications: applications.data ?? [] };
  });

export const submitCertification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(certificationInputSchema)
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("submit_certification_application", {
      _organisation_id: data.organisation_id,
      _track: data.track,
      _classification: data.classification_scores,
      _rating: data.rating_scores,
      _principles: data.principle_scores,
      _partner: data.partner_scores,
      _evidence_notes: data.evidence_notes,
    });
    if (error) throw new Error(error.message);
    return { id };
  });

export const savePartnershipAssessment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(partnershipAssessmentSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("assess_partnership", {
      _agreement_id: data.agreement_id,
      _scores: data.scores,
      _reason: data.reason,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getCertificationReviewQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (admin !== true) throw new Error("Administrator access required");
    const { data, error } = await context.supabase
      .from("certification_applications")
      .select("*,organisations(name,kind,country)")
      .order("submitted_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const reviewCertification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(certificationReviewSchema)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("review_certification_application", {
      _id: data.id,
      _status: data.status,
      _notes: data.notes,
      _validity_years: data.validity_years,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const submitPartnerMechanismCertification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(partnerCertificationSchema)
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc(
      "submit_partner_mechanism_certification",
      {
        _organisation_id: data.organisation_id,
        _mechanisms: data.mechanisms,
        _evidence_notes: data.evidence_notes,
      },
    );
    if (error) throw new Error(error.message);
    return { id };
  });
