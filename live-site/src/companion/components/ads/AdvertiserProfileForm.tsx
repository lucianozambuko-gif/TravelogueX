import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { advertiserCategories, resizeImage, type Advertiser } from "@/companion/lib/ads";

export function AdvertiserProfileForm({
  userId,
  existing,
  onSaved,
}: {
  userId: string;
  existing?: Advertiser | null | undefined;
  onSaved: () => void;
}) {
  const [f, setF] = useState({
    company_name: existing?.company_name ?? "",
    website: existing?.website ?? "",
    contact_email: existing?.contact_email ?? "",
    phone: existing?.phone ?? "",
    category: existing?.category ?? "Hotels & stays",
    country: existing?.country ?? "",
    description: existing?.description ?? "",
  });
  const [logo, setLogo] = useState<string | null>(existing?.logo_url ?? null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set =
    (k: keyof typeof f) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const row = { ...f, logo_url: logo, user_id: userId };
    const { error } = existing
      ? await supabase.from("advertisers").update(row).eq("id", existing.id)
      : await supabase.from("advertisers").insert(row);
    setBusy(false);
    if (error) setErr(error.message);
    else onSaved();
  }

  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <Label htmlFor="company">Company name</Label>
        <Input
          id="company"
          required
          maxLength={120}
          value={f.company_name}
          onChange={set("company_name")}
        />
      </div>
      <div>
        <Label htmlFor="website">Website</Label>
        <Input
          id="website"
          type="url"
          placeholder="https://"
          value={f.website}
          onChange={set("website")}
        />
      </div>
      <div>
        <Label htmlFor="cemail">Contact email</Label>
        <Input
          id="cemail"
          type="email"
          required
          value={f.contact_email}
          onChange={set("contact_email")}
        />
      </div>
      <div>
        <Label htmlFor="phone">Phone</Label>
        <Input id="phone" value={f.phone} onChange={set("phone")} />
      </div>
      <div>
        <Label htmlFor="country">Country</Label>
        <Input id="country" value={f.country} onChange={set("country")} />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor="category">Business category</Label>
        <select
          id="category"
          value={f.category}
          onChange={set("category")}
          className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          {advertiserCategories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor="desc">About your business</Label>
        <Textarea id="desc" maxLength={600} value={f.description} onChange={set("description")} />
      </div>
      <div className="sm:col-span-2 flex items-center gap-4">
        <span className="tx-stamp grid h-16 w-16 shrink-0 place-items-center bg-cream p-2">
          {logo ? (
            <img src={logo} alt="Logo preview" className="h-full w-full object-contain" />
          ) : (
            <span className="text-[10px] text-cream-foreground">Logo</span>
          )}
        </span>
        <div className="min-w-0">
          <Label htmlFor="logo">Company logo</Label>
          <Input
            id="logo"
            type="file"
            accept="image/*"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) setLogo(await resizeImage(file, 300, 300, 0.9));
            }}
          />
          <p className="mt-1 text-xs text-muted-foreground">Resized to 300×300 automatically.</p>
        </div>
      </div>
      {err && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {err}
        </p>
      )}
      <div className="sm:col-span-2">
        <Button type="submit" disabled={busy}>
          {existing ? "Save profile" : "Save and continue"}
        </Button>
      </div>
    </form>
  );
}
