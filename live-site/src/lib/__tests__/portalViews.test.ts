import { describe, it, expect } from "vitest";
import { PORTAL_ACTIONS, PORTAL_FEATURED_SECTIONS, PORTAL_PLAN_RANK, hiddenSectionsFor, portalActions } from "@/lib/portalView";
import { ALL_SECTIONS, buildMenu, DASHBOARD_MENU } from "@/components/dashboard/DashboardSidebar";

const PORTALS = ["traveler", "travel_blogger", "travel_agent", "tourism_company"];
const sectionIds = new Set(ALL_SECTIONS.map((s) => s.id as string));

describe("each portal's dashboard is different", () => {
  it("lets every portal add listings", () => {
    for (const p of PORTALS) expect(hiddenSectionsFor(p, 0)).not.toContain("listings");
  });
  it("shows each portal only the tools its plan includes", () => {
    const view = (p: string) => hiddenSectionsFor(p, PORTAL_PLAN_RANK[p]);
    expect(view("traveler")).toEqual(["creator", "payouts", "wallet", "business", "links"]);
    expect(view("travel_blogger")).toEqual(["business", "links"]);
    expect(view("travel_agent")).toEqual(["business"]);
    expect(view("tourism_company")).toEqual(["links"]);
  });
  it("keeps the old rule for real members on higher plans", () => {
    expect(hiddenSectionsFor("traveler", 2)).toEqual(["business", "links"]);
    expect(hiddenSectionsFor("traveler", 3)).toEqual(["links"]);
  });
  it("gives every portal its own quick actions, each pointing somewhere real", () => {
    const firsts = PORTALS.map((p) => portalActions(p)[0].title);
    expect(new Set(firsts).size).toBe(4);
    for (const p of PORTALS) {
      for (const a of PORTAL_ACTIONS[p]) {
        expect(!!a.to || sectionIds.has(a.section!)).toBe(true);
        if (a.section) expect(hiddenSectionsFor(p, PORTAL_PLAN_RANK[p])).not.toContain(a.section);
      }
      for (const f of PORTAL_FEATURED_SECTIONS[p]) {
        expect(sectionIds.has(f)).toBe(true);
        expect(hiddenSectionsFor(p, PORTAL_PLAN_RANK[p])).not.toContain(f);
      }
    }
    expect(portalActions("nonsense")).toBe(PORTAL_ACTIONS.traveler);
  });
});

describe("portal menu", () => {
  it("puts the portal's own sections first, once", () => {
    const menu = buildMenu("Travel Agent portal", ["inquiries", "quotes"]);
    expect(menu[0].title).toBe("Travel Agent portal");
    expect(menu[0].items.map((i) => i.id)).toEqual(["overview", "portal", "inquiries", "quotes"]);
    const all = menu.flatMap((g) => g.items.map((i) => i.id));
    expect(all.length).toBe(new Set(all).size);
    expect(all.length).toBe(ALL_SECTIONS.length);
  });
  it("leaves the menu as it was without a portal", () => {
    expect(buildMenu()).toBe(DASHBOARD_MENU);
  });
});
