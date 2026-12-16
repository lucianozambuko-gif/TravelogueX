import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// About moved out of the top menu (16 Dec 2026); it stays in the footer and the phone menu.
const header = readFileSync(resolve(__dirname, "../SiteHeader.tsx"), "utf8");
const footer = readFileSync(resolve(__dirname, "../SiteFooter.tsx"), "utf8");

describe("About link", () => {
  it("is not in the top menu links", () => {
    const navBlock = header.slice(header.indexOf("const navLinks = ["), header.indexOf("];", header.indexOf("const navLinks = [")));
    expect(navBlock).not.toContain("/about");
  });
  it("is still in the phone menu and the footer", () => {
    expect(header).toContain('to="/about"');
    expect(footer).toContain('to="/about"');
  });
});
