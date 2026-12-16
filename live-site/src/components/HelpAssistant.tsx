import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HelpCircle, Loader2, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { getEdgeFunctionError } from "@/lib/edgeFunctionError";
import {
  QUESTION_MAX,
  historyForRequest,
  pageForRequest,
  safeHelpLinks,
  starterQuestions,
  type HelpMessage,
} from "@/lib/helpAssistant";

// Pages with their own fixed bottom bar: lift the button above it.
const HAS_BOTTOM_BAR = [/^\/trip\/new/, /^\/trip\/[^/]+\/edit/];

/**
 * The help button and chat panel shown on every page. It explains how to use
 * TravelogueX; it can't see or change anyone's account.
 */
const HelpAssistant = () => {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<HelpMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const { data: portal } = useQuery({
    queryKey: ["help-portal", user?.id ?? null],
    enabled: !!user && open,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("members").select("profile_category").eq("user_id", user!.id).maybeSingle();
      return (data?.profile_category ?? null) as string | null;
    },
  });

  // Start fresh when someone signs in or out.
  useEffect(() => setMessages([]), [user?.id]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const ask = async (text: string) => {
    const question = text.trim().slice(0, QUESTION_MAX);
    if (question.length < 2 || sending) return;
    const history = historyForRequest(messages);
    setMessages((m) => [...m, { role: "user", content: question }]);
    setDraft("");
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("ai-help-assistant", {
        body: { question, history, page: pageForRequest(pathname, search) },
      });
      if (error) throw error;
      const answer = typeof data?.answer === "string" ? data.answer : "";
      if (!answer) throw new Error("empty");
      setMessages((m) => [...m, { role: "assistant", content: answer, links: safeHelpLinks(data?.links) }]);
    } catch (e) {
      const info = await getEdgeFunctionError(e, "The help assistant couldn't answer just now. Please try again.");
      setMessages((m) => [...m, { role: "assistant", content: info.message, error: true }]);
    } finally {
      setSending(false);
    }
  };

  const lifted = HAS_BOTTOM_BAR.some((r) => r.test(pathname));

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open TravelogueX help"
          className={`fixed left-4 sm:left-6 ${lifted ? "bottom-24" : "bottom-6"} z-50 flex items-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground shadow-lg hover:bg-gold-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-ring font-body`}
        >
          <HelpCircle className="h-5 w-5" />
          <span className="hidden sm:inline">Help</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="TravelogueX help"
          className={`fixed left-2 right-2 sm:left-6 sm:right-auto ${lifted ? "bottom-24" : "bottom-4 sm:bottom-6"} z-50 flex max-h-[75vh] sm:w-[380px] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl font-body`}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-accent" />
              <p className="font-semibold text-foreground">TravelogueX help</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close help" className="rounded p-1 text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Ask how to do anything on TravelogueX and I'll show you where it is. I can explain things, but I can't see or change your account.
                </p>
                <div className="flex flex-wrap gap-2">
                  {starterQuestions(user ? portal : null).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => ask(q)}
                      className="rounded-full border border-border px-3 py-1.5 text-left text-xs text-foreground hover:border-accent hover:text-accent"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="ml-8 rounded-lg bg-accent/15 px-3 py-2 text-sm text-foreground whitespace-pre-line">
                  {m.content}
                </div>
              ) : (
                <div key={i} className={`mr-4 space-y-2 rounded-lg px-3 py-2 text-sm whitespace-pre-line ${m.error ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground"}`}>
                  <p>{m.content}</p>
                  {!!m.links?.length && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {m.links.map((l) => (
                        <Link
                          key={l.path}
                          to={l.path}
                          onClick={() => window.innerWidth < 640 && setOpen(false)}
                          className="rounded-md border border-accent/50 px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent/10"
                        >
                          {l.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ),
            )}

            {sending && (
              <div className="mr-4 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Finding the answer…
              </div>
            )}
          </div>

          <form
            className="border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft);
            }}
          >
            <div className="flex items-end gap-2">
              <Textarea
                ref={inputRef}
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, QUESTION_MAX))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    ask(draft);
                  }
                }}
                rows={1}
                placeholder="How do I…"
                aria-label="Your question"
                className="min-h-[40px] max-h-28 resize-none text-sm"
              />
              <Button type="submit" size="icon" disabled={sending || draft.trim().length < 2} aria-label="Send question" className="bg-accent text-accent-foreground hover:bg-gold-dark">
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              AI answers can be wrong.{" "}
              {user ? (
                <Link to="/dashboard?section=support" className="text-accent hover:underline">Ask our team</Link>
              ) : (
                <Link to="/register" className="text-accent hover:underline">Join TravelogueX</Link>
              )}{" "}
              {user ? "for anything about your account." : "to get answers for your portal."}
            </p>
          </form>
        </div>
      )}
    </>
  );
};

export default HelpAssistant;
