import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./drizzle/schema.ts",
  out: "./drizzle/migrations",
  dbCredentials: {
    // Direct Postgres connection string of your Supabase project (Settings > Database).
    url: process.env["DATABASE_URL"] ?? "",
  },
});
