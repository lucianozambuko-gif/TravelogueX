import { createFileRoute, Link, useNavigate, type ErrorComponentProps } from "@/companion/router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  BadgeCheck,
  CalendarDays,
  CreditCard,
  FileWarning,
  Handshake,
  LayoutDashboard,
  Lock,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/companion/lib/partnerships/platform";
import {
  checkAdminAccess,
  getAdminWorkspace,
  moderateComment,
  moderateEvent,
  moderatePost,
  resolveDispute,
  setAdminHidden,
  verifyOrganisation,
} from "@/companion/lib/partnerships/ecosystem.functions";
import { CommercialEnquiryInbox } from "@/companion/components/partnerships/commercial-enquiries";
import { setFeaturedPlacement, setPremiumListing } from "@/companion/lib/partnerships/revenue.functions";
import { CertificationAdmin } from "@/companion/components/partnerships/certification-admin";
import { PrivacyRequestInbox } from "@/companion/components/partnerships/privacy-centre";

const accessOptions = queryOptions({
  queryKey: ["admin-access"],
  queryFn: () => checkAdminAccess(),
});
const options = queryOptions({ queryKey: ["admin-workspace"], queryFn: () => getAdminWorkspace() });
const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "verification", label: "Organisations", icon: BadgeCheck },
  { id: "offers", label: "Offers", icon: Handshake },
  { id: "certification", label: "Certification", icon: BadgeCheck },
  { id: "moderation", label: "Stories & events", icon: ShieldCheck },
  { id: "disputes", label: "Disputes", icon: FileWarning },
  { id: "income", label: "Commercial enquiries", icon: CreditCard },
  { id: "placements", label: "Paid placements", icon: CreditCard },
  { id: "privacy", label: "Privacy requests", icon: Lock },
  { id: "members", label: "Members", icon: Users },
];

export const Route = createFileRoute("/partnerships/_member/admin")({
  validateSearch: (search: Record<string, unknown>): { tab: string } => ({
    tab: TABS.some((item) => item.id === search["tab"]) ? String(search["tab"]) : "overview",
  }),
  head: () =>
    pageHead(
      "Partnerships administration",
      "Manage verification, moderated content, events, disputes, enquiries and paid placements.",
    ),
  loader: async ({ context }) => {
    const allowed = await context.queryClient.ensureQueryData(accessOptions);
    if (allowed) await context.queryClient.ensureQueryData(options);
    return { allowed };
  },
  errorComponent: AdminAccessError,
  component: AdminGate,
});

function AdminGate() {
  const { allowed } = Route.useLoaderData();
  return allowed ? <Admin /> : <AdminDenied />;
}

function AdminDenied() {
  return (
    <main className="container section">
      <div className="empty-state">
        <ShieldCheck />
        <h1>Administrator access required</h1>
        <p>
          This area is only for platform administrators. Your member workspace has everything for
          your account.
        </p>
        <Button asChild>
          <Link to="/partnerships/dashboard">Go to my dashboard</Link>
        </Button>
      </div>
    </main>
  );
}

