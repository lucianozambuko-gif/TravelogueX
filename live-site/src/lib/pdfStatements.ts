import jsPDF from "jspdf";
import { formatMoney } from "@/lib/consultancyPricing";
import type { WalletTransaction, WithdrawalRequest } from "@/hooks/useWallet";

const BRAND = "TravelogueX";
const FOOTER = "TravelogueX — Automated statement. Keep for your records.";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

interface DocHeaderArgs {
  doc: jsPDF;
  title: string;
  subtitle?: string;
  member?: { full_name?: string | null; contact_email?: string | null } | null;
}

function header({ doc, title, subtitle, member }: DocHeaderArgs) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(BRAND, 40, 50);
  doc.setFontSize(13);
  doc.text(title, 40, 72);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(120);
  if (subtitle) doc.text(subtitle, 40, 88);
  if (member?.full_name) {
    doc.text(`Consultant: ${member.full_name}`, 40, subtitle ? 102 : 88);
    if (member.contact_email) {
      doc.text(member.contact_email, 40, subtitle ? 116 : 102);
    }
  }
  doc.setTextColor(0);
  doc.setLineWidth(0.5);
  doc.line(40, 130, 555, 130);
}

function footer(doc: jsPDF) {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(140);
    doc.text(FOOTER, 40, 815);
    doc.text(`Page ${i} of ${pageCount}`, 555, 815, { align: "right" });
    doc.setTextColor(0);
  }
}

function row(doc: jsPDF, y: number, cells: { text: string; x: number; width?: number; align?: "left" | "right" }[]) {
  doc.setFontSize(10);
  cells.forEach((c) => {
    doc.text(c.text, c.x, y, { align: c.align ?? "left", maxWidth: c.width });
  });
}

