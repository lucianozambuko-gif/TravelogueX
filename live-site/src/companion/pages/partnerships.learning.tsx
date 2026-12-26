import { createFileRoute } from "@/companion/router";
import { useEffect, useState } from "react";
import { BookOpen, Check, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/companion/lib/partnerships/platform";
import { learningModules } from "@/companion/lib/partnerships/ecosystem";
import {
  completeLearningModule,
  getMyPassport,
  removeLearningModule,
} from "@/companion/lib/partnerships/ecosystem.functions";

export const Route = createFileRoute("/partnerships/learning")({
  head: () =>
    pageHead(
      "CBT learning hub",
      "Complete practical learning modules about community ownership, fair partnerships, responsible discovery and verification.",
    ),
  component: Learning,
});

function Learning() {
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase.auth
      .getUser()
      .then(async ({ data: { user } }) => {
        if (!user || !active) return;
        const passport = await getMyPassport();
        if (active) setCompleted(new Set(passport.completedModules));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function toggle(slug: string, isComplete: boolean) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast("Sign in to record your learning progress.");
      return;
    }
    setBusy(slug);
    try {
      if (isComplete) await removeLearningModule({ data: { module_slug: slug } });
      else await completeLearningModule({ data: { module_slug: slug } });
      setCompleted((current) => {
        const next = new Set(current);
        if (isComplete) next.delete(slug);
        else next.add(slug);
        return next;
      });
      toast.success(
        isComplete ? "Completion removed" : "Module completed — your passport is updated",
      );
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to update learning progress");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">PRACTICAL KNOWLEDGE. SHARED FAIRLY.</div>
        <h1 className="page-title">CBT knowledge & learning hub</h1>
        <p>
          Free, practical modules for community enterprises, tourism companies and individual
          members. Completion is recorded in your personal digital passport.
        </p>
      </div>
      <div className="notice-panel">
        <BookOpen />
        <p>
          <strong>
            {completed.size} of {learningModules.length} modules completed.
          </strong>{" "}
          These are platform learning records, not accredited qualifications.
        </p>
      </div>
      <div className="learning-grid">
        {learningModules.map((module) => {
          const isComplete = completed.has(module.slug);
          return (
            <article className="member-card learning-card" key={module.slug}>
              <div className="card-meta">
                <span className="pill">{module.category}</span>
                <span>
                  <Clock /> {module.minutes} min
                </span>
              </div>
              <h3>{module.title}</h3>
              <p>{module.summary}</p>
              <details>
                <summary>Open learning module</summary>
                <div className="lesson-content">
                  {module.lessons.map((lesson, index) => (
                    <div key={lesson}>
                      <span>{index + 1}</span>
                      <p>{lesson}</p>
                    </div>
                  ))}
                </div>
              </details>
              <Button
                variant={isComplete ? "outline" : "default"}
                disabled={busy === module.slug}
                onClick={() => toggle(module.slug, isComplete)}
              >
                {isComplete ? (
                  <>
                    <Check />
                    Completed — undo
                  </>
                ) : (
                  "Mark module complete"
                )}
              </Button>
            </article>
          );
        })}
      </div>
      <div className="prose-content">
        <h2>Learning without gatekeeping</h2>
        <p>
          Core learning remains free for every membership type. Any future premium resources will be
          clearly labelled, and payment will never influence verification or partnership impact.
        </p>
      </div>
    </main>
  );
}
