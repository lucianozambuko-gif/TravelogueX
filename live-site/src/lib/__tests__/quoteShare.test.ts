import { describe, expect, it } from "vitest";
import { birdEmailUrl, buildQuoteEmail, type QuoteEmailData } from "../../../supabase/functions/_shared/quoteEmail";
import { quoteEmailMessage, quoteWhatsAppText, quoteWhatsAppUrl } from "@/lib/quoteShare";

const site = "https://traveloguex.com";
const data = (over: Partial<QuoteEmailData> = {}): QuoteEmailData => ({
  updated: false,
  traveller_name: "Thandi Mokoena",
  agent_name: "Cape Trips",
  title: "7 nights in Cape Town",
  details: "Stay\nTransfers",
  travel_start: "2027-03-10",
  travel_end: "2027-03-17",
  travellers: 2,
  total_price: "25000.00",
  valid_until: "2027-01-05",
  ...over,
});

describe("quote email", () => {
  it("carries the offer and a link to answer it", () => {
    const m = buildQuoteEmail(data(), `${site}/`);
    expect(m.subject).toBe("Quote from Cape Trips: 7 nights in Cape Town");
    for (const body of [m.html, m.text]) {
      for (const part of ["Hi Thandi,", "R25,000.00", "10 Mar 2027 to 17 Mar 2027", "5 Jan 2027", `${site}/dashboard?section=quotes`]) {
        expect(body).toContain(part);
      }
    }
    expect(m.html).toContain("Stay<br>Transfers");
  });
  it("says when a quote changed, and leaves out what isn't set", () => {
    const m = buildQuoteEmail(data({ updated: true, travel_start: null, travel_end: null, travellers: null, details: "" }), site);
    expect(m.subject).toMatch(/^Updated quote from /);
    expect(m.text).toContain("has updated your quote");
    expect(m.text).not.toMatch(/Dates|Travellers:/);
  });
  it("treats what members typed as text", () => {
    const m = buildQuoteEmail(
      data({ title: "Trip\r\nBcc: x@y.co", agent_name: "<b>A</b>", details: '<a href="https://evil.co">pay</a><script>1</script>' }),
      site,
    );
    expect(m.subject).not.toMatch(/[\r\n]/);
    expect(m.html).not.toMatch(/<script|<b>|evil\.co"/);
    expect(m.html).toContain("&lt;script&gt;");
  });
  it("picks Bird's host from the key", () => {
    expect(birdEmailUrl("bk_eu1_abc")).toBe("https://eu1.platform.bird.com/v1/email/messages");
    expect(birdEmailUrl("bk_us1_abc")).toBe("https://us1.platform.bird.com/v1/email/messages");
    expect(birdEmailUrl("")).toBeNull();
    expect(birdEmailUrl("bk_x.evil.co/_a")).toBeNull();
  });
});

describe("quote on WhatsApp", () => {
  const q = { title: "Cape & Winelands", total_price: 25000, travel_start: "2027-03-10", travel_end: null, travellers: 2, valid_until: "2027-01-05" };
  const text = quoteWhatsAppText(q, "Thandi Mokoena", site);
  it("writes the quote out", () => {
    expect(text).toContain("Hi Thandi,");
    expect(text).toContain("*Cape & Winelands*");
    expect(text).toContain("Dates: from 10 Mar 2027");
    expect(text).toContain(`${site}/dashboard?section=quotes`);
  });
  it("opens the member's chat, or the contact picker without a number", () => {
    const withNumber = new URL(quoteWhatsAppUrl("+27 82 123 4567", text));
    expect(withNumber.pathname).toBe("/27821234567");
    expect(withNumber.searchParams.get("text")).toBe(text);
    const without = new URL(quoteWhatsAppUrl(null, text));
    expect(without.pathname).toBe("/");
    expect(without.searchParams.get("text")).toBe(text);
  });
  it("only says emailed when it was", () => {
    expect(quoteEmailMessage({ emailed: true }, "Thandi")).toBe("Emailed to Thandi.");
    for (const reason of ["already_sent", "limit", "no_email", "closed", "not_configured", "failed", undefined]) {
      expect(quoteEmailMessage({ emailed: false, reason }, "Thandi")).not.toBe("Emailed to Thandi.");
    }
  });
});