export function generateWithdrawalStatementPDF(args: {
  withdrawal: WithdrawalRequest;
  member?: { full_name?: string | null; contact_email?: string | null } | null;
}): jsPDF {
  const { withdrawal, member } = args;
  const doc = new jsPDF({ unit: "pt", format: "a4" });

  header({
    doc,
    title: "Withdrawal statement",
    subtitle: `Reference: ${withdrawal.id.slice(0, 8).toUpperCase()} · Generated ${fmtDate(new Date().toISOString())}`,
    member,
  });

  let y = 160;
  const lines: [string, string][] = [
    ["Request submitted", fmtDate(withdrawal.created_at)],
    ["Status", withdrawal.status.toUpperCase()],
    ["Payout method", withdrawal.method.toUpperCase()],
    ["Amount", formatMoney(Number(withdrawal.amount), withdrawal.currency)],
    ["Currency", withdrawal.currency],
    ["Payment reference", withdrawal.payment_reference ?? "—"],
    ["Processed at", withdrawal.processed_at ? fmtDate(withdrawal.processed_at) : "—"],
    ["Paid at", withdrawal.paid_at ? fmtDate(withdrawal.paid_at) : "—"],
  ];

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Withdrawal details", 40, y);
  y += 14;
  doc.setFont("helvetica", "normal");
  lines.forEach(([k, v]) => {
    doc.setTextColor(120);
    doc.text(k, 40, y);
    doc.setTextColor(0);
    doc.text(v, 220, y);
    y += 16;
  });

  // Payout destination
  y += 12;
  doc.setFont("helvetica", "bold");
  doc.text("Payout destination", 40, y);
  y += 14;
  doc.setFont("helvetica", "normal");
  const details = withdrawal.payout_details ?? {};
  const entries = Object.entries(details).filter(([, v]) => v != null && v !== "");
  if (entries.length === 0) {
    doc.setTextColor(120);
    doc.text("No additional details captured.", 40, y);
    doc.setTextColor(0);
    y += 16;
  } else {
    entries.forEach(([k, v]) => {
      doc.setTextColor(120);
      doc.text(String(k), 40, y);
      doc.setTextColor(0);
      doc.text(String(v), 220, y, { maxWidth: 320 });
      y += 16;
    });
  }

  if (withdrawal.admin_notes || withdrawal.rejection_reason) {
    y += 12;
    doc.setFont("helvetica", "bold");
    doc.text("Notes", 40, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    if (withdrawal.rejection_reason) {
      doc.text(`Rejection reason: ${withdrawal.rejection_reason}`, 40, y, { maxWidth: 515 });
      y += 16;
    }
    if (withdrawal.admin_notes) {
      doc.text(`Admin notes: ${withdrawal.admin_notes}`, 40, y, { maxWidth: 515 });
      y += 16;
    }
  }

  footer(doc);
  return doc;
}

export function generateMonthlyEarningsStatementPDF(args: {
  transactions: WalletTransaction[];
  month: string; // YYYY-MM
  member?: { full_name?: string | null; contact_email?: string | null } | null;
  currency?: string;
}): jsPDF {
  const { transactions, month, member, currency = "EUR" } = args;
  const doc = new jsPDF({ unit: "pt", format: "a4" });

  const [yyyy, mm] = month.split("-").map(Number);
  const monthLabel = new Date(yyyy, (mm ?? 1) - 1, 1).toLocaleString(undefined, {
    month: "long",
    year: "numeric",
  });

  header({
    doc,
    title: `Monthly earnings statement — ${monthLabel}`,
    subtitle: `Generated ${fmtDate(new Date().toISOString())}`,
    member,
  });

  // Filter to month
  const rows = transactions.filter((t) => {
    const d = new Date(t.created_at);
    return d.getFullYear() === yyyy && d.getMonth() + 1 === mm;
  });

  // Totals
  const totals = rows.reduce(
    (acc, t) => {
      const amt = Number(t.amount);
      if (t.type === "credit") acc.credits += amt;
      else if (t.type === "fee") acc.fees += amt;
      else if (t.type === "debit") acc.paidOut += amt;
      else if (t.type === "withdrawal_refund") acc.refunds += amt;
      return acc;
    },
    { credits: 0, fees: 0, paidOut: 0, refunds: 0 },
  );

  let y = 160;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Summary", 40, y);
  y += 14;
  doc.setFont("helvetica", "normal");

  const summary: [string, string][] = [
    ["Commission earned", formatMoney(totals.credits, currency)],
    ["Transaction fees withheld", formatMoney(totals.fees, currency)],
    ["Withdrawals paid out", formatMoney(totals.paidOut, currency)],
    ["Withdrawal refunds", formatMoney(totals.refunds, currency)],
    ["Net cash movement", formatMoney(totals.credits - totals.paidOut + totals.refunds, currency)],
  ];
  summary.forEach(([k, v]) => {
    doc.setTextColor(120);
    doc.text(k, 40, y);
    doc.setTextColor(0);
    doc.text(v, 555, y, { align: "right" });
    y += 16;
  });

  // Table header
  y += 16;
  doc.setFont("helvetica", "bold");
  doc.text("Transactions", 40, y);
  y += 12;
  doc.setLineWidth(0.5);
  doc.line(40, y, 555, y);
  y += 12;

  doc.setFontSize(9);
  row(doc, y, [
    { text: "Date", x: 40 },
    { text: "Type", x: 150 },
    { text: "Notes", x: 240, width: 220 },
    { text: "Amount", x: 555, align: "right" },
  ]);
  y += 10;
  doc.line(40, y, 555, y);
  y += 14;

  doc.setFont("helvetica", "normal");
  if (rows.length === 0) {
    doc.setTextColor(120);
    doc.text("No transactions in this period.", 40, y);
    doc.setTextColor(0);
  } else {
    rows.forEach((t) => {
      if (y > 770) {
        doc.addPage();
        y = 60;
      }
      row(doc, y, [
        { text: fmtDate(t.created_at), x: 40 },
        { text: t.type, x: 150 },
        { text: t.notes ?? "—", x: 240, width: 220 },
        { text: `${t.type === "fee" || t.type === "debit" ? "-" : "+"}${formatMoney(Number(t.amount), t.currency)}`, x: 555, align: "right" },
      ]);
      y += 16;
    });
  }

  footer(doc);
  return doc;
}

export function downloadPDF(doc: jsPDF, filename: string) {
  doc.save(filename);
}
