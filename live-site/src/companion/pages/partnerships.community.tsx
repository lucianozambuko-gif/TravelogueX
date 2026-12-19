import { createFileRoute, Link } from "@/companion/router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Heart, MessageCircle, Send, Share2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/companion/lib/partnerships/platform";
import { postKinds, postSchema } from "@/companion/lib/partnerships/ecosystem";
import {
  createComment,
  createPost,
  getCommunityContent,
  reactToPost,
} from "@/companion/lib/partnerships/ecosystem.functions";
import {
  LocationFilterFields,
  LocationFormFields,
} from "@/companion/components/partnerships/location-fields";
import { matchesLocation } from "@/companion/lib/partnerships/locations";

const options = queryOptions({ queryKey: ["community"], queryFn: () => getCommunityContent() });

export const Route = createFileRoute("/partnerships/community")({
  head: () =>
    pageHead(
      "Global CBT community",
      "Read moderated community tourism stories by country and city or town, join discussions and share responsible travel inspiration.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(options),
  component: Community,
});

function Community() {
  const { data } = useSuspenseQuery(options);
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("all");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [commenting, setCommenting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const posts = data.posts.filter(
    (post) =>
      (filter === "all" || post.kind === filter) &&
      matchesLocation(post.country, post.location, country, city),
  );

  async function requireMember() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) toast("Sign in to participate in the community.");
    return !!user;
  }
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["community"] });
  }
  async function submitPost(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!(await requireMember())) return;
    const fields = new FormData(form);
    setBusy(true);
    try {
      const input = postSchema.parse({
        kind: String(fields.get("kind")),
        title: String(fields.get("title")),
        body: String(fields.get("body")),
        country: String(fields.get("country") || ""),
        location: String(fields.get("location") || ""),
      });
      await createPost({ data: input });
      toast.success("Submitted for moderator review");
      form.reset();
      setShowForm(false);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Check your contribution");
    } finally {
      setBusy(false);
    }
  }
  async function submitComment(event: React.FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!(await requireMember())) return;
    const fields = new FormData(form);
    setBusy(true);
    try {
      await createComment({ data: { post_id: postId, body: String(fields.get("body")) } });
      toast.success("Comment submitted for moderator review");
      form.reset();
      setCommenting(null);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to submit your comment");
    } finally {
      setBusy(false);
    }
  }
  async function react(postId: string) {
    if (!(await requireMember())) return;
    const { error } = await reactToPost({ data: { post_id: postId, reaction: "appreciate" } })
      .then(() => ({ error: null }))
      .catch((cause) => ({ error: cause }));
    if (error) toast.error(error instanceof Error ? error.message : "Unable to react");
    else {
      toast.success("Reaction saved");
      await refresh();
    }
  }
  async function share(title: string) {
    try {
      await navigator.clipboard.writeText(`${title} — ${window.location.origin}/community`);
      toast.success("Share link copied");
    } catch {
      toast.error("Unable to copy the link");
    }
  }

  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">A WORLD OF COMMUNITY-LED EXPERIENCES</div>
        <h1 className="page-title">Global CBT community</h1>
        <p>
          Members worldwide can share experiences, ask questions and discuss destinations. New
          contributions and comments are reviewed before publication.
        </p>
      </div>
      <div className="directory-switcher">
        <Button
          onClick={async () => {
            if (await requireMember()) setShowForm(!showForm);
          }}
        >
          <Send />
          Share a contribution
        </Button>
      </div>
      <div className="filters community-location-filters">
        <select
          className="field"
          aria-label="Filter by contribution type"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="all">All contribution types</option>
          {postKinds.map((kind) => (
            <option key={kind.value} value={kind.value}>
              {kind.label}
            </option>
          ))}
        </select>
        <LocationFilterFields
          country={country}
          location={city}
          onCountryChange={setCountry}
          onLocationChange={setCity}
        />
        {(filter !== "all" || country || city) && (
          <Button
            variant="ghost"
            onClick={() => {
              setFilter("all");
              setCountry("");
              setCity("");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>
      {showForm && (
        <form className="form-stack registration-section form-intro" onSubmit={submitPost}>
          <div className="form-grid">
            <label>
              Contribution type
              <select className="field" name="kind" defaultValue="discussion">
                {postKinds.map((kind) => (
                  <option key={kind.value} value={kind.value}>
                    {kind.label}
                  </option>
                ))}
              </select>
            </label>
            <LocationFormFields
              required={false}
              countryLabel="Country (optional)"
              locationLabel="City, town or local area (optional)"
            />
          </div>
          <label>
            Title
            <input className="field" name="title" required minLength={5} maxLength={160} />
          </label>
          <label>
            Your contribution
            <textarea
              className="field"
              name="body"
              required
              minLength={20}
              maxLength={4000}
              rows={6}
            />
          </label>
          <p className="privacy-note">
            Do not include private contact details. Submission does not guarantee publication.
          </p>
          <Button type="submit" disabled={busy}>
            {busy ? "Submitting…" : "Submit for review"}
          </Button>
        </form>
      )}
      {posts.length ? (
        <div className="content-list">
          {posts.map((post) => {
            const comments = data.comments.filter((comment) => comment.post_id === post.id);
            const reactions =
              data.reactions.find((row) => row.post_id === post.id)?.reaction_count ?? 0;
            return (
              <article className="opportunity-card" key={post.id}>
                <div className="card-meta">
                  <span className="pill">
                    {postKinds.find((kind) => kind.value === post.kind)?.label ?? "Contribution"}
                  </span>
                  <span>
                    {post.author_name}
                    {post.country
                      ? ` · ${post.location ? `${post.location}, ` : ""}${post.country}`
                      : ""}
                  </span>
                </div>
                <h3>{post.title}</h3>
                <p>{post.body}</p>
                <div className="card-actions">
                  <Button variant="outline" size="sm" onClick={() => react(post.id)}>
                    <Heart />
                    Appreciate {Number(reactions) || ""}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCommenting(commenting === post.id ? null : post.id)}
                  >
                    <MessageCircle />
                    Comments {comments.length || ""}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => share(post.title)}>
                    <Share2 />
                  </Button>
                </div>
                {comments.length > 0 && (
                  <div className="comment-list">
                    {comments.map((comment) => (
                      <div key={comment.id}>
                        <strong>{comment.author_name}</strong>
                        <p>{comment.body}</p>
                      </div>
                    ))}
                  </div>
                )}
                {commenting === post.id && (
                  <form
                    className="form-stack comment-form"
                    onSubmit={(event) => submitComment(event, post.id)}
                  >
                    <label>
                      Add a constructive comment
                      <textarea
                        className="field"
                        name="body"
                        required
                        minLength={2}
                        maxLength={1200}
                        rows={3}
                      />
                    </label>
                    <Button type="submit" disabled={busy}>
                      Submit comment for review
                    </Button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <Users size={32} />
          <h3>
            {data.posts.length
              ? "No contributions match these filters"
              : "Start the first global conversation"}
          </h3>
          <p>
            Approved member stories and discussions will appear here. No sample members or
            fabricated conversations are shown.
          </p>
          <Button
            onClick={async () => {
              if (await requireMember()) setShowForm(true);
            }}
          >
            Share a contribution
          </Button>
        </div>
      )}
      <p className="section-subtitle mt-8">
        Be respectful, protect privacy and do not post spam.{" "}
        <Link to="/partnerships/auth" className="text-primary">
          Join TravelogueX Partnerships
        </Link>{" "}
        to participate.
      </p>
    </main>
  );
}
