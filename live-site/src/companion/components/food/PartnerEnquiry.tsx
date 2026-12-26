import { useState } from "react";
import { Check, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
export function PartnerEnquiry({ plan, onClose }: { plan: string | null; onClose: () => void }) {
  const [submitted, setSubmitted] = useState(false);
  return (
    <Dialog
      open={Boolean(plan)}
      onOpenChange={(v) => {
        if (!v) {
          setSubmitted(false);
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-lg">
        <DialogTitle className="pr-6 font-serif text-2xl">
          {submitted ? "Your partner preview is ready" : "Become a Food Partner"}
        </DialogTitle>
        <DialogDescription>
          {plan} · Demonstration only; nothing is sent or saved.
        </DialogDescription>
        {submitted ? (
          <div className="py-4">
            <Check className="mb-4 h-9 w-9 text-food" />
            <p className="text-sm leading-relaxed">
              This shows the proposed next step: review the business profile, confirm consent and
              campaign terms, then activate a listing after moderation. No registration, charge or
              live listing has been created.
            </p>
            <Button
              className="mt-5"
              onClick={() => {
                setSubmitted(false);
                onClose();
              }}
            >
              Finish preview
            </Button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="space-y-4"
          >
            <label className="block text-sm">
              Business name
              <input
                required
                name="business"
                className="mt-2 w-full rounded border border-input bg-card px-3 py-2"
                placeholder="Your restaurant, café or experience"
              />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="text-sm">
                Business type
                <select
                  className="mt-2 w-full rounded border border-input bg-card px-2 py-2"
                  name="type"
                >
                  {[
                    "Restaurant",
                    "Café / bakery",
                    "Food producer",
                    "Winery",
                    "Culinary operator",
                    "Community provider",
                    "Hospitality business",
                    "Destination organisation",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Destination
                <input
                  required
                  name="destination"
                  className="mt-2 w-full rounded border border-input bg-card px-3 py-2"
                  placeholder="City, country"
                />
              </label>
            </div>
            <label className="block text-sm">
              Business email
              <input
                required
                type="email"
                name="email"
                placeholder="contact@example.com"
                className="mt-2 w-full rounded border border-input bg-card px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              Your food story
              <textarea
                name="story"
                rows={3}
                className="mt-2 w-full rounded border border-input bg-card px-3 py-2"
                placeholder="What makes your place or experience special?"
              />
            </label>
            <label className="flex items-start gap-2 text-xs text-muted-foreground">
              <input required type="checkbox" className="mt-0.5" />I understand this is an unsaved
              prototype, not a registration or payment.
            </label>
            <Button type="submit" className="w-full">
              <Store />
              Preview partner registration
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
