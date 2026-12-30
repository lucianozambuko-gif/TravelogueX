#!/usr/bin/env node
/**
 * Moves members, trips and groups from the old TravelogueX site into this
 * Supabase project, from three CSV files. Steps and safety notes:
 * docs/old-members-migration.md
 *
 *   node scripts/old-members-import/import.mjs <folder>            # check only, writes nothing
 *   node scripts/old-members-import/import.mjs <folder> --apply    # writes to the database
 *
 * <folder> holds members.csv, and optionally trips.csv and groups.csv, in the
 * layout of the *.template.csv files next to this script.
 *
 * Needs Node 22.18 or newer, and for --apply these in the shell (never in git):
 *   SUPABASE_URL                 e.g. https://<project-ref>.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY    Supabase > Project Settings > API keys > service_role
 *
 * Safe to run again: it skips accounts, profiles, trips and groups that already exist.
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import {
  MOVED_FROM_OLD_SITE,
  duplicateEmails,
  groupFromRow,
  memberFromRow,
  parseCsv,
  tripFromRow,
} from "../../src/lib/oldMembersImport.ts";

const args = process.argv.slice(2);
const folder = args.find((a) => !a.startsWith("--"));
const apply = args.includes("--apply");
const skipAvatars = args.includes("--skip-avatars");

if (!folder) {
  console.error("Usage: node scripts/old-members-import/import.mjs <folder with members.csv> [--apply] [--skip-avatars]");
  process.exit(1);
}

const read = (name) => {
  const file = path.join(folder, name);
  return existsSync(file) ? parseCsv(readFileSync(file, "utf8")) : null;
};

// ---------------------------------------------------------------- 1. check the files
const memberRows = read("members.csv");
if (!memberRows) {
  console.error(`No members.csv in ${folder}`);
  process.exit(1);
}
const problems = [];
const members = [];
memberRows.forEach((row, i) => {
  const r = memberFromRow(row, i + 2);
  problems.push(...r.problems);
  if (r.value) members.push(r.value);
});
for (const email of duplicateEmails(members)) problems.push({ file: "members.csv", line: 0, message: `${email} appears more than once` });
const emails = new Set(members.map((m) => m.email));

const trips = [];
(read("trips.csv") ?? []).forEach((row, i) => {
  const r = tripFromRow(row, i + 2, emails);
  problems.push(...r.problems);
  if (r.value) trips.push(r.value);
});
const groups = [];
(read("groups.csv") ?? []).forEach((row, i) => {
  const r = groupFromRow(row, i + 2, emails);
  problems.push(...r.problems);
  if (r.value) groups.push(r.value);
});

console.log(`Found ${members.length} members, ${trips.length} trips and ${groups.length} groups.`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s) to fix first:`);
  for (const p of problems) console.error(`  ${p.file}${p.line ? ` line ${p.line}` : ""}: ${p.message}`);
  process.exit(1);
}
const withConsultancy = members.filter((m) => m.hadConsultancy);
if (withConsultancy.length) {
  console.log(
    `\n${withConsultancy.length} member(s) offered consultancy on the old site. It stays off until they have a plan:\n` +
      withConsultancy.map((m) => `  ${m.email}`).join("\n"),
  );
}
if (!apply) {
  console.log("\nThe files look right. Nothing was written. Run again with --apply to move them in.");
  process.exit(0);
}

// ---------------------------------------------------------------- 2. write
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the shell first (see docs/old-members-migration.md).");
  process.exit(1);
}
console.log(`\nWriting to ${url}`);
const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

async function existingUsersByEmail() {
  const byEmail = new Map();
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if (u.email) byEmail.set(u.email.toLowerCase(), u.id);
    if (data.users.length < 1000) return byEmail;
  }
}

async function copyAvatar(userId, sourceUrl) {
  const res = await fetch(sourceUrl);
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const type = res.headers.get("content-type") ?? "image/jpeg";
  if (!type.startsWith("image/")) throw new Error(`not an image (${type})`);
  const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
  const filePath = `${userId}/avatar.${ext}`;
  const { error } = await db.storage.from("avatars").upload(filePath, Buffer.from(await res.arrayBuffer()), {
    contentType: type,
    upsert: true,
  });
  if (error) throw error;
  return db.storage.from("avatars").getPublicUrl(filePath).data.publicUrl;
}

const report = [];
const memberIdByEmail = new Map();
const userIdByEmail = new Map();
const users = await existingUsersByEmail();

for (const m of members) {
  const line = { email: m.email, full_name: m.fullName, account: "", profile: "", trips: 0, avatar: "", notes: [] };
  report.push(line);
  let userId = users.get(m.email);
  if (userId) {
    line.account = "already there";
  } else {
    const { data, error } = await db.auth.admin.createUser({
      email: m.email,
      // Nobody knows this password. Members choose their own through /moved.
      password: randomBytes(32).toString("base64url"),
      email_confirm: true,
      user_metadata: { full_name: m.fullName, [MOVED_FROM_OLD_SITE]: true },
    });
    if (error) {
      line.account = "FAILED";
      line.notes.push(error.message);
      continue;
    }
    userId = data.user.id;
    line.account = "created";
  }
  userIdByEmail.set(m.email, userId);

  const { data: existing } = await db.from("members").select("id").eq("user_id", userId).maybeSingle();
  if (existing) {
    memberIdByEmail.set(m.email, existing.id);
    line.profile = "already there";
  } else {
    const row = { ...m.member, user_id: userId, category_consent: false };
    if (!row.created_at) delete row.created_at;
    const { data, error } = await db.from("members").insert(row).select("id").single();
    if (error) {
      line.profile = "FAILED";
      line.notes.push(error.message);
      continue;
    }
    memberIdByEmail.set(m.email, data.id);
    line.profile = "created";

    if (m.companyType) {
      const { error: ctError } = await db.from("members").update({ company_type: m.companyType }).eq("id", data.id);
      if (ctError) line.notes.push(`company type not saved (${ctError.message}); set it after PR 61's SQL has run`);
    }
    if (m.avatarUrl && !skipAvatars) {
      try {
        const publicUrl = await copyAvatar(userId, m.avatarUrl);
        await db.from("members").update({ avatar_url: publicUrl }).eq("id", data.id);
        line.avatar = "copied";
      } catch (e) {
        line.avatar = "not copied";
        line.notes.push(`photo: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  if (m.hadConsultancy) line.notes.push("offered consultancy on the old site; off until they have a plan");
}

for (const t of trips) {
  const memberId = memberIdByEmail.get(t.authorEmail);
  const userId = userIdByEmail.get(t.authorEmail);
  const line = report.find((r) => r.email === t.authorEmail);
  if (!memberId || !userId) {
    line?.notes.push(`trip "${t.trip.title}" skipped: no profile`);
    continue;
  }
  const { data: same } = await db.from("trips").select("id").eq("user_id", userId).eq("title", t.trip.title).maybeSingle();
  if (same) continue;
  const { error } = await db.from("trips").insert({ ...t.trip, user_id: userId, member_id: memberId });
  if (error) line?.notes.push(`trip "${t.trip.title}" failed: ${error.message}`);
  else if (line) line.trips += 1;
}

for (const g of groups) {
  const ownerId = memberIdByEmail.get(g.ownerEmail);
  if (!ownerId) {
    console.error(`Group "${g.name}" skipped: its owner has no profile.`);
    continue;
  }
  let { data: group } = await db.from("travel_groups").select("id").eq("name", g.name).maybeSingle();
  if (!group) {
    const created = await db
      .from("travel_groups")
      .insert({ name: g.name, description: g.description, is_private: g.isPrivate, created_by: ownerId })
      .select("id")
      .single();
    if (created.error) {
      console.error(`Group "${g.name}" failed: ${created.error.message}`);
      continue;
    }
    group = created.data;
  }
  const rows = [
    { group_id: group.id, member_id: ownerId, role: "admin", status: "active" },
    ...g.memberEmails
      .map((e) => memberIdByEmail.get(e))
      .filter(Boolean)
      .map((memberId) => ({ group_id: group.id, member_id: memberId, role: "member", status: "active", invited_by: ownerId })),
  ];
  const { error } = await db.from("travel_group_members").upsert(rows, { onConflict: "group_id,member_id", ignoreDuplicates: true });
  if (error) console.error(`Group "${g.name}" members failed: ${error.message}`);
}

// ---------------------------------------------------------------- 3. report
const csvCell = (v) => `"${String(v).replace(/"/g, '""')}"`;
const out = path.join(folder, "moved-members-report.csv");
writeFileSync(
  out,
  ["email,full_name,account,profile,trips_added,photo,notes"]
    .concat(report.map((r) => [r.email, r.full_name, r.account, r.profile, r.trips, r.avatar, r.notes.join("; ")].map(csvCell).join(",")))
    .join("\n") + "\n",
);
const failed = report.filter((r) => r.account === "FAILED" || r.profile === "FAILED");
console.log(`\nDone. ${report.length - failed.length} of ${report.length} members are in. Report: ${out}`);
if (failed.length) {
  console.error(`${failed.length} failed; see the notes column, fix, and run again.`);
  process.exit(2);
}
