/**
 * Link previews for WhatsApp, Facebook and other apps.
 *
 * Those apps don't run the site's JavaScript, so a shared trip or article would
 * only ever show the general TravelogueX card. vercel.json sends their link
 * readers here (people still get the normal site), and this answers with the
 * title, text and photo of that one trip or article. It reads with the public
 * key, so it can only ever show what a visitor may see.
 */

interface Card {
  title: string;
  description: string;
  image: string | null;
  path: string;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9-]{1,120}$/;

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const shorten = (s: string, max = 200) => {
  const text = s.replace(/\s+/g, " ").trim();
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
};

async function rows<T>(path: string): Promise<T[]> {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return [];
  const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key }, signal: AbortSignal.timeout(4000) });
  return res.ok ? ((await res.json()) as T[]) : [];
}

async function tripCard(id: string): Promise<Card | null> {
  if (!UUID.test(id)) return null;
  const [[trip], [photo]] = await Promise.all([
    rows<{ title: string; description: string | null; countries: string[] | null }>(
      `trips?id=eq.${id}&is_public=eq.true&status=eq.published&select=title,description,countries&limit=1`,
    ),
    rows<{ photo_url: string }>(`trip_gallery?trip_id=eq.${id}&select=photo_url&order=sort_order.asc&limit=1`),
  ]);
  if (!trip) return null;
  return {
    title: trip.title,
    description: trip.description?.trim() || `A trip to ${(trip.countries ?? []).join(", ") || "remember"}, documented on TravelogueX.`,
    image: photo?.photo_url ?? null,
    path: `/trip/${id}`,
  };
}

async function articleCard(slug: string): Promise<Card | null> {
  if (!SLUG.test(slug)) return null;
  const [article] = await rows<{ title: string; excerpt: string; cover_path: string | null }>(
    `articles?slug=eq.${slug}&status=eq.published&hidden=eq.false&select=title,excerpt,cover_path&limit=1`,
  );
  if (!article) return null;
  return {
    title: article.title,
    description: article.excerpt,
    image: article.cover_path ? `${process.env.VITE_SUPABASE_URL}/storage/v1/object/public/article-photos/${article.cover_path}` : null,
    path: `/travel-articles/${slug}`,
  };
}

export function renderCard(card: Card, origin: string): string {
  const title = escape(card.title);
  const description = escape(shorten(card.description));
  const url = escape(origin + card.path);
  const image = escape(card.image && /^https:\/\//.test(card.image) ? card.image : `${origin}/images/hero-alps.jpg`);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title} | TravelogueX</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="TravelogueX">
<meta property="og:type" content="article">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
</head>
<body><h1>${title}</h1><p>${description}</p><p><a href="${url}">Open on TravelogueX</a></p></body>
</html>`;
}

export async function GET(request: Request): Promise<Response> {
  const { origin, searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  const isArticle = searchParams.get("kind") === "article";
  let card: Card | null = null;
  try {
    card = await (isArticle ? articleCard(id) : tripCard(id));
  } catch {
    /* the general card below is better than an error */
  }
  card ??= {
    title: "TravelogueX",
    description: "Document. Discover. Connect. Plan. Travel.",
    image: null,
    path: isArticle ? "/travel-articles" : "/search",
  };
  return new Response(renderCard(card, origin), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}
