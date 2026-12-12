/**
 * Creator payouts: plain helpers shared by the creator's Payouts page and Admin (no React, no network),
 * so they can be tested. The rules themselves live in the database (creator_payouts migration).
 */

/** South African banks with their universal branch codes (used for bulk EFT files and Paystack). */
export const SA_BANKS: { name: string; branchCode: string }[] = [
  { name: "ABSA", branchCode: "632005" },
  { name: "African Bank", branchCode: "430000" },
  { name: "Bidvest Bank", branchCode: "462005" },
  { name: "Capitec", branchCode: "470010" },
  { name: "Discovery Bank", branchCode: "679000" },
  { name: "FNB", branchCode: "250655" },
  { name: "Investec", branchCode: "580105" },
  { name: "Nedbank", branchCode: "198765" },
  { name: "Standard Bank", branchCode: "051001" },
  { name: "TymeBank", branchCode: "678910" },
];

export type AccountType = "cheque" | "savings" | "transmission";
export type IdType = "sa_id" | "passport";

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cheque: "Cheque / current",
  savings: "Savings",
  transmission: "Transmission",
};

/** True for a 13-digit South African ID number whose check digit is right (Luhn). */
export function isValidSaId(id: string): boolean {
  const v = id.replace(/\s/g, "");
  if (!/^\d{13}$/.test(v)) return false;
  let sum = 0;
  for (let i = 0; i < 13; i++) {
    let d = Number(v[12 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** SARS income tax reference: 10 digits starting 0, 1, 2, 3 or 9. */
export const isValidTaxNumber = (t: string) => /^[01239]\d{9}$/.test(t.replace(/\s/g, ""));

export interface PayoutDetailsInput {
  account_holder: string;
  bank_name: string;
  branch_code: string;
  account_number: string;
  account_type: AccountType;
  id_type: IdType;
  id_number: string;
  tax_number: string;
}

/** The first problem with the form, in plain words, or null when it can be saved. */
export function payoutDetailsProblem(d: PayoutDetailsInput): string | null {
  if (d.account_holder.trim().length < 2) return "Enter the account holder's name as the bank has it.";
  if (!d.bank_name.trim()) return "Choose your bank.";
  if (!/^\d{6}$/.test(d.branch_code.replace(/\s/g, ""))) return "The branch code has 6 digits.";
  if (!/^\d{6,16}$/.test(d.account_number.replace(/\s/g, ""))) return "The account number should be 6 to 16 digits.";
  if (d.id_type === "sa_id" && !isValidSaId(d.id_number)) return "That South African ID number isn't valid.";
  if (d.id_type === "passport" && !/^[A-Za-z0-9]{6,20}$/.test(d.id_number.replace(/\s/g, ""))) return "Enter the passport number as printed.";
  if (d.tax_number.trim() && !isValidTaxNumber(d.tax_number)) return "A SARS tax reference number has 10 digits.";
  return null;
}

export interface ExportRow {
  beneficiary: string;
  bank_name: string;
  branch_code: string;
  account_number: string;
  account_type: string;
  amount: number;
  reference: string;
}

const csvCell = (v: string | number) => {
  let s = String(v);
  // Stop a spreadsheet from treating a cell as a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * A bulk EFT file most South African business banking sites can import (columns can be mapped on
 * upload). Amounts are in rand with two decimals.
 */
export function payoutCsv(rows: ExportRow[]): string {
  const head = ["Beneficiary name", "Bank", "Branch code", "Account number", "Account type", "Amount", "Beneficiary reference"];
  const lines = rows.map((r) =>
    [r.beneficiary, r.bank_name, r.branch_code, r.account_number, r.account_type, Number(r.amount).toFixed(2), r.reference]
      .map(csvCell)
      .join(","),
  );
  return [head.join(","), ...lines].join("\r\n") + "\r\n";
}

/** Total of a list of rand amounts, to the cent. */
export const sumZar = (amounts: number[]) => Math.round(amounts.reduce((s, a) => s + Math.round(Number(a) * 100), 0)) / 100;

/** "2026-12" for the first day of a month in South African time. */
export function monthKey(d = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg", year: "numeric", month: "2-digit" }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  return `${y}-${m}`;
}

/** The last n months as "YYYY-MM", newest first. */
export function recentMonths(n: number, from = new Date()): string[] {
  const [y, m] = monthKey(from).split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const t = new Date(Date.UTC(y, m - 1 - i, 1));
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

export const monthLabel = (key: string) =>
  new Date(`${key}-01T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export const HOLDING_LABEL = (months: number) => (months === 1 ? "one month" : `${months} months`);

export interface LedgerCsvRow {
  booked_on: string | null;
  creator_name: string;
  referral_code: string;
  partner: string;
  stage_label: string;
  commission_eur: number | null;
  share_pct: number;
  creator_eur_estimate: number | null;
  commission_zar: number | null;
  creator_zar: number | null;
  action_id: string;
}

const money = (n: number | null | undefined) => (n === null || n === undefined ? "" : Number(n).toFixed(2));

/** The per-booking record of who is owed what, as a spreadsheet file. */
export function ledgerCsv(rows: LedgerCsvRow[]): string {
  const head = ["Booked on", "Creator", "Code", "Partner", "Where it stands", "Commission to TravelogueX (EUR)", "Creator share %",
    "Creator's share estimate (EUR)", "Commission received (ZAR)", "Creator gets (ZAR)", "Travelpayouts booking ID"];
  const lines = rows.map((r) => [
    r.booked_on ?? "", r.creator_name, r.referral_code, r.partner, r.stage_label, money(r.commission_eur), String(r.share_pct),
    money(r.creator_eur_estimate), money(r.commission_zar), money(r.creator_zar), r.action_id,
  ].map(csvCell).join(","));
  return [head.join(","), ...lines].join("\r\n") + "\r\n";
}
