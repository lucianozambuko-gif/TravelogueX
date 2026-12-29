<?php
/**
 * Link previews for WhatsApp, Facebook and other apps, for cPanel hosting.
 *
 * The same job as api/preview.ts on Vercel: .htaccess sends link readers here, and
 * this answers with the title, text and photo of one trip or article. It uses the
 * public key, so it can only show what a visitor may see. Works on PHP 7.4 and up.
 *
 * scripts/build-cpanel.mjs fills in the three values below. Keep the wording in step
 * with api/preview.ts.
 */

const SUPABASE_URL = '__SUPABASE_URL__';
const SUPABASE_KEY = '__SUPABASE_KEY__';
const SITE_URL = '__SITE_URL__';

function esc(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function shorten(string $s, int $max = 200): string
{
    $text = trim((string) preg_replace('/\s+/u', ' ', $s));
    if (!preg_match('/^.{' . ($max + 1) . '}/us', $text)) {
        return $text;
    }
    preg_match('/^.{' . ($max - 1) . '}/us', $text, $m);
    return rtrim($m[0]) . '…';
}

/** Rows from the database's public API, or [] when anything goes wrong. */
function rows(string $path): array
{
    $url = SUPABASE_URL . '/rest/v1/' . $path;
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 4,
            CURLOPT_HTTPHEADER => ['apikey: ' . SUPABASE_KEY],
        ]);
        $body = curl_exec($ch);
        $ok = curl_getinfo($ch, CURLINFO_HTTP_CODE) === 200;
    } else {
        $body = @file_get_contents($url, false, stream_context_create([
            'http' => ['timeout' => 4, 'header' => 'apikey: ' . SUPABASE_KEY],
        ]));
        $ok = $body !== false;
    }
    $data = $ok ? json_decode((string) $body, true) : null;
    return is_array($data) ? $data : [];
}

function trip_card(string $id): ?array
{
    if (!preg_match('/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iD', $id)) {
        return null;
    }
    $trip = rows("trips?id=eq.$id&is_public=eq.true&status=eq.published&select=title,description,countries&limit=1")[0] ?? null;
    if (!$trip) {
        return null;
    }
    $photo = rows("trip_gallery?trip_id=eq.$id&select=photo_url&order=sort_order.asc&limit=1")[0] ?? null;
    $description = trim((string) ($trip['description'] ?? ''));
    $countries = implode(', ', $trip['countries'] ?? []);
    return [
        'title' => (string) $trip['title'],
        'description' => $description !== '' ? $description : 'A trip to ' . ($countries !== '' ? $countries : 'remember') . ', documented on TravelogueX.',
        'image' => $photo['photo_url'] ?? null,
        'path' => "/trip/$id",
    ];
}

/** Articles have had two addresses, /travel-articles and /travel-stories: keep the one that was shared. */
function articles_path(): string
{
    return strpos($_SERVER['REQUEST_URI'] ?? '', '/travel-stories/') === 0 ? '/travel-stories' : '/travel-articles';
}

function article_card(string $slug): ?array
{
    if (!preg_match('/^[a-z0-9-]{1,120}$/D', $slug)) {
        return null;
    }
    $article = rows("articles?slug=eq.$slug&status=eq.published&hidden=eq.false&select=title,excerpt,cover_path&limit=1")[0] ?? null;
    if (!$article) {
        return null;
    }
    return [
        'title' => (string) $article['title'],
        'description' => (string) $article['excerpt'],
        'image' => !empty($article['cover_path']) ? SUPABASE_URL . '/storage/v1/object/public/article-photos/' . $article['cover_path'] : null,
        'path' => articles_path() . "/$slug",
    ];
}

$id = is_string($_GET['id'] ?? null) ? $_GET['id'] : '';
$isArticle = ($_GET['kind'] ?? '') === 'article';
$card = ($isArticle ? article_card($id) : trip_card($id)) ?? [
    'title' => 'TravelogueX',
    'description' => 'Document. Discover. Connect. Plan. Travel.',
    'image' => null,
    'path' => $isArticle ? articles_path() : '/search',
];

$title = esc($card['title']);
$description = esc(shorten($card['description']));
$url = esc(SITE_URL . $card['path']);
$image = esc($card['image'] && strpos($card['image'], 'https://') === 0 ? $card['image'] : SITE_URL . '/images/hero-alps.jpg');

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: private, no-store');
header('X-Robots-Tag: noindex');
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title><?= $title ?> | TravelogueX</title>
<meta name="description" content="<?= $description ?>">
<link rel="canonical" href="<?= $url ?>">
<meta property="og:site_name" content="TravelogueX">
<meta property="og:type" content="article">
<meta property="og:title" content="<?= $title ?>">
<meta property="og:description" content="<?= $description ?>">
<meta property="og:url" content="<?= $url ?>">
<meta property="og:image" content="<?= $image ?>">
<meta name="twitter:card" content="summary_large_image">
</head>
<body><h1><?= $title ?></h1><p><?= $description ?></p><p><a href="<?= $url ?>">Open on TravelogueX</a></p></body>
</html>
