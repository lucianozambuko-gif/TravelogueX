import { describe, it, expect } from "vitest";
import {
  conversationLabels,
  filterConversations,
  portalMessaging,
  replyClosedReason,
  sortConversations,
  totalUnread,
  type Conversation,
} from "@/lib/messaging";
import { effectivePortal, isPortalId, readAdminPortalView, saveAdminPortalView } from "@/lib/portalView";
import { PUBLIC_MEMBER_STATUSES } from "@/hooks/useMembers";

const conv = (over: Partial<Conversation>): Conversation => ({
  other_id: "x",
  full_name: "X",
  avatar_url: null,
  profile_category: "traveler",
  kinds: [],
  last_message: null,
  last_at: null,
  last_from_me: null,
  unread: 0,
  can_reply: true,
  ...over,
});

describe("conversation labels", () => {
  it("puts the team first and keeps a fixed order", () => {
    expect(conversationLabels(["connection", "trip", "team"])).toEqual(["TravelogueX team", "Trip enquiry", "Connection"]);
    expect(conversationLabels(["stay"])).toEqual(["Stay enquiry"]);
  });
  it("ignores unknown or missing kinds", () => {
    expect(conversationLabels(["other"])).toEqual([]);
    expect(conversationLabels(null)).toEqual([]);
  });
});

describe("conversation list", () => {
  const a = conv({ other_id: "a", full_name: "Anna", last_at: "2026-12-16T10:00:00Z", last_message: "See you in Durban", unread: 2 });
  const b = conv({ other_id: "b", full_name: "Ben", last_at: "2026-12-16T12:00:00Z", last_message: "Quote sent" });
  const c = conv({ other_id: "c", full_name: "Cara" });
  const d = conv({ other_id: "d", full_name: "Abe" });

  it("shows newest first and new connections last, by name", () => {
    expect(sortConversations([c, a, d, b]).map((x) => x.other_id)).toEqual(["b", "a", "d", "c"]);
  });
  it("searches names and the last message", () => {
    expect(filterConversations([a, b, c], "durban").map((x) => x.other_id)).toEqual(["a"]);
    expect(filterConversations([a, b, c], " CARA ").map((x) => x.other_id)).toEqual(["c"]);
    expect(filterConversations([a, b, c], "")).toHaveLength(3);
  });
  it("adds up unread messages", () => {
    expect(totalUnread([a, b, conv({ unread: 3 })])).toBe(5);
    expect(totalUnread(undefined)).toBe(0);
  });
});

describe("portal guides", () => {
  it("has a guide for each of the four portals", () => {
    for (const p of ["traveler", "travel_blogger", "travel_agent", "tourism_company"]) {
      expect(portalMessaging(p).points.length).toBeGreaterThan(0);
    }
    expect(portalMessaging("travel_agent").title).toMatch(/agents/);
    expect(portalMessaging("tourism_company").points.join(" ")).toMatch(/enquiries/);
  });
  it("falls back to the traveller guide", () => {
    expect(portalMessaging(undefined)).toBe(portalMessaging("traveler"));
    expect(portalMessaging("nonsense")).toBe(portalMessaging("traveler"));
  });
});

describe("closed reply box", () => {
  it("says nothing when the member can reply", () => {
    expect(replyClosedReason({ kinds: ["trip"], can_reply: true }, false)).toBeNull();
  });
  it("points free members to a plan for connections", () => {
    expect(replyClosedReason({ kinds: ["connection"], can_reply: false }, false)).toMatch(/paid plan/);
  });
  it("otherwise says they can answer once the other person writes", () => {
    expect(replyClosedReason({ kinds: [], can_reply: false }, true)).toMatch(/once they write/);
  });
});

describe("admin portal view", () => {
  const store = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
  };
  it("knows the four portals", () => {
    expect(isPortalId("travel_agent")).toBe(true);
    expect(isPortalId("admin")).toBe(false);
  });
  it("uses an admin's chosen view, and ignores it for everyone else", () => {
    expect(effectivePortal("traveler", true, "tourism_company")).toBe("tourism_company");
    expect(effectivePortal("traveler", false, "tourism_company")).toBe("traveler");
    expect(effectivePortal("travel_agent", true, null)).toBe("travel_agent");
    expect(effectivePortal(null, true, "bogus")).toBe("traveler");
  });
  it("remembers and clears the choice", () => {
    const s = store();
    saveAdminPortalView("travel_blogger", s);
    expect(readAdminPortalView(s)).toBe("travel_blogger");
    saveAdminPortalView(null, s);
    expect(readAdminPortalView(s)).toBeNull();
    s.setItem("tx-admin-portal-view", "hacker");
    expect(readAdminPortalView(s)).toBeNull();
  });
});

describe("public member statuses", () => {
  it("shows active and verified members, never demo or suspended", () => {
    expect(PUBLIC_MEMBER_STATUSES).toEqual(["active", "verified"]);
  });
});
