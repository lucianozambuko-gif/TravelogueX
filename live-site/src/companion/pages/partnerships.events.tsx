import { createFileRoute } from "@/companion/router";
import { isCurrentPlacement } from "@/companion/lib/partnerships/revenue";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarDays, Globe2, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/companion/lib/partnerships/platform";
import { eventSchema, eventTypes } from "@/companion/lib/partnerships/ecosystem";
import {
  createEvent,
  getPublicEvents,
  registerEventInterest,
} from "@/companion/lib/partnerships/ecosystem.functions";
import {
  LocationFilterFields,
  LocationFormFields,
} from "@/companion/components/partnerships/location-fields";
import { matchesLocation } from "@/companion/lib/partnerships/locations";

const options = queryOptions({ queryKey: ["events"], queryFn: () => getPublicEvents() });
const whenOptions = [
  { value: "", label: "Any date" },
  { value: "upcoming", label: "Upcoming" },
  { value: "week", label: "Next 7 days" },
  { value: "month", label: "Next 30 days" },
  { value: "quarter", label: "Next 3 months" },
  { value: "year", label: "Next 12 months" },
  { value: "past", label: "Past events" },
];
function matchesWhen(startsAt: string, when: string, now = Date.now()) {
  if (!when) return true;
  const start = new Date(startsAt).getTime();
  if (when === "past") return start < now;
  if (start < now) return false;
  const days = { upcoming: Infinity, week: 7, month: 30, quarter: 92, year: 366 }[when] ?? Infinity;
  return start - now <= days * 86_400_000;
}
const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));

