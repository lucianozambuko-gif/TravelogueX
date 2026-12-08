import { z } from "zod";

/** Bump when the privacy notice changes materially so members are asked to confirm again. */
export const PRIVACY_VERSION = "2026-11-14";

/**
 * Operator (responsible party) details required by POPIA section 18.
 * Empty values are shown as "to be published before launch" — never replace them with invented details.
 */
export const responsibleParty = {
  name: "",
  registrationNumber: "",
  address: "",
  informationOfficer: "",
  email: "",
  phone: "",
};

export const informationRegulator = {
  name: "Information Regulator (South Africa)",
  website: "https://inforegulator.org.za/",
  complaintsEmail: "POPIAComplaints@inforegulator.org.za",
  enquiriesEmail: "enquiries@inforegulator.org.za",
  phone: "010 023 5200",
  tollFree: "0800 017 160",
  address: "Woodmead North Office Park, 54 Maxwell Drive, Woodmead, Johannesburg, 2191",
};

export const popiaConsentSchema = z.object({
  adult: z.literal(true, { errorMap: () => ({ message: "Please confirm you are 18 or older." }) }),
  privacy: z.literal(true, {
    errorMap: () => ({ message: "Please confirm you have read the privacy notice." }),
  }),
  marketing: z.boolean().default(false),
});

export function consentFromForm(fields: FormData) {
  return popiaConsentSchema.parse({
    adult: fields.get("consent_adult") === "on",
    privacy: fields.get("consent_privacy") === "on",
    marketing: fields.get("consent_marketing") === "on",
  });
}

export const privacyRequestKinds = [
  { value: "access", label: "Access — send me a copy of my information" },
  { value: "correction", label: "Correction — fix inaccurate information" },
  { value: "deletion", label: "Deletion — erase specific information" },
  { value: "objection", label: "Objection — stop a particular use" },
  { value: "withdraw_consent", label: "Withdraw consent" },
  { value: "marketing_opt_out", label: "Stop newsletters and marketing" },
  { value: "complaint", label: "Privacy complaint" },
  { value: "other", label: "Other privacy question" },
] as const;

export const privacyRequestSchema = z.object({
  kind: z.enum([
    "access",
    "correction",
    "deletion",
    "objection",
    "withdraw_consent",
    "marketing_opt_out",
    "complaint",
    "other",
  ]),
  details: z.string().trim().min(10, "Describe your request in at least 10 characters").max(3000),
});

export const privacyResponseSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "in_progress", "completed", "declined"]),
  response: z.string().trim().max(3000),
});

export const deleteAccountSchema = z.object({
  confirm: z.literal("DELETE", { errorMap: () => ({ message: "Type DELETE to confirm." }) }),
});

/** Requests must be answered within 30 days (PAIA/POPIA practice). */
export const PRIVACY_RESPONSE_DAYS = 30;

export function privacyRequestOverdue(createdAt: string, status: string, now = new Date()) {
  if (status === "completed" || status === "declined") return false;
  return now.getTime() - new Date(createdAt).getTime() > PRIVACY_RESPONSE_DAYS * 86_400_000;
}
