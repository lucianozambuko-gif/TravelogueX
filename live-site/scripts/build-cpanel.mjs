/**
 * Builds the site for cPanel hosting: `npm run build:cpanel`.
 *
 * Makes the normal site in dist-cpanel/, then adds the cPanel .htaccess and the PHP
 * link previews. Upload everything in dist-cpanel/, including the hidden .htaccess.
 * Steps: docs/cpanel.md
 */
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { build, loadEnv } from "vite";

const OUT = "dist-cpanel";
const env = loadEnv("production", process.cwd(), "VITE_");
const values = {
  __SUPABASE_URL__: env.VITE_SUPABASE_URL,
  __SUPABASE_KEY__: env.VITE_SUPABASE_PUBLISHABLE_KEY,
  __SITE_URL__: env.VITE_SITE_URL,
};

for (const [name, value] of Object.entries({
  VITE_SUPABASE_URL: values.__SUPABASE_URL__,
  VITE_SUPABASE_PUBLISHABLE_KEY: values.__SUPABASE_KEY__,
  VITE_SITE_URL: values.__SITE_URL__,
})) {
  if (!value) throw new Error(`Set ${name} in live-site/.env first (see docs/cpanel.md).`);
  if (/['\\\s]/.test(value)) throw new Error(`${name} has a space, quote or backslash in it.`);
}

await build({ build: { outDir: OUT, emptyOutDir: true } });

copyFileSync("cpanel/.htaccess", `${OUT}/.htaccess`);
let php = readFileSync("cpanel/preview.php", "utf8");
for (const [slot, value] of Object.entries(values)) php = php.replaceAll(slot, () => value.replace(/\/+$/, ""));
writeFileSync(`${OUT}/preview.php`, php);

console.log(`\nReady. Upload everything inside ${OUT}/ (with the hidden .htaccess) to public_html.`);