export const Route = createFileRoute("/partnerships/events")({
  head: () =>
    pageHead(
      "CBT events & activities",
      "Discover moderated global CBT festivals, workshops, webinars and discussions by country and city or town, and register your interest.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(options),
  component: Events,
});

function Events() {
  const { data: events } = useSuspenseQuery(options);
  const queryClient = useQueryClient();
  const [type, setType] = useState("");
  const [online, setOnline] = useState("");
  const [when, setWhen] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formOnline, setFormOnline] = useState(false);
  const [busy, setBusy] = useState(false);
  const filtered = events.filter(
    (event) =>
      (!type || event.event_type === type) &&
      (!online || String(event.online) === online) &&
      matchesWhen(event.starts_at, when) &&
      matchesLocation(event.country, event.location, country, city),
  );

  async function requireMember() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) toast("Sign in to submit events or register interest.");
    return !!user;
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!(await requireMember())) return;
    const fields = new FormData(form);
    setBusy(true);
    try {
      const input = eventSchema.parse({
        title: String(fields.get("title")),
        description: String(fields.get("description")),
        event_type: String(fields.get("event_type")),
        country: String(fields.get("country") || ""),
        location: String(fields.get("location") || ""),
        venue: String(fields.get("venue") || ""),
        online: fields.get("online") === "on",
        starts_at: new Date(String(fields.get("starts_at"))).toISOString(),
        ends_at: fields.get("ends_at") ? new Date(String(fields.get("ends_at"))).toISOString() : "",
        external_url: String(fields.get("external_url") || ""),
      });
      await createEvent({ data: input });
      toast.success("Event submitted for moderator review");
      form.reset();
      setFormOnline(false);
      setShowForm(false);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Check the event details");
    } finally {
      setBusy(false);
    }
  }
  async function interested(eventId: string) {
    if (!(await requireMember())) return;
    try {
      await registerEventInterest({ data: { event_id: eventId, status: "interested" } });
      toast.success("Interest saved to your digital passport");
      await queryClient.invalidateQueries({ queryKey: ["events"] });
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to register interest");
    }
  }

  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">MEET. LEARN. COLLABORATE.</div>
        <h1 className="page-title">Global CBT events & activities</h1>
        <p>
          Discover community tourism festivals, learning sessions and professional discussions.
          Event submission is open worldwide, subject to moderation.
        </p>
      </div>
      <div className="filters">
        <select
          className="field"
          aria-label="Filter event type"
          value={type}
          onChange={(event) => setType(event.target.value)}
        >
          <option value="">All event types</option>
          {eventTypes.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <select
          className="field"
          aria-label="Filter event format"
          value={online}
          onChange={(event) => setOnline(event.target.value)}
        >
          <option value="">Online and in person</option>
          <option value="true">Online</option>
          <option value="false">In person</option>
        </select>
        <select
          className="field"
          aria-label="Filter by date"
          value={when}
          onChange={(event) => setWhen(event.target.value)}
        >
          {whenOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <LocationFilterFields
          country={country}
          location={city}
          onCountryChange={setCountry}
          onLocationChange={setCity}
        />
        {(type || online || when || country || city) && (
          <Button
            variant="ghost"
            onClick={() => {
              setType("");
              setOnline("");
              setWhen("");
              setCountry("");
              setCity("");
            }}
          >
            Clear filters
          </Button>
        )}
        <Button
          onClick={async () => {
            if (await requireMember()) setShowForm(!showForm);
          }}
        >
          <Plus />
          Submit an event
        </Button>
      </div>
      {showForm && (
        <form className="form-stack registration-section form-intro" onSubmit={submit}>
          <div className="form-grid">
            <label>
              Event title
              <input className="field" name="title" required minLength={5} maxLength={160} />
            </label>
            <label>
              Event type
              <select className="field" name="event_type">
                {eventTypes.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <label>
              Starts (your local time)
              <input className="field" type="datetime-local" name="starts_at" required />
            </label>
            <label>
              Ends <span className="optional">Optional</span>
              <input className="field" type="datetime-local" name="ends_at" />
            </label>
          </div>
          <label className="consent-row">
            <input
              type="checkbox"
              name="online"
              checked={formOnline}
              onChange={(event) => setFormOnline(event.target.checked)}
            />
            This is an online event
          </label>
          <div className="form-grid">
            <LocationFormFields required={!formOnline} disabled={formOnline} />
            <label>
              Venue or landmark <span className="optional">Optional</span>
              <input className="field" name="venue" maxLength={160} disabled={formOnline} />
            </label>
          </div>
          <label>
            Description
            <textarea
              className="field"
              name="description"
              required
              minLength={20}
              maxLength={3000}
              rows={5}
            />
          </label>
          <label>
            External organiser link <span className="optional">Optional; no travel bookings</span>
            <input className="field" type="url" name="external_url" placeholder="https://" />
          </label>
          <Button type="submit" disabled={busy}>
            {busy ? "Submitting…" : "Submit event for review"}
          </Button>
        </form>
      )}
      {filtered.length ? (
        <div className="discovery-grid">
          {filtered.map((event) => (
            <article className="member-card event-card" key={event.id}>
              <div className="card-meta">
                <span className="pill">{event.event_type}</span>
                {isCurrentPlacement(event.featured_until) && (
                  <span className="pill premium-pill">Promoted · paid</span>
                )}
                <span>
                  {event.online ? (
                    <>
                      <Globe2 />
                      Online
                    </>
                  ) : (
                    <>
                      <MapPin />
                      {event.country}
                    </>
                  )}
                </span>
              </div>
              <h3>{event.title}</h3>
              <p>{event.description}</p>
              <div className="event-date">
                <CalendarDays />
                <span>{formatDate(event.starts_at)} UTC</span>
              </div>
              {!event.online && (
                <p>
                  {event.location}, {event.country}
                  {event.venue ? (
                    <>
                      <br />
                      {event.venue}
                    </>
                  ) : null}
                </p>
              )}
              <p className="privacy-note">
                Submitted by {event.creator_name}. Moderated listing; confirm details with the
                organiser.
              </p>
              <div className="card-actions">
                <Button onClick={() => interested(event.id)}>Register interest</Button>
                {event.external_url && (
                  <Button variant="outline" asChild>
                    <a href={event.external_url} target="_blank" rel="noopener noreferrer">
                      Organiser website
                    </a>
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <CalendarDays size={32} />
          <h3>{events.length ? "No events match these filters" : "Share the first CBT event"}</h3>
          <p>
            Approved global events will appear here. No illustrative events are presented as real.
          </p>
          <Button
            onClick={async () => {
              if (await requireMember()) setShowForm(true);
            }}
          >
            Submit an event
          </Button>
        </div>
      )}
    </main>
  );
}
