import type { z } from "zod";
import { useState } from "react";
import { Link } from "@/companion/router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  canRequestPaidService,
  commercialEnquirySchema,
  mainEnquiryChannels,
  secondaryEnquiryChannels,
} from "@/companion/lib/partnerships/revenue";
import { useSessionUser } from "@/companion/lib/partnerships/auth-session";
import {
  getCommercialEnquiries,
  submitCommercialEnquiry,
  updateCommercialEnquiry,
} from "@/companion/lib/partnerships/revenue.functions";

export function CommercialEnquiryForm() {
  const [kind, setKind] =
    useState<z.infer<typeof commercialEnquirySchema>["kind"]>("premium_listing");
  const [busy, setBusy] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const user = useSessionUser();
  const { data: role } = useQuery({
    queryKey: ["my-role", user?.id],
    enabled: !!user,
    queryFn: async () =>
      (
        await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user!.id)
          .in("role", ["individual", "cbt", "company"])
          .maybeSingle()
      ).data?.role ?? null,
  });
  if (!canRequestPaidService(role))
    return (
      <section className="mt-6" id="commercial-enquiry">
        <p>
          TravelogueX Partnerships never charges CBT enterprises, so paid services are not offered
          to CBT accounts. Everything for your enterprise is free on the website.
        </p>
      </section>
    );
  return (
    <section className="mt-4" id="commercial-enquiry">
      <p className="section-subtitle form-intro">
        For private tourism companies and sponsors. Enquiries go privately to the platform operator.
        No payment or commitment is made by submitting this form.
      </p>
      <form
        className="form-stack"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const fields = new FormData(form);
          setBusy(true);
          setSubmitted(false);
          try {
            const {
              data: { user },
            } = await supabase.auth.getUser();
            if (!user) {
              setSignIn(true);
              return;
            }
            const input = commercialEnquirySchema.parse({
              kind,
              contact_name: fields.get("contact_name"),
              contact_email: fields.get("contact_email"),
              organisation: fields.get("organisation"),
              details: fields.get("details"),
            });
            await submitCommercialEnquiry({ data: input });
            form.reset();
            setSubmitted(true);
            toast.success("Enquiry sent to the platform operator");
          } catch (cause) {
            toast.error(cause instanceof Error ? cause.message : "Unable to send enquiry");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Interested in
          <select
            className="field"
            value={kind}
            onChange={(event) =>
              setKind(commercialEnquirySchema.shape.kind.parse(event.target.value))
            }
          >
            {mainEnquiryChannels.map((channel) => (
              <option key={channel.kind} value={channel.kind}>
                {channel.name}
              </option>
            ))}
            <optgroup label="Secondary service, on request">
              {secondaryEnquiryChannels.map((channel) => (
                <option key={channel.kind} value={channel.kind}>
                  {channel.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <div className="form-grid">
          <label>
            Contact name
            <input
              className="field"
              name="contact_name"
              minLength={2}
              maxLength={120}
              autoComplete="name"
              required
            />
          </label>
          <label>
            Contact email
            <input
              className="field"
              name="contact_email"
              type="email"
              maxLength={254}
              autoComplete="email"
              required
            />
          </label>
        </div>
        <label>
          Organisation (optional)
          <input
            className="field"
            name="organisation"
            maxLength={200}
            autoComplete="organization"
          />
        </label>
        <label>
          Requirements, audience and preferred dates
          <textarea
            className="field"
            name="details"
            minLength={20}
            maxLength={3000}
            rows={4}
            required
          />
        </label>
        <p className="privacy-note">
          We use these contact details only to reply to this enquiry, as described in the{" "}
          <Link to="/partnerships/privacy" className="text-primary">
            privacy notice
          </Link>
          .
        </p>
        <Button type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send private enquiry"}
        </Button>
        {signIn && (
          <p role="status">
            Please{" "}
            <Link to="/partnerships/auth" className="text-primary">
              sign in
            </Link>{" "}
            and return here to send your enquiry.
          </p>
        )}
        {submitted && (
          <p role="status">
            Enquiry received. The operator can review it in administration; no payment has been
            taken.
          </p>
        )}
      </form>
    </section>
  );
}

export function CommercialEnquiryInbox() {
  const client = useQueryClient();
  const {
    data = [],
    isPending,
    error,
  } = useQuery({ queryKey: ["commercial-enquiries"], queryFn: () => getCommercialEnquiries() });
  const [busy, setBusy] = useState(false);
  return (
    <section>
      <h2>Commercial enquiries</h2>
      <p className="section-subtitle form-intro">
        Subscription, premium listing, featured placement and sponsorship requests, plus occasional
        workshop requests. These are leads, not paid orders or confirmed revenue.
      </p>
      {isPending && <p>Loading enquiries…</p>}
      {error && <p role="alert">Unable to load enquiries.</p>}
      <div className="content-list">
        {data.map((enquiry) => (
          <article className="opportunity-card" key={enquiry.id}>
            <div className="card-meta">
              <span className="pill">
                {enquiry.kind} · {enquiry.status}
              </span>
              <span>{new Date(enquiry.created_at).toLocaleDateString()}</span>
            </div>
            <h3>{enquiry.contact_name}</h3>
            <p>{enquiry.organisation}</p>
            <a className="text-primary" href={`mailto:${enquiry.contact_email}`}>
              {enquiry.contact_email}
            </a>
            <p className="whitespace-pre-wrap break-words">{enquiry.details}</p>
            <label>
              Status
              <select
                className="field"
                value={enquiry.status}
                disabled={busy}
                onChange={async (event) => {
                  const status = event.target.value as "new" | "contacted" | "closed";
                  setBusy(true);
                  try {
                    await updateCommercialEnquiry({ data: { id: enquiry.id, status } });
                    await client.invalidateQueries({ queryKey: ["commercial-enquiries"] });
                    toast.success("Enquiry status saved");
                  } catch {
                    toast.error("Unable to update enquiry");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="closed">Closed</option>
              </select>
            </label>
          </article>
        ))}
      </div>
      {!isPending && !error && !data.length && <p>No commercial enquiries yet.</p>}
    </section>
  );
}
