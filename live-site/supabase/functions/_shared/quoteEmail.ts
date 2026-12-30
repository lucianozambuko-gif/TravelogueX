/** The email a member gets when a Travel Agent sends or changes a quote. No Deno APIs here, so the site's tests cover it. */

export interface QuoteEmailData {
  /** The member was emailed an earlier version of this quote. */
  updated: boolean;
  traveller_name: string;
  agent_name: string;
  title: string;
  details: string | null;
  travel_start: string | null;
  travel_end: string | null;
  travellers: number | null;
  total_price: number | string;
  valid_until: string;
}

const escapeHtml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** One line, no control characters: safe in a subject or sender name. */
export const oneLine = (s: string, max: number): string =>
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2027-03-10" as "10 Mar 2027", whatever the server's time zone. */
const day = (iso: string): string => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

/** "R25,000.00", as in the site's notifications. */
const rand = (n: number | string): string =>
  `R${(Number(n) || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

export function buildQuoteEmail(q: QuoteEmailData, siteUrl: string): { subject: string; html: string; text: string } {
  const agent = oneLine(q.agent_name, 80);
  const first = oneLine(q.traveller_name, 80).split(" ")[0];
  const title = oneLine(q.title, 140);
  const link = `${siteUrl.replace(/\/+$/, "")}/dashboard?section=quotes`;
  const details = (q.details ?? "").trim();

  const intro = q.updated ? `${agent} has updated your quote.` : `${agent} has sent you a quote.`;
  const rows: [string, string][] = [["Total price", rand(q.total_price)]];
  if (q.travel_start && q.travel_end) rows.push(["Dates", `${day(q.travel_start)} to ${day(q.travel_end)}`]);
  else if (q.travel_start) rows.push(["Dates", `From ${day(q.travel_start)}`]);
  if (q.travellers) rows.push(["Travellers", String(q.travellers)]);
  rows.push(["Valid until", day(q.valid_until)]);

  const payNote = `Nothing is paid on TravelogueX. If you accept, you arrange the booking and payment with ${agent} directly.`;
  const why = `You got this email because you contacted ${agent} on TravelogueX. Please don't reply to it: message ${agent} on the site instead.`;

  const text = [
    `Hi ${first},`,
    intro,
    [title, ...rows.map(([k, v]) => `${k}: ${v}`)].join("\n"),
    ...(details ? [details] : []),
    `See the quote and accept or decline it: ${link}`,
    payNote,
    why,
  ].join("\n\n");

  const e = escapeHtml;
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${e(title)}</title></head>
<body style="margin:0;padding:24px 12px;background:#f3f5fa;font-family:Arial,Helvetica,sans-serif;color:#171F4E">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:10px;overflow:hidden">
<tr><td style="background:#171F4E;padding:18px 24px;color:#ffffff;font-size:20px;font-weight:bold">Travelogue<span style="color:#FFB501">X</span></td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.55">
<p style="margin:0 0 12px">Hi ${e(first)},</p>
<p style="margin:0 0 20px">${e(intro)}</p>
<h1 style="margin:0 0 12px;font-size:19px;line-height:1.3">${e(title)}</h1>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;font-size:15px">
${rows.map(([k, v]) => `<tr><td style="padding:3px 18px 3px 0;color:#5b6485">${e(k)}</td><td style="padding:3px 0;font-weight:bold">${e(v)}</td></tr>`).join("\n")}
</table>
${details ? `<p style="margin:0 0 22px">${e(details).replace(/\r?\n/g, "<br>")}</p>` : ""}
<p style="margin:0 0 22px"><a href="${e(link)}" style="display:inline-block;background:#FFB501;color:#171F4E;font-weight:bold;text-decoration:none;padding:12px 22px;border-radius:6px">See and answer the quote</a></p>
<p style="margin:0;font-size:13px;color:#5b6485">${e(payNote)}</p>
</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid #e4e8f2;font-size:12px;line-height:1.5;color:#5b6485">${e(why)}</td></tr>
</table></td></tr></table></body></html>`;

  return { subject: oneLine(q.updated ? `Updated quote from ${agent}: ${title}` : `Quote from ${agent}: ${title}`, 200), html, text };
}

/** Bird keys name their region ("bk_eu1_..."), and each region has its own host. Null for anything else. */
export function birdEmailUrl(apiKey: string): string | null {
  const region = /^bk_(us1|eu1)_/.exec(apiKey)?.[1];
  return region ? `https://${region}.platform.bird.com/v1/email/messages` : null;
}
