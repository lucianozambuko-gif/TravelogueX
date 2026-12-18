import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Mail, MapPin } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useCreateSupportRequest } from "@/hooks/useSupport";
import {
  CONTACT_ADDRESS_LINES,
  CONTACT_EMAIL,
  CONTACT_MESSAGE_MAX,
  buildContactMailto,
  contactMessageProblem,
  contactSubject,
} from "@/lib/contact";

/**
 * Contact page. Signed-in members' messages go to the team's support queue
 * (Admin > Support, answered in Dashboard > Help & support). Signed-out
 * visitors' messages open their own email app, addressed to the team.
 */
const ContactPage = () => {
  const { user } = useAuth();
  const create = useCreateSupportRequest();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = { name, email, subject, message };
    const problem = contactMessageProblem(input, !!user);
    if (problem) {
      toast({ title: problem, variant: "destructive" });
      return;
    }
    if (!user) {
      window.location.href = buildContactMailto(input);
      return;
    }
    try {
      await create.mutateAsync({ subject: contactSubject(input), message });
      setSubject("");
      setMessage("");
      setSent(true);
      toast({ title: "Sent to our team", description: "You'll see the reply in your dashboard." });
    } catch (err) {
      toast({ title: "Could not send", description: err instanceof Error ? err.message : undefined, variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 container py-10 max-w-3xl font-body">
        <div className="flex items-center gap-2 mb-4 h-12">
          <img src="/logo-travel.png" alt="TravelogueX" className="h-full w-auto object-contain" />
          <h1 className="font-display text-2xl font-bold text-foreground">Contact us</h1>
        </div>
        <p className="text-sm text-muted-foreground mb-8">
          Questions about your account, a payment, a listing, or partnering with TravelogueX? Get in touch and we'll get
          back to you as soon as we can.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 mb-8">
          <section className="bg-card border border-border rounded-lg p-6">
            <h2 className="font-display text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
              <Mail className="h-5 w-5 text-accent" /> Email
            </h2>
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-sm text-accent hover:underline break-all">
              {CONTACT_EMAIL}
            </a>
          </section>
          <section className="bg-card border border-border rounded-lg p-6">
            <h2 className="font-display text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
              <MapPin className="h-5 w-5 text-accent" /> Address
            </h2>
            <address className="not-italic text-sm text-muted-foreground leading-relaxed">
              {CONTACT_ADDRESS_LINES.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </address>
          </section>
        </div>

        <section className="bg-card border border-border rounded-lg p-6">
          <h2 className="font-display text-lg font-semibold text-foreground mb-1">Send us a message</h2>
          <p className="text-sm text-muted-foreground mb-4">
            {user ? (
              <>
                Your message goes straight to our team. You'll see the reply under{" "}
                <Link to="/dashboard?section=support" className="text-accent hover:underline">
                  Help &amp; support
                </Link>{" "}
                in your dashboard.
              </>
            ) : (
              <>Fill in the form and press Send. Your email app opens with the message ready to send to our team.</>
            )}
          </p>
          {sent && user && (
            <p className="text-sm text-foreground mb-4">
              Thanks, your message has been sent.{" "}
              <Link to="/dashboard?section=support" className="text-accent hover:underline">
                See your messages
              </Link>
            </p>
          )}
          <form onSubmit={submit} className="space-y-4">
            {!user && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="contact-name" className="text-xs">Your name</Label>
                  <Input id="contact-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
                </div>
                <div>
                  <Label htmlFor="contact-email" className="text-xs">Your email</Label>
                  <Input id="contact-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} />
                </div>
              </div>
            )}
            <div>
              <Label htmlFor="contact-subject" className="text-xs">Subject (optional)</Label>
              <Input id="contact-subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} />
            </div>
            <div>
              <Label htmlFor="contact-message" className="text-xs">Message</Label>
              <Textarea
                id="contact-message"
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={CONTACT_MESSAGE_MAX}
              />
              <p className="text-xs text-muted-foreground mt-1 text-right">
                {message.length}/{CONTACT_MESSAGE_MAX}
              </p>
            </div>
            <Button type="submit" disabled={create.isPending} className="bg-accent text-accent-foreground hover:bg-gold-dark">
              {create.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Send message
            </Button>
          </form>
        </section>

        <p className="text-xs text-muted-foreground mt-6">
          Asking about a refund? See{" "}
          <Link to="/terms#payments" className="text-accent hover:underline">
            Payments, subscriptions and refunds
          </Link>{" "}
          in our Terms of Use.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
};

export default ContactPage;
