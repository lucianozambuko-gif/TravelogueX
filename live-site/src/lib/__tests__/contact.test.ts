import { describe, expect, it } from "vitest";
import { buildContactMailto, contactMessageProblem, contactSubject, CONTACT_EMAIL } from "../contact";

const base = { name: "Thandi", email: "thandi@example.com", subject: "", message: "Hello, I have a question." };

describe("contact page helpers", () => {
  it("asks signed-out visitors for a name and a reply address", () => {
    expect(contactMessageProblem({ ...base, name: "" }, false)).toMatch(/name/);
    expect(contactMessageProblem({ ...base, email: "not-an-email" }, false)).toMatch(/email/);
    expect(contactMessageProblem(base, false)).toBeNull();
  });

  it("does not need a name or email from signed-in members", () => {
    expect(contactMessageProblem({ ...base, name: "", email: "" }, true)).toBeNull();
  });

  it("refuses empty and over-long messages", () => {
    expect(contactMessageProblem({ ...base, message: "hi" }, true)).toMatch(/short message/);
    expect(contactMessageProblem({ ...base, message: "x".repeat(2001) }, true)).toMatch(/2000/);
  });

  it("uses a default subject when none is given", () => {
    expect(contactSubject(base)).toBe("Message from the Contact page");
    expect(contactSubject({ ...base, subject: "  Refund  " })).toBe("Refund");
  });

  it("builds a mailto link with spaces encoded for mail apps", () => {
    const link = buildContactMailto({ ...base, subject: "My refund" });
    expect(link.startsWith(`mailto:${CONTACT_EMAIL}?`)).toBe(true);
    expect(link).not.toContain("+");
    const params = new URLSearchParams(link.split("?")[1]);
    expect(params.get("subject")).toBe("My refund");
    expect(params.get("body")).toContain("From: Thandi <thandi@example.com>");
  });
});
