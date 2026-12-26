import { createFileRoute, Link } from "@/companion/router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Award, BookOpen, CalendarDays, Check, Compass, Heart, Mail } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pageHead, interestOptions } from "@/companion/lib/partnerships/platform";
import { learningModules, newsletterSchema } from "@/companion/lib/partnerships/ecosystem";
import { getMyPassport, saveNewsletterPreferences } from "@/companion/lib/partnerships/ecosystem.functions";

const options = queryOptions({ queryKey: ["passport"], queryFn: () => getMyPassport() });

export const Route = createFileRoute("/partnerships/_member/passport")({
  head: () =>
    pageHead(
      "My digital CBT passport",
      "See your real TravelogueX Partnerships learning, event, community and partnership engagement badges.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(options),
  component: Passport,
});

function Passport() {
  const { data } = useSuspenseQuery(options);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const counts = [
    { label: "Saved organisations", value: data.counts.saved, icon: Compass },
    { label: "Followed initiatives", value: data.counts.followed, icon: Heart },
    { label: "Learning modules", value: data.counts.learning, icon: BookOpen },
    { label: "Event interests", value: data.counts.events, icon: CalendarDays },
    { label: "Approved contributions", value: data.counts.contributions, icon: Award },
  ];

  async function savePreferences(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const input = newsletterSchema.parse({
        frequency: String(fields.get("frequency")),
        topics: fields.getAll("topics").map(String),
      });
      await saveNewsletterPreferences({ data: input });
      toast.success("Newsletter preferences saved");
      await queryClient.invalidateQueries({ queryKey: ["passport"] });
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to save preferences");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">YOUR REAL PLATFORM PARTICIPATION</div>
        <h1 className="page-title">
          {data.profile?.display_name ? `${data.profile.display_name}’s` : "My"} digital CBT
          passport
        </h1>
        <p>
          A personal record of your TravelogueX Partnerships activity. This is an engagement
          profile, not an official travel document, accreditation or evidence of financial impact.
        </p>
      </div>
      <div className="workspace-summary">
        {counts.map((item) => (
          <div key={item.label}>
            <item.icon />
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
      <div className="section-heading">
        <div>
          <div className="eyebrow">ACHIEVEMENT BADGES</div>
          <h2>Earned through participation</h2>
        </div>
        <Button variant="outline" asChild>
          <Link to="/partnerships/learning">Continue learning</Link>
        </Button>
      </div>
      <div className="passport-grid swipe-row">
        {data.badges.map((badge) => (
          <article className={`badge-card ${badge.earned ? "badge-earned" : ""}`} key={badge.slug}>
            <Award />
            <h3>{badge.name}</h3>
            <p>{badge.description}</p>
            <span className="pill">
              {badge.earned ? (
                <>
                  <Check />
                  Earned
                </>
              ) : (
                "Not yet earned"
              )}
            </span>
          </article>
        ))}
      </div>
      <div className="prose-content">
        <h2>Completed learning</h2>
        {data.completedModules.length ? (
          <ul>
            {learningModules
              .filter((module) => data.completedModules.includes(module.slug))
              .map((module) => (
                <li key={module.slug}>{module.title}</li>
              ))}
          </ul>
        ) : (
          <p>
            No modules completed yet. Your progress appears only after you mark a module complete.
          </p>
        )}
      </div>
      <section className="registration-section mt-10">
        <div className="eyebrow">
          <Mail />
          PERSONAL UPDATES
        </div>
        <h2>Newsletter preferences</h2>
        <p className="section-subtitle">
          Newsletters are sent only if you choose Monthly or Weekly — that choice is your consent,
          and you can switch back to “No newsletter” at any time. Nothing is sent until an email
          service is connected.
        </p>
        <form className="form-stack" onSubmit={savePreferences}>
          <label>
            Frequency
            <select
              className="field"
              name="frequency"
              defaultValue={data.newsletter?.frequency ?? "never"}
            >
              <option value="never">No newsletter</option>
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
            </select>
          </label>
          <details className="mechanism-fold">
            <summary>
              <strong>Topics</strong> — tap to choose
            </summary>
            <div className="choice-grid">
              {interestOptions.map((topic) => (
                <label className="choice-option" key={topic}>
                  <input
                    type="checkbox"
                    name="topics"
                    value={topic}
                    defaultChecked={data.newsletter?.topics.includes(topic)}
                  />
                  {topic}
                </label>
              ))}
            </div>
          </details>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save preferences"}
          </Button>
        </form>
      </section>
    </main>
  );
}