function Admin() {
  const { data } = useSuspenseQuery(options);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { tab } = Route.useSearch();
  const setTab = (next: string) =>
    void navigate({
      to: "/partnerships/admin",
      search: next === "overview" ? undefined : { tab: next },
    });
  const [busy, setBusy] = useState(false);
  const month = new Date().toISOString().slice(0, 7);
  const acceptedThisMonth = data.accepted.filter((row) =>
    row.responded_at?.startsWith(month),
  ).length;
  const roleFor = (id: string) => data.roles.find((role) => role.user_id === id)?.role ?? "unknown";
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["admin-workspace"] });
  }
  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await action();
      toast.success(message);
      await refresh();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container workspace">
      <aside className="workspace-sidebar">
        <h3>Administration</h3>
        <p>Trust, partnerships and enquiries</p>
        {TABS.map((item) => (
          <Button
            key={item.id}
            variant={tab === item.id ? "secondary" : "ghost"}
            onClick={() => setTab(item.id)}
          >
            <item.icon />
            {item.label}
          </Button>
        ))}
        <Button variant="ghost" asChild>
          <Link to="/admin">
            <ShieldCheck />
            Back to site admin
          </Link>
        </Button>
      </aside>
      <section className="workspace-main">
        <div className="eyebrow">TRAVELOGUEX PARTNERSHIPS</div>
        <h1>Partnerships administration</h1>
        <p className="section-subtitle form-intro">
          Review real member records. Verification is independent of payment.
        </p>
        {tab === "overview" && (
          <>
            <div className="workspace-summary">
              <div>
                <strong>{data.profiles.length}</strong>
                <span>Members</span>
              </div>
              <div>
                <strong>
                  {
                    data.organisations.filter((org) => org.verification_status === "verified")
                      .length
                  }
                </strong>
                <span>Verified organisations</span>
              </div>
              <div>
                <strong>
                  {data.agreements.filter((agreement) => agreement.status === "active").length}
                </strong>
                <span>Active agreements</span>
              </div>
              <div>
                <strong>{acceptedThisMonth}</strong>
                <span>Offers accepted this month</span>
              </div>
            </div>
            <div className="metric-grid">
              <article className="member-card">
                <ShieldCheck />
                <h3>
                  {data.posts.filter((post) => post.status === "pending").length +
                    data.events.filter((event) => event.status === "pending").length}
                </h3>
                <p>Stories and events awaiting moderation</p>
                <Button variant="outline" onClick={() => setTab("moderation")}>
                  Review content
                </Button>
              </article>
              <article className="member-card">
                <FileWarning />
                <h3>
                  {
                    data.disputes.filter((dispute) =>
                      ["open", "reviewing"].includes(dispute.status),
                    ).length
                  }
                </h3>
                <p>Open or reviewing partnership disputes</p>
                <Button variant="outline" onClick={() => setTab("disputes")}>
                  Review disputes
                </Button>
              </article>
              <article className="member-card">
                <CreditCard />
                <h3>
                  {
                    data.organisations.filter((org) => org.verification_status === "pending").length
                  }
                </h3>
                <p>Organisations with a review in progress</p>
                <Button variant="outline" onClick={() => setTab("verification")}>
                  Review organisations
                </Button>
              </article>
            </div>
            <div className="notice-panel">
              <CalendarDays />
              <p>
                The north-star measure counts accepted partnership offers each month. Active
                agreements additionally require documented terms and confirmation from both parties.
              </p>
            </div>
          </>
        )}
        {tab === "verification" && (
          <section>
            <h2>Organisation verification</h2>
            <p className="section-subtitle form-intro">
              Record reviewed evidence in the notes. “Registered” and “verified” remain clearly
              different states.
            </p>
            <div className="content-list">
              {data.organisations.map((organisation) => (
                <form
                  className="opportunity-card form-stack"
                  key={organisation.id}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const fields = new FormData(event.currentTarget);
                    void run(
                      () =>
                        verifyOrganisation({
                          data: {
                            id: organisation.id,
                            status: fields.get("status") as
                              "registered" | "pending" | "verified" | "rejected",
                            notes: String(fields.get("notes")),
                          },
                        }),
                      "Verification status saved",
                    );
                  }}
                >
                  <div className="card-meta">
                    <span className="pill">
                      {organisation.kind} · {organisation.verification_status}
                      {organisation.admin_hidden
                        ? " · hidden by us"
                        : organisation.published
                          ? " · public"
                          : " · not published"}
                    </span>
                    <span>{organisation.country}</span>
                  </div>
                  <h3>{organisation.name}</h3>
                  <label>
                    Verification status
                    <select
                      className="field"
                      name="status"
                      defaultValue={organisation.verification_status}
                    >
                      <option value="registered">Registered only</option>
                      <option value="pending">Review pending</option>
                      <option value="verified">Verified</option>
                      <option value="rejected">Verification rejected</option>
                    </select>
                  </label>
                  <label>
                    Evidence and review notes
                    <textarea
                      className="field"
                      name="notes"
                      defaultValue={organisation.verification_notes}
                      maxLength={2000}
                      rows={3}
                    />
                  </label>
                  <div className="card-actions">
                    <Button type="submit" disabled={busy}>
                      Save verification review
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        run(
                          () =>
                            setAdminHidden({
                              data: {
                                target: "organisations",
                                id: organisation.id,
                                hidden: !organisation.admin_hidden,
                              },
                            }),
                          organisation.admin_hidden ? "Organisation allowed again" : "Organisation hidden",
                        )
                      }
                    >
                      {organisation.admin_hidden ? "Allow in the directory again" : "Hide from the site"}
                    </Button>
                  </div>
                  {organisation.kind === "company" && (
                    <div className="form-stack border-t border-border pt-4">
                      <label>
                        Premium listing paid until (leave empty for none)
                        <input
                          className="field"
                          type="date"
                          name={`premium-${organisation.id}`}
                          defaultValue={organisation.premium_until ?? ""}
                        />
                      </label>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={(event) => {
                          const input = event.currentTarget.form?.elements.namedItem(
                            `premium-${organisation.id}`,
                          ) as HTMLInputElement | null;
                          void run(
                            () =>
                              setPremiumListing({
                                data: { id: organisation.id, premium_until: input?.value ?? "" },
                              }),
                            "Premium listing saved",
                          );
                        }}
                      >
                        Save premium listing
                      </Button>
                      <p className="privacy-note">
                        Set only after the company has paid. A premium listing is labelled and never
                        changes search order, verification or certification.
                      </p>
                    </div>
                  )}
                </form>
              ))}
            </div>
            {!data.organisations.length && (
              <div className="empty-state">
                <BadgeCheck />
                <h3>No organisations registered</h3>
              </div>
            )}
          </section>
        )}
        {tab === "certification" && <CertificationAdmin />}
        {tab === "moderation" && (
          <section>
            <h2>Story moderation</h2>
            <div className="content-list">
              {data.posts.map((post) => (
                <article className="opportunity-card" key={post.id}>
                  <div className="card-meta">
                    <span className="pill">
                      {post.kind} · {post.status}
                    </span>
                    <span>{post.author_name}</span>
                  </div>
                  <h3>{post.title}</h3>
                  <p className="whitespace-pre-line">{post.body}</p>
                  <div className="card-actions">
                    <Button
                      size="sm"
                      disabled={busy || post.status === "approved"}
                      onClick={() =>
                        run(
                          () => moderatePost({ data: { id: post.id, status: "approved" } }),
                          "Story approved",
                        )
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || post.status === "rejected"}
                      onClick={() =>
                        run(
                          () => moderatePost({ data: { id: post.id, status: "rejected" } }),
                          "Story rejected",
                        )
                      }
                    >
                      Reject
                    </Button>
                  </div>
                </article>
              ))}
            </div>
            <h2 className="mt-10">Comment moderation</h2>
            <div className="content-list">
              {data.comments.map((comment) => (
                <article className="opportunity-card" key={comment.id}>
                  <div className="card-meta">
                    <span className="pill">{comment.status}</span>
                    <span>{comment.author_name}</span>
                  </div>
                  <p>{comment.body}</p>
                  <div className="card-actions">
                    <Button
                      size="sm"
                      disabled={busy || comment.status === "approved"}
                      onClick={() =>
                        run(
                          () => moderateComment({ data: { id: comment.id, status: "approved" } }),
                          "Comment approved",
                        )
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || comment.status === "rejected"}
                      onClick={() =>
                        run(
                          () => moderateComment({ data: { id: comment.id, status: "rejected" } }),
                          "Comment rejected",
                        )
                      }
                    >
                      Reject
                    </Button>
                  </div>
                </article>
              ))}
            </div>
            <h2 className="mt-10">Event moderation</h2>
            <div className="content-list">
              {data.events.map((event) => (
                <article className="opportunity-card" key={event.id}>
                  <div className="card-meta">
                    <span className="pill">{event.status}</span>
                    <span>{event.creator_name}</span>
                  </div>
                  <h3>{event.title}</h3>
                  <p className="privacy-note">
                    {event.event_type} · {new Date(event.starts_at).toLocaleString()} ·{" "}
                    {event.online ? "Online" : [event.location, event.country].filter(Boolean).join(", ")}
                  </p>
                  <p className="whitespace-pre-line">{event.description}</p>
                  {event.external_url && (
                    <p className="break-words">Organiser link: {event.external_url}</p>
                  )}
                  <div className="card-actions">
                    <Button
                      size="sm"
                      disabled={busy || event.status === "approved"}
                      onClick={() =>
                        run(
                          () => moderateEvent({ data: { id: event.id, status: "approved" } }),
                          "Event approved",
                        )
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || event.status === "rejected"}
                      onClick={() =>
                        run(
                          () => moderateEvent({ data: { id: event.id, status: "rejected" } }),
                          "Event rejected",
                        )
                      }
                    >
                      Reject
                    </Button>
                  </div>
                </article>
              ))}
            </div>
            {!data.posts.length && !data.comments.length && !data.events.length && (
              <div className="empty-state">
                <ShieldCheck />
                <h3>No content awaiting review</h3>
              </div>
            )}
          </section>
        )}
        {tab === "disputes" && (
          <section>
            <h2>Partnership disputes</h2>
            <div className="content-list">
              {data.disputes.map((dispute) => (
                <form
                  className="opportunity-card form-stack"
                  key={dispute.id}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const fields = new FormData(event.currentTarget);
                    void run(
                      () =>
                        resolveDispute({
                          data: {
                            id: dispute.id,
                            status: fields.get("status") as
                              "open" | "reviewing" | "resolved" | "closed",
                            notes: String(fields.get("notes")),
                          },
                        }),
                      "Dispute updated",
                    );
                  }}
                >
                  <div className="card-meta">
                    <span className="pill">{dispute.status}</span>
                    <span>{dispute.subject}</span>
                  </div>
                  <p>{dispute.description}</p>
                  <label>
                    Status
                    <select className="field" name="status" defaultValue={dispute.status}>
                      <option value="open">Open</option>
                      <option value="reviewing">Reviewing</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </label>
                  <label>
                    Administrator notes
                    <textarea
                      className="field"
                      name="notes"
                      defaultValue={dispute.admin_notes}
                      maxLength={3000}
                      rows={3}
                    />
                  </label>
                  <Button type="submit" disabled={busy}>
                    Save dispute review
                  </Button>
                </form>
              ))}
            </div>
            {!data.disputes.length && (
              <div className="empty-state">
                <FileWarning />
                <h3>No disputes reported</h3>
              </div>
            )}
          </section>
        )}
        {tab === "offers" && (
          <section>
            <h2>Partnership offers</h2>
            <p className="section-subtitle form-intro">
              Offers go live as soon as a member with a public organisation publishes them. Hide one
              that breaks the rules; the member cannot bring it back themselves.
            </p>
            <div className="content-list">
              {data.opportunities.map((offer) => (
                <article className="opportunity-card" key={offer.id}>
                  <div className="card-meta">
                    <span className="pill">{offer.admin_hidden ? "Hidden by us" : "Allowed"}</span>
                    <span>{new Date(offer.created_at).toLocaleDateString()}</span>
                  </div>
                  <h3>{offer.title}</h3>
                  <p className="whitespace-pre-line">{offer.description}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () =>
                          setAdminHidden({
                            data: {
                              target: "opportunities",
                              id: offer.id,
                              hidden: !offer.admin_hidden,
                            },
                          }),
                        offer.admin_hidden ? "Offer allowed again" : "Offer hidden",
                      )
                    }
                  >
                    {offer.admin_hidden ? "Allow again" : "Hide from the site"}
                  </Button>
                </article>
              ))}
            </div>
            {!data.opportunities.length && (
              <div className="empty-state">
                <Handshake />
                <h3>No offers yet</h3>
              </div>
            )}
          </section>
        )}
        {tab === "members" && (
          <section>
            <h2>Members and membership categories</h2>
            <div className="admin-table">
              {data.profiles.map((profile) => (
                <div key={profile.id}>
                  <strong>{profile.display_name || "Unnamed member"}</strong>
                  <span>{profile.country || "No country supplied"}</span>
                  <span className="pill">{roleFor(profile.id)}</span>
                </div>
              ))}
            </div>
          </section>
        )}
        {tab === "income" && <CommercialEnquiryInbox />}
        {tab === "privacy" && <PrivacyRequestInbox />}
        {tab === "placements" && (
          <section>
            <h2>Paid placements</h2>
            <p className="section-subtitle form-intro">
              Set a date only after a private tourism company has paid. Placements are labelled
              “Featured · paid” or “Promoted · paid”; CBT enterprises are never charged. Premium
              company listings are set under Organisations.
            </p>
            <h3>Partnership opportunities from companies</h3>
            <div className="content-list">
              {data.opportunities
                .filter((item) => roleFor(item.owner_id) === "company")
                .map((item) => (
                  <PlacementForm
                    key={item.id}
                    title={item.title}
                    until={item.featured_until}
                    busy={busy}
                    onSave={(value) =>
                      run(
                        () =>
                          setFeaturedPlacement({
                            data: { target: "opportunities", id: item.id, featured_until: value },
                          }),
                        "Featured opportunity saved",
                      )
                    }
                  />
                ))}
            </div>
            {!data.opportunities.some((item) => roleFor(item.owner_id) === "company") && (
              <p>No company opportunities yet.</p>
            )}
            <h3 className="mt-8">Approved events from companies</h3>
            <div className="content-list">
              {data.events
                .filter(
                  (item) => item.status === "approved" && roleFor(item.creator_id) === "company",
                )
                .map((item) => (
                  <PlacementForm
                    key={item.id}
                    title={item.title}
                    until={item.featured_until}
                    busy={busy}
                    onSave={(value) =>
                      run(
                        () =>
                          setFeaturedPlacement({
                            data: { target: "events", id: item.id, featured_until: value },
                          }),
                        "Event promotion saved",
                      )
                    }
                  />
                ))}
            </div>
            {!data.events.some(
              (item) => item.status === "approved" && roleFor(item.creator_id) === "company",
            ) && <p>No approved company events yet.</p>}
          </section>
        )}
      </section>
    </main>
  );
}

function PlacementForm({
  title,
  until,
  busy,
  onSave,
}: {
  title: string;
  until: string | null;
  busy: boolean;
  onSave: (value: string) => Promise<void>;
}) {
  return (
    <form
      className="opportunity-card form-stack"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(String(new FormData(event.currentTarget).get("until") ?? ""));
      }}
    >
      <h3>{title}</h3>
      <label>
        Paid placement until (leave empty for none)
        <input className="field" type="date" name="until" defaultValue={until ?? ""} />
      </label>
      <Button type="submit" variant="outline" disabled={busy}>
        Save placement
      </Button>
    </form>
  );
}

function AdminAccessError({ error }: ErrorComponentProps) {
  const denied = error instanceof Error && error.message.includes("Administrator access required");
  return (
    <main className="container section">
      <div className="empty-state">
        <ShieldCheck />
        <h1>{denied ? "Administrator access required" : "Administration could not load"}</h1>
        <p>
          {denied
            ? "This area is only for platform administrators. Your member workspace has everything for your account."
            : "Please refresh the page or try again shortly."}
        </p>
        <Button asChild>
          <Link to="/partnerships/dashboard">Go to my dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
